package com.agrirent.dto.response.scheduling;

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
public class ConflictAlternativesResponse {
    private UUID conflictId;
    private UUID equipmentId;
    private String equipmentName;
    private List<AlternativeSlotOption> availableTimeSlots;
    private List<AlternativeEquipmentOption> alternativeEquipment;
    private boolean suggestionsOnly;
    private String maintenanceCheckPrecision;
    private String note;

    @Getter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AlternativeSlotOption {
        private Instant startDateTime;
        private Instant endDateTime;
        private int suggestedUnitNumber;
    }

    @Getter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AlternativeEquipmentOption {
        private UUID equipmentId;
        private String equipmentName;
        private int suggestedUnitNumber;
        private String location;
    }
}
