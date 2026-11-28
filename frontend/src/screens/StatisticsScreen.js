import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator,
  ScrollView, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { PieChart } from 'react-native-chart-kit';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';
import { subscriptionService } from '../services/api';

const COLORS = {
  background: '#0F0F1A',
  card: '#1A1A2E',
  primary: '#7C3AED',
  accent: '#06D6A0',
  warning: '#F59E0B',
  text: '#FFFFFF',
  textSecondary: '#8892A4',
  border: '#2A2A3E',
};

// Pasta grafik renk paleti
const PIE_COLORS = [
  '#7C3AED', '#06D6A0', '#F59E0B', '#EF4444',
  '#3B82F6', '#8B5CF6', '#10B981', '#EC4899',
];

const CURRENCY_META = {
  TRY: { symbol: '₺', flag: '🇹🇷', color: '#06D6A0' },
  USD: { symbol: '$', flag: '🇺🇸', color: '#3B82F6' },
  EUR: { symbol: '€', flag: '🇪🇺', color: '#8B5CF6' },
  GBP: { symbol: '£', flag: '🇬🇧', color: '#F59E0B' },
};

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function StatisticsScreen() {
  const { t } = useLanguage();

  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        setIsLoading(true);
        try {
          const data = await subscriptionService.getStats();
          setStats(data);
        } catch (error) {
          console.error('İstatistik yükleme hatası:', error);
        } finally {
          setIsLoading(false);
        }
      };
      load();
    }, [])
  );

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const categoryEntries = stats?.categoryExpenses
    ? Object.entries(stats.categoryExpenses)
    : [];

  const currencyEntries = stats?.currencyBreakdown
    ? Object.entries(stats.currencyBreakdown)
    : [];

  const hasForeign = Boolean(stats?.hasForeignCurrency);
  const exchangeRates = stats?.exchangeRates || {};

  // react-native-chart-kit için veri formatı (Tamamı TRY karşılığına normalize edilmiş)
  const pieData = categoryEntries.map(([name, amount], index) => ({
    name: t.categories[name] || name,
    amount: Number(amount),
    color: PIE_COLORS[index % PIE_COLORS.length],
    legendFontColor: COLORS.textSecondary,
    legendFontSize: 13,
  }));

  const total = categoryEntries.reduce((sum, [, amount]) => sum + Number(amount), 0);

  return (
    <View style={styles.container}>
      {/* ─── Header ─── */}
      <LinearGradient
        colors={['#1A1A2E', '#0F0F1A']}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>{t.statistics}</Text>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── Aylık & Yıllık Hibrit Toplam Kartı ─── */}
        <LinearGradient
          colors={['#7C3AED28', '#4F46E51A']}
          style={styles.totalCard}
        >
          <View style={styles.totalTopRow}>
            <View style={styles.totalIconBox}>
              <Ionicons name="trending-up" size={26} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={styles.totalLabel}>{t.monthlyTotal}</Text>
              <Text style={styles.totalAmount}>
                {hasForeign ? '≈ ' : ''}{Number(stats?.monthlyTotal || 0).toFixed(2)} ₺
              </Text>
              {stats?.formattedBreakdown ? (
                <View style={styles.breakdownBadge}>
                  <Ionicons name="swap-horizontal" size={13} color="#A78BFA" />
                  <Text style={styles.breakdownText}>{stats.formattedBreakdown}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.projectionRow}>
            <View style={styles.projectionItem}>
              <Text style={styles.projectionLabel}>{t.yearlyProjectionLabel}</Text>
              <Text style={styles.projectionVal}>
                {hasForeign ? '≈ ' : ''}{Number(stats?.yearlyProjection || (Number(stats?.monthlyTotal || 0) * 12)).toFixed(2)} ₺
              </Text>
            </View>
            {hasForeign && (
              <View style={styles.rateSummaryBox}>
                <Text style={styles.projectionLabel}>{t.activeExchangeRatesLabel}</Text>
                <Text style={styles.rateMiniText}>
                  1$ = {Number(exchangeRates.USD || 34.5).toFixed(2)}₺ • 1€ = {Number(exchangeRates.EUR || 37.5).toFixed(2)}₺
                </Text>
              </View>
            )}
          </View>
        </LinearGradient>

        {/* ─── Döviz Kırılımı Kartları (Hibrit Görünüm) ─── */}
        {currencyEntries.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{t.currencyBreakdownLabel}</Text>
            <View style={styles.currencyGrid}>
              {currencyEntries.map(([cur, nativeAmt]) => {
                const meta = CURRENCY_META[cur] || { symbol: cur, flag: '💱', color: COLORS.primary };
                const rate = Number(exchangeRates[cur] || 1);
                const tryEq = Number(nativeAmt) * rate;
                return (
                  <View key={cur} style={[styles.currencyCard, { borderColor: meta.color + '44' }]}>
                    <View style={styles.currencyCardTop}>
                      <Text style={styles.currencyFlag}>{meta.flag}</Text>
                      <View style={[styles.currencyCodeBadge, { backgroundColor: meta.color + '22' }]}>
                        <Text style={[styles.currencyCodeText, { color: meta.color }]}>{cur}</Text>
                      </View>
                    </View>
                    <Text style={styles.currencyNativeAmt}>
                      {Number(nativeAmt).toFixed(2)} {meta.symbol}
                    </Text>
                    {cur !== 'TRY' ? (
                      <Text style={styles.currencyTrySub}>
                        ≈ {tryEq.toFixed(2)} ₺ (1 {meta.symbol} = {rate.toFixed(2)} ₺)
                      </Text>
                    ) : (
                      <Text style={styles.currencyTrySub}>{t.approxTryEquivalent}</Text>
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* ─── Pasta Grafik ─── */}
        {pieData.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="pie-chart-outline" size={60} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>{t.noData}</Text>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>{t.categoryBreakdown}</Text>

            <View style={styles.chartCard}>
              <PieChart
                data={pieData}
                width={SCREEN_WIDTH - 40}
                height={220}
                chartConfig={{
                  color: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                  backgroundColor: COLORS.card,
                  backgroundGradientFrom: COLORS.card,
                  backgroundGradientTo: COLORS.card,
                }}
                accessor="amount"
                backgroundColor="transparent"
                paddingLeft="15"
                hasLegend={true}
                center={[10, 0]}
              />
            </View>

            {/* ─── Detay Listesi ─── */}
            <Text style={styles.sectionTitle}>{t.detailsHeader}</Text>
            {categoryEntries.map(([name, amount], index) => {
              const percent = total > 0 ? ((Number(amount) / total) * 100).toFixed(1) : 0;
              return (
                <View key={name} style={styles.detailRow}>
                  <View style={styles.detailLeft}>
                    <View style={[styles.colorDot, { backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }]} />
                    <Text style={styles.detailName}>{t.categories[name] || name}</Text>
                  </View>
                  <View style={styles.detailRight}>
                    <Text style={styles.detailAmount}>
                      {hasForeign ? '≈ ' : ''}{Number(amount).toFixed(2)} ₺
                    </Text>
                    <View style={[styles.percentBadge, { backgroundColor: PIE_COLORS[index % PIE_COLORS.length] + '22' }]}>
                      <Text style={[styles.percentText, { color: PIE_COLORS[index % PIE_COLORS.length] }]}>
                        %{percent}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  header: { paddingTop: 60, paddingBottom: 20, paddingHorizontal: 20 },
  headerTitle: { color: COLORS.text, fontSize: 24, fontWeight: '800' },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40, paddingTop: 8 },
  totalCard: {
    borderRadius: 20, padding: 20, marginBottom: 22,
    borderWidth: 1, borderColor: '#7C3AED44',
  },
  totalTopRow: { flexDirection: 'row', alignItems: 'center' },
  totalIconBox: {
    width: 52, height: 52, borderRadius: 16,
    backgroundColor: '#7C3AED25', borderWidth: 1, borderColor: '#7C3AED55',
    justifyContent: 'center', alignItems: 'center',
  },
  totalLabel: { color: COLORS.textSecondary, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase', fontWeight: '600' },
  totalAmount: { color: COLORS.text, fontSize: 28, fontWeight: '800', marginTop: 2 },
  breakdownBadge: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
    gap: 6, marginTop: 6, backgroundColor: '#7C3AED22',
    borderColor: '#7C3AED55', borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 3,
  },
  breakdownText: { color: '#DDD6FE', fontSize: 12, fontWeight: '700' },
  projectionRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#2A2A3E',
    flexWrap: 'wrap', gap: 10,
  },
  projectionItem: { flex: 1, minWidth: 130 },
  projectionLabel: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  projectionVal: { color: COLORS.accent, fontSize: 15, fontWeight: '800', marginTop: 2 },
  rateSummaryBox: { alignItems: 'flex-end' },
  rateMiniText: { color: '#A78BFA', fontSize: 11, fontWeight: '600', marginTop: 2 },

  currencyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 22 },
  currencyCard: {
    flex: 1, minWidth: '46%', backgroundColor: COLORS.card,
    borderRadius: 16, padding: 14, borderWidth: 1,
  },
  currencyCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  currencyFlag: { fontSize: 20 },
  currencyCodeBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  currencyCodeText: { fontSize: 11, fontWeight: '800' },
  currencyNativeAmt: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  currencyTrySub: { color: COLORS.textSecondary, fontSize: 11, marginTop: 3, fontWeight: '500' },

  sectionTitle: {
    color: COLORS.text, fontSize: 16, fontWeight: '700',
    marginBottom: 14, marginTop: 4,
  },
  chartCard: {
    backgroundColor: COLORS.card, borderRadius: 20,
    borderWidth: 1, borderColor: COLORS.border,
    paddingVertical: 16, marginBottom: 24,
    alignItems: 'center', overflow: 'hidden',
  },
  emptyContainer: { alignItems: 'center', paddingTop: 60 },
  emptyText: { color: COLORS.textSecondary, fontSize: 15, marginTop: 16 },
  detailRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: COLORS.card, borderRadius: 14, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: COLORS.border,
  },
  detailLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  colorDot: { width: 12, height: 12, borderRadius: 6 },
  detailName: { color: COLORS.text, fontSize: 14, fontWeight: '500' },
  detailRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  detailAmount: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  percentBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  percentText: { fontSize: 12, fontWeight: '700' },
});
