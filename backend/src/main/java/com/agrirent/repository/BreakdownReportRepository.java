package com.agrirent.repository;

import com.agrirent.common.enums.BreakdownSeverity;
import com.agrirent.common.enums.BreakdownStatus;
import com.agrirent.entity.BreakdownReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BreakdownReportRepository extends JpaRepository<BreakdownReport, UUID> {
    List<BreakdownReport> findByOwnerBusinessIdOrderByCreatedAtDesc(UUID ownerBusinessId);
    List<BreakdownReport> findByOwnerBusinessIdAndBreakdownStatusOrderByCreatedAtDesc(
            UUID ownerBusinessId, BreakdownStatus status);
    List<BreakdownReport> findByReportedByOperatorIdOrderByCreatedAtDesc(UUID operatorId);
    Optional<BreakdownReport> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);
    boolean existsByEquipmentIdAndSeverityInAndBreakdownStatusNotIn(
            UUID equipmentId,
            Collection<BreakdownSeverity> severities,
            Collection<BreakdownStatus> closedStatuses);
    long countByBreakdownStatusNotIn(Collection<BreakdownStatus> closedStatuses);
}
