package com.agrirent.dto.response.owner;

import com.agrirent.common.enums.ApprovalStatus;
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
public class OwnerBusinessResponse {
    private UUID id;
    private UUID ownerProfileId;
    private UUID ownerUserId;
    private String ownerName;
    private String businessName;
    private String businessAddress;
    private String gstOrRegNumber;
    private String serviceArea;
    private ApprovalStatus approvalStatus;
    private Instant approvedAt;
    private Boolean active;
    private boolean gpsConfigured;
    private String locationMode;
    private Instant createdAt;
    private Instant updatedAt;
}
