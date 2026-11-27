package com.subvault.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class JwtUtilTest {

    private JwtUtil jwtUtil;

    @BeforeEach
    void setUp() {
        jwtUtil = new JwtUtil();
        ReflectionTestUtils.setField(jwtUtil, "secretKey", "test-secret-key-for-unit-tests-at-least-32-chars");
        ReflectionTestUtils.setField(jwtUtil, "jwtExpiration", 60_000L);
    }

    @Test
    void userTokenContainsEmailAndIsNotAdmin() {
        String token = jwtUtil.generateToken("a@b.com");
        assertEquals("a@b.com", jwtUtil.extractEmail(token));
        assertFalse(jwtUtil.isAdminToken(token));
    }

    @Test
    void adminTokenIsMarkedAsAdmin() {
        String token = jwtUtil.generateAdminToken("root");
        assertEquals("root", jwtUtil.extractEmail(token));
        assertTrue(jwtUtil.isAdminToken(token));
    }

    @Test
    void tamperedTokenIsRejected() {
        String token = jwtUtil.generateToken("a@b.com");
        String tampered = token.substring(0, token.length() - 2) + "xx";
        assertThrows(Exception.class, () -> jwtUtil.extractEmail(tampered));
    }

    @Test
    void tokenSignedWithOtherSecretIsRejected() {
        JwtUtil other = new JwtUtil();
        ReflectionTestUtils.setField(other, "secretKey", "another-secret-key-for-unit-tests-32-chars-long");
        ReflectionTestUtils.setField(other, "jwtExpiration", 60_000L);
        String token = other.generateToken("a@b.com");
        assertThrows(Exception.class, () -> jwtUtil.extractEmail(token));
    }
}
