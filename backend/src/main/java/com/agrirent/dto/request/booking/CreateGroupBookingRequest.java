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
public class CreateGroupBookingRequest {

    @NotBlank(message = "Group name is required")
    @Size(max = 200, message = "Group name must be at most 200 characters")
    private String groupName;

    @NotNull(message = "Equipment ID is required")
    private UUID equipmentId;

    private UUID leaderFieldId;

    @NotNull(message = "Leader land area is required")
    @DecimalMin(value = "0.01", message = "Land area must be greater than zero")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal leaderLandArea;

    @Size(max = 120)
    private String leaderVillage;

    @Size(max = 120)
    private String leaderDistrict;

    @NotNull(message = "Scheduled start date/time is required")
    private Instant scheduledStartDateTime;

    @NotNull(message = "Scheduled end date/time is required")
    private Instant scheduledEndDateTime;

    @Size(max = 1000)
    private String notes;
}
