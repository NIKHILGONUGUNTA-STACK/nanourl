package com.gonugunta.nanourl.dto.response;

import java.time.Instant;

public record ApiKeyCreatedResponse(
        Long id,
        Long workspaceId,
        String name,
        String keyPrefix,
        String rawKey,
        Instant expiresAt,
        Instant createdAt
) {
}
