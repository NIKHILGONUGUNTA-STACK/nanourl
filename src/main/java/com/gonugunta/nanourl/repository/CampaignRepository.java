package com.gonugunta.nanourl.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.gonugunta.nanourl.entity.Campaign;

public interface CampaignRepository extends JpaRepository<Campaign, Long> {

    List<Campaign> findByWorkspaceIdOrderByCreatedAtDesc(Long workspaceId);

    Optional<Campaign> findByIdAndWorkspaceId(Long id, Long workspaceId);

    boolean existsByWorkspaceIdAndNameIgnoreCase(Long workspaceId, String name);
}
