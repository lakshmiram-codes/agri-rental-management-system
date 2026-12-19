package com.agrirent.maintenance;

import com.agrirent.common.enums.*;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.dto.request.job.CreateBreakdownReportRequest;
import com.agrirent.dto.request.maintenance.CreateMaintenanceTaskRequest;
import com.agrirent.dto.request.maintenance.ReviewBreakdownRequest;
import com.agrirent.dto.request.maintenance.UpdateMaintenanceTaskRequest;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MaintenanceIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private UserRepository userRepository;
    @Autowired private FarmerProfileRepository farmerProfileRepository;
    @Autowired private OwnerProfileRepository ownerProfileRepository;
    @Autowired private RentalBusinessRepository rentalBusinessRepository;
    @Autowired private OperatorProfileRepository operatorProfileRepository;
    @Autowired private EquipmentRepository equipmentRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private MaintenanceRecordRepository maintenanceRecordRepository;

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String phone() {
        return "91" + String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    }

    @Test
    void enforcesLifecycleReplacementAffectedBookingsAppendOnlyRecordsAndSafeRestoration() throws Exception {
        String s = suffix();
        RentalBusiness biz1 = createOwnerBusiness("MB1 " + s, "mb1-" + s + "@t.com");
        RentalBusiness biz2 = createOwnerBusiness("MB2 " + s, "mb2-" + s + "@t.com");
        OperatorProfile op1 = createOperator("MO1 " + s, "mo1-" + s + "@t.com", "MLIC1-" + s, biz1);
        OperatorProfile op2 = createOperator("MO2 " + s, "mo2-" + s + "@t.com", "MLIC2-" + s, biz1);
        User farmerUser = createUser("MF " + s, "mf-" + s + "@t.com", UserRole.FARMER);
        FarmerProfile farmer = farmerProfileRepository.saveAndFlush(
                FarmerProfile.builder().user(farmerUser).creditLimit(BigDecimal.ZERO).build());

        Equipment brokenEq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz1).equipmentName("Broken Tractor " + s)
                .category(EquipmentCategory.TRACTOR).model("BT-1")
                .rentalPrice(new BigDecimal("1000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Depot").quantityTotal(1).quantityAvailable(1).active(true).build());
        Equipment validReplacement = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz1).equipmentName("Spare Tractor " + s)
                .category(EquipmentCategory.TRACTOR).model("ST-1")
                .rentalPrice(new BigDecimal("1000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Depot").quantityTotal(1).quantityAvailable(1).active(true).build());
        Equipment otherOwnerEq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz2).equipmentName("Other Tractor " + s)
                .category(EquipmentCategory.TRACTOR).model("OT-1")
                .rentalPrice(new BigDecimal("1000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Other").quantityTotal(1).quantityAvailable(1).active(true).build());

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        Instant start = today.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant().plus(8, ChronoUnit.HOURS);
        Booking affectedBooking = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-BRK-" + s).farmer(farmer).ownerBusiness(biz1).equipment(brokenEq)
                .assignedUnitNumber(1).fieldLocationSnapshot("North Field")
                .startDateTime(start).endDateTime(start.plus(3, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("3.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("3000.00")).bookingStatus(BookingStatus.SCHEDULED).build());

        String o1Token = loginToken(biz1.getOwnerProfile().getUser().getEmail());
        String o2Token = loginToken(biz2.getOwnerProfile().getUser().getEmail());
        String op1Token = loginToken(op1.getUser().getEmail());
        String op2Token = loginToken(op2.getUser().getEmail());

        // 1. Reuse Module 7 POST /api/operator/breakdowns to report CRITICAL breakdown
        MvcResult bdRes = mockMvc.perform(post("/api/operator/breakdowns")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(CreateBreakdownReportRequest.builder()
                                .equipmentId(brokenEq.getId())
                                .affectedBookingId(affectedBooking.getId())
                                .breakdownDate(today.plusDays(1))
                                .issueTitle("Engine overheating")
                                .description("Radiator leak")
                                .severity(BreakdownSeverity.CRITICAL)
                                .build())))
                .andExpect(status().isCreated())
                .andReturn();
        UUID breakdownId = UUID.fromString(
                objectMapper.readTree(bdRes.getResponse().getContentAsString()).get("data").get("id").asText());

        // Cross-owner isolation
        mockMvc.perform(get("/api/owner/breakdowns/" + breakdownId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o2Token))
                .andExpect(status().isNotFound());

        // Affected booking visible & NOT auto-cancelled
        mockMvc.perform(get("/api/owner/breakdowns/" + breakdownId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.maintenanceCheckPrecision").value("FULL_DAY_UTC_DATE"))
                .andExpect(jsonPath("$.data.affectedBookings[0].bookingId").value(affectedBooking.getId().toString()));
        assertThat(bookingRepository.findById(affectedBooking.getId()).orElseThrow().getBookingStatus())
                .isEqualTo(BookingStatus.SCHEDULED);

        // Invalid jump REPORTED -> CLOSED rejected (409)
        mockMvc.perform(patch("/api/owner/breakdowns/" + breakdownId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ReviewBreakdownRequest.builder()
                                .status(BreakdownStatus.CLOSED).build())))
                .andExpect(status().isConflict());

        // Cross-owner replacement rejected (404); self replacement rejected (400)
        mockMvc.perform(patch("/api/owner/breakdowns/" + breakdownId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ReviewBreakdownRequest.builder()
                                .status(BreakdownStatus.UNDER_REVIEW)
                                .replacementEquipmentId(otherOwnerEq.getId()).build())))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/owner/breakdowns/" + breakdownId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ReviewBreakdownRequest.builder()
                                .status(BreakdownStatus.UNDER_REVIEW)
                                .replacementEquipmentId(brokenEq.getId()).build())))
                .andExpect(status().isBadRequest());

        // Valid transition REPORTED -> UNDER_REVIEW with valid operational replacement
        mockMvc.perform(patch("/api/owner/breakdowns/" + breakdownId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ReviewBreakdownRequest.builder()
                                .status(BreakdownStatus.UNDER_REVIEW)
                                .replacementEquipmentId(validReplacement.getId())
                                .expectedAvailabilityDate(today.plusDays(2))
                                .resolutionNotes("Assigning spare tractor")
                                .build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("UNDER_REVIEW"))
                .andExpect(jsonPath("$.data.replacementEquipmentId").value(validReplacement.getId().toString()));

        // Owner creates maintenance task assigned to op1 (auto-advances breakdown to MAINTENANCE_ASSIGNED)
        MvcResult taskRes = mockMvc.perform(post("/api/owner/maintenance-tasks")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(CreateMaintenanceTaskRequest.builder()
                                .equipmentId(brokenEq.getId())
                                .assignedOperatorId(op1.getId())
                                .breakdownReportId(breakdownId)
                                .title("Replace radiator")
                                .description("Install new radiator assembly")
                                .scheduledDate(today.plusDays(1))
                                .expectedCompletionDate(today.plusDays(2))
                                .costEstimate(new BigDecimal("4500.00"))
                                .build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.maintenanceCheckPrecision").value("FULL_DAY_UTC_DATE"))
                .andReturn();
        UUID taskId = UUID.fromString(
                objectMapper.readTree(taskRes.getResponse().getContentAsString()).get("data").get("id").asText());

        // Cross-operator isolation: op2 cannot update op1's task
        mockMvc.perform(patch("/api/operator/maintenance-tasks/" + taskId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(UpdateMaintenanceTaskRequest.builder()
                                .status(MaintenanceTaskStatus.IN_PROGRESS).build())))
                .andExpect(status().isNotFound());

        // op1 appends record 1 (IN_PROGRESS)
        mockMvc.perform(patch("/api/operator/maintenance-tasks/" + taskId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(UpdateMaintenanceTaskRequest.builder()
                                .status(MaintenanceTaskStatus.IN_PROGRESS)
                                .repairNotes("Removed damaged radiator")
                                .downtimeHours(new BigDecimal("2.50"))
                                .build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records.length()").value(1));

        // op1 appends record 2 (COMPLETED, condition GOOD) -> equipment MUST stay MAINTENANCE while breakdown open!
        mockMvc.perform(patch("/api/operator/maintenance-tasks/" + taskId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(UpdateMaintenanceTaskRequest.builder()
                                .status(MaintenanceTaskStatus.COMPLETED)
                                .repairNotes("Installed new radiator and pressure tested")
                                .partsReplaced("Radiator R-400")
                                .actualCost(new BigDecimal("4350.50"))
                                .downtimeHours(new BigDecimal("4.00"))
                                .conditionAfterRepair(MaintenanceCondition.GOOD)
                                .build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records.length()").value(2));

        // Verify append-only: 2 distinct records preserved in DB
        assertThat(maintenanceRecordRepository.findByMaintenanceTaskIdOrderByRecordedAtDesc(taskId)).hasSize(2);
        // Breakdown still open -> equipment MUST stay MAINTENANCE
        assertThat(equipmentRepository.findById(brokenEq.getId()).orElseThrow().getAvailabilityStatus())
                .isEqualTo(EquipmentAvailability.MAINTENANCE);

        // Advance breakdown: MAINTENANCE_ASSIGNED -> IN_PROGRESS -> RESOLVED -> restores AVAILABLE!
        mockMvc.perform(patch("/api/owner/breakdowns/" + breakdownId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ReviewBreakdownRequest.builder()
                                .status(BreakdownStatus.IN_PROGRESS).build())))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/owner/breakdowns/" + breakdownId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ReviewBreakdownRequest.builder()
                                .status(BreakdownStatus.RESOLVED)
                                .resolutionNotes("Tested and cleared")
                                .build())))
                .andExpect(status().isOk());

        assertThat(equipmentRepository.findById(brokenEq.getId()).orElseThrow().getAvailabilityStatus())
                .isEqualTo(EquipmentAvailability.AVAILABLE);

        // Close breakdown -> terminal; subsequent transition rejected (409)
        mockMvc.perform(patch("/api/owner/breakdowns/" + breakdownId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ReviewBreakdownRequest.builder()
                                .status(BreakdownStatus.CLOSED).build())))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/owner/breakdowns/" + breakdownId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ReviewBreakdownRequest.builder()
                                .status(BreakdownStatus.IN_PROGRESS).build())))
                .andExpect(status().isConflict());
    }

    private RentalBusiness createOwnerBusiness(String name, String email) {
        User u = createUser(name, email, UserRole.OWNER);
        OwnerProfile op = ownerProfileRepository.saveAndFlush(
                OwnerProfile.builder().user(u).approvalStatus(ApprovalStatus.APPROVED).build());
        return rentalBusinessRepository.saveAndFlush(RentalBusiness.builder()
                .ownerProfile(op).businessName("Biz " + name)
                .businessAddress("Main Road").serviceArea("Gujarat").active(true).build());
    }

    private OperatorProfile createOperator(String name, String email, String license, RentalBusiness biz) {
        User u = createUser(name, email, UserRole.OPERATOR);
        return operatorProfileRepository.saveAndFlush(OperatorProfile.builder()
                .user(u).ownerBusiness(biz).licenseNumber(license)
                .availabilityStatus(OperatorAvailability.AVAILABLE).active(true).build());
    }

    private User createUser(String name, String email, UserRole role) {
        return userRepository.saveAndFlush(User.builder()
                .fullName(name).email(email).phone(phone())
                .passwordHash(passwordEncoder.encode("Pass12345!"))
                .role(role).accountStatus(AccountStatus.ACTIVE).build());
    }

    private String loginToken(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, "Pass12345!", false))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .get("data").get("accessToken").asText();
    }
}
