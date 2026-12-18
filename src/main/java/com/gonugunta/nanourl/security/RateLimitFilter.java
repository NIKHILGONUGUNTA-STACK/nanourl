package com.gonugunta.nanourl.security;

import java.io.IOException;
import java.time.Instant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gonugunta.nanourl.exception.ApiErrorResponse;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimitService rateLimitService;
    private final boolean enabled;
    private final int createUrlLimit;
    private final int authLimit;
    private final ObjectMapper objectMapper;

    public RateLimitFilter(
            RateLimitService rateLimitService,
            @Value("${nanourl.rate-limit.enabled:true}") boolean enabled,
            @Value("${nanourl.rate-limit.create-url-per-minute:30}") int createUrlLimit,
            @Value("${nanourl.rate-limit.auth-per-minute:20}") int authLimit
    ) {
        this.rateLimitService = rateLimitService;
        this.enabled = enabled;
        this.createUrlLimit = createUrlLimit;
        this.authLimit = authLimit;
        this.objectMapper = new ObjectMapper().findAndRegisterModules();
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (!enabled) {
            filterChain.doFilter(request, response);
            return;
        }

        String method = request.getMethod();
        String path = request.getRequestURI();

        String bucket = null;
        int limit = 0;

        if ("POST".equalsIgnoreCase(method) && "/api/v1/urls".equals(path)) {
            bucket = "create_url";
            limit = createUrlLimit;
        } else if ("POST".equalsIgnoreCase(method) && path.startsWith("/api/v1/auth/")) {
            bucket = "auth";
            limit = authLimit;
        }

        if (bucket == null) {
            filterChain.doFilter(request, response);
            return;
        }

        String clientIp = extractClientIp(request);
        RateLimitService.RateLimitDecision decision = rateLimitService.checkLimit(bucket, clientIp, limit);
        if (decision == null) {
            filterChain.doFilter(request, response);
            return;
        }
        response.setHeader("X-RateLimit-Remaining", String.valueOf(decision.remaining()));

        if (!decision.allowed()) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", String.valueOf(decision.retryAfterSeconds()));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            ApiErrorResponse error = new ApiErrorResponse(
                    Instant.now(),
                    HttpStatus.TOO_MANY_REQUESTS.value(),
                    HttpStatus.TOO_MANY_REQUESTS.name(),
                    "Rate limit exceeded. Please try again shortly."
            );
            response.getWriter().write(objectMapper.writeValueAsString(error));
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}
