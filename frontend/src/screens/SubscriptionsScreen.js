import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  TextInput, ActivityIndicator, RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { format, differenceInDays, isToday, isTomorrow } from 'date-fns';
import { tr, enUS } from 'date-fns/locale';
import { useLanguage } from '../context/LanguageContext';
import { subscriptionService } from '../services/api';
import { showAlert } from '../utils/alert';

const COLORS = {
  background: '#0F0F1A',
  card: '#1A1A2E',
  primary: '#7C3AED',
  accent: '#06D6A0',
  warning: '#F59E0B',
  danger: '#EF4444',
  text: '#FFFFFF',
  textSecondary: '#8892A4',
  border: '#2A2A3E',
  inputBg: '#252540',
};

const CATEGORY_COLORS = {
  Streaming: '#EF4444',
  Music: '#8B5CF6',
  Productivity: '#3B82F6',
  Gaming: '#10B981',
  Cloud: '#F59E0B',
  Other: '#6B7280',
};

const PLATFORM_ICONS = {
  netflix: 'tv',
  spotify: 'musical-notes',
  youtube: 'logo-youtube',
  amazon: 'cart',
  apple: 'logo-apple',
  google: 'logo-google',
  microsoft: 'desktop',
  disney: 'film',
  github: 'logo-github',
  default: 'card',
};

function getPlatformIcon(name) {
  const lower = (name || '').toLowerCase();
  for (const [key, icon] of Object.entries(PLATFORM_ICONS)) {
    if (lower.includes(key)) return icon;
  }
  return PLATFORM_ICONS.default;
}

function getDaysLabel(dateStr, t, language) {
  if (!dateStr) return { label: '—', urgent: false };
  const date = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = differenceInDays(date, today);

  if (isToday(date)) return { label: t.today, urgent: true };
  if (isTomorrow(date)) return { label: t.tomorrow, urgent: true };
  if (days < 0) return { label: 'Geçti', urgent: true };
  if (days <= 7) return { label: `${days} ${t.daysLeft}`, urgent: true };
  return {
    label: format(date, 'd MMM yyyy', { locale: language === 'tr' ? tr : enUS }),
    urgent: false,
  };
}

