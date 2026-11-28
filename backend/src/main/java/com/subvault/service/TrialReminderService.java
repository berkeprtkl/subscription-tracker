package com.subvault.service;

import com.subvault.entity.Subscription;
import com.subvault.repository.SubscriptionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

/**
 * Deneme süresi bitiş uyarı servisi.
 *
 * Her gün gece yarısı çalışarak is_trial=true olan ve trial_end_date'i
 * tam 2 gün sonraya denk gelen abonelikleri bulur ve uyarı logu basar.
 *
 * İleride: Log satırları yerine e-posta servisi entegre edilecek.
 */
@Service
public class TrialReminderService {

    private static final Logger log = LoggerFactory.getLogger(TrialReminderService.class);

    private final SubscriptionRepository subscriptionRepository;
    private final AuditLogService auditLogService;

    public TrialReminderService(SubscriptionRepository subscriptionRepository, AuditLogService auditLogService) {
        this.subscriptionRepository = subscriptionRepository;
        this.auditLogService = auditLogService;
    }

    /**
     * Cron ifadesi: Her gün 08:00'de çalışır (sunucu saatine göre)
     * Format: saniye dakika saat gün ay haftaGünü
     *
     * Test için "0 * * * * *" kullanabilirsin (her dakika çalışır).
     */
    @Scheduled(cron = "0 0 8 * * *")
    public void checkExpiringTrials() {
        // Bugün + 2 gün = uyarı tarihi
        LocalDate warningDate = LocalDate.now().plusDays(2);

        log.info("=== [TrialReminderService] Deneme süresi kontrolü başladı. Tarih: {} ===", warningDate);

        List<Subscription> expiringTrials =
                subscriptionRepository.findByIsTrialTrueAndTrialEndDate(warningDate);

        if (expiringTrials.isEmpty()) {
            log.info("[TrialReminderService] Bitiyor deneme sürümü bulunamadı.");
            return;
        }

        for (Subscription subscription : expiringTrials) {
            // ─── Şu an: Terminal logu ──────────────────────────────────────
            log.warn("""
                    ⚠️  DENEME SÜRESİ BİTİYOR!
                       Kullanıcı  : {} ({})
                       Platform   : {}
                       Bitiş Tarihi: {}
                       → İleride buraya e-posta gönderme kodu eklenecek.
                    """,
                    subscription.getUser().getName(),
                    subscription.getUser().getEmail(),
                    subscription.getPlatformName(),
                    subscription.getTrialEndDate()
            );
            // ─── Simülasyon: AuditLog kaydı oluştur (Admin panelinde görünür) ─
            auditLogService.log(
                    "USER",
                    subscription.getUser().getEmail(),
                    subscription.getUser().getId(),
                    "TRIAL_REMINDER_SIMULATED",
                    "SUBSCRIPTION",
                    subscription.getId().toString(),
                    "Deneme süresi bitiş hatırlatması simüle edildi: " + subscription.getPlatformName()
                            + " (Bitiş: " + subscription.getTrialEndDate() + ")",
                    "127.0.0.1",
                    "SubVault-TrialReminder-CronJob",
                    true,
                    null
            );
            // ─── İleride: E-posta servisi buraya eklenecek ─────────────────
            // emailService.sendTrialExpiryWarning(subscription);
        }

        log.info("=== [TrialReminderService] Kontrol tamamlandı. {} abonelik uyarıldı. ===",
                expiringTrials.size());
    }
}
