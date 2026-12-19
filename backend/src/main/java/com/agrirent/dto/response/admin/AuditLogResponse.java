package com.agrirent.dto.response.admin;

import com.agrirent.common.enums.AuditActionStatus;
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
public class AuditLogResponse {
    private UUID id;
    private UUID actorId;
    private String actorName;
    private String actorRole;
    private String action;
    private String targetEntity;
    private String targetId;
    private String details;
    private AuditActionStatus status;
    private Instant createdAt;
}
