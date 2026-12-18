package com.gonugunta.nanourl.repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.gonugunta.nanourl.entity.ShortUrl;

public interface ShortUrlRepository extends JpaRepository<ShortUrl, Long> {

    Optional<ShortUrl> findByShortCode(String shortCode);

    boolean existsByShortCode(String shortCode);

    @Query("""
            SELECT s FROM ShortUrl s
            WHERE s.workspace.id = :workspaceId
              AND (:folder IS NULL OR s.folder = :folder)
              AND (:campaignId IS NULL OR s.campaign.id = :campaignId)
              AND (:active IS NULL OR s.active = :active)
            ORDER BY s.createdAt DESC
            """)
    List<ShortUrl> findAllByWorkspaceFiltered(
            @Param("workspaceId") Long workspaceId,
            @Param("folder") String folder,
            @Param("campaignId") Long campaignId,
            @Param("active") Boolean active
    );

    @Modifying
    @Query("""
            UPDATE ShortUrl s
            SET s.clickCount = s.clickCount + 1,
                s.lastAccessedAt = :accessedAt
            WHERE s.id = :id
            """)
    int recordClick(@Param("id") Long id, @Param("accessedAt") Instant accessedAt);

    @Modifying
    @Query("""
            UPDATE ShortUrl s
            SET s.active = false,
                s.updatedAt = :now
            WHERE s.active = true
              AND s.expiresAt IS NOT NULL
              AND s.expiresAt <= :now
            """)
    int deactivateExpiredLinks(@Param("now") Instant now);
}
