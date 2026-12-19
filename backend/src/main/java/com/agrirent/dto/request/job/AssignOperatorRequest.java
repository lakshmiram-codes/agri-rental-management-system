package com.agrirent.dto.request.job;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AssignOperatorRequest {

    @NotNull(message = "Operator ID is required")
    private UUID operatorId;
}
