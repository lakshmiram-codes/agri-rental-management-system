package com.agrirent.dto.response.admin;

import com.agrirent.common.enums.AccountStatus;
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
public class OwnerApprovalResponse {
    private UUID ownerProfileId;
    private UUID userId;
    private String applicantName;
    private String email;
    private String phone;
    private AccountStatus userStatus;
    private UUID businessId;
    private String businessName;
    private String businessAddress;
    private String serviceArea;
    private String gstOrRegNumber;
    private Boolean businessActive;
    private Integer fleetSizeEstimate;
    private ApprovalStatus status;
    private String reviewNotes;
    private UUID reviewedByUserId;
    private Instant reviewedAt;
    private Instant approvedAt;
    private Instant submittedAt;
}
