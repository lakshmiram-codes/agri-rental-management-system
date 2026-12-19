package com.agrirent.dto.response.job;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobExecutionRecordResponse {
    private UUID id;
    private Instant startTime;
    private Instant completionTime;
    private BigDecimal workingHours;
    private BigDecimal startMeterReading;
    private BigDecimal endMeterReading;
    private BigDecimal areaCovered;
    private BigDecimal dieselConsumptionLiters;
    private String workNotes;
    private List<JobEvidenceResponse> evidence;
    private Instant submittedAt;
}
