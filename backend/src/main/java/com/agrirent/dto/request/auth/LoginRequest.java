package com.agrirent.dto.request.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginRequest {

    @NotBlank(message = "Email or phone is required")
    @Size(max = 255)
    private String identifier;

    @NotBlank(message = "Password is required")
    @Size(max = 128)
    private String password;

    private boolean rememberMe;
}
