package com.subvault.controller;

import com.subvault.dto.SubscriptionRequest;
import com.subvault.dto.SubscriptionResponse;
import com.subvault.entity.Subscription;
import com.subvault.entity.User;
import com.subvault.repository.SubscriptionRepository;
import com.subvault.repository.UserRepository;
import com.subvault.service.AuditLogService;
import com.subvault.service.SubscriptionService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.*;

/**
 * Abonelik CRUD ve istatistik endpoint'leri.
 */
@RestController
@RequestMapping("/api/subscriptions")
public class SubscriptionController {

    private final SubscriptionService subscriptionService;
    private final AuditLogService auditLogService;
    private final SubscriptionRepository subscriptionRepository;
    private final UserRepository userRepository;

    public SubscriptionController(
            SubscriptionService subscriptionService,
            AuditLogService auditLogService,
            SubscriptionRepository subscriptionRepository,
            UserRepository userRepository) {
        this.subscriptionService = subscriptionService;
        this.auditLogService = auditLogService;
        this.subscriptionRepository = subscriptionRepository;
        this.userRepository = userRepository;
    }

    // ─── CRUD Endpoint'leri ───────────────────────────────────────────────────

    @GetMapping
    public ResponseEntity<List<SubscriptionResponse>> getMySubscriptions(
            @AuthenticationPrincipal UserDetails userDetails) {
        List<SubscriptionResponse> subscriptions =
                subscriptionService.getMySubscriptions(userDetails.getUsername());
        return ResponseEntity.ok(subscriptions);
    }

