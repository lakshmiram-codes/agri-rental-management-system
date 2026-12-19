package com.agrirent.dto.response.farmer;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.common.enums.BookingType;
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
public class FarmerBookingSummaryResponse {
    private UUID id;
    private String bookingReference;
    private BookingType bookingType;
    private UUID ownerBusinessId;
    private String ownerBusinessName;
    private UUID equipmentId;
    private String equipmentName;
    private UUID fieldId;
    private String fieldLocationSnapshot;
    private Instant startDateTime;
    private Instant endDateTime;
    private BigDecimal durationHours;
    private BigDecimal landArea;
    private String areaUnit;
    private BigDecimal estimatedCost;
    private BigDecimal finalCost;
    private BookingStatus status;
    private Instant createdAt;
}
