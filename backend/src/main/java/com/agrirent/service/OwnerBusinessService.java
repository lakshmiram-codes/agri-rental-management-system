package com.agrirent.service;

import com.agrirent.common.enums.AuditActionStatus;
import com.agrirent.common.exception.ConflictException;
import com.agrirent.common.exception.DuplicateResourceException;
import com.agrirent.common.exception.ResourceNotFoundException;
import com.agrirent.dto.request.owner.BusinessLocationRequest;
import com.agrirent.dto.request.owner.UpdateBusinessRequest;
import com.agrirent.dto.response.owner.BusinessLocationResponse;
import com.agrirent.dto.response.owner.OwnerBusinessResponse;
import com.agrirent.entity.BusinessLocation;
import com.agrirent.entity.OwnerProfile;
import com.agrirent.entity.RentalBusiness;
import com.agrirent.repository.BusinessLocationRepository;
import com.agrirent.repository.EquipmentRepository;
import com.agrirent.repository.RentalBusinessRepository;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OwnerBusinessService {

    private final RentalBusinessRepository rentalBusinessRepository;
    private final BusinessLocationRepository businessLocationRepository;
    private final EquipmentRepository equipmentRepository;
    private final EquipmentService equipmentService;
    private final AuditLogService auditLogService;

    @Transactional(readOnly = true)
    public OwnerBusinessResponse getBusiness(UserPrincipal principal) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        return toBusinessResponse(business);
    }

    @Transactional
    public OwnerBusinessResponse updateBusiness(UserPrincipal principal, UpdateBusinessRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());

        String newGst = trimToNull(request.getGstOrRegNumber());
        if (newGst != null
                && !newGst.equalsIgnoreCase(business.getGstOrRegNumber() != null ? business.getGstOrRegNumber() : "")
                && rentalBusinessRepository.existsByGstOrRegNumber(newGst)) {
            throw new DuplicateResourceException("A business with this GST/registration number already exists");
        }

        business.setBusinessName(request.getBusinessName().trim());
        business.setBusinessAddress(request.getBusinessAddress().trim());
        business.setGstOrRegNumber(newGst);
        business.setServiceArea(request.getServiceArea().trim());

        RentalBusiness saved = rentalBusinessRepository.save(business);

        auditLogService.log(
                saved.getOwnerProfile().getUser(),
                "OWNER_BUSINESS_UPDATED",
                "RentalBusiness",
                saved.getId().toString(),
                "Updated business profile details",
                AuditActionStatus.SUCCESS);

        return toBusinessResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<BusinessLocationResponse> listLocations(UserPrincipal principal) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        return businessLocationRepository
                .findByOwnerBusinessIdAndActiveTrueOrderByPrimaryDescCreatedAtDesc(business.getId())
                .stream()
                .map(this::toLocationResponse)
                .toList();
    }

    @Transactional
    public BusinessLocationResponse addLocation(UserPrincipal principal, BusinessLocationRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        boolean makePrimary = Boolean.TRUE.equals(request.getPrimary());

        if (makePrimary) {
            clearExistingPrimaryLocations(business.getId());
        }

        BusinessLocation saved = businessLocationRepository.save(BusinessLocation.builder()
                .ownerBusiness(business)
                .locationName(request.getLocationName().trim())
                .village(request.getVillage().trim())
                .district(request.getDistrict().trim())
                .state(request.getState().trim())
                .addressDescription(trimToNull(request.getAddressDescription()))
                .primary(makePrimary)
                .active(true)
                .build());

        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "BUSINESS_LOCATION_CREATED",
                "BusinessLocation",
                saved.getId().toString(),
                "Added service location: " + saved.getLocationName(),
                AuditActionStatus.SUCCESS);

        return toLocationResponse(saved);
    }

    @Transactional
    public void deactivateLocation(UserPrincipal principal, UUID locationId) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        BusinessLocation location = businessLocationRepository.findByIdAndOwnerBusinessId(locationId, business.getId())
                .filter(loc -> Boolean.TRUE.equals(loc.getActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Business location", locationId));

        long referencedActiveEquipment = equipmentRepository.countByBusinessLocationIdAndActiveTrue(location.getId());
        if (referencedActiveEquipment > 0) {
            throw new ConflictException(
                    "Cannot deactivate location while " + referencedActiveEquipment
                            + " active equipment listing(s) reference it");
        }

        location.setActive(false);
        location.setPrimary(false);
        businessLocationRepository.save(location);

        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "BUSINESS_LOCATION_DEACTIVATED",
                "BusinessLocation",
                location.getId().toString(),
                "Soft-deleted service location preserving historical references",
                AuditActionStatus.SUCCESS);
    }

    private void clearExistingPrimaryLocations(UUID businessId) {
        List<BusinessLocation> existing = businessLocationRepository
                .findByOwnerBusinessIdAndActiveTrueOrderByPrimaryDescCreatedAtDesc(businessId);
        for (BusinessLocation loc : existing) {
            if (Boolean.TRUE.equals(loc.getPrimary())) {
                loc.setPrimary(false);
                businessLocationRepository.save(loc);
            }
        }
    }

    private OwnerBusinessResponse toBusinessResponse(RentalBusiness business) {
        OwnerProfile op = business.getOwnerProfile();
        return OwnerBusinessResponse.builder()
                .id(business.getId())
                .ownerProfileId(op.getId())
                .ownerUserId(op.getUser().getId())
                .ownerName(op.getUser().getFullName())
                .businessName(business.getBusinessName())
                .businessAddress(business.getBusinessAddress())
                .gstOrRegNumber(business.getGstOrRegNumber())
                .serviceArea(business.getServiceArea())
                .approvalStatus(op.getApprovalStatus())
                .approvedAt(op.getApprovedAt())
                .active(business.getActive())
                .gpsConfigured(false)
                .locationMode("TEXT_ONLY")
                .createdAt(business.getCreatedAt())
                .updatedAt(business.getUpdatedAt())
                .build();
    }

    private BusinessLocationResponse toLocationResponse(BusinessLocation loc) {
        return BusinessLocationResponse.builder()
                .id(loc.getId())
                .ownerBusinessId(loc.getOwnerBusiness().getId())
                .locationName(loc.getLocationName())
                .village(loc.getVillage())
                .district(loc.getDistrict())
                .state(loc.getState())
                .addressDescription(loc.getAddressDescription())
                .primary(loc.getPrimary())
                .active(loc.getActive())
                .gpsConfigured(false)
                .locationMode("TEXT_ONLY")
                .createdAt(loc.getCreatedAt())
                .updatedAt(loc.getUpdatedAt())
                .build();
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
