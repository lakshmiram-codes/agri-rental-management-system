package com.agrirent.controller;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.common.response.ApiResponse;
import com.agrirent.common.response.PaginatedResponse;
import com.agrirent.dto.request.booking.RejectBookingRequest;
import com.agrirent.dto.request.booking.ScheduleBookingRequest;
import com.agrirent.dto.response.booking.BookingResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.BookingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/owner/bookings")
@PreAuthorize("hasRole('OWNER')")
@RequiredArgsConstructor
@Tag(name = "Owner Bookings", description = "Owner booking review, approval, unit allocation, rejection, and scheduling")
public class OwnerBookingController {

    private final BookingService bookingService;

    @GetMapping
    @Operation(summary = "List paginated bookings for the authenticated owner's approved business")
    public ResponseEntity<ApiResponse<PaginatedResponse<BookingResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Owner bookings loaded", bookingService.listOwnerBookings(principal, status, page, size)));
    }

    @PatchMapping("/{id}/approve")
    @Operation(summary = "Approve a PENDING booking with PESSIMISTIC_WRITE lock and unit-slot allocation")
    public ResponseEntity<ApiResponse<BookingResponse>> approve(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("Booking approved", bookingService.approveBooking(principal, id)));
    }

    @PatchMapping("/{id}/reject")
    @Operation(summary = "Reject a PENDING booking with a required reason")
    public ResponseEntity<ApiResponse<BookingResponse>> reject(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody RejectBookingRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Booking rejected", bookingService.rejectBooking(principal, id, request)));
    }

    @PatchMapping("/{id}/schedule")
    @Operation(summary = "Schedule an APPROVED booking with overlap recheck and optional window update")
    public ResponseEntity<ApiResponse<BookingResponse>> schedule(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) ScheduleBookingRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Booking scheduled", bookingService.scheduleBooking(principal, id, request)));
    }
}
