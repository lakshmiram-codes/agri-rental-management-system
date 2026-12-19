package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.equipment.EquipmentRequest;
import com.agrirent.dto.request.equipment.UpdateEquipmentAvailabilityRequest;
import com.agrirent.dto.response.equipment.EquipmentResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.EquipmentService;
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
@RequestMapping("/api/owner/equipment")
@PreAuthorize("hasRole('OWNER')")
@RequiredArgsConstructor
@Tag(name = "Owner Equipment", description = "Fleet management for approved rental business owners")
public class OwnerEquipmentController {

    private final EquipmentService equipmentService;

    @GetMapping
    @Operation(summary = "List active equipment owned by the authenticated approved owner")
    public ResponseEntity<ApiResponse<List<EquipmentResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Owner equipment loaded", equipmentService.listOwnerEquipment(principal)));
    }

    @PostMapping
    @Operation(summary = "Create a new equipment listing for the authenticated approved owner")
    public ResponseEntity<ApiResponse<EquipmentResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody EquipmentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Equipment created", equipmentService.createOwnerEquipment(principal, request)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get an equipment listing owned by the authenticated approved owner")
    public ResponseEntity<ApiResponse<EquipmentResponse>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Equipment loaded", equipmentService.getOwnerEquipmentById(principal, id)));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an equipment listing owned by the authenticated approved owner")
    public ResponseEntity<ApiResponse<EquipmentResponse>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody EquipmentRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Equipment updated", equipmentService.updateOwnerEquipment(principal, id, request)));
    }

    @PatchMapping("/{id}/availability")
    @Operation(summary = "Update availability status/count of an owned equipment listing")
    public ResponseEntity<ApiResponse<EquipmentResponse>> updateAvailability(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateEquipmentAvailabilityRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Availability updated", equipmentService.updateAvailability(principal, id, request)));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Soft-delete (deactivate) an owned equipment listing preserving historical records")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        equipmentService.softDeleteOwnerEquipment(principal, id);
        return ResponseEntity.ok(ApiResponse.okMessage("Equipment deactivated successfully"));
    }
}
