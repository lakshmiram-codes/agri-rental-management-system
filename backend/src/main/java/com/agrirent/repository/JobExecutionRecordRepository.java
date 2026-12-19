package com.agrirent.repository;

import com.agrirent.entity.JobExecutionRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface JobExecutionRecordRepository extends JpaRepository<JobExecutionRecord, UUID> {
    Optional<JobExecutionRecord> findByJobId(UUID jobId);
}
