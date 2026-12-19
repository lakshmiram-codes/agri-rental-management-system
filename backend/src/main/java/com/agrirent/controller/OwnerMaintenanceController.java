package com.agrirent.controller;

import com.agrirent.common.enums.BreakdownStatus;
import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.maintenance.CreateMaintenanceTaskRequest;
import com.agrirent.dto.request.maintenance.ReviewBreakdownRequest;
import com.agrirent.dto.request.maintenance.UpdateMaintenanceTaskRequest;
import com.agrirent.dto.response.maintenance.BreakdownDetailResponse;
import com.agrirent.dto.response.maintenance.MaintenanceTaskResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.MaintenanceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/owner")
@PreAuthorize("hasRole('OWNER')")
@RequiredArgsConstructor
@Tag(name = "Owner Breakdowns & Maintenance", description = "Owner breakdown review, affected booking visibility, replacement validation, and maintenance tasks")
public class OwnerMaintenanceController {

    private final MaintenanceService maintenanceService;

    @GetMapping("/breakdowns")
    @Operation(summary = "List breakdown reports for the authenticated owner's approved business")
    public ResponseEntity<ApiResponse<List<BreakdownDetailResponse>>> listBreakdowns(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) BreakdownStatus status) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Breakdown reports loaded", maintenanceService.listOwnerBreakdowns(principal, status)));
    }

    @GetMapping("/breakdowns/{id}")
    @Operation(summary = "Get breakdown report details including actually affected active bookings")
    public ResponseEntity<ApiResponse<BreakdownDetailResponse>> getBreakdown(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Breakdown report loaded", maintenanceService.getOwnerBreakdown(principal, id)));
    }

    @PatchMapping("/breakdowns/{id}/review")
    @Operation(summary = "Review/transition a breakdown report and validate any replacement equipment")
    public ResponseEntity<ApiResponse<BreakdownDetailResponse>> reviewBreakdown(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ReviewBreakdownRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Breakdown report reviewed", maintenanceService.reviewBreakdown(principal, id, request)));
    }

    @PostMapping("/maintenance-tasks")
    @Operation(summary = "Create a maintenance task for owned equipment (optional operator and breakdown link)")
    public ResponseEntity<ApiResponse<MaintenanceTaskResponse>> createTask(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateMaintenanceTaskRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                "Maintenance task created", maintenanceService.createMaintenanceTask(principal, request)));
    }

    @GetMapping("/maintenance-tasks")
    @Operation(summary = "List maintenance tasks for the authenticated owner's approved business")
    public ResponseEntity<ApiResponse<List<MaintenanceTaskResponse>>> listTasks(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Maintenance tasks loaded", maintenanceService.listOwnerTasks(principal)));
    }

    @PatchMapping("/maintenance-tasks/{id}")
    @Operation(summary = "Update a maintenance task and optionally append a repair history record")
    public ResponseEntity<ApiResponse<MaintenanceTaskResponse>> updateTask(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateMaintenanceTaskRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Maintenance task updated", maintenanceService.updateOwnerTask(principal, id, request)));
    }
}
