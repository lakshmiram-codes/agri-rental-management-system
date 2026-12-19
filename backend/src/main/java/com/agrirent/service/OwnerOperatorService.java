package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.dto.request.job.CreateOperatorRequest;
import com.agrirent.dto.request.job.UpdateOperatorRequest;
import com.agrirent.dto.response.job.JobResponse;
import com.agrirent.dto.response.job.OperatorProfileResponse;
import com.agrirent.entity.*;
import com.agrirent.mapper.JobMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OwnerOperatorService {

    private final OperatorProfileRepository operatorProfileRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final JobRepository jobRepository;
    private final JobExecutionRecordRepository executionRecordRepository;
    private final JobEvidenceRepository evidenceRepository;
    private final PasswordEncoder passwordEncoder;
    private final EquipmentService equipmentService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final JobMapper jobMapper;

    @Transactional(readOnly = true)
    public List<OperatorProfileResponse> listOperators(UserPrincipal principal) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        return operatorProfileRepository.findByOwnerBusinessIdAndActiveTrueOrderByCreatedAtDesc(business.getId())
                .stream()
                .map(jobMapper::toOperatorResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public OperatorProfileResponse getOperator(UserPrincipal principal, UUID operatorId) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        OperatorProfile operator = requireOwnedOperator(business.getId(), operatorId);
        return jobMapper.toOperatorResponse(operator);
    }

    @Transactional
    public OperatorProfileResponse createOperator(UserPrincipal principal, CreateOperatorRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());

        String normalizedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);
        String normalizedPhone = normalizePhone(request.getPhone());
        String license = request.getLicenseNumber().trim();

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }
        if (userRepository.existsByPhone(normalizedPhone)) {
            throw new DuplicateResourceException("An account with this phone number already exists");
        }
        if (operatorProfileRepository.existsByLicenseNumber(license)) {
            throw new DuplicateResourceException("An operator with this license number already exists");
        }

        User operatorUser = userRepository.save(User.builder()
                .fullName(request.getFullName().trim())
                .email(normalizedEmail)
                .phone(normalizedPhone)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .role(UserRole.OPERATOR)
                .accountStatus(AccountStatus.ACTIVE)
                .village(trimToNull(request.getVillage()))
                .district(trimToNull(request.getDistrict()))
                .state(trimToNull(request.getState()))
                .build());

        OperatorProfile operator = operatorProfileRepository.save(OperatorProfile.builder()
                .user(operatorUser)
                .ownerBusiness(business)
                .licenseNumber(license)
                .experienceYears(request.getExperienceYears() != null ? request.getExperienceYears() : 0)
                .skills(trimToNull(request.getSkills()))
                .availabilityStatus(OperatorAvailability.AVAILABLE)
                .active(true)
                .build());

        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "OPERATOR_CREATED",
                "OperatorProfile",
                operator.getId().toString(),
                "Added operator " + operatorUser.getFullName() + " to business",
                AuditActionStatus.SUCCESS);

        return jobMapper.toOperatorResponse(operator);
    }

    @Transactional
    public OperatorProfileResponse updateOperator(
            UserPrincipal principal, UUID operatorId, UpdateOperatorRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        OperatorProfile operator = requireOwnedOperator(business.getId(), operatorId);

        String newLicense = request.getLicenseNumber().trim();
        if (!newLicense.equalsIgnoreCase(operator.getLicenseNumber())
                && operatorProfileRepository.existsByLicenseNumber(newLicense)) {
            throw new DuplicateResourceException("An operator with this license number already exists");
        }

        User user = operator.getUser();
        user.setFullName(request.getFullName().trim());
        user.setVillage(trimToNull(request.getVillage()));
        user.setDistrict(trimToNull(request.getDistrict()));
        user.setState(trimToNull(request.getState()));
        userRepository.save(user);

        operator.setLicenseNumber(newLicense);
        if (request.getExperienceYears() != null) {
            operator.setExperienceYears(request.getExperienceYears());
        }
        operator.setSkills(trimToNull(request.getSkills()));
        if (request.getAvailabilityStatus() != null) {
            operator.setAvailabilityStatus(request.getAvailabilityStatus());
        }

        OperatorProfile saved = operatorProfileRepository.save(operator);
        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "OPERATOR_UPDATED",
                "OperatorProfile",
                saved.getId().toString(),
                "Updated operator profile",
                AuditActionStatus.SUCCESS);

        return jobMapper.toOperatorResponse(saved);
    }

    @Transactional
    public void deactivateOperator(UserPrincipal principal, UUID operatorId) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        OperatorProfile operator = requireOwnedOperator(business.getId(), operatorId);

        if (operator.getAvailabilityStatus() == OperatorAvailability.ON_JOB) {
            throw new ConflictException("Cannot deactivate an operator who is currently ON_JOB");
        }

        operator.setActive(false);
        operator.setAvailabilityStatus(OperatorAvailability.INACTIVE);
        operatorProfileRepository.save(operator);

        User operatorUser = operator.getUser();
        operatorUser.setAccountStatus(AccountStatus.INACTIVE);
        userRepository.save(operatorUser);

        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "OPERATOR_DEACTIVATED",
                "OperatorProfile",
                operator.getId().toString(),
                "Deactivated operator account preserving historical records",
                AuditActionStatus.SUCCESS);
    }

    @Transactional
    public JobResponse assignOperatorToJob(UserPrincipal principal, UUID jobId, UUID operatorId) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        Job job = jobRepository.findByIdAndOwnerBusinessId(jobId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Job", jobId));
        return performAssignment(business, job, operatorId);
    }

    @Transactional
    public JobResponse assignOperatorToBooking(UserPrincipal principal, UUID bookingId, UUID operatorId) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        Booking booking = bookingRepository.findByIdAndOwnerBusinessId(bookingId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking", bookingId));

        if (booking.getBookingStatus() != BookingStatus.APPROVED
                && booking.getBookingStatus() != BookingStatus.SCHEDULED
                && booking.getBookingStatus() != BookingStatus.ASSIGNED) {
            throw new InvalidStateTransitionException(
                    "Operator can only be assigned to APPROVED, SCHEDULED, or ASSIGNED bookings; current status is "
                            + booking.getBookingStatus());
        }

        Job job = jobRepository.findByBookingId(booking.getId())
                .orElseGet(() -> jobRepository.save(Job.builder()
                        .booking(booking)
                        .ownerBusiness(business)
                        .equipment(booking.getEquipment())
                        .scheduledStartDateTime(booking.getStartDateTime())
                        .scheduledEndDateTime(booking.getEndDateTime())
                        .progressPercent(0)
                        .jobStatus(JobStatus.ASSIGNED)
                        .verificationStatus(WorkVerificationStatus.PENDING_REVIEW)
                        .build()));

        return performAssignment(business, job, operatorId);
    }

    private JobResponse performAssignment(RentalBusiness business, Job job, UUID operatorId) {
        if (job.getJobStatus() == JobStatus.COMPLETED || job.getJobStatus() == JobStatus.CANCELLED) {
            throw new InvalidStateTransitionException(
                    "Cannot assign operator to job with status " + job.getJobStatus());
        }

        OperatorProfile operator = operatorProfileRepository.findByIdAndOwnerBusinessId(operatorId, business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Operator", operatorId));

        if (!Boolean.TRUE.equals(operator.getActive())
                || operator.getAvailabilityStatus() == OperatorAvailability.INACTIVE) {
            throw new BadRequestException("Operator is inactive and cannot be assigned to a job");
        }

        job.setOperator(operator);
        job.setAssignedAt(Instant.now());
        job.setJobStatus(JobStatus.ASSIGNED);
        Job savedJob = jobRepository.save(job);

        Booking booking = job.getBooking();
        if (BookingStateMachine.canTransition(booking.getBookingStatus(), BookingStatus.ASSIGNED)) {
            booking.setBookingStatus(BookingStatus.ASSIGNED);
            bookingRepository.save(booking);
            bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                    .booking(booking)
                    .status(BookingStatus.ASSIGNED)
                    .note("Assigned operator " + operator.getUser().getFullName())
                    .updatedByUser(business.getOwnerProfile().getUser())
                    .build());
        }

        notificationService.publishAfterCommit(
                operator.getUser().getId(),
                UserRole.OPERATOR,
                NotificationType.JOB,
                "New Job Assigned",
                "You have been assigned to booking " + booking.getBookingReference(),
                "/operator/jobs");
        notificationService.publishAfterCommit(
                booking.getFarmer().getUser().getId(),
                UserRole.FARMER,
                NotificationType.JOB,
                "Operator Assigned",
                "Operator " + operator.getUser().getFullName() + " was assigned to booking "
                        + booking.getBookingReference(),
                "/farmer/bookings");

        auditLogService.log(
                business.getOwnerProfile().getUser(),
                "JOB_OPERATOR_ASSIGNED",
                "Job",
                savedJob.getId().toString(),
                "Assigned operator " + operator.getId() + " to booking " + booking.getBookingReference(),
                AuditActionStatus.SUCCESS);

        JobExecutionRecord record = executionRecordRepository.findByJobId(savedJob.getId()).orElse(null);
        List<JobEvidence> evidence = record != null
                ? evidenceRepository.findByExecutionRecordIdOrderByUploadedAtAsc(record.getId())
                : List.of();
        return jobMapper.toJobResponse(savedJob, record, evidence);
    }

    private OperatorProfile requireOwnedOperator(UUID businessId, UUID operatorId) {
        return operatorProfileRepository.findByIdAndOwnerBusinessId(operatorId, businessId)
                .orElseThrow(() -> new ResourceNotFoundException("Operator", operatorId));
    }

    private String normalizePhone(String phone) {
        String trimmed = phone.trim();
        boolean hasPlus = trimmed.startsWith("+");
        String digits = trimmed.replaceAll("[^0-9]", "");
        return hasPlus ? "+" + digits : digits;
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
