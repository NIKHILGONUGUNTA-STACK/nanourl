package com.gonugunta.nanourl.dto.response;

import java.util.List;

public record WorkspaceAnalyticsResponse(
        Long workspaceId,
        int days,
        long totalClicks,
        long totalLinks,
        long activeLinks,
        List<DailyClickCount> clicksOverTime,
        List<TopLinkSummary> topLinks,
        List<BreakdownEntry> topReferrers,
        List<BreakdownEntry> deviceBreakdown,
        List<BreakdownEntry> countryBreakdown
) {
}
