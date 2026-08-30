package com.gonugunta.nanourl.service;

import java.time.Instant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlResponse;
import com.gonugunta.nanourl.entity.ShortUrl;
import com.gonugunta.nanourl.exception.ShortUrlExpiredException;
import com.gonugunta.nanourl.exception.ShortUrlInactiveException;
import com.gonugunta.nanourl.exception.ShortUrlNotFoundException;
import com.gonugunta.nanourl.repository.ShortUrlRepository;
import com.gonugunta.nanourl.util.ShortCodeGenerator;
@Service
public class ShortUrlService {

    private final ShortUrlRepository shortUrlRepository;
    private final ShortCodeGenerator shortCodeGenerator;
    private final String baseUrl;
    private final int maxAttempts;

    public ShortUrlService(
        ShortUrlRepository shortUrlRepository,
        ShortCodeGenerator shortCodeGenerator,
        @Value("${nanourl.base-url}") String baseUrl,
        @Value("${nanourl.short-code.max-attempts}") int maxAttempts
    ) {
        if (maxAttempts <= 0) {
            throw new IllegalArgumentException("Short code max attempts must be positive");
        }

        this.shortUrlRepository = shortUrlRepository;
        this.shortCodeGenerator = shortCodeGenerator;
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        this.maxAttempts = maxAttempts;
    }


    public UrlResponse createShortUrl(CreateShortUrlRequest request) {
        for (int attempt = 0; attempt < maxAttempts; attempt++) {
            String shortCode = shortCodeGenerator.generate();
            if (shortUrlRepository.existsByShortCode(shortCode)) {
                continue;
            }

            ShortUrl shortUrl = new ShortUrl();
            shortUrl.setShortCode(shortCode);
            shortUrl.setOriginalUrl(request.url());
            shortUrlRepository.save(shortUrl);

            return new UrlResponse(shortCode, baseUrl + "/" + shortCode);
        }

        throw new IllegalStateException("Unable to generate a unique short code");
    }


    
    public String resolveShortUrl(String shortCode) {

    if (shortCode == null || shortCode.isBlank()) {
        throw new ShortUrlNotFoundException();
    }

    ShortUrl shortUrl = shortUrlRepository
            .findByShortCode(shortCode)
            .orElseThrow(ShortUrlNotFoundException::new);

    if (!shortUrl.isActive()) {
        throw new ShortUrlInactiveException();
    }

    // A URL is expired when expiresAt is now or in the past.
    if (shortUrl.getExpiresAt() != null
            && !shortUrl.getExpiresAt().isAfter(Instant.now())) {

        throw new ShortUrlExpiredException();
    }

    return shortUrl.getOriginalUrl();
 }
}
