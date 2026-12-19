package com.agrirent.dto.request.booking;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateBookingRequest {

    @NotNull(message = "Equipment ID is required")
    private UUID equipmentId;

    private UUID fieldId;

    @Size(max = 500, message = "Field location description must be at most 500 characters")
    private String fieldLocation;

    @NotNull(message = "Start date/time is required")
    private Instant startDateTime;

    @NotNull(message = "End date/time is required")
    private Instant endDateTime;

    @NotNull(message = "Land area is required")
    @DecimalMin(value = "0.01", message = "Land area must be greater than zero")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal landArea;

    @Size(max = 20)
    private String areaUnit;

    @Size(max = 1000)
    private String instructions;
}
