package com.agrirent.controller;

import com.agrirent.common.enums.ConflictStatus;
import com.agrirent.common.enums.ShortageStatus;
import com.agrirent.common.enums.WaitlistStatus;
import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.scheduling.ResolveConflictRequest;
import com.agrirent.dto.request.scheduling.ResolveWaitlistRequest;
import com.agrirent.dto.response.scheduling.*;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.ConflictService;
import com.agrirent.service.ShortageService;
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
@RequestMapping("/api/owner")
@PreAuthorize("hasRole('OWNER')")
@RequiredArgsConstructor
@Tag(name = "Owner Scheduling, Shortages & Conflicts", description = "Real shortage alerts, waitlist resolution, and booking conflict handling")
public class OwnerSchedulingController {

    private final ShortageService shortageService;
    private final ConflictService conflictService;

    @GetMapping("/shortages")
    @Operation(summary = "List real shortage alerts for the authenticated owner's approved business")
    public ResponseEntity<ApiResponse<List<ShortageAlertResponse>>> listShortages(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) ShortageStatus status) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Shortage alerts loaded", shortageService.listShortages(principal, status)));
    }

    @GetMapping("/waitlist")
    @Operation(summary = "List real waitlist entries for the authenticated owner's approved business")
    public ResponseEntity<ApiResponse<List<WaitlistEntryResponse>>> listWaitlist(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) WaitlistStatus status) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Waitlist entries loaded", shortageService.listWaitlist(principal, status)));
    }

    @PostMapping("/waitlist/{id}/resolve")
    @Operation(summary = "Resolve a waitlist entry under lock (never auto-confirms; conversion creates a PENDING booking)")
    public ResponseEntity<ApiResponse<WaitlistEntryResponse>> resolveWaitlist(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ResolveWaitlistRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Waitlist entry resolved", shortageService.resolveWaitlistEntry(principal, id, request)));
    }

    @GetMapping("/booking-conflicts")
    @Operation(summary = "List real booking conflicts for the authenticated owner's approved business")
    public ResponseEntity<ApiResponse<List<BookingConflictResponse>>> listConflicts(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) ConflictStatus status) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Booking conflicts loaded", conflictService.listConflicts(principal, status)));
    }

    @GetMapping("/booking-conflicts/{id}/alternatives")
    @Operation(summary = "Compute real alternative time slots and operational same-category equipment (suggestions only)")
    public ResponseEntity<ApiResponse<ConflictAlternativesResponse>> getAlternatives(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Alternatives computed", conflictService.getAlternatives(principal, id)));
    }

    @PostMapping("/booking-conflicts/{id}/resolve")
    @Operation(summary = "Resolve a booking conflict (optionally rescheduling with transactional overlap check)")
    public ResponseEntity<ApiResponse<BookingConflictResponse>> resolveConflict(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ResolveConflictRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Booking conflict resolved", conflictService.resolveConflict(principal, id, request)));
    }
}
