package com.agrirent.repository;

import com.agrirent.entity.GroupBookingMember;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GroupBookingMemberRepository extends JpaRepository<GroupBookingMember, UUID> {
    List<GroupBookingMember> findByGroupBookingIdOrderByCreatedAtAsc(UUID groupBookingId);
    Optional<GroupBookingMember> findByIdAndGroupBookingId(UUID id, UUID groupBookingId);
    boolean existsByGroupBookingIdAndPhone(UUID groupBookingId, String phone);
    boolean existsByGroupBookingIdAndFarmerId(UUID groupBookingId, UUID farmerId);
}
