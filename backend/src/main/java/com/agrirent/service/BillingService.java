package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.common.util.MoneyUtils;
import com.agrirent.common.util.ReferenceCodeGenerator;
import com.agrirent.dto.request.billing.CreateInvoiceRequest;
import com.agrirent.dto.request.billing.InvoiceItemRequest;
import com.agrirent.dto.request.billing.RecordPaymentRequest;
import com.agrirent.dto.response.billing.CreditRecordResponse;
import com.agrirent.dto.response.billing.InvoiceResponse;
import com.agrirent.dto.response.billing.PaymentResponse;
import com.agrirent.entity.*;
import com.agrirent.mapper.BillingMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Tracking-only billing, invoicing, payment recording, and credit settlement service.
 *
 * <p>Uses {@link BigDecimal} (scale 2, {@code HALF_UP}) exclusively, computes all totals
 * server-side, acquires {@code PESSIMISTIC_WRITE} locks on invoices during payment
 * recording to prevent concurrent overpayments, and makes NO claims about real bank,
 * UPI, or payment-gateway processing.</p>
 */
@Service
@RequiredArgsConstructor
public class BillingService {

    private static final Set<BookingStatus> BILLABLE_BOOKING_STATUSES = EnumSet.of(
            BookingStatus.COMPLETED,
            BookingStatus.VERIFIED,
            BookingStatus.DISPUTED
    );

    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final PaymentRepository paymentRepository;
    private final CreditRecordRepository creditRecordRepository;
    private final BookingRepository bookingRepository;
    private final FarmerProfileRepository farmerProfileRepository;
    private final EquipmentService equipmentService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final BillingMapper billingMapper;

    @Transactional
    public InvoiceResponse createInvoice(UserPrincipal principal, CreateInvoiceRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        Booking booking = bookingRepository.findByIdAndOwnerBusinessId(request.getBookingId(), business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking", request.getBookingId()));

        if (!BILLABLE_BOOKING_STATUSES.contains(booking.getBookingStatus())) {
            throw new InvalidStateTransitionException(
                    "Invoices can only be created for COMPLETED, VERIFIED, or DISPUTED bookings; current status is "
                            + booking.getBookingStatus());
        }
        if (invoiceRepository.findByBookingId(booking.getId()).isPresent()) {
            throw new DuplicateResourceException("An invoice already exists for booking " + booking.getBookingReference());
        }

        LocalDate issueDate = request.getIssueDate() != null ? request.getIssueDate() : LocalDate.now(ZoneOffset.UTC);
        LocalDate dueDate = request.getDueDate() != null ? request.getDueDate() : issueDate.plusDays(15);
        if (dueDate.isBefore(issueDate)) {
            throw new BadRequestException("dueDate cannot be before issueDate");
        }

        // Compute every line item amount and subtotal strictly on the backend.
        BigDecimal subtotal = MoneyUtils.ZERO;
        List<InvoiceItem> computedItems = new ArrayList<>();
        for (InvoiceItemRequest itemReq : request.getLineItems()) {
            BigDecimal qty = itemReq.getQuantity().setScale(MoneyUtils.SCALE, MoneyUtils.ROUNDING_MODE);
            BigDecimal unitPrice = MoneyUtils.normalize(itemReq.getUnitPrice());
            BigDecimal lineAmount = MoneyUtils.multiply(unitPrice, qty);
            subtotal = MoneyUtils.add(subtotal, lineAmount);
            computedItems.add(InvoiceItem.builder()
                    .description(itemReq.getDescription().trim())
                    .quantity(qty)
                    .unit(itemReq.getUnit().trim())
                    .unitPrice(unitPrice)
                    .amount(lineAmount)
                    .build());
        }

        BigDecimal extraCharges = MoneyUtils.normalize(request.getExtraCharges());
        BigDecimal taxAmount = MoneyUtils.normalize(request.getTaxAmount());
        BigDecimal totalAmount = MoneyUtils.add(MoneyUtils.add(subtotal, extraCharges), taxAmount);

        Invoice invoice;
        try {
            invoice = invoiceRepository.saveAndFlush(Invoice.builder()
                    .invoiceNumber(ReferenceCodeGenerator.generate("INV"))
                    .booking(booking)
                    .farmer(booking.getFarmer())
                    .ownerBusiness(business)
                    .issueDate(issueDate)
                    .dueDate(dueDate)
                    .subtotal(subtotal)
                    .extraCharges(extraCharges)
                    .taxAmount(taxAmount)
                    .totalAmount(totalAmount)
                    .paidAmount(MoneyUtils.ZERO)
                    .outstandingBalance(totalAmount)
                    .invoiceStatus(InvoiceStatus.ISSUED)
                    .notes(trimToNull(request.getNotes()))
                    .build());
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateResourceException("An invoice already exists for this booking");
        }

        for (InvoiceItem item : computedItems) {
            item.setInvoice(invoice);
        }
        List<InvoiceItem> savedItems = invoiceItemRepository.saveAll(computedItems);

        booking.setFinalCost(totalAmount);
        bookingRepository.save(booking);

        if (request.isCreateCreditRecord() && MoneyUtils.isPositive(totalAmount)) {
            creditRecordRepository.save(CreditRecord.builder()
                    .invoice(invoice)
                    .farmer(booking.getFarmer())
                    .ownerBusiness(business)
                    .totalAmount(totalAmount)
                    .settledAmount(MoneyUtils.ZERO)
                    .outstandingAmount(totalAmount)
                    .dueDate(dueDate)
                    .creditStatus(CreditStatus.OPEN)
                    .notes("Created with invoice " + invoice.getInvoiceNumber())
                    .build());
        }

        notificationService.publishAfterCommit(
                booking.getFarmer().getUser().getId(),
                UserRole.FARMER,
                NotificationType.INVOICE,
                "Invoice Issued",
                "Invoice " + invoice.getInvoiceNumber() + " issued for booking " + booking.getBookingReference(),
                "/farmer/payments");

        auditLogService.log(business.getOwnerProfile().getUser(), "INVOICE_CREATED", "Invoice",
                invoice.getId().toString(),
                "Issued invoice " + invoice.getInvoiceNumber() + " for booking " + booking.getBookingReference(),
                AuditActionStatus.SUCCESS);

        return billingMapper.toInvoiceResponse(invoice, savedItems);
    }

    @Transactional
    public PaymentResponse recordPayment(UserPrincipal principal, RecordPaymentRequest request) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());

