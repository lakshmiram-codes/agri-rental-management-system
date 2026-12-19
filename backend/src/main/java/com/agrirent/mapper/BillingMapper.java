package com.agrirent.mapper;

import com.agrirent.common.util.MoneyUtils;
import com.agrirent.dto.response.billing.*;
import com.agrirent.entity.*;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class BillingMapper {

    public InvoiceItemResponse toItemResponse(InvoiceItem item) {
        return InvoiceItemResponse.builder()
                .id(item.getId())
                .description(item.getDescription())
                .quantity(item.getQuantity())
                .unit(item.getUnit())
                .unitPrice(MoneyUtils.normalize(item.getUnitPrice()))
                .amount(MoneyUtils.normalize(item.getAmount()))
                .build();
    }

    public InvoiceResponse toInvoiceResponse(Invoice invoice, List<InvoiceItem> items) {
        return InvoiceResponse.builder()
                .id(invoice.getId())
                .invoiceNumber(invoice.getInvoiceNumber())
                .bookingId(invoice.getBooking().getId())
                .bookingReference(invoice.getBooking().getBookingReference())
                .farmerId(invoice.getFarmer().getId())
                .farmerName(invoice.getFarmer().getUser().getFullName())
                .ownerBusinessId(invoice.getOwnerBusiness().getId())
                .ownerBusinessName(invoice.getOwnerBusiness().getBusinessName())
                .issueDate(invoice.getIssueDate())
                .dueDate(invoice.getDueDate())
                .subtotal(MoneyUtils.normalize(invoice.getSubtotal()))
                .extraCharges(MoneyUtils.normalize(invoice.getExtraCharges()))
                .taxAmount(MoneyUtils.normalize(invoice.getTaxAmount()))
                .totalAmount(MoneyUtils.normalize(invoice.getTotalAmount()))
                .paidAmount(MoneyUtils.normalize(invoice.getPaidAmount()))
                .outstandingBalance(MoneyUtils.normalize(invoice.getOutstandingBalance()))
                .status(invoice.getInvoiceStatus())
                .lineItems(items == null ? List.of() : items.stream().map(this::toItemResponse).toList())
                .notes(invoice.getNotes())
                .paymentMode("TRACKING_ONLY_NO_GATEWAY")
                .createdAt(invoice.getCreatedAt())
                .updatedAt(invoice.getUpdatedAt())
                .build();
    }

    public PaymentResponse toPaymentResponse(Payment payment) {
        return PaymentResponse.builder()
                .id(payment.getId())
                .paymentReference(payment.getPaymentReference())
                .invoiceId(payment.getInvoice().getId())
                .invoiceNumber(payment.getInvoice().getInvoiceNumber())
                .bookingId(payment.getBooking().getId())
                .farmerId(payment.getFarmer().getId())
                .farmerName(payment.getFarmer().getUser().getFullName())
                .ownerBusinessId(payment.getOwnerBusiness().getId())
                .ownerBusinessName(payment.getOwnerBusiness().getBusinessName())
                .amount(MoneyUtils.normalize(payment.getAmount()))
                .method(payment.getPaymentMethod())
                .status(payment.getPaymentStatus())
                .externalReference(payment.getExternalReference())
                .paidAt(payment.getPaidAt())
                .recordedByUserId(payment.getRecordedByUser().getId())
                .notes(payment.getNotes())
                .trackingMode("MANUAL_TRACKING_ONLY_NO_GATEWAY")
                .createdAt(payment.getCreatedAt())
                .build();
    }

    public CreditRecordResponse toCreditResponse(CreditRecord record) {
        return CreditRecordResponse.builder()
                .id(record.getId())
                .invoiceId(record.getInvoice().getId())
                .invoiceNumber(record.getInvoice().getInvoiceNumber())
                .farmerId(record.getFarmer().getId())
                .farmerName(record.getFarmer().getUser().getFullName())
                .ownerBusinessId(record.getOwnerBusiness().getId())
                .totalAmount(MoneyUtils.normalize(record.getTotalAmount()))
                .settledAmount(MoneyUtils.normalize(record.getSettledAmount()))
                .outstandingAmount(MoneyUtils.normalize(record.getOutstandingAmount()))
                .dueDate(record.getDueDate())
                .status(record.getCreditStatus())
                .notes(record.getNotes())
                .createdAt(record.getCreatedAt())
                .updatedAt(record.getUpdatedAt())
                .build();
    }
}
