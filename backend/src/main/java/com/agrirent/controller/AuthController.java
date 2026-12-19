package com.agrirent.controller;

import com.agrirent.common.response.ApiError;
import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.auth.*;
import com.agrirent.dto.response.auth.AuthResponse;
import com.agrirent.dto.response.auth.UserResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "Registration, login, token rotation, logout, and current user endpoints")
public class AuthController {

    private static final String BEARER_PREFIX = "Bearer ";

    private final AuthService authService;

    @PostMapping("/register")
    @Operation(summary = "Register a new FARMER, OPERATOR, or OWNER account (ADMIN registration is forbidden)")
    public ResponseEntity<ApiResponse<UserResponse>> register(@Valid @RequestBody RegisterRequest request) {
        UserResponse created = authService.register(request);
        String message = request.getRole().name().equals("OWNER")
                ? "Registration submitted. Owner account requires admin approval before login."
                : "Account registered successfully.";
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(message, created));
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate with normalized email or phone and password")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest servletRequest) {
        String clientIp = extractClientIp(servletRequest);
        AuthResponse response = authService.login(request, clientIp);
        return ResponseEntity.ok(ApiResponse.ok("Login successful", response));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh token and issue a new JWT access token pair")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(@Valid @RequestBody RefreshTokenRequest request) {
        AuthResponse response = authService.refresh(request);
        return ResponseEntity.ok(ApiResponse.ok("Token refreshed", response));
    }

    @PostMapping("/logout")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Revoke current access token and refresh token(s)")
    public ResponseEntity<ApiResponse<Void>> logout(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody(required = false) LogoutRequest request,
            HttpServletRequest servletRequest) {
        String token = extractBearerToken(servletRequest);
        authService.logout(principal, token, request);
        return ResponseEntity.ok(ApiResponse.okMessage("Logged out successfully"));
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get the currently authenticated user profile")
    public ResponseEntity<ApiResponse<UserResponse>> me(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Current user loaded", authService.getCurrentUser(principal)));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Password reset request (not implemented until an email/SMS provider is configured)")
    public ResponseEntity<ApiError> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED)
                .body(ApiError.of(
                        HttpStatus.NOT_IMPLEMENTED.value(),
                        "Password reset is not available because no email/SMS delivery provider is configured."));
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Password reset confirmation (not implemented until an email/SMS provider is configured)")
    public ResponseEntity<ApiError> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED)
                .body(ApiError.of(
                        HttpStatus.NOT_IMPLEMENTED.value(),
                        "Password reset is not available because no email/SMS delivery provider is configured."));
    }

    private String extractBearerToken(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            return header.substring(BEARER_PREFIX.length()).trim();
        }
        return null;
    }

    private String extractClientIp(HttpServletRequest request) {
        return request.getRemoteAddr();
    }
}
