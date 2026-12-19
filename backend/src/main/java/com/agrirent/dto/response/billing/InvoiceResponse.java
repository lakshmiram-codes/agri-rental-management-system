package com.agrirent.dto.response.billing;

import com.agrirent.common.enums.InvoiceStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InvoiceResponse {
    private UUID id;
    private String invoiceNumber;
    private UUID bookingId;
    private String bookingReference;
    private UUID farmerId;
    private String farmerName;
    private UUID ownerBusinessId;
    private String ownerBusinessName;
    private LocalDate issueDate;
    private LocalDate dueDate;
    private BigDecimal subtotal;
    private BigDecimal extraCharges;
    private BigDecimal taxAmount;
    private BigDecimal totalAmount;
    private BigDecimal paidAmount;
    private BigDecimal outstandingBalance;
    private InvoiceStatus status;
    private List<InvoiceItemResponse> lineItems;
    private String notes;
    private String paymentMode;
    private Instant createdAt;
    private Instant updatedAt;
}
