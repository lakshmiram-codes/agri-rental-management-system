package com.agrirent.dto.response.billing;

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
public class PaymentResponse {
    private UUID id;
    private String paymentReference;
    private UUID invoiceId;
    private String invoiceNumber;
    private UUID bookingId;
    private UUID farmerId;
    private String farmerName;
    private UUID ownerBusinessId;
    private String ownerBusinessName;
    private BigDecimal amount;
    private PaymentMethod method;
    private PaymentStatus status;
    private String externalReference;
    private Instant paidAt;
    private UUID recordedByUserId;
    private String notes;
    private String trackingMode;
    private Instant createdAt;
}
