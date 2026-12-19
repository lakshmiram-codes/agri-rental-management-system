package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.dto.request.job.RaiseDisputeRequest;
import com.agrirent.dto.request.job.VerifyWorkRequest;
import com.agrirent.dto.response.job.JobExecutionRecordResponse;
import com.agrirent.dto.response.job.WorkDisputeResponse;
import com.agrirent.dto.response.job.WorkVerificationResponse;
import com.agrirent.entity.*;
import com.agrirent.mapper.JobMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkVerificationService {

    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final JobRepository jobRepository;
    private final JobExecutionRecordRepository executionRecordRepository;
    private final JobEvidenceRepository evidenceRepository;
    private final WorkDisputeRepository disputeRepository;
    private final FarmerProfileRepository farmerProfileRepository;
    private final EquipmentService equipmentService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final JobMapper jobMapper;

    @Transactional(readOnly = true)
    public WorkVerificationResponse getVerification(UserPrincipal principal, UUID bookingId) {
        Booking booking = requireAuthorizedViewer(principal, bookingId);
        return buildVerificationResponse(booking);
    }

    @Transactional
    public WorkVerificationResponse verifyWork(
            UserPrincipal principal, UUID bookingId, VerifyWorkRequest request) {
        FarmerProfile farmer = requireFarmerProfile(principal.getId());
        Booking booking = bookingRepository.findByIdAndFarmerId(bookingId, farmer.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));

        Job job = jobRepository.findByBookingId(booking.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Job for booking", bookingId));

        if (job.getJobStatus() != JobStatus.COMPLETED) {
            throw new InvalidStateTransitionException(
                    "Work can only be verified after job is COMPLETED; current status is " + job.getJobStatus());
        }
        BookingStateMachine.assertTransition(booking.getBookingStatus(), BookingStatus.VERIFIED);

        Instant now = Instant.now();
        String notes = (request != null && request.getNotes() != null && !request.getNotes().isBlank())
                ? request.getNotes().trim() : null;

        job.setVerificationStatus(WorkVerificationStatus.VERIFIED);
        job.setVerificationNotes(notes);
        job.setVerifiedByUser(farmer.getUser());
        job.setVerifiedAt(now);
        jobRepository.save(job);

        booking.setBookingStatus(BookingStatus.VERIFIED);
        bookingRepository.save(booking);
        bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                .booking(booking)
                .status(BookingStatus.VERIFIED)
                .note(notes != null ? notes : "Work verified by farmer")
                .updatedByUser(farmer.getUser())
                .build());

        notificationService.publishAfterCommit(
                booking.getOwnerBusiness().getOwnerProfile().getUser().getId(),
                UserRole.OWNER,
                NotificationType.JOB,
                "Work Verified",
                "Farmer verified work for booking " + booking.getBookingReference(),
                "/owner/bookings");

        auditLogService.log(farmer.getUser(), "WORK_VERIFIED", "Booking",
                booking.getId().toString(),
                "Verified completed work for booking " + booking.getBookingReference(),
                AuditActionStatus.SUCCESS);

        return buildVerificationResponse(booking);
    }

    @Transactional
    public WorkDisputeResponse raiseDispute(
            UserPrincipal principal, UUID bookingId, RaiseDisputeRequest request) {
        FarmerProfile farmer = requireFarmerProfile(principal.getId());
        Booking booking = bookingRepository.findByIdAndFarmerId(bookingId, farmer.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));

        Job job = jobRepository.findByBookingId(booking.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Job for booking", bookingId));

        if (job.getJobStatus() != JobStatus.COMPLETED) {
            throw new InvalidStateTransitionException(
                    "Disputes can only be raised after job is COMPLETED; current status is " + job.getJobStatus());
        }

        String reason = request.getReason().trim();
        WorkDispute dispute = disputeRepository.save(WorkDispute.builder()
                .booking(booking)
                .job(job)
                .raisedByFarmer(farmer)
                .reason(reason)
                .status(DisputeStatus.OPEN)
                .build());

        job.setVerificationStatus(WorkVerificationStatus.DISPUTED);
        job.setDisputeReason(reason);
        jobRepository.save(job);

        if (booking.getBookingStatus() != BookingStatus.DISPUTED) {
            BookingStateMachine.assertTransition(booking.getBookingStatus(), BookingStatus.DISPUTED);
            booking.setBookingStatus(BookingStatus.DISPUTED);
            bookingRepository.save(booking);
            bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                    .booking(booking)
                    .status(BookingStatus.DISPUTED)
                    .note(reason)
                    .updatedByUser(farmer.getUser())
                    .build());
        }

        notificationService.publishAfterCommit(
                booking.getOwnerBusiness().getOwnerProfile().getUser().getId(),
                UserRole.OWNER,
                NotificationType.JOB,
                "Work Dispute Raised",
                "Farmer raised a dispute on booking " + booking.getBookingReference(),
                "/owner/bookings");

        auditLogService.log(farmer.getUser(), "WORK_DISPUTED", "WorkDispute",
                dispute.getId().toString(),
                "Raised dispute on booking " + booking.getBookingReference(),
                AuditActionStatus.WARNING);

        return jobMapper.toDisputeResponse(dispute);
    }

    @Transactional(readOnly = true)
    public List<WorkDisputeResponse> listDisputes(UserPrincipal principal, UUID bookingId) {
        Booking booking = requireAuthorizedViewer(principal, bookingId);
        return disputeRepository.findByBookingIdOrderByCreatedAtDesc(booking.getId())
                .stream()
                .map(jobMapper::toDisputeResponse)
                .toList();
    }

    private WorkVerificationResponse buildVerificationResponse(Booking booking) {
        Job job = jobRepository.findByBookingId(booking.getId()).orElse(null);
        JobExecutionRecordResponse execResponse = null;
        if (job != null) {
            JobExecutionRecord rec = executionRecordRepository.findByJobId(job.getId()).orElse(null);
            List<JobEvidence> ev = rec != null
                    ? evidenceRepository.findByExecutionRecordIdOrderByUploadedAtAsc(rec.getId())
                    : List.of();
            execResponse = jobMapper.toExecutionResponse(rec, ev);
        }
        List<WorkDisputeResponse> disputes = disputeRepository.findByBookingIdOrderByCreatedAtDesc(booking.getId())
                .stream()
                .map(jobMapper::toDisputeResponse)
                .toList();

        return WorkVerificationResponse.builder()
                .bookingId(booking.getId())
                .bookingReference(booking.getBookingReference())
                .bookingStatus(booking.getBookingStatus())
                .jobId(job != null ? job.getId() : null)
                .jobStatus(job != null ? job.getJobStatus() : null)
                .verificationStatus(job != null ? job.getVerificationStatus() : null)
                .verificationNotes(job != null ? job.getVerificationNotes() : null)
                .disputeReason(job != null ? job.getDisputeReason() : null)
                .verifiedByUserId(job != null && job.getVerifiedByUser() != null
                        ? job.getVerifiedByUser().getId() : null)
                .verifiedAt(job != null ? job.getVerifiedAt() : null)
                .executionRecord(execResponse)
                .disputes(disputes)
                .build();
    }

    private Booking requireAuthorizedViewer(UserPrincipal principal, UUID bookingId) {
        if (principal.getRole() == UserRole.FARMER) {
            FarmerProfile farmer = requireFarmerProfile(principal.getId());
            return bookingRepository.findByIdAndFarmerId(bookingId, farmer.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));
        } else if (principal.getRole() == UserRole.OWNER) {
            RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
            return bookingRepository.findByIdAndOwnerBusinessId(bookingId, business.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));
        }
        throw new ForbiddenException("Access to this verification record is not permitted");
    }

    private FarmerProfile requireFarmerProfile(UUID userId) {
        return farmerProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found for current user"));
    }
}
