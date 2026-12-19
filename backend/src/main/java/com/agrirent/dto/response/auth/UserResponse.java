package com.agrirent.dto.response.auth;

import com.agrirent.common.enums.AccountStatus;
import com.agrirent.common.enums.UserRole;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/**
 * Public user representation. Never exposes passwordHash or tokens.
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserResponse {
    private UUID id;
    private String fullName;
    private String email;
    private String phone;
    private UserRole role;
    private AccountStatus status;
    private String village;
    private String district;
    private String state;
    private String avatarUrl;
    private Instant createdAt;
}
