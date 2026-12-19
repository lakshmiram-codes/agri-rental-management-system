package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.common.util.ReferenceCodeGenerator;
import com.agrirent.dto.request.scheduling.ResolveWaitlistRequest;
import com.agrirent.dto.response.scheduling.ShortageAlertResponse;
import com.agrirent.dto.response.scheduling.WaitlistEntryResponse;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ShortageService {

    private final ShortageAlertRepository shortageAlertRepository;
    private final WaitlistEntryRepository waitlistEntryRepository;
    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final EquipmentService equipmentService;
    private final BookingService bookingService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    @Transactional(readOnly = true)
    public List<ShortageAlertResponse> listShortages(UserPrincipal principal, ShortageStatus status) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        List<ShortageAlert> alerts = (status != null)
                ? shortageAlertRepository.findByOwnerBusinessIdAndShortageStatusOrderByCreatedAtDesc(
                        business.getId(), status)
                : shortageAlertRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(business.getId());
        return alerts.stream().map(this::toShortageResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<WaitlistEntryResponse> listWaitlist(UserPrincipal principal, WaitlistStatus status) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        List<WaitlistEntry> entries = (status != null)
                ? waitlistEntryRepository.findByOwnerBusinessIdAndWaitlistStatusOrderByCreatedAtAsc(
                        business.getId(), status)
                : waitlistEntryRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(business.getId());
        return entries.stream().map(this::toWaitlistResponse).toList();
    }

    /**
     * Resolves a waitlist entry under a PESSIMISTIC_WRITE row lock so concurrent
     * resolution calls cannot create duplicate bookings. Even when a unit is free,
     * conversion creates a {@code PENDING} booking (never auto-confirms).
     */
    @Transactional
    public WaitlistEntryResponse resolveWaitlistEntry(
            UserPrincipal principal, UUID waitlistId, ResolveWaitlistRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        WaitlistEntry entry = waitlistEntryRepository
                .findByIdAndOwnerBusinessIdForUpdate(waitlistId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Waitlist entry", waitlistId));

        if (entry.getWaitlistStatus() == WaitlistStatus.CONVERTED
                || entry.getWaitlistStatus() == WaitlistStatus.CANCELLED
                || entry.getWaitlistStatus() == WaitlistStatus.EXPIRED) {
            throw new ConflictException("Waitlist entry is already resolved with status "
                    + entry.getWaitlistStatus());
        }

        User ownerUser = business.getOwnerProfile().getUser();
        String note = trimToNull(request.getNotes());

        switch (request.getAction()) {
            case NOTIFY -> {
                entry.setWaitlistStatus(WaitlistStatus.NOTIFIED);
                if (note != null) entry.setNotes(note);
                WaitlistEntry saved = waitlistEntryRepository.save(entry);
                notificationService.publishAfterCommit(
                        saved.getFarmer().getUser().getId(),
                        UserRole.FARMER,
                        NotificationType.BOOKING,
                        "Waitlist Update",
                        "Equipment " + saved.getEquipment().getEquipmentName() + " waitlist entry updated.",
                        "/farmer/bookings");
                auditLogService.log(ownerUser, "WAITLIST_NOTIFIED", "WaitlistEntry",
                        saved.getId().toString(), "Notified farmer on waitlist entry", AuditActionStatus.SUCCESS);
                return toWaitlistResponse(saved);
            }
            case CANCEL -> {
                entry.setWaitlistStatus(WaitlistStatus.CANCELLED);
                if (note != null) entry.setNotes(note);
                WaitlistEntry saved = waitlistEntryRepository.save(entry);
                notificationService.publishAfterCommit(
                        saved.getFarmer().getUser().getId(),
                        UserRole.FARMER,
                        NotificationType.BOOKING,
                        "Waitlist Entry Cancelled",
                        "Your waitlist request for " + saved.getEquipment().getEquipmentName() + " was cancelled.",
                        "/farmer/bookings");
                auditLogService.log(ownerUser, "WAITLIST_CANCELLED", "WaitlistEntry",
                        saved.getId().toString(), "Cancelled waitlist entry", AuditActionStatus.SUCCESS);
                return toWaitlistResponse(saved);
            }
            case CONVERT_TO_PENDING -> {
                Equipment equipment = equipmentService.requireBookableEquipmentForUpdate(entry.getEquipment().getId());
                if (equipment.getAvailabilityStatus() == EquipmentAvailability.MAINTENANCE
                        || equipment.getAvailabilityStatus() == EquipmentAvailability.UNAVAILABLE
                        || equipment.getMaintenanceStatus() == MaintenanceCondition.OUT_OF_ORDER
                        || equipment.getQuantityAvailable() <= 0) {
                    throw new ConflictException(
                            "Cannot convert waitlist entry while equipment is unavailable or under maintenance");
                }

                Optional<Integer> freeUnit = bookingService.findFreeUnitSlot(
                        equipment, entry.getRequestedStartDateTime(), entry.getRequestedEndDateTime(), null);
                if (freeUnit.isEmpty()) {
                    throw new ConflictException(
                            "No equipment unit is currently available for the waitlisted time window");
                }

                BigDecimal durationHours = bookingService.computeDurationHours(
                        entry.getRequestedStartDateTime(), entry.getRequestedEndDateTime());
                BigDecimal estimatedCost = bookingService.calculateEstimatedCost(
                        equipment, durationHours, BigDecimal.ONE);

                // Strictly PENDING — must go through standard owner approval workflow.
                Booking pendingBooking = bookingRepository.save(Booking.builder()
                        .bookingReference(ReferenceCodeGenerator.generate("BK"))
                        .bookingType(BookingType.INDIVIDUAL)
                        .farmer(entry.getFarmer())
                        .ownerBusiness(business)
                        .equipment(equipment)
                        .assignedUnitNumber(freeUnit.get())
                        .fieldLocationSnapshot(entry.getFarmer().getUser().getVillage() != null
                                ? entry.getFarmer().getUser().getVillage() : "To be confirmed")
                        .startDateTime(entry.getRequestedStartDateTime())
                        .endDateTime(entry.getRequestedEndDateTime())
                        .durationHours(durationHours)
                        .landArea(BigDecimal.ONE)
                        .areaUnit("ACRE")
                        .estimatedCost(estimatedCost)
                        .bookingStatus(BookingStatus.PENDING)
                        .instructions(note != null ? note : "Converted from waitlist entry " + entry.getId())
                        .build());

                bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                        .booking(pendingBooking)
                        .status(BookingStatus.PENDING)
                        .note("Created from waitlist entry; requires explicit approval")
                        .updatedByUser(ownerUser)
                        .build());

                entry.setWaitlistStatus(WaitlistStatus.CONVERTED);
                entry.setResolvedBooking(pendingBooking);
                if (note != null) entry.setNotes(note);
                WaitlistEntry saved = waitlistEntryRepository.save(entry);

                if (saved.getShortageAlert() != null) {
                    ShortageAlert alert = saved.getShortageAlert();
                    alert.setShortageStatus(ShortageStatus.RESOLVED);
                    shortageAlertRepository.save(alert);
                }

                notificationService.publishAfterCommit(
                        saved.getFarmer().getUser().getId(),
                        UserRole.FARMER,
                        NotificationType.BOOKING,
                        "Waitlist Converted to Pending Booking",
                        "Booking " + pendingBooking.getBookingReference()
                                + " was created as PENDING and awaits approval.",
                        "/farmer/bookings");

                auditLogService.log(ownerUser, "WAITLIST_CONVERTED_TO_PENDING", "WaitlistEntry",
                        saved.getId().toString(),
                        "Converted waitlist to PENDING booking " + pendingBooking.getBookingReference(),
                        AuditActionStatus.SUCCESS);

                return toWaitlistResponse(saved);
            }
            default -> throw new BadRequestException("Unsupported waitlist resolution action");
        }
    }

    private ShortageAlertResponse toShortageResponse(ShortageAlert alert) {
        return ShortageAlertResponse.builder()
                .id(alert.getId())
                .bookingId(alert.getBooking() != null ? alert.getBooking().getId() : null)
                .bookingReference(alert.getBooking() != null ? alert.getBooking().getBookingReference() : null)
                .ownerBusinessId(alert.getOwnerBusiness().getId())
                .equipmentId(alert.getEquipment() != null ? alert.getEquipment().getId() : null)
                .equipmentName(alert.getEquipment() != null ? alert.getEquipment().getEquipmentName() : null)
                .requestedCategory(alert.getRequestedCategory())
                .requiredDate(alert.getRequiredDate())
                .requestedQuantity(alert.getRequestedQuantity())
                .availableQuantity(alert.getAvailableQuantity())
                .status(alert.getShortageStatus())
                .suggestedAlternatives(alert.getSuggestedAlternatives())
                .suggestedTimeSlots(alert.getSuggestedTimeSlots())
                .notes(alert.getNotes())
                .createdAt(alert.getCreatedAt())
                .updatedAt(alert.getUpdatedAt())
                .build();
    }

    private WaitlistEntryResponse toWaitlistResponse(WaitlistEntry entry) {
        return WaitlistEntryResponse.builder()
                .id(entry.getId())
                .shortageAlertId(entry.getShortageAlert() != null ? entry.getShortageAlert().getId() : null)
                .farmerId(entry.getFarmer().getId())
                .farmerName(entry.getFarmer().getUser().getFullName())
                .ownerBusinessId(entry.getOwnerBusiness().getId())
                .equipmentId(entry.getEquipment().getId())
                .equipmentName(entry.getEquipment().getEquipmentName())
                .requestedStartDateTime(entry.getRequestedStartDateTime())
                .requestedEndDateTime(entry.getRequestedEndDateTime())
                .requestedQuantity(entry.getRequestedQuantity())
                .status(entry.getWaitlistStatus())
                .resolvedBookingId(entry.getResolvedBooking() != null ? entry.getResolvedBooking().getId() : null)
                .notes(entry.getNotes())
                .createdAt(entry.getCreatedAt())
                .updatedAt(entry.getUpdatedAt())
                .build();
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
