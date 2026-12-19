package com.agrirent.repository;

import com.agrirent.common.enums.ApprovalStatus;
import com.agrirent.entity.OwnerProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OwnerProfileRepository extends JpaRepository<OwnerProfile, UUID> {
    Optional<OwnerProfile> findByUserId(UUID userId);
    List<OwnerProfile> findByApprovalStatusOrderByCreatedAtAsc(ApprovalStatus status);
    long countByApprovalStatus(ApprovalStatus status);
}
