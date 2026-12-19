package com.agrirent.owner;

import com.agrirent.common.enums.*;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.dto.request.owner.BusinessLocationRequest;
import com.agrirent.dto.request.owner.UpdateBusinessRequest;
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
class OwnerBusinessAnalyticsIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private UserRepository userRepository;
    @Autowired private FarmerProfileRepository farmerProfileRepository;
    @Autowired private OwnerProfileRepository ownerProfileRepository;
    @Autowired private RentalBusinessRepository rentalBusinessRepository;
    @Autowired private BusinessLocationRepository businessLocationRepository;
    @Autowired private EquipmentRepository equipmentRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private InvoiceRepository invoiceRepository;
    @Autowired private PaymentRepository paymentRepository;

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String phone() {
        return "93" + String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    }

    @Test
    void enforcesRoleApprovalBusinessUpdatesLocationsReferenceCheckAndZeroGps() throws Exception {
        String s = suffix();
        RentalBusiness biz1 = createOwnerBusiness("OB1 " + s, "ob1-" + s + "@t.com", ApprovalStatus.APPROVED, true);
        RentalBusiness biz2 = createOwnerBusiness("OB2 " + s, "ob2-" + s + "@t.com", ApprovalStatus.APPROVED, true);
        RentalBusiness unapproved = createOwnerBusiness("OBP " + s, "obp-" + s + "@t.com", ApprovalStatus.PENDING, false);
        User farmer = createUser("F " + s, "obf-" + s + "@t.com", UserRole.FARMER, AccountStatus.ACTIVE);

        String o1Token = loginToken(biz1.getOwnerProfile().getUser().getEmail());
        String o2Token = loginToken(biz2.getOwnerProfile().getUser().getEmail());
        String unapprovedToken = loginToken(unapproved.getOwnerProfile().getUser().getEmail());
        String farmerToken = loginToken(farmer.getEmail());

        // Role & approval enforcement
        mockMvc.perform(get("/api/owner/business")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/owner/business").header(HttpHeaders.AUTHORIZATION, "Bearer " + farmerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/owner/business").header(HttpHeaders.AUTHORIZATION, "Bearer " + unapprovedToken))
                .andExpect(status().isForbidden());

        // Update business (protected fields cannot be changed)
        mockMvc.perform(put("/api/owner/business")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(UpdateBusinessRequest.builder()
                                .businessName("Updated Agro " + s)
                                .businessAddress("Plot 42, Anand")
                                .serviceArea("Anand & Kheda")
                                .gstOrRegNumber("GST-" + s)
                                .build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.businessName").value("Updated Agro " + s))
                .andExpect(jsonPath("$.data.approvalStatus").value("APPROVED"))
                .andExpect(jsonPath("$.data.gpsConfigured").value(false))
                .andExpect(jsonPath("$.data.locationMode").value("TEXT_ONLY"));

        // Add location (text-only, primary)
        MvcResult locRes = mockMvc.perform(post("/api/owner/locations")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(BusinessLocationRequest.builder()
                                .locationName("Main Depot")
                                .village("Anand")
                                .district("Anand")
                                .state("Gujarat")
                                .addressDescription("Opposite Grain Market")
                                .primary(true)
                                .build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.primary").value(true))
                .andExpect(jsonPath("$.data.gpsConfigured").value(false))
                .andReturn();
        UUID locId = UUID.fromString(
                objectMapper.readTree(locRes.getResponse().getContentAsString()).get("data").get("id").asText());

        // Cross-owner delete blocked (404)
        mockMvc.perform(delete("/api/owner/locations/" + locId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o2Token))
                .andExpect(status().isNotFound());

        // Attach active equipment -> deleting location must fail with 409 Conflict
        BusinessLocation loc = businessLocationRepository.findById(locId).orElseThrow();
        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz1).businessLocation(loc)
                .equipmentName("Loc Tractor " + s).category(EquipmentCategory.TRACTOR).model("T1")
                .rentalPrice(new BigDecimal("1000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Main Depot").quantityTotal(1).quantityAvailable(1).active(true).build());

        mockMvc.perform(delete("/api/owner/locations/" + locId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isConflict());

        // Deactivate equipment -> soft-delete succeeds preserving DB row
        eq.setActive(false);
        equipmentRepository.saveAndFlush(eq);

        mockMvc.perform(delete("/api/owner/locations/" + locId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token))
                .andExpect(status().isOk());

        assertThat(businessLocationRepository.findById(locId).orElseThrow().getActive()).isFalse();
    }

    @Test
    void computesAccurateAnalyticsWithoutJoinDuplicationAndHandlesEmptyDatasets() throws Exception {
        String s = suffix();
        RentalBusiness emptyBiz = createOwnerBusiness("Empty " + s, "obe-" + s + "@t.com", ApprovalStatus.APPROVED, true);
        String emptyToken = loginToken(emptyBiz.getOwnerProfile().getUser().getEmail());

        // Empty dataset returns genuine zeros and empty arrays
        mockMvc.perform(get("/api/owner/analytics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + emptyToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.activeEquipmentCount").value(0))
                .andExpect(jsonPath("$.data.totalBookings").value(0))
                .andExpect(jsonPath("$.data.totalInvoicedAmount").value(0.00))
                .andExpect(jsonPath("$.data.totalPaymentsReceived").value(0.00))
                .andExpect(jsonPath("$.data.totalOutstandingBalance").value(0.00))
                .andExpect(jsonPath("$.data.monthlyRevenue").isEmpty())
                .andExpect(jsonPath("$.data.gpsConfigured").value(false));

        // Invalid date range rejected
        mockMvc.perform(get("/api/owner/analytics")
                        .param("fromDate", "2026-12-20")
                        .param("toDate", "2026-12-10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + emptyToken))
                .andExpect(status().isBadRequest());

        // Populated dataset: 1 invoice (2000.00) with 2 received payments (600.00 + 400.00 = 1000.00),
        // 1 FAILED payment (500.00, must be excluded), 1 CANCELLED invoice (999.00, must be excluded).
        RentalBusiness biz = createOwnerBusiness("Anz " + s, "oba-" + s + "@t.com", ApprovalStatus.APPROVED, true);
        RentalBusiness otherBiz = createOwnerBusiness("Oth " + s, "obo-" + s + "@t.com", ApprovalStatus.APPROVED, true);
        User farmerUser = createUser("AF " + s, "obaf-" + s + "@t.com", UserRole.FARMER, AccountStatus.ACTIVE);
        FarmerProfile farmer = farmerProfileRepository.saveAndFlush(
                FarmerProfile.builder().user(farmerUser).creditLimit(BigDecimal.ZERO).build());

        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz).equipmentName("Harvester " + s)
                .category(EquipmentCategory.HARVESTER).model("H1")
                .rentalPrice(new BigDecimal("1000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Depot").quantityTotal(1).quantityAvailable(1).active(true).build());
        Equipment otherEq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(otherBiz).equipmentName("Other " + s)
                .category(EquipmentCategory.TRACTOR).model("O1")
                .rentalPrice(new BigDecimal("500.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Other").quantityTotal(1).quantityAvailable(1).active(true).build());

        Instant start = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Booking b1 = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-A1-" + s).farmer(farmer).ownerBusiness(biz).equipment(eq)
                .fieldLocationSnapshot("F1").startDateTime(start).endDateTime(start.plus(2, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("2.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("2000.00")).bookingStatus(BookingStatus.COMPLETED).build());
        Booking b2 = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-A2-" + s).farmer(farmer).ownerBusiness(biz).equipment(eq)
                .fieldLocationSnapshot("F2").startDateTime(start.plus(1, ChronoUnit.DAYS))
                .endDateTime(start.plus(1, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("1.00")).landArea(new BigDecimal("1.00"))
                .estimatedCost(new BigDecimal("999.00")).bookingStatus(BookingStatus.CANCELLED).build());
        Booking bOther = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-AO-" + s).farmer(farmer).ownerBusiness(otherBiz).equipment(otherEq)
                .fieldLocationSnapshot("FO").startDateTime(start).endDateTime(start.plus(2, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("2.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("7777.00")).bookingStatus(BookingStatus.COMPLETED).build());

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        Invoice inv1 = invoiceRepository.saveAndFlush(Invoice.builder()
                .invoiceNumber("INV-A1-" + s).booking(b1).farmer(farmer).ownerBusiness(biz)
                .issueDate(today).dueDate(today.plusDays(7))
                .subtotal(new BigDecimal("2000.00")).extraCharges(BigDecimal.ZERO).taxAmount(BigDecimal.ZERO)
                .totalAmount(new BigDecimal("2000.00")).paidAmount(new BigDecimal("1000.00"))
                .outstandingBalance(new BigDecimal("1000.00")).invoiceStatus(InvoiceStatus.PARTIALLY_PAID).build());
        invoiceRepository.saveAndFlush(Invoice.builder()
                .invoiceNumber("INV-AC-" + s).booking(b2).farmer(farmer).ownerBusiness(biz)
                .issueDate(today).dueDate(today.plusDays(7))
                .subtotal(new BigDecimal("999.00")).extraCharges(BigDecimal.ZERO).taxAmount(BigDecimal.ZERO)
                .totalAmount(new BigDecimal("999.00")).paidAmount(BigDecimal.ZERO)
                .outstandingBalance(new BigDecimal("999.00")).invoiceStatus(InvoiceStatus.CANCELLED).build());
        Invoice invOther = invoiceRepository.saveAndFlush(Invoice.builder()
                .invoiceNumber("INV-AO-" + s).booking(bOther).farmer(farmer).ownerBusiness(otherBiz)
                .issueDate(today).dueDate(today.plusDays(7))
                .subtotal(new BigDecimal("7777.00")).extraCharges(BigDecimal.ZERO).taxAmount(BigDecimal.ZERO)
                .totalAmount(new BigDecimal("7777.00")).paidAmount(new BigDecimal("7777.00"))
                .outstandingBalance(BigDecimal.ZERO).invoiceStatus(InvoiceStatus.PAID).build());

        User ownerUser = biz.getOwnerProfile().getUser();
        paymentRepository.saveAndFlush(Payment.builder()
                .paymentReference("PAY-A1-" + s).invoice(inv1).booking(b1).farmer(farmer).ownerBusiness(biz)
                .amount(new BigDecimal("600.00")).paymentMethod(PaymentMethod.UPI)
                .paymentStatus(PaymentStatus.PARTIALLY_PAID).recordedByUser(ownerUser).paidAt(Instant.now()).build());
        paymentRepository.saveAndFlush(Payment.builder()
                .paymentReference("PAY-A2-" + s).invoice(inv1).booking(b1).farmer(farmer).ownerBusiness(biz)
                .amount(new BigDecimal("400.00")).paymentMethod(PaymentMethod.CASH)
                .paymentStatus(PaymentStatus.PAID).recordedByUser(ownerUser).paidAt(Instant.now()).build());
        paymentRepository.saveAndFlush(Payment.builder()
                .paymentReference("PAY-AF-" + s).invoice(inv1).booking(b1).farmer(farmer).ownerBusiness(biz)
                .amount(new BigDecimal("500.00")).paymentMethod(PaymentMethod.BANK_TRANSFER)
                .paymentStatus(PaymentStatus.FAILED).recordedByUser(ownerUser).build());
        paymentRepository.saveAndFlush(Payment.builder()
                .paymentReference("PAY-AO-" + s).invoice(invOther).booking(bOther).farmer(farmer).ownerBusiness(otherBiz)
                .amount(new BigDecimal("7777.00")).paymentMethod(PaymentMethod.UPI)
                .paymentStatus(PaymentStatus.PAID).recordedByUser(otherBiz.getOwnerProfile().getUser()).paidAt(Instant.now()).build());

        String token = loginToken(ownerUser.getEmail());
        mockMvc.perform(get("/api/owner/analytics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.activeEquipmentCount").value(1))
                .andExpect(jsonPath("$.data.totalBookings").value(2))
                .andExpect(jsonPath("$.data.invoiceCount").value(1))
                .andExpect(jsonPath("$.data.totalInvoicedAmount").value(2000.00))
                .andExpect(jsonPath("$.data.paymentCount").value(2))
                .andExpect(jsonPath("$.data.totalPaymentsReceived").value(1000.00))
                .andExpect(jsonPath("$.data.totalOutstandingBalance").value(1000.00));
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
