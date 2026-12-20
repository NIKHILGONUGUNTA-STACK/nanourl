package com.gonugunta.nanourl.service;

import java.net.URI;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.gonugunta.nanourl.dto.response.BreakdownEntry;
import com.gonugunta.nanourl.dto.response.DailyClickCount;
import com.gonugunta.nanourl.dto.response.LinkAnalyticsResponse;
import com.gonugunta.nanourl.dto.response.TopLinkSummary;
import com.gonugunta.nanourl.dto.response.WorkspaceAnalyticsResponse;
import com.gonugunta.nanourl.entity.ClickEvent;
import com.gonugunta.nanourl.entity.ShortUrl;
import com.gonugunta.nanourl.entity.Workspace;
import com.gonugunta.nanourl.exception.ForbiddenOperationException;
import com.gonugunta.nanourl.exception.ShortUrlNotFoundException;
import com.gonugunta.nanourl.repository.ClickEventRepository;
import com.gonugunta.nanourl.repository.ShortUrlRepository;

@Service
public class AnalyticsService {

    private final ClickEventRepository clickEventRepository;
    private final ShortUrlRepository shortUrlRepository;
    private final WorkspaceService workspaceService;

    public AnalyticsService(
            ClickEventRepository clickEventRepository,
            ShortUrlRepository shortUrlRepository,
            WorkspaceService workspaceService
    ) {
        this.clickEventRepository = clickEventRepository;
        this.shortUrlRepository = shortUrlRepository;
        this.workspaceService = workspaceService;
    }

    @Async
    @Transactional
    public void recordClickEvent(
            Long shortUrlId,
            Instant clickedAt,
            String rawReferrer,
            String userAgent,
            String rawCountry,
            String requestId
    ) {
        if (shortUrlId == null) {
            return;
        }

        ClickEvent event = new ClickEvent();
        event.setShortUrl(shortUrlRepository.getReferenceById(shortUrlId));
        event.setClickedAt(clickedAt != null ? clickedAt : Instant.now());
        event.setReferrer(normalizeReferrer(rawReferrer));
        event.setDeviceType(parseDeviceType(userAgent));
        event.setBrowser(parseBrowser(userAgent));
        event.setCountry(normalizeCountry(rawCountry));
        event.setRequestId(requestId);
        clickEventRepository.save(event);
    }

    @Transactional(readOnly = true)
    public LinkAnalyticsResponse getLinkAnalytics(String shortCode, Long userId, int days) {
        int clampedDays = clampDays(days);
        ShortUrl shortUrl = shortUrlRepository.findByShortCode(shortCode)
                .orElseThrow(ShortUrlNotFoundException::new);

        if (shortUrl.getWorkspace() != null
                && (userId == null || !shortUrl.getWorkspace().getOwner().getId().equals(userId))) {
            throw new ForbiddenOperationException("You do not have access to this short URL");
        }

        Instant since = startOfWindow(clampedDays);
        List<ClickEvent> events = clickEventRepository.findByShortUrlIdSince(shortUrl.getId(), since);

        return new LinkAnalyticsResponse(
                shortUrl.getShortCode(),
                shortUrl.getOriginalUrl(),
                shortUrl.getClickCount(),
                clampedDays,
                buildDailySeries(events, clampedDays),
                buildBreakdown(events, ClickEvent::getReferrer, 8),
                buildBreakdown(events, ClickEvent::getDeviceType, 6),
                buildBreakdown(events, ClickEvent::getBrowser, 6),
                buildBreakdown(events, ClickEvent::getCountry, 8)
        );
    }

