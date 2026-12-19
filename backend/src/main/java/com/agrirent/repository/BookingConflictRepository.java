package com.agrirent.repository;

import com.agrirent.common.enums.ConflictStatus;
import com.agrirent.entity.BookingConflict;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BookingConflictRepository extends JpaRepository<BookingConflict, UUID> {
    List<BookingConflict> findByOwnerBusinessIdOrderByDetectedAtDesc(UUID ownerBusinessId);
    List<BookingConflict> findByOwnerBusinessIdAndConflictStatusOrderByDetectedAtDesc(
            UUID ownerBusinessId, ConflictStatus status);
    Optional<BookingConflict> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);
    Optional<BookingConflict> findByBookingAIdAndBookingBId(UUID bookingAId, UUID bookingBId);
    boolean existsByBookingAIdAndBookingBId(UUID bookingAId, UUID bookingBId);
    long countByConflictStatusNot(ConflictStatus status);
}
