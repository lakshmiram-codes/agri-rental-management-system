package com.agrirent.dto.request.equipment;

import com.agrirent.common.enums.EquipmentAvailability;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpdateEquipmentAvailabilityRequest {

    @NotNull(message = "Availability status is required")
    private EquipmentAvailability availability;

    @Min(value = 0, message = "Available quantity cannot be negative")
    private Integer quantityAvailable;
}
