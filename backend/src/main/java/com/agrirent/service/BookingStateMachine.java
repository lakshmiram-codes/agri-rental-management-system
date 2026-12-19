package com.agrirent.service;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.common.exception.InvalidStateTransitionException;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/**
 * Validated booking lifecycle state machine aligned verbatim with {@link BookingStatus}
 * and Flyway V1/V2 {@code chk_bookings_status} / {@code excl_bookings_no_overlap}.
 *
 * <p>Note: {@code CONFIRMED} belongs solely to {@code GroupBookingStatus}, not {@code BookingStatus}.
 * Equipment-reserving statuses protected by {@code excl_bookings_no_overlap} are:
 * {@code APPROVED}, {@code SCHEDULED}, {@code ASSIGNED}, and {@code IN_PROGRESS}.</p>
 */
public final class BookingStateMachine {

    public static final Set<BookingStatus> RESERVING_STATUSES = EnumSet.of(
            BookingStatus.APPROVED,
            BookingStatus.SCHEDULED,
            BookingStatus.ASSIGNED,
            BookingStatus.IN_PROGRESS
    );

    private static final Map<BookingStatus, Set<BookingStatus>> ALLOWED_TRANSITIONS = new EnumMap<>(BookingStatus.class);

    static {
        ALLOWED_TRANSITIONS.put(BookingStatus.PENDING, EnumSet.of(
                BookingStatus.APPROVED,
                BookingStatus.REJECTED,
                BookingStatus.CANCELLED));
        ALLOWED_TRANSITIONS.put(BookingStatus.APPROVED, EnumSet.of(
                BookingStatus.SCHEDULED,
                BookingStatus.ASSIGNED,
                BookingStatus.CANCELLED));
        ALLOWED_TRANSITIONS.put(BookingStatus.SCHEDULED, EnumSet.of(
                BookingStatus.ASSIGNED,
                BookingStatus.IN_PROGRESS,
                BookingStatus.CANCELLED));
        ALLOWED_TRANSITIONS.put(BookingStatus.ASSIGNED, EnumSet.of(
                BookingStatus.IN_PROGRESS,
                BookingStatus.CANCELLED));
        ALLOWED_TRANSITIONS.put(BookingStatus.IN_PROGRESS, EnumSet.of(
                BookingStatus.COMPLETED,
                BookingStatus.DISPUTED));
        ALLOWED_TRANSITIONS.put(BookingStatus.COMPLETED, EnumSet.of(
                BookingStatus.VERIFIED,
                BookingStatus.DISPUTED));
        ALLOWED_TRANSITIONS.put(BookingStatus.DISPUTED, EnumSet.of(
                BookingStatus.VERIFIED,
                BookingStatus.COMPLETED,
                BookingStatus.CANCELLED));
        ALLOWED_TRANSITIONS.put(BookingStatus.REJECTED, EnumSet.noneOf(BookingStatus.class));
        ALLOWED_TRANSITIONS.put(BookingStatus.VERIFIED, EnumSet.noneOf(BookingStatus.class));
        ALLOWED_TRANSITIONS.put(BookingStatus.CANCELLED, EnumSet.noneOf(BookingStatus.class));
    }

    private BookingStateMachine() {
    }

    public static boolean canTransition(BookingStatus from, BookingStatus to) {
        return from != null && to != null
                && ALLOWED_TRANSITIONS.getOrDefault(from, Set.of()).contains(to);
    }

    public static void assertTransition(BookingStatus from, BookingStatus to) {
        if (!canTransition(from, to)) {
            throw new InvalidStateTransitionException(
                    "Invalid booking status transition from " + from + " to " + to);
        }
    }
}
