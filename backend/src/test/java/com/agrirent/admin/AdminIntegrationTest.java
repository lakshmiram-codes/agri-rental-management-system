package com.agrirent.admin;

import com.agrirent.common.enums.*;
import com.agrirent.dto.request.admin.*;
import com.agrirent.dto.request.auth.LoginRequest;
import com.agrirent.entity.*;
import com.agrirent.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private PlatformSettingsRepository platformSettingsRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private OwnerProfileRepository ownerProfileRepository;
    @Autowired private RentalBusinessRepository rentalBusinessRepository;

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String phone() {
        return "89" + String.format("%08d", Math.abs(UUID.randomUUID().hashCode()) % 100_000_000);
    }

    @Test
    void v3SeedMigrationIsIdempotentSingletonOnlyAndContainsNoSecretsOrUsers() throws Exception {
        // Note: H2 MODE=PostgreSQL does not execute PostgreSQL ON CONFLICT DO NOTHING syntax.
        // Live PostgreSQL execution of V3 is covered by PostgresMigrationValidationTest (requires Docker).
        String sql = new ClassPathResource("db/migration/V3__seed_platform_settings.sql")
                .getContentAsString(StandardCharsets.UTF_8);

        assertThat(sql).containsIgnoringCase("INSERT INTO platform_settings");
        assertThat(sql).containsIgnoringCase("ON CONFLICT (id) DO NOTHING");
        assertThat(sql).doesNotContainIgnoringCase("INSERT INTO users");
        assertThat(sql).doesNotContainIgnoringCase("$2a$");
        assertThat(sql).doesNotContainIgnoringCase("$2b$");
    }

    @Test
    void enforcesAdminRbacInactiveAdminDenialFinancialPrivacyPasswordMaskingAndSelfProtection() throws Exception {
        // Ensure singleton platform_settings row exists for H2 API tests
        if (platformSettingsRepository.findById(PlatformSettings.SINGLETON_ID).isEmpty()) {
            platformSettingsRepository.saveAndFlush(PlatformSettings.builder()
                    .id(PlatformSettings.SINGLETON_ID)
                    .platformName("AgriRent")
                    .supportEmail("support@agrirent.local")
                    .supportPhone("+91-0000000000")
                    .defaultCurrency("INR")
                    .requireOwnerApproval(true)
                    .allowGroupBookings(true)
                    .enableConflictWarnings(true)
                    .maintenanceMode(false)
                    .maxBookingDurationHours(24)
                    .updatedAt(Instant.now())
                    .build());
        }

        String s = suffix();
        User admin1 = createUser("Admin One " + s, "a1-" + s + "@t.com", UserRole.ADMIN, AccountStatus.ACTIVE);
        User admin2 = createUser("Admin Two " + s, "a2-" + s + "@t.com", UserRole.ADMIN, AccountStatus.ACTIVE);
        User farmer = createUser("Farmer " + s, "af-" + s + "@t.com", UserRole.FARMER, AccountStatus.ACTIVE);
        User owner = createUser("Owner " + s, "ao-" + s + "@t.com", UserRole.OWNER, AccountStatus.ACTIVE);
        User operator = createUser("Op " + s, "aop-" + s + "@t.com", UserRole.OPERATOR, AccountStatus.ACTIVE);

        String admin1Token = loginToken(admin1.getEmail());
        String admin2Token = loginToken(admin2.getEmail());

        // Unauthenticated -> 401; non-ADMIN -> 403
        mockMvc.perform(get("/api/admin/dashboard")).andExpect(status().isUnauthorized());
        for (User nonAdmin : new User[]{farmer, owner, operator}) {
            String tok = loginToken(nonAdmin.getEmail());
            mockMvc.perform(get("/api/admin/dashboard").header(HttpHeaders.AUTHORIZATION, "Bearer " + tok))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/admin/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + tok))
                    .andExpect(status().isForbidden());
        }

        // Dashboard & monitoring exclude private vendor financial data
        MvcResult dashRes = mockMvc.perform(get("/api/admin/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.financialDataExcluded").value(true))
                .andReturn();
        String dashJson = dashRes.getResponse().getContentAsString().toLowerCase();
        assertThat(dashJson).doesNotContain("totalinvoiced", "totalpayments", "revenue", "creditrecord");

        mockMvc.perform(get("/api/admin/platform-monitoring")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.financialDataExcluded").value(true))
                .andExpect(jsonPath("$.data.gpsConfigured").value(false));

        // Password hashes never exposed in /api/admin/users
        MvcResult usersRes = mockMvc.perform(get("/api/admin/users/" + farmer.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.passwordHash").doesNotExist())
                .andReturn();
        assertThat(usersRes.getResponse().getContentAsString()).doesNotContain("$2");

        // Self-disable & self-demotion rejected (409)
        mockMvc.perform(patch("/api/admin/users/" + admin1.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateUserStatusRequest(AccountStatus.INACTIVE))))
                .andExpect(status().isConflict());
        mockMvc.perform(patch("/api/admin/users/" + admin1.getId() + "/role")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateUserRoleRequest(UserRole.FARMER))))
                .andExpect(status().isConflict());

        // Pending owner approval activates user + business + logs audit
        User pendingOwnerUser = createUser("PendOwn " + s, "po-" + s + "@t.com", UserRole.OWNER, AccountStatus.PENDING_APPROVAL);
        OwnerProfile pendingProfile = ownerProfileRepository.saveAndFlush(
                OwnerProfile.builder().user(pendingOwnerUser).approvalStatus(ApprovalStatus.PENDING).build());
        RentalBusiness pendingBiz = rentalBusinessRepository.saveAndFlush(RentalBusiness.builder()
                .ownerProfile(pendingProfile).businessName("Pending Biz " + s)
                .businessAddress("Main Road").serviceArea("Anand").active(false).build());

        mockMvc.perform(patch("/api/admin/owner-approvals/" + pendingProfile.getId() + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewOwnerApprovalRequest("Verified docs"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"))
                .andExpect(jsonPath("$.data.userStatus").value("ACTIVE"))
                .andExpect(jsonPath("$.data.businessActive").value(true));

        assertThat(rentalBusinessRepository.findById(pendingBiz.getId()).orElseThrow().getActive()).isTrue();
        assertThat(userRepository.findById(pendingOwnerUser.getId()).orElseThrow().getAccountStatus())
                .isEqualTo(AccountStatus.ACTIVE);

        // Owner rejection disables business & sets REJECTED
        User rejectOwnerUser = createUser("RejOwn " + s, "ro-" + s + "@t.com", UserRole.OWNER, AccountStatus.PENDING_APPROVAL);
        OwnerProfile rejectProfile = ownerProfileRepository.saveAndFlush(
                OwnerProfile.builder().user(rejectOwnerUser).approvalStatus(ApprovalStatus.PENDING).build());
        RentalBusiness rejectBiz = rentalBusinessRepository.saveAndFlush(RentalBusiness.builder()
                .ownerProfile(rejectProfile).businessName("Reject Biz " + s)
                .businessAddress("Road 2").serviceArea("Surat").active(false).build());

        mockMvc.perform(patch("/api/admin/owner-approvals/" + rejectProfile.getId() + "/reject")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewOwnerApprovalRequest("Incomplete GST"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.userStatus").value("REJECTED"))
                .andExpect(jsonPath("$.data.businessActive").value(false));
        assertThat(rentalBusinessRepository.findById(rejectBiz.getId()).orElseThrow().getActive()).isFalse();

        // Update singleton platform settings & verify audit log recorded
        mockMvc.perform(put("/api/admin/settings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(UpdatePlatformSettingsRequest.builder()
                                .platformName("AgriRent Updated")
                                .supportEmail("help@agrirent.local")
                                .supportPhone("+91-9000000001")
                                .defaultCurrency("INR")
                                .requireOwnerApproval(true)
                                .allowGroupBookings(true)
                                .enableConflictWarnings(true)
                                .maintenanceMode(false)
                                .maxBookingDurationHours(48)
                                .build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.platformName").value("AgriRent Updated"))
                .andExpect(jsonPath("$.data.maxBookingDurationHours").value(48));

        mockMvc.perform(get("/api/admin/audit-logs")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").isNumber());

        // Audit logs cannot be deleted (405 Method Not Allowed)
        mockMvc.perform(delete("/api/admin/audit-logs")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token))
                .andExpect(status().isMethodNotAllowed());

        // Deactivate admin2 -> then admin2's existing JWT is rejected immediately (401)
        mockMvc.perform(patch("/api/admin/users/" + admin2.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateUserStatusRequest(AccountStatus.INACTIVE))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin2Token))
                .andExpect(status().isUnauthorized());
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
