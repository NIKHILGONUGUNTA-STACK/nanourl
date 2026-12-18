package com.gonugunta.nanourl.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.gonugunta.nanourl.dto.request.CreateApiKeyRequest;
import com.gonugunta.nanourl.dto.response.ApiKeyCreatedResponse;
import com.gonugunta.nanourl.dto.response.ApiKeyResponse;
import com.gonugunta.nanourl.security.AuthenticatedUser;
import com.gonugunta.nanourl.service.ApiKeyService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/api-keys")
public class ApiKeyController {

    private final ApiKeyService apiKeyService;

    public ApiKeyController(ApiKeyService apiKeyService) {
        this.apiKeyService = apiKeyService;
    }

    @GetMapping
    public ResponseEntity<List<ApiKeyResponse>> listApiKeys(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) Long workspaceId
    ) {
        return ResponseEntity.ok(apiKeyService.listApiKeys(user.userId(), workspaceId));
    }

    @PostMapping
    public ResponseEntity<ApiKeyCreatedResponse> createApiKey(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody CreateApiKeyRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(apiKeyService.createApiKey(user.userId(), request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> revokeApiKey(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long id
    ) {
        apiKeyService.revokeApiKey(user.userId(), id);
        return ResponseEntity.noContent().build();
    }
}
