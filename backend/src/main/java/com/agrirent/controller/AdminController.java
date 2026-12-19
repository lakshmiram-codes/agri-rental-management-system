package com.agrirent.controller;

import com.agrirent.common.enums.AccountStatus;
import com.agrirent.common.enums.ApprovalStatus;
import com.agrirent.common.enums.UserRole;
import com.agrirent.common.response.ApiResponse;
import com.agrirent.common.response.PaginatedResponse;
import com.agrirent.dto.request.admin.*;
import com.agrirent.dto.response.admin.*;
import com.agrirent.dto.response.auth.UserResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.AdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin & Audit", description = "Platform oversight, owner approvals, audit logs, and singleton settings (excludes private vendor financials)")
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/dashboard")
    @Operation(summary = "Get operational platform dashboard counts (private vendor financials excluded)")
    public ResponseEntity<ApiResponse<AdminDashboardResponse>> dashboard(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Admin dashboard loaded", adminService.getDashboard(principal)));
    }

    @GetMapping("/users")
    @Operation(summary = "List paginated user accounts (never exposes password hashes)")
    public ResponseEntity<ApiResponse<PaginatedResponse<UserResponse>>> listUsers(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UserRole role,
            @RequestParam(required = false) AccountStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Users loaded", adminService.listUsers(principal, role, status, page, size)));
    }

    @GetMapping("/users/{id}")
    @Operation(summary = "Get a user account by ID (never exposes password hashes)")
    public ResponseEntity<ApiResponse<UserResponse>> getUser(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("User loaded", adminService.getUser(principal, id)));
    }

    @PatchMapping("/users/{id}/status")
    @Operation(summary = "Update user account status (blocks self-disable and last active ADMIN deactivation)")
    public ResponseEntity<ApiResponse<UserResponse>> updateUserStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserStatusRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "User status updated", adminService.updateUserStatus(principal, id, request)));
    }

    @PatchMapping("/users/{id}/role")
    @Operation(summary = "Update user role (blocks self-demotion and last active ADMIN demotion)")
    public ResponseEntity<ApiResponse<UserResponse>> updateUserRole(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserRoleRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "User role updated", adminService.updateUserRole(principal, id, request)));
    }

    @GetMapping("/owner-approvals")
    @Operation(summary = "List owner registration approval requests")
    public ResponseEntity<ApiResponse<List<OwnerApprovalResponse>>> listOwnerApprovals(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) ApprovalStatus status) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Owner approvals loaded", adminService.listOwnerApprovals(principal, status)));
    }

    @PatchMapping("/owner-approvals/{ownerId}/approve")
    @Operation(summary = "Approve an owner, activating both the user account and rental business atomically")
    public ResponseEntity<ApiResponse<OwnerApprovalResponse>> approveOwner(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID ownerId,
            @Valid @RequestBody(required = false) ReviewOwnerApprovalRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Owner approved", adminService.approveOwner(principal, ownerId, request)));
    }

    @PatchMapping("/owner-approvals/{ownerId}/reject")
    @Operation(summary = "Reject an owner, disabling the rental business and marking the user REJECTED atomically")
    public ResponseEntity<ApiResponse<OwnerApprovalResponse>> rejectOwner(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID ownerId,
            @Valid @RequestBody(required = false) ReviewOwnerApprovalRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Owner rejected", adminService.rejectOwner(principal, ownerId, request)));
    }

    @GetMapping("/platform-monitoring")
    @Operation(summary = "Get real operational monitoring metrics (private vendor financials excluded)")
    public ResponseEntity<ApiResponse<PlatformMonitoringResponse>> monitoring(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Platform monitoring loaded", adminService.getPlatformMonitoring(principal)));
    }

    @GetMapping("/audit-logs")
    @Operation(summary = "List paginated immutable audit logs (read-only; no edit/delete APIs exist)")
    public ResponseEntity<ApiResponse<PaginatedResponse<AuditLogResponse>>> auditLogs(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Audit logs loaded", adminService.listAuditLogs(principal, page, size)));
    }

    @GetMapping("/settings")
    @Operation(summary = "Get singleton platform settings (id=1)")
    public ResponseEntity<ApiResponse<PlatformSettingsResponse>> getSettings(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Platform settings loaded", adminService.getSettings(principal)));
    }

    @PutMapping("/settings")
    @Operation(summary = "Update singleton platform settings (id=1) with audit logging")
    public ResponseEntity<ApiResponse<PlatformSettingsResponse>> updateSettings(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdatePlatformSettingsRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Platform settings updated", adminService.updateSettings(principal, request)));
    }
}
