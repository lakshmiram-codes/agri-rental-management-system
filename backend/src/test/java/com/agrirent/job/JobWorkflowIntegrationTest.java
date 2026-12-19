package com.agrirent.job;

import com.agrirent.common.enums.*;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.dto.request.job.*;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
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
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class JobWorkflowIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private UserRepository userRepository;
    @Autowired private FarmerProfileRepository farmerProfileRepository;
    @Autowired private OwnerProfileRepository ownerProfileRepository;
    @Autowired private RentalBusinessRepository rentalBusinessRepository;
    @Autowired private EquipmentRepository equipmentRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private NotificationRepository notificationRepository;

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String phone() {
        return "94" + String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    }

    @Test
    void runsFullOperatorJobExecutionEvidenceBreakdownAndVerificationWorkflow() throws Exception {
        String s = suffix();
        RentalBusiness biz1 = createOwnerBusiness("Biz1 " + s, "jo1-" + s + "@t.com");
        RentalBusiness biz2 = createOwnerBusiness("Biz2 " + s, "jo2-" + s + "@t.com");
        FarmerProfile f1 = createFarmer("Farmer1 " + s, "jf1-" + s + "@t.com");
        FarmerProfile f2 = createFarmer("Farmer2 " + s, "jf2-" + s + "@t.com");
        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz1).equipmentName("Tractor " + s)
                .category(EquipmentCategory.TRACTOR).model("T-55")
                .rentalPrice(new BigDecimal("1000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Anand").quantityTotal(1).quantityAvailable(1).active(true).build());

        Instant start = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Booking booking = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-JOB-" + s).farmer(f1).ownerBusiness(biz1).equipment(eq)
                .assignedUnitNumber(1).fieldLocationSnapshot("North Field")
                .startDateTime(start).endDateTime(start.plus(3, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("3.00")).landArea(new BigDecimal("4.00"))
                .estimatedCost(new BigDecimal("3000.00")).bookingStatus(BookingStatus.SCHEDULED).build());

        String o1Token = loginToken(biz1.getOwnerProfile().getUser().getEmail());
        String o2Token = loginToken(biz2.getOwnerProfile().getUser().getEmail());
        String f1Token = loginToken(f1.getUser().getEmail());
        String f2Token = loginToken(f2.getUser().getEmail());

        // Owner 1 creates operator 1
        String op1Email = "jop1-" + s + "@t.com";
        MvcResult op1Res = mockMvc.perform(post("/api/owner/operators")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(CreateOperatorRequest.builder()
                                .fullName("Op One " + s).email(op1Email).phone(phone())
                                .password("Pass12345!").licenseNumber("LIC1-" + s).experienceYears(4)
                                .skills("Tractor, Plough").build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.ownerBusinessId").value(biz1.getId().toString()))
                .andReturn();
        UUID op1Id = UUID.fromString(
                objectMapper.readTree(op1Res.getResponse().getContentAsString()).get("data").get("id").asText());

        // Cross-owner isolation: owner 2 cannot see/update/delete owner 1's operator
        mockMvc.perform(get("/api/owner/operators/" + op1Id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o2Token))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/owner/operators/" + op1Id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o2Token))
                .andExpect(status().isNotFound());

        // Owner 2 creates operator 2; Owner 1 cannot assign operator 2 to biz1's booking
        String op2Email = "jop2-" + s + "@t.com";
        MvcResult op2Res = mockMvc.perform(post("/api/owner/operators")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(CreateOperatorRequest.builder()
                                .fullName("Op Two " + s).email(op2Email).phone(phone())
                                .password("Pass12345!").licenseNumber("LIC2-" + s).experienceYears(2).build())))
                .andExpect(status().isCreated()).andReturn();
        UUID op2Id = UUID.fromString(
                objectMapper.readTree(op2Res.getResponse().getContentAsString()).get("data").get("id").asText());

        mockMvc.perform(post("/api/owner/bookings/" + booking.getId() + "/assign-operator")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignOperatorRequest(op2Id))))
                .andExpect(status().isNotFound());

        // Owner 1 assigns operator 1 to booking -> auto-creates Job and moves booking to ASSIGNED
        MvcResult assignRes = mockMvc.perform(post("/api/owner/bookings/" + booking.getId() + "/assign-operator")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignOperatorRequest(op1Id))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ASSIGNED"))
                .andReturn();
        UUID jobId = UUID.fromString(
                objectMapper.readTree(assignRes.getResponse().getContentAsString()).get("data").get("id").asText());

        String op1Token = loginToken(op1Email);
        String op2Token = loginToken(op2Email);

        // Cross-operator isolation: op2 cannot view or start op1's job
        mockMvc.perform(get("/api/operator/jobs/" + jobId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op2Token))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/operator/jobs/" + jobId + "/start")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op2Token))
                .andExpect(status().isNotFound());

        // Operator 1 starts job and updates progress
        mockMvc.perform(patch("/api/operator/jobs/" + jobId + "/start")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("IN_PROGRESS"));

        mockMvc.perform(patch("/api/operator/jobs/" + jobId + "/progress")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateJobProgressRequest(60))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.progressPercent").value(60));

        // Invalid meter readings rejected (400)
        mockMvc.perform(post("/api/operator/jobs/" + jobId + "/complete")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(CompleteJobRequest.builder()
                                .workingHours(new BigDecimal("3.00"))
                                .startMeterReading(new BigDecimal("100.00"))
                                .endMeterReading(new BigDecimal("95.00"))
                                .areaCovered(new BigDecimal("4.00"))
                                .dieselConsumptionLiters(new BigDecimal("12.50"))
                                .build())))
                .andExpect(status().isBadRequest());

        // Valid completion with working hours, area, diesel, and photo evidence reference
        mockMvc.perform(post("/api/operator/jobs/" + jobId + "/complete")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(CompleteJobRequest.builder()
                                .workingHours(new BigDecimal("3.25"))
                                .startMeterReading(new BigDecimal("100.00"))
                                .endMeterReading(new BigDecimal("103.25"))
                                .areaCovered(new BigDecimal("4.00"))
                                .dieselConsumptionLiters(new BigDecimal("14.50"))
                                .workNotes("Completed ploughing cleanly")
                                .evidenceReferences(List.of(EvidenceReferenceRequest.builder()
                                        .fileName("field-after.jpg")
                                        .referenceUrl("https://storage.local/evidence/field-after.jpg")
                                        .contentType("image/jpeg")
                                        .build()))
                                .build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.progressPercent").value(100))
                .andExpect(jsonPath("$.data.executionRecord.dieselConsumptionLiters").value(14.50))
                .andExpect(jsonPath("$.data.executionRecord.evidence[0].fileName").value("field-after.jpg"));

        // Operator reports CRITICAL breakdown -> equipment marked MAINTENANCE / OUT_OF_ORDER
        mockMvc.perform(post("/api/operator/breakdowns")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + op1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(CreateBreakdownReportRequest.builder()
                                .equipmentId(eq.getId())
                                .relatedJobId(jobId)
                                .issueTitle("Hydraulic pump failure")
                                .description("Main hydraulic seal burst after job completion")
                                .severity(BreakdownSeverity.CRITICAL)
                                .build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("REPORTED"));

        Equipment afterBreakdown = equipmentRepository.findById(eq.getId()).orElseThrow();
        assertThat(afterBreakdown.getAvailabilityStatus()).isEqualTo(EquipmentAvailability.MAINTENANCE);
        assertThat(afterBreakdown.getMaintenanceStatus()).isEqualTo(MaintenanceCondition.OUT_OF_ORDER);

        // Cross-farmer verification blocked (404); owner cannot verify (403)
        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + f2Token))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isForbidden());

        // Farmer raises dispute then verifies after resolution
        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/disputes")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + f1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RaiseDisputeRequest("Corner strip missed"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("OPEN"));

        mockMvc.perform(post("/api/bookings/" + booking.getId() + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + f1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyWorkRequest("Resolved on recheck"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookingStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.data.verificationStatus").value("VERIFIED"));

        // Post-commit notifications delivered to owner and farmer
        assertThat(notificationRepository.countByRecipientIdAndReadFalse(
                biz1.getOwnerProfile().getUser().getId())).isGreaterThanOrEqualTo(3);
        assertThat(notificationRepository.countByRecipientIdAndReadFalse(
                f1.getUser().getId())).isGreaterThanOrEqualTo(3);
    }

    private RentalBusiness createOwnerBusiness(String name, String email) {
        User u = userRepository.saveAndFlush(User.builder()
                .fullName(name).email(email).phone(phone())
                .passwordHash(passwordEncoder.encode("Pass12345!"))
                .role(UserRole.OWNER).accountStatus(AccountStatus.ACTIVE).build());
        OwnerProfile op = ownerProfileRepository.saveAndFlush(
                OwnerProfile.builder().user(u).approvalStatus(ApprovalStatus.APPROVED).build());
        return rentalBusinessRepository.saveAndFlush(RentalBusiness.builder()
                .ownerProfile(op).businessName("Biz " + name)
                .businessAddress("Main Road").serviceArea("Gujarat").active(true).build());
    }

    private FarmerProfile createFarmer(String name, String email) {
        User u = userRepository.saveAndFlush(User.builder()
                .fullName(name).email(email).phone(phone())
                .passwordHash(passwordEncoder.encode("Pass12345!"))
                .role(UserRole.FARMER).accountStatus(AccountStatus.ACTIVE).build());
        return farmerProfileRepository.saveAndFlush(
                FarmerProfile.builder().user(u).creditLimit(BigDecimal.ZERO).build());
    }

    private String loginToken(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, "Pass12345!", false))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode node = objectMapper.readTree(res.getResponse().getContentAsString());
        return node.get("data").get("accessToken").asText();
    }
}
