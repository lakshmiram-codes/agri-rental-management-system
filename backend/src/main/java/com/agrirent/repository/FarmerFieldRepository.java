package com.agrirent.repository;

import com.agrirent.entity.FarmerField;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FarmerFieldRepository extends JpaRepository<FarmerField, UUID> {
    List<FarmerField> findByFarmerIdAndActiveTrueOrderByCreatedAtDesc(UUID farmerId);
    Optional<FarmerField> findByIdAndFarmerIdAndActiveTrue(UUID id, UUID farmerId);
}
