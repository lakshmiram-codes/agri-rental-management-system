package com.agrirent.entity;

import com.agrirent.common.enums.EquipmentAvailability;
import com.agrirent.common.enums.EquipmentCategory;
import com.agrirent.common.enums.MaintenanceCondition;
import com.agrirent.common.enums.PricingUnit;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "equipment")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Equipment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_business_id", nullable = false)
    private RentalBusiness ownerBusiness;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "business_location_id")
    private BusinessLocation businessLocation;

    @Column(name = "equipment_name", nullable = false, length = 200)
    private String equipmentName;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 40)
    private EquipmentCategory category;

    @Column(name = "model", nullable = false, length = 120)
    private String model;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "rental_price", nullable = false, precision = 14, scale = 2)
    private BigDecimal rentalPrice;

    @Enumerated(EnumType.STRING)
    @Column(name = "pricing_unit", nullable = false, length = 20)
    private PricingUnit pricingUnit;

    @Column(name = "rental_price_per_hour", precision = 14, scale = 2)
    private BigDecimal rentalPricePerHour;

    @Column(name = "rental_price_per_acre", precision = 14, scale = 2)
    private BigDecimal rentalPricePerAcre;

    @Column(name = "location_description", nullable = false, length = 255)
    private String locationDescription;

    @Column(name = "quantity_total", nullable = false)
    @Builder.Default
    private Integer quantityTotal = 1;

    @Column(name = "quantity_available", nullable = false)
    @Builder.Default
    private Integer quantityAvailable = 1;

    @Enumerated(EnumType.STRING)
    @Column(name = "availability_status", nullable = false, length = 30)
    @Builder.Default
    private EquipmentAvailability availabilityStatus = EquipmentAvailability.AVAILABLE;

    @Enumerated(EnumType.STRING)
    @Column(name = "maintenance_status", nullable = false, length = 30)
    @Builder.Default
    private MaintenanceCondition maintenanceStatus = MaintenanceCondition.GOOD;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column(name = "horsepower", length = 50)
    private String horsepower;

    @Column(name = "year_of_manufacture")
    private Integer yearOfManufacture;

    @Column(name = "fuel_type", length = 40)
    private String fuelType;

    @Column(name = "active", nullable = false)
    @Builder.Default
    private Boolean active = Boolean.TRUE;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
        if (this.quantityTotal == null) this.quantityTotal = 1;
        if (this.quantityAvailable == null) this.quantityAvailable = this.quantityTotal;
        if (this.availabilityStatus == null) this.availabilityStatus = EquipmentAvailability.AVAILABLE;
        if (this.maintenanceStatus == null) this.maintenanceStatus = MaintenanceCondition.GOOD;
        if (this.active == null) this.active = Boolean.TRUE;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
