package com.agrirent.service;

import com.agrirent.common.enums.AuditActionStatus;
import com.agrirent.entity.AuditLog;
import com.agrirent.entity.User;
import com.agrirent.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Persists structured audit log records. Never pass passwords, JWTs, or refresh tokens in details.
 */
@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    @Transactional
    public void log(User actor, String action, String targetEntity, String targetId,
                    String details, AuditActionStatus status) {
        AuditLog entry = AuditLog.builder()
                .actor(actor)
                .actorName(actor != null ? actor.getFullName() : "System")
                .actorRole(actor != null ? actor.getRole().name() : "SYSTEM")
                .action(action)
                .targetEntity(targetEntity)
                .targetId(targetId)
                .details(details)
                .status(status)
                .build();
        auditLogRepository.save(entry);
    }

    @Transactional
    public void logSystem(String action, String targetEntity, String targetId,
                          String details, AuditActionStatus status) {
        log(null, action, targetEntity, targetId, details, status);
    }
}
