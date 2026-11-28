
package com.subvault.service;

import com.subvault.dto.AuthResponse;
import com.subvault.dto.LoginRequest;
import com.subvault.dto.RegisterRequest;
import com.subvault.dto.UpdateProfileRequest;
import com.subvault.entity.User;
import com.subvault.repository.UserRepository;
import com.subvault.security.JwtUtil;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Locale;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AuthenticationManager authenticationManager;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            AuthenticationManager authenticationManager,
            org.springframework.mail.javamail.JavaMailSender mailSender) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.authenticationManager = authenticationManager;
    }

    private String normalizeEmail(String email) {
        if (!StringUtils.hasText(email)) {
            throw new IllegalArgumentException("E-posta adresi boş olamaz.");
        }

        return email.trim().toLowerCase(Locale.ROOT);
    }

    public AuthResponse register(RegisterRequest request) {
        if (request == null
                || !StringUtils.hasText(request.getName())
                || !StringUtils.hasText(request.getPassword())) {
            throw new IllegalArgumentException(
                    "Ad ve şifre alanları zorunludur.");
        }

        String email = normalizeEmail(request.getEmail());
        String name = request.getName().trim();
        String password = request.getPassword();

        if (password.length() < 8 || password.length() > 72) {
            throw new IllegalArgumentException(
                    "Şifre en az 8, en fazla 72 karakter olmalıdır.");
        }

        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException(
                    "Bu e-posta adresi zaten kullanılıyor.");
        }

        User user = User.builder()
                .name(name)
                .email(email)
                .passwordHash(passwordEncoder.encode(password))
                .build();

        userRepository.save(user);

        String token = jwtUtil.generateToken(user.getEmail());

        return AuthResponse.builder()
                .token(token)
                .email(user.getEmail())
                .name(user.getName())
                .message("Kayıt başarılı!")
                .build();
    }

    public AuthResponse login(LoginRequest request) {
        if (request == null
                || !StringUtils.hasText(request.getEmail())
                || !StringUtils.hasText(request.getPassword())) {
            throw new IllegalArgumentException(
                    "E-posta ve şifre alanları zorunludur.");
        }

        String email = normalizeEmail(request.getEmail());

        // Kimlik doğrulamasını Spring Security gerçekleştirir.
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        email,
                        request.getPassword()
                )
        );

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException(
                        "E-posta veya şifre hatalı."));

        String token = jwtUtil.generateToken(user.getEmail());

        return AuthResponse.builder()
                .token(token)
                .email(user.getEmail())
                .name(user.getName())
                .message("Giriş başarılı!")
                .build();
    }

    /**
     * Hesap bilgilerini günceller.
     * Kullanıcının kimliği doğrulanmış SecurityContext'ten alınır.
     */
    @Transactional
    public AuthResponse updateProfile(UpdateProfileRequest request) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "Geçersiz hesap güncelleme isteği.");
        }

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getPrincipal() == null
                || "anonymousUser".equals(authentication.getPrincipal())) {
            throw new IllegalStateException(
                    "Bu işlem için giriş yapmalısınız.");
        }

        String currentUserEmail = authentication.getName();

        if (!StringUtils.hasText(currentUserEmail)) {
            throw new IllegalStateException(
                    "Kullanıcı kimliği doğrulanamadı.");
        }

        User user = userRepository.findByEmail(currentUserEmail)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Kullanıcı bulunamadı."));

        // Mevcut şifre zorunludur.
        String currentPassword = request.getCurrentPassword();

        if (!StringUtils.hasText(currentPassword)) {
            throw new IllegalArgumentException(
                    "Mevcut şifrenizi girmelisiniz.");
        }

        String storedPasswordHash = user.getPasswordHash();

        if (!StringUtils.hasText(storedPasswordHash)
                || !passwordEncoder.matches(
                        currentPassword, storedPasswordHash)) {
            throw new IllegalArgumentException(
                    "Mevcut şifrenizi yanlış girdiniz.");
        }

        // İsim güncellemesi
        if (request.getName() != null) {
            if (!StringUtils.hasText(request.getName())) {
                throw new IllegalArgumentException(
                        "Ad alanı boş bırakılamaz.");
            }

            user.setName(request.getName().trim());
        }

        // E-posta güncellemesi
        if (request.getEmail() != null) {
            String newEmail = normalizeEmail(request.getEmail());

            if (!newEmail.equalsIgnoreCase(user.getEmail())
                    && userRepository.existsByEmail(newEmail)) {
                throw new IllegalArgumentException(
                        "Bu e-posta adresi başka bir hesap tarafından kullanılıyor.");
            }

            user.setEmail(newEmail);
        }

        // Yeni şifre isteğe bağlıdır.
        if (StringUtils.hasText(request.getNewPassword())) {
            String newPassword = request.getNewPassword();

            if (newPassword.length() < 8 || newPassword.length() > 72) {
                throw new IllegalArgumentException(
                        "Yeni şifre en az 8, en fazla 72 karakter olmalıdır.");
            }

            // Yeni şifre hiçbir zaman düz metin olarak kaydedilmez.
            user.setPasswordHash(passwordEncoder.encode(newPassword));
        }

        userRepository.save(user);

        // E-posta değiştiyse yeni token oluşturulur.
        String newToken = jwtUtil.generateToken(user.getEmail());

        return AuthResponse.builder()
                .token(newToken)
                .email(user.getEmail())
                .name(user.getName())
                .message("Hesap bilgileri başarıyla güncellendi.")
                .build();
    }

    /**
     * Şifre sıfırlama isteği.
     * Bu metot tek başına güvenli bir şifre sıfırlama
     * bağlantısı oluşturmaz; gerçek token akışı ayrıca kurulmalıdır.
     */
    public String forgotPassword(String email) {
        if (!StringUtils.hasText(email)) {
            throw new IllegalArgumentException(
                    "E-posta adresi zorunludur.");
        }

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);

        // E-posta kayıtlı olsun veya olmasın aynı yanıt döner.
        // Gerçek şifre sıfırlama için süreli, tek kullanımlık
        // token üretimi ve doğrulaması eklenmelidir.
        return "Eğer sistemimizde bu e-posta adresi kayıtlıysa, "
                + "şifre sıfırlama bağlantısı gönderilmiştir.";
    }
}
