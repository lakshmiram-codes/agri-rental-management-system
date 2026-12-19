package com.agrirent.dto.response.farmer;

import com.agrirent.common.enums.PaymentMethod;
import com.agrirent.common.enums.PaymentStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FarmerPaymentSummaryResponse {
    private UUID id;
    private String paymentReference;
    private UUID invoiceId;
    private String invoiceNumber;
    private UUID bookingId;
    private UUID ownerBusinessId;
    private String ownerBusinessName;
    private BigDecimal amount;
    private PaymentMethod method;
    private PaymentStatus status;
    private String externalReference;
    private Instant paidAt;
    private Instant createdAt;
}
