package com.gonugunta.nanourl.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateCampaignRequest(
        @NotBlank(message = "Campaign name is required")
        @Size(max = 120, message = "Campaign name must not exceed 120 characters")
        String name,

        @Size(max = 120, message = "Source must not exceed 120 characters")
        String source,

        @Size(max = 120, message = "Medium must not exceed 120 characters")
        String medium,

        Long workspaceId
) {
}
