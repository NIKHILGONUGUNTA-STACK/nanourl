package com.gonugunta.nanourl.service;

import java.util.Locale;
import java.util.UUID;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.gonugunta.nanourl.dto.request.LoginRequest;
import com.gonugunta.nanourl.dto.request.RegisterRequest;
import com.gonugunta.nanourl.dto.response.AuthResponse;
import com.gonugunta.nanourl.entity.User;
import com.gonugunta.nanourl.entity.Workspace;
import com.gonugunta.nanourl.exception.ConflictException;
import com.gonugunta.nanourl.exception.InvalidCredentialsException;
import com.gonugunta.nanourl.repository.UserRepository;
import com.gonugunta.nanourl.repository.WorkspaceRepository;
import com.gonugunta.nanourl.security.JwtService;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            WorkspaceRepository workspaceRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.workspaceRepository = workspaceRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("An account with this email already exists");
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole("USER");
        User savedUser = userRepository.saveAndFlush(user);

        String workspaceName = (request.workspaceName() != null && !request.workspaceName().isBlank())
                ? request.workspaceName().trim()
                : "Personal";

        Workspace workspace = new Workspace();
        workspace.setName(workspaceName);
        workspace.setSlug(generateUniqueSlug(workspaceName));
        workspace.setOwner(savedUser);
        Workspace savedWorkspace = workspaceRepository.saveAndFlush(workspace);

        String token = jwtService.generateToken(savedUser.getId(), savedUser.getEmail(), savedUser.getRole());
        return new AuthResponse(
                token,
                "Bearer",
                savedUser.getId(),
                savedUser.getEmail(),
                savedWorkspace.getId(),
                savedWorkspace.getName()
        );
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(InvalidCredentialsException::new);

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException();
        }

        Workspace defaultWorkspace = workspaceRepository
                .findFirstByOwnerIdOrderByCreatedAtAsc(user.getId())
                .orElse(null);

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole());
        return new AuthResponse(
                token,
                "Bearer",
                user.getId(),
                user.getEmail(),
                defaultWorkspace != null ? defaultWorkspace.getId() : null,
                defaultWorkspace != null ? defaultWorkspace.getName() : null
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
