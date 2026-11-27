package com.subvault.service;

import com.subvault.dto.AdminLoginRequest;
import com.subvault.entity.Admin;
import com.subvault.entity.AuditLog;
import com.subvault.entity.Subscription;
import com.subvault.entity.User;
import com.subvault.repository.AdminRepository;
import com.subvault.repository.AuditLogRepository;
import com.subvault.repository.SubscriptionRepository;
import com.subvault.repository.UserRepository;
import com.subvault.security.JwtUtil;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Admin işlemlerini yöneten servis.
 * Güvenlik odaklı: brute-force koruması, rate limiting, token bazlı erişim.
 */
@Service
public class AdminService {

    // 5 başarısız deneme → 15 dakika kilit
    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final int LOCKOUT_MINUTES = 15;

    private final AdminRepository adminRepository;
    private final UserRepository userRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AuditLogService auditLogService;

    public AdminService(
            AdminRepository adminRepository,
            UserRepository userRepository,
            SubscriptionRepository subscriptionRepository,
            AuditLogRepository auditLogRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            AuditLogService auditLogService) {
        this.adminRepository = adminRepository;
        this.userRepository = userRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.auditLogRepository = auditLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.auditLogService = auditLogService;
    }

    /**
     * Admin girişi.
     * - Hesap kilitli mi kontrol edilir
     * - Şifre doğrulanır
     * - Başarısız denemelerde hesap kilitlenir
     */
    @Transactional
    public Map<String, Object> login(AdminLoginRequest request, String ip, String userAgent) {
        if (request.getUsername() == null || request.getUsername().isBlank()
                || request.getPassword() == null || request.getPassword().isBlank()) {
            throw new IllegalArgumentException("Kullanıcı adı ve şifre zorunludur.");
        }

        Admin admin = adminRepository.findByUsername(request.getUsername().trim().toLowerCase())
                .orElse(null);

        // Kullanıcı bulunamazsa genel hata ver (kullanıcı enumeration engeli)
        if (admin == null || !admin.isActive()) {
            auditLogService.log("ADMIN", request.getUsername(), null,
                    "ADMIN_LOGIN_FAILED", null, null,
                    "Kullanıcı bulunamadı veya pasif",
                    ip, userAgent, false, "Geçersiz kimlik bilgileri");
            throw new IllegalArgumentException("Geçersiz kullanıcı adı veya şifre.");
        }

        // Hesap kilitli mi?
        if (admin.isLocked()) {
            long minutesLeft = java.time.Duration.between(
                    LocalDateTime.now(), admin.getLockedUntil()).toMinutes() + 1;
            auditLogService.log("ADMIN", admin.getUsername(), null,
                    "ADMIN_LOGIN_BLOCKED", null, null,
                    "Hesap kilitli",
                    ip, userAgent, false, "Hesap geçici olarak kilitli");
            throw new IllegalStateException(
                    "Hesabınız geçici olarak kilitlendi. " + minutesLeft + " dakika sonra tekrar deneyin.");
        }

        // Şifre kontrolü
        if (!passwordEncoder.matches(request.getPassword(), admin.getPasswordHash())) {
            admin.setFailedLoginAttempts(admin.getFailedLoginAttempts() + 1);

            if (admin.getFailedLoginAttempts() >= MAX_FAILED_ATTEMPTS) {
                admin.setLockedUntil(LocalDateTime.now().plusMinutes(LOCKOUT_MINUTES));
                auditLogService.log("ADMIN", admin.getUsername(), null,
                        "ADMIN_ACCOUNT_LOCKED", null, null,
                        admin.getFailedLoginAttempts() + " başarısız deneme sonrası hesap kilitlendi",
                        ip, userAgent, false, "Brute-force koruması devreye girdi");
            } else {
                auditLogService.log("ADMIN", admin.getUsername(), null,
                        "ADMIN_LOGIN_FAILED", null, null,
                        "Yanlış şifre, deneme: " + admin.getFailedLoginAttempts(),
                        ip, userAgent, false, "Yanlış şifre");
            }
            adminRepository.save(admin);
            throw new IllegalArgumentException("Geçersiz kullanıcı adı veya şifre.");
        }

        // Başarılı giriş
        admin.setFailedLoginAttempts(0);
        admin.setLockedUntil(null);
        admin.setLastLoginAt(LocalDateTime.now());
        admin.setLastLoginIp(ip);
        adminRepository.save(admin);

        // Admin için özel JWT token üret (admin: true claim içerir)
        String token = jwtUtil.generateAdminToken(admin.getUsername());

        auditLogService.log("ADMIN", admin.getUsername(), null,
                "ADMIN_LOGIN", null, null,
                "Admin başarıyla giriş yaptı",
                ip, userAgent, true, null);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("token", token);
        response.put("username", admin.getUsername());
        response.put("displayName", admin.getDisplayName());
        response.put("email", admin.getEmail());
        response.put("lastLoginAt", admin.getLastLoginAt());
        response.put("message", "Admin girişi başarılı.");
        return response;
    }

