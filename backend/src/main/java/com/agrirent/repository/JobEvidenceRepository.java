package com.agrirent.repository;

import com.agrirent.entity.JobEvidence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface JobEvidenceRepository extends JpaRepository<JobEvidence, UUID> {
    List<JobEvidence> findByExecutionRecordIdOrderByUploadedAtAsc(UUID executionRecordId);
}
