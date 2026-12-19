package com.agrirent.dto.response.farmer;

import com.agrirent.common.enums.AccountStatus;
import com.agrirent.common.enums.UserRole;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FarmerProfileResponse {
    private UUID id;
    private UUID userId;
    private String fullName;
    private String email;
    private String phone;
    private UserRole role;
    private AccountStatus status;
    private String village;
    private String district;
    private String state;
    private String avatarUrl;
    private BigDecimal creditLimit;
    private BigDecimal pendingCredit;
    private List<FarmerFieldResponse> fields;
    private Instant createdAt;
}
