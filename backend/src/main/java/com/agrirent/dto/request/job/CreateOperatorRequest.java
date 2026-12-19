package com.agrirent.dto.request.job;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateOperatorRequest {

    @NotBlank(message = "Full name is required")
    @Size(max = 150)
    private String fullName;

    @NotBlank(message = "Email is required")
    @Email(message = "Email format is invalid")
    @Size(max = 255)
    private String email;

    @NotBlank(message = "Phone number is required")
    @Size(min = 7, max = 25)
    private String phone;

    @NotBlank(message = "Password is required")
    @Size(min = 8, max = 128)
    private String password;

    @NotBlank(message = "License number is required")
    @Size(max = 100)
    private String licenseNumber;

    @Min(value = 0, message = "Experience years cannot be negative")
    private Integer experienceYears;

    private String skills;

    @Size(max = 120)
    private String village;

    @Size(max = 120)
    private String district;

    @Size(max = 120)
    private String state;
}
