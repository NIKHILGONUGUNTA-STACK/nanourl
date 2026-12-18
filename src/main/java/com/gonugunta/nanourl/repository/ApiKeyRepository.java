package com.gonugunta.nanourl.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.gonugunta.nanourl.entity.ApiKey;

public interface ApiKeyRepository extends JpaRepository<ApiKey, Long> {

    @Query("""
            SELECT k FROM ApiKey k
            JOIN FETCH k.workspace w
            JOIN FETCH w.owner
            WHERE k.keyHash = :keyHash
            """)
    Optional<ApiKey> findByKeyHashWithWorkspaceAndOwner(@Param("keyHash") String keyHash);

    List<ApiKey> findByWorkspaceIdOrderByCreatedAtDesc(Long workspaceId);
}
