package com.agrirent.dto.response.job;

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
public class JobEvidenceResponse {
    private UUID id;
    private String fileName;
    private String referenceUrl;
    private String contentType;
    private String notes;
    private UUID uploadedByUserId;
    private Instant uploadedAt;
}
