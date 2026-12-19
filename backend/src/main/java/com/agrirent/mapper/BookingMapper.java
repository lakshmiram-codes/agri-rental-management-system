package com.agrirent.mapper;

import com.agrirent.common.util.MoneyUtils;
import com.agrirent.dto.response.booking.*;
import com.agrirent.entity.*;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class BookingMapper {

    public BookingStatusHistoryResponse toHistoryResponse(BookingStatusHistory history) {
        return BookingStatusHistoryResponse.builder()
                .status(history.getStatus())
                .note(history.getNote())
                .updatedByUserId(history.getUpdatedByUser() != null ? history.getUpdatedByUser().getId() : null)
                .timestamp(history.getCreatedAt())
                .build();
    }

    public BookingResponse toResponse(
            Booking booking,
            List<BookingStatusHistory> history,
            boolean shortageAlertRecorded) {
        return BookingResponse.builder()
                .id(booking.getId())
                .bookingReference(booking.getBookingReference())
                .bookingType(booking.getBookingType())
                .groupBookingId(booking.getGroupBooking() != null ? booking.getGroupBooking().getId() : null)
                .farmerId(booking.getFarmer().getId())
                .farmerName(booking.getFarmer().getUser().getFullName())
                .farmerPhone(booking.getFarmer().getUser().getPhone())
                .ownerBusinessId(booking.getOwnerBusiness().getId())
                .ownerBusinessName(booking.getOwnerBusiness().getBusinessName())
                .equipmentId(booking.getEquipment().getId())
                .equipmentName(booking.getEquipment().getEquipmentName())
                .equipmentCategory(booking.getEquipment().getCategory().getDisplayName())
                .fieldId(booking.getField() != null ? booking.getField().getId() : null)
                .fieldLocation(booking.getFieldLocationSnapshot())
                .assignedUnitNumber(booking.getAssignedUnitNumber())
                .startDateTime(booking.getStartDateTime())
                .endDateTime(booking.getEndDateTime())
                .durationHours(booking.getDurationHours())
                .landArea(booking.getLandArea())
                .areaUnit(booking.getAreaUnit())
                .estimatedCost(MoneyUtils.normalize(booking.getEstimatedCost()))
                .finalCost(booking.getFinalCost() != null ? MoneyUtils.normalize(booking.getFinalCost()) : null)
                .status(booking.getBookingStatus())
                .instructions(booking.getInstructions())
                .rejectionReason(booking.getRejectionReason())
                .shortageAlertRecorded(shortageAlertRecorded)
                .statusHistory(history == null ? List.of() : history.stream().map(this::toHistoryResponse).toList())
                .createdAt(booking.getCreatedAt())
                .updatedAt(booking.getUpdatedAt())
                .build();
    }

    public GroupBookingMemberResponse toMemberResponse(GroupBookingMember member) {
        return GroupBookingMemberResponse.builder()
                .id(member.getId())
                .farmerId(member.getFarmer() != null ? member.getFarmer().getId() : null)
                .fieldId(member.getField() != null ? member.getField().getId() : null)
                .memberName(member.getMemberName())
                .phone(member.getPhone())
                .village(member.getVillage())
                .district(member.getDistrict())
                .landArea(member.getLandArea())
                .allocatedCostShare(MoneyUtils.normalize(member.getAllocatedCostShare()))
                .participationStatus(member.getParticipationStatus())
                .confirmedAt(member.getConfirmedAt())
                .createdAt(member.getCreatedAt())
                .build();
    }

    public GroupBookingResponse toGroupResponse(GroupBooking group, List<GroupBookingMember> members) {
        return GroupBookingResponse.builder()
                .id(group.getId())
                .groupReference(group.getGroupReference())
                .groupName(group.getGroupName())
                .leaderFarmerId(group.getLeaderFarmer().getId())
                .leaderFarmerName(group.getLeaderFarmer().getUser().getFullName())
                .equipmentId(group.getEquipment().getId())
                .equipmentName(group.getEquipment().getEquipmentName())
                .ownerBusinessId(group.getOwnerBusiness().getId())
                .ownerBusinessName(group.getOwnerBusiness().getBusinessName())
                .primaryBookingId(group.getPrimaryBooking() != null ? group.getPrimaryBooking().getId() : null)
                .scheduledStartDateTime(group.getScheduledStartDateTime())
                .scheduledEndDateTime(group.getScheduledEndDateTime())
                .totalLandArea(group.getTotalLandArea())
                .estimatedTotalCost(MoneyUtils.normalize(group.getEstimatedTotalCost()))
                .status(group.getGroupStatus())
                .notes(group.getNotes())
                .members(members == null ? List.of() : members.stream().map(this::toMemberResponse).toList())
                .createdAt(group.getCreatedAt())
                .updatedAt(group.getUpdatedAt())
                .build();
    }
}
