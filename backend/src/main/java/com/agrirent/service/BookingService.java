package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.common.response.PaginatedResponse;
import com.agrirent.common.util.MoneyUtils;
import com.agrirent.common.util.ReferenceCodeGenerator;
import com.agrirent.dto.request.booking.CreateBookingRequest;
import com.agrirent.dto.request.booking.RejectBookingRequest;
import com.agrirent.dto.request.booking.ScheduleBookingRequest;
import com.agrirent.dto.response.booking.BookingResponse;
import com.agrirent.entity.*;
import com.agrirent.mapper.BookingMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BookingService {

    private static final int MAX_PAGE_SIZE = 100;

    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository historyRepository;
    private final FarmerProfileRepository farmerProfileRepository;
    private final ShortageAlertRepository shortageAlertRepository;
    private final PlatformSettingsRepository platformSettingsRepository;
    private final UserRepository userRepository;
    private final EquipmentService equipmentService;
    private final FarmerService farmerService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final BookingMapper bookingMapper;

    @Transactional
    public BookingResponse createBooking(UserPrincipal principal, CreateBookingRequest request) {
        FarmerProfile farmer = requireFarmerProfile(principal.getId());
        validateWindow(request.getStartDateTime(), request.getEndDateTime());

        // PESSIMISTIC_WRITE lock on equipment row serializes concurrent slot checks.
        Equipment equipment = equipmentService.requireBookableEquipmentForUpdate(request.getEquipmentId());

        FarmerField field = null;
        String fieldLocationSnapshot;
        if (request.getFieldId() != null) {
            field = farmerService.requireActiveFieldForFarmer(farmer.getId(), request.getFieldId());
            fieldLocationSnapshot = buildFieldLocationSnapshot(field);
        } else {
            if (request.getFieldLocation() == null || request.getFieldLocation().isBlank()) {
                throw new BadRequestException("Either fieldId or descriptive fieldLocation is required");
            }
            fieldLocationSnapshot = request.getFieldLocation().trim();
        }

        BigDecimal durationHours = computeDurationHours(request.getStartDateTime(), request.getEndDateTime());
        BigDecimal estimatedCost = calculateEstimatedCost(equipment, durationHours, request.getLandArea());

        Optional<Integer> candidateUnit = findFreeUnitSlot(
                equipment, request.getStartDateTime(), request.getEndDateTime(), null);

        boolean equipmentOperational = isOperationalForReservation(equipment);
        boolean shortageOccurred = !equipmentOperational || candidateUnit.isEmpty();

        Booking booking = bookingRepository.save(Booking.builder()
                .bookingReference(ReferenceCodeGenerator.generate("BK"))
                .bookingType(BookingType.INDIVIDUAL)
                .farmer(farmer)
                .ownerBusiness(equipment.getOwnerBusiness())
                .equipment(equipment)
                .field(field)
                .assignedUnitNumber(candidateUnit.orElse(1))
                .fieldLocationSnapshot(fieldLocationSnapshot)
                .startDateTime(request.getStartDateTime())
                .endDateTime(request.getEndDateTime())
                .durationHours(durationHours)
                .landArea(request.getLandArea().setScale(2, RoundingMode.HALF_UP))
                .areaUnit(normalizeAreaUnit(request.getAreaUnit(), field))
                .estimatedCost(estimatedCost)
                .bookingStatus(BookingStatus.PENDING)
                .instructions(trimToNull(request.getInstructions()))
                .build());

        recordHistory(booking, BookingStatus.PENDING,
                shortageOccurred
                        ? "Booking requested (shortage recorded; pending owner review)"
                        : "Booking requested by farmer",
                farmer.getUser());

        if (shortageOccurred) {
            createShortageAlert(
                    booking,
                    equipment,
                    "No unit available in requested window [" + request.getStartDateTime()
                            + ", " + request.getEndDateTime() + ")");
        }

        User ownerUser = equipment.getOwnerBusiness().getOwnerProfile().getUser();
        notificationService.publishAfterCommit(
                ownerUser.getId(),
                UserRole.OWNER,
                NotificationType.BOOKING,
                shortageOccurred ? "Booking Request (Shortage)" : "New Booking Request",
                "Booking " + booking.getBookingReference() + " requested for " + equipment.getEquipmentName(),
                "/owner/bookings");

        auditLogService.log(
                farmer.getUser(),
                "BOOKING_CREATED",
                "Booking",
                booking.getId().toString(),
                "Created booking " + booking.getBookingReference() + (shortageOccurred ? " with shortage alert" : ""),
                shortageOccurred ? AuditActionStatus.WARNING : AuditActionStatus.SUCCESS);

        return toResponse(booking, shortageOccurred);
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<BookingResponse> listBookings(
            UserPrincipal principal, BookingStatus status, int page, int size) {
        Pageable pageable = safePageable(page, size);
        Page<Booking> result;
        if (principal.getRole() == UserRole.FARMER) {
            FarmerProfile farmer = requireFarmerProfile(principal.getId());
            result = bookingRepository.findByFarmerIdOrderByCreatedAtDesc(farmer.getId(), pageable);
        } else if (principal.getRole() == UserRole.OWNER) {
            RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
            result = (status != null)
                    ? bookingRepository.findByOwnerBusinessIdAndBookingStatusOrderByCreatedAtDesc(
                            business.getId(), status, pageable)
                    : bookingRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(business.getId(), pageable);
        } else {
            throw new ForbiddenException("Only farmers and owners can list bookings here");
        }
        return PaginatedResponse.fromPage(result, b -> toResponse(b, false));
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingById(UserPrincipal principal, UUID bookingId) {
        Booking booking = requireAuthorizedBooking(principal, bookingId);
        return toResponse(booking, false);
    }

    @Transactional
    public BookingResponse cancelBooking(UserPrincipal principal, UUID bookingId) {
        Booking booking = requireAuthorizedBooking(principal, bookingId);
        BookingStateMachine.assertTransition(booking.getBookingStatus(), BookingStatus.CANCELLED);

        booking.setBookingStatus(BookingStatus.CANCELLED);
        Booking saved = bookingRepository.save(booking);

        User actor = userRepository.findById(principal.getId()).orElse(null);
        recordHistory(saved, BookingStatus.CANCELLED, "Cancelled by " + principal.getRole(), actor);

        UUID notifyUserId = principal.getRole() == UserRole.FARMER
                ? saved.getOwnerBusiness().getOwnerProfile().getUser().getId()
                : saved.getFarmer().getUser().getId();
        UserRole notifyRole = principal.getRole() == UserRole.FARMER ? UserRole.OWNER : UserRole.FARMER;
        notificationService.publishAfterCommit(
                notifyUserId, notifyRole, NotificationType.BOOKING,
                "Booking Cancelled",
                "Booking " + saved.getBookingReference() + " was cancelled.",
                notifyRole == UserRole.OWNER ? "/owner/bookings" : "/farmer/bookings");

        auditLogService.log(actor, "BOOKING_CANCELLED", "Booking", saved.getId().toString(),
                "Cancelled booking " + saved.getBookingReference(), AuditActionStatus.SUCCESS);

        return toResponse(saved, false);
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<BookingResponse> listOwnerBookings(
            UserPrincipal principal, BookingStatus status, int page, int size) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        Pageable pageable = safePageable(page, size);
        Page<Booking> result = (status != null)
                ? bookingRepository.findByOwnerBusinessIdAndBookingStatusOrderByCreatedAtDesc(
                        business.getId(), status, pageable)
                : bookingRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(business.getId(), pageable);
        return PaginatedResponse.fromPage(result, b -> toResponse(b, false));
    }

    @Transactional(noRollbackFor = ConflictException.class)
    public BookingResponse approveBooking(UserPrincipal principal, UUID bookingId) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        Booking booking = bookingRepository.findByIdAndOwnerBusinessId(bookingId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));

        BookingStateMachine.assertTransition(booking.getBookingStatus(), BookingStatus.APPROVED);

        Equipment equipment = equipmentService.requireBookableEquipmentForUpdate(booking.getEquipment().getId());
        if (!isOperationalForReservation(equipment)) {
            createShortageAlert(booking, equipment, "Equipment is currently unavailable/maintenance");
            notifyShortage(booking, equipment);
            throw new ConflictException("Equipment is currently unavailable; shortage alert recorded");
        }

        Optional<Integer> allocatedUnit = findFreeUnitSlot(
                equipment, booking.getStartDateTime(), booking.getEndDateTime(), booking.getId());
        if (allocatedUnit.isEmpty()) {
            createShortageAlert(booking, equipment,
                    "All units occupied for [" + booking.getStartDateTime() + ", " + booking.getEndDateTime() + ")");
            notifyShortage(booking, equipment);
            throw new ConflictException("No equipment unit available for the requested time window; shortage alert recorded");
        }

        booking.setAssignedUnitNumber(allocatedUnit.get());
        booking.setBookingStatus(BookingStatus.APPROVED);

        try {
            Booking saved = bookingRepository.saveAndFlush(booking);
            User actor = business.getOwnerProfile().getUser();
            recordHistory(saved, BookingStatus.APPROVED,
                    "Approved and allocated unit #" + saved.getAssignedUnitNumber(), actor);

            notificationService.publishAfterCommit(
                    saved.getFarmer().getUser().getId(),
                    UserRole.FARMER,
                    NotificationType.BOOKING,
                    "Booking Approved",
                    "Booking " + saved.getBookingReference() + " was approved.",
                    "/farmer/bookings");

            auditLogService.log(actor, "BOOKING_APPROVED", "Booking", saved.getId().toString(),
                    "Approved booking " + saved.getBookingReference() + " on unit " + saved.getAssignedUnitNumber(),
                    AuditActionStatus.SUCCESS);

            return toResponse(saved, false);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("Booking overlaps with an existing active reservation");
        }
    }

    @Transactional
    public BookingResponse rejectBooking(UserPrincipal principal, UUID bookingId, RejectBookingRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        Booking booking = bookingRepository.findByIdAndOwnerBusinessId(bookingId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));

        BookingStateMachine.assertTransition(booking.getBookingStatus(), BookingStatus.REJECTED);

        booking.setBookingStatus(BookingStatus.REJECTED);
        booking.setRejectionReason(request.getReason().trim());
        Booking saved = bookingRepository.save(booking);

        User actor = business.getOwnerProfile().getUser();
        recordHistory(saved, BookingStatus.REJECTED, request.getReason().trim(), actor);

        notificationService.publishAfterCommit(
                saved.getFarmer().getUser().getId(),
                UserRole.FARMER,
                NotificationType.BOOKING,
                "Booking Rejected",
                "Booking " + saved.getBookingReference() + " was rejected: " + saved.getRejectionReason(),
                "/farmer/bookings");

        auditLogService.log(actor, "BOOKING_REJECTED", "Booking", saved.getId().toString(),
                "Rejected booking " + saved.getBookingReference(), AuditActionStatus.SUCCESS);

        return toResponse(saved, false);
    }

    @Transactional(noRollbackFor = ConflictException.class)
    public BookingResponse scheduleBooking(
            UserPrincipal principal, UUID bookingId, ScheduleBookingRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        Booking booking = bookingRepository.findByIdAndOwnerBusinessId(bookingId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));

        BookingStateMachine.assertTransition(booking.getBookingStatus(), BookingStatus.SCHEDULED);

        Instant newStart = (request != null && request.getStartDateTime() != null)
                ? request.getStartDateTime() : booking.getStartDateTime();
        Instant newEnd = (request != null && request.getEndDateTime() != null)
                ? request.getEndDateTime() : booking.getEndDateTime();
        validateWindow(newStart, newEnd);

        Equipment equipment = equipmentService.requireBookableEquipmentForUpdate(booking.getEquipment().getId());
        if (!isOperationalForReservation(equipment)) {
            createShortageAlert(booking, equipment, "Equipment unavailable when scheduling");
            throw new ConflictException("Equipment is unavailable for scheduling; shortage alert recorded");
        }

        Optional<Integer> allocatedUnit = findFreeUnitSlot(equipment, newStart, newEnd, booking.getId());
        if (allocatedUnit.isEmpty()) {
            createShortageAlert(booking, equipment,
                    "No unit available for schedule window [" + newStart + ", " + newEnd + ")");
            throw new ConflictException("No unit available for the scheduled time window; shortage alert recorded");
        }

        booking.setStartDateTime(newStart);
        booking.setEndDateTime(newEnd);
        BigDecimal hours = computeDurationHours(newStart, newEnd);
        booking.setDurationHours(hours);
        booking.setEstimatedCost(calculateEstimatedCost(equipment, hours, booking.getLandArea()));
        booking.setAssignedUnitNumber(allocatedUnit.get());
        booking.setBookingStatus(BookingStatus.SCHEDULED);

        try {
            Booking saved = bookingRepository.saveAndFlush(booking);
            User actor = business.getOwnerProfile().getUser();
            String note = (request != null && trimToNull(request.getNote()) != null)
                    ? request.getNote().trim()
                    : "Scheduled on unit #" + saved.getAssignedUnitNumber();
            recordHistory(saved, BookingStatus.SCHEDULED, note, actor);

            notificationService.publishAfterCommit(
                    saved.getFarmer().getUser().getId(),
                    UserRole.FARMER,
                    NotificationType.BOOKING,
                    "Booking Scheduled",
                    "Booking " + saved.getBookingReference() + " is scheduled.",
                    "/farmer/bookings");

            auditLogService.log(actor, "BOOKING_SCHEDULED", "Booking", saved.getId().toString(),
                    "Scheduled booking " + saved.getBookingReference() + " on unit " + saved.getAssignedUnitNumber(),
                    AuditActionStatus.SUCCESS);

            return toResponse(saved, false);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("Schedule overlaps with an existing active reservation");
        }
    }

    public Optional<Integer> findFreeUnitSlot(
            Equipment equipment, Instant start, Instant end, UUID excludeBookingId) {
        List<Booking> overlapping = bookingRepository.findOverlappingBookings(
                equipment.getId(), BookingStateMachine.RESERVING_STATUSES, start, end, excludeBookingId);
        Set<Integer> occupied = overlapping.stream()
                .map(Booking::getAssignedUnitNumber)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        for (int unit = 1; unit <= equipment.getQuantityTotal(); unit++) {
            if (!occupied.contains(unit)) {
                return Optional.of(unit);
            }
        }
        return Optional.empty();
    }

    public BigDecimal calculateEstimatedCost(Equipment equipment, BigDecimal durationHours, BigDecimal landArea) {
        BigDecimal unitPrice = MoneyUtils.normalize(equipment.getRentalPrice());
        return switch (equipment.getPricingUnit()) {
            case PER_HOUR -> MoneyUtils.multiply(unitPrice, durationHours);
            case PER_ACRE -> MoneyUtils.multiply(unitPrice, landArea);
            case PER_DAY -> {
                BigDecimal days = durationHours.divide(BigDecimal.valueOf(24), 0, RoundingMode.CEILING);
                if (days.compareTo(BigDecimal.ONE) < 0) {
                    days = BigDecimal.ONE;
                }
                yield MoneyUtils.multiply(unitPrice, days);
            }
        };
    }

    public BigDecimal computeDurationHours(Instant start, Instant end) {
        long minutes = Duration.between(start, end).toMinutes();
        return BigDecimal.valueOf(minutes)
                .divide(BigDecimal.valueOf(60), 2, RoundingMode.HALF_UP);
    }

    private void validateWindow(Instant start, Instant end) {
        if (start == null || end == null || !end.isAfter(start)) {
            throw new BadRequestException("endDateTime must be strictly after startDateTime");
        }
        platformSettingsRepository.findById(PlatformSettings.SINGLETON_ID).ifPresent(settings -> {
            long hours = Duration.between(start, end).toHours();
            if (hours > settings.getMaxBookingDurationHours()) {
                throw new BadRequestException("Booking duration exceeds maximum allowed "
                        + settings.getMaxBookingDurationHours() + " hours");
            }
        });
    }

    private boolean isOperationalForReservation(Equipment equipment) {
        return equipment.getAvailabilityStatus() != EquipmentAvailability.MAINTENANCE
                && equipment.getAvailabilityStatus() != EquipmentAvailability.UNAVAILABLE
                && equipment.getMaintenanceStatus() != MaintenanceCondition.OUT_OF_ORDER
                && equipment.getQuantityAvailable() > 0;
    }

    private void createShortageAlert(Booking booking, Equipment equipment, String notes) {
        shortageAlertRepository.save(ShortageAlert.builder()
                .booking(booking)
                .ownerBusiness(equipment.getOwnerBusiness())
                .equipment(equipment)
                .requestedCategory(equipment.getCategory())
                .requiredDate(booking.getStartDateTime().atZone(ZoneOffset.UTC).toLocalDate())
                .requestedQuantity(1)
                .availableQuantity(0)
                .shortageStatus(ShortageStatus.OPEN)
                .notes(notes)
                .build());
    }

    private void notifyShortage(Booking booking, Equipment equipment) {
        notificationService.publishAfterCommit(
                equipment.getOwnerBusiness().getOwnerProfile().getUser().getId(),
                UserRole.OWNER,
                NotificationType.BOOKING,
                "Equipment Shortage Alert",
                "Shortage recorded for booking " + booking.getBookingReference(),
                "/owner/shortages");
        notificationService.publishAfterCommit(
                booking.getFarmer().getUser().getId(),
                UserRole.FARMER,
                NotificationType.BOOKING,
                "Booking Pending — Equipment Shortage",
                "No unit is currently available for booking " + booking.getBookingReference(),
                "/farmer/bookings");
    }

    private void recordHistory(Booking booking, BookingStatus status, String note, User actor) {
        historyRepository.save(BookingStatusHistory.builder()
                .booking(booking)
                .status(status)
                .note(note)
                .updatedByUser(actor)
                .build());
    }

    private Booking requireAuthorizedBooking(UserPrincipal principal, UUID bookingId) {
        if (principal.getRole() == UserRole.FARMER) {
            FarmerProfile farmer = requireFarmerProfile(principal.getId());
            return bookingRepository.findByIdAndFarmerId(bookingId, farmer.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));
        } else if (principal.getRole() == UserRole.OWNER) {
            RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
            return bookingRepository.findByIdAndOwnerBusinessId(bookingId, business.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));
        }
        throw new ForbiddenException("Access to this booking is not permitted");
    }

    private BookingResponse toResponse(Booking booking, boolean shortageRecorded) {
        List<BookingStatusHistory> history = historyRepository.findByBookingIdOrderByCreatedAtAsc(booking.getId());
        return bookingMapper.toResponse(booking, history, shortageRecorded);
    }

    private FarmerProfile requireFarmerProfile(UUID userId) {
        return farmerProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found for current user"));
    }

    private String buildFieldLocationSnapshot(FarmerField field) {
        StringBuilder sb = new StringBuilder(field.getFieldName())
                .append(", ").append(field.getVillage())
                .append(", ").append(field.getDistrict());
        if (field.getState() != null && !field.getState().isBlank()) {
            sb.append(", ").append(field.getState());
        }
        if (field.getLandmark() != null && !field.getLandmark().isBlank()) {
            sb.append(" (Near ").append(field.getLandmark()).append(")");
        }
        return sb.toString();
    }

    private String normalizeAreaUnit(String requestedUnit, FarmerField field) {
        String trimmed = trimToNull(requestedUnit);
        if (trimmed != null) return trimmed.toUpperCase(Locale.ROOT);
        return field != null && field.getAreaUnit() != null ? field.getAreaUnit() : "ACRE";
    }

    private Pageable safePageable(int page, int size) {
        return PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), MAX_PAGE_SIZE));
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
