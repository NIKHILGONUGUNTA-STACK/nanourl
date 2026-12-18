package com.gonugunta.nanourl.dto.response;

import java.time.Instant;

public record WorkspaceResponse(
        Long id,
        String name,
        String slug,
        Instant createdAt
) {
}