export default function SubscriptionsScreen({ navigation }) {
  const { t, language } = useLanguage();
  const [subscriptions, setSubscriptions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'TRIAL'
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const data = await subscriptionService.getAll();
      setSubscriptions(data || []);
    } catch (error) {
      console.error('Abonelikler yüklenemedi:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const handleDelete = (id, platformName) => {
    showAlert(
      t.delete,
      `"${platformName}" ${t.deleteConfirm}`,
      [
        { text: t.cancel, style: 'cancel' },
        {
          text: t.delete,
          style: 'destructive',
          onPress: async () => {
            try {
              await subscriptionService.delete(id);
              setSubscriptions((prev) => prev.filter((s) => s.id !== id));
            } catch (err) {
              showAlert(t.error, 'Silme işlemi başarısız oldu.');
            }
          },
        },
      ]
    );
  };

  const filtered = subscriptions.filter((sub) => {
    const matchesSearch = sub.platformName?.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (activeFilter === 'ACTIVE') return !sub.isTrial;
    if (activeFilter === 'TRIAL') return !!sub.isTrial;
    return true;
  });

  const activeCount = subscriptions.filter((s) => !s.isTrial).length;
  const trialCount = subscriptions.filter((s) => s.isTrial).length;

  return (
    <View style={styles.container}>
      {/* ─── Header ─── */}
      <LinearGradient colors={['#1A1A2E', '#0F0F1A']} style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>{t.subscriptions}</Text>
            <Text style={styles.headerSubtitle}>
              {subscriptions.length} {language === 'tr' ? 'toplam abonelik' : 'total subscriptions'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.addButton}
            onPress={() => navigation.navigate('AddSubscription')}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#7C3AED', '#4F46E5']}
              style={styles.addButtonGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Ionicons name="add" size={20} color="#FFFFFF" />
              <Text style={styles.addButtonText}>{t.quickAdd}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* ─── Arama Kutusu ─── */}
        <View style={styles.searchWrapper}>
          <Ionicons name="search" size={18} color={COLORS.textSecondary} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder={t.searchPlaceholder}
            placeholderTextColor={COLORS.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* ─── Filtre Çipleri ─── */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterChip, activeFilter === 'ALL' && styles.filterChipActive]}
            onPress={() => setActiveFilter('ALL')}
          >
            <Text style={[styles.filterChipText, activeFilter === 'ALL' && styles.filterChipTextActive]}>
              {t.all} ({subscriptions.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, activeFilter === 'ACTIVE' && styles.filterChipActive]}
            onPress={() => setActiveFilter('ACTIVE')}
          >
            <Text style={[styles.filterChipText, activeFilter === 'ACTIVE' && styles.filterChipTextActive]}>
              {t.active} ({activeCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, activeFilter === 'TRIAL' && styles.filterChipActive]}
            onPress={() => setActiveFilter('TRIAL')}
          >
            <Text style={[styles.filterChipText, activeFilter === 'TRIAL' && styles.filterChipTextActive]}>
              {t.trial} ({trialCount})
            </Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* ─── İçerik Listesi ─── */}
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="albums-outline" size={64} color={COLORS.textSecondary} />
          <Text style={styles.emptyTitle}>
            {searchQuery ? 'Arama sonucu bulunamadı' : t.noSubscriptions}
          </Text>
          <Text style={styles.emptySubtitle}>
            {searchQuery
              ? 'Farklı bir arama terimi deneyin'
              : 'Takip etmek istediğiniz dijital üyelikleri ekleyin'}
          </Text>

          <TouchableOpacity
            style={styles.emptyActionButton}
            onPress={() => navigation.navigate('AddSubscription')}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#7C3AED', '#4F46E5']}
              style={styles.emptyActionGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Ionicons name="add-circle" size={22} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.emptyActionText}>{t.addNew}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
              tintColor={COLORS.primary}
            />
          }
          renderItem={({ item }) => {
            const categoryColor = CATEGORY_COLORS[item.category] || CATEGORY_COLORS.Other;
            const icon = getPlatformIcon(item.platformName);
            const dateToShow = item.isTrial ? item.trialEndDate : item.nextBillingDate;
            const { label, urgent } = getDaysLabel(dateToShow, t, language);

            return (
              <View style={styles.card}>
                <View style={[styles.categoryStripe, { backgroundColor: categoryColor }]} />

                <View style={[styles.iconContainer, { backgroundColor: categoryColor + '22' }]}>
                  <Ionicons name={icon} size={24} color={categoryColor} />
                </View>

                <View style={styles.cardContent}>
                  <View style={styles.platformRow}>
                    <Text style={styles.platformName}>{item.platformName}</Text>
                    {item.isTrial ? (
                      <View style={styles.trialBadge}>
                        <Text style={styles.trialBadgeText}>{t.isTrial}</Text>
                      </View>
                    ) : (
                      <View style={styles.cycleBadge}>
                        <Text style={styles.cycleBadgeText}>
                          {item.billingCycle === 'YEARLY' ? t.yearly : t.monthly}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.metaRow}>
                    <Text style={styles.categoryText}>
                      {t.categories[item.category] || item.category}
                    </Text>
                    <Text style={styles.metaDot}>•</Text>
                    <View style={[styles.dateBadge, urgent && styles.dateBadgeUrgent]}>
                      <Ionicons
                        name="calendar-outline"
                        size={12}
                        color={urgent ? COLORS.danger : COLORS.textSecondary}
                        style={{ marginRight: 4 }}
                      />
                      <Text style={[styles.dateText, urgent && styles.dateTextUrgent]}>
                        {label}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.cardRight}>
                  <Text style={styles.price}>
                    {Number(item.price).toFixed(2)} {item.currency}
                  </Text>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDelete(item.id, item.platformName)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingTop: 54,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: { color: COLORS.text, fontSize: 24, fontWeight: '800' },
  headerSubtitle: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  addButton: { borderRadius: 12, overflow: 'hidden' },
  addButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13, marginLeft: 4 },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 14 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.inputBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary + '33',
    borderColor: COLORS.primary,
  },
  filterChipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  filterChipTextActive: { color: COLORS.primary, fontWeight: '700' },
  listContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 24 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    paddingRight: 14,
  },
  categoryStripe: { width: 4, height: '100%', position: 'absolute', left: 0 },
  iconContainer: {
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 14,
    marginVertical: 14,
  },
  cardContent: { flex: 1, marginLeft: 12 },
  platformRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  platformName: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  trialBadge: {
    backgroundColor: '#F59E0B22',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#F59E0B66',
  },
  trialBadgeText: { color: '#F59E0B', fontSize: 10, fontWeight: '700' },
  cycleBadge: {
    backgroundColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  cycleBadgeText: { color: COLORS.textSecondary, fontSize: 10, fontWeight: '600' },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 5, gap: 6 },
  categoryText: { color: COLORS.textSecondary, fontSize: 12 },
  metaDot: { color: COLORS.border, fontSize: 10 },
  dateBadge: { flexDirection: 'row', alignItems: 'center' },
  dateBadgeUrgent: { backgroundColor: '#EF444422', borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
  dateText: { color: COLORS.textSecondary, fontSize: 11 },
  dateTextUrgent: { color: COLORS.danger, fontWeight: '700' },
  cardRight: { alignItems: 'flex-end', marginLeft: 8 },
  price: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  deleteButton: {
    marginTop: 8,
    padding: 6,
    borderRadius: 8,
    backgroundColor: COLORS.border + '55',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
    paddingTop: 40,
  },
  emptyTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginTop: 16 },
  emptySubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  emptyActionButton: {
    marginTop: 24,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  emptyActionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 14,
  },
  emptyActionText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
