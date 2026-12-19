package com.agrirent.scheduling;

import com.agrirent.common.enums.*;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.dto.request.scheduling.ResolveConflictRequest;
import com.agrirent.dto.request.scheduling.ResolveWaitlistRequest;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.agrirent.service.ConflictService;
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
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SchedulingConflictIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private ConflictService conflictService;
    @Autowired private UserRepository userRepository;
    @Autowired private FarmerProfileRepository farmerProfileRepository;
    @Autowired private OwnerProfileRepository ownerProfileRepository;
    @Autowired private RentalBusinessRepository rentalBusinessRepository;
    @Autowired private EquipmentRepository equipmentRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private BookingConflictRepository bookingConflictRepository;
    @Autowired private MaintenanceTaskRepository maintenanceTaskRepository;
    @Autowired private ShortageAlertRepository shortageAlertRepository;
    @Autowired private WaitlistEntryRepository waitlistEntryRepository;

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String phone() {
        return "92" + String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    }

    @Test
    void detectsRealOverlapsOrdersPairsCanonicallyComputesAlternativesAndResolves() throws Exception {
        String s = suffix();
        RentalBusiness biz1 = createOwnerBusiness("SC1 " + s, "sc1-" + s + "@t.com");
        RentalBusiness biz2 = createOwnerBusiness("SC2 " + s, "sc2-" + s + "@t.com");
        FarmerProfile farmer = createFarmer("SCF " + s, "scf-" + s + "@t.com");

        Equipment eqPrimary = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz1).equipmentName("Primary Tractor " + s)
                .category(EquipmentCategory.TRACTOR).model("PT-1")
                .rentalPrice(new BigDecimal("1000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Depot A").quantityTotal(1).quantityAvailable(1).active(true).build());
        Equipment eqAlt = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz1).equipmentName("Backup Tractor " + s)
                .category(EquipmentCategory.TRACTOR).model("BT-1")
                .rentalPrice(new BigDecimal("1100.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Depot B").quantityTotal(1).quantityAvailable(1).active(true).build());

        Instant t0 = Instant.now().plus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant t1 = t0.plus(1, ChronoUnit.HOURS);
        Instant t2 = t0.plus(2, ChronoUnit.HOURS);
        Instant t3 = t0.plus(3, ChronoUnit.HOURS);
        Instant t4 = t0.plus(4, ChronoUnit.HOURS);

        Booking bA = saveBooking("BK-CA-" + s, farmer, biz1, eqPrimary, 1, t0, t2, BookingStatus.APPROVED);
        Booking bBOverlap = saveBooking("BK-CB-" + s, farmer, biz1, eqPrimary, 1, t1, t3, BookingStatus.SCHEDULED);
        Booking bBackToBack = saveBooking("BK-CC-" + s, farmer, biz1, eqPrimary, 1, t2, t4, BookingStatus.APPROVED);
        Booking bDiffUnit = saveBooking("BK-CD-" + s, farmer, biz1, eqPrimary, 2, t1, t3, BookingStatus.APPROVED);

        // Back-to-back & different unit are NOT conflicts
        assertThat(conflictService.isActualConflict(bA, bBackToBack)).isFalse();
        assertThat(conflictService.isActualConflict(bA, bDiffUnit)).isFalse();
        assertThat(conflictService.isActualConflict(bA, bBOverlap)).isTrue();

        // Canonical ordering & idempotency across reverse order + concurrent calls
        ExecutorService executor = Executors.newFixedThreadPool(2);
        Future<Optional<BookingConflict>> f1 = executor.submit(() -> conflictService.recordConflictIfActual(bA, bBOverlap));
        Future<Optional<BookingConflict>> f2 = executor.submit(() -> conflictService.recordConflictIfActual(bBOverlap, bA));
        BookingConflict c1 = f1.get(10, TimeUnit.SECONDS).orElseThrow();
        BookingConflict c2 = f2.get(10, TimeUnit.SECONDS).orElseThrow();
        executor.shutdown();

        assertThat(c1.getId()).isEqualTo(c2.getId());
        assertThat(c1.getBookingA().getId().toString().compareTo(c1.getBookingB().getId().toString())).isLessThan(0);

        // Block day 0 maintenance on primary -> alternatives must still find backup tractor & future slot
        LocalDate conflictDate = t0.atZone(ZoneOffset.UTC).toLocalDate();
        maintenanceTaskRepository.saveAndFlush(MaintenanceTask.builder()
                .equipment(eqPrimary).ownerBusiness(biz1).title("Checkup").description("Oil")
                .scheduledDate(conflictDate).expectedCompletionDate(conflictDate)
                .taskStatus(MaintenanceTaskStatus.SCHEDULED).build());

        String o1Token = loginToken(biz1.getOwnerProfile().getUser().getEmail());
        String o2Token = loginToken(biz2.getOwnerProfile().getUser().getEmail());

        // Cross-owner isolation
        mockMvc.perform(get("/api/owner/booking-conflicts/" + c1.getId() + "/alternatives")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o2Token))
                .andExpect(status().isNotFound());

        // Real alternatives returned with suggestionsOnly=true and backup tractor included
        mockMvc.perform(get("/api/owner/booking-conflicts/" + c1.getId() + "/alternatives")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.suggestionsOnly").value(true))
                .andExpect(jsonPath("$.data.maintenanceCheckPrecision").value("FULL_DAY_UTC_DATE"))
                .andExpect(jsonPath("$.data.availableTimeSlots").isNotEmpty())
                .andExpect(jsonPath("$.data.alternativeEquipment[0].equipmentId").value(eqAlt.getId().toString()));

        // Resolve conflict by trying to resolve without fixing overlap -> 409 Conflict
        mockMvc.perform(post("/api/owner/booking-conflicts/" + c1.getId() + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                ResolveConflictRequest.builder().resolutionNotes("Ignored").build())))
                .andExpect(status().isConflict());

        // Resolve by rescheduling bBOverlap to genuinely free next day window
        Instant nextStart = t0.plus(2, ChronoUnit.DAYS);
        Instant nextEnd = nextStart.plus(2, ChronoUnit.HOURS);
        mockMvc.perform(post("/api/owner/booking-conflicts/" + c1.getId() + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ResolveConflictRequest.builder()
                                .resolutionNotes("Moved to free slot")
                                .bookingIdToReschedule(bBOverlap.getId())
                                .newStartDateTime(nextStart)
                                .newEndDateTime(nextEnd)
                                .build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RESOLVED"));

        // Mark primary OUT_OF_ORDER & remove backup -> empty alternatives honestly returned
        eqPrimary.setMaintenanceStatus(MaintenanceCondition.OUT_OF_ORDER);
        eqPrimary.setAvailabilityStatus(EquipmentAvailability.MAINTENANCE);
        equipmentRepository.saveAndFlush(eqPrimary);
        eqAlt.setActive(false);
        equipmentRepository.saveAndFlush(eqAlt);

        mockMvc.perform(get("/api/owner/booking-conflicts/" + c1.getId() + "/alternatives")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.availableTimeSlots").isEmpty())
                .andExpect(jsonPath("$.data.alternativeEquipment").isEmpty());
    }

    @Test
    void enforcesWaitlistResolutionNoAutoConfirmAndCrossOwnerIsolation() throws Exception {
        String s = suffix();
        RentalBusiness biz1 = createOwnerBusiness("WL1 " + s, "wl1-" + s + "@t.com");
        RentalBusiness biz2 = createOwnerBusiness("WL2 " + s, "wl2-" + s + "@t.com");
        FarmerProfile farmer = createFarmer("WLF " + s, "wlf-" + s + "@t.com");

        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz1).equipmentName("Sprayer " + s)
                .category(EquipmentCategory.SPRAYER).model("SP-1")
                .rentalPrice(new BigDecimal("600.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Yard").quantityTotal(1).quantityAvailable(1).active(true).build());

        Instant t0 = Instant.now().plus(5, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant t2 = t0.plus(2, ChronoUnit.HOURS);

        // Blocking booking occupies the waitlisted slot
        Booking blocking = saveBooking("BK-BLK-" + s, farmer, biz1, eq, 1, t0, t2, BookingStatus.APPROVED);
        ShortageAlert alert = shortageAlertRepository.saveAndFlush(ShortageAlert.builder()
                .ownerBusiness(biz1).equipment(eq).requestedCategory(EquipmentCategory.SPRAYER)
                .requiredDate(t0.atZone(ZoneOffset.UTC).toLocalDate())
                .requestedQuantity(1).availableQuantity(0).shortageStatus(ShortageStatus.OPEN).build());
        WaitlistEntry entry = waitlistEntryRepository.saveAndFlush(WaitlistEntry.builder()
                .shortageAlert(alert).farmer(farmer).ownerBusiness(biz1).equipment(eq)
                .requestedStartDateTime(t0).requestedEndDateTime(t2)
                .requestedQuantity(1).waitlistStatus(WaitlistStatus.WAITING).build());

        String o1Token = loginToken(biz1.getOwnerProfile().getUser().getEmail());
        String o2Token = loginToken(biz2.getOwnerProfile().getUser().getEmail());

        // Cross-owner isolation
        mockMvc.perform(post("/api/owner/waitlist/" + entry.getId() + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ResolveWaitlistRequest.builder()
                                .action(ResolveWaitlistRequest.WaitlistResolutionAction.NOTIFY).build())))
                .andExpect(status().isNotFound());

        // Convert while slot is occupied -> 409 Conflict (never auto-confirms unavailable booking!)
        mockMvc.perform(post("/api/owner/waitlist/" + entry.getId() + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ResolveWaitlistRequest.builder()
                                .action(ResolveWaitlistRequest.WaitlistResolutionAction.CONVERT_TO_PENDING).build())))
                .andExpect(status().isConflict());

        // Cancel blocking booking -> slot frees up -> convert creates strictly PENDING booking
        blocking.setBookingStatus(BookingStatus.CANCELLED);
        bookingRepository.saveAndFlush(blocking);

        MvcResult res = mockMvc.perform(post("/api/owner/waitlist/" + entry.getId() + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ResolveWaitlistRequest.builder()
                                .action(ResolveWaitlistRequest.WaitlistResolutionAction.CONVERT_TO_PENDING)
                                .notes("Slot opened").build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CONVERTED"))
                .andExpect(jsonPath("$.data.resolvedBookingId").isNotEmpty())
                .andReturn();

        UUID createdBookingId = UUID.fromString(
                objectMapper.readTree(res.getResponse().getContentAsString())
                        .get("data").get("resolvedBookingId").asText());
        assertThat(bookingRepository.findById(createdBookingId).orElseThrow().getBookingStatus())
                .isEqualTo(BookingStatus.PENDING);

        // Duplicate resolution blocked (409 Conflict)
        mockMvc.perform(post("/api/owner/waitlist/" + entry.getId() + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ResolveWaitlistRequest.builder()
                                .action(ResolveWaitlistRequest.WaitlistResolutionAction.CONVERT_TO_PENDING).build())))
                .andExpect(status().isConflict());
    }

    private Booking saveBooking(String ref, FarmerProfile farmer, RentalBusiness biz,
                                Equipment eq, int unit, Instant start, Instant end, BookingStatus status) {
        return bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference(ref).farmer(farmer).ownerBusiness(biz).equipment(eq)
                .assignedUnitNumber(unit).fieldLocationSnapshot("Field")
                .startDateTime(start).endDateTime(end)
                .durationHours(new BigDecimal("2.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("2000.00")).bookingStatus(status).build());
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
