package com.subvault.dto;

import com.subvault.entity.Subscription;
import com.subvault.entity.Subscription.BillingCycle;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Abonelik yanıtı için DTO.
 * Entity'den frontend'e güvenli veri taşır.
 */
public class SubscriptionResponse {

    private UUID id;
    private String platformName;
    private BigDecimal price;
    private String currency;
    private BillingCycle billingCycle;
    private LocalDate nextBillingDate;
    private boolean isTrial;
    private LocalDate trialEndDate;
    private String category;
    private BigDecimal monthlyTryEquivalent;
    private BigDecimal tryExchangeRate;

    public SubscriptionResponse() {
    }

    public SubscriptionResponse(UUID id, String platformName, BigDecimal price, String currency,
                                BillingCycle billingCycle, LocalDate nextBillingDate, boolean isTrial,
                                LocalDate trialEndDate, String category) {
        this.id = id;
        this.platformName = platformName;
        this.price = price;
        this.currency = currency;
        this.billingCycle = billingCycle;
        this.nextBillingDate = nextBillingDate;
        this.isTrial = isTrial;
        this.trialEndDate = trialEndDate;
        this.category = category;
    }

    public BigDecimal getMonthlyTryEquivalent() {
        return monthlyTryEquivalent;
    }

    public void setMonthlyTryEquivalent(BigDecimal monthlyTryEquivalent) {
        this.monthlyTryEquivalent = monthlyTryEquivalent;
    }

    public BigDecimal getTryExchangeRate() {
        return tryExchangeRate;
    }

    public void setTryExchangeRate(BigDecimal tryExchangeRate) {
        this.tryExchangeRate = tryExchangeRate;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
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

    /**
     * Subscription entity'sinden SubscriptionResponse oluşturur.
     */
    public static SubscriptionResponse fromEntity(Subscription subscription) {
        return SubscriptionResponse.builder()
                .id(subscription.getId())
                .platformName(subscription.getPlatformName())
                .price(subscription.getPrice())
                .currency(subscription.getCurrency())
                .billingCycle(subscription.getBillingCycle())
                .nextBillingDate(subscription.getNextBillingDate())
                .isTrial(subscription.isTrial())
                .trialEndDate(subscription.getTrialEndDate())
                .category(subscription.getCategory())
                .build();
    }

    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private UUID id;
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

        public SubscriptionResponse build() {
            return new SubscriptionResponse(id, platformName, price, currency, billingCycle, nextBillingDate, isTrial, trialEndDate, category);
        }
    }
}
