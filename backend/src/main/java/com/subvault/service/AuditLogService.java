package com.subvault.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.subvault.entity.AuditLog;
import com.subvault.repository.AuditLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Tüm önemli eylemleri audit_logs tablosuna kaydeden servis.
 * @Async ile arka planda çalışır, ana işlemi yavaşlatmaz.
 */
@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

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
     * Yapılandırılmış JSON detay metni üretir (özet + değişiklikler + denenen değerler + anlık görüntü).
     */
    public String buildRichDetails(
            String summary,
            List<Map<String, Object>> changes,
            Map<String, Object> attempted,
            Map<String, Object> snapshot
    ) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("summary", summary);
            if (changes != null && !changes.isEmpty()) {
                payload.put("changes", changes);
            }
            if (attempted != null && !attempted.isEmpty()) {
                payload.put("attempted", attempted);
            }
            if (snapshot != null && !snapshot.isEmpty()) {
                payload.put("snapshot", snapshot);
            }
            return objectMapper.writeValueAsString(payload);
        } catch (Exception e) {
            return summary;
        }
    }

    public static Map<String, Object> changeEntry(String field, String label, Object oldValue, Object newValue) {
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.put("field", field);
        entry.put("label", label);
        entry.put("oldValue", oldValue != null ? String.valueOf(oldValue) : "—");
        entry.put("newValue", newValue != null ? String.valueOf(newValue) : "—");
        return entry;
    }

    /**
     * HTTP isteğinden IP adresini çıkarır ve log enjeksiyonuna karşı temizler.
     */
    public static String extractIp(HttpServletRequest request) {
        if (request == null) return "unknown";
        String candidate = null;
        String xForwardedFor = request.getHeader("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isEmpty()) {
            candidate = xForwardedFor.split(",")[0].trim();
        }
        if (candidate == null || candidate.isEmpty()) {
            String xRealIp = request.getHeader("X-Real-IP");
            if (xRealIp != null && !xRealIp.isEmpty()) {
                candidate = xRealIp.trim();
            }
        }
        if (candidate == null || candidate.isEmpty()) {
            candidate = request.getRemoteAddr();
        }
        if (candidate == null) return "unknown";
        // İlk geçersiz karakterden sonrasını tamamen kes (Log Injection / XSS / Spoofing koruması)
        String cleanPrefix = candidate.replaceFirst("(?s)[^0-9a-fA-F.:].*$", "");
        if (cleanPrefix.isEmpty()) return "unknown";
        return cleanPrefix.length() > 45 ? cleanPrefix.substring(0, 45) : cleanPrefix;
    }
}
