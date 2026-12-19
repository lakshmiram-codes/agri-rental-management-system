package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.common.util.MoneyUtils;
import com.agrirent.dto.request.maintenance.CreateMaintenanceTaskRequest;
import com.agrirent.dto.request.maintenance.ReviewBreakdownRequest;
import com.agrirent.dto.request.maintenance.UpdateMaintenanceTaskRequest;
import com.agrirent.dto.response.maintenance.*;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Service
@RequiredArgsConstructor
public class MaintenanceService {

    private static final String DATE_PRECISION = "FULL_DAY_UTC_DATE";

    private static final Set<BreakdownSeverity> BLOCKING_SEVERITIES = EnumSet.of(
            BreakdownSeverity.HIGH,
            BreakdownSeverity.CRITICAL
    );
    private static final Set<BreakdownStatus> CLOSED_BREAKDOWN_STATUSES = EnumSet.of(
            BreakdownStatus.RESOLVED,
            BreakdownStatus.CLOSED
    );
    private static final Set<MaintenanceTaskStatus> BLOCKING_TASK_STATUSES = EnumSet.of(
            MaintenanceTaskStatus.SCHEDULED,
            MaintenanceTaskStatus.IN_PROGRESS
    );

    private static final Map<BreakdownStatus, Set<BreakdownStatus>> BREAKDOWN_TRANSITIONS =
            new EnumMap<>(BreakdownStatus.class);
    private static final Map<MaintenanceTaskStatus, Set<MaintenanceTaskStatus>> TASK_TRANSITIONS =
            new EnumMap<>(MaintenanceTaskStatus.class);

    static {
        BREAKDOWN_TRANSITIONS.put(BreakdownStatus.REPORTED, EnumSet.of(BreakdownStatus.UNDER_REVIEW));
        BREAKDOWN_TRANSITIONS.put(BreakdownStatus.UNDER_REVIEW, EnumSet.of(
                BreakdownStatus.MAINTENANCE_ASSIGNED, BreakdownStatus.RESOLVED, BreakdownStatus.CLOSED));
        BREAKDOWN_TRANSITIONS.put(BreakdownStatus.MAINTENANCE_ASSIGNED, EnumSet.of(
                BreakdownStatus.IN_PROGRESS, BreakdownStatus.RESOLVED));
        BREAKDOWN_TRANSITIONS.put(BreakdownStatus.IN_PROGRESS, EnumSet.of(BreakdownStatus.RESOLVED));
        BREAKDOWN_TRANSITIONS.put(BreakdownStatus.RESOLVED, EnumSet.of(BreakdownStatus.CLOSED));
        BREAKDOWN_TRANSITIONS.put(BreakdownStatus.CLOSED, EnumSet.noneOf(BreakdownStatus.class));

        TASK_TRANSITIONS.put(MaintenanceTaskStatus.SCHEDULED, EnumSet.of(
                MaintenanceTaskStatus.IN_PROGRESS, MaintenanceTaskStatus.COMPLETED, MaintenanceTaskStatus.CANCELLED));
        TASK_TRANSITIONS.put(MaintenanceTaskStatus.IN_PROGRESS, EnumSet.of(
                MaintenanceTaskStatus.COMPLETED, MaintenanceTaskStatus.CANCELLED));
        TASK_TRANSITIONS.put(MaintenanceTaskStatus.COMPLETED, EnumSet.noneOf(MaintenanceTaskStatus.class));
        TASK_TRANSITIONS.put(MaintenanceTaskStatus.CANCELLED, EnumSet.noneOf(MaintenanceTaskStatus.class));
    }

