package com.gonugunta.nanourl.dto.response;

import java.time.Instant;

public record ApiKeyResponse(
        Long id,
        Long workspaceId,
        String name,
        String keyPrefix,
        boolean active,
        Instant expiresAt,
        Instant lastUsedAt,
        Instant createdAt
) {
}
