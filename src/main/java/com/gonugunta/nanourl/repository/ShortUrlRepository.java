package com.gonugunta.nanourl.repository;

import java.time.Instant;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.gonugunta.nanourl.entity.ShortUrl;

public interface ShortUrlRepository extends JpaRepository<ShortUrl, Long> {

    Optional<ShortUrl> findByShortCode(String shortCode);

    boolean existsByShortCode(String shortCode);

    @Modifying
    @Query("""
            UPDATE ShortUrl s
            SET s.clickCount = s.clickCount + 1,
                s.lastAccessedAt = :accessedAt
            WHERE s.id = :id
            """)
    int recordClick(@Param("id") Long id, @Param("accessedAt") Instant accessedAt);
}
