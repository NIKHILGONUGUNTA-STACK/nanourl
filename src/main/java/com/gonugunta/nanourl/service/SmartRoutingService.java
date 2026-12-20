package com.gonugunta.nanourl.service;

import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.gonugunta.nanourl.dto.request.CreateRoutingRuleRequest;
import com.gonugunta.nanourl.dto.response.RoutingRuleResponse;
import com.gonugunta.nanourl.entity.RoutingRule;
import com.gonugunta.nanourl.entity.ShortUrl;
import com.gonugunta.nanourl.exception.ForbiddenOperationException;
import com.gonugunta.nanourl.exception.ResourceNotFoundException;
import com.gonugunta.nanourl.exception.ShortUrlNotFoundException;
import com.gonugunta.nanourl.repository.RoutingRuleRepository;
import com.gonugunta.nanourl.repository.ShortUrlRepository;

@Service
public class SmartRoutingService {

    private final RoutingRuleRepository routingRuleRepository;
    private final ShortUrlRepository shortUrlRepository;
    private final UrlSafetyService urlSafetyService;

    public SmartRoutingService(
            RoutingRuleRepository routingRuleRepository,
            ShortUrlRepository shortUrlRepository,
            UrlSafetyService urlSafetyService
    ) {
        this.routingRuleRepository = routingRuleRepository;
        this.shortUrlRepository = shortUrlRepository;
        this.urlSafetyService = urlSafetyService;
    }

    @Transactional(readOnly = true)
    public List<RoutingRuleResponse> listRules(String shortCode, Long userId) {
        ShortUrl shortUrl = findAndVerifyAccess(shortCode, userId);
        return routingRuleRepository.findByShortUrlIdOrderByPriorityAscIdAsc(shortUrl.getId())
                .stream()
                .map(r -> toResponse(shortUrl.getShortCode(), r))
                .toList();
    }

    @Transactional
    public RoutingRuleResponse createRule(String shortCode, CreateRoutingRuleRequest request, Long userId) {
        ShortUrl shortUrl = findAndVerifyAccess(shortCode, userId);
        urlSafetyService.validateDestinationUrl(request.targetUrl());

        RoutingRule rule = new RoutingRule();
        rule.setShortUrl(shortUrl);
        rule.setRuleType(request.ruleType().trim().toUpperCase(Locale.ROOT));
        rule.setMatchValue(request.matchValue().trim());
        rule.setTargetUrl(request.targetUrl().trim());
        rule.setPriority(request.priority() != null ? request.priority() : 100);
        rule.setActive(true);

        RoutingRule saved = routingRuleRepository.saveAndFlush(rule);
        return toResponse(shortUrl.getShortCode(), saved);
    }

    @Transactional
    public void deleteRule(String shortCode, Long ruleId, Long userId) {
        ShortUrl shortUrl = findAndVerifyAccess(shortCode, userId);
        RoutingRule rule = routingRuleRepository.findByIdAndShortUrlId(ruleId, shortUrl.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Routing rule not found"));
        routingRuleRepository.delete(rule);
    }

    @Transactional(readOnly = true)
    public String resolveTargetUrl(
            Long shortUrlId,
            String defaultUrl,
            String userAgent,
            String country,
            String acceptLanguage
    ) {
        if (shortUrlId == null) {
            return defaultUrl;
        }

        List<RoutingRule> rules = routingRuleRepository
                .findByShortUrlIdAndActiveTrueOrderByPriorityAscIdAsc(shortUrlId);
        if (rules.isEmpty()) {
            return defaultUrl;
        }

        String device = AnalyticsService.parseDeviceType(userAgent);
        String normalizedCountry = AnalyticsService.normalizeCountry(country);
        String primaryLanguage = parsePrimaryLanguage(acceptLanguage);

        for (RoutingRule rule : rules) {
            if (matches(rule, device, normalizedCountry, primaryLanguage)) {
                return rule.getTargetUrl();
            }
        }
        return defaultUrl;
    }

    private boolean matches(RoutingRule rule, String device, String country, String language) {
        String expected = rule.getMatchValue().trim();
        return switch (rule.getRuleType()) {
            case "DEVICE" -> device.equalsIgnoreCase(expected);
            case "COUNTRY" -> !"Unknown".equalsIgnoreCase(country) && country.equalsIgnoreCase(expected);
            case "LANGUAGE" -> !language.isEmpty() && (language.equalsIgnoreCase(expected)
                    || language.toLowerCase(Locale.ROOT).startsWith(expected.toLowerCase(Locale.ROOT) + "-"));
            default -> false;
        };
    }

    static String parsePrimaryLanguage(String acceptLanguage) {
        if (acceptLanguage == null || acceptLanguage.isBlank()) {
            return "";
        }
        String first = acceptLanguage.split(",")[0].trim();
        int semi = first.indexOf(';');
        if (semi >= 0) {
            first = first.substring(0, semi).trim();
        }
        return first;
    }

    private ShortUrl findAndVerifyAccess(String shortCode, Long userId) {
        ShortUrl shortUrl = shortUrlRepository.findByShortCode(shortCode)
                .orElseThrow(ShortUrlNotFoundException::new);

        if (shortUrl.getWorkspace() != null
                && (userId == null || !shortUrl.getWorkspace().getOwner().getId().equals(userId))) {
            throw new ForbiddenOperationException("You do not have access to this short URL");
        }
        return shortUrl;
    }

    private RoutingRuleResponse toResponse(String shortCode, RoutingRule rule) {
        return new RoutingRuleResponse(
                rule.getId(),
                shortCode,
                rule.getRuleType(),
                rule.getMatchValue(),
                rule.getTargetUrl(),
                rule.getPriority(),
                rule.isActive(),
                rule.getCreatedAt()
        );
    }
}
