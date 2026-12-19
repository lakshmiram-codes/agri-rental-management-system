package com.agrirent.repository;

import com.agrirent.common.enums.OperatorAvailability;
import com.agrirent.entity.OperatorProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OperatorProfileRepository extends JpaRepository<OperatorProfile, UUID> {
    Optional<OperatorProfile> findByUserId(UUID userId);
    List<OperatorProfile> findByOwnerBusinessIdAndActiveTrueOrderByCreatedAtDesc(UUID ownerBusinessId);
    Optional<OperatorProfile> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);
    boolean existsByLicenseNumber(String licenseNumber);
    List<OperatorProfile> findByOwnerBusinessIdAndAvailabilityStatusAndActiveTrue(
            UUID ownerBusinessId, OperatorAvailability status);
}