    @Transactional(readOnly = true)
    public WorkspaceAnalyticsResponse getWorkspaceAnalytics(Long userId, Long workspaceId, int days) {
        int clampedDays = clampDays(days);
        Workspace workspace = workspaceService.resolveOwnedWorkspace(userId, workspaceId);

        List<ShortUrl> workspaceLinks = shortUrlRepository.findAllByWorkspaceFiltered(
                workspace.getId(), null, null, null
        );
        long totalLinks = workspaceLinks.size();
        long activeLinks = workspaceLinks.stream().filter(ShortUrl::isActive).count();

        Instant since = startOfWindow(clampedDays);
        List<ClickEvent> events = clickEventRepository.findByWorkspaceIdSince(workspace.getId(), since);

        List<TopLinkSummary> topLinks = workspaceLinks.stream()
                .sorted(Comparator.comparingLong(ShortUrl::getClickCount).reversed())
                .limit(5)
                .map(link -> new TopLinkSummary(
                        link.getShortCode(),
                        link.getTitle(),
                        link.getOriginalUrl(),
                        link.getClickCount()
                ))
                .toList();

        long totalClicks = workspaceLinks.stream().mapToLong(ShortUrl::getClickCount).sum();

        return new WorkspaceAnalyticsResponse(
                workspace.getId(),
                clampedDays,
                totalClicks,
                totalLinks,
                activeLinks,
                buildDailySeries(events, clampedDays),
                topLinks,
                buildBreakdown(events, ClickEvent::getReferrer, 8),
                buildBreakdown(events, ClickEvent::getDeviceType, 6),
                buildBreakdown(events, ClickEvent::getCountry, 8)
        );
    }

    private int clampDays(int days) {
        if (days < 1) return 7;
        return Math.min(days, 90);
    }

    private Instant startOfWindow(int days) {
        LocalDate startDay = LocalDate.now(ZoneOffset.UTC).minusDays(days - 1L);
        return startDay.atStartOfDay().toInstant(ZoneOffset.UTC);
    }

    private List<DailyClickCount> buildDailySeries(List<ClickEvent> events, int days) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate start = today.minusDays(days - 1L);

        Map<LocalDate, Long> counts = new LinkedHashMap<>();
        for (int i = 0; i < days; i++) {
            counts.put(start.plusDays(i), 0L);
        }

        for (ClickEvent event : events) {
            LocalDate day = event.getClickedAt().atZone(ZoneOffset.UTC).toLocalDate();
            if (counts.containsKey(day)) {
                counts.put(day, counts.get(day) + 1);
            }
        }

        return counts.entrySet().stream()
                .map(e -> new DailyClickCount(e.getKey().toString(), e.getValue()))
                .toList();
    }

    private List<BreakdownEntry> buildBreakdown(
            List<ClickEvent> events,
            Function<ClickEvent, String> classifier,
            int limit
    ) {
        return events.stream()
                .collect(Collectors.groupingBy(
                        e -> {
                            String val = classifier.apply(e);
                            return (val == null || val.isBlank()) ? "Unknown" : val;
                        },
                        Collectors.counting()
                ))
                .entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(limit)
                .map(e -> new BreakdownEntry(e.getKey(), e.getValue()))
                .toList();
    }

    static String normalizeReferrer(String rawReferrer) {
        if (rawReferrer == null || rawReferrer.isBlank()) {
            return "Direct";
        }
        try {
            URI uri = URI.create(rawReferrer.trim());
            String host = uri.getHost();
            if (host != null && !host.isBlank()) {
                return host.startsWith("www.") ? host.substring(4) : host;
            }
        } catch (IllegalArgumentException ignored) {
            // Fall through to truncated raw value
        }
        String trimmed = rawReferrer.trim();
        return trimmed.length() > 120 ? trimmed.substring(0, 120) : trimmed;
    }

    public static String parseDeviceType(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return "Unknown";
        }
        String ua = userAgent.toLowerCase(Locale.ROOT);
        if (ua.contains("bot") || ua.contains("crawl") || ua.contains("spider") || ua.contains("curl")) {
            return "Bot";
        }
        if (ua.contains("ipad") || ua.contains("tablet")) {
            return "Tablet";
        }
        if (ua.contains("mobile") || ua.contains("android") || ua.contains("iphone")) {
            return "Mobile";
        }
        return "Desktop";
    }

    static String parseBrowser(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return "Other";
        }
        String ua = userAgent.toLowerCase(Locale.ROOT);
        if (ua.contains("edg/")) return "Edge";
        if (ua.contains("chrome/") && !ua.contains("edg/")) return "Chrome";
        if (ua.contains("firefox/")) return "Firefox";
        if (ua.contains("safari/") && !ua.contains("chrome/")) return "Safari";
        return "Other";
    }

    public static String normalizeCountry(String rawCountry) {
        if (rawCountry == null || rawCountry.isBlank()) {
            return "Unknown";
        }
        String cleaned = rawCountry.trim().toUpperCase(Locale.ROOT);
        return cleaned.length() > 16 ? cleaned.substring(0, 16) : cleaned;
    }
}
