package com.subvault.controller;

import com.subvault.dto.AuthResponse;
import com.subvault.dto.LoginRequest;
import com.subvault.dto.RegisterRequest;
import com.subvault.service.AuthService;
import com.subvault.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.subvault.dto.UpdateProfileRequest;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AuditLogService auditLogService;

    public AuthController(AuthService authService, AuditLogService auditLogService) {
        this.authService = authService;
        this.auditLogService = auditLogService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request,
                                                  HttpServletRequest httpRequest) {
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        try {
            AuthResponse response = authService.register(request);
            auditLogService.log("USER", request.getEmail(), null,
                    "REGISTER", "USER", null,
                    "Yeni kullanıcı kaydı: " + request.getName(),
                    ip, ua, true, null);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (RuntimeException e) {
            auditLogService.log("USER", request.getEmail(), null,
                    "REGISTER_FAILED", "USER", null,
                    e.getMessage(), ip, ua, false, e.getMessage());
            // Hata fırlatıldığında 403 yerine 400 Bad Request ve hata mesajını dön!
            return ResponseEntity.badRequest().body(
                AuthResponse.builder().message(e.getMessage()).build()
            );
        }
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request,
                                               HttpServletRequest httpRequest) {
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        try {
            AuthResponse response = authService.login(request);
            auditLogService.log("USER", request.getEmail(), null,
                    "LOGIN", "USER", null,
                    "Kullanıcı giriş yaptı",
                    ip, ua, true, null);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            auditLogService.log("USER", request.getEmail(), null,
                    "LOGIN_FAILED", "USER", null,
                    e.getMessage(), ip, ua, false, e.getMessage());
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
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        try {
            String message = authService.forgotPassword(email);
            auditLogService.log("USER", email, null,
                    "FORGOT_PASSWORD", "USER", null,
                    "Şifre sıfırlama isteği", ip, ua, true, null);
            return ResponseEntity.ok(Map.of("message", message));
        } catch (RuntimeException e) {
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
        try {
            AuthResponse response = authService.updateProfile(request);
            auditLogService.log("USER", response.getEmail(), null,
                    "UPDATE_PROFILE", "USER", null,
                    "Profil güncellendi", ip, ua, true, null);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            // Şifre yanlışsa veya mail kullanılıyorsa 400 Bad Request döner
            return ResponseEntity.badRequest().body(
                AuthResponse.builder().message(e.getMessage()).build()
            );
        }
    }
}