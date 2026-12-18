package com.gonugunta.nanourl.dto.request;

import java.time.Instant;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.hibernate.validator.constraints.URL;

public record UpdateShortUrlRequest(
        @Size(max = 2_048, message = "URL must not exceed 2048 characters")
        @URL(message = "URL must be valid")
        @Pattern(regexp = "https?://.+", message = "URL must use HTTP or HTTPS")
        String url,

        Boolean active,

        @Future(message = "Expiration time must be in the future")
        Instant expiresAt,

        Boolean clearExpiration
) {
}