        if (request.getMethod() == PaymentMethod.CREDIT) {
            throw new BadRequestException(
                    "Use createCreditRecord=true during invoice creation for credit terms; "
                            + "/api/payments/record tracks received settlements only.");
        }

        // Row-level PESSIMISTIC_WRITE lock prevents concurrent overpayment races.
        Invoice invoice = invoiceRepository.findByIdAndOwnerBusinessIdForUpdate(
                        request.getInvoiceId(), business.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Invoice", request.getInvoiceId()));

        if (invoice.getInvoiceStatus() == InvoiceStatus.CANCELLED) {
            throw new ConflictException("Cannot record payment against a CANCELLED invoice");
        }
        if (invoice.getInvoiceStatus() == InvoiceStatus.PAID
                || invoice.getOutstandingBalance().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ConflictException("Invoice is already fully paid");
        }

        BigDecimal paymentAmount = MoneyUtils.normalize(request.getAmount());
        if (!MoneyUtils.isPositive(paymentAmount)) {
            throw new BadRequestException("Payment amount must be greater than zero");
        }
        if (paymentAmount.compareTo(invoice.getOutstandingBalance()) > 0) {
            throw new ConflictException("Payment amount (" + paymentAmount
                    + ") exceeds outstanding balance (" + invoice.getOutstandingBalance() + ")");
        }

        String paymentRef = trimToNull(request.getPaymentReference());
        if (paymentRef != null && paymentRepository.existsByPaymentReference(paymentRef)) {
            throw new DuplicateResourceException("A payment with reference " + paymentRef + " already exists");
        }
        if (paymentRef == null) {
            paymentRef = ReferenceCodeGenerator.generate("PAY");
        }

        String externalRef = trimToNull(request.getExternalReference());
        if (externalRef != null
                && paymentRepository.existsByInvoiceIdAndExternalReference(invoice.getId(), externalRef)) {
            throw new DuplicateResourceException(
                    "Duplicate external reference " + externalRef + " for this invoice");
        }

        BigDecimal newPaidAmount = MoneyUtils.add(invoice.getPaidAmount(), paymentAmount);
        BigDecimal newOutstanding = MoneyUtils.subtract(invoice.getTotalAmount(), newPaidAmount);
        boolean fullyPaid = newOutstanding.compareTo(BigDecimal.ZERO) == 0;

        User ownerUser = business.getOwnerProfile().getUser();
        Payment payment;
        try {
            payment = paymentRepository.saveAndFlush(Payment.builder()
                    .paymentReference(paymentRef)
                    .invoice(invoice)
                    .booking(invoice.getBooking())
                    .farmer(invoice.getFarmer())
                    .ownerBusiness(business)
                    .amount(paymentAmount)
                    .paymentMethod(request.getMethod())
                    .paymentStatus(fullyPaid ? PaymentStatus.PAID : PaymentStatus.PARTIALLY_PAID)
                    .externalReference(externalRef)
                    .paidAt(request.getPaidAt() != null ? request.getPaidAt() : Instant.now())
                    .recordedByUser(ownerUser)
                    .notes(trimToNull(request.getNotes()))
                    .build());
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateResourceException("Duplicate payment submission detected");
        }

        invoice.setPaidAmount(newPaidAmount);
        invoice.setOutstandingBalance(newOutstanding);
        invoice.setInvoiceStatus(fullyPaid ? InvoiceStatus.PAID : InvoiceStatus.PARTIALLY_PAID);
        invoiceRepository.save(invoice);

        // Atomically update linked credit record if present.
        creditRecordRepository.findByInvoiceId(invoice.getId()).ifPresent(credit -> {
            credit.setSettledAmount(newPaidAmount);
            credit.setOutstandingAmount(newOutstanding);
            credit.setCreditStatus(fullyPaid ? CreditStatus.SETTLED : CreditStatus.PARTIALLY_SETTLED);
            creditRecordRepository.save(credit);
        });

        notificationService.publishAfterCommit(
                invoice.getFarmer().getUser().getId(),
                UserRole.FARMER,
                NotificationType.PAYMENT,
                fullyPaid ? "Payment Recorded — Invoice Paid" : "Partial Payment Recorded",
                "Recorded payment of " + paymentAmount + " for invoice " + invoice.getInvoiceNumber(),
                "/farmer/payments");

        auditLogService.log(ownerUser, "PAYMENT_RECORDED", "Payment",
                payment.getId().toString(),
                "Recorded " + payment.getPaymentStatus() + " payment on invoice " + invoice.getInvoiceNumber(),
                AuditActionStatus.SUCCESS);

        return billingMapper.toPaymentResponse(payment);
    }

