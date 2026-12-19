package com.agrirent.billing;

import com.agrirent.common.enums.*;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.dto.request.billing.CreateInvoiceRequest;
import com.agrirent.dto.request.billing.InvoiceItemRequest;
import com.agrirent.dto.request.billing.RecordPaymentRequest;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.agrirent.security.UserPrincipal;
import com.agrirent.service.BillingService;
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
class BillingIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private BillingService billingService;
    @Autowired private UserRepository userRepository;
    @Autowired private FarmerProfileRepository farmerProfileRepository;
    @Autowired private OwnerProfileRepository ownerProfileRepository;
    @Autowired private RentalBusinessRepository rentalBusinessRepository;
    @Autowired private EquipmentRepository equipmentRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private InvoiceRepository invoiceRepository;
    @Autowired private CreditRecordRepository creditRecordRepository;

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String phone() {
        return "90" + String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    }

    @Test
    void computesTotalsSettlesPartialAndFullPaymentsTracksCreditAndEnforcesStrictRbac() throws Exception {
        String s = suffix();
        RentalBusiness biz1 = createOwnerBusiness("BB1 " + s, "bb1-" + s + "@t.com");
        RentalBusiness biz2 = createOwnerBusiness("BB2 " + s, "bb2-" + s + "@t.com");
        FarmerProfile f1 = createFarmer("BF1 " + s, "bf1-" + s + "@t.com");
        FarmerProfile f2 = createFarmer("BF2 " + s, "bf2-" + s + "@t.com");
        User admin = createUser("BA " + s, "ba-" + s + "@t.com", UserRole.ADMIN);
        User operator = createUser("BO " + s, "bo-" + s + "@t.com", UserRole.OPERATOR);

        Equipment eq = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(biz1).equipmentName("Tractor " + s)
                .category(EquipmentCategory.TRACTOR).model("T-55")
                .rentalPrice(new BigDecimal("450.50")).pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Anand").quantityTotal(1).quantityAvailable(1).active(true).build());

        Instant start = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Booking pendingBooking = saveBooking("BK-P-" + s, f1, biz1, eq, start, BookingStatus.PENDING);
        Booking completedBooking = saveBooking("BK-C-" + s, f1, biz1, eq, start.plus(1, ChronoUnit.DAYS), BookingStatus.COMPLETED);

        String o1Token = loginToken(biz1.getOwnerProfile().getUser().getEmail());
        String o2Token = loginToken(biz2.getOwnerProfile().getUser().getEmail());
        String f1Token = loginToken(f1.getUser().getEmail());
        String f2Token = loginToken(f2.getUser().getEmail());
        String adminToken = loginToken(admin.getEmail());
        String opToken = loginToken(operator.getEmail());

        // Cannot invoice PENDING booking (409)
        CreateInvoiceRequest pendingReq = CreateInvoiceRequest.builder()
                .bookingId(pendingBooking.getId())
                .lineItems(List.of(InvoiceItemRequest.builder()
                        .description("Work").quantity(new BigDecimal("2.00"))
                        .unit("HOUR").unitPrice(new BigDecimal("450.50")).build()))
                .build();
        mockMvc.perform(post("/api/invoices")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(pendingReq)))
                .andExpect(status().isConflict());

        // Create invoice with exact BigDecimal math:
        // Item 1: 3.50 * 450.50 = 1576.75; Item 2: 1.00 * 100.00 = 100.00 -> subtotal = 1676.75
        // extraCharges = 50.00, taxAmount = 100.25 -> totalAmount = 1827.00
        LocalDate today = LocalDate.now();
        CreateInvoiceRequest createReq = CreateInvoiceRequest.builder()
                .bookingId(completedBooking.getId())
                .issueDate(today)
                .dueDate(today.plusDays(14))
                .lineItems(List.of(
                        InvoiceItemRequest.builder().description("Tractor Rental")
                                .quantity(new BigDecimal("3.50")).unit("HOUR").unitPrice(new BigDecimal("450.50")).build(),
                        InvoiceItemRequest.builder().description("Operator Charge")
                                .quantity(new BigDecimal("1.00")).unit("JOB").unitPrice(new BigDecimal("100.00")).build()))
                .extraCharges(new BigDecimal("50.00"))
                .taxAmount(new BigDecimal("100.25"))
                .createCreditRecord(true)
                .build();

        MvcResult invRes = mockMvc.perform(post("/api/invoices")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.subtotal").value(1676.75))
                .andExpect(jsonPath("$.data.totalAmount").value(1827.00))
                .andExpect(jsonPath("$.data.paidAmount").value(0.00))
                .andExpect(jsonPath("$.data.outstandingBalance").value(1827.00))
                .andExpect(jsonPath("$.data.status").value("ISSUED"))
                .andExpect(jsonPath("$.data.paymentMode").value("TRACKING_ONLY_NO_GATEWAY"))
                .andReturn();
        UUID invoiceId = UUID.fromString(
                objectMapper.readTree(invRes.getResponse().getContentAsString()).get("data").get("id").asText());

        // Duplicate invoice for same booking rejected (409)
        mockMvc.perform(post("/api/invoices")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isConflict());

        // RBAC isolation: ADMIN & OPERATOR strictly DENIED (403); cross-owner & cross-farmer 404
        for (String blocked : new String[]{adminToken, opToken}) {
            mockMvc.perform(get("/api/owner/invoices").header(HttpHeaders.AUTHORIZATION, "Bearer " + blocked))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/invoices/" + invoiceId).header(HttpHeaders.AUTHORIZATION, "Bearer " + blocked))
                    .andExpect(status().isForbidden());
        }
        mockMvc.perform(get("/api/invoices/" + invoiceId).header(HttpHeaders.AUTHORIZATION, "Bearer " + o2Token))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/invoices/" + invoiceId).header(HttpHeaders.AUTHORIZATION, "Bearer " + f2Token))
                .andExpect(status().isNotFound());
        // Owning farmer can VIEW, cannot WRITE (403)
        mockMvc.perform(get("/api/invoices/" + invoiceId).header(HttpHeaders.AUTHORIZATION, "Bearer " + f1Token))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/payments/record")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + f1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(RecordPaymentRequest.builder()
                                .invoiceId(invoiceId).amount(new BigDecimal("100.00")).method(PaymentMethod.CASH).build())))
                .andExpect(status().isForbidden());

        // Record zero amount -> 400; overpayment -> 409
        mockMvc.perform(post("/api/payments/record")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(RecordPaymentRequest.builder()
                                .invoiceId(invoiceId).amount(BigDecimal.ZERO).method(PaymentMethod.CASH).build())))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/payments/record")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(RecordPaymentRequest.builder()
                                .invoiceId(invoiceId).amount(new BigDecimal("2000.00")).method(PaymentMethod.CASH).build())))
                .andExpect(status().isConflict());

        // Partial payment (827.00) with explicit external reference
        MvcResult payRes = mockMvc.perform(post("/api/payments/record")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(RecordPaymentRequest.builder()
                                .invoiceId(invoiceId)
                                .amount(new BigDecimal("827.00"))
                                .method(PaymentMethod.UPI)
                                .paymentReference("PAY-REF-" + s)
                                .externalReference("EXT-UTR-" + s)
                                .build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PARTIALLY_PAID"))
                .andExpect(jsonPath("$.data.trackingMode").value("MANUAL_TRACKING_ONLY_NO_GATEWAY"))
                .andReturn();
        UUID paymentId = UUID.fromString(
                objectMapper.readTree(payRes.getResponse().getContentAsString()).get("data").get("id").asText());

        // Duplicate paymentReference AND duplicate externalReference rejected (409)
        mockMvc.perform(post("/api/payments/record")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(RecordPaymentRequest.builder()
                                .invoiceId(invoiceId).amount(new BigDecimal("100.00"))
                                .method(PaymentMethod.UPI).paymentReference("PAY-REF-" + s).build())))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/payments/record")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + o1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(RecordPaymentRequest.builder()
                                .invoiceId(invoiceId).amount(new BigDecimal("100.00"))
                                .method(PaymentMethod.UPI).externalReference("EXT-UTR-" + s).build())))
                .andExpect(status().isConflict());

        // ADMIN & OPERATOR denied on payment GET too
        mockMvc.perform(get("/api/payments/" + paymentId).header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // Check partial credit settlement
        CreditRecord partialCredit = creditRecordRepository.findByInvoiceId(invoiceId).orElseThrow();
        assertThat(partialCredit.getSettledAmount()).isEqualByComparingTo("827.00");
        assertThat(partialCredit.getOutstandingAmount()).isEqualByComparingTo("1000.00");
        assertThat(partialCredit.getCreditStatus()).isEqualTo(CreditStatus.PARTIALLY_SETTLED);

        // Concurrent overpayment race: two threads submit remaining 1000.00 simultaneously -> strictly 1 succeeds!
        UserPrincipal ownerPrincipal = new UserPrincipal(biz1.getOwnerProfile().getUser());
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger succeeded = new AtomicInteger(0);
        AtomicInteger rejected = new AtomicInteger(0);

        Runnable submit = () -> {
            ready.countDown();
            try {
                go.await();
                billingService.recordPayment(ownerPrincipal, RecordPaymentRequest.builder()
                        .invoiceId(invoiceId)
                        .amount(new BigDecimal("1000.00"))
                        .method(PaymentMethod.BANK_TRANSFER)
                        .build());
                succeeded.incrementAndGet();
            } catch (Exception ex) {
                rejected.incrementAndGet();
            }
        };

        Future<?> fA = executor.submit(submit);
        Future<?> fB = executor.submit(submit);
        ready.await(5, TimeUnit.SECONDS);
        go.countDown();
        fA.get(15, TimeUnit.SECONDS);
        fB.get(15, TimeUnit.SECONDS);
        executor.shutdown();

        assertThat(succeeded.get()).isEqualTo(1);
        assertThat(rejected.get()).isEqualTo(1);

        // Invoice & CreditRecord both fully settled
        Invoice finalInv = invoiceRepository.findById(invoiceId).orElseThrow();
        assertThat(finalInv.getInvoiceStatus()).isEqualTo(InvoiceStatus.PAID);
        assertThat(finalInv.getPaidAmount()).isEqualByComparingTo("1827.00");
        assertThat(finalInv.getOutstandingBalance()).isEqualByComparingTo("0.00");

        CreditRecord finalCredit = creditRecordRepository.findByInvoiceId(invoiceId).orElseThrow();
        assertThat(finalCredit.getCreditStatus()).isEqualTo(CreditStatus.SETTLED);
        assertThat(finalCredit.getOutstandingAmount()).isEqualByComparingTo("0.00");
    }

    private Booking saveBooking(String ref, FarmerProfile farmer, RentalBusiness biz,
                                Equipment eq, Instant start, BookingStatus status) {
        return bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference(ref).farmer(farmer).ownerBusiness(biz).equipment(eq)
                .assignedUnitNumber(1).fieldLocationSnapshot("Field")
                .startDateTime(start).endDateTime(start.plus(3, ChronoUnit.HOURS))
                .durationHours(new BigDecimal("3.00")).landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("1500.00")).bookingStatus(status).build());
    }

    private RentalBusiness createOwnerBusiness(String name, String email) {
        User u = createUser(name, email, UserRole.OWNER);
        OwnerProfile op = ownerProfileRepository.saveAndFlush(
                OwnerProfile.builder().user(u).approvalStatus(ApprovalStatus.APPROVED).build());
        return rentalBusinessRepository.saveAndFlush(RentalBusiness.builder()
                .ownerProfile(op).businessName("Biz " + name)
                .businessAddress("Main Road").serviceArea("Gujarat").active(true).build());
    }

    private FarmerProfile createFarmer(String name, String email) {
        User u = createUser(name, email, UserRole.FARMER);
        return farmerProfileRepository.saveAndFlush(
                FarmerProfile.builder().user(u).creditLimit(new BigDecimal("10000.00")).build());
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
        JsonNode node = objectMapper.readTree(res.getResponse().getContentAsString());
        return node.get("data").get("accessToken").asText();
    }
}
