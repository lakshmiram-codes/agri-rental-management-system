package com.agrirent.dto.response.scheduling;

import com.agrirent.common.enums.EquipmentCategory;
import com.agrirent.common.enums.ShortageStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ShortageAlertResponse {
    private UUID id;
    private UUID bookingId;
    private String bookingReference;
    private UUID ownerBusinessId;
    private UUID equipmentId;
    private String equipmentName;
    private EquipmentCategory requestedCategory;
    private LocalDate requiredDate;
    private Integer requestedQuantity;
    private Integer availableQuantity;
    private ShortageStatus status;
    private String suggestedAlternatives;
    private String suggestedTimeSlots;
    private String notes;
    private Instant createdAt;
    private Instant updatedAt;
}
