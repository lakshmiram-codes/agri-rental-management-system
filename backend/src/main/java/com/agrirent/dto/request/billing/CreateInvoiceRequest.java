package com.agrirent.dto.request.billing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Invoice creation payload.
 * Intentionally excludes derived values (totalAmount, paidAmount, outstandingBalance, farmerId, ownerBusinessId).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateInvoiceRequest {

    @NotNull(message = "Booking ID is required")
    private UUID bookingId;

    private LocalDate issueDate;

    private LocalDate dueDate;

    @NotEmpty(message = "At least one invoice line item is required")
    @Valid
    private List<InvoiceItemRequest> lineItems;

    @DecimalMin(value = "0.00", message = "Extra charges cannot be negative")
    @Digits(integer = 12, fraction = 2)
    private BigDecimal extraCharges;

    @DecimalMin(value = "0.00", message = "Tax amount cannot be negative")
    @Digits(integer = 12, fraction = 2)
    private BigDecimal taxAmount;

    @Size(max = 1000)
    private String notes;

    private boolean createCreditRecord;
}
