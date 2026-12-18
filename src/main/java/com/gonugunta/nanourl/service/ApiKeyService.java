package com.gonugunta.nanourl.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.gonugunta.nanourl.dto.request.CreateApiKeyRequest;
import com.gonugunta.nanourl.dto.response.ApiKeyCreatedResponse;
import com.gonugunta.nanourl.dto.response.ApiKeyResponse;
import com.gonugunta.nanourl.entity.ApiKey;
import com.gonugunta.nanourl.entity.AuditLog;
import com.gonugunta.nanourl.entity.Workspace;
import com.gonugunta.nanourl.exception.ForbiddenOperationException;
import com.gonugunta.nanourl.exception.ResourceNotFoundException;
import com.gonugunta.nanourl.repository.ApiKeyRepository;
import com.gonugunta.nanourl.repository.AuditLogRepository;
import com.gonugunta.nanourl.security.AuthenticatedUser;

@Service
public class ApiKeyService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final String KEY_PREFIX = "nurl_live_";

    private final ApiKeyRepository apiKeyRepository;
    private final AuditLogRepository auditLogRepository;
    private final WorkspaceService workspaceService;

    public ApiKeyService(
            ApiKeyRepository apiKeyRepository,
            AuditLogRepository auditLogRepository,
            WorkspaceService workspaceService
    ) {
        this.apiKeyRepository = apiKeyRepository;
        this.auditLogRepository = auditLogRepository;
        this.workspaceService = workspaceService;
    }

    @Transactional
    public ApiKeyCreatedResponse createApiKey(Long userId, CreateApiKeyRequest request) {
        Workspace workspace = workspaceService.resolveOwnedWorkspace(userId, request.workspaceId());

        String rawKey = generateRawKey();
        String prefix = rawKey.substring(0, Math.min(rawKey.length(), 18));

        ApiKey apiKey = new ApiKey();
        apiKey.setWorkspace(workspace);
        apiKey.setName(request.name().trim());
        apiKey.setKeyPrefix(prefix);
        apiKey.setKeyHash(sha256Hex(rawKey));
        apiKey.setExpiresAt(request.expiresAt());

        ApiKey saved = apiKeyRepository.saveAndFlush(apiKey);
        recordAudit(workspace, "API_KEY_CREATED", String.valueOf(saved.getId()));

        return new ApiKeyCreatedResponse(
                saved.getId(),
                workspace.getId(),
                saved.getName(),
                saved.getKeyPrefix(),
                rawKey,
                saved.getExpiresAt(),
                saved.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<ApiKeyResponse> listApiKeys(Long userId, Long workspaceId) {
        Workspace workspace = workspaceService.resolveOwnedWorkspace(userId, workspaceId);
        return apiKeyRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspace.getId())
                .stream()
                .map(k -> new ApiKeyResponse(
                        k.getId(),
                        workspace.getId(),
                        k.getName(),
                        k.getKeyPrefix(),
                        k.isActive(),
                        k.getExpiresAt(),
                        k.getLastUsedAt(),
                        k.getCreatedAt()
                ))
                .toList();
    }

    @Transactional
    public void revokeApiKey(Long userId, Long apiKeyId) {
        ApiKey apiKey = apiKeyRepository.findById(apiKeyId)
                .orElseThrow(() -> new ResourceNotFoundException("API key not found"));

        if (!apiKey.getWorkspace().getOwner().getId().equals(userId)) {
            throw new ForbiddenOperationException("You do not have access to this API key");
        }

        if (apiKey.isActive()) {
            apiKey.setActive(false);
            apiKeyRepository.saveAndFlush(apiKey);
            recordAudit(apiKey.getWorkspace(), "API_KEY_REVOKED", String.valueOf(apiKey.getId()));
        }
    }

    @Transactional
    public Optional<AuthenticatedUser> authenticate(String rawKey) {
        if (rawKey == null || rawKey.isBlank()) {
            return Optional.empty();
        }

        String hash = sha256Hex(rawKey.trim());
        Optional<ApiKey> found = apiKeyRepository.findByKeyHashWithWorkspaceAndOwner(hash);
        if (found.isEmpty()) {
            return Optional.empty();
        }

        ApiKey apiKey = found.get();
        if (!apiKey.isActive()) {
            return Optional.empty();
        }
        if (apiKey.getExpiresAt() != null && !apiKey.getExpiresAt().isAfter(Instant.now())) {
            return Optional.empty();
        }

        apiKey.setLastUsedAt(Instant.now());
        apiKeyRepository.save(apiKey);

        var owner = apiKey.getWorkspace().getOwner();
        return Optional.of(new AuthenticatedUser(owner.getId(), owner.getEmail(), owner.getRole()));
    }

    private void recordAudit(Workspace workspace, String action, String resourceId) {
        AuditLog log = new AuditLog();
        log.setWorkspace(workspace);
        log.setActor(workspace.getOwner());
        log.setAction(action);
        log.setResourceId(resourceId);
        auditLogRepository.save(log);
    }

    private String generateRawKey() {
        byte[] bytes = new byte[24];
        SECURE_RANDOM.nextBytes(bytes);
        return KEY_PREFIX + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
