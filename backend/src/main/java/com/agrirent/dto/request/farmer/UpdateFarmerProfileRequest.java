package com.agrirent.dto.request.farmer;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Editable farmer profile fields.
 * Intentionally excludes role, accountStatus, creditLimit, and farmerId.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateFarmerProfileRequest {

    @NotBlank(message = "Full name is required")
    @Size(max = 150, message = "Full name must be at most 150 characters")
    private String fullName;

    @Size(max = 120)
    private String village;

    @Size(max = 120)
    private String district;

    @Size(max = 120)
    private String state;

    @Size(max = 500)
    private String avatarUrl;
}
