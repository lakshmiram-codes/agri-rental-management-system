package com.agrirent.farmer;

import com.agrirent.common.enums.*;
import com.agrirent.common.exception.ResourceNotFoundException;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.dto.request.farmer.FarmerFieldRequest;
import com.agrirent.dto.request.farmer.UpdateFarmerProfileRequest;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.agrirent.service.FarmerService;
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
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FarmerIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private FarmerService farmerService;
    @Autowired private UserRepository userRepository;
    @Autowired private FarmerProfileRepository farmerProfileRepository;
    @Autowired private FarmerFieldRepository farmerFieldRepository;
    @Autowired private OwnerProfileRepository ownerProfileRepository;
    @Autowired private RentalBusinessRepository rentalBusinessRepository;
    @Autowired private EquipmentRepository equipmentRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private InvoiceRepository invoiceRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private CreditRecordRepository creditRecordRepository;

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String phone() {
        return "97" + String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    }

    @Test
    void enforcesRoleAuthorizationAndRejectsUnauthenticatedAccess() throws Exception {
        // Unauthenticated
        mockMvc.perform(get("/api/farmers/me"))
                .andExpect(status().isUnauthorized());

        String s = suffix();
        User op = createUser("Op " + s, "op-" + s + "@t.com", UserRole.OPERATOR, AccountStatus.ACTIVE);
        User owner = createUser("Own " + s, "own-" + s + "@t.com", UserRole.OWNER, AccountStatus.ACTIVE);
        User admin = createUser("Adm " + s, "adm-" + s + "@t.com", UserRole.ADMIN, AccountStatus.ACTIVE);

        for (User u : new User[]{op, owner, admin}) {
            String token = loginToken(u.getEmail());
            mockMvc.perform(get("/api/farmers/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/farmers/me/fields").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/farmers/me/bookings").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void supportsProfileAndFieldCrudValidationSoftDeleteAndCrossFarmerIsolation() throws Exception {
        String s = suffix();
        FarmerProfile farmer1 = createFarmer("Farmer One", "f1-" + s + "@t.com", new BigDecimal("50000.00"));
        FarmerProfile farmer2 = createFarmer("Farmer Two", "f2-" + s + "@t.com", new BigDecimal("30000.00"));
        String token1 = loginToken(farmer1.getUser().getEmail());
        String token2 = loginToken(farmer2.getUser().getEmail());

        // Update farmer 1 profile
        mockMvc.perform(put("/api/farmers/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(UpdateFarmerProfileRequest.builder()
                                .fullName("Farmer One Updated")
                                .village("Anand")
                                .district("Anand")
                                .state("Gujarat")
                                .build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullName").value("Farmer One Updated"))
                .andExpect(jsonPath("$.data.creditLimit").value(50000.00))
                .andExpect(jsonPath("$.data.pendingCredit").value(0));

        // Bean validation failure (blank name & negative land area)
        mockMvc.perform(post("/api/farmers/me/fields")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(FarmerFieldRequest.builder()
                                .fieldName("")
                                .village("")
                                .district("Anand")
                                .landArea(new BigDecimal("-2.00"))
                                .build())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fieldName").exists())
                .andExpect(jsonPath("$.errors.village").exists())
                .andExpect(jsonPath("$.errors.landArea").exists());

        // Create field for farmer 1
        MvcResult createRes = mockMvc.perform(post("/api/farmers/me/fields")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(FarmerFieldRequest.builder()
                                .fieldName("East Plot")
                                .village("Anand")
                                .district("Anand")
                                .landArea(new BigDecimal("4.25"))
                                .areaUnit("acre")
                                .cropType("Wheat")
                                .build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.areaUnit").value("ACRE"))
                .andExpect(jsonPath("$.data.active").value(true))
                .andReturn();
        UUID fieldId = UUID.fromString(
                objectMapper.readTree(createRes.getResponse().getContentAsString()).get("data").get("id").asText());

        // Cross-farmer isolation: farmer 2 cannot read, update, or delete farmer 1's field
        mockMvc.perform(get("/api/farmers/me/fields/" + fieldId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token2))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/farmers/me/fields/" + fieldId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(FarmerFieldRequest.builder()
                                .fieldName("Hijack").village("X").district("Y")
                                .landArea(new BigDecimal("1.00")).build())))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/farmers/me/fields/" + fieldId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token2))
                .andExpect(status().isNotFound());

        // Update farmer 1 field
        mockMvc.perform(put("/api/farmers/me/fields/" + fieldId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(FarmerFieldRequest.builder()
                                .fieldName("East Plot North")
                                .village("Anand")
                                .district("Anand")
                                .landArea(new BigDecimal("5.00"))
                                .build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fieldName").value("East Plot North"));

        // Soft-delete field -> active=false, excluded from listings and booking eligibility guard
        mockMvc.perform(delete("/api/farmers/me/fields/" + fieldId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1))
                .andExpect(status().isOk());

        FarmerField softDeleted = farmerFieldRepository.findById(fieldId).orElseThrow();
        assertThat(softDeleted.getActive()).isFalse();

        mockMvc.perform(get("/api/farmers/me/fields")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());

        assertThatThrownBy(() -> farmerService.requireActiveFieldForFarmer(farmer1.getId(), fieldId))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void computesCreditExposureAndIsolatesBookingsInvoicesAndPayments() throws Exception {
        String s = suffix();
        FarmerProfile f1 = createFarmer("Credit F1", "cf1-" + s + "@t.com", new BigDecimal("20000.00"));
        FarmerProfile f2 = createFarmer("Credit F2", "cf2-" + s + "@t.com", new BigDecimal("20000.00"));
        User ownerUser = createUser("Owner " + s, "co-" + s + "@t.com", UserRole.OWNER, AccountStatus.ACTIVE);
        OwnerProfile ownerProfile = ownerProfileRepository.saveAndFlush(OwnerProfile.builder()
                .user(ownerUser).approvalStatus(ApprovalStatus.APPROVED).build());
        RentalBusiness business = rentalBusinessRepository.saveAndFlush(RentalBusiness.builder()
                .ownerProfile(ownerProfile).businessName("Biz " + s)
                .businessAddress("Road 1").serviceArea("Anand").active(true).build());
        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(business).equipmentName("Tractor " + s)
                .category(EquipmentCategory.TRACTOR).model("M1")
                .rentalPrice(new BigDecimal("1000.00")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Yard").quantityTotal(1).quantityAvailable(1).build());

        Instant start = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Booking b1 = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-F1-" + s).farmer(f1).ownerBusiness(business).equipment(eq)
                .fieldLocationSnapshot("F1 Field").startDateTime(start).endDateTime(start.plus(2, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("2.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("2000.00")).bookingStatus(BookingStatus.COMPLETED).build());
        Booking b1Settled = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-F1S-" + s).farmer(f1).ownerBusiness(business).equipment(eq)
                .fieldLocationSnapshot("F1 Field").startDateTime(start.plus(1, ChronoUnit.DAYS))
                .endDateTime(start.plus(1, ChronoUnit.DAYS).plus(2, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("2.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("1000.00")).bookingStatus(BookingStatus.COMPLETED).build());
        Booking b2 = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-F2-" + s).farmer(f2).ownerBusiness(business).equipment(eq)
                .fieldLocationSnapshot("F2 Field").startDateTime(start.plus(2, ChronoUnit.DAYS))
                .endDateTime(start.plus(2, ChronoUnit.DAYS).plus(2, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("2.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("3000.00")).bookingStatus(BookingStatus.COMPLETED).build());

        Invoice inv1 = invoiceRepository.saveAndFlush(Invoice.builder()
                .invoiceNumber("INV-F1-" + s).booking(b1).farmer(f1).ownerBusiness(business)
                .issueDate(LocalDate.now()).dueDate(LocalDate.now().plusDays(10))
                .subtotal(new BigDecimal("2000.00")).extraCharges(BigDecimal.ZERO).taxAmount(BigDecimal.ZERO)
                .totalAmount(new BigDecimal("2000.00")).paidAmount(new BigDecimal("500.00"))
                .outstandingBalance(new BigDecimal("1500.00")).invoiceStatus(InvoiceStatus.PARTIALLY_PAID).build());
        Invoice inv1Settled = invoiceRepository.saveAndFlush(Invoice.builder()
                .invoiceNumber("INV-F1S-" + s).booking(b1Settled).farmer(f1).ownerBusiness(business)
                .issueDate(LocalDate.now()).dueDate(LocalDate.now().plusDays(10))
                .subtotal(new BigDecimal("1000.00")).extraCharges(BigDecimal.ZERO).taxAmount(BigDecimal.ZERO)
                .totalAmount(new BigDecimal("1000.00")).paidAmount(new BigDecimal("1000.00"))
                .outstandingBalance(BigDecimal.ZERO).invoiceStatus(InvoiceStatus.PAID).build());
        Invoice inv2 = invoiceRepository.saveAndFlush(Invoice.builder()
                .invoiceNumber("INV-F2-" + s).booking(b2).farmer(f2).ownerBusiness(business)
                .issueDate(LocalDate.now()).dueDate(LocalDate.now().plusDays(10))
                .subtotal(new BigDecimal("3000.00")).extraCharges(BigDecimal.ZERO).taxAmount(BigDecimal.ZERO)
                .totalAmount(new BigDecimal("3000.00")).paidAmount(BigDecimal.ZERO)
                .outstandingBalance(new BigDecimal("3000.00")).invoiceStatus(InvoiceStatus.ISSUED).build());

        paymentRepository.saveAndFlush(Payment.builder()
                .paymentReference("PAY-F1-" + s).invoice(inv1).booking(b1).farmer(f1).ownerBusiness(business)
                .amount(new BigDecimal("500.00")).paymentMethod(PaymentMethod.UPI).paymentStatus(PaymentStatus.PAID)
                .recordedByUser(ownerUser).paidAt(Instant.now()).build());
        paymentRepository.saveAndFlush(Payment.builder()
                .paymentReference("PAY-F2-" + s).invoice(inv2).booking(b2).farmer(f2).ownerBusiness(business)
                .amount(new BigDecimal("300.00")).paymentMethod(PaymentMethod.CASH).paymentStatus(PaymentStatus.PAID)
                .recordedByUser(ownerUser).paidAt(Instant.now()).build());

        // Active credit record (1500.00) + settled credit record (0.00) + other farmer's credit (3000.00)
        creditRecordRepository.saveAndFlush(CreditRecord.builder()
                .invoice(inv1).farmer(f1).ownerBusiness(business)
                .totalAmount(new BigDecimal("2000.00")).settledAmount(new BigDecimal("500.00"))
                .outstandingAmount(new BigDecimal("1500.00")).dueDate(LocalDate.now().plusDays(10))
                .creditStatus(CreditStatus.PARTIALLY_SETTLED).build());
        creditRecordRepository.saveAndFlush(CreditRecord.builder()
                .invoice(inv1Settled).farmer(f1).ownerBusiness(business)
                .totalAmount(new BigDecimal("1000.00")).settledAmount(new BigDecimal("1000.00"))
                .outstandingAmount(BigDecimal.ZERO).dueDate(LocalDate.now().plusDays(10))
                .creditStatus(CreditStatus.SETTLED).build());
        creditRecordRepository.saveAndFlush(CreditRecord.builder()
                .invoice(inv2).farmer(f2).ownerBusiness(business)
                .totalAmount(new BigDecimal("3000.00")).settledAmount(BigDecimal.ZERO)
                .outstandingAmount(new BigDecimal("3000.00")).dueDate(LocalDate.now().plusDays(10))
                .creditStatus(CreditStatus.OPEN).build());

        String token1 = loginToken(f1.getUser().getEmail());

        // Credit exposure is strictly computed for f1 = 1500.00 (excludes f2 and settled records)
        mockMvc.perform(get("/api/farmers/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.pendingCredit").value(1500.00));

        // Paginated bookings, invoices, payments contain ONLY f1's records
        mockMvc.perform(get("/api/farmers/me/bookings?page=0&size=1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.pageSize").value(1))
                .andExpect(jsonPath("$.data.totalPages").value(2))
                .andExpect(jsonPath("$.data.items.length()").value(1));

        mockMvc.perform(get("/api/farmers/me/invoices?page=0&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2));

        mockMvc.perform(get("/api/farmers/me/payments?page=0&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.items[0].paymentReference").value("PAY-F1-" + s));
    }

    private User createUser(String name, String email, UserRole role, AccountStatus status) {
        return userRepository.saveAndFlush(User.builder()
                .fullName(name).email(email).phone(phone())
                .passwordHash(passwordEncoder.encode("Pass12345!"))
                .role(role).accountStatus(status).build());
    }

    private FarmerProfile createFarmer(String name, String email, BigDecimal creditLimit) {
        User user = createUser(name, email, UserRole.FARMER, AccountStatus.ACTIVE);
        return farmerProfileRepository.saveAndFlush(FarmerProfile.builder()
                .user(user).creditLimit(creditLimit).build());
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
