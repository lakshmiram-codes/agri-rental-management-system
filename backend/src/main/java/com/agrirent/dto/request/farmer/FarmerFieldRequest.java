package com.agrirent.dto.request.farmer;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FarmerFieldRequest {

    @NotBlank(message = "Field name is required")
    @Size(max = 150, message = "Field name must be at most 150 characters")
    private String fieldName;

    @NotBlank(message = "Village is required")
    @Size(max = 120, message = "Village must be at most 120 characters")
    private String village;

    @NotBlank(message = "District is required")
    @Size(max = 120, message = "District must be at most 120 characters")
    private String district;

    @Size(max = 120)
    private String state;

    @NotNull(message = "Land area is required")
    @DecimalMin(value = "0.01", message = "Land area must be greater than zero")
    @Digits(integer = 10, fraction = 2, message = "Land area must have at most 10 integer digits and 2 decimals")
    private BigDecimal landArea;

    @Size(max = 20)
    private String areaUnit;

    @Size(max = 80)
    private String soilType;

    @Size(max = 80)
    private String cropType;

    private String locationDescription;

    @Size(max = 255)
    private String landmark;

    private String notes;
}
