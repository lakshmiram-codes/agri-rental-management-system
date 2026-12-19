package com.agrirent.dto.response.maintenance;

import com.agrirent.common.enums.BreakdownSeverity;
import com.agrirent.common.enums.BreakdownStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BreakdownDetailResponse {
    private UUID id;
    private UUID equipmentId;
    private String equipmentName;
    private UUID ownerBusinessId;
    private UUID reportedByOperatorId;
    private String reportedByOperatorName;
    private UUID relatedJobId;
    private UUID affectedBookingId;
    private LocalDate breakdownDate;
    private String issueTitle;
    private String description;
    private BreakdownSeverity severity;
    private BreakdownStatus status;
    private UUID replacementEquipmentId;
    private String replacementEquipmentName;
    private LocalDate expectedAvailabilityDate;
    private String resolutionNotes;
    private UUID reviewedByUserId;
    private Instant reviewedAt;
    private List<AffectedBookingSummary> affectedBookings;
    private String maintenanceCheckPrecision;
    private Instant createdAt;
    private Instant updatedAt;
}
