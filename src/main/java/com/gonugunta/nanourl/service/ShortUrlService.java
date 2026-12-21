package com.gonugunta.nanourl.service;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.request.UpdateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlDetailsResponse;
import com.gonugunta.nanourl.dto.response.UrlResponse;
import com.gonugunta.nanourl.entity.Campaign;
import com.gonugunta.nanourl.entity.ShortUrl;
import com.gonugunta.nanourl.entity.Workspace;
import com.gonugunta.nanourl.exception.ForbiddenOperationException;
import com.gonugunta.nanourl.exception.ResourceNotFoundException;
import com.gonugunta.nanourl.exception.ShortUrlExpiredException;
import com.gonugunta.nanourl.exception.ShortUrlInactiveException;
import com.gonugunta.nanourl.exception.ShortUrlNotFoundException;
import com.gonugunta.nanourl.repository.CampaignRepository;
import com.gonugunta.nanourl.repository.ShortUrlRepository;
import com.gonugunta.nanourl.util.ShortCodeGenerator;

@Service
public class ShortUrlService {

    private final ShortUrlRepository shortUrlRepository;
    private final ShortCodeGenerator shortCodeGenerator;
    private final WorkspaceService workspaceService;
    private final CampaignRepository campaignRepository;
    private final AnalyticsService analyticsService;
    private final UrlCacheService urlCacheService;
    private final UrlSafetyService urlSafetyService;
    private final SmartRoutingService smartRoutingService;
    private final String baseUrl;
    private final int maxAttempts;

    public ShortUrlService(
            ShortUrlRepository shortUrlRepository,
            ShortCodeGenerator shortCodeGenerator,
            String baseUrl,
            int maxAttempts
    ) {
        this(shortUrlRepository, shortCodeGenerator, null, null, null, null, null, null, baseUrl, maxAttempts);
    }

    @Autowired
    public ShortUrlService(
            ShortUrlRepository shortUrlRepository,
            ShortCodeGenerator shortCodeGenerator,
            WorkspaceService workspaceService,
            CampaignRepository campaignRepository,
            AnalyticsService analyticsService,
            UrlCacheService urlCacheService,
            UrlSafetyService urlSafetyService,
            SmartRoutingService smartRoutingService,
            @Value("${nanourl.base-url}") String baseUrl,
            @Value("${nanourl.short-code.max-attempts}") int maxAttempts
    ) {
        if (maxAttempts <= 0) {
            throw new IllegalArgumentException("Short code max attempts must be positive");
        }

        this.shortUrlRepository = shortUrlRepository;
        this.shortCodeGenerator = shortCodeGenerator;
        this.workspaceService = workspaceService;
        this.campaignRepository = campaignRepository;
        this.analyticsService = analyticsService;
        this.urlCacheService = urlCacheService;
        this.urlSafetyService = urlSafetyService;
        this.smartRoutingService = smartRoutingService;
        this.baseUrl = stripTrailingSlash(baseUrl);
        this.maxAttempts = maxAttempts;
    }

    public UrlResponse createShortUrl(CreateShortUrlRequest request) {
        return createShortUrl(request, null);
    }

