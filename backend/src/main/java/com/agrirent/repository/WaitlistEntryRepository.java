package com.agrirent.repository;

import com.agrirent.common.enums.WaitlistStatus;
import com.agrirent.entity.WaitlistEntry;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WaitlistEntryRepository extends JpaRepository<WaitlistEntry, UUID> {
    List<WaitlistEntry> findByOwnerBusinessIdAndWaitlistStatusOrderByCreatedAtAsc(
            UUID ownerBusinessId, WaitlistStatus status);
    List<WaitlistEntry> findByOwnerBusinessIdOrderByCreatedAtDesc(UUID ownerBusinessId);
    Optional<WaitlistEntry> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT w FROM WaitlistEntry w WHERE w.id = :id AND w.ownerBusiness.id = :ownerBusinessId")
    Optional<WaitlistEntry> findByIdAndOwnerBusinessIdForUpdate(
            @Param("id") UUID id,
            @Param("ownerBusinessId") UUID ownerBusinessId);
}
