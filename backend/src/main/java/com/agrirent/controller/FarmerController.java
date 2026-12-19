package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.common.response.PaginatedResponse;
import com.agrirent.dto.request.farmer.FarmerFieldRequest;
import com.agrirent.dto.request.farmer.UpdateFarmerProfileRequest;
import com.agrirent.dto.response.farmer.*;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.FarmerService;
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
@RequestMapping("/api/farmers/me")
@PreAuthorize("hasRole('FARMER')")
@RequiredArgsConstructor
@Tag(name = "Farmer", description = "Farmer profile, fields, bookings, invoices, and payments (FARMER role only)")
public class FarmerController {

    private final FarmerService farmerService;

    @GetMapping
    @Operation(summary = "Get the authenticated farmer profile, active fields, and computed credit exposure")
    public ResponseEntity<ApiResponse<FarmerProfileResponse>> getProfile(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Farmer profile loaded", farmerService.getProfile(principal)));
    }

    @PutMapping
    @Operation(summary = "Update the authenticated farmer profile")
    public ResponseEntity<ApiResponse<FarmerProfileResponse>> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateFarmerProfileRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Farmer profile updated", farmerService.updateProfile(principal, request)));
    }

    @GetMapping("/fields")
    @Operation(summary = "List active agricultural fields for the authenticated farmer")
    public ResponseEntity<ApiResponse<List<FarmerFieldResponse>>> listFields(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Fields loaded", farmerService.listActiveFields(principal)));
    }

    @PostMapping("/fields")
    @Operation(summary = "Create a new agricultural field for the authenticated farmer")
    public ResponseEntity<ApiResponse<FarmerFieldResponse>> addField(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody FarmerFieldRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Field added", farmerService.addField(principal, request)));
    }

    @GetMapping("/fields/{fieldId}")
    @Operation(summary = "Get an active field owned by the authenticated farmer")
    public ResponseEntity<ApiResponse<FarmerFieldResponse>> getField(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID fieldId) {
        return ResponseEntity.ok(ApiResponse.ok("Field loaded", farmerService.getFieldById(principal, fieldId)));
    }

    @PutMapping("/fields/{fieldId}")
    @Operation(summary = "Update an active field owned by the authenticated farmer")
    public ResponseEntity<ApiResponse<FarmerFieldResponse>> updateField(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID fieldId,
            @Valid @RequestBody FarmerFieldRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Field updated", farmerService.updateField(principal, fieldId, request)));
    }

    @DeleteMapping("/fields/{fieldId}")
    @Operation(summary = "Soft-delete (deactivate) a field owned by the authenticated farmer")
    public ResponseEntity<ApiResponse<Void>> deleteField(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID fieldId) {
        farmerService.softDeleteField(principal, fieldId);
        return ResponseEntity.ok(ApiResponse.okMessage("Field deactivated successfully"));
    }

    @GetMapping("/bookings")
    @Operation(summary = "List paginated bookings owned by the authenticated farmer")
    public ResponseEntity<ApiResponse<PaginatedResponse<FarmerBookingSummaryResponse>>> getBookings(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Bookings loaded", farmerService.getMyBookings(principal, page, size)));
    }

    @GetMapping("/invoices")
    @Operation(summary = "List paginated invoices owned by the authenticated farmer")
    public ResponseEntity<ApiResponse<PaginatedResponse<FarmerInvoiceSummaryResponse>>> getInvoices(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Invoices loaded", farmerService.getMyInvoices(principal, page, size)));
    }

    @GetMapping("/payments")
    @Operation(summary = "List paginated payments owned by the authenticated farmer")
    public ResponseEntity<ApiResponse<PaginatedResponse<FarmerPaymentSummaryResponse>>> getPayments(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Payments loaded", farmerService.getMyPayments(principal, page, size)));
    }
}
