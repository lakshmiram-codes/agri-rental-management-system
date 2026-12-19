package com.agrirent.dto.response.maintenance;

import com.agrirent.common.enums.BookingStatus;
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
public class AffectedBookingSummary {
    private UUID bookingId;
    private String bookingReference;
    private BookingStatus status;
    private Integer assignedUnitNumber;
    private Instant startDateTime;
    private Instant endDateTime;
    private String farmerName;
}
