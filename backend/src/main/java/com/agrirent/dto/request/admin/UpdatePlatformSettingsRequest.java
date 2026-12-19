package com.agrirent.dto.request.admin;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Editable singleton platform settings fields.
 * Excludes system-controlled fields: id, updatedByUserId, updatedAt.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdatePlatformSettingsRequest {

    @NotBlank(message = "Platform name is required")
    @Size(max = 150)
    private String platformName;

    @NotBlank(message = "Support email is required")
    @Email(message = "Support email must be valid")
    @Size(max = 255)
    private String supportEmail;

    @NotBlank(message = "Support phone is required")
    @Size(max = 25)
    private String supportPhone;

    @NotBlank(message = "Default currency is required")
    @Size(min = 3, max = 10)
    private String defaultCurrency;

    @NotNull(message = "requireOwnerApproval is required")
    private Boolean requireOwnerApproval;

    @NotNull(message = "allowGroupBookings is required")
    private Boolean allowGroupBookings;

    @NotNull(message = "enableConflictWarnings is required")
    private Boolean enableConflictWarnings;

    @NotNull(message = "maintenanceMode is required")
    private Boolean maintenanceMode;

    @NotNull(message = "maxBookingDurationHours is required")
    @Min(value = 1, message = "maxBookingDurationHours must be at least 1")
    @Max(value = 720, message = "maxBookingDurationHours cannot exceed 720")
    private Integer maxBookingDurationHours;
}
