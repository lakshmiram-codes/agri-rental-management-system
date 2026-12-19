package com.agrirent.dto.response.job;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.common.enums.JobStatus;
import com.agrirent.common.enums.WorkVerificationStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WorkVerificationResponse {
    private UUID bookingId;
    private String bookingReference;
    private BookingStatus bookingStatus;
    private UUID jobId;
    private JobStatus jobStatus;
    private WorkVerificationStatus verificationStatus;
    private String verificationNotes;
    private String disputeReason;
    private UUID verifiedByUserId;
    private Instant verifiedAt;
    private JobExecutionRecordResponse executionRecord;
    private List<WorkDisputeResponse> disputes;
}
