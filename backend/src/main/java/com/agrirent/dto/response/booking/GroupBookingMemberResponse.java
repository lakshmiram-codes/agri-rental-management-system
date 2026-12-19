package com.agrirent.dto.response.booking;

import com.agrirent.common.enums.GroupMemberStatus;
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
public class GroupBookingMemberResponse {
    private UUID id;
    private UUID farmerId;
    private UUID fieldId;
    private String memberName;
    private String phone;
    private String village;
    private String district;
    private BigDecimal landArea;
    private BigDecimal allocatedCostShare;
    private GroupMemberStatus participationStatus;
    private Instant confirmedAt;
    private Instant createdAt;
}
