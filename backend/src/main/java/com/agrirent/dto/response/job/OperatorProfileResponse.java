package com.agrirent.dto.response.job;

import com.agrirent.common.enums.AccountStatus;
import com.agrirent.common.enums.OperatorAvailability;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OperatorProfileResponse {
    private UUID id;
    private UUID userId;
    private UUID ownerBusinessId;
    private String ownerBusinessName;
    private String fullName;
    private String email;
    private String phone;
    private AccountStatus accountStatus;
    private String licenseNumber;
    private Integer experienceYears;
    private String skills;
    private OperatorAvailability availabilityStatus;
    private String village;
    private String district;
    private String state;
    private Boolean active;
    private Instant createdAt;
    private Instant updatedAt;
}
