package com.agrirent.dto.request.scheduling;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ResolveConflictRequest {

    @NotBlank(message = "Resolution notes are required")
    @Size(max = 500)
    private String resolutionNotes;

    private UUID bookingIdToReschedule;

    private Instant newStartDateTime;

    private Instant newEndDateTime;
}
