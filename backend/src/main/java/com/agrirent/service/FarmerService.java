package com.agrirent.service;

import com.agrirent.common.enums.AuditActionStatus;
import com.agrirent.common.enums.CreditStatus;
import com.agrirent.common.exception.ResourceNotFoundException;
import com.agrirent.common.response.PaginatedResponse;
import com.agrirent.dto.request.farmer.FarmerFieldRequest;
import com.agrirent.dto.request.farmer.UpdateFarmerProfileRequest;
import com.agrirent.dto.response.farmer.*;
import com.agrirent.entity.FarmerField;
import com.agrirent.entity.FarmerProfile;
import com.agrirent.entity.User;
import com.agrirent.mapper.FarmerMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FarmerService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final Set<CreditStatus> ACTIVE_CREDIT_STATUSES = EnumSet.of(
            CreditStatus.OPEN,
            CreditStatus.PARTIALLY_SETTLED,
            CreditStatus.OVERDUE
    );

    private final FarmerProfileRepository farmerProfileRepository;
    private final FarmerFieldRepository farmerFieldRepository;
    private final BookingRepository bookingRepository;
    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;
    private final CreditRecordRepository creditRecordRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;
    private final FarmerMapper farmerMapper;

    @Transactional(readOnly = true)
    public FarmerProfileResponse getProfile(UserPrincipal principal) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        List<FarmerField> fields = farmerFieldRepository.findByFarmerIdAndActiveTrueOrderByCreatedAtDesc(profile.getId());
        BigDecimal pendingCredit = calculatePendingCredit(profile.getId());
        return farmerMapper.toProfileResponse(profile, fields, pendingCredit);
    }

    @Transactional
    public FarmerProfileResponse updateProfile(UserPrincipal principal, UpdateFarmerProfileRequest request) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        User user = profile.getUser();
        user.setFullName(request.getFullName().trim());
        user.setVillage(trimToNull(request.getVillage()));
        user.setDistrict(trimToNull(request.getDistrict()));
        user.setState(trimToNull(request.getState()));
        user.setAvatarUrl(trimToNull(request.getAvatarUrl()));
        userRepository.save(user);

        auditLogService.log(
                user,
                "FARMER_PROFILE_UPDATED",
                "FarmerProfile",
                profile.getId().toString(),
                "Updated farmer profile details",
                AuditActionStatus.SUCCESS);

        List<FarmerField> fields = farmerFieldRepository.findByFarmerIdAndActiveTrueOrderByCreatedAtDesc(profile.getId());
        return farmerMapper.toProfileResponse(profile, fields, calculatePendingCredit(profile.getId()));
    }

    @Transactional(readOnly = true)
    public List<FarmerFieldResponse> listActiveFields(UserPrincipal principal) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        return farmerFieldRepository.findByFarmerIdAndActiveTrueOrderByCreatedAtDesc(profile.getId())
                .stream()
                .map(farmerMapper::toFieldResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public FarmerFieldResponse getFieldById(UserPrincipal principal, UUID fieldId) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        FarmerField field = requireActiveFieldForFarmer(profile.getId(), fieldId);
        return farmerMapper.toFieldResponse(field);
    }

    @Transactional
    public FarmerFieldResponse addField(UserPrincipal principal, FarmerFieldRequest request) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        FarmerField field = farmerFieldRepository.save(FarmerField.builder()
                .farmer(profile)
                .fieldName(request.getFieldName().trim())
                .village(request.getVillage().trim())
                .district(request.getDistrict().trim())
                .state(trimToNull(request.getState()))
                .landArea(request.getLandArea())
                .areaUnit(normalizeAreaUnit(request.getAreaUnit()))
                .soilType(trimToNull(request.getSoilType()))
                .cropType(trimToNull(request.getCropType()))
                .locationDescription(trimToNull(request.getLocationDescription()))
                .landmark(trimToNull(request.getLandmark()))
                .notes(trimToNull(request.getNotes()))
                .active(true)
                .build());

        auditLogService.log(
                profile.getUser(),
                "FARMER_FIELD_CREATED",
                "FarmerField",
                field.getId().toString(),
                "Added agricultural field: " + field.getFieldName(),
                AuditActionStatus.SUCCESS);

        return farmerMapper.toFieldResponse(field);
    }

    @Transactional
    public FarmerFieldResponse updateField(UserPrincipal principal, UUID fieldId, FarmerFieldRequest request) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        FarmerField field = requireActiveFieldForFarmer(profile.getId(), fieldId);

        field.setFieldName(request.getFieldName().trim());
        field.setVillage(request.getVillage().trim());
        field.setDistrict(request.getDistrict().trim());
        field.setState(trimToNull(request.getState()));
        field.setLandArea(request.getLandArea());
        field.setAreaUnit(normalizeAreaUnit(request.getAreaUnit()));
        field.setSoilType(trimToNull(request.getSoilType()));
        field.setCropType(trimToNull(request.getCropType()));
        field.setLocationDescription(trimToNull(request.getLocationDescription()));
        field.setLandmark(trimToNull(request.getLandmark()));
        field.setNotes(trimToNull(request.getNotes()));

        FarmerField saved = farmerFieldRepository.save(field);
        return farmerMapper.toFieldResponse(saved);
    }

    @Transactional
    public void softDeleteField(UserPrincipal principal, UUID fieldId) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        FarmerField field = requireActiveFieldForFarmer(profile.getId(), fieldId);
        field.setActive(false);
        farmerFieldRepository.save(field);

        auditLogService.log(
                profile.getUser(),
                "FARMER_FIELD_DEACTIVATED",
                "FarmerField",
                field.getId().toString(),
                "Soft-deleted agricultural field: " + field.getFieldName(),
                AuditActionStatus.SUCCESS);
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<FarmerBookingSummaryResponse> getMyBookings(UserPrincipal principal, int page, int size) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        Pageable pageable = safePageable(page, size);
        return PaginatedResponse.fromPage(
                bookingRepository.findByFarmerIdOrderByCreatedAtDesc(profile.getId(), pageable),
                farmerMapper::toBookingSummary);
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<FarmerInvoiceSummaryResponse> getMyInvoices(UserPrincipal principal, int page, int size) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        Pageable pageable = safePageable(page, size);
        return PaginatedResponse.fromPage(
                invoiceRepository.findByFarmerIdOrderByCreatedAtDesc(profile.getId(), pageable),
                farmerMapper::toInvoiceSummary);
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<FarmerPaymentSummaryResponse> getMyPayments(UserPrincipal principal, int page, int size) {
        FarmerProfile profile = requireFarmerProfile(principal.getId());
        Pageable pageable = safePageable(page, size);
        return PaginatedResponse.fromPage(
                paymentRepository.findByFarmerIdOrderByCreatedAtDesc(profile.getId(), pageable),
                farmerMapper::toPaymentSummary);
    }

    /**
     * Reusable ownership + active-state guard for both farmer field endpoints and future bookings.
     * Excludes inactive (soft-deleted) fields and fields owned by other farmers.
     */
    @Transactional(readOnly = true)
    public FarmerField requireActiveFieldForFarmer(UUID farmerId, UUID fieldId) {
        return farmerFieldRepository.findByIdAndFarmerIdAndActiveTrue(fieldId, farmerId)
                .orElseThrow(() -> new ResourceNotFoundException("Active field", fieldId));
    }

    @Transactional(readOnly = true)
    public BigDecimal calculatePendingCredit(UUID farmerId) {
        BigDecimal sum = creditRecordRepository.sumOutstandingByFarmerIdAndStatuses(farmerId, ACTIVE_CREDIT_STATUSES);
        return sum == null ? BigDecimal.ZERO : sum;
    }

    private FarmerProfile requireFarmerProfile(UUID userId) {
        return farmerProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found for current user"));
    }

    private Pageable safePageable(int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
        return PageRequest.of(safePage, safeSize);
    }

    private String normalizeAreaUnit(String unit) {
        String trimmed = trimToNull(unit);
        return trimmed == null ? "ACRE" : trimmed.toUpperCase();
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
