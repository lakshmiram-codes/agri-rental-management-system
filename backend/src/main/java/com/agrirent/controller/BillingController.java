package com.agrirent.controller;

import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.billing.CreateInvoiceRequest;
import com.agrirent.dto.request.billing.RecordPaymentRequest;
import com.agrirent.dto.response.billing.CreditRecordResponse;
import com.agrirent.dto.response.billing.InvoiceResponse;
import com.agrirent.dto.response.billing.PaymentResponse;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.BillingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(name = "Billing, Invoices & Payments", description = "Tracking-only invoicing, payment recording, and credit settlement (no external payment gateway)")
public class BillingController {

    private final BillingService billingService;

    @GetMapping("/owner/invoices")
    @PreAuthorize("hasRole('OWNER')")
    @Operation(summary = "List invoices for the authenticated approved owner's business")
    public ResponseEntity<ApiResponse<List<InvoiceResponse>>> listOwnerInvoices(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Invoices loaded", billingService.listOwnerInvoices(principal)));
    }

    @GetMapping("/owner/payments")
    @PreAuthorize("hasRole('OWNER')")
    @Operation(summary = "List recorded payments for the authenticated approved owner's business")
    public ResponseEntity<ApiResponse<List<PaymentResponse>>> listOwnerPayments(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Payments loaded", billingService.listOwnerPayments(principal)));
    }

    @GetMapping("/owner/credit-records")
    @PreAuthorize("hasRole('OWNER')")
    @Operation(summary = "List credit records for the authenticated approved owner's business")
    public ResponseEntity<ApiResponse<List<CreditRecordResponse>>> listOwnerCreditRecords(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Credit records loaded", billingService.listOwnerCreditRecords(principal)));
    }

    @PostMapping("/invoices")
    @PreAuthorize("hasRole('OWNER')")
    @Operation(summary = "Create an invoice for a COMPLETED/VERIFIED/DISPUTED booking (totals computed server-side)")
    public ResponseEntity<ApiResponse<InvoiceResponse>> createInvoice(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateInvoiceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                "Invoice created", billingService.createInvoice(principal, request)));
    }

    @GetMapping("/invoices/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'FARMER')")
    @Operation(summary = "Get invoice details (strictly isolated to owner or farmer; ADMIN/OPERATOR denied)")
    public ResponseEntity<ApiResponse<InvoiceResponse>> getInvoice(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("Invoice loaded", billingService.getInvoiceById(principal, id)));
    }

    @PostMapping("/payments/record")
    @PreAuthorize("hasRole('OWNER')")
    @Operation(summary = "Record an actually received/verified payment (tracking only; locks invoice to prevent overpayment)")
    public ResponseEntity<ApiResponse<PaymentResponse>> recordPayment(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody RecordPaymentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                "Payment recorded (tracking only)", billingService.recordPayment(principal, request)));
    }

    @GetMapping("/payments/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'FARMER')")
    @Operation(summary = "Get payment record details (strictly isolated to owner or farmer; ADMIN/OPERATOR denied)")
    public ResponseEntity<ApiResponse<PaymentResponse>> getPayment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok("Payment loaded", billingService.getPaymentById(principal, id)));
    }
}