    private final BreakdownReportRepository breakdownReportRepository;
    private final MaintenanceTaskRepository maintenanceTaskRepository;
    private final MaintenanceRecordRepository maintenanceRecordRepository;
    private final EquipmentRepository equipmentRepository;
    private final OperatorProfileRepository operatorProfileRepository;
    private final BookingRepository bookingRepository;
    private final EquipmentService equipmentService;
    private final BookingService bookingService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    // -------------------------------------------------------------------------
    // Owner Breakdown APIs (reuses Module 7 POST/GET /api/operator/breakdowns)
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<BreakdownDetailResponse> listOwnerBreakdowns(UserPrincipal principal, BreakdownStatus status) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        List<BreakdownReport> reports = (status != null)
                ? breakdownReportRepository.findByOwnerBusinessIdAndBreakdownStatusOrderByCreatedAtDesc(
                        business.getId(), status)
                : breakdownReportRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(business.getId());
        return reports.stream().map(this::toBreakdownDetail).toList();
    }

    @Transactional(readOnly = true)
    public BreakdownDetailResponse getOwnerBreakdown(UserPrincipal principal, UUID breakdownId) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        BreakdownReport report = breakdownReportRepository.findByIdAndOwnerBusinessId(breakdownId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Breakdown report", breakdownId));
        return toBreakdownDetail(report);
    }

    @Transactional
    public BreakdownDetailResponse reviewBreakdown(
            UserPrincipal principal, UUID breakdownId, ReviewBreakdownRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        BreakdownReport report = breakdownReportRepository.findByIdAndOwnerBusinessId(breakdownId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Breakdown report", breakdownId));

        assertBreakdownTransition(report.getBreakdownStatus(), request.getStatus());

        if (request.getReplacementEquipmentId() != null) {
            Equipment replacement = validateReplacementEquipment(business.getId(), report, request.getReplacementEquipmentId());
            report.setReplacementEquipment(replacement);
        }

        if (request.getExpectedAvailabilityDate() != null) {
            report.setExpectedAvailabilityDate(request.getExpectedAvailabilityDate());
        }
        if (request.getResolutionNotes() != null) {
            report.setResolutionNotes(trimToNull(request.getResolutionNotes()));
        }

        User ownerUser = business.getOwnerProfile().getUser();
        report.setBreakdownStatus(request.getStatus());
        report.setReviewedByUser(ownerUser);
        report.setReviewedAt(Instant.now());
        BreakdownReport saved = breakdownReportRepository.saveAndFlush(report);

        // Attempt to restore equipment availability only when no blocking breakdowns or tasks remain.
        if (CLOSED_BREAKDOWN_STATUSES.contains(saved.getBreakdownStatus())) {
            tryRestoreEquipmentAvailability(saved.getEquipment());
        }

        notificationService.publishAfterCommit(
                saved.getReportedByOperator().getUser().getId(),
                UserRole.OPERATOR,
                NotificationType.BREAKDOWN,
                "Breakdown Status Updated",
                saved.getEquipment().getEquipmentName() + " breakdown moved to " + saved.getBreakdownStatus(),
                "/operator/breakdowns");

        auditLogService.log(ownerUser, "BREAKDOWN_REVIEWED", "BreakdownReport",
                saved.getId().toString(),
                "Updated breakdown status to " + saved.getBreakdownStatus(),
                AuditActionStatus.SUCCESS);

        return toBreakdownDetail(saved);
    }

    // -------------------------------------------------------------------------
    // Owner Maintenance Task APIs
    // -------------------------------------------------------------------------

    @Transactional
    public MaintenanceTaskResponse createMaintenanceTask(
            UserPrincipal principal, CreateMaintenanceTaskRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        Equipment equipment = equipmentRepository.findByIdAndOwnerBusinessId(request.getEquipmentId(), business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Equipment", request.getEquipmentId()));

        if (request.getExpectedCompletionDate() != null
                && request.getExpectedCompletionDate().isBefore(request.getScheduledDate())) {
            throw new BadRequestException("expectedCompletionDate cannot be before scheduledDate");
        }

        OperatorProfile assignedOperator = null;
        if (request.getAssignedOperatorId() != null) {
            assignedOperator = operatorProfileRepository
                    .findByIdAndOwnerBusinessId(request.getAssignedOperatorId(), business.getId())
                    .filter(op -> Boolean.TRUE.equals(op.getActive()))
                    .orElseThrow(() -> new ResourceNotFoundException("Active operator", request.getAssignedOperatorId()));
        }

        BreakdownReport breakdownReport = null;
        if (request.getBreakdownReportId() != null) {
            breakdownReport = breakdownReportRepository
                    .findByIdAndOwnerBusinessId(request.getBreakdownReportId(), business.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Breakdown report", request.getBreakdownReportId()));
            if (breakdownReport.getBreakdownStatus() == BreakdownStatus.UNDER_REVIEW) {
                breakdownReport.setBreakdownStatus(BreakdownStatus.MAINTENANCE_ASSIGNED);
                breakdownReportRepository.save(breakdownReport);
            }
        }

        MaintenanceTask saved = maintenanceTaskRepository.save(MaintenanceTask.builder()
                .equipment(equipment)
                .ownerBusiness(business)
                .assignedOperator(assignedOperator)
                .breakdownReport(breakdownReport)
                .title(request.getTitle().trim())
                .description(request.getDescription().trim())
                .scheduledDate(request.getScheduledDate())
                .expectedCompletionDate(request.getExpectedCompletionDate())
                .taskStatus(MaintenanceTaskStatus.SCHEDULED)
                .costEstimate(request.getCostEstimate() != null ? MoneyUtils.normalize(request.getCostEstimate()) : null)
                .build());

        if (assignedOperator != null) {
            notificationService.publishAfterCommit(
                    assignedOperator.getUser().getId(),
                    UserRole.OPERATOR,
                    NotificationType.MAINTENANCE,
                    "Maintenance Task Assigned",
                    "Assigned maintenance task: " + saved.getTitle() + " on " + equipment.getEquipmentName(),
                    "/operator/maintenance");
        }

        auditLogService.log(business.getOwnerProfile().getUser(), "MAINTENANCE_TASK_CREATED",
                "MaintenanceTask", saved.getId().toString(),
                "Created maintenance task on " + equipment.getEquipmentName(),
                AuditActionStatus.SUCCESS);

        return toTaskResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<MaintenanceTaskResponse> listOwnerTasks(UserPrincipal principal) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        return maintenanceTaskRepository.findByOwnerBusinessIdOrderByScheduledDateAsc(business.getId())
                .stream()
                .map(this::toTaskResponse)
                .toList();
    }

    @Transactional
    public MaintenanceTaskResponse updateOwnerTask(
            UserPrincipal principal, UUID taskId, UpdateMaintenanceTaskRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        MaintenanceTask task = maintenanceTaskRepository.findByIdAndOwnerBusinessId(taskId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance task", taskId));

        if (request.getAssignedOperatorId() != null) {
            OperatorProfile op = operatorProfileRepository
                    .findByIdAndOwnerBusinessId(request.getAssignedOperatorId(), business.getId())
                    .filter(o -> Boolean.TRUE.equals(o.getActive()))
                    .orElseThrow(() -> new ResourceNotFoundException("Active operator", request.getAssignedOperatorId()));
            task.setAssignedOperator(op);
        }

        return applyTaskUpdate(task, business.getOwnerProfile().getUser(), request);
    }

    // -------------------------------------------------------------------------
    // Operator Maintenance Task APIs (strictly assigned operator only)
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<MaintenanceTaskResponse> listOperatorTasks(UserPrincipal principal) {
        OperatorProfile operator = operatorProfileRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Operator profile not found for current user"));
        return maintenanceTaskRepository.findByAssignedOperatorIdOrderByScheduledDateAsc(operator.getId())
                .stream()
                .map(this::toTaskResponse)
                .toList();
    }

    @Transactional
    public MaintenanceTaskResponse updateOperatorTask(
            UserPrincipal principal, UUID taskId, UpdateMaintenanceTaskRequest request) {
        OperatorProfile operator = operatorProfileRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Operator profile not found for current user"));
        MaintenanceTask task = maintenanceTaskRepository.findByIdAndAssignedOperatorId(taskId, operator.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance task", taskId));

        // Operators cannot reassign tasks to someone else.
        return applyTaskUpdate(task, operator.getUser(), request);
    }

    // -------------------------------------------------------------------------
    // Shared Helpers
    // -------------------------------------------------------------------------

    private MaintenanceTaskResponse applyTaskUpdate(
            MaintenanceTask task, User actor, UpdateMaintenanceTaskRequest request) {
        if (request.getStatus() != null && request.getStatus() != task.getTaskStatus()) {
            assertTaskTransition(task.getTaskStatus(), request.getStatus());
            task.setTaskStatus(request.getStatus());
            if (request.getStatus() == MaintenanceTaskStatus.COMPLETED) {
                task.setCompletedAt(Instant.now());
            }
        }

        if (request.getExpectedCompletionDate() != null) {
            if (request.getExpectedCompletionDate().isBefore(task.getScheduledDate())) {
                throw new BadRequestException("expectedCompletionDate cannot be before scheduledDate");
            }
            task.setExpectedCompletionDate(request.getExpectedCompletionDate());
        }
        if (request.getCostEstimate() != null) {
            task.setCostEstimate(MoneyUtils.normalize(request.getCostEstimate()));
        }

        MaintenanceTask savedTask = maintenanceTaskRepository.saveAndFlush(task);

        // Append-only repair history: never overwrites or deletes prior MaintenanceRecord rows.
        if (trimToNull(request.getRepairNotes()) != null) {
            maintenanceRecordRepository.save(MaintenanceRecord.builder()
                    .maintenanceTask(savedTask)
                    .equipment(savedTask.getEquipment())
                    .performedByUser(actor)
                    .repairNotes(request.getRepairNotes().trim())
                    .partsReplaced(trimToNull(request.getPartsReplaced()))
                    .actualCost(request.getActualCost() != null ? MoneyUtils.normalize(request.getActualCost()) : null)
                    .downtimeHours(request.getDowntimeHours())
                    .conditionAfterRepair(request.getConditionAfterRepair())
                    .build());

            if (request.getConditionAfterRepair() != null) {
                Equipment eq = savedTask.getEquipment();
                eq.setMaintenanceStatus(request.getConditionAfterRepair());
                equipmentRepository.save(eq);
            }
        }

        if (savedTask.getTaskStatus() == MaintenanceTaskStatus.COMPLETED
                || savedTask.getTaskStatus() == MaintenanceTaskStatus.CANCELLED) {
            tryRestoreEquipmentAvailability(savedTask.getEquipment());
            notificationService.publishAfterCommit(
                    savedTask.getOwnerBusiness().getOwnerProfile().getUser().getId(),
                    UserRole.OWNER,
                    NotificationType.MAINTENANCE,
                    "Maintenance Task " + savedTask.getTaskStatus(),
                    savedTask.getTitle() + " on " + savedTask.getEquipment().getEquipmentName(),
                    "/owner/maintenance");
        }

        auditLogService.log(actor, "MAINTENANCE_TASK_UPDATED", "MaintenanceTask",
                savedTask.getId().toString(),
                "Updated maintenance task status to " + savedTask.getTaskStatus(),
                AuditActionStatus.SUCCESS);

        return toTaskResponse(savedTask);
    }

    private Equipment validateReplacementEquipment(UUID businessId, BreakdownReport report, UUID replacementId) {
        if (replacementId.equals(report.getEquipment().getId())) {
            throw new BadRequestException("Replacement equipment must be different from the broken equipment");
        }
        Equipment replacement = equipmentRepository.findByIdAndOwnerBusinessId(replacementId, businessId)
                .orElseThrow(() -> new ResourceNotFoundException("Replacement equipment", replacementId));

        if (!Boolean.TRUE.equals(replacement.getActive())
                || replacement.getAvailabilityStatus() == EquipmentAvailability.MAINTENANCE
                || replacement.getAvailabilityStatus() == EquipmentAvailability.UNAVAILABLE
                || replacement.getMaintenanceStatus() == MaintenanceCondition.OUT_OF_ORDER
                || replacement.getQuantityAvailable() <= 0) {
            throw new ConflictException("Replacement equipment is not operational or has no available capacity");
        }

        // Check unresolved blocking breakdowns on replacement
        if (breakdownReportRepository.existsByEquipmentIdAndSeverityInAndBreakdownStatusNotIn(
                replacement.getId(), BLOCKING_SEVERITIES, CLOSED_BREAKDOWN_STATUSES)) {
            throw new ConflictException("Replacement equipment has unresolved HIGH/CRITICAL breakdown(s)");
        }

        // Check overlapping maintenance tasks & active reservations against affected booking window
        Instant checkStart;
        Instant checkEnd;
        if (report.getAffectedBooking() != null) {
            checkStart = report.getAffectedBooking().getStartDateTime();
            checkEnd = report.getAffectedBooking().getEndDateTime();
        } else {
            checkStart = report.getBreakdownDate().atStartOfDay(ZoneOffset.UTC).toInstant();
            checkEnd = checkStart.plusSeconds(86_400);
        }

        List<MaintenanceTask> blockingTasks = maintenanceTaskRepository
                .findByEquipmentIdAndTaskStatusIn(replacement.getId(), BLOCKING_TASK_STATUSES);
        LocalDate reqStartDate = checkStart.atZone(ZoneOffset.UTC).toLocalDate();
        LocalDate reqEndDate = checkEnd.minusNanos(1).atZone(ZoneOffset.UTC).toLocalDate();
        for (MaintenanceTask task : blockingTasks) {
            LocalDate ts = task.getScheduledDate();
            LocalDate te = task.getExpectedCompletionDate() != null ? task.getExpectedCompletionDate() : ts;
            if (!reqEndDate.isBefore(ts) && !reqStartDate.isAfter(te)) {
                throw new ConflictException("Replacement equipment has blocking maintenance scheduled on " + ts);
            }
        }

        if (bookingService.findFreeUnitSlot(replacement, checkStart, checkEnd, null).isEmpty()) {
            throw new ConflictException("Replacement equipment has no free unit slot for the required period");
        }

        return replacement;
    }

    /**
     * Restores equipment from {@code MAINTENANCE} back to {@code AVAILABLE} ONLY when:
     * no unresolved HIGH/CRITICAL breakdowns remain, no SCHEDULED/IN_PROGRESS maintenance
     * tasks remain, equipment is active, and maintenanceStatus is not OUT_OF_ORDER.
     */
    private void tryRestoreEquipmentAvailability(Equipment equipment) {
        if (!Boolean.TRUE.equals(equipment.getActive())
                || equipment.getAvailabilityStatus() != EquipmentAvailability.MAINTENANCE
                || equipment.getMaintenanceStatus() == MaintenanceCondition.OUT_OF_ORDER) {
            return;
        }
        boolean hasOpenBlockingBreakdown = breakdownReportRepository
                .existsByEquipmentIdAndSeverityInAndBreakdownStatusNotIn(
                        equipment.getId(), BLOCKING_SEVERITIES, CLOSED_BREAKDOWN_STATUSES);
        boolean hasOpenMaintenanceTask = maintenanceTaskRepository
                .existsByEquipmentIdAndTaskStatusIn(equipment.getId(), BLOCKING_TASK_STATUSES);

        if (!hasOpenBlockingBreakdown && !hasOpenMaintenanceTask) {
            equipment.setAvailabilityStatus(EquipmentAvailability.AVAILABLE);
            equipmentRepository.save(equipment);
        }
    }

    private List<AffectedBookingSummary> findAffectedBookings(BreakdownReport report) {
        Instant windowStart = report.getAffectedBooking() != null
                ? report.getAffectedBooking().getStartDateTime()
                : report.getBreakdownDate().atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant windowEnd = report.getExpectedAvailabilityDate() != null
                ? report.getExpectedAvailabilityDate().plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant()
                : (report.getAffectedBooking() != null
                        ? report.getAffectedBooking().getEndDateTime()
                        : windowStart.plusSeconds(86_400));

        return bookingRepository.findOverlappingBookings(
                        report.getEquipment().getId(),
                        BookingStateMachine.RESERVING_STATUSES,
                        windowStart,
                        windowEnd,
                        null)
                .stream()
                .map(b -> AffectedBookingSummary.builder()
                        .bookingId(b.getId())
                        .bookingReference(b.getBookingReference())
                        .status(b.getBookingStatus())
                        .assignedUnitNumber(b.getAssignedUnitNumber())
                        .startDateTime(b.getStartDateTime())
                        .endDateTime(b.getEndDateTime())
                        .farmerName(b.getFarmer().getUser().getFullName())
                        .build())
                .toList();
    }

    private BreakdownDetailResponse toBreakdownDetail(BreakdownReport r) {
        return BreakdownDetailResponse.builder()
                .id(r.getId())
                .equipmentId(r.getEquipment().getId())
                .equipmentName(r.getEquipment().getEquipmentName())
                .ownerBusinessId(r.getOwnerBusiness().getId())
                .reportedByOperatorId(r.getReportedByOperator().getId())
                .reportedByOperatorName(r.getReportedByOperator().getUser().getFullName())
                .relatedJobId(r.getRelatedJob() != null ? r.getRelatedJob().getId() : null)
                .affectedBookingId(r.getAffectedBooking() != null ? r.getAffectedBooking().getId() : null)
                .breakdownDate(r.getBreakdownDate())
                .issueTitle(r.getIssueTitle())
                .description(r.getDescription())
                .severity(r.getSeverity())
                .status(r.getBreakdownStatus())
                .replacementEquipmentId(r.getReplacementEquipment() != null
                        ? r.getReplacementEquipment().getId() : null)
                .replacementEquipmentName(r.getReplacementEquipment() != null
                        ? r.getReplacementEquipment().getEquipmentName() : null)
                .expectedAvailabilityDate(r.getExpectedAvailabilityDate())
                .resolutionNotes(r.getResolutionNotes())
                .reviewedByUserId(r.getReviewedByUser() != null ? r.getReviewedByUser().getId() : null)
                .reviewedAt(r.getReviewedAt())
                .affectedBookings(findAffectedBookings(r))
                .maintenanceCheckPrecision(DATE_PRECISION)
                .createdAt(r.getCreatedAt())
                .updatedAt(r.getUpdatedAt())
                .build();
    }

    private MaintenanceTaskResponse toTaskResponse(MaintenanceTask task) {
        List<MaintenanceRecordResponse> records = maintenanceRecordRepository
                .findByMaintenanceTaskIdOrderByRecordedAtDesc(task.getId())
                .stream()
                .map(rec -> MaintenanceRecordResponse.builder()
                        .id(rec.getId())
                        .maintenanceTaskId(task.getId())
                        .equipmentId(rec.getEquipment().getId())
                        .performedByUserId(rec.getPerformedByUser().getId())
                        .performedByName(rec.getPerformedByUser().getFullName())
                        .repairNotes(rec.getRepairNotes())
                        .partsReplaced(rec.getPartsReplaced())
                        .actualCost(rec.getActualCost() != null ? MoneyUtils.normalize(rec.getActualCost()) : null)
                        .downtimeHours(rec.getDowntimeHours())
                        .conditionAfterRepair(rec.getConditionAfterRepair())
                        .recordedAt(rec.getRecordedAt())
                        .build())
                .toList();

        return MaintenanceTaskResponse.builder()
                .id(task.getId())
                .equipmentId(task.getEquipment().getId())
                .equipmentName(task.getEquipment().getEquipmentName())
                .ownerBusinessId(task.getOwnerBusiness().getId())
                .assignedOperatorId(task.getAssignedOperator() != null ? task.getAssignedOperator().getId() : null)
                .assignedOperatorName(task.getAssignedOperator() != null
                        ? task.getAssignedOperator().getUser().getFullName() : null)
                .breakdownReportId(task.getBreakdownReport() != null ? task.getBreakdownReport().getId() : null)
                .title(task.getTitle())
                .description(task.getDescription())
                .scheduledDate(task.getScheduledDate())
                .expectedCompletionDate(task.getExpectedCompletionDate())
                .status(task.getTaskStatus())
                .costEstimate(task.getCostEstimate() != null ? MoneyUtils.normalize(task.getCostEstimate()) : null)
                .completedAt(task.getCompletedAt())
                .records(records)
                .maintenanceCheckPrecision(DATE_PRECISION)
                .createdAt(task.getCreatedAt())
                .updatedAt(task.getUpdatedAt())
                .build();
    }

    private void assertBreakdownTransition(BreakdownStatus from, BreakdownStatus to) {
        if (!BREAKDOWN_TRANSITIONS.getOrDefault(from, Set.of()).contains(to)) {
            throw new InvalidStateTransitionException(
                    "Invalid breakdown status transition from " + from + " to " + to);
        }
    }

    private void assertTaskTransition(MaintenanceTaskStatus from, MaintenanceTaskStatus to) {
        if (!TASK_TRANSITIONS.getOrDefault(from, Set.of()).contains(to)) {
            throw new InvalidStateTransitionException(
                    "Invalid maintenance task status transition from " + from + " to " + to);
        }
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
