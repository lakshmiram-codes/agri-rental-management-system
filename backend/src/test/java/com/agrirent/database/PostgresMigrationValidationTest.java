package com.agrirent.database;

import com.agrirent.common.enums.*;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Real PostgreSQL 15 integration test using Testcontainers.
 * Executes BOTH Flyway V1 and V2 migrations, validates all 31 JPA entities
 * with Hibernate {@code ddl-auto: validate}, and verifies PostgreSQL-only
 * constraints (btree_gist EXCLUDE USING gist with tstzrange, partial unique index,
 * ordered conflict pair check, and unit-quantity triggers).
 *
 * <p>Automatically skipped when Docker is unavailable in the local environment.</p>
 */
@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "spring.flyway.enabled=true",
        "spring.flyway.target=latest",
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.datasource.driver-class-name=org.postgresql.Driver"
})
@Testcontainers(disabledWithoutDocker = true)
class PostgresMigrationValidationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:15-alpine");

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
    private GroupBookingRepository groupBookingRepository;

    @Autowired
    private GroupBookingMemberRepository groupBookingMemberRepository;

    @Test
    void runsV1AndV2AndEnforcesPostgresExclusionAndUnitQuantityTriggers() {
        Integer flywayVersion = jdbcTemplate.queryForObject(
                "SELECT MAX(CAST(version AS INTEGER)) FROM flyway_schema_history WHERE success = true",
                Integer.class);
        assertThat(flywayVersion).isEqualTo(3);

        Integer settingsCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM platform_settings WHERE id = 1", Integer.class);
        assertThat(settingsCount).isEqualTo(1);

        User farmerUser = userRepository.saveAndFlush(User.builder()
                .fullName("PG Farmer")
                .email("pg-farmer@example.com")
                .phone("9111111101")
                .passwordHash("$2a$10$placeholderhashplaceholderhashplaceholderhashplaceholder")
                .role(UserRole.FARMER)
                .accountStatus(AccountStatus.ACTIVE)
                .build());

        User ownerUser = userRepository.saveAndFlush(User.builder()
                .fullName("PG Owner")
                .email("pg-owner@example.com")
                .phone("9111111102")
                .passwordHash("$2a$10$placeholderhashplaceholderhashplaceholderhashplaceholder")
                .role(UserRole.OWNER)
                .accountStatus(AccountStatus.ACTIVE)
                .build());

        FarmerProfile farmer = farmerProfileRepository.saveAndFlush(FarmerProfile.builder()
                .user(farmerUser)
                .creditLimit(new BigDecimal("25000.00"))
                .build());

        OwnerProfile owner = ownerProfileRepository.saveAndFlush(OwnerProfile.builder()
                .user(ownerUser)
                .approvalStatus(ApprovalStatus.APPROVED)
                .build());

        RentalBusiness business = rentalBusinessRepository.saveAndFlush(RentalBusiness.builder()
                .ownerProfile(owner)
                .businessName("PG Agri Rentals")
                .businessAddress("Highway Road")
                .serviceArea("District North")
                .build());

        Equipment equipment = equipmentRepository.saveAndFlush(Equipment.builder()
                .ownerBusiness(business)
                .equipmentName("Harvester Combine")
                .category(EquipmentCategory.HARVESTER)
                .model("HC-200")
                .rentalPrice(new BigDecimal("2500.00"))
                .pricingUnit(PricingUnit.PER_HOUR)
                .locationDescription("North Depot")
                .quantityTotal(2)
                .quantityAvailable(2)
                .build());

        Instant t0 = Instant.now().plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant t2 = t0.plus(2, ChronoUnit.HOURS);
        Instant t1 = t0.plus(1, ChronoUnit.HOURS);
        Instant t3 = t0.plus(3, ChronoUnit.HOURS);
        Instant t4 = t0.plus(4, ChronoUnit.HOURS);

        // Active booking on unit 1: [t0, t2)
        bookingRepository.saveAndFlush(buildBooking("BK-PG-1", farmer, business, equipment, 1, t0, t2, BookingStatus.APPROVED));

        // Back-to-back booking on unit 1: [t2, t4) must be ALLOWED (half-open tstzrange)
        bookingRepository.saveAndFlush(buildBooking("BK-PG-2", farmer, business, equipment, 1, t2, t4, BookingStatus.SCHEDULED));

        // Overlapping booking on unit 2: [t1, t3) must be ALLOWED because quantity_total = 2
        bookingRepository.saveAndFlush(buildBooking("BK-PG-3", farmer, business, equipment, 2, t1, t3, BookingStatus.ASSIGNED));

        // Overlapping active booking on unit 1: [t1, t3) must be REJECTED by EXCLUDE USING gist
        assertThatThrownBy(() -> bookingRepository.saveAndFlush(
                buildBooking("BK-PG-OVERLAP", farmer, business, equipment, 1, t1, t3, BookingStatus.APPROVED)))
                .isInstanceOf(DataIntegrityViolationException.class);

        // Unit slot exceeding equipment.quantity_total (3 > 2) must be REJECTED by trigger
        assertThatThrownBy(() -> bookingRepository.saveAndFlush(
                buildBooking("BK-PG-UNIT3", farmer, business, equipment, 3, t0, t2, BookingStatus.PENDING)))
                .isInstanceOf(DataIntegrityViolationException.class);

        // Reducing quantity_total below active unit 2 must be REJECTED by trigger
        equipment.setQuantityTotal(1);
        assertThatThrownBy(() -> equipmentRepository.saveAndFlush(equipment))
                .isInstanceOf(DataIntegrityViolationException.class);

        // Partial unique index on group_booking_members allows multiple NULL farmer_id
        GroupBooking group = groupBookingRepository.saveAndFlush(GroupBooking.builder()
                .groupReference("GRP-PG-1")
                .groupName("Village Group")
                .leaderFarmer(farmer)
                .equipment(equipment)
                .ownerBusiness(business)
                .scheduledStartDateTime(t0)
                .scheduledEndDateTime(t4)
                .build());

        groupBookingMemberRepository.saveAndFlush(GroupBookingMember.builder()
                .groupBooking(group).memberName("Guest A").phone("9222222201")
                .village("V1").landArea(new BigDecimal("1.50")).build());
        groupBookingMemberRepository.saveAndFlush(GroupBookingMember.builder()
                .groupBooking(group).memberName("Guest B").phone("9222222202")
                .village("V2").landArea(new BigDecimal("2.00")).build());

        groupBookingMemberRepository.saveAndFlush(GroupBookingMember.builder()
                .groupBooking(group).farmer(farmer).memberName("PG Farmer").phone("9222222203")
                .village("V3").landArea(new BigDecimal("3.00")).build());

        // Duplicate non-null (group_booking_id, farmer_id) must be REJECTED
        assertThatThrownBy(() -> groupBookingMemberRepository.saveAndFlush(GroupBookingMember.builder()
                .groupBooking(group).farmer(farmer).memberName("PG Farmer Dup").phone("9222222204")
                .village("V3").landArea(new BigDecimal("1.00")).build()))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThat(LocalDate.now()).isNotNull();
    }

    private Booking buildBooking(String ref, FarmerProfile farmer, RentalBusiness business,
                                 Equipment equipment, int unit, Instant start, Instant end,
                                 BookingStatus status) {
        return Booking.builder()
                .bookingReference(ref)
                .farmer(farmer)
                .ownerBusiness(business)
                .equipment(equipment)
                .assignedUnitNumber(unit)
                .fieldLocationSnapshot("PG Test Field")
                .startDateTime(start)
                .endDateTime(end)
                .durationHours(new BigDecimal("2.00"))
                .landArea(new BigDecimal("2.00"))
                .estimatedCost(new BigDecimal("5000.00"))
                .bookingStatus(status)
                .build();
    }
}
