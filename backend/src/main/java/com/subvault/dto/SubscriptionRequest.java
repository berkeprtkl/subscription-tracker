package com.subvault.dto;

import com.subvault.entity.Subscription.BillingCycle;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Abonelik ekleme ve güncelleme istekleri için DTO.
 */
public class SubscriptionRequest {

    @NotBlank(message = "Platform adı zorunludur")
    private String platformName;

    @NotNull(message = "Fiyat zorunludur")
    @DecimalMin(value = "0.0", message = "Fiyat 0'dan küçük olamaz")
    private BigDecimal price;

    @NotBlank(message = "Para birimi zorunludur")
    private String currency; // TRY, USD, EUR

    @NotNull(message = "Faturalama döngüsü zorunludur")
    private BillingCycle billingCycle; // MONTHLY veya YEARLY

    private LocalDate nextBillingDate;

    private boolean isTrial;

    private LocalDate trialEndDate;

    @NotBlank(message = "Kategori zorunludur")
    private String category; // Streaming, Music, Productivity, Gaming, Cloud, Other

    public SubscriptionRequest() {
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
}
