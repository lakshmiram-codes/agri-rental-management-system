package com.agrirent.repository;

import com.agrirent.entity.GroupBooking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GroupBookingRepository extends JpaRepository<GroupBooking, UUID> {
    Optional<GroupBooking> findByGroupReference(String groupReference);
    List<GroupBooking> findByLeaderFarmerIdOrderByCreatedAtDesc(UUID leaderFarmerId);
    List<GroupBooking> findByOwnerBusinessIdOrderByCreatedAtDesc(UUID ownerBusinessId);

    @Query("""
            SELECT DISTINCT g FROM GroupBooking g
            LEFT JOIN GroupBookingMember m ON m.groupBooking = g
            WHERE g.leaderFarmer.id = :farmerId
               OR (m.farmer IS NOT NULL AND m.farmer.id = :farmerId)
            ORDER BY g.createdAt DESC
            """)
    List<GroupBooking> findVisibleToFarmer(@Param("farmerId") UUID farmerId);
}
