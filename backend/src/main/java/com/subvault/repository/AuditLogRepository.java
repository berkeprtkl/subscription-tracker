package com.subvault.repository;

import com.subvault.entity.AuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * AuditLog tablosu için veritabanı işlemleri.
 */
@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {

    Page<AuditLog> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<AuditLog> findByActionContainingIgnoreCaseOrActorIdentifierContainingIgnoreCaseOrderByCreatedAtDesc(
        String action, String actorIdentifier, Pageable pageable
    );

    Page<AuditLog> findByActorTypeOrderByCreatedAtDesc(String actorType, Pageable pageable);

    Page<AuditLog> findBySuccessOrderByCreatedAtDesc(boolean success, Pageable pageable);

    Page<AuditLog> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    List<AuditLog> findTop10ByActorIdentifierOrderByCreatedAtDesc(String actorIdentifier);

    @Query("SELECT a FROM AuditLog a WHERE " +
           "(:search = '' OR " +
           " LOWER(a.action) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
           " LOWER(a.actorIdentifier) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
           " LOWER(COALESCE(a.details, '')) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
           " LOWER(COALESCE(a.failureReason, '')) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
           " LOWER(COALESCE(a.ipAddress, '')) LIKE LOWER(CONCAT('%', :search, '%'))) AND " +
           "(:actorType = '' OR a.actorType = :actorType) AND " +
           "(:filterSuccess = false OR a.success = :successVal) AND " +
           "(:action = '' OR a.action = :action OR a.action LIKE CONCAT(:action, '%')) AND " +
           "a.createdAt >= :since " +
           "ORDER BY a.createdAt DESC")
    Page<AuditLog> searchLogs(
            @Param("search") String search,
            @Param("actorType") String actorType,
            @Param("filterSuccess") boolean filterSuccess,
            @Param("successVal") boolean successVal,
            @Param("action") String action,
            @Param("since") LocalDateTime since,
            Pageable pageable);

    long countByCreatedAtAfter(LocalDateTime after);

    long countBySuccessFalseAndCreatedAtAfter(LocalDateTime after);

    long countByActionAndCreatedAtAfter(String action, LocalDateTime after);

    @Query("SELECT a.action, COUNT(a) FROM AuditLog a WHERE a.createdAt > :since GROUP BY a.action ORDER BY COUNT(a) DESC")
    List<Object[]> countByActionGrouped(@Param("since") LocalDateTime since);

    @Query("SELECT CAST(a.createdAt AS date), COUNT(a) FROM AuditLog a WHERE a.createdAt > :since GROUP BY CAST(a.createdAt AS date) ORDER BY CAST(a.createdAt AS date)")
    List<Object[]> countByDayGrouped(@Param("since") LocalDateTime since);
}
