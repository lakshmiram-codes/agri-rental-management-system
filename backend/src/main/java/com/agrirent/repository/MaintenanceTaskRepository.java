package com.agrirent.repository;

import com.agrirent.common.enums.MaintenanceTaskStatus;
import com.agrirent.entity.MaintenanceTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MaintenanceTaskRepository extends JpaRepository<MaintenanceTask, UUID> {
    List<MaintenanceTask> findByOwnerBusinessIdOrderByScheduledDateAsc(UUID ownerBusinessId);
    List<MaintenanceTask> findByAssignedOperatorIdOrderByScheduledDateAsc(UUID operatorId);
    List<MaintenanceTask> findByEquipmentIdAndTaskStatusIn(
            UUID equipmentId, Collection<MaintenanceTaskStatus> statuses);
    boolean existsByEquipmentIdAndTaskStatusIn(
            UUID equipmentId, Collection<MaintenanceTaskStatus> statuses);
    long countByTaskStatusIn(Collection<MaintenanceTaskStatus> statuses);
    Optional<MaintenanceTask> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);
    Optional<MaintenanceTask> findByIdAndAssignedOperatorId(UUID id, UUID operatorId);
}
