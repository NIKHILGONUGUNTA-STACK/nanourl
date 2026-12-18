package com.gonugunta.nanourl.service;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.ObjectMapper;

@Service
public class UrlCacheService {

    private static final Logger log = LoggerFactory.getLogger(UrlCacheService.class);
    private static final String KEY_PREFIX = "nanourl:url:";

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final boolean enabled;
    private final Duration defaultTtl;

    public UrlCacheService(
            StringRedisTemplate redisTemplate,
            @Value("${nanourl.cache.enabled:false}") boolean enabled,
            @Value("${nanourl.cache.ttl-seconds:3600}") long ttlSeconds
    ) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = new ObjectMapper().findAndRegisterModules();
        this.enabled = enabled;
        this.defaultTtl = Duration.ofSeconds(Math.max(10, ttlSeconds));
    }

    public Optional<CachedShortUrl> get(String shortCode) {
        if (!enabled || shortCode == null || shortCode.isBlank()) {
            return Optional.empty();
        }
        try {
            String raw = redisTemplate.opsForValue().get(KEY_PREFIX + shortCode);
            if (raw == null || raw.isBlank()) {
                return Optional.empty();
            }
            return Optional.of(objectMapper.readValue(raw, CachedShortUrl.class));
        } catch (Exception ex) {
            log.warn("Redis cache read failed for shortCode={}; falling back to database: {}", shortCode, ex.getMessage());
            return Optional.empty();
        }
    }

    public void put(String shortCode, CachedShortUrl value) {
        if (!enabled || shortCode == null || shortCode.isBlank() || value == null) {
            return;
        }
        Duration ttl = computeTtl(value.expiresAt());
        if (ttl.isZero() || ttl.isNegative()) {
            return;
        }
        try {
            String serialized = objectMapper.writeValueAsString(value);
            redisTemplate.opsForValue().set(KEY_PREFIX + shortCode, serialized, ttl);
        } catch (Exception ex) {
            log.warn("Redis cache write failed for shortCode={}: {}", shortCode, ex.getMessage());
        }
    }

    public void evict(String shortCode) {
        if (!enabled || shortCode == null || shortCode.isBlank()) {
            return;
        }
        try {
            redisTemplate.delete(KEY_PREFIX + shortCode);
        } catch (Exception ex) {
            log.warn("Redis cache eviction failed for shortCode={}: {}", shortCode, ex.getMessage());
        }
    }

    private Duration computeTtl(Instant expiresAt) {
        if (expiresAt == null) {
            return defaultTtl;
        }
        Duration remaining = Duration.between(Instant.now(), expiresAt);
        if (remaining.isNegative() || remaining.isZero()) {
            return Duration.ZERO;
        }
        return remaining.compareTo(defaultTtl) < 0 ? remaining : defaultTtl;
    }
}
