package com.agrirent.dto.request.billing;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/**
 * Line item input; backend computes {@code amount = quantity * unitPrice} (never trusted from client).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InvoiceItemRequest {

    @NotBlank(message = "Line item description is required")
    @Size(max = 255)
    private String description;

    @NotNull(message = "Quantity is required")
    @DecimalMin(value = "0.01", message = "Quantity must be greater than zero")
    @Digits(integer = 10, fraction = 2)
    private BigDecimal quantity;

    @NotBlank(message = "Unit is required")
    @Size(max = 40)
    private String unit;

    @NotNull(message = "Unit price is required")
    @DecimalMin(value = "0.00", message = "Unit price cannot be negative")
    @Digits(integer = 12, fraction = 2)
    private BigDecimal unitPrice;
}
