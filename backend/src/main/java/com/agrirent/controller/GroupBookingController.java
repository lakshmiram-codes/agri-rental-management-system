package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.booking.AddGroupMemberRequest;
import com.agrirent.dto.request.booking.CreateGroupBookingRequest;
import com.agrirent.dto.response.booking.GroupBookingResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.GroupBookingService;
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
@RequestMapping("/api/group-bookings")
@RequiredArgsConstructor
@Tag(name = "Group Bookings", description = "Single-reservation shared group bookings with exact proportional cost shares")
public class GroupBookingController {

    private final GroupBookingService groupBookingService;

    @PostMapping
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Create a new group booking (leader added automatically as first member)")
    public ResponseEntity<ApiResponse<GroupBookingResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateGroupBookingRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                "Group booking created", groupBookingService.createGroupBooking(principal, request)));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('FARMER', 'OWNER')")
    @Operation(summary = "List group bookings visible to the authenticated farmer or owner")
    public ResponseEntity<ApiResponse<List<GroupBookingResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Group bookings loaded", groupBookingService.listGroupBookings(principal)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('FARMER', 'OWNER')")
    @Operation(summary = "Get a group booking and its member cost shares (strictly isolated)")
    public ResponseEntity<ApiResponse<GroupBookingResponse>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Group booking loaded", groupBookingService.getGroupBookingById(principal, id)));
    }

    @PostMapping("/{id}/members")
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Add a member to a group booking (leader only; prevents duplicates and recalculates shares)")
    public ResponseEntity<ApiResponse<GroupBookingResponse>> addMember(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody AddGroupMemberRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                "Member added to group booking", groupBookingService.addMember(principal, id, request)));
    }

    @DeleteMapping("/{id}/members/{memberId}")
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Remove a non-leader member from a group booking and recalculate exact shares")
    public ResponseEntity<ApiResponse<GroupBookingResponse>> removeMember(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @PathVariable UUID memberId) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Member removed from group booking",
                groupBookingService.removeMember(principal, id, memberId)));
    }
}
