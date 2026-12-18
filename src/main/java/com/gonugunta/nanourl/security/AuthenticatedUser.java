package com.gonugunta.nanourl.security;

public record AuthenticatedUser(
        Long userId,
        String email,
        String role
) {
}
