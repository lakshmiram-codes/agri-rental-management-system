package com.agrirent.dto.response.owner;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BusinessLocationResponse {
    private UUID id;
    private UUID ownerBusinessId;
    private String locationName;
    private String village;
    private String district;
    private String state;
    private String addressDescription;
    private Boolean primary;
    private Boolean active;
    private boolean gpsConfigured;
    private String locationMode;
    private Instant createdAt;
    private Instant updatedAt;
}
