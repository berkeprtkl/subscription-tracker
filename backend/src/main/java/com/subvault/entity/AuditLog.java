package com.subvault.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Sistemde gerçekleşen her önemli eylemi kaydeden audit log tablosu.
 * Kim, ne zaman, ne yaptı, hangi IP'den, başarılı mıydı?
 */
@Entity
@Table(name = "audit_logs", indexes = {
    @Index(name = "idx_audit_actor_type", columnList = "actor_type"),
    @Index(name = "idx_audit_action", columnList = "action"),
    @Index(name = "idx_audit_created_at", columnList = "created_at"),
    @Index(name = "idx_audit_user_id", columnList = "user_id")
})
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    private UUID id;

    /**
     * Eylemi yapan aktörün tipi: USER veya ADMIN
     */
    @Column(name = "actor_type", nullable = false, length = 20)
    private String actorType;

    /**
     * Eylemi yapanın e-posta veya kullanıcı adı.
     */
    @Column(name = "actor_identifier", nullable = false)
    private String actorIdentifier;

    /**
     * İlgili kullanıcının UUID'si (varsa).
     */
    @Column(name = "user_id")
    private UUID userId;

    /**
     * Gerçekleştirilen eylem: LOGIN, LOGOUT, REGISTER, SUBSCRIPTION_ADDED vb.
     */
    @Column(nullable = false, length = 50)
    private String action;

    /**
     * Etkilenen kaynak/nesne adı.
     */
    @Column(name = "resource_type", length = 50)
    private String resourceType;

    /**
     * Etkilenen kaynağın ID'si.
     */
    @Column(name = "resource_id")
    private String resourceId;

    /**
     * Eylem detayları (JSON formatında ek bilgi).
     */
    @Column(columnDefinition = "TEXT")
    private String details;

    /**
     * İstek yapan IP adresi.
     */
    @Column(name = "ip_address", length = 45)
    private String ipAddress;

    /**
     * Kullanıcının kullandığı User-Agent.
     */
    @Column(name = "user_agent", length = 500)
    private String userAgent;

    /**
     * Eylem başarılı mı?
     */
    @Column(nullable = false)
    private boolean success;

    /**
     * Başarısız olma sebebi.
     */
    @Column(name = "failure_reason", length = 500)
    private String failureReason;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    public AuditLog() {}

    // Getters and Setters

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getActorType() { return actorType; }
    public void setActorType(String actorType) { this.actorType = actorType; }

    public String getActorIdentifier() { return actorIdentifier; }
    public void setActorIdentifier(String actorIdentifier) { this.actorIdentifier = actorIdentifier; }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public String getResourceType() { return resourceType; }
    public void setResourceType(String resourceType) { this.resourceType = resourceType; }

    public String getResourceId() { return resourceId; }
    public void setResourceId(String resourceId) { this.resourceId = resourceId; }

    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }

    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }

    public String getUserAgent() { return userAgent; }
    public void setUserAgent(String userAgent) { this.userAgent = userAgent; }

    public boolean isSuccess() { return success; }
    public void setSuccess(boolean success) { this.success = success; }

    public String getFailureReason() { return failureReason; }
    public void setFailureReason(String failureReason) { this.failureReason = failureReason; }

    public LocalDateTime getCreatedAt() { return createdAt; }

    // Builder
    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private final AuditLog log = new AuditLog();

        public Builder actorType(String actorType) { log.actorType = actorType; return this; }
        public Builder actorIdentifier(String actorIdentifier) { log.actorIdentifier = actorIdentifier; return this; }
        public Builder userId(UUID userId) { log.userId = userId; return this; }
        public Builder action(String action) { log.action = action; return this; }
        public Builder resourceType(String resourceType) { log.resourceType = resourceType; return this; }
        public Builder resourceId(String resourceId) { log.resourceId = resourceId; return this; }
        public Builder details(String details) { log.details = details; return this; }
        public Builder ipAddress(String ipAddress) { log.ipAddress = ipAddress; return this; }
        public Builder userAgent(String userAgent) { log.userAgent = userAgent; return this; }
        public Builder success(boolean success) { log.success = success; return this; }
        public Builder failureReason(String failureReason) { log.failureReason = failureReason; return this; }

        public AuditLog build() { return log; }
    }
}
