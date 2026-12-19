package com.agrirent.dto.response.booking;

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
public class BookingStatusHistoryResponse {
    private BookingStatus status;
    private String note;
    private UUID updatedByUserId;
    private Instant timestamp;
}