    /**
     * Dashboard özet istatistikleri.
     */
    public Map<String, Object> getDashboardStats() {
        LocalDateTime last24h = LocalDateTime.now().minusHours(24);
        LocalDateTime last7d = LocalDateTime.now().minusDays(7);
        LocalDateTime last30d = LocalDateTime.now().minusDays(30);

        long totalUsers = userRepository.count();
        long totalSubscriptions = subscriptionRepository.count();
        long totalAdminLogs = auditLogRepository.count();
        long logsLast24h = auditLogRepository.countByCreatedAtAfter(last24h);
        long failedLogsLast24h = auditLogRepository.countBySuccessFalseAndCreatedAtAfter(last24h);
        long newUsersLast7d = userRepository.countByCreatedAtAfter(last7d);
        long loginsLast24h = auditLogRepository.countByActionAndCreatedAtAfter("LOGIN", last24h);

        // Kategori bazlı istatistikler (tüm kullanıcılar)
        List<Object[]> actionStats = auditLogRepository.countByActionGrouped(last7d);
        List<Object[]> dailyActivity = auditLogRepository.countByDayGrouped(last30d);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalUsers", totalUsers);
        stats.put("totalSubscriptions", totalSubscriptions);
        stats.put("totalLogs", totalAdminLogs);
        stats.put("logsLast24h", logsLast24h);
        stats.put("failedActionsLast24h", failedLogsLast24h);
        stats.put("newUsersLast7d", newUsersLast7d);
        stats.put("loginsLast24h", loginsLast24h);

        // Action breakdown
        Map<String, Long> actionBreakdown = new LinkedHashMap<>();
        for (Object[] row : actionStats) {
            actionBreakdown.put((String) row[0], (Long) row[1]);
        }
        stats.put("actionBreakdown", actionBreakdown);

        // Daily activity
        List<Map<String, Object>> dailyList = new ArrayList<>();
        for (Object[] row : dailyActivity) {
            Map<String, Object> day = new LinkedHashMap<>();
            day.put("date", row[0].toString());
            day.put("count", row[1]);
            dailyList.add(day);
        }
        stats.put("dailyActivity", dailyList);

        return stats;
    }

    /**
     * Tüm kullanıcıları listele (sayfalı).
     */
    public Map<String, Object> getUsers(int page, int size, String search) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Page<User> userPage;

        if (search != null && !search.isBlank()) {
            userPage = userRepository.findByEmailContainingIgnoreCaseOrNameContainingIgnoreCase(
                    search.trim(), search.trim(), pageable);
        } else {
            userPage = userRepository.findAll(pageable);
        }

        List<Map<String, Object>> users = new ArrayList<>();
        for (User user : userPage.getContent()) {
            Map<String, Object> u = new LinkedHashMap<>();
            u.put("id", user.getId());
            u.put("name", user.getName());
            u.put("email", user.getEmail());
            u.put("createdAt", user.getCreatedAt());
            // Abonelik sayısı
            long subCount = subscriptionRepository.findByUserId(user.getId()).size();
            u.put("subscriptionCount", subCount);
            users.add(u);
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("users", users);
        response.put("totalElements", userPage.getTotalElements());
        response.put("totalPages", userPage.getTotalPages());
        response.put("currentPage", page);
        return response;
    }

