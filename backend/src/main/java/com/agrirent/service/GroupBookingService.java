package com.agrirent.service;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.*;
import com.agrirent.common.util.MoneyUtils;
import com.agrirent.common.util.ReferenceCodeGenerator;
import com.agrirent.dto.request.booking.AddGroupMemberRequest;
import com.agrirent.dto.request.booking.CreateGroupBookingRequest;
import com.agrirent.dto.response.booking.GroupBookingResponse;
import com.agrirent.entity.*;
import com.agrirent.mapper.BookingMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Single-reservation group booking service.
 * One {@link GroupBooking} shares one primary equipment booking; participants
 * and their exact proportional {@link BigDecimal} cost shares live in
 * {@code group_booking_members}.
 */
@Service
@RequiredArgsConstructor
public class GroupBookingService {

    private final GroupBookingRepository groupBookingRepository;
    private final GroupBookingMemberRepository memberRepository;
    private final FarmerProfileRepository farmerProfileRepository;
    private final EquipmentService equipmentService;
    private final FarmerService farmerService;
    private final BookingService bookingService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final BookingMapper bookingMapper;

    @Transactional
    public GroupBookingResponse createGroupBooking(UserPrincipal principal, CreateGroupBookingRequest request) {
        FarmerProfile leader = requireFarmerProfile(principal.getId());
        if (!request.getScheduledEndDateTime().isAfter(request.getScheduledStartDateTime())) {
            throw new BadRequestException("scheduledEndDateTime must be after scheduledStartDateTime");
        }

        Equipment equipment = equipmentService.requireBookableEquipmentForUpdate(request.getEquipmentId());
        FarmerField leaderField = request.getLeaderFieldId() != null
                ? farmerService.requireActiveFieldForFarmer(leader.getId(), request.getLeaderFieldId())
                : null;

        String leaderVillage = leaderField != null
                ? leaderField.getVillage()
                : firstNonBlank(request.getLeaderVillage(), leader.getUser().getVillage(), "Not provided");
        String leaderDistrict = leaderField != null
                ? leaderField.getDistrict()
                : firstNonBlank(request.getLeaderDistrict(), leader.getUser().getDistrict(), null);

        GroupBooking group = groupBookingRepository.save(GroupBooking.builder()
                .groupReference(ReferenceCodeGenerator.generate("GRP"))
                .groupName(request.getGroupName().trim())
                .leaderFarmer(leader)
                .equipment(equipment)
                .ownerBusiness(equipment.getOwnerBusiness())
                .scheduledStartDateTime(request.getScheduledStartDateTime())
                .scheduledEndDateTime(request.getScheduledEndDateTime())
                .totalLandArea(request.getLeaderLandArea().setScale(2, RoundingMode.HALF_UP))
                .estimatedTotalCost(BigDecimal.ZERO)
                .groupStatus(GroupBookingStatus.FORMING)
                .notes(trimToNull(request.getNotes()))
                .build());

        memberRepository.save(GroupBookingMember.builder()
                .groupBooking(group)
                .farmer(leader)
                .field(leaderField)
                .memberName(leader.getUser().getFullName())
                .phone(normalizePhone(leader.getUser().getPhone()))
                .village(leaderVillage)
                .district(leaderDistrict)
                .landArea(request.getLeaderLandArea().setScale(2, RoundingMode.HALF_UP))
                .allocatedCostShare(BigDecimal.ZERO)
                .participationStatus(GroupMemberStatus.CONFIRMED)
                .confirmedAt(Instant.now())
                .build());

        List<GroupBookingMember> members = recalculateTotalsAndShares(group);

        auditLogService.log(leader.getUser(), "GROUP_BOOKING_CREATED", "GroupBooking",
                group.getId().toString(), "Created group booking " + group.getGroupReference(),
                AuditActionStatus.SUCCESS);

        return bookingMapper.toGroupResponse(group, members);
    }

