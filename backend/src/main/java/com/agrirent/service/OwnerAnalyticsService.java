package com.agrirent.service;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.common.enums.InvoiceStatus;
import com.agrirent.common.enums.PaymentStatus;
import com.agrirent.common.exception.BadRequestException;
import com.agrirent.common.util.MoneyUtils;
import com.agrirent.dto.response.owner.MonthlyMetricPoint;
import com.agrirent.dto.response.owner.OwnerAnalyticsResponse;
import com.agrirent.entity.Booking;
import com.agrirent.entity.Invoice;
import com.agrirent.entity.Payment;
import com.agrirent.entity.RentalBusiness;
import com.agrirent.repository.BookingRepository;
import com.agrirent.repository.EquipmentRepository;
import com.agrirent.repository.InvoiceRepository;
import com.agrirent.repository.PaymentRepository;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.*;

/**
 * Computes real owner business analytics exclusively from single-table queries scoped
 * to {@code ownerBusinessId} — eliminating multi-table join double counting.
 * Clearly distinguishes invoiced totals, payments received, and outstanding balances.
 */
@Service
@RequiredArgsConstructor
public class OwnerAnalyticsService {

    private static final Set<PaymentStatus> RECEIVED_PAYMENT_STATUSES = EnumSet.of(
            PaymentStatus.PAID,
            PaymentStatus.PARTIALLY_PAID
    );

    private final EquipmentService equipmentService;
    private final EquipmentRepository equipmentRepository;
    private final BookingRepository bookingRepository;
    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;

    @Transactional(readOnly = true)
    public OwnerAnalyticsResponse getAnalytics(
            UserPrincipal principal, LocalDate fromDate, LocalDate toDate) {

        RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());

        LocalDate effectiveTo = toDate != null ? toDate : LocalDate.now(ZoneOffset.UTC);
        LocalDate effectiveFrom = fromDate != null ? fromDate : effectiveTo.minusMonths(5).withDayOfMonth(1);
        if (effectiveTo.isBefore(effectiveFrom)) {
            throw new BadRequestException("toDate cannot be before fromDate");
        }

        Instant fromInstant = effectiveFrom.atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant toInstant = effectiveTo.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant().minusNanos(1);

        // 1. Separate single-table queries (zero cross-table join multiplication)
        long activeEquipmentCount = equipmentRepository.countByOwnerBusinessIdAndActiveTrue(business.getId());
        List<Booking> bookings = bookingRepository.findForOwnerAnalytics(business.getId(), fromInstant, toInstant);
        List<Invoice> invoices = invoiceRepository.findByOwnerBusinessIdAndIssueDateBetweenOrderByIssueDateAsc(
                        business.getId(), effectiveFrom, effectiveTo)
                .stream()
                .filter(inv -> inv.getInvoiceStatus() != InvoiceStatus.CANCELLED)
                .toList();
        List<Payment> receivedPayments = paymentRepository
                .findByOwnerBusinessIdAndCreatedAtBetweenOrderByCreatedAtAsc(business.getId(), fromInstant, toInstant)
                .stream()
                .filter(p -> RECEIVED_PAYMENT_STATUSES.contains(p.getPaymentStatus()))
                .toList();

        // 2. Booking status breakdown
        Map<String, Long> bookingsByStatus = new LinkedHashMap<>();
        for (BookingStatus status : BookingStatus.values()) {
            bookingsByStatus.put(status.name(), 0L);
        }
        Map<YearMonth, BigDecimal> bookingsByMonth = new TreeMap<>();
        Map<String, BigDecimal> usageByEquipment = new LinkedHashMap<>();
        for (Booking b : bookings) {
            bookingsByStatus.computeIfPresent(b.getBookingStatus().name(), (k, v) -> v + 1);
            YearMonth ym = YearMonth.from(b.getCreatedAt().atZone(ZoneOffset.UTC));
            bookingsByMonth.merge(ym, BigDecimal.ONE, BigDecimal::add);
            String eqName = b.getEquipment().getEquipmentName();
            usageByEquipment.merge(eqName, BigDecimal.ONE, BigDecimal::add);
        }

        // 3. Separate financial totals (BigDecimal only)
        BigDecimal totalInvoiced = MoneyUtils.ZERO;
        BigDecimal totalOutstanding = MoneyUtils.ZERO;
        for (Invoice inv : invoices) {
            totalInvoiced = MoneyUtils.add(totalInvoiced, inv.getTotalAmount());
            totalOutstanding = MoneyUtils.add(totalOutstanding, inv.getOutstandingBalance());
        }

        BigDecimal totalPaymentsReceived = MoneyUtils.ZERO;
        Map<YearMonth, BigDecimal> revenueByMonth = new TreeMap<>();
        for (Payment p : receivedPayments) {
            BigDecimal amount = MoneyUtils.normalize(p.getAmount());
            totalPaymentsReceived = MoneyUtils.add(totalPaymentsReceived, amount);
            YearMonth ym = YearMonth.from(p.getCreatedAt().atZone(ZoneOffset.UTC));
            revenueByMonth.merge(ym, amount, MoneyUtils::add);
        }

        List<MonthlyMetricPoint> monthlyRevenue = revenueByMonth.entrySet().stream()
                .map(e -> MonthlyMetricPoint.builder()
                        .label(e.getKey().toString())
                        .value(MoneyUtils.normalize(e.getValue()))
                        .build())
                .toList();

        List<MonthlyMetricPoint> monthlyBookings = bookingsByMonth.entrySet().stream()
                .map(e -> MonthlyMetricPoint.builder()
                        .label(e.getKey().toString())
                        .value(e.getValue())
                        .build())
                .toList();

        List<MonthlyMetricPoint> equipmentUsage = usageByEquipment.entrySet().stream()
                .map(e -> MonthlyMetricPoint.builder()
                        .label(e.getKey())
                        .value(e.getValue())
                        .build())
                .toList();

        return OwnerAnalyticsResponse.builder()
                .ownerBusinessId(business.getId())
                .fromDate(effectiveFrom)
                .toDate(effectiveTo)
                .activeEquipmentCount(activeEquipmentCount)
                .totalBookings(bookings.size())
                .bookingsByStatus(bookingsByStatus)
                .invoiceCount(invoices.size())
                .totalInvoicedAmount(totalInvoiced)
                .paymentCount(receivedPayments.size())
                .totalPaymentsReceived(totalPaymentsReceived)
                .totalOutstandingBalance(totalOutstanding)
                .monthlyRevenue(monthlyRevenue)
                .monthlyBookings(monthlyBookings)
                .equipmentUsage(equipmentUsage)
                .gpsConfigured(false)
                .note("Financial totals reflect real database records: invoiced amounts exclude CANCELLED invoices, "
                        + "and payments received include only PAID and PARTIALLY_PAID entries.")
                .build();
    }
}
