package com.subvault.security;

import com.subvault.dto.AdminLoginRequest;
import com.subvault.dto.RegisterRequest;
import com.subvault.entity.Admin;
import com.subvault.repository.*;
import com.subvault.service.AdminService;
import com.subvault.service.AuditLogService;
import com.subvault.service.AuthService;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SecurityHardeningTest {

    @Mock private AdminRepository adminRepository;
    @Mock private UserRepository userRepository;
    @Mock private SubscriptionRepository subscriptionRepository;
    @Mock private AuditLogRepository auditLogRepository;
    @Mock private AuthenticationManager authenticationManager;
    @Mock private FilterChain filterChain;

    private AuditLogService auditLogService;
    private JwtUtil jwtUtil;
    private PasswordEncoder passwordEncoder;
    private AdminService adminService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        auditLogService = new AuditLogService(auditLogRepository);
        jwtUtil = new JwtUtil();
        ReflectionTestUtils.setField(jwtUtil, "secretKey", "test-secret-key-for-security-tests-at-least-32-chars");
        ReflectionTestUtils.setField(jwtUtil, "jwtExpiration", 60_000L);
        passwordEncoder = new BCryptPasswordEncoder();
        adminService = new AdminService(
                adminRepository, userRepository, subscriptionRepository,
                auditLogRepository, passwordEncoder, jwtUtil, auditLogService
        );
        authService = new AuthService(
                userRepository, passwordEncoder, jwtUtil, authenticationManager, null
        );
    }

    @Test
    void loginAttemptServiceLocksAfterFiveFailures() {
        LoginAttemptService attemptService = new LoginAttemptService();
        String email = "victim@subvault.com";

        for (int i = 1; i <= 4; i++) {
            assertEquals(i, attemptService.recordFailure(email));
            assertFalse(attemptService.isBlocked(email));
        }

        assertEquals(5, attemptService.recordFailure(email));
        assertTrue(attemptService.isBlocked(email));
        assertTrue(attemptService.getRemainingLockMinutes(email) >= 1);

        attemptService.recordSuccess(email);
        assertFalse(attemptService.isBlocked(email));
    }

    @Test
    void adminAccountLocksAfterFiveFailedPasswordAttempts() {
        Admin admin = new Admin();
        admin.setUsername("subvault_admin");
        admin.setPasswordHash(passwordEncoder.encode("CorrectPass123!"));
        admin.setActive(true);

        when(adminRepository.findByUsername("subvault_admin")).thenReturn(Optional.of(admin));

        AdminLoginRequest wrongReq = new AdminLoginRequest();
        wrongReq.setUsername("subvault_admin");
        wrongReq.setPassword("WrongPass");

        for (int i = 0; i < 5; i++) {
            assertThrows(IllegalArgumentException.class,
                    () -> adminService.login(wrongReq, "127.0.0.1", "JUnit"));
        }

        assertTrue(admin.isLocked());

        // Kilitliyken doğru şifre girilse bile reddedilmeli (429 Too Many Requests / IllegalStateException)
        AdminLoginRequest rightReq = new AdminLoginRequest();
        rightReq.setUsername("subvault_admin");
        rightReq.setPassword("CorrectPass123!");
        assertThrows(IllegalStateException.class,
                () -> adminService.login(rightReq, "127.0.0.1", "JUnit"));
    }

    @Test
    void adminJwtFilterBlocksDeactivatedOrLockedAdminEvenWithValidToken() throws Exception {
        AdminJwtAuthFilter filter = new AdminJwtAuthFilter(jwtUtil, adminRepository);
        String validAdminToken = jwtUtil.generateAdminToken("subvault_admin");

        Admin lockedAdmin = new Admin();
        lockedAdmin.setUsername("subvault_admin");
        lockedAdmin.setActive(true);
        lockedAdmin.setLockedUntil(LocalDateTime.now().plusMinutes(10));
        when(adminRepository.findByUsername("subvault_admin")).thenReturn(Optional.of(lockedAdmin));

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/admin/dashboard");
        req.setServletPath("/api/admin/dashboard");
        req.addHeader("Authorization", "Bearer " + validAdminToken);
        MockHttpServletResponse res = new MockHttpServletResponse();

        filter.doFilter(req, res, filterChain);

        assertEquals(401, res.getStatus());
        verify(filterChain, never()).doFilter(any(), any());
    }

    @Test
    void adminJwtFilterRejectsNormalUserToken() throws Exception {
        AdminJwtAuthFilter filter = new AdminJwtAuthFilter(jwtUtil, adminRepository);
        String userToken = jwtUtil.generateToken("user@subvault.com");

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/admin/users");
        req.setServletPath("/api/admin/users");
        req.addHeader("Authorization", "Bearer " + userToken);
        MockHttpServletResponse res = new MockHttpServletResponse();

        filter.doFilter(req, res, filterChain);

        assertEquals(401, res.getStatus());
        verify(filterChain, never()).doFilter(any(), any());
    }

    @Test
    void extractIpSanitizesMaliciousHeaderInjection() {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("X-Forwarded-For", "192.168.1.10<script>alert(1)</script>\nFakeLog");

        String ip = AuditLogService.extractIp(req);
        assertEquals("192.168.1.10", ip);
        assertFalse(ip.contains("<"));
        assertFalse(ip.contains("\n"));
    }

    @Test
    void registerEnforcesPasswordLengthBoundsAgainstBcryptDoS() {
        RegisterRequest tooShort = new RegisterRequest("Test", "t@test.com", "1234567");
        assertThrows(IllegalArgumentException.class, () -> authService.register(tooShort));

        String longPass = "a".repeat(80);
        RegisterRequest tooLong = new RegisterRequest("Test", "t@test.com", longPass);
        assertThrows(IllegalArgumentException.class, () -> authService.register(tooLong));
    }
}
