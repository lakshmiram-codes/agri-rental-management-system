package com.agrirent.dto.request.scheduling;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ResolveWaitlistRequest {

    public enum WaitlistResolutionAction {
        NOTIFY,
        CONVERT_TO_PENDING,
        CANCEL
    }

    @NotNull(message = "Resolution action is required")
    private WaitlistResolutionAction action;

    @Size(max = 500)
    private String notes;
}
