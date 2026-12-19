package com.agrirent.dto.response.admin;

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
public class PlatformSettingsResponse {
    private Short id;
    private String platformName;
    private String supportEmail;
    private String supportPhone;
    private String defaultCurrency;
    private Boolean requireOwnerApproval;
    private Boolean allowGroupBookings;
    private Boolean enableConflictWarnings;
    private Boolean maintenanceMode;
    private Integer maxBookingDurationHours;
    private UUID updatedByUserId;
    private Instant updatedAt;
}
