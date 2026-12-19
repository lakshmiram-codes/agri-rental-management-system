package com.agrirent.controller;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.common.response.ApiResponse;
import com.agrirent.common.response.PaginatedResponse;
import com.agrirent.dto.request.booking.CreateBookingRequest;
import com.agrirent.dto.response.booking.BookingResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.BookingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
@Tag(name = "Bookings", description = "Create, view, and cancel individual equipment bookings")
public class BookingController {

    private final BookingService bookingService;

    @PostMapping
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Create a new booking request (always starts PENDING; records shortage alert if unavailable)")
    public ResponseEntity<ApiResponse<BookingResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateBookingRequest request) {
        BookingResponse created = bookingService.createBooking(principal, request);
        String msg = created.isShortageAlertRecorded()
                ? "Booking submitted as PENDING. No unit is currently available; a shortage alert was recorded."
                : "Booking submitted as PENDING.";
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(msg, created));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('FARMER', 'OWNER')")
    @Operation(summary = "List paginated bookings visible to the authenticated farmer or owner")
    public ResponseEntity<ApiResponse<PaginatedResponse<BookingResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Bookings loaded", bookingService.listBookings(principal, status, page, size)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('FARMER', 'OWNER')")
    @Operation(summary = "Get booking details (strictly owner/farmer isolated)")
    public ResponseEntity<ApiResponse<BookingResponse>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("Booking loaded", bookingService.getBookingById(principal, id)));
    }

    @PatchMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('FARMER', 'OWNER')")
    @Operation(summary = "Cancel a booking if allowed by the booking state machine")
    public ResponseEntity<ApiResponse<BookingResponse>> cancel(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("Booking cancelled", bookingService.cancelBooking(principal, id)));
    }
}
