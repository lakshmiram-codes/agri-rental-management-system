package com.agrirent.dto.response.job;

import com.agrirent.common.enums.JobStatus;
import com.agrirent.common.enums.WorkVerificationStatus;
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
public class JobResponse {
    private UUID id;
    private UUID bookingId;
    private String bookingReference;
    private UUID ownerBusinessId;
    private UUID operatorId;
    private String operatorName;
    private UUID farmerId;
    private String farmerName;
    private String farmerPhone;
    private UUID equipmentId;
    private String equipmentName;
    private String fieldLocation;
    private BigDecimal targetArea;
    private String areaUnit;
    private Instant scheduledStartDateTime;
    private Instant scheduledEndDateTime;
    private Integer progressPercent;
    private JobStatus status;
    private WorkVerificationStatus verificationStatus;
    private String verificationNotes;
    private String disputeReason;
    private Instant assignedAt;
    private Instant startedAt;
    private Instant completedAt;
    private Instant verifiedAt;
    private JobExecutionRecordResponse executionRecord;
    private Instant createdAt;
    private Instant updatedAt;
}
