package com.agrirent.mapper;

import com.agrirent.common.util.MoneyUtils;
import com.agrirent.dto.response.farmer.*;
import com.agrirent.entity.*;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@Component
public class FarmerMapper {

    public FarmerFieldResponse toFieldResponse(FarmerField field) {
        return FarmerFieldResponse.builder()
                .id(field.getId())
                .farmerId(field.getFarmer().getId())
                .fieldName(field.getFieldName())
                .village(field.getVillage())
                .district(field.getDistrict())
                .state(field.getState())
                .landArea(field.getLandArea())
                .areaUnit(field.getAreaUnit())
                .soilType(field.getSoilType())
                .cropType(field.getCropType())
                .locationDescription(field.getLocationDescription())
                .landmark(field.getLandmark())
                .notes(field.getNotes())
                .active(field.getActive())
                .createdAt(field.getCreatedAt())
                .updatedAt(field.getUpdatedAt())
                .build();
    }

    public FarmerProfileResponse toProfileResponse(
            FarmerProfile profile,
            List<FarmerField> activeFields,
            BigDecimal pendingCredit) {
        User user = profile.getUser();
        return FarmerProfileResponse.builder()
                .id(profile.getId())
                .userId(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .role(user.getRole())
                .status(user.getAccountStatus())
                .village(user.getVillage())
                .district(user.getDistrict())
                .state(user.getState())
                .avatarUrl(user.getAvatarUrl())
                .creditLimit(MoneyUtils.normalize(profile.getCreditLimit()))
                .pendingCredit(MoneyUtils.normalize(pendingCredit))
                .fields(activeFields.stream().map(this::toFieldResponse).toList())
                .createdAt(user.getCreatedAt())
                .build();
    }

    public FarmerBookingSummaryResponse toBookingSummary(Booking booking) {
        return FarmerBookingSummaryResponse.builder()
                .id(booking.getId())
                .bookingReference(booking.getBookingReference())
                .bookingType(booking.getBookingType())
                .ownerBusinessId(booking.getOwnerBusiness().getId())
                .ownerBusinessName(booking.getOwnerBusiness().getBusinessName())
                .equipmentId(booking.getEquipment().getId())
                .equipmentName(booking.getEquipment().getEquipmentName())
                .fieldId(booking.getField() != null ? booking.getField().getId() : null)
                .fieldLocationSnapshot(booking.getFieldLocationSnapshot())
                .startDateTime(booking.getStartDateTime())
                .endDateTime(booking.getEndDateTime())
                .durationHours(booking.getDurationHours())
                .landArea(booking.getLandArea())
                .areaUnit(booking.getAreaUnit())
                .estimatedCost(MoneyUtils.normalize(booking.getEstimatedCost()))
                .finalCost(booking.getFinalCost() != null ? MoneyUtils.normalize(booking.getFinalCost()) : null)
                .status(booking.getBookingStatus())
                .createdAt(booking.getCreatedAt())
                .build();
    }

    public FarmerInvoiceSummaryResponse toInvoiceSummary(Invoice invoice) {
        return FarmerInvoiceSummaryResponse.builder()
                .id(invoice.getId())
                .invoiceNumber(invoice.getInvoiceNumber())
                .bookingId(invoice.getBooking().getId())
                .bookingReference(invoice.getBooking().getBookingReference())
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
                .createdAt(invoice.getCreatedAt())
                .build();
    }

    public FarmerPaymentSummaryResponse toPaymentSummary(Payment payment) {
        return FarmerPaymentSummaryResponse.builder()
                .id(payment.getId())
                .paymentReference(payment.getPaymentReference())
                .invoiceId(payment.getInvoice().getId())
                .invoiceNumber(payment.getInvoice().getInvoiceNumber())
                .bookingId(payment.getBooking().getId())
                .ownerBusinessId(payment.getOwnerBusiness().getId())
                .ownerBusinessName(payment.getOwnerBusiness().getBusinessName())
                .amount(MoneyUtils.normalize(payment.getAmount()))
                .method(payment.getPaymentMethod())
                .status(payment.getPaymentStatus())
                .externalReference(payment.getExternalReference())
                .paidAt(payment.getPaidAt())
                .createdAt(payment.getCreatedAt())
                .build();
    }
}
