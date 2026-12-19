package com.agrirent.repository;

import com.agrirent.entity.WorkDispute;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WorkDisputeRepository extends JpaRepository<WorkDispute, UUID> {
    List<WorkDispute> findByBookingIdOrderByCreatedAtDesc(UUID bookingId);
}
