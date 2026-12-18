package com.gonugunta.nanourl.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.gonugunta.nanourl.entity.AuditLog;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    List<AuditLog> findTop50ByWorkspaceIdOrderByCreatedAtDesc(Long workspaceId);
}
