package com.agrirent.dto.request.job;

import com.agrirent.common.enums.BreakdownSeverity;
import jakarta.validation.constraints.NotBlank;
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
public class CreateBreakdownReportRequest {

    @NotNull(message = "Equipment ID is required")
    private UUID equipmentId;

    private UUID relatedJobId;

    private UUID affectedBookingId;

    private LocalDate breakdownDate;

    @NotBlank(message = "Issue title is required")
    @Size(max = 200)
    private String issueTitle;

    @NotBlank(message = "Description is required")
    private String description;

    @NotNull(message = "Severity is required")
    private BreakdownSeverity severity;
}
