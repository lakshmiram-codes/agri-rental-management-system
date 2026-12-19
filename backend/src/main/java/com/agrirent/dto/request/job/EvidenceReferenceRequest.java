package com.agrirent.dto.request.job;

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
public class EvidenceReferenceRequest {

    @NotBlank(message = "File name is required")
    @Size(max = 255)
    private String fileName;

    @NotBlank(message = "Reference URL is required")
    @Size(max = 500)
    private String referenceUrl;

    @Size(max = 100)
    private String contentType;

    private String notes;
}
