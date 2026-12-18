package com.gonugunta.nanourl.dto.request;

import java.time.Instant;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateApiKeyRequest(
        @NotBlank(message = "API key name is required")
        @Size(max = 120, message = "API key name must not exceed 120 characters")
        String name,

        Long workspaceId,

        @Future(message = "Expiration time must be in the future")
        Instant expiresAt
) {
}
