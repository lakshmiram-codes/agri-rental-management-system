package com.agrirent.dto.request.admin;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ReviewOwnerApprovalRequest {

    @Size(max = 1000)
    private String reviewNotes;
}
