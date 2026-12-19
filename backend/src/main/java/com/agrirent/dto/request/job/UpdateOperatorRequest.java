package com.agrirent.dto.request.job;

import com.agrirent.common.enums.OperatorAvailability;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateOperatorRequest {

    @NotBlank(message = "Full name is required")
    @Size(max = 150)
    private String fullName;

    @NotBlank(message = "License number is required")
    @Size(max = 100)
    private String licenseNumber;

    @Min(value = 0, message = "Experience years cannot be negative")
    private Integer experienceYears;

    private String skills;

    private OperatorAvailability availabilityStatus;

    @Size(max = 120)
    private String village;

    @Size(max = 120)
    private String district;

    @Size(max = 120)
    private String state;
}
