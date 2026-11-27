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
  text: '#FFFFFF',
  textSecondary: '#8892A4',
  border: '#2A2A3E',
};

// Pasta grafik renk paleti
const PIE_COLORS = [
  '#7C3AED', '#06D6A0', '#F59E0B', '#EF4444',
  '#3B82F6', '#8B5CF6', '#10B981', '#EC4899',
];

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

  // react-native-chart-kit için veri formatı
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
        {/* ─── Aylık Toplam ─── */}
        <LinearGradient
          colors={['#7C3AED22', '#4F46E522']}
          style={styles.totalCard}
        >
          <Ionicons name="trending-up" size={28} color={COLORS.primary} />
          <View style={{ marginLeft: 16 }}>
            <Text style={styles.totalLabel}>{t.monthlyTotal}</Text>
            <Text style={styles.totalAmount}>
              {Number(stats?.monthlyTotal || 0).toFixed(2)}
            </Text>
          </View>
        </LinearGradient>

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
            <Text style={styles.sectionTitle}>Detay</Text>
            {categoryEntries.map(([name, amount], index) => {
              const percent = total > 0 ? ((Number(amount) / total) * 100).toFixed(1) : 0;
              return (
                <View key={name} style={styles.detailRow}>
                  <View style={styles.detailLeft}>
                    <View style={[styles.colorDot, { backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }]} />
                    <Text style={styles.detailName}>{t.categories[name] || name}</Text>
                  </View>
                  <View style={styles.detailRight}>
                    <Text style={styles.detailAmount}>{Number(amount).toFixed(2)}</Text>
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
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 20, padding: 20, marginBottom: 24,
    borderWidth: 1, borderColor: '#7C3AED44',
  },
  totalLabel: { color: COLORS.textSecondary, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase' },
  totalAmount: { color: COLORS.text, fontSize: 28, fontWeight: '800', marginTop: 2 },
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
