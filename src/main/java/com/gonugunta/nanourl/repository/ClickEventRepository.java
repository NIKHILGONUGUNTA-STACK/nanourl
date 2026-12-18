package com.gonugunta.nanourl.repository;

import java.time.Instant;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.gonugunta.nanourl.entity.ClickEvent;

public interface ClickEventRepository extends JpaRepository<ClickEvent, Long> {

    @Query("""
            SELECT c FROM ClickEvent c
            WHERE c.shortUrl.id = :shortUrlId
              AND c.clickedAt >= :since
            ORDER BY c.clickedAt ASC
            """)
    List<ClickEvent> findByShortUrlIdSince(
            @Param("shortUrlId") Long shortUrlId,
            @Param("since") Instant since
    );

    @Query("""
            SELECT c FROM ClickEvent c
            JOIN FETCH c.shortUrl s
            WHERE s.workspace.id = :workspaceId
              AND c.clickedAt >= :since
            ORDER BY c.clickedAt ASC
            """)
    List<ClickEvent> findByWorkspaceIdSince(
            @Param("workspaceId") Long workspaceId,
            @Param("since") Instant since
    );
}
