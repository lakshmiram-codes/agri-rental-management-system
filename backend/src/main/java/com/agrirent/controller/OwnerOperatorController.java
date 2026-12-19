package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.job.AssignOperatorRequest;
import com.agrirent.dto.request.job.CreateOperatorRequest;
import com.agrirent.dto.request.job.UpdateOperatorRequest;
import com.agrirent.dto.response.job.JobResponse;
import com.agrirent.dto.response.job.OperatorProfileResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.OwnerOperatorService;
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
@Tag(name = "Owner Operators & Assignment", description = "Owner operator CRUD and job/booking operator assignment")
public class OwnerOperatorController {

    private final OwnerOperatorService ownerOperatorService;

    @GetMapping("/operators")
    @Operation(summary = "List active operators belonging to the authenticated approved owner's business")
    public ResponseEntity<ApiResponse<List<OperatorProfileResponse>>> listOperators(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Operators loaded", ownerOperatorService.listOperators(principal)));
    }

    @PostMapping("/operators")
    @Operation(summary = "Create and attach a new operator account to the authenticated owner's business")
    public ResponseEntity<ApiResponse<OperatorProfileResponse>> createOperator(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateOperatorRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Operator created", ownerOperatorService.createOperator(principal, request)));
    }

    @GetMapping("/operators/{id}")
    @Operation(summary = "Get an operator belonging to the authenticated owner's business")
    public ResponseEntity<ApiResponse<OperatorProfileResponse>> getOperator(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("Operator loaded", ownerOperatorService.getOperator(principal, id)));
    }

    @PutMapping("/operators/{id}")
    @Operation(summary = "Update an operator belonging to the authenticated owner's business")
    public ResponseEntity<ApiResponse<OperatorProfileResponse>> updateOperator(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateOperatorRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Operator updated", ownerOperatorService.updateOperator(principal, id, request)));
    }

    @DeleteMapping("/operators/{id}")
    @Operation(summary = "Deactivate an operator (preserves historical jobs and breakdown reports)")
    public ResponseEntity<ApiResponse<Void>> deactivateOperator(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        ownerOperatorService.deactivateOperator(principal, id);
        return ResponseEntity.ok(ApiResponse.okMessage("Operator deactivated successfully"));
    }

    @PostMapping("/jobs/{jobId}/assign-operator")
    @Operation(summary = "Assign an operator from the same business to an existing job")
    public ResponseEntity<ApiResponse<JobResponse>> assignOperatorToJob(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID jobId,
            @Valid @RequestBody AssignOperatorRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Operator assigned to job",
                ownerOperatorService.assignOperatorToJob(principal, jobId, request.getOperatorId())));
    }

    @PostMapping("/bookings/{bookingId}/assign-operator")
    @Operation(summary = "Create a job if needed and assign an operator to an APPROVED or SCHEDULED booking")
    public ResponseEntity<ApiResponse<JobResponse>> assignOperatorToBooking(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID bookingId,
            @Valid @RequestBody AssignOperatorRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Operator assigned to booking",
                ownerOperatorService.assignOperatorToBooking(principal, bookingId, request.getOperatorId())));
    }
}
