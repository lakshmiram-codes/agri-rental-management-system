package com.agrirent.dto.response.equipment;

import com.agrirent.common.enums.EquipmentAvailability;
import com.agrirent.common.enums.EquipmentCategory;
import com.agrirent.common.enums.MaintenanceCondition;
import com.agrirent.common.enums.PricingUnit;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Equipment DTO matching frontend fields with honest text-only location metadata (zero GPS data).
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EquipmentResponse {
    private UUID id;
    private UUID ownerBusinessId;
    private String ownerBusinessName;
    private UUID businessLocationId;
    private String name;
    private EquipmentCategory category;
    private String categoryDisplayName;
    private String model;
    private String description;
    private BigDecimal rentalPrice;
    private PricingUnit pricingUnit;
    private BigDecimal rentalPricePerHour;
    private BigDecimal rentalPricePerAcre;
    private String location;
    private Integer quantityTotal;
    private Integer quantityAvailable;
    private EquipmentAvailability availability;
    private MaintenanceCondition maintenanceStatus;
    private String imageUrl;
    private String horsepower;
    private Integer yearOfManufacture;
    private String fuelType;
    private Boolean active;
    @Builder.Default
    private boolean gpsConfigured = false;
    @Builder.Default
    private String locationMode = "TEXT_ONLY";
    private Instant createdAt;
    private Instant updatedAt;
}