    @Transactional(readOnly = true)
    public List<GroupBookingResponse> listGroupBookings(UserPrincipal principal) {
        List<GroupBooking> groups;
        if (principal.getRole() == UserRole.FARMER) {
            FarmerProfile farmer = requireFarmerProfile(principal.getId());
            groups = groupBookingRepository.findVisibleToFarmer(farmer.getId());
        } else if (principal.getRole() == UserRole.OWNER) {
            RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
            groups = groupBookingRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(business.getId());
        } else {
            throw new ForbiddenException("Access to group bookings is not permitted for this role");
        }
        return groups.stream()
                .map(g -> bookingMapper.toGroupResponse(g, memberRepository.findByGroupBookingIdOrderByCreatedAtAsc(g.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public GroupBookingResponse getGroupBookingById(UserPrincipal principal, UUID groupId) {
        GroupBooking group = groupBookingRepository.findById(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group booking", groupId));
        List<GroupBookingMember> members = memberRepository.findByGroupBookingIdOrderByCreatedAtAsc(groupId);
        assertCanViewGroup(principal, group, members);
        return bookingMapper.toGroupResponse(group, members);
    }

    @Transactional
    public GroupBookingResponse addMember(
            UserPrincipal principal, UUID groupId, AddGroupMemberRequest request) {
        FarmerProfile leader = requireFarmerProfile(principal.getId());
        GroupBooking group = groupBookingRepository.findById(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group booking", groupId));
        assertLeaderAndEditable(leader, group);

        String normalizedPhone = normalizePhone(request.getPhone());
        if (memberRepository.existsByGroupBookingIdAndPhone(groupId, normalizedPhone)) {
            throw new DuplicateResourceException("A member with this phone number is already in the group");
        }

        FarmerProfile memberFarmer = null;
        if (request.getFarmerId() != null) {
            memberFarmer = farmerProfileRepository.findById(request.getFarmerId())
                    .orElseThrow(() -> new ResourceNotFoundException("Farmer", request.getFarmerId()));
            if (memberRepository.existsByGroupBookingIdAndFarmerId(groupId, memberFarmer.getId())) {
                throw new DuplicateResourceException("This farmer is already a member of the group");
            }
        }

        FarmerField memberField = null;
        if (request.getFieldId() != null) {
            if (memberFarmer == null) {
                throw new BadRequestException("farmerId is required when linking a registered fieldId");
            }
            memberField = farmerService.requireActiveFieldForFarmer(memberFarmer.getId(), request.getFieldId());
        }

        try {
            memberRepository.saveAndFlush(GroupBookingMember.builder()
                    .groupBooking(group)
                    .farmer(memberFarmer)
                    .field(memberField)
                    .memberName(request.getMemberName().trim())
                    .phone(normalizedPhone)
                    .village(request.getVillage().trim())
                    .district(trimToNull(request.getDistrict()))
                    .landArea(request.getLandArea().setScale(2, RoundingMode.HALF_UP))
                    .allocatedCostShare(BigDecimal.ZERO)
                    .participationStatus(memberFarmer != null ? GroupMemberStatus.INVITED : GroupMemberStatus.CONFIRMED)
                    .confirmedAt(memberFarmer == null ? Instant.now() : null)
                    .build());
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateResourceException("Duplicate group member detected");
        }

        List<GroupBookingMember> members = recalculateTotalsAndShares(group);

        if (memberFarmer != null) {
            notificationService.publishAfterCommit(
                    memberFarmer.getUser().getId(),
                    UserRole.FARMER,
                    NotificationType.BOOKING,
                    "Added to Group Booking",
                    "You were added to group booking " + group.getGroupReference(),
                    "/farmer/groups");
        }

        return bookingMapper.toGroupResponse(group, members);
    }

    @Transactional
    public GroupBookingResponse removeMember(UserPrincipal principal, UUID groupId, UUID memberId) {
        FarmerProfile leader = requireFarmerProfile(principal.getId());
        GroupBooking group = groupBookingRepository.findById(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group booking", groupId));
        assertLeaderAndEditable(leader, group);

        GroupBookingMember member = memberRepository.findByIdAndGroupBookingId(memberId, groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group member", memberId));

        if (member.getFarmer() != null && member.getFarmer().getId().equals(leader.getId())) {
            throw new BadRequestException("Group leader cannot be removed from their own group booking");
        }

        memberRepository.delete(member);
        memberRepository.flush();

        List<GroupBookingMember> remaining = recalculateTotalsAndShares(group);
        return bookingMapper.toGroupResponse(group, remaining);
    }

    /**
     * Recalculates group total land area, estimated total cost, and exact proportional
     * member shares using {@link BigDecimal}. Rounding remainder is assigned to the last
     * active member so the sum of all shares ALWAYS equals {@code estimatedTotalCost}.
     */
    public List<GroupBookingMember> recalculateTotalsAndShares(GroupBooking group) {
        List<GroupBookingMember> allMembers = memberRepository.findByGroupBookingIdOrderByCreatedAtAsc(group.getId());
        List<GroupBookingMember> activeMembers = allMembers.stream()
                .filter(m -> m.getParticipationStatus() != GroupMemberStatus.DECLINED
                        && m.getParticipationStatus() != GroupMemberStatus.REMOVED)
                .toList();

        BigDecimal totalArea = activeMembers.stream()
                .map(GroupBookingMember::getLandArea)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal durationHours = bookingService.computeDurationHours(
                group.getScheduledStartDateTime(), group.getScheduledEndDateTime());
        BigDecimal totalCost = totalArea.compareTo(BigDecimal.ZERO) > 0
                ? bookingService.calculateEstimatedCost(group.getEquipment(), durationHours, totalArea)
                : MoneyUtils.ZERO;

        group.setTotalLandArea(totalArea);
        group.setEstimatedTotalCost(totalCost);
        groupBookingRepository.save(group);

        allocateExactShares(activeMembers, totalArea, totalCost);
        for (GroupBookingMember m : allMembers) {
            if (m.getParticipationStatus() == GroupMemberStatus.DECLINED
                    || m.getParticipationStatus() == GroupMemberStatus.REMOVED) {
                m.setAllocatedCostShare(MoneyUtils.ZERO);
            }
        }
        return memberRepository.saveAll(allMembers);
    }

    /**
     * Pure deterministic exact-sum cost allocator (exposed for direct unit testing).
     */
    public static void allocateExactShares(
            List<GroupBookingMember> activeMembers, BigDecimal totalArea, BigDecimal totalCost) {
        if (activeMembers.isEmpty() || totalArea.compareTo(BigDecimal.ZERO) <= 0) {
            for (GroupBookingMember m : activeMembers) {
                m.setAllocatedCostShare(MoneyUtils.ZERO);
            }
            return;
        }
        BigDecimal normalizedTotal = MoneyUtils.normalize(totalCost);
        BigDecimal allocatedSoFar = MoneyUtils.ZERO;
        for (int i = 0; i < activeMembers.size(); i++) {
            GroupBookingMember member = activeMembers.get(i);
            if (i == activeMembers.size() - 1) {
                member.setAllocatedCostShare(MoneyUtils.subtract(normalizedTotal, allocatedSoFar));
            } else {
                // Round DOWN so cumulative allocations never exceed normalizedTotal before remainder adjustment.
                BigDecimal share = normalizedTotal
                        .multiply(member.getLandArea())
                        .divide(totalArea, MoneyUtils.SCALE, RoundingMode.DOWN);
                member.setAllocatedCostShare(share);
                allocatedSoFar = MoneyUtils.add(allocatedSoFar, share);
            }
        }
    }

    private void assertLeaderAndEditable(FarmerProfile leader, GroupBooking group) {
        if (!group.getLeaderFarmer().getId().equals(leader.getId())) {
            throw new ResourceNotFoundException("Group booking", group.getId());
        }
        if (group.getGroupStatus() != GroupBookingStatus.FORMING
                && group.getGroupStatus() != GroupBookingStatus.REQUESTED) {
            throw new InvalidStateTransitionException(
                    "Members cannot be modified when group status is " + group.getGroupStatus());
        }
    }

    private void assertCanViewGroup(
            UserPrincipal principal, GroupBooking group, List<GroupBookingMember> members) {
        if (principal.getRole() == UserRole.FARMER) {
            FarmerProfile farmer = requireFarmerProfile(principal.getId());
            boolean isLeader = group.getLeaderFarmer().getId().equals(farmer.getId());
            boolean isMember = members.stream()
                    .anyMatch(m -> m.getFarmer() != null && m.getFarmer().getId().equals(farmer.getId()));
            if (!isLeader && !isMember) {
                throw new ResourceNotFoundException("Group booking", group.getId());
            }
            return;
        }
        if (principal.getRole() == UserRole.OWNER) {
            RentalBusiness business = equipmentService.requireApprovedOwnerBusiness(principal.getId());
            if (!group.getOwnerBusiness().getId().equals(business.getId())) {
                throw new ResourceNotFoundException("Group booking", group.getId());
            }
            return;
        }
        throw new ForbiddenException("Access to this group booking is not permitted");
    }

    private FarmerProfile requireFarmerProfile(UUID userId) {
        return farmerProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found for current user"));
    }

    private String normalizePhone(String phone) {
        String trimmed = phone.trim();
        boolean hasPlus = trimmed.startsWith("+");
        String digits = trimmed.replaceAll("[^0-9]", "");
        return hasPlus ? "+" + digits : digits;
    }

    private String firstNonBlank(String a, String b, String fallback) {
        if (a != null && !a.isBlank()) return a.trim();
        if (b != null && !b.isBlank()) return b.trim();
        return fallback;
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
