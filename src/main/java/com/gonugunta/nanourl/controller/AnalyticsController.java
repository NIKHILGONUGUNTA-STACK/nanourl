package com.gonugunta.nanourl.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.gonugunta.nanourl.dto.response.LinkAnalyticsResponse;
import com.gonugunta.nanourl.dto.response.WorkspaceAnalyticsResponse;
import com.gonugunta.nanourl.security.AuthenticatedUser;
import com.gonugunta.nanourl.service.AnalyticsService;

@RestController
@RequestMapping("/api/v1")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/urls/{shortCode}/analytics")
    public ResponseEntity<LinkAnalyticsResponse> getLinkAnalytics(
            @PathVariable String shortCode,
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(defaultValue = "7") int days
    ) {
        Long userId = user != null ? user.userId() : null;
        return ResponseEntity.ok(analyticsService.getLinkAnalytics(shortCode, userId, days));
    }

    @GetMapping("/analytics/overview")
    public ResponseEntity<WorkspaceAnalyticsResponse> getWorkspaceAnalytics(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) Long workspaceId,
            @RequestParam(defaultValue = "7") int days
    ) {
        return ResponseEntity.ok(analyticsService.getWorkspaceAnalytics(user.userId(), workspaceId, days));
    }
}
