package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.common.response.PaginatedResponse;
import com.agrirent.common.util.MoneyUtils;
import com.agrirent.dto.request.equipment.EquipmentRequest;
import com.agrirent.dto.request.equipment.UpdateEquipmentAvailabilityRequest;
import com.agrirent.dto.response.equipment.EquipmentAvailabilityResponse;
import com.agrirent.dto.response.equipment.EquipmentCategoryResponse;
import com.agrirent.dto.response.equipment.EquipmentResponse;
import com.agrirent.entity.*;
import com.agrirent.mapper.EquipmentMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

@Service
@RequiredArgsConstructor
public class EquipmentService {

    public static final int MAX_PAGE_SIZE = 100;
    public static final Set<BookingStatus> ACTIVE_BOOKING_STATUSES = EnumSet.of(
            BookingStatus.APPROVED,
            BookingStatus.SCHEDULED,
            BookingStatus.ASSIGNED,
            BookingStatus.IN_PROGRESS
    );

    private final EquipmentRepository equipmentRepository;
    private final RentalBusinessRepository rentalBusinessRepository;
    private final BusinessLocationRepository businessLocationRepository;
    private final BookingRepository bookingRepository;
    private final AuditLogService auditLogService;
    private final EquipmentMapper equipmentMapper;

    // -------------------------------------------------------------------------
    // Public Marketplace APIs
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public PaginatedResponse<EquipmentResponse> searchMarketplace(
            String search,
            String category,
            String location,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            String availability,
            String sortBy,
            int page,
            int size) {

        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new BadRequestException("minPrice cannot exceed maxPrice");
        }

        EquipmentCategory parsedCategory = null;
        if (category != null && !category.isBlank()) {
            parsedCategory = EquipmentCategory.fromValue(category)
                    .orElseThrow(() -> new BadRequestException("Invalid equipment category: " + category));
        }

