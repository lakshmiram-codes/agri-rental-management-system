package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.common.response.PaginatedResponse;
import com.agrirent.dto.response.equipment.EquipmentAvailabilityResponse;
import com.agrirent.dto.response.equipment.EquipmentCategoryResponse;
import com.agrirent.dto.response.equipment.EquipmentResponse;
import com.agrirent.service.EquipmentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/equipment")
@RequiredArgsConstructor
@Tag(name = "Equipment Marketplace", description = "Public browsing, search, categories, and informational availability checks")
public class EquipmentController {

    private final EquipmentService equipmentService;

    @GetMapping
    @Operation(summary = "Search and filter publicly eligible active equipment listings")
    public ResponseEntity<ApiResponse<PaginatedResponse<EquipmentResponse>>> search(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String availability,
            @RequestParam(required = false) String sortBy,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Equipment loaded",
                equipmentService.searchMarketplace(
                        search, category, location, minPrice, maxPrice, availability, sortBy, page, size)));
    }

    @GetMapping("/categories")
    @Operation(summary = "List supported equipment categories")
    public ResponseEntity<ApiResponse<List<EquipmentCategoryResponse>>> categories() {
        return ResponseEntity.ok(ApiResponse.ok("Categories loaded", equipmentService.getCategories()));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get details of a publicly eligible equipment listing")
    public ResponseEntity<ApiResponse<EquipmentResponse>> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("Equipment details loaded", equipmentService.getPublicEquipmentById(id)));
    }

    @GetMapping("/{id}/availability")
    @Operation(summary = "Check informational availability for a time window against active bookings and fleet units")
    public ResponseEntity<ApiResponse<EquipmentAvailabilityResponse>> availability(
            @PathVariable UUID id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant startDateTime,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant endDateTime) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Availability checked",
                equipmentService.checkAvailability(id, startDateTime, endDateTime)));
    }
}
