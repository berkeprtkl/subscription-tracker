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
    private final ExchangeRateService exchangeRateService;

    public AdminService(
            AdminRepository adminRepository,
            UserRepository userRepository,
            SubscriptionRepository subscriptionRepository,
            AuditLogRepository auditLogRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            AuditLogService auditLogService) {
        this(adminRepository, userRepository, subscriptionRepository, auditLogRepository,
                passwordEncoder, jwtUtil, auditLogService, new ExchangeRateService());
    }

    @org.springframework.beans.factory.annotation.Autowired
    public AdminService(
            AdminRepository adminRepository,
            UserRepository userRepository,
            SubscriptionRepository subscriptionRepository,
            AuditLogRepository auditLogRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            AuditLogService auditLogService,
            ExchangeRateService exchangeRateService) {
        this.adminRepository = adminRepository;
        this.userRepository = userRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.auditLogRepository = auditLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.auditLogService = auditLogService;
        this.exchangeRateService = exchangeRateService;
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
     * Tüm kullanıcıları veya son X gündeki yeni kullanıcıları listele (sayfalı ve detaylı).
     */
    public Map<String, Object> getUsers(int page, int size, String search, Integer days) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Page<User> userPage;
        boolean hasSearch = search != null && !search.isBlank();
        String trimmedSearch = hasSearch ? search.trim() : "";

        if (days != null && days > 0) {
            LocalDateTime after = LocalDateTime.now().minusDays(days);
            if (hasSearch) {
                userPage = userRepository.findRecentUsersWithSearch(after, trimmedSearch, pageable);
            } else {
                userPage = userRepository.findByCreatedAtAfter(after, pageable);
            }
        } else {
            if (hasSearch) {
                userPage = userRepository.findByEmailContainingIgnoreCaseOrNameContainingIgnoreCase(
                        trimmedSearch, trimmedSearch, pageable);
            } else {
                userPage = userRepository.findAll(pageable);
            }
        }

        List<Map<String, Object>> users = new ArrayList<>();
        for (User user : userPage.getContent()) {
            Map<String, Object> u = new LinkedHashMap<>();
            u.put("id", user.getId());
            u.put("name", user.getName());
            u.put("email", user.getEmail());
            u.put("createdAt", user.getCreatedAt());

            List<Subscription> subs = subscriptionRepository.findByUserId(user.getId());
            u.put("subscriptionCount", subs.size());

            long trialCount = 0;
            BigDecimal totalMonthly = BigDecimal.ZERO;
            List<Map<String, Object>> subPreview = new ArrayList<>();
            for (Subscription s : subs) {
                if (s.isTrial()) {
                    trialCount++;
                } else {
                    totalMonthly = totalMonthly.add(exchangeRateService.getMonthlyTryAmount(s));
                }
                Map<String, Object> sp = new LinkedHashMap<>();
                sp.put("id", s.getId());
                sp.put("platformName", s.getPlatformName());
                sp.put("price", s.getPrice());
                sp.put("currency", s.getCurrency());
                sp.put("billingCycle", s.getBillingCycle());
                sp.put("category", s.getCategory());
                sp.put("isTrial", s.isTrial());
                sp.put("monthlyTryEquivalent", exchangeRateService.getMonthlyTryAmount(s));
                subPreview.add(sp);
            }
            Map<String, BigDecimal> uBreakdown = exchangeRateService.calculateCurrencyBreakdown(subs);
            u.put("trialCount", trialCount);
            u.put("estimatedMonthlySpend", totalMonthly);
            u.put("currencyBreakdown", uBreakdown);
            u.put("formattedBreakdown", exchangeRateService.formatBreakdownText(uBreakdown));
            u.put("subscriptions", subPreview);

            // Kullanıcının son aktivite ve giriş bilgileri
            List<AuditLog> actorLogs = auditLogRepository.findTop10ByActorIdentifierOrderByCreatedAtDesc(user.getEmail());
            LocalDateTime lastActivityAt = null;
            String lastActivityAction = null;
            LocalDateTime lastLoginAt = null;
            String lastLoginIp = null;
            String registerIp = null;
            long failedCount = 0;
            for (AuditLog al : actorLogs) {
                if (lastActivityAt == null) {
                    lastActivityAt = al.getCreatedAt();
                    lastActivityAction = al.getAction();
                }
                if (lastLoginAt == null && "LOGIN".equals(al.getAction()) && al.isSuccess()) {
                    lastLoginAt = al.getCreatedAt();
                    lastLoginIp = al.getIpAddress();
                }
                if ("REGISTER".equals(al.getAction())) {
                    registerIp = al.getIpAddress();
                }
                if (!al.isSuccess()) {
                    failedCount++;
                }
            }
            u.put("lastActivityAt", lastActivityAt);
            u.put("lastActivityAction", lastActivityAction);
            u.put("lastLoginAt", lastLoginAt);
            u.put("lastLoginIp", lastLoginIp);
            u.put("registerIp", registerIp);
            u.put("recentFailedCount", failedCount);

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
     * Sistemdeki tüm abonelikleri detaylı ve filtreli listeler.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getSubscriptions(int page, int size, String search,
                                                String category, String billingCycle, Boolean isTrial) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("nextBillingDate").ascending());
        String sQuery = (search != null) ? search.trim() : "";
        String cQuery = (category != null) ? category.trim() : "";

        boolean filterCycle = billingCycle != null && !billingCycle.isBlank();
        Subscription.BillingCycle cycleVal = Subscription.BillingCycle.MONTHLY;
        if (filterCycle) {
            try {
                cycleVal = Subscription.BillingCycle.valueOf(billingCycle.trim().toUpperCase());
            } catch (IllegalArgumentException ignored) {
                filterCycle = false;
            }
        }

        boolean filterTrial = isTrial != null;
        boolean trialVal = isTrial != null && isTrial;

        Page<Subscription> subPage = subscriptionRepository.searchAllForAdmin(
                sQuery, cQuery, filterCycle, cycleVal, filterTrial, trialVal, pageable);

        List<Map<String, Object>> items = new ArrayList<>();
        for (Subscription s : subPage.getContent()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", s.getId());
            m.put("platformName", s.getPlatformName());
            m.put("price", s.getPrice());
            m.put("currency", s.getCurrency());
            m.put("billingCycle", s.getBillingCycle());
            BigDecimal monthlyEq = exchangeRateService.getMonthlyNativeAmount(s);
            m.put("monthlyEquivalent", monthlyEq);
            m.put("monthlyTryEquivalent", exchangeRateService.getMonthlyTryAmount(s));
            m.put("category", s.getCategory());
            m.put("isTrial", s.isTrial());
            m.put("trialEndDate", s.getTrialEndDate());
            m.put("nextBillingDate", s.getNextBillingDate());
            if (s.getUser() != null) {
                m.put("userId", s.getUser().getId());
                m.put("userName", s.getUser().getName());
                m.put("userEmail", s.getUser().getEmail());
            }
            items.add(m);
        }

        // Genel abonelik özet istatistikleri
        List<Subscription> allSubs = subscriptionRepository.findAll();
        long activeCount = 0;
        long trialCount = 0;
        long monthlyCount = 0;
        long yearlyCount = 0;
        BigDecimal totalMonthlySpend = BigDecimal.ZERO;
        Map<String, Long> categoryCounts = new LinkedHashMap<>();
        for (Subscription s : allSubs) {
            if (s.isTrial()) {
                trialCount++;
            } else {
                activeCount++;
                totalMonthlySpend = totalMonthlySpend.add(exchangeRateService.getMonthlyTryAmount(s));
            }
            if (s.getBillingCycle() == Subscription.BillingCycle.YEARLY) yearlyCount++;
            else monthlyCount++;
            String cat = s.getCategory() != null ? s.getCategory() : "Diğer";
            categoryCounts.put(cat, categoryCounts.getOrDefault(cat, 0L) + 1);
        }

        Map<String, BigDecimal> allBreakdown = exchangeRateService.calculateCurrencyBreakdown(allSubs);
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalCount", allSubs.size());
        summary.put("activeCount", activeCount);
        summary.put("trialCount", trialCount);
        summary.put("monthlyCount", monthlyCount);
        summary.put("yearlyCount", yearlyCount);
        summary.put("totalMonthlySpend", totalMonthlySpend);
        summary.put("formattedBreakdown", exchangeRateService.formatBreakdownText(allBreakdown));
        summary.put("categoryCounts", categoryCounts);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("subscriptions", items);
        response.put("summary", summary);
        response.put("totalElements", subPage.getTotalElements());
        response.put("totalPages", subPage.getTotalPages());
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
                totalMonthly = totalMonthly.add(exchangeRateService.getMonthlyTryAmount(s));
            }
        }

        Map<String, BigDecimal> userBreakdown = exchangeRateService.calculateCurrencyBreakdown(subscriptions);
        userMap.put("subscriptions", subList);
        userMap.put("subscriptionCount", subscriptions.size());
        userMap.put("estimatedMonthlySpend", totalMonthly);
        userMap.put("currencyBreakdown", userBreakdown);
        userMap.put("formattedBreakdown", exchangeRateService.formatBreakdownText(userBreakdown));

        // Audit logları
        List<Map<String, Object>> logs = new ArrayList<>();
        for (AuditLog log : recentLogs.getContent()) {
            logs.add(mapAuditLog(log));
        }
        userMap.put("recentActivity", logs);

        return userMap;
    }

    /**
     * Audit loglarını getir (sayfalı, çoklu filtre destekli).
     */
    public Map<String, Object> getAuditLogs(int page, int size, String search,
                                             String actorType, Boolean success,
                                             String action, Integer hours) {
        Pageable pageable = PageRequest.of(page, size);
        String sQuery = (search != null) ? search.trim() : "";
        String aType = (actorType != null) ? actorType.trim() : "";
        String actQuery = (action != null) ? action.trim() : "";
        boolean filterSuccess = success != null;
        boolean successVal = success != null && success;
        LocalDateTime since = (hours != null && hours > 0)
                ? LocalDateTime.now().minusHours(hours)
                : LocalDateTime.of(1970, 1, 1, 0, 0);

        Page<AuditLog> logPage = auditLogRepository.searchLogs(
                sQuery, aType, filterSuccess, successVal, actQuery, since, pageable);

        List<Map<String, Object>> logs = new ArrayList<>();
        for (AuditLog log : logPage.getContent()) {
            logs.add(mapAuditLog(log));
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("logs", logs);
        response.put("totalElements", logPage.getTotalElements());
        response.put("totalPages", logPage.getTotalPages());
        response.put("currentPage", page);
        return response;
    }

    /**
     * Tek bir audit log kaydının tüm detaylarını, neyin değiştiğini / değiştirilmeye çalışıldığını döner.
     */
    public Map<String, Object> getAuditLogDetail(UUID logId) {
        AuditLog log = auditLogRepository.findById(logId)
                .orElseThrow(() -> new IllegalArgumentException("Log kaydı bulunamadı."));

        Map<String, Object> detail = mapAuditLog(log);

        // İlgili kullanıcı bilgisi
        User relatedUser = null;
        if (log.getUserId() != null) {
            relatedUser = userRepository.findById(log.getUserId()).orElse(null);
        }
        if (relatedUser == null && "USER".equals(log.getActorType()) && log.getActorIdentifier() != null) {
            relatedUser = userRepository.findByEmail(log.getActorIdentifier().toLowerCase()).orElse(null);
        }
        if (relatedUser != null) {
            Map<String, Object> u = new LinkedHashMap<>();
            u.put("id", relatedUser.getId());
            u.put("name", relatedUser.getName());
            u.put("email", relatedUser.getEmail());
            u.put("createdAt", relatedUser.getCreatedAt());
            u.put("subscriptionCount", subscriptionRepository.findByUserId(relatedUser.getId()).size());
            detail.put("user", u);
        }

        // İlgili kaynak bilgisi (ör. Abonelik)
        if ("SUBSCRIPTION".equals(log.getResourceType()) && log.getResourceId() != null) {
            try {
                UUID subId = UUID.fromString(log.getResourceId());
                Subscription sub = subscriptionRepository.findById(subId).orElse(null);
                Map<String, Object> resMap = new LinkedHashMap<>();
                resMap.put("id", subId);
                if (sub != null) {
                    resMap.put("exists", true);
                    resMap.put("platformName", sub.getPlatformName());
                    resMap.put("price", sub.getPrice());
                    resMap.put("currency", sub.getCurrency());
                    resMap.put("billingCycle", sub.getBillingCycle());
                    resMap.put("category", sub.getCategory());
                    resMap.put("isTrial", sub.isTrial());
                    resMap.put("nextBillingDate", sub.getNextBillingDate());
                } else {
                    resMap.put("exists", false);
                    resMap.put("status", "Bu abonelik silinmiş veya artık mevcut değil.");
                }
                detail.put("resource", resMap);
            } catch (IllegalArgumentException ignored) {}
        }

        // Aynı aktörün son hareketleri (bağlam için)
        if (log.getActorIdentifier() != null) {
            List<AuditLog> recentByActor = auditLogRepository
                    .findTop10ByActorIdentifierOrderByCreatedAtDesc(log.getActorIdentifier());
            List<Map<String, Object>> timeline = new ArrayList<>();
            for (AuditLog r : recentByActor) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", r.getId());
                item.put("action", r.getAction());
                item.put("actionLabel", describeActionTitle(r.getAction()));
                item.put("success", r.isSuccess());
                item.put("createdAt", r.getCreatedAt());
                item.put("ipAddress", r.getIpAddress());
                item.put("isCurrent", r.getId().equals(log.getId()));
                Map<String, Object> parsed = parseStructuredDetails(r);
                item.put("summary", parsed.get("summary"));
                timeline.add(item);
            }
            detail.put("actorTimeline", timeline);
        }

        return detail;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseStructuredDetails(AuditLog log) {
        String raw = log.getDetails();
        com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
        if (raw != null && raw.trim().startsWith("{")) {
            try {
                Map<String, Object> parsed = mapper.readValue(raw, Map.class);
                if (!parsed.containsKey("summary")) {
                    parsed.put("summary", raw);
                }
                return parsed;
            } catch (Exception ignored) {}
        }

        // Eski düz metin log kayıtları için otomatik zenginleştirilmiş yapı üret
        Map<String, Object> fallback = new LinkedHashMap<>();
        String summary = (raw != null && !raw.isBlank()) ? raw : describeActionTitle(log.getAction());
        fallback.put("summary", summary);

        Map<String, Object> attempted = new LinkedHashMap<>();
        attempted.put("İşlem Tipi", describeActionTitle(log.getAction()) + " (" + log.getAction() + ")");
        attempted.put("İşlemi Yapan", log.getActorIdentifier() + " [" + log.getActorType() + "]");
        if (raw != null && !raw.isBlank()) {
            attempted.put("Kaydedilen Açıklama", raw);
        }
        if (!log.isSuccess() && log.getFailureReason() != null) {
            attempted.put("Hata / Reddedilme Sebebi", log.getFailureReason());
        }
        if (log.getResourceType() != null) {
            attempted.put("Hedef Kaynak Tipi", log.getResourceType());
        }
        if (log.getResourceId() != null) {
            attempted.put("Hedef Kaynak ID", log.getResourceId());
        }
        fallback.put("attempted", attempted);
        return fallback;
    }

    private Map<String, Object> mapAuditLog(AuditLog log) {
        Map<String, Object> l = new LinkedHashMap<>();
        Map<String, Object> structured = parseStructuredDetails(log);
        l.put("id", log.getId());
        l.put("actorType", log.getActorType());
        l.put("actorIdentifier", log.getActorIdentifier());
        l.put("userId", log.getUserId());
        l.put("action", log.getAction());
        l.put("actionLabel", describeActionTitle(log.getAction()));
        l.put("actionCategory", describeActionCategory(log.getAction()));
        l.put("resourceType", log.getResourceType());
        l.put("resourceId", log.getResourceId());
        l.put("details", structured.get("summary"));
        l.put("structuredDetails", structured);
        l.put("ipAddress", log.getIpAddress());
        l.put("userAgent", log.getUserAgent());
        l.put("success", log.isSuccess());
        l.put("failureReason", log.getFailureReason());
        l.put("createdAt", log.getCreatedAt());
        return l;
    }

    private String describeActionTitle(String action) {
        if (action == null) return "Bilinmeyen İşlem";
        return switch (action) {
            case "REGISTER" -> "Yeni Kullanıcı Kaydı";
            case "REGISTER_FAILED" -> "Başarısız Kayıt Denemesi";
            case "LOGIN" -> "Kullanıcı Girişi";
            case "LOGIN_FAILED" -> "Başarısız Kullanıcı Girişi";
            case "UPDATE_PROFILE" -> "Profil Bilgileri Güncellendi";
            case "UPDATE_PROFILE_FAILED" -> "Başarısız Profil Güncelleme Denemesi";
            case "PROFILE_EDIT_CANCELLED" -> "Profil Değişikliği İptal Edildi";
            case "FORGOT_PASSWORD" -> "Şifre Sıfırlama Talebi";
            case "FORGOT_PASSWORD_FAILED" -> "Başarısız Şifre Sıfırlama Talebi";
            case "SUBSCRIPTION_ADDED" -> "Yeni Abonelik Eklendi";
            case "SUBSCRIPTION_ADD_FAILED" -> "Abonelik Ekleme Başarısız";
            case "SUBSCRIPTION_UPDATED" -> "Abonelik Güncellendi";
            case "SUBSCRIPTION_UPDATE_FAILED" -> "Abonelik Güncelleme Başarısız";
            case "SUBSCRIPTION_DELETED" -> "Abonelik Silindi";
            case "SUBSCRIPTION_DELETE_FAILED" -> "Abonelik Silme Başarısız";
            case "ADMIN_LOGIN" -> "Admin Paneli Girişi";
            case "ADMIN_LOGIN_FAILED" -> "Başarısız Admin Giriş Denemesi";
            case "ADMIN_LOGIN_BLOCKED" -> "Kilitli Admin Hesabı Giriş Denemesi";
            case "ADMIN_ACCOUNT_LOCKED" -> "Admin Hesabı Kilitlendi (Brute-Force)";
            case "ADMIN_DELETE_USER" -> "Admin Tarafından Kullanıcı Silindi";
            case "TRIAL_REMINDER_SIMULATED" -> "Deneme Süresi Hatırlatması (Simülasyon)";
            default -> action;
        };
    }

    private String describeActionCategory(String action) {
        if (action == null) return "OTHER";
        if (action.startsWith("ADMIN_")) return "ADMIN";
        if (action.startsWith("SUBSCRIPTION_")) return "SUBSCRIPTION";
        if (action.contains("LOGIN")) return "AUTH";
        if (action.contains("REGISTER") || action.contains("PROFILE") || action.contains("PASSWORD")) return "ACCOUNT";
        return "OTHER";
    }

    /**
     * Kullanıcıyı sil (admin yetkisiyle).
     */
    @Transactional
    public void deleteUser(UUID userId, String adminUsername, String ip, String userAgent) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Kullanıcı bulunamadı."));

        String userEmail = user.getEmail();
        String userName = user.getName();
        // Önce abonelikleri sil
        List<Subscription> subs = subscriptionRepository.findByUserId(userId);
        List<String> subNames = new ArrayList<>();
        for (Subscription s : subs) {
            subNames.add(s.getPlatformName() + " (" + s.getPrice() + " " + s.getCurrency() + ")");
        }
        subscriptionRepository.deleteAll(subs);
        userRepository.delete(user);

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("Silinen Kullanıcı Adı", userName);
        snapshot.put("Silinen E-Posta", userEmail);
        snapshot.put("Silinen Kullanıcı ID", userId.toString());
        snapshot.put("Silinen Abonelik Sayısı", subs.size());
        if (!subNames.isEmpty()) {
            snapshot.put("Silinen Abonelikler", String.join(", ", subNames));
        }

        List<Map<String, Object>> changes = new ArrayList<>();
        changes.add(AuditLogService.changeEntry("user", "Kullanıcı Hesabı", userName + " <" + userEmail + ">", "Kalıcı Olarak Silindi"));
        if (!subs.isEmpty()) {
            changes.add(AuditLogService.changeEntry("subscriptions", "Bağlı Abonelikler", subs.size() + " adet (" + String.join(", ", subNames) + ")", "0 adet (Silindi)"));
        }

        String richDetails = auditLogService.buildRichDetails(
                "Kullanıcı ve " + subs.size() + " aboneliği silindi: " + userName + " (" + userEmail + ")",
                changes, null, snapshot
        );

        auditLogService.log("ADMIN", adminUsername, userId,
                "ADMIN_DELETE_USER", "USER", userId.toString(),
                richDetails,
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
