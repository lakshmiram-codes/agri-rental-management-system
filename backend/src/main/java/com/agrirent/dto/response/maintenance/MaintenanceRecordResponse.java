package com.agrirent.dto.response.maintenance;

import com.agrirent.common.enums.MaintenanceCondition;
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
public class MaintenanceRecordResponse {
    private UUID id;
    private UUID maintenanceTaskId;
    private UUID equipmentId;
    private UUID performedByUserId;
    private String performedByName;
    private String repairNotes;
    private String partsReplaced;
    private BigDecimal actualCost;
    private BigDecimal downtimeHours;
    private MaintenanceCondition conditionAfterRepair;
    private Instant recordedAt;
}
