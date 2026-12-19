package com.agrirent.repository;

import com.agrirent.entity.RentalBusiness;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface RentalBusinessRepository extends JpaRepository<RentalBusiness, UUID> {
    Optional<RentalBusiness> findByOwnerProfileId(UUID ownerProfileId);
    Optional<RentalBusiness> findByOwnerProfileUserId(UUID userId);

    @Query("SELECT COUNT(rb) > 0 FROM RentalBusiness rb WHERE rb.gstOrRegNumber = :gstOrRegNumber")
    boolean existsByGstOrRegNumber(@Param("gstOrRegNumber") String gstOrRegNumber);
}
