package com.subvault.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * "subscriptions" tablosunu temsil eder.
 * Her abonelik bir kullanıcıya (User) bağlıdır.
 */
@Entity
@Table(name = "subscriptions")
public class Subscription {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    private UUID id;

    /**
     * Bu aboneliğin sahibi olan kullanıcı.
     * ManyToOne: Bir kullanıcının birden fazla aboneliği olabilir.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "platform_name", nullable = false)
    private String platformName;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    @Column(nullable = false, length = 10)
    private String currency; // TRY, USD, EUR vb.

    /**
     * Faturalama döngüsü: MONTHLY veya YEARLY
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "billing_cycle", nullable = false)
    private BillingCycle billingCycle;

    @Column(name = "next_billing_date")
    private LocalDate nextBillingDate;

    /**
     * true → Bu abonelik bir deneme (free trial) sürecidir.
     */
    @Column(name = "is_trial", nullable = false)
    private boolean isTrial;

    /**
     * Deneme süresi bitiş tarihi. Sadece isTrial=true olduğunda kullanılır.
     */
    @Column(name = "trial_end_date")
    private LocalDate trialEndDate;

    /**
     * Kategori: Streaming, Music, Productivity, Gaming, Cloud, Other vb.
     */
    @Column(nullable = false)
    private String category;

    /**
     * Faturalama döngüsü için enum tanımı.
     */
    public enum BillingCycle {
        MONTHLY, YEARLY
    }

    public Subscription() {
    }

    public Subscription(UUID id, User user, String platformName, BigDecimal price, String currency,
                        BillingCycle billingCycle, LocalDate nextBillingDate, boolean isTrial,
                        LocalDate trialEndDate, String category) {
        this.id = id;
        this.user = user;
        this.platformName = platformName;
        this.price = price;
        this.currency = currency;
        this.billingCycle = billingCycle;
        this.nextBillingDate = nextBillingDate;
        this.isTrial = isTrial;
        this.trialEndDate = trialEndDate;
        this.category = category;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getPlatformName() {
        return platformName;
    }

    public void setPlatformName(String platformName) {
        this.platformName = platformName;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public void setPrice(BigDecimal price) {
        this.price = price;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public BillingCycle getBillingCycle() {
        return billingCycle;
    }

    public void setBillingCycle(BillingCycle billingCycle) {
        this.billingCycle = billingCycle;
    }

    public LocalDate getNextBillingDate() {
        return nextBillingDate;
    }

    public void setNextBillingDate(LocalDate nextBillingDate) {
        this.nextBillingDate = nextBillingDate;
    }

    public boolean isTrial() {
        return isTrial;
    }

    public void setTrial(boolean trial) {
        isTrial = trial;
    }

    public LocalDate getTrialEndDate() {
        return trialEndDate;
    }

    public void setTrialEndDate(LocalDate trialEndDate) {
        this.trialEndDate = trialEndDate;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private UUID id;
        private User user;
        private String platformName;
        private BigDecimal price;
        private String currency;
        private BillingCycle billingCycle;
        private LocalDate nextBillingDate;
        private boolean isTrial;
        private LocalDate trialEndDate;
        private String category;

        public Builder id(UUID id) {
            this.id = id;
            return this;
        }

        public Builder user(User user) {
            this.user = user;
            return this;
        }

        public Builder platformName(String platformName) {
            this.platformName = platformName;
            return this;
        }

        public Builder price(BigDecimal price) {
            this.price = price;
            return this;
        }

        public Builder currency(String currency) {
            this.currency = currency;
            return this;
        }

        public Builder billingCycle(BillingCycle billingCycle) {
            this.billingCycle = billingCycle;
            return this;
        }

        public Builder nextBillingDate(LocalDate nextBillingDate) {
            this.nextBillingDate = nextBillingDate;
            return this;
        }

        public Builder isTrial(boolean isTrial) {
            this.isTrial = isTrial;
            return this;
        }

        public Builder trialEndDate(LocalDate trialEndDate) {
            this.trialEndDate = trialEndDate;
            return this;
        }

        public Builder category(String category) {
            this.category = category;
            return this;
        }

        public Subscription build() {
            return new Subscription(id, user, platformName, price, currency, billingCycle, nextBillingDate, isTrial, trialEndDate, category);
        }
    }
}
