package com.agrirent.dto.request.job;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class RaiseDisputeRequest {

    @NotBlank(message = "Dispute reason is required")
    @Size(max = 1000)
    private String reason;
}
