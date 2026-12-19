package com.agrirent.dto.response.owner;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OwnerAnalyticsResponse {
    private UUID ownerBusinessId;
    private LocalDate fromDate;
    private LocalDate toDate;
    private long activeEquipmentCount;
    private long totalBookings;
    private Map<String, Long> bookingsByStatus;
    private long invoiceCount;
    private BigDecimal totalInvoicedAmount;
    private long paymentCount;
    private BigDecimal totalPaymentsReceived;
    private BigDecimal totalOutstandingBalance;
    private List<MonthlyMetricPoint> monthlyRevenue;
    private List<MonthlyMetricPoint> monthlyBookings;
    private List<MonthlyMetricPoint> equipmentUsage;
    private boolean gpsConfigured;
    private String note;
}
