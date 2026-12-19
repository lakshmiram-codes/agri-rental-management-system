package com.agrirent.dto.response.job;

import com.agrirent.common.enums.DisputeStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WorkDisputeResponse {
    private UUID id;
    private UUID bookingId;
    private UUID jobId;
    private UUID raisedByFarmerId;
    private String reason;
    private DisputeStatus status;
    private String resolutionNotes;
    private UUID resolvedByUserId;
    private Instant createdAt;
    private Instant resolvedAt;
}
