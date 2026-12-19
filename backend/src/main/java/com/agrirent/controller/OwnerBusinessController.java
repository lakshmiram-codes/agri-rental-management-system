package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.owner.BusinessLocationRequest;
import com.agrirent.dto.request.owner.UpdateBusinessRequest;
import com.agrirent.dto.response.owner.BusinessLocationResponse;
import com.agrirent.dto.response.owner.OwnerAnalyticsResponse;
import com.agrirent.dto.response.owner.OwnerBusinessResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.OwnerAnalyticsService;
import com.agrirent.service.OwnerBusinessService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/owner")
@PreAuthorize("hasRole('OWNER')")
@RequiredArgsConstructor
@Tag(name = "Owner Business & Analytics", description = "Business profile, text-only locations, and real analytics for approved owners")
public class OwnerBusinessController {

    private final OwnerBusinessService ownerBusinessService;
    private final OwnerAnalyticsService ownerAnalyticsService;

    @GetMapping("/business")
    @Operation(summary = "Get the authenticated approved owner's rental business profile")
    public ResponseEntity<ApiResponse<OwnerBusinessResponse>> getBusiness(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Business profile loaded", ownerBusinessService.getBusiness(principal)));
    }

    @PutMapping("/business")
    @Operation(summary = "Update editable business details (approval status and ownership metadata are protected)")
    public ResponseEntity<ApiResponse<OwnerBusinessResponse>> updateBusiness(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateBusinessRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Business profile updated", ownerBusinessService.updateBusiness(principal, request)));
    }

    @GetMapping("/locations")
    @Operation(summary = "List active text-based service locations for the authenticated owner's business")
    public ResponseEntity<ApiResponse<List<BusinessLocationResponse>>> listLocations(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Business locations loaded", ownerBusinessService.listLocations(principal)));
    }

    @PostMapping("/locations")
    @Operation(summary = "Add a new text-based service location (no GPS coordinates)")
    public ResponseEntity<ApiResponse<BusinessLocationResponse>> addLocation(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody BusinessLocationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Business location added", ownerBusinessService.addLocation(principal, request)));
    }

    @DeleteMapping("/locations/{locationId}")
    @Operation(summary = "Soft-delete a service location if not referenced by active equipment")
    public ResponseEntity<ApiResponse<Void>> deleteLocation(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID locationId) {
        ownerBusinessService.deactivateLocation(principal, locationId);
        return ResponseEntity.ok(ApiResponse.okMessage("Business location deactivated successfully"));
    }

    @GetMapping("/analytics")
    @Operation(summary = "Get real single-table-aggregated analytics scoped to the authenticated owner's business")
    public ResponseEntity<ApiResponse<OwnerAnalyticsResponse>> getAnalytics(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Owner analytics loaded", ownerAnalyticsService.getAnalytics(principal, fromDate, toDate)));
    }
}
