package com.agrirent.dto.request.maintenance;

import com.agrirent.common.enums.BreakdownStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReviewBreakdownRequest {

    @NotNull(message = "Target breakdown status is required")
    private BreakdownStatus status;

    private UUID replacementEquipmentId;

    private LocalDate expectedAvailabilityDate;

    @Size(max = 1000)
    private String resolutionNotes;
}
