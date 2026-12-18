package com.gonugunta.nanourl.controller;

import java.net.URI;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.request.UpdateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlDetailsResponse;
import com.gonugunta.nanourl.dto.response.UrlResponse;
import com.gonugunta.nanourl.security.AuthenticatedUser;
import com.gonugunta.nanourl.service.ShortUrlService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/urls")
public class ShortUrlController {

    private final ShortUrlService shortUrlService;

    public ShortUrlController(ShortUrlService shortUrlService) {
        this.shortUrlService = shortUrlService;
    }

    @PostMapping
    public ResponseEntity<UrlResponse> createShortUrl(
            @Valid @RequestBody CreateShortUrlRequest request,
            @AuthenticationPrincipal AuthenticatedUser user
    ) {
        Long userId = user != null ? user.userId() : null;
        UrlResponse response = shortUrlService.createShortUrl(request, userId);
        return ResponseEntity.status(HttpStatus.CREATED)
                .location(URI.create("/api/v1/urls/" + response.shortCode()))
                .body(response);
    }

    @GetMapping
    public ResponseEntity<List<UrlDetailsResponse>> listShortUrls(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) Long workspaceId,
            @RequestParam(required = false) String folder,
            @RequestParam(required = false) Long campaignId,
            @RequestParam(required = false) Boolean active
    ) {
        return ResponseEntity.ok(
                shortUrlService.listShortUrls(user.userId(), workspaceId, folder, campaignId, active)
        );
    }

    @GetMapping("/{shortCode}")
    public ResponseEntity<UrlDetailsResponse> getShortUrl(
            @PathVariable String shortCode,
            @AuthenticationPrincipal AuthenticatedUser user
    ) {
        Long userId = user != null ? user.userId() : null;
        return ResponseEntity.ok(shortUrlService.getShortUrl(shortCode, userId));
    }

    @PatchMapping("/{shortCode}")
    public ResponseEntity<UrlDetailsResponse> updateShortUrl(
            @PathVariable String shortCode,
            @Valid @RequestBody UpdateShortUrlRequest request,
            @AuthenticationPrincipal AuthenticatedUser user
    ) {
        Long userId = user != null ? user.userId() : null;
        return ResponseEntity.ok(shortUrlService.updateShortUrl(shortCode, request, userId));
    }

    @DeleteMapping("/{shortCode}")
    public ResponseEntity<Void> deactivateShortUrl(
            @PathVariable String shortCode,
            @AuthenticationPrincipal AuthenticatedUser user
    ) {
        Long userId = user != null ? user.userId() : null;
        shortUrlService.deactivateShortUrl(shortCode, userId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{shortCode}/report")
    public ResponseEntity<Void> reportAbuse(@PathVariable String shortCode) {
        shortUrlService.reportAbuse(shortCode);
        return ResponseEntity.accepted().build();
    }
}
