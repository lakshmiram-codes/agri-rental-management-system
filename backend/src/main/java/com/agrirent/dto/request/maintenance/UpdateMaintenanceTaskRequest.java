package com.agrirent.dto.request.maintenance;

import com.agrirent.common.enums.MaintenanceCondition;
import com.agrirent.common.enums.MaintenanceTaskStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateMaintenanceTaskRequest {

    private MaintenanceTaskStatus status;

    private UUID assignedOperatorId;

    private LocalDate expectedCompletionDate;

    @DecimalMin(value = "0.00", message = "Cost estimate cannot be negative")
    @Digits(integer = 12, fraction = 2)
    private BigDecimal costEstimate;

    // Optional append-only maintenance_records fields (inserted when repairNotes is non-blank)
    private String repairNotes;

    private String partsReplaced;

    @DecimalMin(value = "0.00", message = "Actual cost cannot be negative")
    @Digits(integer = 12, fraction = 2)
    private BigDecimal actualCost;

    @DecimalMin(value = "0.00", message = "Downtime hours cannot be negative")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal downtimeHours;

    private MaintenanceCondition conditionAfterRepair;
}
