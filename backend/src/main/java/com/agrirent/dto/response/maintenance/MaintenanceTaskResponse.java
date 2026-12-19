package com.agrirent.dto.response.maintenance;

import com.agrirent.common.enums.MaintenanceTaskStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MaintenanceTaskResponse {
    private UUID id;
    private UUID equipmentId;
    private String equipmentName;
    private UUID ownerBusinessId;
    private UUID assignedOperatorId;
    private String assignedOperatorName;
    private UUID breakdownReportId;
    private String title;
    private String description;
    private LocalDate scheduledDate;
    private LocalDate expectedCompletionDate;
    private MaintenanceTaskStatus status;
    private BigDecimal costEstimate;
    private Instant completedAt;
    private List<MaintenanceRecordResponse> records;
    private String maintenanceCheckPrecision;
    private Instant createdAt;
    private Instant updatedAt;
}
