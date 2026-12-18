package com.gonugunta.nanourl.dto.request;

import java.time.Instant;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.hibernate.validator.constraints.URL;

public record CreateShortUrlRequest(
        @NotBlank(message = "URL is required")
        @Size(max = 2_048, message = "URL must not exceed 2048 characters")
        @URL(message = "URL must be valid")
        @Pattern(regexp = "https?://.+", message = "URL must use HTTP or HTTPS")
        String url,

        @Future(message = "Expiration time must be in the future")
        Instant expiresAt
) {
    public CreateShortUrlRequest(String url) {
        this(url, null);
    }
}
