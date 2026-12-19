package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.job.CompleteJobRequest;
import com.agrirent.dto.request.job.CreateBreakdownReportRequest;
import com.agrirent.dto.request.job.UpdateJobProgressRequest;
import com.agrirent.dto.response.job.BreakdownReportResponse;
import com.agrirent.dto.response.job.JobResponse;
import com.agrirent.dto.response.job.OperatorProfileResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.OperatorService;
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
@RequestMapping("/api/operator")
@PreAuthorize("hasRole('OPERATOR')")
@RequiredArgsConstructor
@Tag(name = "Operator Jobs & Breakdowns", description = "Assigned job execution, completion evidence, and breakdown reporting")
public class OperatorController {

    private final OperatorService operatorService;

    @GetMapping("/me")
    @Operation(summary = "Get authenticated operator profile")
    public ResponseEntity<ApiResponse<OperatorProfileResponse>> getProfile(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Operator profile loaded", operatorService.getProfile(principal)));
    }

    @GetMapping("/jobs")
    @Operation(summary = "List jobs assigned to the authenticated operator")
    public ResponseEntity<ApiResponse<List<JobResponse>>> listJobs(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Assigned jobs loaded", operatorService.listAssignedJobs(principal)));
    }

    @GetMapping("/jobs/{id}")
    @Operation(summary = "Get an assigned job belonging to the authenticated operator")
    public ResponseEntity<ApiResponse<JobResponse>> getJob(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("Job loaded", operatorService.getAssignedJob(principal, id)));
    }

    @PatchMapping("/jobs/{id}/start")
    @Operation(summary = "Start an assigned job (transitions job and booking to IN_PROGRESS)")
    public ResponseEntity<ApiResponse<JobResponse>> startJob(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("Job started", operatorService.startJob(principal, id)));
    }

    @PatchMapping("/jobs/{id}/progress")
    @Operation(summary = "Update completion progress percentage (0..100) for an IN_PROGRESS job")
    public ResponseEntity<ApiResponse<JobResponse>> updateProgress(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateJobProgressRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Job progress updated", operatorService.updateProgress(principal, id, request)));
    }

    @PostMapping("/jobs/{id}/complete")
    @Operation(summary = "Submit working hours, meter readings, area covered, diesel consumption, and photo evidence references")
    public ResponseEntity<ApiResponse<JobResponse>> completeJob(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody CompleteJobRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Job completed and submitted for farmer verification",
                operatorService.completeJob(principal, id, request)));
    }

    @PostMapping("/breakdowns")
    @Operation(summary = "Report an equipment breakdown (HIGH/CRITICAL marks equipment MAINTENANCE)")
    public ResponseEntity<ApiResponse<BreakdownReportResponse>> reportBreakdown(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateBreakdownReportRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                "Breakdown report submitted", operatorService.submitBreakdownReport(principal, request)));
    }

    @GetMapping("/breakdowns")
    @Operation(summary = "List breakdown reports submitted by the authenticated operator")
    public ResponseEntity<ApiResponse<List<BreakdownReportResponse>>> listBreakdowns(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Breakdown reports loaded", operatorService.listMyBreakdowns(principal)));
    }
}