    public UrlResponse createShortUrl(CreateShortUrlRequest request, Long userId) {
        if (urlSafetyService != null) {
            urlSafetyService.validateDestinationUrl(request.url());
        }

        Workspace workspace = null;
        Campaign campaign = null;

        if (userId != null && workspaceService != null) {
            workspace = workspaceService.resolveOwnedWorkspace(userId, request.workspaceId());
            if (request.campaignId() != null && campaignRepository != null) {
                campaign = campaignRepository.findByIdAndWorkspaceId(request.campaignId(), workspace.getId())
                        .orElseThrow(() -> new ResourceNotFoundException("Campaign not found in workspace"));
            }
        }

        for (int attempt = 0; attempt < maxAttempts; attempt++) {
            String shortCode = shortCodeGenerator.generate();
            if (shortUrlRepository.existsByShortCode(shortCode)) {
                continue;
            }

            ShortUrl shortUrl = new ShortUrl();
            shortUrl.setShortCode(shortCode);
            shortUrl.setOriginalUrl(request.url());
            shortUrl.setExpiresAt(request.expiresAt());
            shortUrl.setTitle(request.title());
            shortUrl.setFolder(request.folder());
            shortUrl.setWorkspace(workspace);
            shortUrl.setCampaign(campaign);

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
        return resolveShortUrl(shortCode, null, null, null, null, null);
    }

    @Transactional
    public String resolveShortUrl(
            String shortCode,
            String referrer,
            String userAgent,
            String country,
            String requestId
    ) {
        return resolveShortUrl(shortCode, referrer, userAgent, country, null, requestId);
    }

    @Transactional
    public String resolveShortUrl(
            String shortCode,
            String referrer,
            String userAgent,
            String country,
            String acceptLanguage,
            String requestId
    ) {
        if (shortCode == null || shortCode.isBlank()) {
            throw new ShortUrlNotFoundException();
        }

        Instant now = Instant.now();

        if (urlCacheService != null) {
            var cached = urlCacheService.get(shortCode);
            if (cached.isPresent()) {
                CachedShortUrl entry = cached.get();
                if (entry.expiresAt() != null && !entry.expiresAt().isAfter(now)) {
                    urlCacheService.evict(shortCode);
                    throw new ShortUrlExpiredException();
                }
                shortUrlRepository.recordClick(entry.id(), now);
                if (analyticsService != null) {
                    analyticsService.recordClickEvent(entry.id(), now, referrer, userAgent, country, requestId);
                }
                return smartRoutingService != null
                        ? smartRoutingService.resolveTargetUrl(entry.id(), entry.originalUrl(), userAgent, country, acceptLanguage)
                        : entry.originalUrl();
            }
        }

        ShortUrl shortUrl = findShortUrlOrThrow(shortCode);

        if (!shortUrl.isActive() || "BLOCKED".equalsIgnoreCase(shortUrl.getSafetyStatus())) {
            throw new ShortUrlInactiveException();
        }

        // A URL is expired when expiresAt is now or in the past.
        if (shortUrl.getExpiresAt() != null
                && !shortUrl.getExpiresAt().isAfter(now)) {
            throw new ShortUrlExpiredException();
        }

        if (urlCacheService != null) {
            urlCacheService.put(
                    shortCode,
                    new CachedShortUrl(shortUrl.getId(), shortUrl.getOriginalUrl(), shortUrl.getExpiresAt())
            );
        }

        shortUrlRepository.recordClick(shortUrl.getId(), now);
        if (analyticsService != null) {
            analyticsService.recordClickEvent(shortUrl.getId(), now, referrer, userAgent, country, requestId);
        }
        return smartRoutingService != null
                ? smartRoutingService.resolveTargetUrl(
                        shortUrl.getId(), shortUrl.getOriginalUrl(), userAgent, country, acceptLanguage)
                : shortUrl.getOriginalUrl();
    }

    @Transactional(readOnly = true)
    public List<UrlDetailsResponse> listShortUrls(
            Long userId,
            Long workspaceId,
            String folder,
            Long campaignId,
            Boolean active
    ) {
        Workspace workspace = workspaceService.resolveOwnedWorkspace(userId, workspaceId);
        return shortUrlRepository.findAllByWorkspaceFiltered(workspace.getId(), folder, campaignId, active)
                .stream()
                .map(this::toDetailsResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public UrlDetailsResponse getShortUrl(String shortCode) {
        return getShortUrl(shortCode, null);
    }

    @Transactional(readOnly = true)
    public UrlDetailsResponse getShortUrl(String shortCode, Long userId) {
        ShortUrl shortUrl = findShortUrlOrThrow(shortCode);
        verifyAccess(shortUrl, userId);
        return toDetailsResponse(shortUrl);
    }

    @Transactional
    public UrlDetailsResponse updateShortUrl(String shortCode, UpdateShortUrlRequest request) {
        return updateShortUrl(shortCode, request, null);
    }

    @Transactional
    public UrlDetailsResponse updateShortUrl(String shortCode, UpdateShortUrlRequest request, Long userId) {
        ShortUrl shortUrl = findShortUrlOrThrow(shortCode);
        verifyAccess(shortUrl, userId);

        if (request.url() != null) {
            if (urlSafetyService != null) {
                urlSafetyService.validateDestinationUrl(request.url());
            }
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
        if (request.title() != null) {
            shortUrl.setTitle(request.title());
        }
        if (request.folder() != null) {
            shortUrl.setFolder(request.folder());
        }
        if (request.campaignId() != null && shortUrl.getWorkspace() != null && campaignRepository != null) {
            Campaign campaign = campaignRepository.findByIdAndWorkspaceId(
                            request.campaignId(),
                            shortUrl.getWorkspace().getId()
                    )
                    .orElseThrow(() -> new ResourceNotFoundException("Campaign not found in workspace"));
            shortUrl.setCampaign(campaign);
        }

        ShortUrl saved = shortUrlRepository.saveAndFlush(shortUrl);
        if (urlCacheService != null) {
            urlCacheService.evict(shortCode);
        }
        return toDetailsResponse(saved);
    }

    @Transactional
    public void deactivateShortUrl(String shortCode) {
        deactivateShortUrl(shortCode, null);
    }

    @Transactional
    public void deactivateShortUrl(String shortCode, Long userId) {
        ShortUrl shortUrl = findShortUrlOrThrow(shortCode);
        verifyAccess(shortUrl, userId);
        if (shortUrl.isActive()) {
            shortUrl.setActive(false);
            shortUrlRepository.saveAndFlush(shortUrl);
        }
        if (urlCacheService != null) {
            urlCacheService.evict(shortCode);
        }
    }

    @Transactional
    public void reportAbuse(String shortCode) {
        ShortUrl shortUrl = findShortUrlOrThrow(shortCode);
        if (!"BLOCKED".equalsIgnoreCase(shortUrl.getSafetyStatus())) {
            shortUrl.setSafetyStatus("FLAGGED");
            shortUrlRepository.saveAndFlush(shortUrl);
        }
    }

    private void verifyAccess(ShortUrl shortUrl, Long userId) {
        if (shortUrl.getWorkspace() != null) {
            if (userId == null || !shortUrl.getWorkspace().getOwner().getId().equals(userId)) {
                throw new ForbiddenOperationException("You do not have access to this short URL");
            }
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
                shortUrl.getLastAccessedAt(),
                shortUrl.getTitle(),
                shortUrl.getFolder(),
                shortUrl.getCampaign() != null ? shortUrl.getCampaign().getId() : null,
                shortUrl.getWorkspace() != null ? shortUrl.getWorkspace().getId() : null
        );
    }

    private String buildShortUrl(String shortCode) {
        return resolveBaseUrl() + "/" + shortCode;
    }

    private String resolveBaseUrl() {
        if (!isLocalhostBaseUrl(baseUrl)) {
            return baseUrl;
        }
        try {
            RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
            if (attrs instanceof ServletRequestAttributes servletAttrs) {
                var request = servletAttrs.getRequest();
                String origin = ServletUriComponentsBuilder.fromRequest(request)
                        .replacePath(request.getContextPath())
                        .replaceQuery(null)
                        .build()
                        .toUriString();
                String normalized = stripTrailingSlash(origin);
                if (!normalized.isBlank() && !isLocalhostBaseUrl(normalized)) {
                    return normalized;
                }
            }
        } catch (IllegalStateException ex) {
            // Fall back to configured baseUrl outside active servlet requests.
        }
        return baseUrl;
    }

    private static String stripTrailingSlash(String value) {
        if (value == null) {
            return "";
        }
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }

    private static boolean isLocalhostBaseUrl(String value) {
        if (value == null || value.isBlank()) {
            return true;
        }
        String lower = value.toLowerCase(Locale.ROOT);
        return lower.startsWith("http://localhost")
                || lower.startsWith("https://localhost")
                || lower.startsWith("http://127.0.0.1")
                || lower.startsWith("https://127.0.0.1");
    }
}
