package com.gonugunta.nanourl.service;

import java.time.Instant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.request.UpdateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlDetailsResponse;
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
            shortUrl.setExpiresAt(request.expiresAt());

            try {
                shortUrlRepository.saveAndFlush(shortUrl);
                return new UrlResponse(shortCode, buildShortUrl(shortCode));
            } catch (DataIntegrityViolationException ex) {
                // Retry on concurrent short-code collision against the unique constraint.
            }
        }

        throw new IllegalStateException("Unable to generate a unique short code");
    }

    @Transactional
    public String resolveShortUrl(String shortCode) {
        ShortUrl shortUrl = findShortUrlOrThrow(shortCode);

        if (!shortUrl.isActive()) {
            throw new ShortUrlInactiveException();
        }

        // A URL is expired when expiresAt is now or in the past.
        if (shortUrl.getExpiresAt() != null
                && !shortUrl.getExpiresAt().isAfter(Instant.now())) {
            throw new ShortUrlExpiredException();
        }

        shortUrlRepository.recordClick(shortUrl.getId(), Instant.now());
        return shortUrl.getOriginalUrl();
    }

    @Transactional(readOnly = true)
    public UrlDetailsResponse getShortUrl(String shortCode) {
        return toDetailsResponse(findShortUrlOrThrow(shortCode));
    }

    @Transactional
    public UrlDetailsResponse updateShortUrl(String shortCode, UpdateShortUrlRequest request) {
        ShortUrl shortUrl = findShortUrlOrThrow(shortCode);

        if (request.url() != null) {
            shortUrl.setOriginalUrl(request.url());
        }
        if (request.active() != null) {
            shortUrl.setActive(request.active());
        }
        if (Boolean.TRUE.equals(request.clearExpiration())) {
            shortUrl.setExpiresAt(null);
        } else if (request.expiresAt() != null) {
            shortUrl.setExpiresAt(request.expiresAt());
        }

        ShortUrl saved = shortUrlRepository.saveAndFlush(shortUrl);
        return toDetailsResponse(saved);
    }

    @Transactional
    public void deactivateShortUrl(String shortCode) {
        ShortUrl shortUrl = findShortUrlOrThrow(shortCode);
        if (shortUrl.isActive()) {
            shortUrl.setActive(false);
            shortUrlRepository.saveAndFlush(shortUrl);
        }
    }

    private ShortUrl findShortUrlOrThrow(String shortCode) {
        if (shortCode == null || shortCode.isBlank()) {
            throw new ShortUrlNotFoundException();
        }

        return shortUrlRepository
                .findByShortCode(shortCode)
                .orElseThrow(ShortUrlNotFoundException::new);
    }

    private UrlDetailsResponse toDetailsResponse(ShortUrl shortUrl) {
        return new UrlDetailsResponse(
                shortUrl.getShortCode(),
                buildShortUrl(shortUrl.getShortCode()),
                shortUrl.getOriginalUrl(),
                shortUrl.isActive(),
                shortUrl.getClickCount(),
                shortUrl.getExpiresAt(),
                shortUrl.getCreatedAt(),
                shortUrl.getUpdatedAt(),
                shortUrl.getLastAccessedAt()
        );
    }

    private String buildShortUrl(String shortCode) {
        return baseUrl + "/" + shortCode;
    }
}
