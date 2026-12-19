package com.agrirent.dto.response.auth;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Authentication response compatible with frontend AuthSession ({ user, token, expiresAt, isMockSession })
 * plus accessToken/refreshToken for standard token-rotation clients.
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AuthResponse {
    private UserResponse user;
    private String token;
    private String accessToken;
    private String refreshToken;
    private Instant expiresAt;
    private Instant refreshExpiresAt;
    @JsonProperty("isMockSession")
    @Builder.Default
    private boolean isMockSession = false;
}
