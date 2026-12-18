package com.gonugunta.nanourl.dto.response;

import java.util.List;

public record LinkAnalyticsResponse(
        String shortCode,
        String originalUrl,
        long totalClicks,
        int days,
        List<DailyClickCount> clicksOverTime,
        List<BreakdownEntry> topReferrers,
        List<BreakdownEntry> deviceBreakdown,
        List<BreakdownEntry> browserBreakdown,
        List<BreakdownEntry> countryBreakdown
) {
}