    @Transactional(readOnly = true)
    public List<InvoiceResponse> listOwnerInvoices(UserPrincipal principal) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        return invoiceRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(business.getId())
                .stream()
                .map(inv -> billingMapper.toInvoiceResponse(inv, invoiceItemRepository.findByInvoiceId(inv.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> listOwnerPayments(UserPrincipal principal) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        return paymentRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(business.getId())
                .stream()
                .map(billingMapper::toPaymentResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CreditRecordResponse> listOwnerCreditRecords(UserPrincipal principal) {
        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
        return creditRecordRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(business.getId())
                .stream()
                .map(billingMapper::toCreditResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public InvoiceResponse getInvoiceById(UserPrincipal principal, UUID invoiceId) {
        Invoice invoice;
        if (principal.getRole() == UserRole.OWNER) {
            RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
            invoice = invoiceRepository.findByIdAndOwnerBusinessId(invoiceId, business.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Invoice", invoiceId));
        } else if (principal.getRole() == UserRole.FARMER) {
            FarmerProfile farmer = farmerProfileRepository.findByUserId(principal.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found for current user"));
            invoice = invoiceRepository.findByIdAndFarmerId(invoiceId, farmer.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Invoice", invoiceId));
        } else {
            throw new ForbiddenException("Private financial records are restricted to the owner and farmer");
        }
        return billingMapper.toInvoiceResponse(invoice, invoiceItemRepository.findByInvoiceId(invoice.getId()));
    }

    @Transactional(readOnly = true)
    public PaymentResponse getPaymentById(UserPrincipal principal, UUID paymentId) {
        Payment payment;
        if (principal.getRole() == UserRole.OWNER) {
            RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
            payment = paymentRepository.findByIdAndOwnerBusinessId(paymentId, business.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Payment", paymentId));
        } else if (principal.getRole() == UserRole.FARMER) {
            FarmerProfile farmer = farmerProfileRepository.findByUserId(principal.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found for current user"));
            payment = paymentRepository.findByIdAndFarmerId(paymentId, farmer.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Payment", paymentId));
        } else {
            throw new ForbiddenException("Private financial records are restricted to the owner and farmer");
        }
        return billingMapper.toPaymentResponse(payment);
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
