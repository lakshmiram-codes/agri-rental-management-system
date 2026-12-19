package com.agrirent.dto.response.farmer;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FarmerFieldResponse {
    private UUID id;
    private UUID farmerId;
    private String fieldName;
    private String village;
    private String district;
    private String state;
    private BigDecimal landArea;
    private String areaUnit;
    private String soilType;
    private String cropType;
    private String locationDescription;
    private String landmark;
    private String notes;
    private Boolean active;
    private Instant createdAt;
    private Instant updatedAt;
}
