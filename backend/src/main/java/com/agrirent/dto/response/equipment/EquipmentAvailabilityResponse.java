package com.agrirent.dto.response.equipment;

import com.agrirent.common.enums.EquipmentAvailability;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EquipmentAvailabilityResponse {
    private UUID equipmentId;
    private EquipmentAvailability equipmentStatus;
    private Instant windowStart;
    private Instant windowEnd;
    private int totalUnits;
    private int occupiedUnits;
    private int availableUnits;
    private List<Integer> occupiedUnitNumbers;
    private List<Integer> availableUnitNumbers;
    private boolean bookable;
    private boolean reservationGuarantee;
    private boolean gpsConfigured;
    private String distanceStatus;
    private String note;
}
