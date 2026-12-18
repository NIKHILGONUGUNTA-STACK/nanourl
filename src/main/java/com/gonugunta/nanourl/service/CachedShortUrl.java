package com.gonugunta.nanourl.service;

import java.time.Instant;

public record CachedShortUrl(
        Long id,
        String originalUrl,
        Instant expiresAt
) {
}
