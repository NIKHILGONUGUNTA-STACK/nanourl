package com.gonugunta.nanourl.security;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

@Service
public class RateLimitService {

    private static final Logger log = LoggerFactory.getLogger(RateLimitService.class);
    private static final Duration WINDOW = Duration.ofMinutes(1);

    private final StringRedisTemplate redisTemplate;
    private final boolean redisEnabled;
    private final ConcurrentHashMap<String, WindowCounter> localCounters = new ConcurrentHashMap<>();

    public RateLimitService(
            StringRedisTemplate redisTemplate,
            @Value("${nanourl.cache.enabled:false}") boolean redisEnabled
    ) {
        this.redisTemplate = redisTemplate;
        this.redisEnabled = redisEnabled;
    }

    public RateLimitDecision checkLimit(String bucket, String clientKey, int maxRequestsPerMinute) {
        long currentMinute = System.currentTimeMillis() / 60_000L;
        String key = "nanourl:rl:" + bucket + ":" + clientKey + ":" + currentMinute;

        if (redisEnabled) {
            try {
                Long count = redisTemplate.opsForValue().increment(key);
                if (count != null && count == 1L) {
                    redisTemplate.expire(key, WINDOW);
                }
                long used = count != null ? count : 1L;
                long remaining = Math.max(0L, maxRequestsPerMinute - used);
                return new RateLimitDecision(used <= maxRequestsPerMinute, remaining, 60L);
            } catch (Exception ex) {
                log.warn("Redis rate limit failed for key={}; falling back to local counter: {}", key, ex.getMessage());
            }
        }

        WindowCounter counter = localCounters.compute(key, (k, existing) -> {
            if (existing == null || existing.minute != currentMinute) {
                return new WindowCounter(currentMinute);
            }
            return existing;
        });

        // Opportunistic cleanup of stale buckets
        if (localCounters.size() > 10_000) {
            localCounters.entrySet().removeIf(e -> e.getValue().minute < currentMinute);
        }

        int used = counter.count.incrementAndGet();
        long remaining = Math.max(0L, maxRequestsPerMinute - used);
        return new RateLimitDecision(used <= maxRequestsPerMinute, remaining, 60L);
    }

    public record RateLimitDecision(boolean allowed, long remaining, long retryAfterSeconds) {
    }

    private static final class WindowCounter {
        final long minute;
        final AtomicInteger count = new AtomicInteger(0);

        WindowCounter(long minute) {
            this.minute = minute;
        }
    }
}
