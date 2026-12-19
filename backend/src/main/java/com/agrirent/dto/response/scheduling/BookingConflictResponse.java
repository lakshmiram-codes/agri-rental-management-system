package com.agrirent.dto.response.scheduling;

import com.agrirent.common.enums.ConflictStatus;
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
public class BookingConflictResponse {
    private UUID id;
    private UUID ownerBusinessId;
    private UUID equipmentId;
    private String equipmentName;
    private UUID bookingAId;
    private String bookingAReference;
    private UUID bookingBId;
    private String bookingBReference;
    private LocalDate conflictDate;
    private ConflictStatus status;
    private String alternativeSlots;
    private String resolutionNotes;
    private UUID resolvedByUserId;
    private Instant detectedAt;
    private Instant resolvedAt;
}
