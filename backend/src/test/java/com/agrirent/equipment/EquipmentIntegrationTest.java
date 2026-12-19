package com.agrirent.equipment;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.BadRequestException;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.dto.request.equipment.EquipmentRequest;
import com.agrirent.dto.request.equipment.UpdateEquipmentAvailabilityRequest;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.agrirent.service.EquipmentService;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EquipmentIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private EquipmentService equipmentService;
    @Autowired private UserRepository userRepository;
    @Autowired private FarmerProfileRepository farmerProfileRepository;
    @Autowired private OwnerProfileRepository ownerProfileRepository;
    @Autowired private RentalBusinessRepository rentalBusinessRepository;
    @Autowired private EquipmentRepository equipmentRepository;
    @Autowired private BookingRepository bookingRepository;

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String phone() {
        return "96" + String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    }

    @Test
    void marketplaceFiltersSortsPaginatesAndHidesIneligibleEquipment() throws Exception {
        String s = suffix();
        String tag = "MKTAG" + s;
        RentalBusiness approvedBiz = createOwnerBusiness("Approved " + s, "oa-" + s + "@t.com", ApprovalStatus.APPROVED, true);
        RentalBusiness pendingBiz = createOwnerBusiness("Pending " + s, "op-" + s + "@t.com", ApprovalStatus.PENDING, false);

        Equipment cheapTractor = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(approvedBiz).equipmentName("Alpha Tractor " + tag)
                .category(EquipmentCategory.TRACTOR).model("A-45")
                .rentalPrice(new BigDecimal("800.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Anand Depot").quantityTotal(2).quantityAvailable(2).active(true).build());

        Equipment priceyTractor = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(approvedBiz).equipmentName("Zeta Tractor " + tag)
                .category(EquipmentCategory.TRACTOR).model("Z-75")
                .rentalPrice(new BigDecimal("1800.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Surat Yard").quantityTotal(1).quantityAvailable(1).active(true).build());

        // Hidden: pending owner business
        Equipment hiddenPending = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(pendingBiz).equipmentName("Pending Tractor " + tag)
                .category(EquipmentCategory.TRACTOR).model("P-50")
                .rentalPrice(new BigDecimal("500.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Anand Depot").quantityTotal(1).quantityAvailable(1).active(true).build());

        // Hidden: soft-deleted
        Equipment hiddenDeleted = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(approvedBiz).equipmentName("Deleted Tractor " + tag)
                .category(EquipmentCategory.TRACTOR).model("D-50")
                .rentalPrice(new BigDecimal("600.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Anand Depot").quantityTotal(1).quantityAvailable(0).active(false).build());

        // Public categories
        mockMvc.perform(get("/api/equipment/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].code").value("TRACTOR"));

        // Search returns ONLY 2 eligible listings, sorted price_asc, honest zero-GPS flags
        mockMvc.perform(get("/api/equipment")
                        .param("search", tag)
                        .param("category", "Tractor")
                        .param("sortBy", "price_asc")
                        .param("page", "0")
                        .param("size", "500"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.pageSize").value(100))
                .andExpect(jsonPath("$.data.items[0].id").value(cheapTractor.getId().toString()))
                .andExpect(jsonPath("$.data.items[1].id").value(priceyTractor.getId().toString()))
                .andExpect(jsonPath("$.data.items[0].gpsConfigured").value(false))
                .andExpect(jsonPath("$.data.items[0].locationMode").value("TEXT_ONLY"));

        // Location + price range filter
        mockMvc.perform(get("/api/equipment")
                        .param("search", tag)
                        .param("location", "Surat")
                        .param("minPrice", "1000")
                        .param("maxPrice", "2000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.items[0].id").value(priceyTractor.getId().toString()));

        // Invalid sortBy rejected
        mockMvc.perform(get("/api/equipment").param("sortBy", "dropTable;"))
                .andExpect(status().isBadRequest());

        // Direct GET on pending or soft-deleted returns 404
        mockMvc.perform(get("/api/equipment/" + hiddenPending.getId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/equipment/" + hiddenDeleted.getId())).andExpect(status().isNotFound());
    }

    @Test
    void calculatesRealAvailabilityFromUnitsAndActiveBookings() throws Exception {
        String s = suffix();
        RentalBusiness biz = createOwnerBusiness("Avail Biz " + s, "av-" + s + "@t.com", ApprovalStatus.APPROVED, true);
        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz).equipmentName("Harvester " + s)
                .category(EquipmentCategory.HARVESTER).model("H-2")
                .rentalPrice(new BigDecimal("2200.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Vadodara").quantityTotal(2).quantityAvailable(2).active(true).build());

        User farmerUser = createUser("F " + s, "fav-" + s + "@t.com", UserRole.FARMER, AccountStatus.ACTIVE);
        FarmerProfile farmer = farmerProfileRepository.saveAndFlush(
                FarmerProfile.builder().user(farmerUser).creditLimit(BigDecimal.ZERO).build());

        Instant t0 = Instant.now().plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant t2 = t0.plus(2, ChronoUnit.HOURS);
        Instant t4 = t0.plus(4, ChronoUnit.HOURS);

        // Active booking occupies unit 1 for [t0, t2)
        bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-AV-" + s).farmer(farmer).ownerBusiness(biz).equipment(eq)
                .assignedUnitNumber(1).fieldLocationSnapshot("Field")
                .startDateTime(t0).endDateTime(t2)
                .durationHours(new BigDecimal("2.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("4400.00")).bookingStatus(BookingStatus.APPROVED).build());

        // Overlapping window [t0, t2): 1 occupied, 1 available (unit 2)
        mockMvc.perform(get("/api/equipment/" + eq.getId() + "/availability")
                        .param("startDateTime", t0.toString())
                        .param("endDateTime", t2.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalUnits").value(2))
                .andExpect(jsonPath("$.data.occupiedUnits").value(1))
                .andExpect(jsonPath("$.data.availableUnits").value(1))
                .andExpect(jsonPath("$.data.occupiedUnitNumbers[0]").value(1))
                .andExpect(jsonPath("$.data.availableUnitNumbers[0]").value(2))
                .andExpect(jsonPath("$.data.bookable").value(true))
                .andExpect(jsonPath("$.data.reservationGuarantee").value(false))
                .andExpect(jsonPath("$.data.gpsConfigured").value(false))
                .andExpect(jsonPath("$.data.distanceStatus").value("UNAVAILABLE_NO_GPS_CONFIGURED"));

        // Back-to-back window [t2, t4): both units free
        mockMvc.perform(get("/api/equipment/" + eq.getId() + "/availability")
                        .param("startDateTime", t2.toString())
                        .param("endDateTime", t4.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.occupiedUnits").value(0))
                .andExpect(jsonPath("$.data.availableUnits").value(2));
    }

    @Test
    void enforcesOwnerRbacApprovalCrossOwnerIsolationValidationAndSoftDelete() throws Exception {
        String s = suffix();
        RentalBusiness biz1 = createOwnerBusiness("Owner1 " + s, "o1-" + s + "@t.com", ApprovalStatus.APPROVED, true);
        RentalBusiness biz2 = createOwnerBusiness("Owner2 " + s, "o2-" + s + "@t.com", ApprovalStatus.APPROVED, true);
        // Unapproved owner whose user is temporarily ACTIVE still cannot access owner equipment endpoints
        RentalBusiness unapprovedBiz = createOwnerBusiness("OwnerP " + s, "oup-" + s + "@t.com", ApprovalStatus.PENDING, false);
        User farmer = createUser("Farmer " + s, "fr-" + s + "@t.com", UserRole.FARMER, AccountStatus.ACTIVE);

        String owner1Token = loginToken(biz1.getOwnerProfile().getUser().getEmail());
        String owner2Token = loginToken(biz2.getOwnerProfile().getUser().getEmail());
        String unapprovedToken = loginToken(unapprovedBiz.getOwnerProfile().getUser().getEmail());
        String farmerToken = loginToken(farmer.getEmail());

        // Unauthenticated -> 401; Farmer -> 403; Unapproved owner -> 403
        mockMvc.perform(get("/api/owner/equipment")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/owner/equipment").header(HttpHeaders.AUTHORIZATION, "Bearer " + farmerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/owner/equipment").header(HttpHeaders.AUTHORIZATION, "Bearer " + unapprovedToken))
                .andExpect(status().isForbidden());

        // Invalid price & quantity validation -> 400
        mockMvc.perform(post("/api/owner/equipment")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + owner1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(EquipmentRequest.builder()
                                .name("Bad Machine").category(EquipmentCategory.TRACTOR).model("X")
                                .rentalPrice(new BigDecimal("0.00")).pricingUnit(PricingUnit.PER_HOUR)
                                .location("Yard").quantityTotal(0).build())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.rentalPrice").exists())
                .andExpect(jsonPath("$.errors.quantityTotal").exists());

        // Create equipment as Owner 1
        MvcResult createRes = mockMvc.perform(post("/api/owner/equipment")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + owner1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(EquipmentRequest.builder()
                                .name("Rotavator Pro " + s).category(EquipmentCategory.ROTAVATOR).model("R-10")
                                .rentalPrice(new BigDecimal("950.00")).pricingUnit(PricingUnit.PER_HOUR)
                                .location("Anand Depot").quantityTotal(2).build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.quantityTotal").value(2))
                .andExpect(jsonPath("$.data.quantityAvailable").value(2))
                .andReturn();
        UUID eqId = UUID.fromString(
                objectMapper.readTree(createRes.getResponse().getContentAsString()).get("data").get("id").asText());

        // Cross-owner isolation: Owner 2 cannot read, update, patch availability, or delete Owner 1's equipment
        mockMvc.perform(get("/api/owner/equipment/" + eqId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + owner2Token))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/owner/equipment/" + eqId + "/availability")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + owner2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateEquipmentAvailabilityRequest(EquipmentAvailability.MAINTENANCE, 0))))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/owner/equipment/" + eqId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + owner2Token))
                .andExpect(status().isNotFound());

        // Active booking on unit 2 blocks reducing quantityTotal to 1 (409 Conflict)
        FarmerProfile fp = farmerProfileRepository.saveAndFlush(
                FarmerProfile.builder().user(farmer).creditLimit(BigDecimal.ZERO).build());
        Equipment savedEq = equipmentRepository.findById(eqId).orElseThrow();
        Instant start = Instant.now().plus(3, ChronoUnit.DAYS);
        bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-EQ-" + s).farmer(fp).ownerBusiness(biz1).equipment(savedEq)
                .assignedUnitNumber(2).fieldLocationSnapshot("Field")
                .startDateTime(start).endDateTime(start.plus(3, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("3.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("2850.00")).bookingStatus(BookingStatus.SCHEDULED).build());

        mockMvc.perform(put("/api/owner/equipment/" + eqId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + owner1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(EquipmentRequest.builder()
                                .name("Rotavator Pro " + s).category(EquipmentCategory.ROTAVATOR).model("R-10")
                                .rentalPrice(new BigDecimal("950.00")).pricingUnit(PricingUnit.PER_HOUR)
                                .location("Anand Depot").quantityTotal(1).build())))
                .andExpect(status().isConflict());

        // Soft delete succeeds, preserves historical record, blocks booking guard
        mockMvc.perform(delete("/api/owner/equipment/" + eqId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + owner1Token))
                .andExpect(status().isOk());

        Equipment deleted = equipmentRepository.findById(eqId).orElseThrow();
        assertThat(deleted.getActive()).isFalse();
        assertThat(deleted.getAvailabilityStatus()).isEqualTo(EquipmentAvailability.UNAVAILABLE);
        assertThatThrownBy(() -> equipmentService.requireBookableEquipmentForUpdate(eqId))
                .isInstanceOf(BadRequestException.class);
    }

    private RentalBusiness createOwnerBusiness(String name, String email, ApprovalStatus approval, boolean bizActive) {
        User u = createUser(name, email, UserRole.OWNER, AccountStatus.ACTIVE);
        OwnerProfile op = ownerProfileRepository.saveAndFlush(
                OwnerProfile.builder().user(u).approvalStatus(approval).build());
        return rentalBusinessRepository.saveAndFlush(RentalBusiness.builder()
                .ownerProfile(op).businessName("Biz " + name)
                .businessAddress("Main Road").serviceArea("Gujarat").active(bizActive).build());
    }

    private User createUser(String name, String email, UserRole role, AccountStatus status) {
        return userRepository.saveAndFlush(User.builder()
                .fullName(name).email(email).phone(phone())
                .passwordHash(passwordEncoder.encode("Pass12345!"))
                .role(role).accountStatus(status).build());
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
