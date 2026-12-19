package com.agrirent.job;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.BadRequestException;
import com.agrirent.common.exception.InvalidStateTransitionException;
import com.agrirent.common.exception.ResourceNotFoundException;
import com.agrirent.dto.request.job.CompleteJobRequest;
import com.agrirent.entity.*;
import com.agrirent.mapper.JobMapper;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.AuditLogService;
import com.agrirent.service.NotificationService;
import com.agrirent.service.OperatorService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OperatorServiceUnitTest {

    @Mock private OperatorProfileRepository operatorProfileRepository;
    @Mock private JobRepository jobRepository;
    @Mock private JobExecutionRecordRepository executionRecordRepository;
    @Mock private JobEvidenceRepository evidenceRepository;
    @Mock private BookingRepository bookingRepository;
    @Mock private BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock private EquipmentRepository equipmentRepository;
    @Mock private BreakdownReportRepository breakdownReportRepository;
    @Mock private NotificationService notificationService;
    @Mock private AuditLogService auditLogService;
    @Mock private JobMapper jobMapper;

    @InjectMocks
    private OperatorService operatorService;

    @Test
    void rejectsCompletionWhenEndMeterLessThanStartMeter() {
        User opUser = User.builder()
                .id(UUID.randomUUID()).fullName("Op").email("op@t.com").phone("9000000001")
                .passwordHash("h").role(UserRole.OPERATOR).accountStatus(AccountStatus.ACTIVE).build();
        OperatorProfile op = OperatorProfile.builder().id(UUID.randomUUID()).user(opUser).build();
        Job job = Job.builder().id(UUID.randomUUID()).operator(op).jobStatus(JobStatus.IN_PROGRESS).build();

        when(operatorProfileRepository.findByUserId(opUser.getId())).thenReturn(Optional.of(op));
        when(jobRepository.findByIdAndOperatorId(job.getId(), op.getId())).thenReturn(Optional.of(job));

        CompleteJobRequest invalidRequest = CompleteJobRequest.builder()
                .workingHours(new BigDecimal("3.00"))
                .startMeterReading(new BigDecimal("250.00"))
                .endMeterReading(new BigDecimal("240.00"))
                .areaCovered(new BigDecimal("2.00"))
                .dieselConsumptionLiters(new BigDecimal("10.00"))
                .build();

        assertThatThrownBy(() -> operatorService.completeJob(new UserPrincipal(opUser), job.getId(), invalidRequest))
                .isInstanceOf(BadRequestException.class);
        verify(executionRecordRepository, never()).save(any());
    }

    @Test
    void rejectsStartingNonAssignedJobAndAccessingOtherOperatorsJob() {
        User opUser = User.builder()
                .id(UUID.randomUUID()).fullName("Op").email("op2@t.com").phone("9000000002")
                .passwordHash("h").role(UserRole.OPERATOR).accountStatus(AccountStatus.ACTIVE).build();
        OperatorProfile op = OperatorProfile.builder().id(UUID.randomUUID()).user(opUser).build();
        UUID otherJobId = UUID.randomUUID();
        Job completedJob = Job.builder().id(UUID.randomUUID()).operator(op).jobStatus(JobStatus.COMPLETED).build();

        when(operatorProfileRepository.findByUserId(opUser.getId())).thenReturn(Optional.of(op));
        when(jobRepository.findByIdAndOperatorId(otherJobId, op.getId())).thenReturn(Optional.empty());
        when(jobRepository.findByIdAndOperatorId(completedJob.getId(), op.getId())).thenReturn(Optional.of(completedJob));

        assertThatThrownBy(() -> operatorService.getAssignedJob(new UserPrincipal(opUser), otherJobId))
                .isInstanceOf(ResourceNotFoundException.class);

        assertThatThrownBy(() -> operatorService.startJob(new UserPrincipal(opUser), completedJob.getId()))
                .isInstanceOf(InvalidStateTransitionException.class);
    }
}