        EquipmentAvailability parsedAvailability = null;
        if (availability != null && !availability.isBlank()) {
            try {
                parsedAvailability = EquipmentAvailability.valueOf(availability.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Invalid availability filter: " + availability);
            }
        }

        Specification<Equipment> spec = buildMarketplaceSpec(
                search, parsedCategory, location, minPrice, maxPrice, parsedAvailability);
        Pageable pageable = PageRequest.of(
                Math.max(0, page),
                Math.min(Math.max(1, size), MAX_PAGE_SIZE),
                resolveWhitelistedSort(sortBy));

        return PaginatedResponse.fromPage(equipmentRepository.findAll(spec, pageable), equipmentMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public EquipmentResponse getPublicEquipmentById(UUID equipmentId) {
        Equipment equipment = equipmentRepository.findById(equipmentId)
                .filter(this::isPubliclyEligible)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment", equipmentId));
        return equipmentMapper.toResponse(equipment);
    }

    public List<EquipmentCategoryResponse> getCategories() {
        return Arrays.stream(EquipmentCategory.values())
                .map(c -> new EquipmentCategoryResponse(c.name(), c.getDisplayName()))
                .toList();
    }

    @Transactional(readOnly = true)
    public EquipmentAvailabilityResponse checkAvailability(
            UUID equipmentId, Instant startDateTime, Instant endDateTime) {

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .filter(this::isPubliclyEligible)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment", equipmentId));

        Instant windowStart = startDateTime != null ? startDateTime : Instant.now();
        Instant windowEnd = endDateTime != null ? endDateTime : windowStart.plus(24, ChronoUnit.HOURS);

        if (!windowEnd.isAfter(windowStart)) {
            throw new BadRequestException("endDateTime must be after startDateTime");
        }

        List<Booking> overlapping = bookingRepository.findOverlappingBookings(
                equipment.getId(), ACTIVE_BOOKING_STATUSES, windowStart, windowEnd, null);

        Set<Integer> occupiedSet = overlapping.stream()
                .map(Booking::getAssignedUnitNumber)
                .filter(u -> u != null && u >= 1 && u <= equipment.getQuantityTotal())
                .collect(Collectors.toCollection(TreeSet::new));

        boolean statusAllowsBooking = equipment.getAvailabilityStatus() != EquipmentAvailability.MAINTENANCE
                && equipment.getAvailabilityStatus() != EquipmentAvailability.UNAVAILABLE
                && equipment.getMaintenanceStatus() != MaintenanceCondition.OUT_OF_ORDER;

        int totalUnits = equipment.getQuantityTotal();
        List<Integer> occupiedUnits = new ArrayList<>(occupiedSet);
        List<Integer> availableUnits = statusAllowsBooking
                ? IntStream.rangeClosed(1, totalUnits)
                        .filter(u -> !occupiedSet.contains(u))
                        .boxed()
                        .toList()
                : Collections.emptyList();

        // Cap available units if owner manually set quantityAvailable lower than totalUnits.
        int effectiveAvailableCount = statusAllowsBooking
                ? Math.min(availableUnits.size(), Math.max(0, equipment.getQuantityAvailable()))
                : 0;
        if (effectiveAvailableCount < availableUnits.size()) {
            availableUnits = availableUnits.subList(0, effectiveAvailableCount);
        }

        return EquipmentAvailabilityResponse.builder()
                .equipmentId(equipment.getId())
                .equipmentStatus(equipment.getAvailabilityStatus())
                .windowStart(windowStart)
                .windowEnd(windowEnd)
                .totalUnits(totalUnits)
                .occupiedUnits(occupiedUnits.size())
                .availableUnits(effectiveAvailableCount)
                .occupiedUnitNumbers(occupiedUnits)
                .availableUnitNumbers(availableUnits)
                .bookable(statusAllowsBooking && effectiveAvailableCount > 0)
                .reservationGuarantee(false)
                .gpsConfigured(false)
                .distanceStatus("UNAVAILABLE_NO_GPS_CONFIGURED")
                .note("Marketplace availability is informational only and will be rechecked transactionally during booking.")
                .build();
    }

    // -------------------------------------------------------------------------
    // Owner Equipment Management APIs (Strict APPROVED Business + Ownership)
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<EquipmentResponse> listOwnerEquipment(UserPrincipal principal) {
        RentalBusiness business = requireApprovedOwnerBusiness(principal.getId());
        return equipmentRepository.findByOwnerBusinessIdAndActiveTrueOrderByCreatedAtDesc(business.getId())
                .stream()
                .map(equipmentMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public EquipmentResponse getOwnerEquipmentById(UserPrincipal principal, UUID equipmentId) {
        RentalBusiness business = requireApprovedOwnerBusiness(principal.getId());
        Equipment equipment = requireOwnedEquipment(business.getId(), equipmentId);
        return equipmentMapper.toResponse(equipment);
    }

    @Transactional
    public EquipmentResponse createOwnerEquipment(UserPrincipal principal, EquipmentRequest request) {
        RentalBusiness business = requireApprovedOwnerBusiness(principal.getId());
        BusinessLocation businessLocation = resolveOwnedLocation(business.getId(), request.getBusinessLocationId());

        Equipment equipment = equipmentRepository.save(Equipment.builder()
                .ownerBusiness(business)
                .businessLocation(businessLocation)
                .equipmentName(request.getName().trim())
                .category(request.getCategory())
                .model(request.getModel().trim())
                .description(trimToNull(request.getDescription()))
                .rentalPrice(MoneyUtils.normalize(request.getRentalPrice()))
                .pricingUnit(request.getPricingUnit())
                .rentalPricePerHour(request.getRentalPricePerHour() != null
                        ? MoneyUtils.normalize(request.getRentalPricePerHour()) : null)
                .rentalPricePerAcre(request.getRentalPricePerAcre() != null
                        ? MoneyUtils.normalize(request.getRentalPricePerAcre()) : null)
                .locationDescription(request.getLocation().trim())
                .quantityTotal(request.getQuantityTotal())
                .quantityAvailable(request.getQuantityTotal())
                .availabilityStatus(request.getAvailability() != null
                        ? request.getAvailability() : EquipmentAvailability.AVAILABLE)
                .maintenanceStatus(request.getMaintenanceStatus() != null
                        ? request.getMaintenanceStatus() : MaintenanceCondition.GOOD)
                .imageUrl(trimToNull(request.getImageUrl()))
                .horsepower(trimToNull(request.getHorsepower()))
                .yearOfManufacture(request.getYearOfManufacture())
                .fuelType(trimToNull(request.getFuelType()))
                .active(true)
                .build());

        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "EQUIPMENT_CREATED",
                "Equipment",
                equipment.getId().toString(),
                "Added equipment listing: " + equipment.getEquipmentName(),
                AuditActionStatus.SUCCESS);

        return equipmentMapper.toResponse(equipment);
    }

    @Transactional
    public EquipmentResponse updateOwnerEquipment(
            UserPrincipal principal, UUID equipmentId, EquipmentRequest request) {
        RentalBusiness business = requireApprovedOwnerBusiness(principal.getId());
        Equipment equipment = requireOwnedEquipment(business.getId(), equipmentId);

        int maxAllocatedUnit = bookingRepository.findMaxAssignedUnitByEquipmentIdAndStatuses(
                equipment.getId(), ACTIVE_BOOKING_STATUSES);
        if (request.getQuantityTotal() < maxAllocatedUnit) {
            throw new ConflictException("Cannot reduce total quantity below active allocated unit number "
                    + maxAllocatedUnit);
        }

        BusinessLocation businessLocation = resolveOwnedLocation(business.getId(), request.getBusinessLocationId());
        equipment.setBusinessLocation(businessLocation);
        equipment.setEquipmentName(request.getName().trim());
        equipment.setCategory(request.getCategory());
        equipment.setModel(request.getModel().trim());
        equipment.setDescription(trimToNull(request.getDescription()));
        equipment.setRentalPrice(MoneyUtils.normalize(request.getRentalPrice()));
        equipment.setPricingUnit(request.getPricingUnit());
        equipment.setRentalPricePerHour(request.getRentalPricePerHour() != null
                ? MoneyUtils.normalize(request.getRentalPricePerHour()) : null);
        equipment.setRentalPricePerAcre(request.getRentalPricePerAcre() != null
                ? MoneyUtils.normalize(request.getRentalPricePerAcre()) : null);
        equipment.setLocationDescription(request.getLocation().trim());
        equipment.setQuantityTotal(request.getQuantityTotal());
        if (equipment.getQuantityAvailable() > request.getQuantityTotal()) {
            equipment.setQuantityAvailable(request.getQuantityTotal());
        }
        if (request.getAvailability() != null) {
            equipment.setAvailabilityStatus(request.getAvailability());
        }
        if (request.getMaintenanceStatus() != null) {
            equipment.setMaintenanceStatus(request.getMaintenanceStatus());
        }
        equipment.setImageUrl(trimToNull(request.getImageUrl()));
        equipment.setHorsepower(trimToNull(request.getHorsepower()));
        equipment.setYearOfManufacture(request.getYearOfManufacture());
        equipment.setFuelType(trimToNull(request.getFuelType()));

        Equipment saved = equipmentRepository.save(equipment);
        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "EQUIPMENT_UPDATED",
                "Equipment",
                saved.getId().toString(),
                "Updated equipment listing: " + saved.getEquipmentName(),
                AuditActionStatus.SUCCESS);

        return equipmentMapper.toResponse(saved);
    }

    @Transactional
    public EquipmentResponse updateAvailability(
            UserPrincipal principal, UUID equipmentId, UpdateEquipmentAvailabilityRequest request) {
        RentalBusiness business = requireApprovedOwnerBusiness(principal.getId());
        Equipment equipment = requireOwnedEquipment(business.getId(), equipmentId);

        if (request.getQuantityAvailable() != null) {
            if (request.getQuantityAvailable() > equipment.getQuantityTotal()) {
                throw new BadRequestException("quantityAvailable cannot exceed quantityTotal ("
                        + equipment.getQuantityTotal() + ")");
            }
            equipment.setQuantityAvailable(request.getQuantityAvailable());
        }

        equipment.setAvailabilityStatus(request.getAvailability());
        Equipment saved = equipmentRepository.save(equipment);

        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "EQUIPMENT_AVAILABILITY_UPDATED",
                "Equipment",
                saved.getId().toString(),
                "Updated availability status to " + saved.getAvailabilityStatus(),
                AuditActionStatus.SUCCESS);

        return equipmentMapper.toResponse(saved);
    }

    @Transactional
    public void softDeleteOwnerEquipment(UserPrincipal principal, UUID equipmentId) {
        RentalBusiness business = requireApprovedOwnerBusiness(principal.getId());
        Equipment equipment = requireOwnedEquipment(business.getId(), equipmentId);
        equipment.setActive(false);
        equipment.setAvailabilityStatus(EquipmentAvailability.UNAVAILABLE);
        equipment.setQuantityAvailable(0);
        equipmentRepository.save(equipment);

        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "EQUIPMENT_DEACTIVATED",
                "Equipment",
                equipment.getId().toString(),
                "Soft-deleted equipment listing: " + equipment.getEquipmentName(),
                AuditActionStatus.SUCCESS);
    }

