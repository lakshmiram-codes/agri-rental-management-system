package com.agrirent.dto.request.booking;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ScheduleBookingRequest {
    private Instant startDateTime;
    private Instant endDateTime;
    @Size(max = 500)
    private String note;
}
