package com.subvault.service;

import com.subvault.entity.AuditLog;
import com.subvault.repository.AuditLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.UUID;

/**
 * Tüm önemli eylemleri audit_logs tablosuna kaydeden servis.
 * @Async ile arka planda çalışır, ana işlemi yavaşlatmaz.
 */
@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Async
    public void log(
            String actorType,
            String actorIdentifier,
            UUID userId,
            String action,
            String resourceType,
            String resourceId,
            String details,
            String ipAddress,
            String userAgent,
            boolean success,
            String failureReason
    ) {
        AuditLog log = AuditLog.builder()
                .actorType(actorType)
                .actorIdentifier(actorIdentifier != null ? actorIdentifier : "unknown")
                .userId(userId)
                .action(action)
                .resourceType(resourceType)
                .resourceId(resourceId)
                .details(details)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .success(success)
                .failureReason(failureReason)
                .build();

        auditLogRepository.save(log);
    }

    /**
     * HTTP isteğinden IP adresini çıkarır (proxy desteği dahil).
     */
    public static String extractIp(HttpServletRequest request) {
        String xForwardedFor = request.getHeader("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isEmpty()) {
            // İlk IP adresi gerçek kullanıcının IP'sidir
            return xForwardedFor.split(",")[0].trim();
        }
        String xRealIp = request.getHeader("X-Real-IP");
        if (xRealIp != null && !xRealIp.isEmpty()) {
            return xRealIp;
        }
        return request.getRemoteAddr();
    }
}
