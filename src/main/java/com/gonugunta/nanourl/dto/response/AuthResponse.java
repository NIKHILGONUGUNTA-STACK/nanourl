package com.gonugunta.nanourl.dto.response;

public record AuthResponse(
        String accessToken,
        String tokenType,
        Long userId,
        String email,
        Long defaultWorkspaceId,
        String defaultWorkspaceName
) {
}
