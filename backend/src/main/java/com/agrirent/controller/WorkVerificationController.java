package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.job.RaiseDisputeRequest;
import com.agrirent.dto.request.job.VerifyWorkRequest;
import com.agrirent.dto.response.job.WorkDisputeResponse;
import com.agrirent.dto.response.job.WorkVerificationResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.WorkVerificationService;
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
@RequestMapping("/api/bookings/{id}")
@RequiredArgsConstructor
@Tag(name = "Work Verification & Disputes", description = "Farmer verification and dispute workflow for completed jobs")
public class WorkVerificationController {

    private final WorkVerificationService workVerificationService;

    @GetMapping("/verification")
    @PreAuthorize("hasAnyRole('FARMER', 'OWNER')")
    @Operation(summary = "Get work verification status, execution metrics, evidence, and disputes for a booking")
    public ResponseEntity<ApiResponse<WorkVerificationResponse>> getVerification(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Verification details loaded", workVerificationService.getVerification(principal, id)));
    }

    @PostMapping("/verify")
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Verify completed work for the authenticated farmer's booking")
    public ResponseEntity<ApiResponse<WorkVerificationResponse>> verifyWork(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) VerifyWorkRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Work verified successfully", workVerificationService.verifyWork(principal, id, request)));
    }

    @PostMapping("/disputes")
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Raise a dispute on completed work for the authenticated farmer's booking")
    public ResponseEntity<ApiResponse<WorkDisputeResponse>> raiseDispute(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody RaiseDisputeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                "Dispute submitted", workVerificationService.raiseDispute(principal, id, request)));
    }

    @GetMapping("/disputes")
    @PreAuthorize("hasAnyRole('FARMER', 'OWNER')")
    @Operation(summary = "List disputes for a booking visible to the authenticated farmer or owner")
    public ResponseEntity<ApiResponse<List<WorkDisputeResponse>>> listDisputes(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Disputes loaded", workVerificationService.listDisputes(principal, id)));
    }
}