    @PostMapping
    public ResponseEntity<SubscriptionResponse> addSubscription(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody SubscriptionRequest request,
            HttpServletRequest httpRequest) {
        String email = userDetails.getUsername();
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        User user = userRepository.findByEmail(email).orElse(null);
        UUID uid = user != null ? user.getId() : null;

        try {
            SubscriptionResponse response = subscriptionService.addSubscription(email, request);
            Map<String, Object> snapshot = new LinkedHashMap<>();
            snapshot.put("Platform", response.getPlatformName());
            snapshot.put("Fiyat", response.getPrice() + " " + response.getCurrency());
            snapshot.put("Faturalama Döngüsü", response.getBillingCycle());
            snapshot.put("Kategori", response.getCategory());
            snapshot.put("Sonraki Ödeme Tarihi", String.valueOf(response.getNextBillingDate()));
            snapshot.put("Deneme Sürümü mü?", response.isTrial() ? "Evet" : "Hayır");
            if (response.isTrial() && response.getTrialEndDate() != null) {
                snapshot.put("Deneme Bitiş Tarihi", String.valueOf(response.getTrialEndDate()));
            }

            List<Map<String, Object>> changes = new ArrayList<>();
            changes.add(AuditLogService.changeEntry("platformName", "Platform", "—", response.getPlatformName()));
            changes.add(AuditLogService.changeEntry("price", "Fiyat", "—", response.getPrice() + " " + response.getCurrency()));
            changes.add(AuditLogService.changeEntry("billingCycle", "Döngü", "—", response.getBillingCycle()));
            changes.add(AuditLogService.changeEntry("category", "Kategori", "—", response.getCategory()));

            String richDetails = auditLogService.buildRichDetails(
                    "Yeni abonelik eklendi: " + response.getPlatformName() + " (" + response.getPrice() + " " + response.getCurrency() + ")",
                    changes, null, snapshot
            );
            auditLogService.log("USER", email, uid,
                    "SUBSCRIPTION_ADDED", "SUBSCRIPTION", response.getId() != null ? response.getId().toString() : null,
                    richDetails, ip, ua, true, null);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (RuntimeException e) {
            Map<String, Object> attempted = new LinkedHashMap<>();
            attempted.put("Denenen Platform", request.getPlatformName());
            attempted.put("Denenen Fiyat", request.getPrice() + " " + request.getCurrency());
            attempted.put("Kategori", request.getCategory());
            attempted.put("Hata", e.getMessage());

            String richDetails = auditLogService.buildRichDetails(
                    "Abonelik ekleme başarısız (" + request.getPlatformName() + "): " + e.getMessage(),
                    null, attempted, null
            );
            auditLogService.log("USER", email, uid,
                    "SUBSCRIPTION_ADD_FAILED", "SUBSCRIPTION", null,
                    richDetails, ip, ua, false, e.getMessage());
            throw e;
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<SubscriptionResponse> updateSubscription(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable UUID id,
            @Valid @RequestBody SubscriptionRequest request,
            HttpServletRequest httpRequest) {
        String email = userDetails.getUsername();
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        User user = userRepository.findByEmail(email).orElse(null);
        UUID uid = user != null ? user.getId() : null;

        Subscription existing = subscriptionRepository.findById(id).orElse(null);
        String oldPlatform = existing != null ? existing.getPlatformName() : null;
        BigDecimal oldPrice = existing != null ? existing.getPrice() : null;
        String oldCurrency = existing != null ? existing.getCurrency() : null;
        Subscription.BillingCycle oldCycle = existing != null ? existing.getBillingCycle() : null;
        String oldCategory = existing != null ? existing.getCategory() : null;
        java.time.LocalDate oldNextDate = existing != null ? existing.getNextBillingDate() : null;
        Boolean oldTrial = existing != null ? existing.isTrial() : null;
        java.time.LocalDate oldTrialEnd = existing != null ? existing.getTrialEndDate() : null;

        try {
            SubscriptionResponse response = subscriptionService.updateSubscription(email, id, request);
            List<Map<String, Object>> changes = new ArrayList<>();
            if (oldPlatform != null && !Objects.equals(oldPlatform, response.getPlatformName())) {
                changes.add(AuditLogService.changeEntry("platformName", "Platform Adı", oldPlatform, response.getPlatformName()));
            }
            if (oldPrice != null && (oldPrice.compareTo(response.getPrice()) != 0 || !Objects.equals(oldCurrency, response.getCurrency()))) {
                changes.add(AuditLogService.changeEntry("price", "Fiyat", oldPrice + " " + oldCurrency, response.getPrice() + " " + response.getCurrency()));
            }
            if (oldCycle != null && oldCycle != response.getBillingCycle()) {
                changes.add(AuditLogService.changeEntry("billingCycle", "Faturalama Döngüsü", oldCycle, response.getBillingCycle()));
            }
            if (oldCategory != null && !Objects.equals(oldCategory, response.getCategory())) {
                changes.add(AuditLogService.changeEntry("category", "Kategori", oldCategory, response.getCategory()));
            }
            if (!Objects.equals(oldNextDate, response.getNextBillingDate())) {
                changes.add(AuditLogService.changeEntry("nextBillingDate", "Sonraki Ödeme Tarihi", oldNextDate, response.getNextBillingDate()));
            }
            if (oldTrial != null && oldTrial != response.isTrial()) {
                changes.add(AuditLogService.changeEntry("isTrial", "Deneme Sürümü", oldTrial ? "Evet" : "Hayır", response.isTrial() ? "Evet" : "Hayır"));
            }
            if (!Objects.equals(oldTrialEnd, response.getTrialEndDate())) {
                changes.add(AuditLogService.changeEntry("trialEndDate", "Deneme Bitiş Tarihi", oldTrialEnd, response.getTrialEndDate()));
            }

            Map<String, Object> snapshot = new LinkedHashMap<>();
            snapshot.put("Platform", response.getPlatformName());
            snapshot.put("Güncel Fiyat", response.getPrice() + " " + response.getCurrency());
            snapshot.put("Döngü", response.getBillingCycle());
            snapshot.put("Kategori", response.getCategory());
            snapshot.put("Sonraki Ödeme", String.valueOf(response.getNextBillingDate()));

            String summary = changes.isEmpty()
                    ? "Abonelik güncellendi: " + response.getPlatformName() + " (değişiklik yok)"
                    : "Abonelik güncellendi: " + response.getPlatformName() + " (" + changes.size() + " alan değiştirildi)";

            String richDetails = auditLogService.buildRichDetails(summary, changes, null, snapshot);
            auditLogService.log("USER", email, uid,
                    "SUBSCRIPTION_UPDATED", "SUBSCRIPTION", id.toString(),
                    richDetails, ip, ua, true, null);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            Map<String, Object> attempted = new LinkedHashMap<>();
            attempted.put("Hedef Abonelik ID", id.toString());
            if (oldPlatform != null) attempted.put("Mevcut Platform", oldPlatform);
            attempted.put("Denenen Platform", request.getPlatformName());
            attempted.put("Denenen Fiyat", request.getPrice() + " " + request.getCurrency());
            attempted.put("Hata Sebebi", e.getMessage());

            String richDetails = auditLogService.buildRichDetails(
                    "Abonelik güncelleme başarısız: " + e.getMessage(),
                    null, attempted, null
            );
            auditLogService.log("USER", email, uid,
                    "SUBSCRIPTION_UPDATE_FAILED", "SUBSCRIPTION", id.toString(),
                    richDetails, ip, ua, false, e.getMessage());
            throw e;
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSubscription(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable UUID id,
            HttpServletRequest httpRequest) {
        String email = userDetails.getUsername();
        String ip = AuditLogService.extractIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        User user = userRepository.findByEmail(email).orElse(null);
        UUID uid = user != null ? user.getId() : null;

        Subscription existing = subscriptionRepository.findById(id).orElse(null);
        Map<String, Object> snapshot = new LinkedHashMap<>();
        List<Map<String, Object>> changes = new ArrayList<>();
        String platform = existing != null ? existing.getPlatformName() : id.toString();
        if (existing != null) {
            snapshot.put("Silinen Platform", existing.getPlatformName());
            snapshot.put("Fiyat", existing.getPrice() + " " + existing.getCurrency());
            snapshot.put("Döngü", existing.getBillingCycle());
            snapshot.put("Kategori", existing.getCategory());
            snapshot.put("Sonraki Ödeme Tarihi", String.valueOf(existing.getNextBillingDate()));
            changes.add(AuditLogService.changeEntry("status", "Abonelik Durumu",
                    "Aktif (" + existing.getPlatformName() + " - " + existing.getPrice() + " " + existing.getCurrency() + ")",
                    "Silindi"));
        }

        try {
            subscriptionService.deleteSubscription(email, id);
            String richDetails = auditLogService.buildRichDetails(
                    "Abonelik silindi: " + platform,
                    changes, null, snapshot
            );
            auditLogService.log("USER", email, uid,
                    "SUBSCRIPTION_DELETED", "SUBSCRIPTION", id.toString(),
                    richDetails, ip, ua, true, null);
            return ResponseEntity.noContent().build();
        } catch (RuntimeException e) {
            Map<String, Object> attempted = new LinkedHashMap<>();
            attempted.put("Silinmek İstenen Abonelik ID", id.toString());
            if (existing != null) attempted.put("Platform", existing.getPlatformName());
            attempted.put("Hata Sebebi", e.getMessage());

            String richDetails = auditLogService.buildRichDetails(
                    "Abonelik silme başarısız: " + e.getMessage(),
                    null, attempted, null
            );
            auditLogService.log("USER", email, uid,
                    "SUBSCRIPTION_DELETE_FAILED", "SUBSCRIPTION", id.toString(),
                    richDetails, ip, ua, false, e.getMessage());
            throw e;
        }
    }

    // ─── İstatistik Endpoint'i ────────────────────────────────────────────────

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getStats(
            @AuthenticationPrincipal UserDetails userDetails) {

        String email = userDetails.getUsername();
        return ResponseEntity.ok(subscriptionService.getFullStats(email));
    }
}
