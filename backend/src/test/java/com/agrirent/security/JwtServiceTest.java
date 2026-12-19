package com.agrirent.security;

import com.agrirent.common.enums.AccountStatus;
import com.agrirent.common.enums.UserRole;
import com.agrirent.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import java.util.Base64;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String TEST_SECRET = Base64.getEncoder()
            .encodeToString("0123456789abcdef0123456789abcdef0123456789abcdef".getBytes());

    private static final String OTHER_SECRET = Base64.getEncoder()
            .encodeToString("abcdef0123456789abcdef0123456789abcdef0123456789".getBytes());

    private User sampleUser() {
        return User.builder()
                .id(UUID.randomUUID())
                .fullName("Test Farmer")
                .email("farmer@agrirent.test")
                .phone("9876543210")
                .role(UserRole.FARMER)
                .accountStatus(AccountStatus.ACTIVE)
                .build();
    }

    @Test
    void generatesAndValidatesSignedAccessToken() {
        JwtService jwtService = new JwtService(TEST_SECRET, 60_000L, 600_000L);
        User user = sampleUser();

        JwtService.GeneratedToken generated = jwtService.generateAccessToken(user);
        Claims claims = jwtService.parseAndValidate(generated.token());

        assertThat(jwtService.extractUserId(claims)).isEqualTo(user.getId());
        assertThat(jwtService.extractJti(claims)).isEqualTo(generated.jti());
        assertThat(claims.get("role", String.class)).isEqualTo("FARMER");
        assertThat(claims.get("email", String.class)).isEqualTo(user.getEmail());
        assertThat(jwtService.extractExpiration(claims)).isAfter(java.time.Instant.now());
    }

    @Test
    void rejectsExpiredToken() {
        JwtService expiredService = new JwtService(TEST_SECRET, -1_000L, 600_000L);
        JwtService.GeneratedToken token = expiredService.generateAccessToken(sampleUser());

        assertThatThrownBy(() -> expiredService.parseAndValidate(token.token()))
                .isInstanceOf(ExpiredJwtException.class);
    }

    @Test
    void rejectsTokenSignedWithDifferentKey() {
        JwtService issuer = new JwtService(TEST_SECRET, 60_000L, 600_000L);
        JwtService verifier = new JwtService(OTHER_SECRET, 60_000L, 600_000L);
        JwtService.GeneratedToken token = issuer.generateAccessToken(sampleUser());

        assertThatThrownBy(() -> verifier.parseAndValidate(token.token()))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsWeakSecretUnder256Bits() {
        String shortSecret = Base64.getEncoder().encodeToString("too-short".getBytes());
        assertThatThrownBy(() -> new JwtService(shortSecret, 60_000L, 600_000L))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void hashesOpaqueTokensDeterministicallyWithoutExposingRawValue() {
        String raw = TokenHashUtils.generateOpaqueToken();
        String hash1 = TokenHashUtils.sha256Hex(raw);
        String hash2 = TokenHashUtils.sha256Hex(raw);

        assertThat(hash1).isEqualTo(hash2).hasSize(64).isNotEqualTo(raw);
    }
}
