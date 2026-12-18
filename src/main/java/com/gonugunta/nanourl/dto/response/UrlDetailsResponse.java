package com.gonugunta.nanourl.dto.response;

import java.time.Instant;

public record UrlDetailsResponse(
        String shortCode,
        String shortUrl,
        String originalUrl,
        boolean active,
        long clickCount,
        Instant expiresAt,
        Instant createdAt,
        Instant updatedAt,
        Instant lastAccessedAt,
        String title,
        String folder,
        Long campaignId,
        Long workspaceId
) {
}
