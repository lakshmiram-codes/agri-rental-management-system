package com.agrirent.dto.request.owner;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Editable owner business fields only.
 * Intentionally excludes id, ownerProfileId, approvalStatus, verification metadata, and active flag.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateBusinessRequest {

    @NotBlank(message = "Business name is required")
    @Size(max = 200)
    private String businessName;

    @NotBlank(message = "Business address is required")
    private String businessAddress;

    @Size(max = 80)
    private String gstOrRegNumber;

    @NotBlank(message = "Service area is required")
    @Size(max = 255)
    private String serviceArea;
}
