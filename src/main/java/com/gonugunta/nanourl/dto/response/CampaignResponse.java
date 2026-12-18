package com.gonugunta.nanourl.dto.response;

import java.time.Instant;

public record CampaignResponse(
        Long id,
        Long workspaceId,
        String name,
        String source,
        String medium,
        Instant createdAt
) {
}
