package com.agrirent.dto.request.equipment;

import com.agrirent.common.enums.EquipmentAvailability;
import com.agrirent.common.enums.EquipmentCategory;
import com.agrirent.common.enums.MaintenanceCondition;
import com.agrirent.common.enums.PricingUnit;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EquipmentRequest {

    @NotBlank(message = "Equipment name is required")
    @Size(max = 200, message = "Equipment name must be at most 200 characters")
    private String name;

    @NotNull(message = "Category is required")
    private EquipmentCategory category;

    @NotBlank(message = "Model is required")
    @Size(max = 120, message = "Model must be at most 120 characters")
    private String model;

    private String description;

    @NotNull(message = "Rental price is required")
    @DecimalMin(value = "0.01", message = "Rental price must be greater than zero")
    @Digits(integer = 12, fraction = 2, message = "Rental price must have at most 12 integer digits and 2 decimals")
    private BigDecimal rentalPrice;

    @NotNull(message = "Pricing unit is required")
    private PricingUnit pricingUnit;

    @DecimalMin(value = "0.01", message = "Hourly rental price must be greater than zero")
    @Digits(integer = 12, fraction = 2)
    private BigDecimal rentalPricePerHour;

    @DecimalMin(value = "0.01", message = "Per-acre rental price must be greater than zero")
    @Digits(integer = 12, fraction = 2)
    private BigDecimal rentalPricePerAcre;

    @NotBlank(message = "Location description is required")
    @Size(max = 255, message = "Location description must be at most 255 characters")
    private String location;

    private UUID businessLocationId;

    @NotNull(message = "Total quantity is required")
    @Min(value = 1, message = "Total quantity must be at least 1")
    private Integer quantityTotal;

    private EquipmentAvailability availability;

    private MaintenanceCondition maintenanceStatus;

    @Size(max = 500)
    private String imageUrl;

    @Size(max = 50)
    private String horsepower;

    @Min(value = 1950, message = "Year of manufacture must be 1950 or later")
    @Max(value = 2100, message = "Year of manufacture must be 2100 or earlier")
    private Integer yearOfManufacture;

    @Size(max = 40)
    private String fuelType;
}
