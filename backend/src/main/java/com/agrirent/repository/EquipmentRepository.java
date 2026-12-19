package com.agrirent.repository;

import com.agrirent.entity.Equipment;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EquipmentRepository extends JpaRepository<Equipment, UUID>, JpaSpecificationExecutor<Equipment> {

    List<Equipment> findByOwnerBusinessIdAndActiveTrueOrderByCreatedAtDesc(UUID ownerBusinessId);

    Optional<Equipment> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);

    /**
     * Acquires a row-level pessimistic write lock for transaction-safe unit allocation
     * and overlap prevention before approving/scheduling bookings.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM Equipment e WHERE e.id = :id")
    Optional<Equipment> findByIdForUpdate(@Param("id") UUID id);

    long countByOwnerBusinessIdAndActiveTrue(UUID ownerBusinessId);

    long countByBusinessLocationIdAndActiveTrue(UUID businessLocationId);

    long countByActiveTrue();
}
