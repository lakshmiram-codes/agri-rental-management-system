package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.common.response.PaginatedResponse;
import com.agrirent.dto.request.admin.*;
import com.agrirent.dto.response.admin.*;
import com.agrirent.dto.response.auth.UserResponse;
import com.agrirent.entity.*;
import com.agrirent.mapper.UserMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/**
 * Platform administration service.
 *
 * <p>Strictly isolated from private vendor financial records (never injects or queries
 * invoice, payment, or credit-record repositories). Protects admin accounts against
 * self-disable, self-demotion, and disabling/demoting the last active administrator.</p>
 */
@Service
@RequiredArgsConstructor
public class AdminService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final Set<BreakdownStatus> CLOSED_BREAKDOWNS = EnumSet.of(
            BreakdownStatus.RESOLVED, BreakdownStatus.CLOSED);
    private static final Set<MaintenanceTaskStatus> ACTIVE_MAINTENANCE = EnumSet.of(
            MaintenanceTaskStatus.SCHEDULED, MaintenanceTaskStatus.IN_PROGRESS);

    private final UserRepository userRepository;
    private final OwnerProfileRepository ownerProfileRepository;
    private final RentalBusinessRepository rentalBusinessRepository;
    private final EquipmentRepository equipmentRepository;
    private final BookingRepository bookingRepository;
    private final BreakdownReportRepository breakdownReportRepository;
    private final MaintenanceTaskRepository maintenanceTaskRepository;
    private final BookingConflictRepository conflictRepository;
    private final ShortageAlertRepository shortageAlertRepository;
    private final AuditLogRepository auditLogRepository;
    private final PlatformSettingsRepository platformSettingsRepository;
    private final UserMapper userMapper;
    private final AuditLogService auditLogService;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public AdminDashboardResponse getDashboard(UserPrincipal principal) {
        requireActiveAdmin(principal);
        Map<String, Long> usersByRole = new LinkedHashMap<>();
        for (UserRole role : UserRole.values()) {
            usersByRole.put(role.name(), userRepository.countByRole(role));
        }
        return AdminDashboardResponse.builder()
                .totalUsers(userRepository.count())
                .activeUsers(userRepository.countByAccountStatus(AccountStatus.ACTIVE))
                .usersByRole(usersByRole)
                .pendingOwnerApprovals(ownerProfileRepository.countByApprovalStatus(ApprovalStatus.PENDING))
                .activeEquipmentCount(equipmentRepository.countByActiveTrue())
                .totalBookings(bookingRepository.count())
                .activeBookings(bookingRepository.countByBookingStatusIn(BookingStateMachine.RESERVING_STATUSES))
                .openBreakdowns(breakdownReportRepository.countByBreakdownStatusNotIn(CLOSED_BREAKDOWNS))
                .unresolvedConflicts(conflictRepository.countByConflictStatusNot(ConflictStatus.RESOLVED))
                .openShortages(shortageAlertRepository.countByShortageStatusNot(ShortageStatus.RESOLVED))
                .financialDataExcluded(true)
                .build();
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<UserResponse> listUsers(
            UserPrincipal principal, UserRole role, AccountStatus status, int page, int size) {
        requireActiveAdmin(principal);
        Pageable pageable = PageRequest.of(
                Math.max(0, page),
                Math.min(Math.max(1, size), MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "createdAt"));

        Page<User> result;
        if (role != null && status != null) {
            result = userRepository.findByRoleAndAccountStatus(role, status, pageable);
        } else if (role != null) {
            result = userRepository.findByRole(role, pageable);
        } else if (status != null) {
            result = userRepository.findByAccountStatus(status, pageable);
        } else {
            result = userRepository.findAll(pageable);
        }
        return PaginatedResponse.fromPage(result, userMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public UserResponse getUser(UserPrincipal principal, UUID userId) {
        requireActiveAdmin(principal);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId));
        return userMapper.toResponse(user);
    }

    @Transactional
    public UserResponse updateUserStatus(
            UserPrincipal principal, UUID targetUserId, UpdateUserStatusRequest request) {
        User admin = requireActiveAdmin(principal);
        User target = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", targetUserId));

        AccountStatus previous = target.getAccountStatus();
        AccountStatus next = request.getStatus();

        if (target.getId().equals(admin.getId()) && next != AccountStatus.ACTIVE) {
            throw new ConflictException("Administrators cannot disable or deactivate their own account");
        }

        if (target.getRole() == UserRole.ADMIN
                && target.getAccountStatus() == AccountStatus.ACTIVE
                && next != AccountStatus.ACTIVE) {
            long activeAdmins = userRepository.countByRoleAndAccountStatus(UserRole.ADMIN, AccountStatus.ACTIVE);
            if (activeAdmins <= 1) {
                throw new ConflictException("Cannot deactivate the last active administrator");
            }
        }

        target.setAccountStatus(next);
        User saved = userRepository.save(target);

        auditLogService.log(admin, "USER_STATUS_UPDATED", "User",
                saved.getId().toString(),
                "Changed account status from " + previous + " to " + next,
                AuditActionStatus.SUCCESS);

        return userMapper.toResponse(saved);
    }

    @Transactional
    public UserResponse updateUserRole(
            UserPrincipal principal, UUID targetUserId, UpdateUserRoleRequest request) {
        User admin = requireActiveAdmin(principal);
        User target = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", targetUserId));

        UserRole previous = target.getRole();
        UserRole next = request.getRole();

        if (target.getId().equals(admin.getId()) && next != UserRole.ADMIN) {
            throw new ConflictException("Administrators cannot demote their own ADMIN role");
        }

        if (previous == UserRole.ADMIN && next != UserRole.ADMIN) {
            long activeAdmins = userRepository.countByRoleAndAccountStatus(UserRole.ADMIN, AccountStatus.ACTIVE);
            if (target.getAccountStatus() == AccountStatus.ACTIVE && activeAdmins <= 1) {
                throw new ConflictException("Cannot demote the last active administrator");
            }
        }

        target.setRole(next);
        User saved = userRepository.save(target);

        auditLogService.log(admin, "USER_ROLE_UPDATED", "User",
                saved.getId().toString(),
                "Changed role from " + previous + " to " + next,
                AuditActionStatus.SUCCESS);

        return userMapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<OwnerApprovalResponse> listOwnerApprovals(UserPrincipal principal, ApprovalStatus status) {
        requireActiveAdmin(principal);
        List<OwnerProfile> profiles = (status != null)
                ? ownerProfileRepository.findByApprovalStatusOrderByCreatedAtAsc(status)
                : ownerProfileRepository.findAll();
        return profiles.stream().map(this::toOwnerApprovalResponse).toList();
    }

    @Transactional
    public OwnerApprovalResponse approveOwner(
            UserPrincipal principal, UUID ownerProfileId, ReviewOwnerApprovalRequest request) {
        User admin = requireActiveAdmin(principal);
        OwnerProfile ownerProfile = ownerProfileRepository.findById(ownerProfileId)
                .orElseThrow(() -> new ResourceNotFoundException("Owner approval request", ownerProfileId));

        if (ownerProfile.getApprovalStatus() == ApprovalStatus.APPROVED) {
            throw new ConflictException("Owner is already APPROVED");
        }

        Instant now = Instant.now();
        ApprovalStatus previousStatus = ownerProfile.getApprovalStatus();
        String notes = request != null ? trimToNull(request.getReviewNotes()) : null;

        ownerProfile.setApprovalStatus(ApprovalStatus.APPROVED);
        ownerProfile.setReviewedByUser(admin);
        ownerProfile.setReviewedAt(now);
        ownerProfile.setApprovedAt(now);
        ownerProfile.setReviewNotes(notes);
        OwnerProfile savedProfile = ownerProfileRepository.save(ownerProfile);

        User ownerUser = savedProfile.getUser();
        ownerUser.setAccountStatus(AccountStatus.ACTIVE);
        userRepository.save(ownerUser);

        rentalBusinessRepository.findByOwnerProfileId(savedProfile.getId()).ifPresent(biz -> {
            biz.setActive(true);
            rentalBusinessRepository.save(biz);
        });

        notificationService.publishAfterCommit(
                ownerUser.getId(), UserRole.OWNER, NotificationType.APPROVAL,
                "Owner Business Approved",
                "Your AgriRent owner account and rental business have been approved.",
                "/owner");

        auditLogService.log(admin, "OWNER_APPROVED", "OwnerProfile",
                savedProfile.getId().toString(),
                "Approved owner (previous status: " + previousStatus + ")"
                        + (notes != null ? "; notes: " + notes : ""),
                AuditActionStatus.SUCCESS);

        return toOwnerApprovalResponse(savedProfile);
    }

    @Transactional
    public OwnerApprovalResponse rejectOwner(
            UserPrincipal principal, UUID ownerProfileId, ReviewOwnerApprovalRequest request) {
        User admin = requireActiveAdmin(principal);
        OwnerProfile ownerProfile = ownerProfileRepository.findById(ownerProfileId)
                .orElseThrow(() -> new ResourceNotFoundException("Owner approval request", ownerProfileId));

        if (ownerProfile.getApprovalStatus() == ApprovalStatus.REJECTED) {
            throw new ConflictException("Owner is already REJECTED");
        }

        Instant now = Instant.now();
        ApprovalStatus previousStatus = ownerProfile.getApprovalStatus();
        String notes = request != null ? trimToNull(request.getReviewNotes()) : null;

        ownerProfile.setApprovalStatus(ApprovalStatus.REJECTED);
        ownerProfile.setReviewedByUser(admin);
        ownerProfile.setReviewedAt(now);
        ownerProfile.setReviewNotes(notes);
        OwnerProfile savedProfile = ownerProfileRepository.save(ownerProfile);

        User ownerUser = savedProfile.getUser();
        ownerUser.setAccountStatus(AccountStatus.REJECTED);
        userRepository.save(ownerUser);

        rentalBusinessRepository.findByOwnerProfileId(savedProfile.getId()).ifPresent(biz -> {
            biz.setActive(false);
            rentalBusinessRepository.save(biz);
        });

        notificationService.publishAfterCommit(
                ownerUser.getId(), UserRole.OWNER, NotificationType.APPROVAL,
                "Owner Application Rejected",
                "Your AgriRent owner application was rejected"
                        + (notes != null ? ": " + notes : "."),
                "/login");

        auditLogService.log(admin, "OWNER_REJECTED", "OwnerProfile",
                savedProfile.getId().toString(),
                "Rejected owner (previous status: " + previousStatus + ")"
                        + (notes != null ? "; notes: " + notes : ""),
                AuditActionStatus.WARNING);

        return toOwnerApprovalResponse(savedProfile);
    }

    @Transactional(readOnly = true)
    public PlatformMonitoringResponse getPlatformMonitoring(UserPrincipal principal) {
        requireActiveAdmin(principal);
        boolean maintenanceMode = platformSettingsRepository.findById(PlatformSettings.SINGLETON_ID)
                .map(PlatformSettings::getMaintenanceMode)
                .orElse(false);

        long total = userRepository.count();
        long active = userRepository.countByAccountStatus(AccountStatus.ACTIVE);
        return PlatformMonitoringResponse.builder()
                .totalUsers(total)
                .activeUsers(active)
                .inactiveUsers(userRepository.countByAccountStatus(AccountStatus.INACTIVE))
                .pendingOwnerApprovals(ownerProfileRepository.countByApprovalStatus(ApprovalStatus.PENDING))
                .activeBookings(bookingRepository.countByBookingStatusIn(BookingStateMachine.RESERVING_STATUSES))
                .openBreakdowns(breakdownReportRepository.countByBreakdownStatusNotIn(CLOSED_BREAKDOWNS))
                .activeMaintenanceTasks(maintenanceTaskRepository.countByTaskStatusIn(ACTIVE_MAINTENANCE))
                .unresolvedConflicts(conflictRepository.countByConflictStatusNot(ConflictStatus.RESOLVED))
                .openShortages(shortageAlertRepository.countByShortageStatusNot(ShortageStatus.RESOLVED))
                .maintenanceModeEnabled(maintenanceMode)
                .gpsConfigured(false)
                .financialDataExcluded(true)
                .build();
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<AuditLogResponse> listAuditLogs(UserPrincipal principal, int page, int size) {
        requireActiveAdmin(principal);
        Pageable pageable = PageRequest.of(
                Math.max(0, page),
                Math.min(Math.max(1, size), MAX_PAGE_SIZE));
        return PaginatedResponse.fromPage(
                auditLogRepository.findAllByOrderByCreatedAtDesc(pageable),
                this::toAuditLogResponse);
    }

    @Transactional(readOnly = true)
    public PlatformSettingsResponse getSettings(UserPrincipal principal) {
        requireActiveAdmin(principal);
        PlatformSettings settings = platformSettingsRepository.findById(PlatformSettings.SINGLETON_ID)
                .orElseThrow(() -> new ResourceNotFoundException("Platform settings singleton row not found"));
        return toSettingsResponse(settings);
    }

    @Transactional
    public PlatformSettingsResponse updateSettings(
            UserPrincipal principal, UpdatePlatformSettingsRequest request) {
        User admin = requireActiveAdmin(principal);
        PlatformSettings settings = platformSettingsRepository.findById(PlatformSettings.SINGLETON_ID)
                .orElseThrow(() -> new ResourceNotFoundException("Platform settings singleton row not found"));

        String beforeSummary = "platformName=" + settings.getPlatformName()
                + ", maintenanceMode=" + settings.getMaintenanceMode()
                + ", maxBookingDurationHours=" + settings.getMaxBookingDurationHours();

        settings.setPlatformName(request.getPlatformName().trim());
        settings.setSupportEmail(request.getSupportEmail().trim().toLowerCase(Locale.ROOT));
        settings.setSupportPhone(request.getSupportPhone().trim());
        settings.setDefaultCurrency(request.getDefaultCurrency().trim().toUpperCase(Locale.ROOT));
        settings.setRequireOwnerApproval(request.getRequireOwnerApproval());
        settings.setAllowGroupBookings(request.getAllowGroupBookings());
        settings.setEnableConflictWarnings(request.getEnableConflictWarnings());
        settings.setMaintenanceMode(request.getMaintenanceMode());
        settings.setMaxBookingDurationHours(request.getMaxBookingDurationHours());
        settings.setUpdatedByUser(admin);

        PlatformSettings saved = platformSettingsRepository.save(settings);

        String afterSummary = "platformName=" + saved.getPlatformName()
                + ", maintenanceMode=" + saved.getMaintenanceMode()
                + ", maxBookingDurationHours=" + saved.getMaxBookingDurationHours();

        auditLogService.log(admin, "PLATFORM_SETTINGS_UPDATED", "PlatformSettings",
                String.valueOf(PlatformSettings.SINGLETON_ID),
                "Before: [" + beforeSummary + "] -> After: [" + afterSummary + "]",
                AuditActionStatus.SUCCESS);

        return toSettingsResponse(saved);
    }

    private User requireActiveAdmin(UserPrincipal principal) {
        if (principal == null || principal.getRole() != UserRole.ADMIN) {
            throw new ForbiddenException("Administrator role required");
        }
        User admin = userRepository.findById(principal.getId())
                .orElseThrow(() -> new UnauthorizedException("Authentication required"));
        if (admin.getRole() != UserRole.ADMIN || admin.getAccountStatus() != AccountStatus.ACTIVE) {
            throw new ForbiddenException("Active administrator account required");
        }
        return admin;
    }

    private OwnerApprovalResponse toOwnerApprovalResponse(OwnerProfile op) {
        User u = op.getUser();
        RentalBusiness biz = rentalBusinessRepository.findByOwnerProfileId(op.getId()).orElse(null);
        return OwnerApprovalResponse.builder()
                .ownerProfileId(op.getId())
                .userId(u.getId())
                .applicantName(u.getFullName())
                .email(u.getEmail())
                .phone(u.getPhone())
                .userStatus(u.getAccountStatus())
                .businessId(biz != null ? biz.getId() : null)
                .businessName(biz != null ? biz.getBusinessName() : null)
                .businessAddress(biz != null ? biz.getBusinessAddress() : null)
                .serviceArea(biz != null ? biz.getServiceArea() : null)
                .gstOrRegNumber(biz != null ? biz.getGstOrRegNumber() : null)
                .businessActive(biz != null ? biz.getActive() : null)
                .fleetSizeEstimate(op.getFleetSizeEstimate())
                .status(op.getApprovalStatus())
                .reviewNotes(op.getReviewNotes())
                .reviewedByUserId(op.getReviewedByUser() != null ? op.getReviewedByUser().getId() : null)
                .reviewedAt(op.getReviewedAt())
                .approvedAt(op.getApprovedAt())
                .submittedAt(op.getCreatedAt())
                .build();
    }

    private AuditLogResponse toAuditLogResponse(AuditLog log) {
        return AuditLogResponse.builder()
                .id(log.getId())
                .actorId(log.getActor() != null ? log.getActor().getId() : null)
                .actorName(log.getActorName())
                .actorRole(log.getActorRole())
                .action(log.getAction())
                .targetEntity(log.getTargetEntity())
                .targetId(log.getTargetId())
                .details(log.getDetails())
                .status(log.getStatus())
                .createdAt(log.getCreatedAt())
                .build();
    }

    private PlatformSettingsResponse toSettingsResponse(PlatformSettings s) {
        return PlatformSettingsResponse.builder()
                .id(s.getId())
                .platformName(s.getPlatformName())
                .supportEmail(s.getSupportEmail())
                .supportPhone(s.getSupportPhone())
                .defaultCurrency(s.getDefaultCurrency())
                .requireOwnerApproval(s.getRequireOwnerApproval())
                .allowGroupBookings(s.getAllowGroupBookings())
                .enableConflictWarnings(s.getEnableConflictWarnings())
                .maintenanceMode(s.getMaintenanceMode())
                .maxBookingDurationHours(s.getMaxBookingDurationHours())
                .updatedByUserId(s.getUpdatedByUser() != null ? s.getUpdatedByUser().getId() : null)
                .updatedAt(s.getUpdatedAt())
                .build();
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
