package com.subvault.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.subvault.entity.Subscription;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Hibrit Döviz Kuru Servisi.
 * - Varsayılan güvenli yedek (fallback) kurlarla anında çalışır.
 * - Günde en fazla 1 kez (veya ihtiyaç halinde) açık kur API'sinden (open.er-api.com)
 *   güncel TRY kurlarını çekip hafızada önbelleğe alır.
 * - İnternet bağlantısı olmasa bile yedek kurlarla %100 kesintisiz ve hatasız çalışır.
 */
@Service
public class ExchangeRateService {

    private static final Map<String, BigDecimal> FALLBACK_RATES_TO_TRY = Map.of(
            "TRY", BigDecimal.ONE,
            "USD", new BigDecimal("34.50"),
            "EUR", new BigDecimal("37.50"),
            "GBP", new BigDecimal("43.80")
    );

    private static final Map<String, String> CURRENCY_SYMBOLS = Map.of(
            "TRY", "₺",
            "USD", "$",
            "EUR", "€",
            "GBP", "£"
    );

    private final Map<String, BigDecimal> cachedRatesToTry = new ConcurrentHashMap<>(FALLBACK_RATES_TO_TRY);
    private volatile LocalDateTime lastFetchedAt = null;
    private volatile String rateSource = "FALLBACK";
    private final ObjectMapper objectMapper = new ObjectMapper();

    public ExchangeRateService() {
        // Arka planda ilk kur güncellemesini dene (uygulama açılışını bloklamaz)
        Thread t = new Thread(this::refreshRatesIfNeeded, "exchange-rate-init");
        t.setDaemon(true);
        t.start();
    }

    /**
     * Önbellek 12 saatten eskiyse canlı kur API'sinden güncellemeye çalışır.
     * Hata olursa yedek kurlarla devam eder.
     */
    public synchronized void refreshRatesIfNeeded() {
        if (lastFetchedAt != null && lastFetchedAt.isAfter(LocalDateTime.now().minusHours(12))) {
            return;
        }
        try {
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(3))
                    .build();
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://open.er-api.com/v6/latest/TRY"))
                    .timeout(Duration.ofSeconds(3))
                    .GET()
                    .build();

            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                JsonNode ratesNode = root.get("rates");
                if (ratesNode != null) {
                    updateInverseRate("USD", ratesNode.get("USD"));
                    updateInverseRate("EUR", ratesNode.get("EUR"));
                    updateInverseRate("GBP", ratesNode.get("GBP"));
                    cachedRatesToTry.put("TRY", BigDecimal.ONE);
                    lastFetchedAt = LocalDateTime.now();
                    rateSource = "LIVE";
                }
            }
        } catch (Exception ignored) {
            // Çevrimdışı veya API erişilemez durumda: FALLBACK_RATES_TO_TRY kullanılmaya devam eder
            if (lastFetchedAt == null) {
                lastFetchedAt = LocalDateTime.now();
                rateSource = "FALLBACK";
            }
        }
    }

    private void updateInverseRate(String currency, JsonNode node) {
        if (node != null && node.isNumber() && node.doubleValue() > 0) {
            // open.er-api.com/v6/latest/TRY -> 1 TRY kaç USD/EUR/GBP döner.
            // 1 Döviz = (1 / rate) TRY olarak çeviriyoruz:
            BigDecimal rateFromTry = BigDecimal.valueOf(node.doubleValue());
            BigDecimal tryPerUnit = BigDecimal.ONE.divide(rateFromTry, 4, RoundingMode.HALF_UP)
                    .setScale(2, RoundingMode.HALF_UP);
            cachedRatesToTry.put(currency, tryPerUnit);
        }
    }

    /**
     * 1 birim dövizin TRY karşılığını döner (örn: USD -> 34.50).
     */
    public BigDecimal getRateToTry(String currency) {
        if (currency == null || currency.isBlank()) {
            return BigDecimal.ONE;
        }
        String upper = currency.trim().toUpperCase();
        return cachedRatesToTry.getOrDefault(upper, FALLBACK_RATES_TO_TRY.getOrDefault(upper, BigDecimal.ONE));
    }

    /**
     * Verilen tutarı kendi para biriminden TRY'ye çevirir.
     */
    public BigDecimal convertToTry(BigDecimal amount, String currency) {
        if (amount == null) {
            return BigDecimal.ZERO;
        }
        BigDecimal rate = getRateToTry(currency);
        return amount.multiply(rate).setScale(2, RoundingMode.HALF_UP);
    }

    /**
     * Bir aboneliğin aylık kendi para birimindeki tutarını döner (YEARLY ise / 12).
     */
    public BigDecimal getMonthlyNativeAmount(Subscription s) {
        if (s == null || s.getPrice() == null) {
            return BigDecimal.ZERO;
        }
        return s.getBillingCycle() == Subscription.BillingCycle.YEARLY
                ? s.getPrice().divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP)
                : s.getPrice().setScale(2, RoundingMode.HALF_UP);
    }

    /**
     * Bir aboneliğin aylık TRY karşılığını döner.
     */
    public BigDecimal getMonthlyTryAmount(Subscription s) {
        BigDecimal nativeMonthly = getMonthlyNativeAmount(s);
        return convertToTry(nativeMonthly, s != null ? s.getCurrency() : "TRY");
    }

    /**
     * Aktif (deneme olmayan) aboneliklerin para birimi bazında aylık orijinal toplamlarını döner.
     * Örn: { "TRY": 200.00, "EUR": 20.00 }
     */
    public Map<String, BigDecimal> calculateCurrencyBreakdown(List<Subscription> subscriptions) {
        Map<String, BigDecimal> breakdown = new LinkedHashMap<>();
        if (subscriptions == null) return breakdown;

        for (Subscription s : subscriptions) {
            if (s.isTrial()) continue;
            String cur = (s.getCurrency() != null && !s.getCurrency().isBlank())
                    ? s.getCurrency().trim().toUpperCase()
                    : "TRY";
            BigDecimal monthlyNative = getMonthlyNativeAmount(s);
            breakdown.put(cur, breakdown.getOrDefault(cur, BigDecimal.ZERO).add(monthlyNative));
        }
        return breakdown;
    }

    /**
     * Orjinal para birimi kırılımını şık bir metne dönüştürür (Örn: "200.00 ₺ + 20.00 €").
     */
    public String formatBreakdownText(Map<String, BigDecimal> breakdown) {
        if (breakdown == null || breakdown.isEmpty()) {
            return "0.00 ₺";
        }
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, BigDecimal> entry : breakdown.entrySet()) {
            if (sb.length() > 0) {
                sb.append(" + ");
            }
            String cur = entry.getKey();
            String sym = CURRENCY_SYMBOLS.getOrDefault(cur, cur);
            sb.append(entry.getValue().setScale(2, RoundingMode.HALF_UP)).append(" ").append(sym);
        }
        return sb.toString();
    }

    /**
     * Mevcut aktif kurları döner (UI'da bilgi amaçlı gösterim için).
     */
    public Map<String, BigDecimal> getAllRatesToTry() {
        Map<String, BigDecimal> map = new LinkedHashMap<>();
        map.put("TRY", BigDecimal.ONE);
        map.put("USD", getRateToTry("USD"));
        map.put("EUR", getRateToTry("EUR"));
        map.put("GBP", getRateToTry("GBP"));
        return map;
    }

    public String getRateSource() {
        return rateSource;
    }
}
