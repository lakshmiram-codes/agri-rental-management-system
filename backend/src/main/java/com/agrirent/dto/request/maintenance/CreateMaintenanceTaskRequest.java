package com.agrirent.dto.request.maintenance;

import jakarta.validation.constraints.*;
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
public class CreateMaintenanceTaskRequest {

    @NotNull(message = "Equipment ID is required")
    private UUID equipmentId;

    private UUID assignedOperatorId;

    private UUID breakdownReportId;

    @NotBlank(message = "Title is required")
    @Size(max = 200)
    private String title;

    @NotBlank(message = "Description is required")
    private String description;

    @NotNull(message = "Scheduled date is required")
    private LocalDate scheduledDate;

    private LocalDate expectedCompletionDate;

    @DecimalMin(value = "0.00", message = "Cost estimate cannot be negative")
    @Digits(integer = 12, fraction = 2)
    private BigDecimal costEstimate;
}
