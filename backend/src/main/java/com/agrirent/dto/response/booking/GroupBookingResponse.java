package com.agrirent.dto.response.booking;

import com.agrirent.common.enums.GroupBookingStatus;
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
public class GroupBookingResponse {
    private UUID id;
    private String groupReference;
    private String groupName;
    private UUID leaderFarmerId;
    private String leaderFarmerName;
    private UUID equipmentId;
    private String equipmentName;
    private UUID ownerBusinessId;
    private String ownerBusinessName;
    private UUID primaryBookingId;
    private Instant scheduledStartDateTime;
    private Instant scheduledEndDateTime;
    private BigDecimal totalLandArea;
    private BigDecimal estimatedTotalCost;
    private GroupBookingStatus status;
    private String notes;
    private List<GroupBookingMemberResponse> members;
    private Instant createdAt;
    private Instant updatedAt;
}
