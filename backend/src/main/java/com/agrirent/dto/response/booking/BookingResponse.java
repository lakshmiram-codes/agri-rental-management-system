package com.agrirent.dto.response.booking;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.common.enums.BookingType;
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
public class BookingResponse {
    private UUID id;
    private String bookingReference;
    private BookingType bookingType;
    private UUID groupBookingId;
    private UUID farmerId;
    private String farmerName;
    private String farmerPhone;
    private UUID ownerBusinessId;
    private String ownerBusinessName;
    private UUID equipmentId;
    private String equipmentName;
    private String equipmentCategory;
    private UUID fieldId;
    private String fieldLocation;
    private Integer assignedUnitNumber;
    private Instant startDateTime;
    private Instant endDateTime;
    private BigDecimal durationHours;
    private BigDecimal landArea;
    private String areaUnit;
    private BigDecimal estimatedCost;
    private BigDecimal finalCost;
    private BookingStatus status;
    private String instructions;
    private String rejectionReason;
    private boolean shortageAlertRecorded;
    private List<BookingStatusHistoryResponse> statusHistory;
    private Instant createdAt;
    private Instant updatedAt;
}
