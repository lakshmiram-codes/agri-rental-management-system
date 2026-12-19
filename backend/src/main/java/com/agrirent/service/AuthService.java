package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.dto.request.auth.LogoutRequest;
import com.agrirent.dto.request.auth.RefreshTokenRequest;
import com.agrirent.dto.request.auth.RegisterRequest;
import com.agrirent.dto.response.auth.AuthResponse;
import com.agrirent.dto.response.auth.UserResponse;
import com.agrirent.entity.*;
import com.agrirent.mapper.UserMapper;
import com.agrirent.repository.*;
import com.agrirent.security.JwtService;
import com.agrirent.security.LoginRateLimiter;
import com.agrirent.security.TokenHashUtils;
import com.agrirent.security.UserPrincipal;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String GENERIC_AUTH_ERROR = "Invalid credentials";
    private static final String GENERIC_REFRESH_ERROR = "Invalid or expired refresh token";

    private final UserRepository userRepository;
    private final FarmerProfileRepository farmerProfileRepository;
    private final OwnerProfileRepository ownerProfileRepository;
    private final RentalBusinessRepository rentalBusinessRepository;
    private final OperatorProfileRepository operatorProfileRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final RevokedTokenRepository revokedTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final LoginRateLimiter loginRateLimiter;
    private final AuditLogService auditLogService;
    private final UserMapper userMapper;

    @Transactional
    public UserResponse register(RegisterRequest request) {
        if (request.getRole() == UserRole.ADMIN) {
            throw new ForbiddenException("ADMIN accounts cannot be publicly registered");
        }

        if (request.getConfirmPassword() != null
                && !request.getPassword().equals(request.getConfirmPassword())) {
            throw new BadRequestException("Password confirmation does not match");
        }

        String normalizedEmail = normalizeEmail(request.getEmail());
        String normalizedPhone = normalizePhone(request.getPhone());

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }
        if (userRepository.existsByPhone(normalizedPhone)) {
            throw new DuplicateResourceException("An account with this phone number already exists");
        }

        validateRoleSpecificRegistrationFields(request);

        AccountStatus initialStatus = request.getRole() == UserRole.OWNER
                ? AccountStatus.PENDING_APPROVAL
                : AccountStatus.ACTIVE;

        User user = userRepository.save(User.builder()
                .fullName(request.getFullName().trim())
                .email(normalizedEmail)
                .phone(normalizedPhone)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .role(request.getRole())
                .accountStatus(initialStatus)
                .village(trimToNull(request.getVillage()))
                .district(trimToNull(request.getDistrict()))
                .state(trimToNull(request.getState()))
                .build());

        createRoleProfile(user, request);

        auditLogService.log(
                user,
                "USER_REGISTERED",
                "User",
                user.getId().toString(),
                "Registered new " + user.getRole() + " account with status " + initialStatus,
                AuditActionStatus.SUCCESS);

        return userMapper.toResponse(user);
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String clientIp) {
        String normalizedIdentifier = normalizeIdentifier(request.getIdentifier());
        String rateLimitKey = (clientIp == null ? "unknown" : clientIp) + "|" + normalizedIdentifier;

        if (loginRateLimiter.isBlocked(rateLimitKey)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Too many failed login attempts. Please try again later.");
        }

        User user = findByNormalizedIdentifier(normalizedIdentifier).orElse(null);
        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            loginRateLimiter.recordFailure(rateLimitKey);
            throw new UnauthorizedException(GENERIC_AUTH_ERROR);
        }

        // Check account status only AFTER password verification to avoid status enumeration.
        if (user.getAccountStatus() != AccountStatus.ACTIVE) {
            loginRateLimiter.recordFailure(rateLimitKey);
            auditLogService.log(
                    user,
                    "LOGIN_BLOCKED_INACTIVE",
                    "User",
                    user.getId().toString(),
                    "Blocked login attempt for account status " + user.getAccountStatus(),
                    AuditActionStatus.WARNING);
            throw new UnauthorizedException(GENERIC_AUTH_ERROR);
        }

        loginRateLimiter.reset(rateLimitKey);
        return issueTokenPair(user);
    }

    @Transactional(noRollbackFor = UnauthorizedException.class)
    public AuthResponse refresh(RefreshTokenRequest request) {
        String tokenHash = TokenHashUtils.sha256Hex(request.getRefreshToken().trim());
        RefreshToken existing = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new UnauthorizedException(GENERIC_REFRESH_ERROR));

        User user = existing.getUser();
        Instant now = Instant.now();

        // Reuse detection: if a previously rotated/revoked refresh token is presented again,
        // revoke ALL active refresh tokens for that user immediately and persist the audit log.
        if (Boolean.TRUE.equals(existing.getRevoked())) {
            revokeAllActiveRefreshTokens(user.getId(), now);
            auditLogService.log(
                    user,
                    "REFRESH_TOKEN_REUSE_DETECTED",
                    "RefreshToken",
                    existing.getId().toString(),
                    "Revoked all active refresh tokens after detecting reuse of a revoked token",
                    AuditActionStatus.WARNING);
            throw new UnauthorizedException(GENERIC_REFRESH_ERROR);
        }

        if (existing.getExpiresAt().isBefore(now)) {
            existing.setRevoked(true);
            existing.setRevokedAt(now);
            refreshTokenRepository.save(existing);
            throw new UnauthorizedException(GENERIC_REFRESH_ERROR);
        }

        if (user.getAccountStatus() != AccountStatus.ACTIVE) {
            revokeAllActiveRefreshTokens(user.getId(), now);
            throw new UnauthorizedException(GENERIC_REFRESH_ERROR);
        }

        // Rotate: revoke old refresh token and issue a fresh token pair.
        existing.setRevoked(true);
        existing.setRevokedAt(now);
        refreshTokenRepository.save(existing);

        return issueTokenPair(user);
    }

    @Transactional
    public void logout(UserPrincipal principal, String accessToken, LogoutRequest request) {
        Instant now = Instant.now();
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", principal.getId()));

        if (accessToken != null && !accessToken.isBlank()) {
            try {
                Claims claims = jwtService.parseAndValidate(accessToken);
                String jti = jwtService.extractJti(claims);
                Instant expiresAt = jwtService.extractExpiration(claims);
                if (jti != null && !revokedTokenRepository.existsByJti(jti)) {
                    revokedTokenRepository.save(RevokedToken.builder()
                            .jti(jti)
                            .user(user)
                            .tokenType("ACCESS")
                            .expiresAt(expiresAt)
                            .revokedAt(now)
                            .build());
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                // Access token already invalid/expired; proceed with refresh revocation.
            }
        }

        if (request != null && request.getRefreshToken() != null && !request.getRefreshToken().isBlank()) {
            String hash = TokenHashUtils.sha256Hex(request.getRefreshToken().trim());
            refreshTokenRepository.findByTokenHash(hash)
                    .filter(rt -> rt.getUser().getId().equals(user.getId()) && !Boolean.TRUE.equals(rt.getRevoked()))
                    .ifPresent(rt -> {
                        rt.setRevoked(true);
                        rt.setRevokedAt(now);
                        refreshTokenRepository.save(rt);
                    });
        } else {
            revokeAllActiveRefreshTokens(user.getId(), now);
        }

        auditLogService.log(
                user,
                "USER_LOGOUT",
                "User",
                user.getId().toString(),
                "User logged out and tokens revoked",
                AuditActionStatus.SUCCESS);
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(UserPrincipal principal) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", principal.getId()));
        return userMapper.toResponse(user);
    }

    private AuthResponse issueTokenPair(User user) {
        JwtService.GeneratedToken accessToken = jwtService.generateAccessToken(user);

        String rawRefreshToken = TokenHashUtils.generateOpaqueToken();
        String refreshTokenHash = TokenHashUtils.sha256Hex(rawRefreshToken);
        Instant refreshExpiresAt = Instant.now().plusMillis(jwtService.getRefreshExpirationMs());

        refreshTokenRepository.save(RefreshToken.builder()
                .tokenHash(refreshTokenHash)
                .user(user)
                .expiresAt(refreshExpiresAt)
                .revoked(false)
                .build());

        return AuthResponse.builder()
                .user(userMapper.toResponse(user))
                .token(accessToken.token())
                .accessToken(accessToken.token())
                .refreshToken(rawRefreshToken)
                .expiresAt(accessToken.expiresAt())
                .refreshExpiresAt(refreshExpiresAt)
                .isMockSession(false)
                .build();
    }

    private void revokeAllActiveRefreshTokens(UUID userId, Instant now) {
        List<RefreshToken> activeTokens = refreshTokenRepository.findByUserIdAndRevokedFalse(userId);
        for (RefreshToken rt : activeTokens) {
            rt.setRevoked(true);
            rt.setRevokedAt(now);
        }
        if (!activeTokens.isEmpty()) {
            refreshTokenRepository.saveAll(activeTokens);
        }
    }

    private void validateRoleSpecificRegistrationFields(RegisterRequest request) {
        if (request.getRole() == UserRole.OPERATOR) {
            String license = trimToNull(request.getLicenseNumber());
            if (license == null) {
                throw new BadRequestException("License number is required for operator registration");
            }
            if (operatorProfileRepository.existsByLicenseNumber(license)) {
                throw new DuplicateResourceException("An operator with this license number already exists");
            }
        } else if (request.getRole() == UserRole.OWNER) {
            if (trimToNull(request.getBusinessName()) == null
                    || trimToNull(request.getBusinessAddress()) == null
                    || trimToNull(request.getServiceArea()) == null) {
                throw new BadRequestException(
                        "Business name, business address, and service area are required for owner registration");
            }
            String gst = trimToNull(request.getGstOrRegNumber());
            if (gst != null && rentalBusinessRepository.existsByGstOrRegNumber(gst)) {
                throw new DuplicateResourceException("A business with this GST/registration number already exists");
            }
        }
    }

    private void createRoleProfile(User user, RegisterRequest request) {
        switch (user.getRole()) {
            case FARMER -> farmerProfileRepository.save(FarmerProfile.builder()
                    .user(user)
                    .creditLimit(BigDecimal.ZERO)
                    .build());
            case OPERATOR -> operatorProfileRepository.save(OperatorProfile.builder()
                    .user(user)
                    .licenseNumber(request.getLicenseNumber().trim())
                    .experienceYears(request.getExperienceYears() != null ? request.getExperienceYears() : 0)
                    .skills(trimToNull(request.getSkills()))
                    .availabilityStatus(OperatorAvailability.AVAILABLE)
                    .active(true)
                    .build());
            case OWNER -> {
                OwnerProfile ownerProfile = ownerProfileRepository.save(OwnerProfile.builder()
                        .user(user)
                        .approvalStatus(ApprovalStatus.PENDING)
                        .fleetSizeEstimate(request.getFleetSizeEstimate() != null ? request.getFleetSizeEstimate() : 0)
                        .build());
                rentalBusinessRepository.save(RentalBusiness.builder()
                        .ownerProfile(ownerProfile)
                        .businessName(request.getBusinessName().trim())
                        .businessAddress(request.getBusinessAddress().trim())
                        .serviceArea(request.getServiceArea().trim())
                        .gstOrRegNumber(trimToNull(request.getGstOrRegNumber()))
                        .active(false)
                        .build());
            }
            case ADMIN -> throw new ForbiddenException("ADMIN accounts cannot be publicly registered");
        }
    }

    private java.util.Optional<User> findByNormalizedIdentifier(String normalizedIdentifier) {
        if (normalizedIdentifier.contains("@")) {
            return userRepository.findByEmailIgnoreCase(normalizedIdentifier);
        }
        return userRepository.findByPhone(normalizedIdentifier);
    }

    private String normalizeIdentifier(String raw) {
        String trimmed = raw.trim();
        return trimmed.contains("@") ? normalizeEmail(trimmed) : normalizePhone(trimmed);
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizePhone(String phone) {
        String trimmed = phone.trim();
        boolean hasPlus = trimmed.startsWith("+");
        String digits = trimmed.replaceAll("[^0-9]", "");
        return hasPlus ? "+" + digits : digits;
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
