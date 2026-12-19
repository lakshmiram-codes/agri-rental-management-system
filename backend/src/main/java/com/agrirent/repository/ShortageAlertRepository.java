package com.agrirent.repository;

import com.agrirent.common.enums.ShortageStatus;
import com.agrirent.entity.ShortageAlert;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ShortageAlertRepository extends JpaRepository<ShortageAlert, UUID> {
    List<ShortageAlert> findByOwnerBusinessIdOrderByCreatedAtDesc(UUID ownerBusinessId);
    List<ShortageAlert> findByOwnerBusinessIdAndShortageStatusOrderByCreatedAtDesc(
            UUID ownerBusinessId, ShortageStatus status);
    Optional<ShortageAlert> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);
    long countByShortageStatusNot(ShortageStatus status);
}
