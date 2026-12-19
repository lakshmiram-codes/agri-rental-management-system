package com.agrirent.security;

import com.agrirent.common.enums.AccountStatus;
import com.agrirent.common.enums.AuditActionStatus;
import com.agrirent.common.enums.UserRole;
import com.agrirent.common.response.ApiResponse;
import com.agrirent.dto.request.auth.*;
import com.agrirent.entity.AuditLog;
import com.agrirent.entity.RefreshToken;
import com.agrirent.entity.User;
import com.agrirent.repository.AuditLogRepository;
import com.agrirent.repository.RefreshTokenRepository;
import com.agrirent.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @TestConfiguration
    static class RbacProbeConfig {
        @RestController
        static class RbacProbeController {
            @GetMapping("/api/test-rbac/admin-only")
            @PreAuthorize("hasRole('ADMIN')")
            public ApiResponse<String> adminOnly() {
                return ApiResponse.ok("Admin access granted", "ok");
            }
        }
    }

    private String uniqueSuffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    @Test
    void rejectsPublicAdminRegistration() throws Exception {
        RegisterRequest req = RegisterRequest.builder()
                .role(UserRole.ADMIN)
                .fullName("Fake Admin")
                .email("fake-admin-" + uniqueSuffix() + "@example.com")
                .phone("9000" + uniquePhoneDigits())
                .password("StrongPass123!")
                .confirmPassword("StrongPass123!")
                .build();

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));

        assertThat(userRepository.existsByEmailIgnoreCase(req.getEmail())).isFalse();
    }

    @Test
    void registersFarmerOperatorOwnerAndHashesPasswordsWithBcrypt() throws Exception {
        String s = uniqueSuffix();
        String farmerEmail = "Farmer." + s + "@Example.COM";
        String farmerPhone = "+91 9810-" + uniquePhoneDigits();
        RegisterRequest farmerReq = RegisterRequest.builder()
                .role(UserRole.FARMER)
                .fullName("Ramesh Farmer")
                .email(farmerEmail)
                .phone(farmerPhone)
                .password("SecurePass123!")
                .confirmPassword("SecurePass123!")
                .village("Anand")
                .build();

        MvcResult farmerResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(farmerReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.role").value("FARMER"))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.passwordHash").doesNotExist())
                .andReturn();

        assertThat(farmerResult.getResponse().getContentAsString()).doesNotContain("SecurePass123!");

        User savedFarmer = userRepository.findByEmailIgnoreCase(farmerEmail.toLowerCase()).orElseThrow();
        assertThat(savedFarmer.getPasswordHash()).startsWith("$2");
        assertThat(passwordEncoder.matches("SecurePass123!", savedFarmer.getPasswordHash())).isTrue();

        // Operator registration requires license number
        RegisterRequest operatorReq = RegisterRequest.builder()
                .role(UserRole.OPERATOR)
                .fullName("Mahesh Operator")
                .email("op-" + s + "@example.com")
                .phone("9820" + uniquePhoneDigits())
                .password("SecurePass123!")
                .licenseNumber("LIC-" + s)
                .experienceYears(5)
                .build();

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(operatorReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.role").value("OPERATOR"))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        // Owner registration starts PENDING_APPROVAL and cannot log in before approval
        String ownerEmail = "owner-" + s + "@example.com";
        RegisterRequest ownerReq = RegisterRequest.builder()
                .role(UserRole.OWNER)
                .fullName("Vikram Owner")
                .email(ownerEmail)
                .phone("9830" + uniquePhoneDigits())
                .password("SecurePass123!")
                .businessName("Agri Fleet " + s)
                .businessAddress("Highway Yard")
                .serviceArea("Anand")
                .build();

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ownerReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.role").value("OWNER"))
                .andExpect(jsonPath("$.data.status").value("PENDING_APPROVAL"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest(ownerEmail, "SecurePass123!", false))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid credentials"));
    }

    @Test
    void supportsNormalizedEmailAndPhoneLoginAndGenericFailureMessages() throws Exception {
        String s = uniqueSuffix();
        String digits = uniquePhoneDigits();
        String rawPhone = "+919840" + digits;
        String email = "login-" + s + "@example.com";

        registerFarmer("Login Tester", email, rawPhone, "MyPass12345!");

        // Login with uppercase email & surrounding whitespace
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest("  " + email.toUpperCase() + "  ", "MyPass12345!", false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.data.isMockSession").value(false));

        // Login with formatted phone number
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest("+91 9840-" + digits, "MyPass12345!", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.email").value(email));

        // Wrong password and unknown user return identical generic message
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest(email, "WrongPassword!", false))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid credentials"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest("unknown-" + s + "@example.com", "WrongPassword!", false))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid credentials"));
    }

    @Test
    void rotatesRefreshTokenAndDetectsReuseAndRevokesOnLogout() throws Exception {
        String s = uniqueSuffix();
        String email = "rt-" + s + "@example.com";
        registerFarmer("Token Tester", email, "9850" + uniquePhoneDigits(), "TokenPass123!");

        JsonNode loginData = loginAndExtractData(email, "TokenPass123!");
        String accessToken1 = loginData.get("accessToken").asText();
        String refreshToken1 = loginData.get("refreshToken").asText();

        // Raw refresh token must NOT be persisted in DB (stored as SHA-256 hash only)
        assertThat(refreshTokenRepository.findByTokenHash(refreshToken1)).isEmpty();
        assertThat(refreshTokenRepository.findByTokenHash(TokenHashUtils.sha256Hex(refreshToken1))).isPresent();

        // Rotate refreshToken1 -> accessToken2 + refreshToken2
        MvcResult refreshRes = mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refreshToken1))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode refreshedData = objectMapper.readTree(refreshRes.getResponse().getContentAsString()).get("data");
        String accessToken2 = refreshedData.get("accessToken").asText();
        String refreshToken2 = refreshedData.get("refreshToken").asText();
        assertThat(refreshToken2).isNotEqualTo(refreshToken1);

        // Reuse of rotated refreshToken1 must fail AND revoke refreshToken2 + log WARNING
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refreshToken1))))
                .andExpect(status().isUnauthorized());

        RefreshToken rt2 = refreshTokenRepository.findByTokenHash(TokenHashUtils.sha256Hex(refreshToken2)).orElseThrow();
        assertThat(rt2.getRevoked()).isTrue();

        User user = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        List<AuditLog> logs = auditLogRepository
                .findByActorIdOrderByCreatedAtDesc(user.getId(), PageRequest.of(0, 10))
                .getContent();
        assertThat(logs).anyMatch(l -> "REFRESH_TOKEN_REUSE_DETECTED".equals(l.getAction())
                && l.getStatus() == AuditActionStatus.WARNING);

        // /me succeeds with valid access token
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value(email));

        // Logout revokes access token immediately
        mockMvc.perform(post("/api/auth/logout")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LogoutRequest(null))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken2))
                .andExpect(status().isUnauthorized());

        assertThat(accessToken1).isNotBlank();
    }

    @Test
    void enforcesDisabledAccountRejectionRateLimitingAndRbac() throws Exception {
        String s = uniqueSuffix();
        String disabledEmail = "disabled-" + s + "@example.com";
        registerFarmer("Disabled User", disabledEmail, "9860" + uniquePhoneDigits(), "DisabledPass123!");
        User disabled = userRepository.findByEmailIgnoreCase(disabledEmail).orElseThrow();
        disabled.setAccountStatus(AccountStatus.INACTIVE);
        userRepository.saveAndFlush(disabled);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest(disabledEmail, "DisabledPass123!", false))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid credentials"));

        // Rate limiting after 5 failed attempts
        String rlEmail = "ratelimit-" + s + "@example.com";
        registerFarmer("RL User", rlEmail, "9870" + uniquePhoneDigits(), "CorrectPass123!");
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(
                                    new LoginRequest(rlEmail, "WrongPass!", false))))
                    .andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest(rlEmail, "CorrectPass123!", false))))
                .andExpect(status().isTooManyRequests());

        // RBAC check: FARMER denied on ADMIN-only endpoint; seeded ADMIN allowed
        String farmerEmail = "rbac-f-" + s + "@example.com";
        registerFarmer("RBAC Farmer", farmerEmail, "9880" + uniquePhoneDigits(), "FarmerPass123!");
        String farmerToken = loginAndExtractData(farmerEmail, "FarmerPass123!").get("accessToken").asText();

        mockMvc.perform(get("/api/test-rbac/admin-only")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + farmerToken))
                .andExpect(status().isForbidden());

        String adminEmail = "rbac-a-" + s + "@example.com";
        userRepository.saveAndFlush(User.builder()
                .fullName("Test Admin")
                .email(adminEmail)
                .phone("9890" + uniquePhoneDigits())
                .passwordHash(passwordEncoder.encode("AdminPass123!"))
                .role(UserRole.ADMIN)
                .accountStatus(AccountStatus.ACTIVE)
                .build());
        String adminToken = loginAndExtractData(adminEmail, "AdminPass123!").get("accessToken").asText();

        mockMvc.perform(get("/api/test-rbac/admin-only")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        // Password reset honestly returns 501 NOT_IMPLEMENTED
        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ForgotPasswordRequest(farmerEmail))))
                .andExpect(status().isNotImplemented())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResetPasswordRequest("tok", "NewPass1234!"))))
                .andExpect(status().isNotImplemented())
                .andExpect(jsonPath("$.success").value(false));
    }

    private void registerFarmer(String name, String email, String phone, String password) throws Exception {
        RegisterRequest req = RegisterRequest.builder()
                .role(UserRole.FARMER)
                .fullName(name)
                .email(email)
                .phone(phone)
                .password(password)
                .confirmPassword(password)
                .build();
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated());
    }

    private JsonNode loginAndExtractData(String identifier, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(identifier, password, false))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("data");
    }

    private String uniquePhoneDigits() {
        return String.format("%06d", Math.abs(UUID.randomUUID().hashCode()) % 1_000_000);
    }
}
