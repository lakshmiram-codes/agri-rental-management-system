package com.agrirent.common.enums;

/**
 * Includes both ASSIGNED (backend workflow) and VERIFIED (frontend verification lifecycle).
 */
public enum BookingStatus {
    PENDING,
    APPROVED,
    REJECTED,
    SCHEDULED,
    ASSIGNED,
    IN_PROGRESS,
    COMPLETED,
    VERIFIED,
    DISPUTED,
    CANCELLED
}
