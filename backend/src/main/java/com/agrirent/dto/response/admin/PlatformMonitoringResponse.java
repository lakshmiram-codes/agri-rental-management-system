package com.agrirent.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PlatformMonitoringResponse {
    private long totalUsers;
    private long activeUsers;
    private long inactiveUsers;
    private long pendingOwnerApprovals;
    private long activeBookings;
    private long openBreakdowns;
    private long activeMaintenanceTasks;
    private long unresolvedConflicts;
    private long openShortages;
    private boolean maintenanceModeEnabled;
    private boolean gpsConfigured;
    private boolean financialDataExcluded;
}
