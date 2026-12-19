package com.agrirent.dto.request.job;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CompleteJobRequest {

    @NotNull(message = "Working hours are required")
    @DecimalMin(value = "0.01", message = "Working hours must be greater than zero")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal workingHours;

    @NotNull(message = "Start meter reading is required")
    @DecimalMin(value = "0.00", message = "Start meter reading cannot be negative")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal startMeterReading;

    @NotNull(message = "End meter reading is required")
    @DecimalMin(value = "0.00", message = "End meter reading cannot be negative")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal endMeterReading;

    @NotNull(message = "Area covered is required")
    @DecimalMin(value = "0.01", message = "Area covered must be greater than zero")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal areaCovered;

    @NotNull(message = "Diesel consumption is required")
    @DecimalMin(value = "0.00", message = "Diesel consumption cannot be negative")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal dieselConsumptionLiters;

    private String workNotes;

    @Valid
    private List<EvidenceReferenceRequest> evidenceReferences;
}
