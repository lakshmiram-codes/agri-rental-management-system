package com.agrirent.dto.request.job;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class VerifyWorkRequest {

    @Size(max = 1000)
    private String notes;
}
