package com.agrirent.repository;

import com.agrirent.entity.BusinessLocation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BusinessLocationRepository extends JpaRepository<BusinessLocation, UUID> {
    List<BusinessLocation> findByOwnerBusinessIdAndActiveTrueOrderByPrimaryDescCreatedAtDesc(UUID ownerBusinessId);
    Optional<BusinessLocation> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);
}