    /**
     * Belirli bir kullanıcının detayları.
     */
    public Map<String, Object> getUserDetail(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Kullanıcı bulunamadı."));

        List<Subscription> subscriptions = subscriptionRepository.findByUserId(userId);

        // Son aktivite logları
        Page<AuditLog> recentLogs = auditLogRepository.findByUserIdOrderByCreatedAtDesc(
                userId, PageRequest.of(0, 20));

        Map<String, Object> userMap = new LinkedHashMap<>();
        userMap.put("id", user.getId());
        userMap.put("name", user.getName());
        userMap.put("email", user.getEmail());
        userMap.put("createdAt", user.getCreatedAt());

        // Abonelikler
        List<Map<String, Object>> subList = new ArrayList<>();
        BigDecimal totalMonthly = BigDecimal.ZERO;
        for (Subscription s : subscriptions) {
            Map<String, Object> sub = new LinkedHashMap<>();
            sub.put("id", s.getId());
            sub.put("platformName", s.getPlatformName());
            sub.put("price", s.getPrice());
            sub.put("currency", s.getCurrency());
            sub.put("billingCycle", s.getBillingCycle());
            sub.put("category", s.getCategory());
            sub.put("isTrial", s.isTrial());
            sub.put("nextBillingDate", s.getNextBillingDate());
            subList.add(sub);

            if (!s.isTrial()) {
                BigDecimal monthly = s.getBillingCycle() == Subscription.BillingCycle.YEARLY
                        ? s.getPrice().divide(BigDecimal.valueOf(12), 2, java.math.RoundingMode.HALF_UP)
                        : s.getPrice();
                totalMonthly = totalMonthly.add(monthly);
            }
        }

        userMap.put("subscriptions", subList);
        userMap.put("subscriptionCount", subscriptions.size());
        userMap.put("estimatedMonthlySpend", totalMonthly);

        // Audit logları
        List<Map<String, Object>> logs = new ArrayList<>();
        for (AuditLog log : recentLogs.getContent()) {
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("id", log.getId());
            l.put("action", log.getAction());
            l.put("success", log.isSuccess());
            l.put("ipAddress", log.getIpAddress());
            l.put("createdAt", log.getCreatedAt());
            l.put("details", log.getDetails());
            logs.add(l);
        }
        userMap.put("recentActivity", logs);

        return userMap;
    }

    /**
     * Audit loglarını getir (sayfalı, filtrelenmiş).
     */
    public Map<String, Object> getAuditLogs(int page, int size, String search,
                                             String actorType, Boolean success) {
        Pageable pageable = PageRequest.of(page, size);
        Page<AuditLog> logPage;

        if (search != null && !search.isBlank()) {
            logPage = auditLogRepository
                    .findByActionContainingIgnoreCaseOrActorIdentifierContainingIgnoreCaseOrderByCreatedAtDesc(
                            search.trim(), search.trim(), pageable);
        } else if (actorType != null && !actorType.isBlank()) {
            logPage = auditLogRepository.findByActorTypeOrderByCreatedAtDesc(actorType, pageable);
        } else if (success != null) {
            logPage = auditLogRepository.findBySuccessOrderByCreatedAtDesc(success, pageable);
        } else {
            logPage = auditLogRepository.findAllByOrderByCreatedAtDesc(pageable);
        }

        List<Map<String, Object>> logs = new ArrayList<>();
        for (AuditLog log : logPage.getContent()) {
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("id", log.getId());
            l.put("actorType", log.getActorType());
            l.put("actorIdentifier", log.getActorIdentifier());
            l.put("userId", log.getUserId());
            l.put("action", log.getAction());
            l.put("resourceType", log.getResourceType());
            l.put("resourceId", log.getResourceId());
            l.put("details", log.getDetails());
            l.put("ipAddress", log.getIpAddress());
            l.put("userAgent", log.getUserAgent());
            l.put("success", log.isSuccess());
            l.put("failureReason", log.getFailureReason());
            l.put("createdAt", log.getCreatedAt());
            logs.add(l);
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("logs", logs);
        response.put("totalElements", logPage.getTotalElements());
        response.put("totalPages", logPage.getTotalPages());
        response.put("currentPage", page);
        return response;
    }

    /**
     * Kullanıcıyı sil (admin yetkisiyle).
     */
    @Transactional
    public void deleteUser(UUID userId, String adminUsername, String ip, String userAgent) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Kullanıcı bulunamadı."));

        String userEmail = user.getEmail();
        // Önce abonelikleri sil
        List<Subscription> subs = subscriptionRepository.findByUserId(userId);
        subscriptionRepository.deleteAll(subs);
        userRepository.delete(user);

        auditLogService.log("ADMIN", adminUsername, userId,
                "ADMIN_DELETE_USER", "USER", userId.toString(),
                "Kullanıcı silindi: " + userEmail,
                ip, userAgent, true, null);
    }

    /**
     * İlk admin oluşturma (sadece hiç admin yoksa çalışır).
     * Uygulama başlangıcında otomatik çağrılır.
     */
    @Transactional
    public void initializeDefaultAdmin(String username, String password, String email, String displayName) {
        if (adminRepository.existsByUsername(username.toLowerCase())) {
            return; // Zaten var
        }

        Admin admin = new Admin();
        admin.setUsername(username.toLowerCase());
        admin.setPasswordHash(passwordEncoder.encode(password));
        admin.setEmail(email);
        admin.setDisplayName(displayName);
        admin.setActive(true);
        adminRepository.save(admin);
    }
}
