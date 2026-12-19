package com.agrirent.dto.response.billing;

import com.agrirent.common.enums.CreditStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreditRecordResponse {
    private UUID id;
    private UUID invoiceId;
    private String invoiceNumber;
    private UUID farmerId;
    private String farmerName;
    private UUID ownerBusinessId;
    private BigDecimal totalAmount;
    private BigDecimal settledAmount;
    private BigDecimal outstandingAmount;
    private LocalDate dueDate;
    private CreditStatus status;
    private String notes;
    private Instant createdAt;
    private Instant updatedAt;
}
