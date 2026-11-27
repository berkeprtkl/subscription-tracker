package com.subvault.service;

import com.subvault.dto.SubscriptionRequest;
import com.subvault.dto.SubscriptionResponse;
import com.subvault.entity.Subscription;
import com.subvault.entity.User;
import com.subvault.repository.SubscriptionRepository;
import com.subvault.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Abonelik CRUD işlemleri ve istatistik hesaplama.
 * Her kullanıcı sadece kendi aboneliklerine erişebilir.
 */
@Service
public class SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;
    private final UserRepository userRepository;

    public SubscriptionService(SubscriptionRepository subscriptionRepository, UserRepository userRepository) {
        this.subscriptionRepository = subscriptionRepository;
        this.userRepository = userRepository;
    }

    // ─── CRUD İşlemleri ───────────────────────────────────────────────────────

    /**
     * Kullanıcıya ait tüm abonelikleri listeler.
     */
    public List<SubscriptionResponse> getMySubscriptions(String email) {
        User user = getUserByEmail(email);
        return subscriptionRepository.findByUser(user)
                .stream()
                .map(SubscriptionResponse::fromEntity)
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
        return SubscriptionResponse.fromEntity(saved);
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
        return SubscriptionResponse.fromEntity(updated);
    }

    /**
     * Aboneliği siler. Sadece sahibi silebilir.
     */
    public void deleteSubscription(String email, UUID subscriptionId) {
        Subscription subscription = getSubscriptionAndVerifyOwner(email, subscriptionId);
        subscriptionRepository.delete(subscription);
    }

    // ─── İstatistik İşlemleri ─────────────────────────────────────────────────

    /**
     * Kullanıcının aylık toplam harcamasını hesaplar.
     * YEARLY abonelikler 12'ye bölünerek aylık karşılığına çevrilir.
     */
    public BigDecimal getMonthlyTotal(String email) {
        User user = getUserByEmail(email);
        BigDecimal total = subscriptionRepository.calculateMonthlyTotalByUserId(user.getId());
        return total != null ? total : BigDecimal.ZERO;
    }

    /**
     * Kategori bazlı harcama dağılımını döner.
     * Örnek: { "Streaming": 149.90, "Music": 49.99, "Productivity": 99.00 }
     */
    public Map<String, BigDecimal> getCategoryExpenses(String email) {
        User user = getUserByEmail(email);
        List<Object[]> results = subscriptionRepository.findCategoryExpensesByUserId(user.getId());

        Map<String, BigDecimal> categoryMap = new HashMap<>();
        for (Object[] row : results) {
            String category = (String) row[0];
            BigDecimal amount = (BigDecimal) row[1];
            categoryMap.put(category, amount);
        }
        return categoryMap;
    }

    // ─── Private Yardımcı Metodlar ────────────────────────────────────────────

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