    // -------------------------------------------------------------------------
    // Reusable Guards for Downstream Modules (Bookings, Scheduling, Maintenance)
    // -------------------------------------------------------------------------

    @Transactional
    public Equipment requireBookableEquipmentForUpdate(UUID equipmentId) {
        Equipment equipment = equipmentRepository.findByIdForUpdate(equipmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment", equipmentId));
        if (!isPubliclyEligible(equipment)) {
            throw new BadRequestException("Equipment is inactive or not eligible for booking");
        }
        return equipment;
    }

    @Transactional(readOnly = true)
    public RentalBusiness requireApprovedOwnerBusiness(UUID userId) {
        RentalBusiness business = rentalBusinessRepository.findByOwnerProfileUserId(userId)
                .orElseThrow(() -> new ForbiddenException("Owner business profile not found"));
        if (!Boolean.TRUE.equals(business.getActive())
                || business.getOwnerProfile().getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new ForbiddenException("Your owner business must be approved and active before managing equipment");
        }
        return business;
    }

    public boolean isPubliclyEligible(Equipment equipment) {
        if (equipment == null || !Boolean.TRUE.equals(equipment.getActive())) {
            return false;
        }
        RentalBusiness business = equipment.getOwnerBusiness();
        if (business == null || !Boolean.TRUE.equals(business.getActive())) {
            return false;
        }
        OwnerProfile ownerProfile = business.getOwnerProfile();
        return ownerProfile != null
                && ownerProfile.getApprovalStatus() == ApprovalStatus.APPROVED
                && ownerProfile.getUser() != null
                && ownerProfile.getUser().getAccountStatus() == AccountStatus.ACTIVE;
    }

    private Equipment requireOwnedEquipment(UUID businessId, UUID equipmentId) {
        return equipmentRepository.findByIdAndOwnerBusinessId(equipmentId, businessId)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment", equipmentId));
    }

    private BusinessLocation resolveOwnedLocation(UUID businessId, UUID locationId) {
        if (locationId == null) {
            return null;
        }
        return businessLocationRepository.findByIdAndOwnerBusinessId(locationId, businessId)
                .orElseThrow(() -> new ResourceNotFoundException("Business location", locationId));
    }

    private Specification<Equipment> buildMarketplaceSpec(
            String search,
            EquipmentCategory category,
            String location,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            EquipmentAvailability availability) {

        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            Join<Equipment, RentalBusiness> businessJoin = root.join("ownerBusiness");
            Join<RentalBusiness, OwnerProfile> ownerProfileJoin = businessJoin.join("ownerProfile");
            Join<OwnerProfile, User> ownerUserJoin = ownerProfileJoin.join("user");

            // Mandatory public visibility eligibility
            predicates.add(cb.isTrue(root.get("active")));
            predicates.add(cb.isTrue(businessJoin.get("active")));
            predicates.add(cb.equal(ownerProfileJoin.get("approvalStatus"), ApprovalStatus.APPROVED));
            predicates.add(cb.equal(ownerUserJoin.get("accountStatus"), AccountStatus.ACTIVE));

            if (search != null && !search.isBlank()) {
                String like = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("equipmentName")), like),
                        cb.like(cb.lower(root.get("model")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("description"), "")), like)
                ));
            }
            if (category != null) {
                predicates.add(cb.equal(root.get("category"), category));
            }
            if (location != null && !location.isBlank()) {
                String locLike = "%" + location.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.like(cb.lower(root.get("locationDescription")), locLike));
            }
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("rentalPrice"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("rentalPrice"), maxPrice));
            }
            if (availability != null) {
                predicates.add(cb.equal(root.get("availabilityStatus"), availability));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private Sort resolveWhitelistedSort(String sortBy) {
        if (sortBy == null || sortBy.isBlank()) {
            return Sort.by(Sort.Direction.DESC, "createdAt");
        }
        return switch (sortBy.trim().toLowerCase(Locale.ROOT)) {
            case "name" -> Sort.by(Sort.Direction.ASC, "equipmentName");
            case "price_asc" -> Sort.by(Sort.Direction.ASC, "rentalPrice");
            case "price_desc" -> Sort.by(Sort.Direction.DESC, "rentalPrice");
            case "newest" -> Sort.by(Sort.Direction.DESC, "createdAt");
            default -> throw new BadRequestException(
                    "Unsupported sortBy value. Allowed: name, price_asc, price_desc, newest");
        };
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
