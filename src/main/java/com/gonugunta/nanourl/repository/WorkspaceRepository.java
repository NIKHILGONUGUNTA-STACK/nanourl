package com.gonugunta.nanourl.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.gonugunta.nanourl.entity.Workspace;

public interface WorkspaceRepository extends JpaRepository<Workspace, Long> {

    List<Workspace> findByOwnerIdOrderByCreatedAtAsc(Long ownerId);

    Optional<Workspace> findFirstByOwnerIdOrderByCreatedAtAsc(Long ownerId);

    Optional<Workspace> findByIdAndOwnerId(Long id, Long ownerId);

    boolean existsBySlug(String slug);
}
