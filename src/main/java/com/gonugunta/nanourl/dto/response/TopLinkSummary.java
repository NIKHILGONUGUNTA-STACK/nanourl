package com.gonugunta.nanourl.dto.response;

public record TopLinkSummary(
        String shortCode,
        String title,
        String originalUrl,
        long clicks
) {
}
