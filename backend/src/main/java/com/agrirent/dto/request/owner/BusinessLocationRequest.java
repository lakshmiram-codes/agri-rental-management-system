package com.agrirent.dto.request.owner;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Strictly text-based business location fields (zero GPS coordinates).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BusinessLocationRequest {

    @NotBlank(message = "Location name is required")
    @Size(max = 150)
    private String locationName;

    @NotBlank(message = "Village is required")
    @Size(max = 120)
    private String village;

    @NotBlank(message = "District is required")
    @Size(max = 120)
    private String district;

    @NotBlank(message = "State is required")
    @Size(max = 120)
    private String state;

    private String addressDescription;

    private Boolean primary;
}
