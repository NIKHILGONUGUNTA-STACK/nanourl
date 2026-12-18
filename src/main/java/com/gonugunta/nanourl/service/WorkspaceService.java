package com.gonugunta.nanourl.service;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.gonugunta.nanourl.dto.request.CreateWorkspaceRequest;
import com.gonugunta.nanourl.dto.response.WorkspaceResponse;
import com.gonugunta.nanourl.entity.User;
import com.gonugunta.nanourl.entity.Workspace;
import com.gonugunta.nanourl.exception.ForbiddenOperationException;
import com.gonugunta.nanourl.exception.ResourceNotFoundException;
import com.gonugunta.nanourl.repository.UserRepository;
import com.gonugunta.nanourl.repository.WorkspaceRepository;

@Service
public class WorkspaceService {

    private final WorkspaceRepository workspaceRepository;
    private final UserRepository userRepository;

    public WorkspaceService(WorkspaceRepository workspaceRepository, UserRepository userRepository) {
        this.workspaceRepository = workspaceRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<WorkspaceResponse> listUserWorkspaces(Long userId) {
        return workspaceRepository.findByOwnerIdOrderByCreatedAtAsc(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public WorkspaceResponse createWorkspace(Long userId, CreateWorkspaceRequest request) {
        User owner = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String trimmedName = request.name().trim();
        Workspace workspace = new Workspace();
        workspace.setName(trimmedName);
        workspace.setSlug(generateUniqueSlug(trimmedName));
        workspace.setOwner(owner);

        return toResponse(workspaceRepository.saveAndFlush(workspace));
    }

    @Transactional(readOnly = true)
    public Workspace resolveOwnedWorkspace(Long userId, Long workspaceId) {
        if (workspaceId == null) {
            return workspaceRepository.findFirstByOwnerIdOrderByCreatedAtAsc(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Default workspace not found"));
        }

        Workspace workspace = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new ResourceNotFoundException("Workspace not found"));

        if (!workspace.getOwner().getId().equals(userId)) {
            throw new ForbiddenOperationException("You do not have access to this workspace");
        }
        return workspace;
    }

    private WorkspaceResponse toResponse(Workspace workspace) {
        return new WorkspaceResponse(
                workspace.getId(),
                workspace.getName(),
                workspace.getSlug(),
                workspace.getCreatedAt()
        );
    }

    private String generateUniqueSlug(String name) {
        String base = name.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (base.isEmpty()) {
            base = "workspace";
        }
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String candidate = base + "-" + suffix;
        return candidate.length() > 120 ? candidate.substring(0, 120) : candidate;
    }
}
