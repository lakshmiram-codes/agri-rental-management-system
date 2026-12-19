package com.agrirent.dto.request.auth;

import com.agrirent.common.enums.UserRole;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RegisterRequest {

    @NotNull(message = "Role is required")
    private UserRole role;

    @NotBlank(message = "Full name is required")
    @Size(max = 150, message = "Full name must be at most 150 characters")
    private String fullName;

    @NotBlank(message = "Email is required")
    @Email(message = "Email format is invalid")
    @Size(max = 255, message = "Email must be at most 255 characters")
    private String email;

    @NotBlank(message = "Phone number is required")
    @Size(min = 7, max = 25, message = "Phone number must be between 7 and 25 characters")
    private String phone;

    @NotBlank(message = "Password is required")
    @Size(min = 8, max = 128, message = "Password must be between 8 and 128 characters")
    private String password;

    private String confirmPassword;

    @Size(max = 120)
    private String village;

    @Size(max = 120)
    private String district;

    @Size(max = 120)
    private String state;

    // Operator-specific fields
    @Size(max = 100)
    private String licenseNumber;

    @Min(value = 0, message = "Experience years cannot be negative")
    private Integer experienceYears;

    private String skills;

    // Owner-specific fields
    @Size(max = 200)
    private String businessName;

    private String businessAddress;

    @Size(max = 255)
    private String serviceArea;

    @Size(max = 80)
    private String gstOrRegNumber;

    @Min(value = 0, message = "Fleet size estimate cannot be negative")
    private Integer fleetSizeEstimate;
}
