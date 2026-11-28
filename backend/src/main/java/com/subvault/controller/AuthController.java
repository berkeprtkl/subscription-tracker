package com.subvault.controller;

import com.subvault.dto.AuthResponse;
import com.subvault.dto.LoginRequest;
import com.subvault.dto.RegisterRequest;
import com.subvault.dto.UpdateProfileRequest;
import com.subvault.entity.User;
import com.subvault.repository.UserRepository;
import com.subvault.security.LoginAttemptService;
import com.subvault.service.AuthService;
import com.subvault.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AuditLogService auditLogService;
    private final UserRepository userRepository;
    private final LoginAttemptService loginAttemptService;

    public AuthController(AuthService authService, AuditLogService auditLogService,
                          UserRepository userRepository, LoginAttemptService loginAttemptService) {
        this.authService = authService;
        this.auditLogService = auditLogService;
        this.userRepository = userRepository;
        this.loginAttemptService = loginAttemptService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@RequestBody RegisterRequest request,
                                                  HttpServletRequest httpRequest) {
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        String email = request.getEmail() != null ? request.getEmail().trim().toLowerCase(Locale.ROOT) : "unknown";
        try {
            AuthResponse response = authService.register(request);
            User created = userRepository.findByEmail(response.getEmail()).orElse(null);
            UUID uid = created != null ? created.getId() : null;

            Map<String, Object> snapshot = new LinkedHashMap<>();
            snapshot.put("Ad Soyad", response.getName());
            snapshot.put("E-Posta", response.getEmail());
            if (uid != null) snapshot.put("Kullanıcı ID", uid.toString());

            List<Map<String, Object>> changes = new ArrayList<>();
            changes.add(AuditLogService.changeEntry("name", "Ad Soyad", "— (Yeni Kayıt)", response.getName()));
            changes.add(AuditLogService.changeEntry("email", "E-Posta", "— (Yeni Kayıt)", response.getEmail()));

            String richDetails = auditLogService.buildRichDetails(
                    "Yeni kullanıcı kaydı: " + response.getName() + " (" + response.getEmail() + ")",
                    changes, null, snapshot
            );
            auditLogService.log("USER", response.getEmail(), uid,
                    "REGISTER", "USER", uid != null ? uid.toString() : null,
                    richDetails, ip, ua, true, null);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (RuntimeException e) {
            Map<String, Object> attempted = new LinkedHashMap<>();
            attempted.put("Denenen Ad Soyad", request.getName());
            attempted.put("Denenen E-Posta", email);
            attempted.put("Şifre Uzunluğu", request.getPassword() != null ? request.getPassword().length() + " karakter" : "Boş");
            attempted.put("Hata Nedeni", e.getMessage());

            String richDetails = auditLogService.buildRichDetails(
                    "Başarısız kayıt denemesi (" + email + "): " + e.getMessage(),
                    null, attempted, null
            );
            auditLogService.log("USER", email, null,
                    "REGISTER_FAILED", "USER", null,
                    richDetails, ip, ua, false, e.getMessage());
            return ResponseEntity.badRequest().body(
                AuthResponse.builder().message(e.getMessage()).build()
            );
        }
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody LoginRequest request,
                                               HttpServletRequest httpRequest) {
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        String email = (request != null && request.getEmail() != null)
                ? request.getEmail().trim().toLowerCase(Locale.ROOT) : "unknown";
        User existingUser = userRepository.findByEmail(email).orElse(null);
        UUID uid = existingUser != null ? existingUser.getId() : null;

        // Brute-Force kontrolü (5 başarısız denemede 15 dk kilit)
        if (loginAttemptService.isBlocked(email)) {
            long minsLeft = loginAttemptService.getRemainingLockMinutes(email);
            String lockMsg = "Çok fazla başarısız giriş denemesi. Lütfen " + minsLeft + " dakika sonra tekrar deneyin.";
            Map<String, Object> attempted = new LinkedHashMap<>();
            attempted.put("Denenen E-Posta", email);
            attempted.put("Kilit Durumu", "Geçici Kilitli (" + minsLeft + " dk kaldı)");
            attempted.put("Reddedilme Sebebi", "Brute-force koruması");
            String richDetails = auditLogService.buildRichDetails(
                    "Kilitli kullanıcı hesabı giriş denemesi engellendi (" + email + ")",
                    null, attempted, null
            );
            auditLogService.log("USER", email, uid,
                    "LOGIN_BLOCKED", "USER", uid != null ? uid.toString() : null,
                    richDetails, ip, ua, false, lockMsg);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(AuthResponse.builder().message(lockMsg).build());
        }

        try {
            AuthResponse response = authService.login(request);
            loginAttemptService.recordSuccess(email);
            Map<String, Object> snapshot = new LinkedHashMap<>();
            snapshot.put("Kullanıcı Adı", response.getName());
            snapshot.put("E-Posta", response.getEmail());
            snapshot.put("Oturum Durumu", "JWT Token Üretildi");

            String richDetails = auditLogService.buildRichDetails(
                    "Kullanıcı başarıyla giriş yaptı (" + response.getName() + ")",
                    null, null, snapshot
            );
            auditLogService.log("USER", response.getEmail(), uid,
                    "LOGIN", "USER", uid != null ? uid.toString() : null,
                    richDetails, ip, ua, true, null);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            int failCount = loginAttemptService.recordFailure(email);
            Map<String, Object> attempted = new LinkedHashMap<>();
            attempted.put("Denenen E-Posta", email);
            attempted.put("Başarısız Deneme Sayısı", failCount + " / " + LoginAttemptService.MAX_ATTEMPTS);
            attempted.put("Hesap Mevcut mu?", existingUser != null ? "Evet (" + existingUser.getName() + ")" : "Hayır (Kayıtsız E-posta)");
            attempted.put("Reddedilme Sebebi", e.getMessage());

            String summary = failCount >= LoginAttemptService.MAX_ATTEMPTS
                    ? "5 başarısız giriş denemesi sonrası kullanıcı hesabı 15 dakika kilitlendi (" + email + ")"
                    : "Başarısız giriş denemesi (" + email + ", deneme " + failCount + "/5): " + (existingUser != null ? "Yanlış şifre girildi" : "Kayıtsız e-posta adresi");

            String richDetails = auditLogService.buildRichDetails(summary, null, attempted, null);
            auditLogService.log("USER", email, uid,
                    "LOGIN_FAILED", "USER", uid != null ? uid.toString() : null,
                    richDetails, ip, ua, false, e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(AuthResponse.builder().message("E-posta veya şifre hatalı.").build());
        }
    }

    /**
     * POST /api/auth/forgot-password
     * Body: { "email": "ornek@gmail.com" }
     */
    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> request,
                                             HttpServletRequest httpRequest) {
        String email = request.get("email");
        String normEmail = email != null ? email.trim().toLowerCase(Locale.ROOT) : "unknown";
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        User user = userRepository.findByEmail(normEmail).orElse(null);
        UUID uid = user != null ? user.getId() : null;
        try {
            String message = authService.forgotPassword(email);
            Map<String, Object> attempted = new LinkedHashMap<>();
            attempted.put("İstenen E-Posta", normEmail);
            attempted.put("Sistemde Kayıtlı mı?", user != null ? "Evet (" + user.getName() + ")" : "Hayır");

            String richDetails = auditLogService.buildRichDetails(
                    "Şifre sıfırlama isteği gönderildi (" + normEmail + ")",
                    null, attempted, null
            );
            auditLogService.log("USER", normEmail, uid,
                    "FORGOT_PASSWORD", "USER", uid != null ? uid.toString() : null,
                    richDetails, ip, ua, true, null);
            return ResponseEntity.ok(Map.of("message", message));
        } catch (RuntimeException e) {
            Map<String, Object> attempted = new LinkedHashMap<>();
            attempted.put("Denenen E-Posta", normEmail);
            attempted.put("Hata", e.getMessage());
            String richDetails = auditLogService.buildRichDetails(
                    "Başarısız şifre sıfırlama isteği: " + e.getMessage(),
                    null, attempted, null
            );
            auditLogService.log("USER", normEmail, uid,
                    "FORGOT_PASSWORD_FAILED", "USER", uid != null ? uid.toString() : null,
                    richDetails, ip, ua, false, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    /**
     * PUT /api/auth/update-profile
     * Sadece giriş yapmış (Token sahibi) kullanıcılar erişebilir.
     */
    @PutMapping("/update-profile")
    public ResponseEntity<AuthResponse> updateProfile(@RequestBody UpdateProfileRequest request,
                                                       HttpServletRequest httpRequest) {
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String currentEmail = (auth != null && auth.isAuthenticated()) ? auth.getName() : "unknown";
        User beforeUser = userRepository.findByEmail(currentEmail).orElse(null);
        String oldName = beforeUser != null ? beforeUser.getName() : "—";
        String oldEmail = beforeUser != null ? beforeUser.getEmail() : currentEmail;
        UUID uid = beforeUser != null ? beforeUser.getId() : null;

        try {
            AuthResponse response = authService.updateProfile(request);
            List<Map<String, Object>> changes = new ArrayList<>();
            if (request.getName() != null && !request.getName().trim().equals(oldName)) {
                changes.add(AuditLogService.changeEntry("name", "Ad Soyad", oldName, response.getName()));
            }
            if (request.getEmail() != null && !request.getEmail().trim().equalsIgnoreCase(oldEmail)) {
                changes.add(AuditLogService.changeEntry("email", "E-Posta", oldEmail, response.getEmail()));
            }
            if (StringUtils.hasText(request.getNewPassword())) {
                changes.add(AuditLogService.changeEntry("password", "Şifre", "•••••••• (Eski Şifre)", "•••••••• (Yeni Şifre Belirlendi)"));
            }

            Map<String, Object> snapshot = new LinkedHashMap<>();
            snapshot.put("Güncel Ad Soyad", response.getName());
            snapshot.put("Güncel E-Posta", response.getEmail());
            snapshot.put("Şifre Değişti mi?", StringUtils.hasText(request.getNewPassword()) ? "Evet" : "Hayır");

            String summary = changes.isEmpty()
                    ? "Profil güncelleme isteği (değişiklik yok)"
                    : "Profil güncellendi (" + changes.size() + " alan değişti)";

            String richDetails = auditLogService.buildRichDetails(summary, changes, null, snapshot);
            auditLogService.log("USER", response.getEmail(), uid,
                    "UPDATE_PROFILE", "USER", uid != null ? uid.toString() : null,
                    richDetails, ip, ua, true, null);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            List<Map<String, Object>> attemptedChanges = new ArrayList<>();
            if (request != null) {
                if (request.getName() != null && !request.getName().trim().equals(oldName)) {
                    attemptedChanges.add(AuditLogService.changeEntry("name", "Ad Soyad (Denenen)", oldName, request.getName()));
                }
                if (request.getEmail() != null && !request.getEmail().trim().equalsIgnoreCase(oldEmail)) {
                    attemptedChanges.add(AuditLogService.changeEntry("email", "E-Posta (Denenen)", oldEmail, request.getEmail()));
                }
                if (StringUtils.hasText(request.getNewPassword())) {
                    attemptedChanges.add(AuditLogService.changeEntry("password", "Şifre (Denenen)", "••••••••", "Yeni şifre (" + request.getNewPassword().length() + " karakter)"));
                }
            }

            Map<String, Object> attempted = new LinkedHashMap<>();
            attempted.put("Mevcut Ad Soyad", oldName);
            attempted.put("Mevcut E-Posta", oldEmail);
            if (request != null) {
                attempted.put("Değiştirilmek İstenen Ad", request.getName() != null ? request.getName() : "(Değiştirilmedi)");
                attempted.put("Değiştirilmek İstenen E-Posta", request.getEmail() != null ? request.getEmail() : "(Değiştirilmedi)");
                attempted.put("Şifre Değişikliği Denendi mi?", StringUtils.hasText(request.getNewPassword()) ? "Evet" : "Hayır");
            }
            attempted.put("Engellenme / Hata Sebebi", e.getMessage());

            String richDetails = auditLogService.buildRichDetails(
                    "Başarısız profil güncelleme denemesi: " + e.getMessage(),
                    attemptedChanges, attempted, null
            );
            auditLogService.log("USER", oldEmail, uid,
                    "UPDATE_PROFILE_FAILED", "USER", uid != null ? uid.toString() : null,
                    richDetails, ip, ua, false, e.getMessage());
            return ResponseEntity.badRequest().body(
                AuthResponse.builder().message(e.getMessage()).build()
            );
        }
    }

    /**
     * POST /api/auth/audit-event
     * İstemci tarafında (ör. profil düzenlerken şifre uyuşmazlığı veya değişiklik iptali) oluşan olayları loglar.
     */
    @PostMapping("/audit-event")
    public ResponseEntity<?> logClientEvent(@RequestBody Map<String, Object> payload,
                                            HttpServletRequest httpRequest) {
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String currentEmail = (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal()))
                ? auth.getName()
                : String.valueOf(payload.getOrDefault("email", "unknown"));
        User user = userRepository.findByEmail(currentEmail).orElse(null);
        UUID uid = user != null ? user.getId() : null;

        String action = String.valueOf(payload.getOrDefault("action", "PROFILE_EDIT_CANCELLED"));
        String summary = String.valueOf(payload.getOrDefault("summary", "Kullanıcı değişiklik işlemini iptal etti"));
        String reason = payload.get("failureReason") != null ? String.valueOf(payload.get("failureReason")) : null;
        boolean success = payload.get("success") instanceof Boolean ? (Boolean) payload.get("success") : false;

        Map<String, Object> attempted = new LinkedHashMap<>();
        if (user != null) {
            attempted.put("Mevcut Ad Soyad", user.getName());
            attempted.put("Mevcut E-Posta", user.getEmail());
        }
        if (payload.get("attempted") instanceof Map<?, ?> map) {
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                attempted.put(String.valueOf(entry.getKey()), entry.getValue());
            }
        }

        List<Map<String, Object>> changes = new ArrayList<>();
        if (user != null) {
            Object attemptedName = payload.get("attemptedName");
            if (attemptedName != null && !String.valueOf(attemptedName).isBlank()
                    && !String.valueOf(attemptedName).trim().equals(user.getName())) {
                changes.add(AuditLogService.changeEntry("name", "Ad Soyad (İptal Edilen)", user.getName(), attemptedName));
            }
            Object attemptedEmail = payload.get("attemptedEmail");
            if (attemptedEmail != null && !String.valueOf(attemptedEmail).isBlank()
                    && !String.valueOf(attemptedEmail).trim().equalsIgnoreCase(user.getEmail())) {
                changes.add(AuditLogService.changeEntry("email", "E-Posta (İptal Edilen)", user.getEmail(), attemptedEmail));
            }
            if (Boolean.TRUE.equals(payload.get("attemptedPasswordChange"))) {
                changes.add(AuditLogService.changeEntry("password", "Şifre (İptal Edilen)", "••••••••", "Yeni Şifre Denemesi (İptal/Hata)"));
            }
        }

        String richDetails = auditLogService.buildRichDetails(summary, changes, attempted, null);
        auditLogService.log("USER", currentEmail, uid,
                action, "USER", uid != null ? uid.toString() : null,
                richDetails, ip, ua, success, reason);
        return ResponseEntity.ok(Map.of("logged", true));
    }
}