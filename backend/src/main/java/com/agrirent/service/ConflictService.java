package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.dto.request.scheduling.ResolveConflictRequest;
import com.agrirent.dto.response.scheduling.BookingConflictResponse;
import com.agrirent.dto.response.scheduling.ConflictAlternativesResponse;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ConflictService {

    private static final int ALTERNATIVE_SEARCH_DAYS = 7;
    private static final int MAX_SLOT_SUGGESTIONS = 5;
    private static final Set<MaintenanceTaskStatus> BLOCKING_MAINTENANCE_STATUSES = EnumSet.of(
            MaintenanceTaskStatus.SCHEDULED,
            MaintenanceTaskStatus.IN_PROGRESS
    );

    private final BookingConflictRepository conflictRepository;
    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final EquipmentRepository equipmentRepository;
    private final MaintenanceTaskRepository maintenanceTaskRepository;
    private final EquipmentService equipmentService;
    private final BookingService bookingService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final PlatformTransactionManager transactionManager;

    /**
     * Checks whether two bookings actually collide under the exact same rules
     * as Flyway V2 {@code excl_bookings_no_overlap}: same equipment, same assigned
     * unit number, both in reserving statuses, and overlapping half-open [start, end).
     */
    public boolean isActualConflict(Booking a, Booking b) {
        if (a == null || b == null || a.getId().equals(b.getId())) {
            return false;
        }
        if (!a.getEquipment().getId().equals(b.getEquipment().getId())) {
            return false;
        }
        if (!Objects.equals(a.getAssignedUnitNumber(), b.getAssignedUnitNumber())) {
            return false;
        }
        if (!BookingStateMachine.RESERVING_STATUSES.contains(a.getBookingStatus())
                || !BookingStateMachine.RESERVING_STATUSES.contains(b.getBookingStatus())) {
            return false;
        }
        return a.getStartDateTime().isBefore(b.getEndDateTime())
                && a.getEndDateTime().isAfter(b.getStartDateTime());
    }

    /**
     * Orders a booking pair canonically using unsigned lowercase UUID string ordering
     * (matching PostgreSQL/H2 {@code CHECK (booking_a_id < booking_b_id)}) and inserts
     * a conflict record idempotently using an isolated {@code REQUIRES_NEW} transaction
     * so concurrent unique-constraint races never poison the caller's session.
     */
    public Optional<BookingConflict> recordConflictIfActual(Booking first, Booking second) {
        if (!isActualConflict(first, second)) {
            return Optional.empty();
        }
        Booking[] ordered = orderPair(first, second);
        Booking low = ordered[0];
        Booking high = ordered[1];

        Optional<BookingConflict> existing = conflictRepository.findByBookingAIdAndBookingBId(low.getId(), high.getId());
        if (existing.isPresent()) {
            return existing;
        }

        TransactionTemplate requiresNew = new TransactionTemplate(transactionManager);
        requiresNew.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        try {
            BookingConflict created = requiresNew.execute(status -> conflictRepository.saveAndFlush(
                    BookingConflict.builder()
                            .ownerBusiness(low.getOwnerBusiness())
                            .equipment(low.getEquipment())
                            .bookingA(low)
                            .bookingB(high)
                            .conflictDate(low.getStartDateTime().atZone(ZoneOffset.UTC).toLocalDate())
                            .conflictStatus(ConflictStatus.DETECTED)
                            .build()));
            return Optional.ofNullable(created);
        } catch (DataIntegrityViolationException ex) {
            // Concurrent insert won the race — read the committed winning row in a clean transaction.
            return conflictRepository.findByBookingAIdAndBookingBId(low.getId(), high.getId());
        }
    }

    @Transactional(readOnly = true)
    public List<BookingConflictResponse> listConflicts(UserPrincipal principal, ConflictStatus status) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        List<BookingConflict> conflicts = (status != null)
                ? conflictRepository.findByOwnerBusinessIdAndConflictStatusOrderByDetectedAtDesc(
                        business.getId(), status)
                : conflictRepository.findByOwnerBusinessIdOrderByDetectedAtDesc(business.getId());
        return conflicts.stream().map(this::toResponse).toList();
    }

    /**
     * Computes real alternative time slots and alternative operational same-category
     * equipment strictly from actual bookings, unit quantities, and maintenance tasks.
     * Never fabricates dates, units, or availability.
     */
    @Transactional(readOnly = true)
    public ConflictAlternativesResponse getAlternatives(UserPrincipal principal, UUID conflictId) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        BookingConflict conflict = conflictRepository.findByIdAndOwnerBusinessId(conflictId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking conflict", conflictId));

        Equipment equipment = conflict.getEquipment();
        Booking refBooking = conflict.getBookingB();
        Duration duration = Duration.between(refBooking.getStartDateTime(), refBooking.getEndDateTime());

        List<MaintenanceTask> blockingTasks = maintenanceTaskRepository
                .findByEquipmentIdAndTaskStatusIn(equipment.getId(), BLOCKING_MAINTENANCE_STATUSES);

        List<ConflictAlternativesResponse.AlternativeSlotOption> slotOptions = new ArrayList<>();
        boolean equipmentOperational = isOperational(equipment);

        if (equipmentOperational) {
            for (int dayOffset = 0; dayOffset <= ALTERNATIVE_SEARCH_DAYS && slotOptions.size() < MAX_SLOT_SUGGESTIONS; dayOffset++) {
                Instant candidateStart = refBooking.getStartDateTime().plus(Duration.ofDays(dayOffset));
                Instant candidateEnd = candidateStart.plus(duration);
                if (dayOffset == 0) {
                    // Also check immediately after the other conflicting booking ends on day 0.
                    candidateStart = conflict.getBookingA().getEndDateTime();
                    candidateEnd = candidateStart.plus(duration);
                }
                if (overlapsMaintenanceDate(candidateStart, candidateEnd, blockingTasks)) {
                    continue;
                }
                Optional<Integer> freeUnit = bookingService.findFreeUnitSlot(
                        equipment, candidateStart, candidateEnd, refBooking.getId());
                if (freeUnit.isPresent()) {
                    slotOptions.add(ConflictAlternativesResponse.AlternativeSlotOption.builder()
                            .startDateTime(candidateStart)
                            .endDateTime(candidateEnd)
                            .suggestedUnitNumber(freeUnit.get())
                            .build());
                }
            }
        }

        // Alternative active same-category equipment within the SAME owner business
        List<ConflictAlternativesResponse.AlternativeEquipmentOption> eqOptions = new ArrayList<>();
        List<Equipment> fleet = equipmentRepository.findByOwnerBusinessIdAndActiveTrueOrderByCreatedAtDesc(business.getId());
        for (Equipment candidate : fleet) {
            if (candidate.getId().equals(equipment.getId())
                    || candidate.getCategory() != equipment.getCategory()
                    || !isOperational(candidate)) {
                continue;
            }
            List<MaintenanceTask> candidateTasks = maintenanceTaskRepository
                    .findByEquipmentIdAndTaskStatusIn(candidate.getId(), BLOCKING_MAINTENANCE_STATUSES);
            if (overlapsMaintenanceDate(refBooking.getStartDateTime(), refBooking.getEndDateTime(), candidateTasks)) {
                continue;
            }
            Optional<Integer> freeUnit = bookingService.findFreeUnitSlot(
                    candidate, refBooking.getStartDateTime(), refBooking.getEndDateTime(), null);
            if (freeUnit.isPresent()) {
                eqOptions.add(ConflictAlternativesResponse.AlternativeEquipmentOption.builder()
                        .equipmentId(candidate.getId())
                        .equipmentName(candidate.getEquipmentName())
                        .suggestedUnitNumber(freeUnit.get())
                        .location(candidate.getLocationDescription())
                        .build());
            }
        }

        return ConflictAlternativesResponse.builder()
                .conflictId(conflict.getId())
                .equipmentId(equipment.getId())
                .equipmentName(equipment.getEquipmentName())
                .availableTimeSlots(slotOptions)
                .alternativeEquipment(eqOptions)
                .suggestionsOnly(true)
                .maintenanceCheckPrecision("FULL_DAY_UTC_DATE")
                .note("Alternative slots are informational suggestions only; availability is rechecked transactionally during rescheduling.")
                .build();
    }

    @Transactional
    public BookingConflictResponse resolveConflict(
            UserPrincipal principal, UUID conflictId, ResolveConflictRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        BookingConflict conflict = conflictRepository.findByIdAndOwnerBusinessId(conflictId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking conflict", conflictId));

        if (conflict.getConflictStatus() == ConflictStatus.RESOLVED) {
            throw new ConflictException("Booking conflict is already RESOLVED");
        }

        User ownerUser = business.getOwnerProfile().getUser();
        Booking a = conflict.getBookingA();
        Booking b = conflict.getBookingB();

        if (request.getBookingIdToReschedule() != null) {
            if (request.getNewStartDateTime() == null || request.getNewEndDateTime() == null
                    || !request.getNewEndDateTime().isAfter(request.getNewStartDateTime())) {
                throw new BadRequestException("Valid newStartDateTime and newEndDateTime are required when rescheduling");
            }
            Booking target;
            Booking other;
            if (request.getBookingIdToReschedule().equals(a.getId())) {
                target = a;
                other = b;
            } else if (request.getBookingIdToReschedule().equals(b.getId())) {
                target = b;
                other = a;
            } else {
                throw new BadRequestException("bookingIdToReschedule does not belong to this conflict");
            }

            Equipment equipment = equipmentService.requireBookableEquipmentForUpdate(target.getEquipment().getId());
            if (!isOperational(equipment)) {
                throw new ConflictException("Equipment is currently unavailable or under maintenance");
            }

            Optional<Integer> freeUnit = bookingService.findFreeUnitSlot(
                    equipment, request.getNewStartDateTime(), request.getNewEndDateTime(), target.getId());
            if (freeUnit.isEmpty()) {
                throw new ConflictException("No equipment unit is free for the proposed reschedule window");
            }

            target.setStartDateTime(request.getNewStartDateTime());
            target.setEndDateTime(request.getNewEndDateTime());
            target.setAssignedUnitNumber(freeUnit.get());
            BigDecimal hours = bookingService.computeDurationHours(
                    request.getNewStartDateTime(), request.getNewEndDateTime());
            target.setDurationHours(hours);
            target.setEstimatedCost(bookingService.calculateEstimatedCost(equipment, hours, target.getLandArea()));
            bookingRepository.saveAndFlush(target);

            if (isActualConflict(target, other)) {
                throw new ConflictException("Proposed reschedule still overlaps with the conflicting booking");
            }

            bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                    .booking(target)
                    .status(target.getBookingStatus())
                    .note("Rescheduled to resolve conflict " + conflict.getId())
                    .updatedByUser(ownerUser)
                    .build());

            notificationService.publishAfterCommit(
                    target.getFarmer().getUser().getId(),
                    UserRole.FARMER,
                    NotificationType.BOOKING,
                    "Booking Rescheduled",
                    "Booking " + target.getBookingReference() + " was rescheduled to resolve a scheduling conflict.",
                    "/farmer/bookings");
        } else if (isActualConflict(a, b)) {
            throw new ConflictException(
                    "Bookings still overlap on the same unit. Reschedule or cancel one booking before resolving.");
        }

        conflict.setConflictStatus(ConflictStatus.RESOLVED);
        conflict.setResolutionNotes(request.getResolutionNotes().trim());
        conflict.setResolvedByUser(ownerUser);
        conflict.setResolvedAt(Instant.now());
        BookingConflict saved = conflictRepository.save(conflict);

        auditLogService.log(ownerUser, "CONFLICT_RESOLVED", "BookingConflict",
                saved.getId().toString(), "Resolved booking conflict", AuditActionStatus.SUCCESS);

        return toResponse(saved);
    }

    public static Booking[] orderPair(Booking first, Booking second) {
        if (first.getId().toString().compareTo(second.getId().toString()) <= 0) {
            return new Booking[]{first, second};
        }
        return new Booking[]{second, first};
    }

    private boolean isOperational(Equipment equipment) {
        return Boolean.TRUE.equals(equipment.getActive())
                && equipment.getAvailabilityStatus() != EquipmentAvailability.MAINTENANCE
                && equipment.getAvailabilityStatus() != EquipmentAvailability.UNAVAILABLE
                && equipment.getMaintenanceStatus() != MaintenanceCondition.OUT_OF_ORDER
                && equipment.getQuantityAvailable() > 0;
    }

    private boolean overlapsMaintenanceDate(Instant start, Instant end, List<MaintenanceTask> tasks) {
        if (tasks == null || tasks.isEmpty()) {
            return false;
        }
        LocalDate startDate = start.atZone(ZoneOffset.UTC).toLocalDate();
        LocalDate endDate = end.minusNanos(1).atZone(ZoneOffset.UTC).toLocalDate();
        for (MaintenanceTask task : tasks) {
            LocalDate taskStart = task.getScheduledDate();
            LocalDate taskEnd = task.getExpectedCompletionDate() != null
                    ? task.getExpectedCompletionDate() : taskStart;
            if (!endDate.isBefore(taskStart) && !startDate.isAfter(taskEnd)) {
                return true;
            }
        }
        return false;
    }

    private BookingConflictResponse toResponse(BookingConflict c) {
        return BookingConflictResponse.builder()
                .id(c.getId())
                .ownerBusinessId(c.getOwnerBusiness().getId())
                .equipmentId(c.getEquipment().getId())
                .equipmentName(c.getEquipment().getEquipmentName())
                .bookingAId(c.getBookingA().getId())
                .bookingAReference(c.getBookingA().getBookingReference())
                .bookingBId(c.getBookingB().getId())
                .bookingBReference(c.getBookingB().getBookingReference())
                .conflictDate(c.getConflictDate())
                .status(c.getConflictStatus())
                .alternativeSlots(c.getAlternativeSlots())
                .resolutionNotes(c.getResolutionNotes())
                .resolvedByUserId(c.getResolvedByUser() != null ? c.getResolvedByUser().getId() : null)
                .detectedAt(c.getDetectedAt())
                .resolvedAt(c.getResolvedAt())
                .build();
    }
}
