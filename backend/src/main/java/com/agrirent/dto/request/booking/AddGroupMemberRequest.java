package com.agrirent.dto.request.booking;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AddGroupMemberRequest {

    private UUID farmerId;

    private UUID fieldId;

    @NotBlank(message = "Member name is required")
    @Size(max = 150)
    private String memberName;

    @NotBlank(message = "Phone number is required")
    @Size(min = 7, max = 25)
    private String phone;

    @NotBlank(message = "Village is required")
    @Size(max = 120)
    private String village;

    @Size(max = 120)
    private String district;

    @NotNull(message = "Land area is required")
    @DecimalMin(value = "0.01", message = "Land area must be greater than zero")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal landArea;
}
