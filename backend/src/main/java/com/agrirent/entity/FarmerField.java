package com.agrirent.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "farmer_fields")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FarmerField {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "farmer_id", nullable = false)
    private FarmerProfile farmer;

    @Column(name = "field_name", nullable = false, length = 150)
    private String fieldName;

    @Column(name = "village", nullable = false, length = 120)
    private String village;

    @Column(name = "district", nullable = false, length = 120)
    private String district;

    @Column(name = "state", length = 120)
    private String state;

    @Column(name = "land_area", nullable = false, precision = 12, scale = 2)
    private BigDecimal landArea;

    @Column(name = "area_unit", nullable = false, length = 20)
    @Builder.Default
    private String areaUnit = "ACRE";

    @Column(name = "soil_type", length = 80)
    private String soilType;

    @Column(name = "crop_type", length = 80)
    private String cropType;

    @Column(name = "location_description", columnDefinition = "TEXT")
    private String locationDescription;

    @Column(name = "landmark", length = 255)
    private String landmark;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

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
        if (this.areaUnit == null) this.areaUnit = "ACRE";
        if (this.active == null) this.active = Boolean.TRUE;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
