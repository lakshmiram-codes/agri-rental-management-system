package com.agrirent.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.Map;

/**
 * Operational platform dashboard metrics only.
 * Explicitly excludes private vendor financial records (invoices, payments, credits, revenue).
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminDashboardResponse {
    private long totalUsers;
    private long activeUsers;
    private Map<String, Long> usersByRole;
    private long pendingOwnerApprovals;
    private long activeEquipmentCount;
    private long totalBookings;
    private long activeBookings;
    private long openBreakdowns;
    private long unresolvedConflicts;
    private long openShortages;
    private boolean financialDataExcluded;
}
