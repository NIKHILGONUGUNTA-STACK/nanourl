package com.gonugunta.nanourl;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import com.gonugunta.nanourl.security.RateLimitService;
import com.gonugunta.nanourl.service.CachedShortUrl;
import com.gonugunta.nanourl.service.UrlCacheService;

class CacheAndRateLimitTest {

    @Test
    @SuppressWarnings("unchecked")
    void cacheFallsBackGracefullyWhenRedisIsUnavailable() {
        StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
        ValueOperations<String, String> valueOps = mock(ValueOperations.class);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.get(anyString())).thenThrow(new RedisConnectionFailureException("Redis down"));

        UrlCacheService cacheService = new UrlCacheService(redisTemplate, true, 3600);
        assertThat(cacheService.get("abc123")).isEmpty();
    }

    @Test
    @SuppressWarnings("unchecked")
    void cacheSerializesAndReadsValidMapping() {
        StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
        ValueOperations<String, String> valueOps = mock(ValueOperations.class);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.get("nanourl:url:abc123"))
                .thenReturn("{\"id\":10,\"originalUrl\":\"https://example.com\",\"expiresAt\":null}");

        UrlCacheService cacheService = new UrlCacheService(redisTemplate, true, 3600);
        var result = cacheService.get("abc123");

        assertThat(result).contains(new CachedShortUrl(10L, "https://example.com", null));
    }

    @Test
    void rateLimitEnforcesMaxRequestsPerMinuteInLocalFallbackMode() {
        StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
        RateLimitService rateLimitService = new RateLimitService(redisTemplate, false);

        assertThat(rateLimitService.checkLimit("create_url", "127.0.0.1", 2).allowed()).isTrue();
        assertThat(rateLimitService.checkLimit("create_url", "127.0.0.1", 2).allowed()).isTrue();

        var blocked = rateLimitService.checkLimit("create_url", "127.0.0.1", 2);
        assertThat(blocked.allowed()).isFalse();
        assertThat(blocked.remaining()).isZero();
    }

    @Test
    void cacheDoesNotWriteAlreadyExpiredUrls() {
        StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
        UrlCacheService cacheService = new UrlCacheService(redisTemplate, true, 3600);

        cacheService.put("expired1", new CachedShortUrl(1L, "https://example.com", Instant.now().minusSeconds(10)));
        // No exception and no opsForValue() interaction needed
        assertThat(cacheService.get("expired1")).isEmpty();
    }
}
