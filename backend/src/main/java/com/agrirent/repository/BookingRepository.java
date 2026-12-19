package com.agrirent.repository;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.entity.Booking;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    Optional<Booking> findByBookingReference(String bookingReference);

    Page<Booking> findByFarmerIdOrderByCreatedAtDesc(UUID farmerId, Pageable pageable);

    Page<Booking> findByOwnerBusinessIdOrderByCreatedAtDesc(UUID ownerBusinessId, Pageable pageable);

    Page<Booking> findByOwnerBusinessIdAndBookingStatusOrderByCreatedAtDesc(
            UUID ownerBusinessId, BookingStatus status, Pageable pageable);

    Optional<Booking> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);

    Optional<Booking> findByIdAndFarmerId(UUID id, UUID farmerId);

    /**
     * Finds active bookings on the given equipment whose half-open window [start, end)
     * overlaps [requestedStart, requestedEnd).
     */
    @Query("""
            SELECT b FROM Booking b
            WHERE b.equipment.id = :equipmentId
              AND b.bookingStatus IN :activeStatuses
              AND b.startDateTime < :requestedEnd
              AND b.endDateTime > :requestedStart
              AND (:excludeBookingId IS NULL OR b.id <> :excludeBookingId)
            ORDER BY b.assignedUnitNumber ASC, b.startDateTime ASC
            """)
    List<Booking> findOverlappingBookings(
            @Param("equipmentId") UUID equipmentId,
            @Param("activeStatuses") Collection<BookingStatus> activeStatuses,
            @Param("requestedStart") Instant requestedStart,
            @Param("requestedEnd") Instant requestedEnd,
            @Param("excludeBookingId") UUID excludeBookingId
    );

    @Query("""
            SELECT COALESCE(MAX(b.assignedUnitNumber), 0)
            FROM Booking b
            WHERE b.equipment.id = :equipmentId
              AND b.bookingStatus IN :activeStatuses
            """)
    int findMaxAssignedUnitByEquipmentIdAndStatuses(
            @Param("equipmentId") UUID equipmentId,
            @Param("activeStatuses") Collection<BookingStatus> activeStatuses
    );

    @Query("""
            SELECT b FROM Booking b
            WHERE b.equipment.id = :equipmentId
              AND b.bookingStatus IN :activeStatuses
              AND b.endDateTime > :fromInstant
            ORDER BY b.startDateTime ASC
            """)
    List<Booking> findActiveUpcomingBookings(
            @Param("equipmentId") UUID equipmentId,
            @Param("activeStatuses") Collection<BookingStatus> activeStatuses,
            @Param("fromInstant") Instant fromInstant
    );

    @Query("""
            SELECT b FROM Booking b
            WHERE b.ownerBusiness.id = :ownerBusinessId
              AND b.createdAt >= :fromInstant
              AND b.createdAt <= :toInstant
            ORDER BY b.createdAt ASC
            """)
    List<Booking> findForOwnerAnalytics(
            @Param("ownerBusinessId") UUID ownerBusinessId,
            @Param("fromInstant") Instant fromInstant,
            @Param("toInstant") Instant toInstant
    );

    long countByBookingStatusIn(Collection<BookingStatus> statuses);
}
