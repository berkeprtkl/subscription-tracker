package com.subvault.controller;

import com.subvault.dto.SubscriptionRequest;
import com.subvault.dto.SubscriptionResponse;
import com.subvault.service.SubscriptionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Abonelik CRUD ve istatistik endpoint'leri.
 *
 * Tüm endpoint'ler JWT token gerektirir.
 * Kimliği doğrulanmış kullanıcı @AuthenticationPrincipal ile alınır.
 *
 * GET    /api/subscriptions          → Kendi aboneliklerimi listele
 * POST   /api/subscriptions          → Yeni abonelik ekle
 * PUT    /api/subscriptions/{id}     → Abonelik güncelle
 * DELETE /api/subscriptions/{id}     → Abonelik sil
 * GET    /api/subscriptions/stats    → Aylık toplam + kategori dağılımı
 */
@RestController
@RequestMapping("/api/subscriptions")
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    public SubscriptionController(SubscriptionService subscriptionService) {
        this.subscriptionService = subscriptionService;
    }

    // ─── CRUD Endpoint'leri ───────────────────────────────────────────────────

    /**
     * GET /api/subscriptions
     * Giriş yapmış kullanıcının tüm aboneliklerini döner.
     */
    @GetMapping
    public ResponseEntity<List<SubscriptionResponse>> getMySubscriptions(
            @AuthenticationPrincipal UserDetails userDetails) {
        List<SubscriptionResponse> subscriptions =
                subscriptionService.getMySubscriptions(userDetails.getUsername());
        return ResponseEntity.ok(subscriptions);
    }

    /**
     * POST /api/subscriptions
     * Yeni abonelik ekler.
     */
    @PostMapping
    public ResponseEntity<SubscriptionResponse> addSubscription(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody SubscriptionRequest request) {
        SubscriptionResponse response =
                subscriptionService.addSubscription(userDetails.getUsername(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /**
     * PUT /api/subscriptions/{id}
     * Var olan aboneliği günceller. Sadece sahibi güncelleyebilir.
     */
    @PutMapping("/{id}")
    public ResponseEntity<SubscriptionResponse> updateSubscription(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable UUID id,
            @Valid @RequestBody SubscriptionRequest request) {
        SubscriptionResponse response =
                subscriptionService.updateSubscription(userDetails.getUsername(), id, request);
        return ResponseEntity.ok(response);
    }

    /**
     * DELETE /api/subscriptions/{id}
     * Aboneliği siler. Sadece sahibi silebilir.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSubscription(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable UUID id) {
        subscriptionService.deleteSubscription(userDetails.getUsername(), id);
        return ResponseEntity.noContent().build();
    }

    // ─── İstatistik Endpoint'i ────────────────────────────────────────────────

    /**
     * GET /api/subscriptions/stats
     * Kullanıcının aylık toplam harcamasını ve kategori dağılımını döner.
     */
    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getStats(
            @AuthenticationPrincipal UserDetails userDetails) {

        String email = userDetails.getUsername();

        BigDecimal monthlyTotal = subscriptionService.getMonthlyTotal(email);
        Map<String, BigDecimal> categoryExpenses = subscriptionService.getCategoryExpenses(email);

        Map<String, Object> stats = Map.of(
                "monthlyTotal", monthlyTotal,
                "categoryExpenses", categoryExpenses
        );

        return ResponseEntity.ok(stats);
    }
}
