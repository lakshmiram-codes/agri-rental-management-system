package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.dto.request.job.*;
import com.agrirent.dto.response.job.BreakdownReportResponse;
import com.agrirent.dto.response.job.JobResponse;
import com.agrirent.dto.response.job.OperatorProfileResponse;
import com.agrirent.entity.*;
import com.agrirent.mapper.JobMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OperatorService {

    private final OperatorProfileRepository operatorProfileRepository;
    private final JobRepository jobRepository;
    private final JobExecutionRecordRepository executionRecordRepository;
    private final JobEvidenceRepository evidenceRepository;
    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final EquipmentRepository equipmentRepository;
    private final BreakdownReportRepository breakdownReportRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final JobMapper jobMapper;

    @Transactional(readOnly = true)
    public OperatorProfileResponse getProfile(UserPrincipal principal) {
        OperatorProfile operator = requireOperatorProfile(principal.getId());
        return jobMapper.toOperatorResponse(operator);
    }

    @Transactional(readOnly = true)
    public List<JobResponse> listAssignedJobs(UserPrincipal principal) {
        OperatorProfile operator = requireOperatorProfile(principal.getId());
        return jobRepository.findByOperatorIdOrderByScheduledStartDateTimeAsc(operator.getId())
                .stream()
                .map(this::buildJobResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public JobResponse getAssignedJob(UserPrincipal principal, UUID jobId) {
        OperatorProfile operator = requireOperatorProfile(principal.getId());
        Job job = requireOwnedJob(operator.getId(), jobId);
        return buildJobResponse(job);
    }

    @Transactional
    public JobResponse startJob(UserPrincipal principal, UUID jobId) {
        OperatorProfile operator = requireOperatorProfile(principal.getId());
        Job job = requireOwnedJob(operator.getId(), jobId);

        if (job.getJobStatus() != JobStatus.ASSIGNED) {
            throw new InvalidStateTransitionException(
                    "Only ASSIGNED jobs can be started; current status is " + job.getJobStatus());
        }

        Instant now = Instant.now();
        job.setJobStatus(JobStatus.IN_PROGRESS);
        job.setStartedAt(now);
        Job savedJob = jobRepository.save(job);

        operator.setAvailabilityStatus(OperatorAvailability.ON_JOB);
        operatorProfileRepository.save(operator);

        JobExecutionRecord record = executionRecordRepository.findByJobId(savedJob.getId())
                .orElseGet(() -> JobExecutionRecord.builder().job(savedJob).build());
        record.setStartTime(now);
        executionRecordRepository.save(record);

        Booking booking = savedJob.getBooking();
        if (BookingStateMachine.canTransition(booking.getBookingStatus(), BookingStatus.IN_PROGRESS)) {
            booking.setBookingStatus(BookingStatus.IN_PROGRESS);
            bookingRepository.save(booking);
            bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                    .booking(booking)
                    .status(BookingStatus.IN_PROGRESS)
                    .note("Job started by operator " + operator.getUser().getFullName())
                    .updatedByUser(operator.getUser())
                    .build());
        }

        notificationService.publishAfterCommit(
                booking.getFarmer().getUser().getId(),
                UserRole.FARMER,
                NotificationType.JOB,
                "Work Started",
                "Operator started work on booking " + booking.getBookingReference(),
                "/farmer/bookings");

        auditLogService.log(operator.getUser(), "JOB_STARTED", "Job", savedJob.getId().toString(),
                "Started job for booking " + booking.getBookingReference(), AuditActionStatus.SUCCESS);

        return buildJobResponse(savedJob);
    }

    @Transactional
    public JobResponse updateProgress(
            UserPrincipal principal, UUID jobId, UpdateJobProgressRequest request) {
        OperatorProfile operator = requireOperatorProfile(principal.getId());
        Job job = requireOwnedJob(operator.getId(), jobId);

        if (job.getJobStatus() != JobStatus.IN_PROGRESS) {
            throw new InvalidStateTransitionException(
                    "Progress can only be updated for IN_PROGRESS jobs; current status is " + job.getJobStatus());
        }

        job.setProgressPercent(request.getProgressPercent());
        Job saved = jobRepository.save(job);
        return buildJobResponse(saved);
    }

    @Transactional
    public JobResponse completeJob(UserPrincipal principal, UUID jobId, CompleteJobRequest request) {
        OperatorProfile operator = requireOperatorProfile(principal.getId());
        Job job = requireOwnedJob(operator.getId(), jobId);

        if (job.getJobStatus() != JobStatus.IN_PROGRESS) {
            throw new InvalidStateTransitionException(
                    "Only IN_PROGRESS jobs can be completed; current status is " + job.getJobStatus());
        }

        if (request.getEndMeterReading().compareTo(request.getStartMeterReading()) < 0) {
            throw new BadRequestException("endMeterReading cannot be less than startMeterReading");
        }

        Instant now = Instant.now();
        JobExecutionRecord record = executionRecordRepository.findByJobId(job.getId())
                .orElseGet(() -> JobExecutionRecord.builder().job(job).startTime(job.getStartedAt()).build());
        record.setCompletionTime(now);
        record.setSubmittedAt(now);
        record.setWorkingHours(request.getWorkingHours().setScale(2, RoundingMode.HALF_UP));
        record.setStartMeterReading(request.getStartMeterReading().setScale(2, RoundingMode.HALF_UP));
        record.setEndMeterReading(request.getEndMeterReading().setScale(2, RoundingMode.HALF_UP));
        record.setAreaCovered(request.getAreaCovered().setScale(2, RoundingMode.HALF_UP));
        record.setDieselConsumptionLiters(request.getDieselConsumptionLiters().setScale(2, RoundingMode.HALF_UP));
        record.setWorkNotes(trimToNull(request.getWorkNotes()));
        JobExecutionRecord savedRecord = executionRecordRepository.save(record);

        List<JobEvidence> savedEvidence = new ArrayList<>();
        if (request.getEvidenceReferences() != null) {
            for (EvidenceReferenceRequest ref : request.getEvidenceReferences()) {
                savedEvidence.add(evidenceRepository.save(JobEvidence.builder()
                        .executionRecord(savedRecord)
                        .fileName(ref.getFileName().trim())
                        .referenceUrl(ref.getReferenceUrl().trim())
                        .contentType(trimToNull(ref.getContentType()))
                        .notes(trimToNull(ref.getNotes()))
                        .uploadedByUser(operator.getUser())
                        .build()));
            }
        }

        job.setJobStatus(JobStatus.COMPLETED);
        job.setProgressPercent(100);
        job.setCompletedAt(now);
        job.setVerificationStatus(WorkVerificationStatus.PENDING_REVIEW);
        Job savedJob = jobRepository.save(job);

        operator.setAvailabilityStatus(OperatorAvailability.AVAILABLE);
        operatorProfileRepository.save(operator);

        Booking booking = savedJob.getBooking();
        if (BookingStateMachine.canTransition(booking.getBookingStatus(), BookingStatus.COMPLETED)) {
            booking.setBookingStatus(BookingStatus.COMPLETED);
            bookingRepository.save(booking);
            bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                    .booking(booking)
                    .status(BookingStatus.COMPLETED)
                    .note("Job completed; awaiting farmer verification")
                    .updatedByUser(operator.getUser())
                    .build());
        }

        notificationService.publishAfterCommit(
                booking.getFarmer().getUser().getId(),
                UserRole.FARMER,
                NotificationType.JOB,
                "Work Completed — Please Verify",
                "Work for booking " + booking.getBookingReference() + " is complete and ready for verification.",
                "/farmer/verification");
        notificationService.publishAfterCommit(
                savedJob.getOwnerBusiness().getOwnerProfile().getUser().getId(),
                UserRole.OWNER,
                NotificationType.JOB,
                "Job Completed",
                "Operator completed booking " + booking.getBookingReference(),
                "/owner/bookings");

        auditLogService.log(operator.getUser(), "JOB_COMPLETED", "Job", savedJob.getId().toString(),
                "Completed job for booking " + booking.getBookingReference(), AuditActionStatus.SUCCESS);

        return jobMapper.toJobResponse(savedJob, savedRecord, savedEvidence);
    }

    @Transactional
    public BreakdownReportResponse submitBreakdownReport(
            UserPrincipal principal, CreateBreakdownReportRequest request) {
        OperatorProfile operator = requireOperatorProfile(principal.getId());
        if (operator.getOwnerBusiness() == null) {
            throw new ForbiddenException("Operator is not linked to any rental business");
        }

        Equipment equipment = equipmentRepository.findByIdAndOwnerBusinessId(
                        request.getEquipmentId(), operator.getOwnerBusiness().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Equipment", request.getEquipmentId()));

        Job relatedJob = null;
        if (request.getRelatedJobId() != null) {
            relatedJob = requireOwnedJob(operator.getId(), request.getRelatedJobId());
        }

        Booking affectedBooking = null;
        if (request.getAffectedBookingId() != null) {
            affectedBooking = bookingRepository.findByIdAndOwnerBusinessId(
                            request.getAffectedBookingId(), operator.getOwnerBusiness().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Booking", request.getAffectedBookingId()));
        } else if (relatedJob != null) {
            affectedBooking = relatedJob.getBooking();
        }

        if (request.getSeverity() == BreakdownSeverity.HIGH
                || request.getSeverity() == BreakdownSeverity.CRITICAL) {
            equipment.setAvailabilityStatus(EquipmentAvailability.MAINTENANCE);
            if (request.getSeverity() == BreakdownSeverity.CRITICAL) {
                equipment.setMaintenanceStatus(MaintenanceCondition.OUT_OF_ORDER);
            } else if (equipment.getMaintenanceStatus() != MaintenanceCondition.OUT_OF_ORDER) {
                equipment.setMaintenanceStatus(MaintenanceCondition.NEEDS_SERVICE);
            }
            equipmentRepository.save(equipment);
        }

        BreakdownReport saved = breakdownReportRepository.save(BreakdownReport.builder()
                .equipment(equipment)
                .ownerBusiness(operator.getOwnerBusiness())
                .reportedByOperator(operator)
                .relatedJob(relatedJob)
                .affectedBooking(affectedBooking)
                .breakdownDate(request.getBreakdownDate() != null ? request.getBreakdownDate() : LocalDate.now())
                .issueTitle(request.getIssueTitle().trim())
                .description(request.getDescription().trim())
                .severity(request.getSeverity())
                .breakdownStatus(BreakdownStatus.REPORTED)
                .build());

        notificationService.publishAfterCommit(
                operator.getOwnerBusiness().getOwnerProfile().getUser().getId(),
                UserRole.OWNER,
                NotificationType.BREAKDOWN,
                "Breakdown Reported (" + saved.getSeverity() + ")",
                equipment.getEquipmentName() + ": " + saved.getIssueTitle(),
                "/owner/maintenance");

        auditLogService.log(operator.getUser(), "BREAKDOWN_REPORTED", "BreakdownReport",
                saved.getId().toString(),
                "Reported " + saved.getSeverity() + " breakdown on " + equipment.getEquipmentName(),
                AuditActionStatus.WARNING);

        return jobMapper.toBreakdownResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<BreakdownReportResponse> listMyBreakdowns(UserPrincipal principal) {
        OperatorProfile operator = requireOperatorProfile(principal.getId());
        return breakdownReportRepository.findByReportedByOperatorIdOrderByCreatedAtDesc(operator.getId())
                .stream()
                .map(jobMapper::toBreakdownResponse)
                .toList();
    }

    private JobResponse buildJobResponse(Job job) {
        JobExecutionRecord record = executionRecordRepository.findByJobId(job.getId()).orElse(null);
        List<JobEvidence> evidence = record != null
                ? evidenceRepository.findByExecutionRecordIdOrderByUploadedAtAsc(record.getId())
                : List.of();
        return jobMapper.toJobResponse(job, record, evidence);
    }

    private OperatorProfile requireOperatorProfile(UUID userId) {
        return operatorProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Operator profile not found for current user"));
    }

    private Job requireOwnedJob(UUID operatorId, UUID jobId) {
        return jobRepository.findByIdAndOperatorId(jobId, operatorId)
                .orElseThrow(() -> new ResourceNotFoundException("Job", jobId));
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
