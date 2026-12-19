package com.agrirent.dto.response.scheduling;

import com.agrirent.common.enums.WaitlistStatus;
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
public class WaitlistEntryResponse {
    private UUID id;
    private UUID shortageAlertId;
    private UUID farmerId;
    private String farmerName;
    private UUID ownerBusinessId;
    private UUID equipmentId;
    private String equipmentName;
    private Instant requestedStartDateTime;
    private Instant requestedEndDateTime;
    private Integer requestedQuantity;
    private WaitlistStatus status;
    private UUID resolvedBookingId;
    private String notes;
    private Instant createdAt;
    private Instant updatedAt;
}
