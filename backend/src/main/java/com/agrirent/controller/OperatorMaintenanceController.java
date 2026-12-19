package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.maintenance.UpdateMaintenanceTaskRequest;
import com.agrirent.dto.response.maintenance.MaintenanceTaskResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.MaintenanceService;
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
@RequestMapping("/api/operator/maintenance-tasks")
@PreAuthorize("hasRole('OPERATOR')")
@RequiredArgsConstructor
@Tag(name = "Operator Maintenance Tasks", description = "View and update assigned maintenance tasks (reuses Module 7 breakdown endpoints)")
public class OperatorMaintenanceController {

    private final MaintenanceService maintenanceService;

    @GetMapping
    @Operation(summary = "List maintenance tasks assigned to the authenticated operator")
    public ResponseEntity<ApiResponse<List<MaintenanceTaskResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Maintenance tasks loaded", maintenanceService.listOperatorTasks(principal)));
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Update an assigned maintenance task and optionally append a repair history record")
    public ResponseEntity<ApiResponse<MaintenanceTaskResponse>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateMaintenanceTaskRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Maintenance task updated", maintenanceService.updateOperatorTask(principal, id, request)));
    }
}
