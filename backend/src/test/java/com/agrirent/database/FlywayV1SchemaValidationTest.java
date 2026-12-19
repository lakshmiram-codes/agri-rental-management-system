package com.agrirent.database;

import com.agrirent.common.enums.*;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Validates Flyway V1 + Hibernate {@code ddl-auto: validate} against an isolated
 * in-memory H2 (MODE=PostgreSQL) database.
 *
 * <p>PostgreSQL-only V2 constraints (btree_gist, EXCLUDE USING gist with tstzrange,
 * partial unique index, and PL/pgSQL unit-quantity triggers) are covered separately
 * in {@link PostgresMigrationValidationTest}.</p>
 */
@SpringBootTest
@ActiveProfiles("test")
class FlywayV1SchemaValidationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private FarmerProfileRepository farmerProfileRepository;

    @Autowired
    private OwnerProfileRepository ownerProfileRepository;

    @Autowired
    private RentalBusinessRepository rentalBusinessRepository;

    @Autowired
    private EquipmentRepository equipmentRepository;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private BookingConflictRepository bookingConflictRepository;

    @Autowired
    private InvoiceRepository invoiceRepository;

    @Test
    void flywayAppliedV1AndCreatedAll31Tables() {
        Integer tableCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables " +
                        "WHERE table_schema = 'public' AND table_type = 'BASE TABLE' " +
                        "AND table_name <> 'flyway_schema_history'",
                Integer.class);
        assertThat(tableCount).isEqualTo(31);
    }

    @Test
    void enforcesCoreConstraintsAndNumericPrecision() {
        User farmerUser = userRepository.saveAndFlush(User.builder()
                .fullName("Test Farmer")
                .email("farmer-v1@example.com")
                .phone("9000000001")
                .passwordHash("$2a$10$placeholderhashplaceholderhashplaceholderhashplaceholder")
                .role(UserRole.FARMER)
                .accountStatus(AccountStatus.ACTIVE)
                .build());

        User ownerUser = userRepository.saveAndFlush(User.builder()
                .fullName("Test Owner")
                .email("owner-v1@example.com")
                .phone("9000000002")
                .passwordHash("$2a$10$placeholderhashplaceholderhashplaceholderhashplaceholder")
                .role(UserRole.OWNER)
                .accountStatus(AccountStatus.ACTIVE)
                .build());

        FarmerProfile farmer = farmerProfileRepository.saveAndFlush(FarmerProfile.builder()
                .user(farmerUser)
                .creditLimit(new BigDecimal("50000.00"))
                .build());

        OwnerProfile owner = ownerProfileRepository.saveAndFlush(OwnerProfile.builder()
                .user(ownerUser)
                .approvalStatus(ApprovalStatus.APPROVED)
                .build());

        RentalBusiness business = rentalBusinessRepository.saveAndFlush(RentalBusiness.builder()
                .ownerProfile(owner)
                .businessName("Kisan Rentals")
                .businessAddress("Main Road, Anand")
                .serviceArea("Anand District")
                .build());

        Equipment equipment = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(business)
                .equipmentName("Tractor 55HP")
                .category(EquipmentCategory.TRACTOR)
                .model("T-55")
                .rentalPrice(new BigDecimal("1200.50"))
                .pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("Anand Depot")
                .quantityTotal(2)
                .quantityAvailable(2)
                .build());

        Instant start = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant end = start.plus(4, ChronoUnit.HOURS);

        Booking bookingA = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-TEST-001")
                .farmer(farmer)
                .ownerBusiness(business)
                .equipment(equipment)
                .assignedUnitNumber(1)
                .fieldLocationSnapshot("North Field, Anand")
                .startDateTime(start)
                .endDateTime(end)
                .durationHours(new BigDecimal("4.00"))
                .landArea(new BigDecimal("3.50"))
                .estimatedCost(new BigDecimal("4802.00"))
                .bookingStatus(BookingStatus.PENDING)
                .build());

        Booking bookingB = bookingRepository.saveAndFlush(Booking.builder()
                .bookingReference("BK-TEST-002")
                .farmer(farmer)
                .ownerBusiness(business)
                .equipment(equipment)
                .assignedUnitNumber(2)
                .fieldLocationSnapshot("South Field, Anand")
                .startDateTime(start)
                .endDateTime(end)
                .durationHours(new BigDecimal("4.00"))
                .landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("4802.00"))
                .bookingStatus(BookingStatus.PENDING)
                .build());

        // Enforce ordered conflict pair (booking_a_id < booking_b_id) using unsigned
        // canonical UUID string ordering (matches PostgreSQL/H2; avoids Java signed long compareTo quirk).
        UUID lowId = bookingA.getId().toString().compareTo(bookingB.getId().toString()) < 0
                ? bookingA.getId()
                : bookingB.getId();
        UUID highId = lowId.equals(bookingA.getId()) ? bookingB.getId() : bookingA.getId();
        Booking lowBooking = bookingA.getId().equals(lowId) ? bookingA : bookingB;
        Booking highBooking = bookingA.getId().equals(highId) ? bookingA : bookingB;

        bookingConflictRepository.saveAndFlush(BookingConflict.builder()
                .ownerBusiness(business)
                .equipment(equipment)
                .bookingA(lowBooking)
                .bookingB(highBooking)
                .conflictDate(LocalDate.now().plusDays(1))
                .build());

        // Reverse pair must be rejected by CHECK (booking_a_id < booking_b_id)
        assertThatThrownBy(() -> bookingConflictRepository.saveAndFlush(BookingConflict.builder()
                .ownerBusiness(business)
                .equipment(equipment)
                .bookingA(highBooking)
                .bookingB(lowBooking)
                .conflictDate(LocalDate.now().plusDays(1))
                .build()))
                .isInstanceOf(DataIntegrityViolationException.class);

        // Invoice arithmetic CHECK must reject mismatched totals
        assertThatThrownBy(() -> invoiceRepository.saveAndFlush(Invoice.builder()
                .invoiceNumber("INV-BAD-001")
                .booking(bookingA)
                .farmer(farmer)
                .ownerBusiness(business)
                .issueDate(LocalDate.now())
                .dueDate(LocalDate.now().plusDays(7))
                .subtotal(new BigDecimal("1000.00"))
                .extraCharges(new BigDecimal("100.00"))
                .taxAmount(new BigDecimal("50.00"))
                .totalAmount(new BigDecimal("999.00"))
                .paidAmount(BigDecimal.ZERO)
                .outstandingBalance(new BigDecimal("999.00"))
                .build()))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
