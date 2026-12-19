package com.agrirent.mapper;

import com.agrirent.dto.response.job.*;
import com.agrirent.entity.*;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class JobMapper {

    public OperatorProfileResponse toOperatorResponse(OperatorProfile profile) {
        User user = profile.getUser();
        return OperatorProfileResponse.builder()
                .id(profile.getId())
                .userId(user.getId())
                .ownerBusinessId(profile.getOwnerBusiness() != null ? profile.getOwnerBusiness().getId() : null)
                .ownerBusinessName(profile.getOwnerBusiness() != null
                        ? profile.getOwnerBusiness().getBusinessName() : null)
                .fullName(user.getFullName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .accountStatus(user.getAccountStatus())
                .licenseNumber(profile.getLicenseNumber())
                .experienceYears(profile.getExperienceYears())
                .skills(profile.getSkills())
                .availabilityStatus(profile.getAvailabilityStatus())
                .village(user.getVillage())
                .district(user.getDistrict())
                .state(user.getState())
                .active(profile.getActive())
                .createdAt(profile.getCreatedAt())
                .updatedAt(profile.getUpdatedAt())
                .build();
    }

    public JobEvidenceResponse toEvidenceResponse(JobEvidence evidence) {
        return JobEvidenceResponse.builder()
                .id(evidence.getId())
                .fileName(evidence.getFileName())
                .referenceUrl(evidence.getReferenceUrl())
                .contentType(evidence.getContentType())
                .notes(evidence.getNotes())
                .uploadedByUserId(evidence.getUploadedByUser().getId())
                .uploadedAt(evidence.getUploadedAt())
                .build();
    }

    public JobExecutionRecordResponse toExecutionResponse(
            JobExecutionRecord record, List<JobEvidence> evidenceList) {
        if (record == null) {
            return null;
        }
        return JobExecutionRecordResponse.builder()
                .id(record.getId())
                .startTime(record.getStartTime())
                .completionTime(record.getCompletionTime())
                .workingHours(record.getWorkingHours())
                .startMeterReading(record.getStartMeterReading())
                .endMeterReading(record.getEndMeterReading())
                .areaCovered(record.getAreaCovered())
                .dieselConsumptionLiters(record.getDieselConsumptionLiters())
                .workNotes(record.getWorkNotes())
                .evidence(evidenceList == null ? List.of() : evidenceList.stream().map(this::toEvidenceResponse).toList())
                .submittedAt(record.getSubmittedAt())
                .build();
    }

    public JobResponse toJobResponse(Job job, JobExecutionRecord record, List<JobEvidence> evidenceList) {
        Booking booking = job.getBooking();
        return JobResponse.builder()
                .id(job.getId())
                .bookingId(booking.getId())
                .bookingReference(booking.getBookingReference())
                .ownerBusinessId(job.getOwnerBusiness().getId())
                .operatorId(job.getOperator() != null ? job.getOperator().getId() : null)
                .operatorName(job.getOperator() != null ? job.getOperator().getUser().getFullName() : null)
                .farmerId(booking.getFarmer().getId())
                .farmerName(booking.getFarmer().getUser().getFullName())
                .farmerPhone(booking.getFarmer().getUser().getPhone())
                .equipmentId(job.getEquipment().getId())
                .equipmentName(job.getEquipment().getEquipmentName())
                .fieldLocation(booking.getFieldLocationSnapshot())
                .targetArea(booking.getLandArea())
                .areaUnit(booking.getAreaUnit())
                .scheduledStartDateTime(job.getScheduledStartDateTime())
                .scheduledEndDateTime(job.getScheduledEndDateTime())
                .progressPercent(job.getProgressPercent())
                .status(job.getJobStatus())
                .verificationStatus(job.getVerificationStatus())
                .verificationNotes(job.getVerificationNotes())
                .disputeReason(job.getDisputeReason())
                .assignedAt(job.getAssignedAt())
                .startedAt(job.getStartedAt())
                .completedAt(job.getCompletedAt())
                .verifiedAt(job.getVerifiedAt())
                .executionRecord(toExecutionResponse(record, evidenceList))
                .createdAt(job.getCreatedAt())
                .updatedAt(job.getUpdatedAt())
                .build();
    }

    public WorkDisputeResponse toDisputeResponse(WorkDispute dispute) {
        return WorkDisputeResponse.builder()
                .id(dispute.getId())
                .bookingId(dispute.getBooking().getId())
                .jobId(dispute.getJob().getId())
                .raisedByFarmerId(dispute.getRaisedByFarmer().getId())
                .reason(dispute.getReason())
                .status(dispute.getStatus())
                .resolutionNotes(dispute.getResolutionNotes())
                .resolvedByUserId(dispute.getResolvedByUser() != null ? dispute.getResolvedByUser().getId() : null)
                .createdAt(dispute.getCreatedAt())
                .resolvedAt(dispute.getResolvedAt())
                .build();
    }

    public BreakdownReportResponse toBreakdownResponse(BreakdownReport report) {
        return BreakdownReportResponse.builder()
                .id(report.getId())
                .equipmentId(report.getEquipment().getId())
                .equipmentName(report.getEquipment().getEquipmentName())
                .ownerBusinessId(report.getOwnerBusiness().getId())
                .reportedByOperatorId(report.getReportedByOperator().getId())
                .reportedByOperatorName(report.getReportedByOperator().getUser().getFullName())
                .relatedJobId(report.getRelatedJob() != null ? report.getRelatedJob().getId() : null)
                .affectedBookingId(report.getAffectedBooking() != null ? report.getAffectedBooking().getId() : null)
                .breakdownDate(report.getBreakdownDate())
                .issueTitle(report.getIssueTitle())
                .description(report.getDescription())
                .severity(report.getSeverity())
                .status(report.getBreakdownStatus())
                .replacementEquipmentId(report.getReplacementEquipment() != null
                        ? report.getReplacementEquipment().getId() : null)
                .expectedAvailabilityDate(report.getExpectedAvailabilityDate())
                .resolutionNotes(report.getResolutionNotes())
                .createdAt(report.getCreatedAt())
                .updatedAt(report.getUpdatedAt())
                .build();
    }
}
