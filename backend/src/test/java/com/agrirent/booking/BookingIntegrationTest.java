package com.agrirent.booking;

import com.agrirent.common.enums.*;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.dto.request.booking.*;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.BookingService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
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
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BookingIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private BookingService bookingService;
    @Autowired private UserRepository userRepository;
    @Autowired private FarmerProfileRepository farmerProfileRepository;
    @Autowired private OwnerProfileRepository ownerProfileRepository;
    @Autowired private RentalBusinessRepository rentalBusinessRepository;
    @Autowired private EquipmentRepository equipmentRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private ShortageAlertRepository shortageAlertRepository;
    @Autowired private NotificationRepository notificationRepository;

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String phone() {
        return "95" + String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    }

    @Test
    void supportsFullLifecycleUnitAllocationShortageAlertsBackToBackAndIsolation() throws Exception {
        String s = suffix();
        RentalBusiness biz1 = createOwnerBusiness("B1 " + s, "bo1-" + s + "@t.com");
        RentalBusiness biz2 = createOwnerBusiness("B2 " + s, "bo2-" + s + "@t.com");
        FarmerProfile f1 = createFarmer("F1 " + s, "bf1-" + s + "@t.com");
        FarmerProfile f2 = createFarmer("F2 " + s, "bf2-" + s + "@t.com");

        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz1).equipmentName("Tractor " + s)
                .category(EquipmentCategory.TRACTOR).model("T-2")
                .rentalPrice(new BigDecimal("1000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Anand").quantityTotal(2).quantityAvailable(2).active(true).build());

        String f1Token = loginToken(f1.getUser().getEmail());
        String f2Token = loginToken(f2.getUser().getEmail());
        String o1Token = loginToken(biz1.getOwnerProfile().getUser().getEmail());
        String o2Token = loginToken(biz2.getOwnerProfile().getUser().getEmail());

        Instant t0 = Instant.now().plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant t2 = t0.plus(2, ChronoUnit.HOURS);
        Instant t4 = t0.plus(4, ChronoUnit.HOURS);

        // Create 3 overlapping PENDING bookings on a quantityTotal=2 machine
        UUID b1 = createBooking(f1Token, eq.getId(), t0, t2, "2.00");
        UUID b2 = createBooking(f1Token, eq.getId(), t0, t2, "2.00");
        UUID b3 = createBooking(f2Token, eq.getId(), t0, t2, "2.00");
        UUID bBackToBack = createBooking(f1Token, eq.getId(), t2, t4, "2.00");

        // Post-commit notification delivered to owner
        assertThat(notificationRepository.countByRecipientIdAndReadFalse(
                biz1.getOwnerProfile().getUser().getId())).isGreaterThanOrEqualTo(4);

        // Cross-farmer & cross-owner isolation
        mockMvc.perform(get("/api/bookings/" + b1).header(HttpHeaders.AUTHORIZATION, "Bearer " + f2Token))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/owner/bookings/" + b1 + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o2Token))
                .andExpect(status().isNotFound());

        // Approve b1 -> unit 1; approve b2 -> unit 2
        mockMvc.perform(patch("/api/owner/bookings/" + b1 + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"))
                .andExpect(jsonPath("$.data.assignedUnitNumber").value(1));

        mockMvc.perform(patch("/api/owner/bookings/" + b2 + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"))
                .andExpect(jsonPath("$.data.assignedUnitNumber").value(2));

        // Approve b3 (overlapping, no unit free) -> 409 Conflict + shortage alert COMMITTED + stays PENDING!
        mockMvc.perform(patch("/api/owner/bookings/" + b3 + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isConflict());

        Booking b3After = bookingRepository.findById(b3).orElseThrow();
        assertThat(b3After.getBookingStatus()).isEqualTo(BookingStatus.PENDING);
        List<ShortageAlert> shortages = shortageAlertRepository.findByOwnerBusinessIdOrderByCreatedAtDesc(biz1.getId());
        assertThat(shortages).anyMatch(sa -> sa.getBooking() != null && sa.getBooking().getId().equals(b3));

        // Back-to-back [t2, t4) succeeds on unit 1
        mockMvc.perform(patch("/api/owner/bookings/" + bBackToBack + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assignedUnitNumber").value(1));

        // Schedule b1 (APPROVED -> SCHEDULED)
        mockMvc.perform(patch("/api/owner/bookings/" + b1 + "/schedule")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ScheduleBookingRequest(null, null, "Confirmed slot"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SCHEDULED"));

        // Invalid transition: reject already-SCHEDULED b1 -> 409
        mockMvc.perform(patch("/api/owner/bookings/" + b1 + "/reject")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RejectBookingRequest("Too late"))))
                .andExpect(status().isConflict());

        // Cancel b2 -> succeeds, then approving cancelled b2 fails (409)
        mockMvc.perform(patch("/api/bookings/" + b2 + "/cancel")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + f1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));
        mockMvc.perform(patch("/api/owner/bookings/" + b2 + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isConflict());

        // Farmer notification persisted after commit
        assertThat(notificationRepository.findByRecipientIdOrderByCreatedAtDesc(
                f1.getUser().getId(), PageRequest.of(0, 10)).getTotalElements()).isGreaterThanOrEqualTo(2);
    }

    @Test
    void preventsConcurrentDoubleBookingWithPessimisticLocking() throws Exception {
        String s = suffix();
        RentalBusiness biz = createOwnerBusiness("Conc " + s, "co-" + s + "@t.com");
        FarmerProfile f1 = createFarmer("CF1 " + s, "cf1-" + s + "@t.com");
        FarmerProfile f2 = createFarmer("CF2 " + s, "cf2-" + s + "@t.com");
        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz).equipmentName("Single Combine " + s)
                .category(EquipmentCategory.HARVESTER).model("SC-1")
                .rentalPrice(new BigDecimal("2000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Depot").quantityTotal(1).quantityAvailable(1).active(true).build());

        Instant t0 = Instant.now().plus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant t2 = t0.plus(2, ChronoUnit.HOURS);

        String f1Token = loginToken(f1.getUser().getEmail());
        String f2Token = loginToken(f2.getUser().getEmail());
        UUID b1 = createBooking(f1Token, eq.getId(), t0, t2, "2.00");
        UUID b2 = createBooking(f2Token, eq.getId(), t0, t2, "2.00");

        UserPrincipal ownerPrincipal = new UserPrincipal(biz.getOwnerProfile().getUser());
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger approved = new AtomicInteger(0);
        AtomicInteger conflicts = new AtomicInteger(0);

        Runnable r1 = () -> {
            ready.countDown();
            try {
                go.await();
                bookingService.approveBooking(ownerPrincipal, b1);
                approved.incrementAndGet();
            } catch (Exception ex) {
                conflicts.incrementAndGet();
            }
        };
        Runnable r2 = () -> {
            ready.countDown();
            try {
                go.await();
                bookingService.approveBooking(ownerPrincipal, b2);
                approved.incrementAndGet();
            } catch (Exception ex) {
                conflicts.incrementAndGet();
            }
        };

        Future<?> fA = executor.submit(r1);
        Future<?> fB = executor.submit(r2);
        ready.await(5, TimeUnit.SECONDS);
        go.countDown();
        fA.get(15, TimeUnit.SECONDS);
        fB.get(15, TimeUnit.SECONDS);
        executor.shutdown();

        assertThat(approved.get()).isEqualTo(1);
        assertThat(conflicts.get()).isEqualTo(1);
    }

    @Test
    void enforcesGroupBookingDuplicatesLeaderGuardExactCostSharesAndIsolation() throws Exception {
        String s = suffix();
        RentalBusiness biz = createOwnerBusiness("GrpBiz " + s, "go-" + s + "@t.com");
        FarmerProfile leader = createFarmer("Leader " + s, "gl-" + s + "@t.com");
        FarmerProfile memberFarmer = createFarmer("Member " + s, "gm-" + s + "@t.com");
        FarmerProfile outsider = createFarmer("Outsider " + s, "gx-" + s + "@t.com");

        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz).equipmentName("Harvester " + s)
                .category(EquipmentCategory.HARVESTER).model("H-100")
                .rentalPrice(new BigDecimal("100.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Anand").quantityTotal(1).quantityAvailable(1).active(true).build());

        String leaderToken = loginToken(leader.getUser().getEmail());
        String memberToken = loginToken(memberFarmer.getUser().getEmail());
        String outsiderToken = loginToken(outsider.getUser().getEmail());

        Instant t0 = Instant.now().plus(4, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant t1 = t0.plus(1, ChronoUnit.HOURS); // 1 hour * 100.00 = 100.00 exact total

        MvcResult createRes = mockMvc.perform(post("/api/group-bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + leaderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(CreateGroupBookingRequest.builder()
                                .groupName("Anand Wheat Group " + s)
                                .equipmentId(eq.getId())
                                .leaderLandArea(new BigDecimal("1.00"))
                                .leaderVillage("Anand")
                                .scheduledStartDateTime(t0)
                                .scheduledEndDateTime(t1)
                                .build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.estimatedTotalCost").value(100.00))
                .andExpect(jsonPath("$.data.members.length()").value(1))
                .andReturn();

        JsonNode created = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("data");
        UUID groupId = UUID.fromString(created.get("id").asText());
        UUID leaderMemberId = UUID.fromString(created.get("members").get(0).get("id").asText());

        // Add registered member (1.00 acre)
        mockMvc.perform(post("/api/group-bookings/" + groupId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + leaderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(AddGroupMemberRequest.builder()
                                .farmerId(memberFarmer.getId())
                                .memberName("Member Farmer")
                                .phone(memberFarmer.getUser().getPhone())
                                .village("V2")
                                .landArea(new BigDecimal("1.00"))
                                .build())))
                .andExpect(status().isCreated());

        // Duplicate farmer rejected (409)
        mockMvc.perform(post("/api/group-bookings/" + groupId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + leaderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(AddGroupMemberRequest.builder()
                                .farmerId(memberFarmer.getId())
                                .memberName("Member Dup")
                                .phone(phone())
                                .village("V2")
                                .landArea(new BigDecimal("1.00"))
                                .build())))
                .andExpect(status().isConflict());

        // Add 3rd equal member (1.00 acre) -> shares must be 33.33 + 33.33 + 33.34 = 100.00 exact
        MvcResult thirdRes = mockMvc.perform(post("/api/group-bookings/" + groupId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + leaderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(AddGroupMemberRequest.builder()
                                .memberName("Third Member")
                                .phone(phone())
                                .village("V3")
                                .landArea(new BigDecimal("1.00"))
                                .build())))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode members = objectMapper.readTree(thirdRes.getResponse().getContentAsString())
                .get("data").get("members");
        BigDecimal shareSum = BigDecimal.ZERO;
        for (JsonNode m : members) {
            shareSum = shareSum.add(m.get("allocatedCostShare").decimalValue());
        }
        assertThat(shareSum).isEqualByComparingTo("100.00");

        // Outsider cannot view; member can view; leader cannot remove self
        mockMvc.perform(get("/api/group-bookings/" + groupId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + outsiderToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/group-bookings/" + groupId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + memberToken))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/group-bookings/" + groupId + "/members/" + leaderMemberId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + leaderToken))
                .andExpect(status().isBadRequest());
    }

    private UUID createBooking(String token, UUID eqId, Instant start, Instant end, String area) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(CreateBookingRequest.builder()
                                .equipmentId(eqId)
                                .fieldLocation("East Plot, Anand")
                                .startDateTime(start)
                                .endDateTime(end)
                                .landArea(new BigDecimal(area))
                                .build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn();
        return UUID.fromString(
                objectMapper.readTree(res.getResponse().getContentAsString()).get("data").get("id").asText());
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
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .get("data").get("accessToken").asText();
    }
}
