package com.gonugunta.nanourl.dto.response;

import java.time.Instant;

public record RoutingRuleResponse(
        Long id,
        String shortCode,
        String ruleType,
        String matchValue,
        String targetUrl,
        int priority,
        boolean active,
        Instant createdAt
) {
}
