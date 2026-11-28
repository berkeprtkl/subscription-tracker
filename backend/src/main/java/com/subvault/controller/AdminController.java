package com.subvault.controller;

import com.subvault.dto.AdminLoginRequest;
import com.subvault.security.JwtUtil;
import com.subvault.service.AdminService;
import com.subvault.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * Admin API endpoint'leri.
 * /api/admin/** → Admin JWT token gerektirir (ROLE_ADMIN).
 * /api/admin/login → Public (token yok).
 */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;
    private final JwtUtil jwtUtil;
    private final AuditLogService auditLogService;

    public AdminController(AdminService adminService, JwtUtil jwtUtil, AuditLogService auditLogService) {
        this.adminService = adminService;
        this.jwtUtil = jwtUtil;
        this.auditLogService = auditLogService;
    }

    // ─── Auth ───────────────────────────────────────────────────────────────────

    /**
     * POST /api/admin/login
     * Admin girişi. Başarılı olursa admin JWT token döner.
     */
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody AdminLoginRequest request,
                                   HttpServletRequest httpRequest) {
        String ip = AuditLogService.extractIp(httpRequest);
        String userAgent = httpRequest.getHeader("User-Agent");

        try {
            Map<String, Object> response = adminService.login(request, ip, userAgent);
            return ResponseEntity.ok(response);
        } catch (IllegalStateException e) {
            // Hesap kilitli
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            // Geçersiz kimlik bilgileri
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    // ─── Dashboard ───────────────────────────────────────────────────────────────

    /**
     * GET /api/admin/dashboard
     * Genel istatistikler.
     */
    @GetMapping("/dashboard")
    public ResponseEntity<?> dashboard() {
        return ResponseEntity.ok(adminService.getDashboardStats());
    }

    // ─── Users ───────────────────────────────────────────────────────────────────

    /**
     * GET /api/admin/users?page=0&size=20&search=...&days=7
     * Tüm kullanıcıları veya son X gündeki yeni kullanıcıları listeler.
     */
    @GetMapping("/users")
    public ResponseEntity<?> getUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Integer days) {
        return ResponseEntity.ok(adminService.getUsers(page, size, search, days));
    }

    // ─── Subscriptions ───────────────────────────────────────────────────────────

    /**
     * GET /api/admin/subscriptions?page=0&size=20&search=...&category=...&billingCycle=...&isTrial=...
     * Sistemdeki tüm abonelikleri detaylı olarak listeler.
     */
    @GetMapping("/subscriptions")
    public ResponseEntity<?> getSubscriptions(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String billingCycle,
            @RequestParam(required = false) Boolean isTrial) {
        return ResponseEntity.ok(adminService.getSubscriptions(page, size, search, category, billingCycle, isTrial));
    }

    /**
     * GET /api/admin/users/{userId}
     * Belirli bir kullanıcının detayları + abonelikleri + son aktivitesi.
     */
    @GetMapping("/users/{userId}")
    public ResponseEntity<?> getUserDetail(@PathVariable UUID userId) {
        try {
            return ResponseEntity.ok(adminService.getUserDetail(userId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * DELETE /api/admin/users/{userId}
     * Kullanıcıyı ve tüm aboneliklerini siler.
     */
    @DeleteMapping("/users/{userId}")
    public ResponseEntity<?> deleteUser(@PathVariable UUID userId,
                                        HttpServletRequest httpRequest) {
        String ip = AuditLogService.extractIp(httpRequest);
        String userAgent = httpRequest.getHeader("User-Agent");
        String adminUsername = extractAdminUsername(httpRequest);

        try {
            adminService.deleteUser(userId, adminUsername, ip, userAgent);
            return ResponseEntity.ok(Map.of("message", "Kullanıcı başarıyla silindi."));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    // ─── Audit Logs ───────────────────────────────────────────────────────────────

    /**
     * GET /api/admin/audit-logs?page=0&size=50&search=...&actorType=USER&success=true&action=LOGIN&hours=24
     * Audit log listesi (sayfalı, çoklu filtre destekli).
     */
    @GetMapping("/audit-logs")
    public ResponseEntity<?> getAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String actorType,
            @RequestParam(required = false) Boolean success,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) Integer hours) {
        return ResponseEntity.ok(adminService.getAuditLogs(page, size, search, actorType, success, action, hours));
    }

    /**
     * GET /api/admin/audit-logs/{logId}
     * Tek bir audit log kaydının tüm detaylarını, değişikliklerini ve ilişkili kullanıcı/kaynak bilgisini döner.
     */
    @GetMapping("/audit-logs/{logId}")
    public ResponseEntity<?> getAuditLogDetail(@PathVariable UUID logId) {
        try {
            return ResponseEntity.ok(adminService.getAuditLogDetail(logId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    // ─── Health check ─────────────────────────────────────────────────────────────

    /**
     * GET /api/admin/ping
     * Token geçerliliği kontrolü için.
     */
    @GetMapping("/ping")
    public ResponseEntity<?> ping(HttpServletRequest httpRequest) {
        String adminUsername = extractAdminUsername(httpRequest);
        return ResponseEntity.ok(Map.of(
                "status", "ok",
                "admin", adminUsername,
                "timestamp", java.time.LocalDateTime.now().toString()
        ));
    }

    // ─── Helper ──────────────────────────────────────────────────────────────────

    private String extractAdminUsername(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            try {
                return jwtUtil.extractEmail(authHeader.substring(7));
            } catch (Exception ignored) {}
        }
        return "unknown-admin";
    }
}
