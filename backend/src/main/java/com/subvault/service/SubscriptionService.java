package com.subvault.service;

import com.subvault.dto.SubscriptionRequest;
import com.subvault.dto.SubscriptionResponse;
import com.subvault.entity.Subscription;
import com.subvault.entity.User;
import com.subvault.repository.SubscriptionRepository;
import com.subvault.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Abonelik CRUD işlemleri ve hibrit çoklu para birimi istatistik hesaplama.
 * Her kullanıcı sadece kendi aboneliklerine erişebilir.
 */
@Service
public class SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;
    private final UserRepository userRepository;
    private final ExchangeRateService exchangeRateService;

    public SubscriptionService(SubscriptionRepository subscriptionRepository, UserRepository userRepository) {
        this(subscriptionRepository, userRepository, new ExchangeRateService());
    }

    @Autowired
    public SubscriptionService(SubscriptionRepository subscriptionRepository,
                               UserRepository userRepository,
                               ExchangeRateService exchangeRateService) {
        this.subscriptionRepository = subscriptionRepository;
        this.userRepository = userRepository;
        this.exchangeRateService = exchangeRateService;
    }

    // ─── CRUD İşlemleri ───────────────────────────────────────────────────────

    /**
     * Kullanıcıya ait tüm abonelikleri listeler.
     * Ödeme tarihi geçmiş olan aktif (deneme olmayan) aboneliklerin
     * nextBillingDate alanını otomatik olarak bir sonraki döneme ilerletir.
     */
    public List<SubscriptionResponse> getMySubscriptions(String email) {
        User user = getUserByEmail(email);
        List<Subscription> subs = subscriptionRepository.findByUser(user);
        java.time.LocalDate today = java.time.LocalDate.now();
        for (Subscription sub : subs) {
            if (!sub.isTrial() && sub.getNextBillingDate() != null && sub.getNextBillingDate().isBefore(today)) {
                java.time.LocalDate next = sub.getNextBillingDate();
                while (next.isBefore(today)) {
                    next = (sub.getBillingCycle() == Subscription.BillingCycle.YEARLY)
                            ? next.plusYears(1)
                            : next.plusMonths(1);
                }
                sub.setNextBillingDate(next);
                subscriptionRepository.save(sub);
            }
        }
        return subs.stream()
                .map(this::toEnrichedResponse)
                .collect(Collectors.toList());
    }

    /**
     * Yeni abonelik ekler.
     */
    public SubscriptionResponse addSubscription(String email, SubscriptionRequest request) {
        User user = getUserByEmail(email);

        Subscription subscription = Subscription.builder()
                .user(user)
                .platformName(request.getPlatformName())
                .price(request.getPrice())
                .currency(request.getCurrency())
                .billingCycle(request.getBillingCycle())
                .nextBillingDate(request.getNextBillingDate())
                .isTrial(request.isTrial())
                .trialEndDate(request.getTrialEndDate())
                .category(request.getCategory())
                .build();

        Subscription saved = subscriptionRepository.save(subscription);
        return toEnrichedResponse(saved);
    }

    /**
     * Aboneliği günceller. Sadece sahibi güncelleyebilir.
     */
    public SubscriptionResponse updateSubscription(String email, UUID subscriptionId,
                                                   SubscriptionRequest request) {
        Subscription subscription = getSubscriptionAndVerifyOwner(email, subscriptionId);

        subscription.setPlatformName(request.getPlatformName());
        subscription.setPrice(request.getPrice());
        subscription.setCurrency(request.getCurrency());
        subscription.setBillingCycle(request.getBillingCycle());
        subscription.setNextBillingDate(request.getNextBillingDate());
        subscription.setTrial(request.isTrial());
        subscription.setTrialEndDate(request.getTrialEndDate());
        subscription.setCategory(request.getCategory());

        Subscription updated = subscriptionRepository.save(subscription);
        return toEnrichedResponse(updated);
    }

    /**
     * Aboneliği siler. Sadece sahibi silebilir.
     */
    public void deleteSubscription(String email, UUID subscriptionId) {
        Subscription subscription = getSubscriptionAndVerifyOwner(email, subscriptionId);
        subscriptionRepository.delete(subscription);
    }

    // ─── İstatistik İşlemleri (Hibrit Çoklu Para Birimi) ──────────────────────

    /**
     * Kullanıcının aylık toplam harcamasını döviz kuruyla TRY'ye çevirerek hesaplar.
     * YEARLY abonelikler 12'ye bölünerek aylık karşılığına çevrilir.
     */
    public BigDecimal getMonthlyTotal(String email) {
        User user = getUserByEmail(email);
        List<Subscription> subs = subscriptionRepository.findByUser(user);
        if (subs == null || subs.isEmpty()) {
            BigDecimal dbTotal = subscriptionRepository.calculateMonthlyTotalByUserId(user.getId());
            return dbTotal != null ? dbTotal : BigDecimal.ZERO;
        }
        BigDecimal totalTry = BigDecimal.ZERO;
        for (Subscription s : subs) {
            if (!s.isTrial()) {
                totalTry = totalTry.add(exchangeRateService.getMonthlyTryAmount(s));
            }
        }
        return totalTry;
    }

    /**
     * Kategori bazlı harcama dağılımını TRY karşılığı üzerinden döner (Pasta grafiğinin doğru oranda çıkması için).
     */
    public Map<String, BigDecimal> getCategoryExpenses(String email) {
        User user = getUserByEmail(email);
        List<Subscription> subs = subscriptionRepository.findByUser(user);
        Map<String, BigDecimal> categoryMap = new LinkedHashMap<>();
        if (subs == null) return categoryMap;

        for (Subscription s : subs) {
            if (!s.isTrial()) {
                String cat = s.getCategory() != null ? s.getCategory() : "Other";
                BigDecimal tryMonthly = exchangeRateService.getMonthlyTryAmount(s);
                categoryMap.put(cat, categoryMap.getOrDefault(cat, BigDecimal.ZERO).add(tryMonthly));
            }
        }
        return categoryMap;
    }

    /**
     * Hibrit istatistik paketi:
     * - monthlyTotal: Tüm aboneliklerin yaklaşık aylık TRY toplamı (~950.00 ₺)
     * - yearlyProjection: Yıllık tahmini TRY toplamı (~11,400.00 ₺)
     * - categoryExpenses: Kategori bazlı TRY karşılığı dağılım (Pasta grafiği için)
     * - currencyBreakdown: Orijinal para birimlerine göre aylık net kırılım ({ "TRY": 200.00, "EUR": 20.00 })
     * - formattedBreakdown: "200.00 ₺ + 20.00 €"
     * - hasMultipleCurrencies: Birden fazla veya TRY dışı döviz var mı?
     * - exchangeRates: Aktif kur tablosu ({ "USD": 34.50, "EUR": 37.50, "GBP": 43.80 })
     * - rateSource: "LIVE" veya "FALLBACK"
     */
    public Map<String, Object> getFullStats(String email) {
        User user = getUserByEmail(email);
        List<Subscription> subs = subscriptionRepository.findByUser(user);
        if (subs == null) subs = List.of();

        BigDecimal monthlyTotalTry = BigDecimal.ZERO;
        Map<String, BigDecimal> categoryMap = new LinkedHashMap<>();
        for (Subscription s : subs) {
            if (!s.isTrial()) {
                BigDecimal tryMonthly = exchangeRateService.getMonthlyTryAmount(s);
                monthlyTotalTry = monthlyTotalTry.add(tryMonthly);
                String cat = s.getCategory() != null ? s.getCategory() : "Other";
                categoryMap.put(cat, categoryMap.getOrDefault(cat, BigDecimal.ZERO).add(tryMonthly));
            }
        }

        Map<String, BigDecimal> currencyBreakdown = exchangeRateService.calculateCurrencyBreakdown(subs);
        boolean hasNonTry = currencyBreakdown.keySet().stream().anyMatch(c -> !"TRY".equalsIgnoreCase(c));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("monthlyTotal", monthlyTotalTry);
        result.put("yearlyProjection", monthlyTotalTry.multiply(BigDecimal.valueOf(12)));
        result.put("baseCurrency", "TRY");
        result.put("categoryExpenses", categoryMap);
        result.put("currencyBreakdown", currencyBreakdown);
        result.put("formattedBreakdown", exchangeRateService.formatBreakdownText(currencyBreakdown));
        result.put("hasForeignCurrency", hasNonTry);
        result.put("exchangeRates", exchangeRateService.getAllRatesToTry());
        result.put("rateSource", exchangeRateService.getRateSource());
        return result;
    }

    // ─── Private Yardımcı Metodlar ────────────────────────────────────────────

    private SubscriptionResponse toEnrichedResponse(Subscription s) {
        SubscriptionResponse resp = SubscriptionResponse.fromEntity(s);
        resp.setMonthlyTryEquivalent(exchangeRateService.getMonthlyTryAmount(s));
        resp.setTryExchangeRate(exchangeRateService.getRateToTry(s.getCurrency()));
        return resp;
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Kullanıcı bulunamadı: " + email));
    }

    private Subscription getSubscriptionAndVerifyOwner(String email, UUID subscriptionId) {
        User user = getUserByEmail(email);
        Subscription subscription = subscriptionRepository.findById(subscriptionId)
                .orElseThrow(() -> new RuntimeException(
                        "Abonelik bulunamadı: " + subscriptionId));

        // Sahiplik kontrolü: Sadece kendi aboneliğine erişebilir
        if (!subscription.getUser().getId().equals(user.getId())) {
            throw new AccessDeniedException("Bu aboneliğe erişim yetkiniz yok");
        }

        return subscription;
    }
}
