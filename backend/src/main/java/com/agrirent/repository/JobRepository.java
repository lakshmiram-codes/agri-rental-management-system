package com.agrirent.repository;

import com.agrirent.common.enums.JobStatus;
import com.agrirent.entity.Job;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface JobRepository extends JpaRepository<Job, UUID> {
    Optional<Job> findByBookingId(UUID bookingId);
    Optional<Job> findByIdAndOperatorId(UUID id, UUID operatorId);
    Optional<Job> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);
    List<Job> findByOperatorIdOrderByScheduledStartDateTimeAsc(UUID operatorId);
    List<Job> findByOwnerBusinessIdAndJobStatusOrderByScheduledStartDateTimeAsc(UUID ownerBusinessId, JobStatus status);
}
