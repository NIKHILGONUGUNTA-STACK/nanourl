package com.gonugunta.nanourl.dto.request;

import java.time.Instant;

import org.hibernate.validator.constraints.URL;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateShortUrlRequest(
        @NotBlank(message = "URL is required")
        @Size(max = 2_048, message = "URL must not exceed 2048 characters")
        @URL(message = "URL must be valid")
        @Pattern(regexp = "https?://.+", message = "URL must use HTTP or HTTPS")
        String url,

        @Future(message = "Expiration time must be in the future")
        Instant expiresAt,

        @Size(max = 255, message = "Title must not exceed 255 characters")
        String title,

        @Size(max = 120, message = "Folder must not exceed 120 characters")
        String folder,

        Long campaignId,

        Long workspaceId
) {
    public CreateShortUrlRequest(String url) {
        this(url, null, null, null, null, null);
    }

    public CreateShortUrlRequest(String url, Instant expiresAt) {
        this(url, expiresAt, null, null, null, null);
    }
}
