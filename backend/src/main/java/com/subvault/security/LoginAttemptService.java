package com.subvault.security;

import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Kullanıcı girişleri ve hassas uç noktalar için bellek-içi (in-memory)
 * Brute-Force ve Rate-Limiting koruma servisi.
 * 5 başarısız giriş denemesinden sonra ilgili hesabı/IP'yi 15 dakika kilitler.
 */
@Service
public class LoginAttemptService {

    public static final int MAX_ATTEMPTS = 5;
    public static final int LOCK_MINUTES = 15;

    private static class AttemptRecord {
        int count = 0;
        LocalDateTime lockedUntil = null;
    }

    private final Map<String, AttemptRecord> attempts = new ConcurrentHashMap<>();

    public boolean isBlocked(String key) {
        if (key == null || key.isBlank()) return false;
        AttemptRecord rec = attempts.get(normalize(key));
        if (rec == null || rec.lockedUntil == null) return false;
        if (LocalDateTime.now().isAfter(rec.lockedUntil)) {
            attempts.remove(normalize(key));
            return false;
        }
        return true;
    }

    public long getRemainingLockMinutes(String key) {
        AttemptRecord rec = attempts.get(normalize(key));
        if (rec == null || rec.lockedUntil == null) return 0;
        long mins = Duration.between(LocalDateTime.now(), rec.lockedUntil).toMinutes() + 1;
        return Math.max(1, mins);
    }

    public int recordFailure(String key) {
        if (key == null || key.isBlank()) return 0;
        String k = normalize(key);
        AttemptRecord rec = attempts.computeIfAbsent(k, unused -> new AttemptRecord());
        synchronized (rec) {
            if (rec.lockedUntil != null && LocalDateTime.now().isAfter(rec.lockedUntil)) {
                rec.count = 0;
                rec.lockedUntil = null;
            }
            rec.count++;
            if (rec.count >= MAX_ATTEMPTS) {
                rec.lockedUntil = LocalDateTime.now().plusMinutes(LOCK_MINUTES);
            }
            return rec.count;
        }
    }

    public void recordSuccess(String key) {
        if (key == null || key.isBlank()) return;
        attempts.remove(normalize(key));
    }

    private String normalize(String key) {
        return key.trim().toLowerCase();
    }
}
