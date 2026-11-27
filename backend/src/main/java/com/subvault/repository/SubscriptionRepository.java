package com.subvault.repository;

import com.subvault.entity.Subscription;
import com.subvault.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Subscription tablosu için veritabanı işlemlerini sağlar.
 */
@Repository
public interface SubscriptionRepository extends JpaRepository<Subscription, UUID> {

    /**
     * Belirli bir kullanıcının tüm aboneliklerini döner.
     */
    List<Subscription> findByUser(User user);

    /**
     * Belirli bir kullanıcının, kullanıcı ID'sine göre aboneliklerini döner.
     */
    List<Subscription> findByUserId(UUID userId);

    /**
     * Cron job için: is_trial=true olan ve trial_end_date belirli bir tarihe eşit olan abonelikleri getirir.
     * "Tam 2 gün kalmış" kontrolü için kullanılır.
     */
    List<Subscription> findByIsTrialTrueAndTrialEndDate(LocalDate trialEndDate);

    /**
     * İstatistik için: Belirli kullanıcının kategoriye göre aboneliklerini grupla.
     * Her satırda [kategori, toplam fiyat] döner.
     */
    @Query("SELECT s.category, SUM(s.price) FROM Subscription s " +
           "WHERE s.user.id = :userId AND s.isTrial = false " +
           "GROUP BY s.category")
    List<Object[]> findCategoryExpensesByUserId(@Param("userId") UUID userId);

    /**
     * İstatistik için: Kullanıcının aylık toplam harcamasını hesaplar.
     * YEARLY abonelikler 12'ye bölünerek aylık karşılığına çevrilir.
     */
    @Query("SELECT " +
           "SUM(CASE WHEN s.billingCycle = 'MONTHLY' THEN s.price " +
           "         WHEN s.billingCycle = 'YEARLY'  THEN s.price / 12 " +
           "         ELSE 0 END) " +
           "FROM Subscription s " +
           "WHERE s.user.id = :userId AND s.isTrial = false")
    java.math.BigDecimal calculateMonthlyTotalByUserId(@Param("userId") UUID userId);
}
