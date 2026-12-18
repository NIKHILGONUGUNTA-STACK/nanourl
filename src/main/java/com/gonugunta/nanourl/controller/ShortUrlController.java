package com.gonugunta.nanourl.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.request.UpdateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlDetailsResponse;
import com.gonugunta.nanourl.dto.response.UrlResponse;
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
    public ResponseEntity<UrlResponse> createShortUrl(@Valid @RequestBody CreateShortUrlRequest request) {
        UrlResponse response = shortUrlService.createShortUrl(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/{shortCode}")
    public ResponseEntity<UrlDetailsResponse> getShortUrl(@PathVariable String shortCode) {
        return ResponseEntity.ok(shortUrlService.getShortUrl(shortCode));
    }

    @PatchMapping("/{shortCode}")
    public ResponseEntity<UrlDetailsResponse> updateShortUrl(
            @PathVariable String shortCode,
            @Valid @RequestBody UpdateShortUrlRequest request
    ) {
        return ResponseEntity.ok(shortUrlService.updateShortUrl(shortCode, request));
    }

    @DeleteMapping("/{shortCode}")
    public ResponseEntity<Void> deactivateShortUrl(@PathVariable String shortCode) {
        shortUrlService.deactivateShortUrl(shortCode);
        return ResponseEntity.noContent().build();
    }
}
