package com.agrirent.repository;

import com.agrirent.entity.MaintenanceRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MaintenanceRecordRepository extends JpaRepository<MaintenanceRecord, UUID> {
    List<MaintenanceRecord> findByMaintenanceTaskIdOrderByRecordedAtDesc(UUID maintenanceTaskId);
    List<MaintenanceRecord> findByEquipmentIdOrderByRecordedAtDesc(UUID equipmentId);
}
