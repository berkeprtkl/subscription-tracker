import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, TextInput,
  ScrollView, Switch, Platform
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { format, differenceInDays, isToday, isTomorrow, addDays, addMonths, addYears } from 'date-fns';
import { tr, enUS } from 'date-fns/locale';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { useAuth } from '../context/AuthContext';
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

const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'];
const CATEGORIES = ['Streaming', 'Music', 'Productivity', 'Gaming', 'Cloud', 'Other'];
const BILLING_CYCLES = ['MONTHLY', 'YEARLY'];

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
  if (days < 0) return { label: t.overdue, urgent: true };
  if (days <= 7) return { label: `${days} ${t.daysLeft}`, urgent: true };
  return {
    label: format(date, 'd MMM', { locale: language === 'tr' ? tr : enUS }),
    urgent: false,
  };
}

function OptionGroup({ options, selected, onSelect, labelMap }) {
  return (
    <View style={styles.optionGroup}>
      {options.map((option) => (
        <TouchableOpacity
          key={option}
          style={[styles.optionButton, selected === option && styles.optionButtonActive]}
          onPress={() => onSelect(option)}
          activeOpacity={0.7}
        >
          <Text style={[styles.optionText, selected === option && styles.optionTextActive]}>
            {labelMap ? labelMap[option] : option}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function SubscriptionCard({ item, onDelete, onEdit, t, language }) {
  const isTrialExpiry = item.isTrial && item.trialEndDate;
  const dateToShow = isTrialExpiry ? item.trialEndDate : item.nextBillingDate;
  const { label, urgent } = getDaysLabel(dateToShow, t, language);

  const categoryColor = CATEGORY_COLORS[item.category] || CATEGORY_COLORS.Other;
  const icon = getPlatformIcon(item.platformName);

  return (
    <View style={styles.card}>
      <View style={[styles.categoryStripe, { backgroundColor: categoryColor }]} />

      <View style={[styles.iconContainer, { backgroundColor: categoryColor + '22' }]}>
        <Ionicons name={icon} size={24} color={categoryColor} />
      </View>

      <View style={styles.cardContent}>
        <Text style={styles.platformName}>{item.platformName}</Text>
        <View style={styles.cardMeta}>
          <Text style={styles.category}>{t.categories[item.category] || item.category}</Text>
          {item.isTrial && (
            <View style={styles.trialBadge}>
              <Text style={styles.trialBadgeText}>{t.isTrial}</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.cardRight}>
        <Text style={styles.price}>
          {Number(item.price).toFixed(2)} {item.currency}
        </Text>
        {item.currency && item.currency !== 'TRY' && item.monthlyTryEquivalent != null && (
          <Text style={styles.tryEqText}>
            ≈ {Number(item.monthlyTryEquivalent).toFixed(2)} ₺{t.perMonthShort}
          </Text>
        )}
        <View style={[styles.dateBadge, urgent && styles.dateBadgeUrgent]}>
          <Text style={[styles.dateLabel, urgent && styles.dateLabelUrgent]}>
            {label}
          </Text>
        </View>
      </View>

      {/* Aksiyon Butonları (Kutu içine alınmış Düzenle ve Sil) */}
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.actionBox, styles.editBox]}
          onPress={() => onEdit(item)}
          activeOpacity={0.7}
        >
          <Ionicons name="pencil" size={16} color={COLORS.primary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBox, styles.deleteBox]}
          onPress={() => onDelete(item)}
          activeOpacity={0.7}
        >
          <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const { t, language } = useLanguage();

  const [subscriptions, setSubscriptions] = useState([]);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [formattedBreakdown, setFormattedBreakdown] = useState('');
  const [hasForeignCurrency, setHasForeignCurrency] = useState(false);
  const [exchangeRates, setExchangeRates] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modallar için state'ler
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [confirmEditModalVisible, setConfirmEditModalVisible] = useState(false);

  const [itemToDelete, setItemToDelete] = useState(null);
  const [itemToEdit, setItemToEdit] = useState(null);

  // Düzenleme formu tam ekran state'leri (Ekleme ekranıyla birebir aynı detaylar)
  const [editPlatformName, setEditPlatformName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCurrency, setEditCurrency] = useState('TRY');
  const [editBillingCycle, setEditBillingCycle] = useState('MONTHLY');
  const [editNextBillingDate, setEditNextBillingDate] = useState(null);
  const [editIsTrial, setEditIsTrial] = useState(false);
  const [editTrialEndDate, setEditTrialEndDate] = useState(null);
  const [editCategory, setEditCategory] = useState('Streaming');

  const [showEditNextBillingPicker, setShowEditNextBillingPicker] = useState(false);
  const [showEditTrialEndPicker, setShowEditTrialEndPicker] = useState(false);

  const loadData = async () => {
    try {
      const [subs, stats] = await Promise.all([
        subscriptionService.getAll(),
        subscriptionService.getStats(),
      ]);

      const sorted = [...(subs || [])].sort((a, b) => {
        const dateA = new Date(a.isTrial ? a.trialEndDate : a.nextBillingDate || '9999-12-31');
        const dateB = new Date(b.isTrial ? b.trialEndDate : b.nextBillingDate || '9999-12-31');
        return dateA - dateB;
      });

      setSubscriptions(sorted);
      setMonthlyTotal(stats?.monthlyTotal || 0);
      setFormattedBreakdown(stats?.formattedBreakdown || '');
      setHasForeignCurrency(Boolean(stats?.hasForeignCurrency));
      setExchangeRates(stats?.exchangeRates || null);
    } catch (error) {
      console.error('Veri yükleme hatası:', error);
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

  // ─── SİLME İŞLEMLERİ ───
  const promptDelete = (item) => {
    setItemToDelete(item);
    setDeleteModalVisible(true);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      await subscriptionService.delete(itemToDelete.id);
      setSubscriptions((prev) => prev.filter((s) => s.id !== itemToDelete.id));
      const stats = await subscriptionService.getStats();
      setMonthlyTotal(stats?.monthlyTotal || 0);
      setFormattedBreakdown(stats?.formattedBreakdown || '');
      setHasForeignCurrency(Boolean(stats?.hasForeignCurrency));
      setExchangeRates(stats?.exchangeRates || null);
    } catch (error) {
      showAlert(t.error, t.subDeleteErrorMsg);
    } finally {
      setDeleteModalVisible(false);
      setItemToDelete(null);
    }
  };

  // ─── DÜZENLEME İŞLEMLERİ ───
  const promptEdit = (item) => {
    setItemToEdit(item);
    setEditPlatformName(item.platformName);
    setEditPrice(String(item.price));
    setEditCurrency(item.currency || 'TRY');
    setEditBillingCycle(item.billingCycle || 'MONTHLY');
    setEditNextBillingDate(item.nextBillingDate ? new Date(item.nextBillingDate) : addMonths(new Date(), 1));
    setEditIsTrial(item.isTrial || false);
    setEditTrialEndDate(item.trialEndDate ? new Date(item.trialEndDate) : null);
    setEditCategory(item.category || 'Streaming');
    setEditModalVisible(true);
  };

  const handleToggleTrial = (val) => {
    setEditIsTrial(val);
    if (val && !editTrialEndDate) {
      setEditTrialEndDate(addDays(new Date(), 7));
    }
  };

  // Tam ekran formda kaydete basınca Onay kutusunu tetikler
  const submitEditForm = () => {
    if (!editPlatformName.trim()) {
      showAlert(t.error, t.enterPlatformMsg);
      return;
    }
    if (editPrice === '' || isNaN(Number(editPrice)) || Number(editPrice) < 0) {
      showAlert(t.error, t.enterValidPriceMsg);
      return;
    }
    // Onay modalını aç
    setConfirmEditModalVisible(true);
  };

  // Onay penceresinde Tike basılınca asıl güncellemeyi yapar
  const confirmEdit = async () => {
    if (!itemToEdit) return;
    try {
      const payload = {
        ...itemToEdit,
        platformName: editPlatformName.trim(),
        price: Number(editPrice),
        currency: editCurrency,
        billingCycle: editBillingCycle,
        nextBillingDate: editNextBillingDate ? format(editNextBillingDate, 'yyyy-MM-dd') : null,
        isTrial: editIsTrial,
        trialEndDate: editIsTrial && editTrialEndDate ? format(editTrialEndDate, 'yyyy-MM-dd') : null,
        category: editCategory,
      };

      // Update methodu api.js'de varsa onu kullanır, yoksa standart kayıt atar
      if (subscriptionService.update) {
        await subscriptionService.update(itemToEdit.id, payload);
      } else {
        await subscriptionService.add(payload);
      }

      setEditModalVisible(false);
      loadData(); // Verileri yeniler
    } catch (error) {
      showAlert(t.error, t.subUpdateErrorMsg);
    } finally {
      setConfirmEditModalVisible(false);
      setItemToEdit(null);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const activeCount = subscriptions.filter((s) => !s.isTrial).length;
  const trialCount = subscriptions.filter((s) => s.isTrial).length;
  const expiringTrials = subscriptions.filter((s) => {
    if (!s.isTrial || !s.trialEndDate) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = differenceInDays(new Date(s.trialEndDate), today);
    return diff >= 0 && diff <= 3;
  });

  return (
    <View style={styles.container}>

      {/* ─── Silme Onay Modalı (Pop-up) ─── */}
      <Modal visible={deleteModalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <Ionicons name="trash-bin-outline" size={36} color={COLORS.danger} />
            </View>
            <Text style={styles.modalTitle}>{t.deleteSubscriptionTitle}</Text>
            <Text style={styles.modalMessage}>
              {itemToDelete ? `"${itemToDelete.platformName}" ${t.deleteConfirm}` : t.deleteConfirm}
            </Text>
            <View style={styles.modalButtonRow}>
              <TouchableOpacity style={[styles.modalButton, styles.modalCancelButton]} onPress={() => setDeleteModalVisible(false)} activeOpacity={0.8}>
                <Ionicons name="close" size={28} color={COLORS.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.modalConfirmButton]} onPress={confirmDelete} activeOpacity={0.8}>
                <Ionicons name="checkmark" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ─── Düzenleme Formu Tam Ekran Modalı ─── */}
      <Modal visible={editModalVisible} animationType="slide" transparent={false}>
        <View style={styles.fullScreenModal}>

          <View style={styles.fullScreenHeader}>
            <TouchableOpacity onPress={() => setEditModalVisible(false)} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.fullScreenTitle}>{t.editSubscriptionTitle}</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

            {/* Platform Adı */}
            <Text style={styles.label}>{t.platformName}</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="apps-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholderTextColor={COLORS.textSecondary}
                value={editPlatformName}
                onChangeText={setEditPlatformName}
              />
            </View>

            {/* Fiyat */}
            <Text style={styles.label}>{t.price}</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="cash-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholderTextColor={COLORS.textSecondary}
                value={editPrice}
                onChangeText={setEditPrice}
                keyboardType="decimal-pad"
              />
            </View>

            {/* Para Birimi */}
            <Text style={styles.label}>{t.currency}</Text>
            <OptionGroup options={CURRENCIES} selected={editCurrency} onSelect={setEditCurrency} />

            {/* Faturalama Döngüsü */}
            <Text style={styles.label}>{t.billingCycle}</Text>
            <OptionGroup
              options={BILLING_CYCLES}
              selected={editBillingCycle}
              onSelect={setEditBillingCycle}
              labelMap={{ MONTHLY: t.monthly, YEARLY: t.yearly }}
            />

            {/* Sonraki Ödeme Tarihi */}
            <Text style={styles.label}>{t.nextBillingDate}</Text>
            {Platform.OS === 'web' ? (
              <View style={styles.webDateBox}>
                <Ionicons name="calendar" size={18} color={COLORS.primary} style={{ marginRight: 10 }} />
                <input
                  type="date"
                  style={{
                    background: 'transparent', border: 'none', color: '#FFFFFF', fontSize: '15px', fontWeight: '600',
                    outline: 'none', width: '100%', cursor: 'pointer', colorScheme: 'dark'
                  }}
                  value={editNextBillingDate ? format(editNextBillingDate, 'yyyy-MM-dd') : ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      const [y, m, d] = e.target.value.split('-').map(Number);
                      setEditNextBillingDate(new Date(y, m - 1, d));
                    } else {
                      setEditNextBillingDate(null);
                    }
                  }}
                />
              </View>
            ) : (
              <TouchableOpacity style={styles.dateButton} onPress={() => setShowEditNextBillingPicker(true)} activeOpacity={0.7}>
                <Ionicons name="calendar-outline" size={18} color={COLORS.textSecondary} />
                <Text style={[styles.dateText, editNextBillingDate && styles.dateTextActive]}>
                  {editNextBillingDate ? format(editNextBillingDate, 'dd MMM yyyy') : t.selectDate}
                </Text>
              </TouchableOpacity>
            )}

            {/* Hızlı Tarih Seçim Butonları */}
            <View style={styles.quickDateRow}>
              <TouchableOpacity style={styles.quickDateChip} onPress={() => setEditNextBillingDate(new Date())}>
                <Text style={styles.quickDateText}>{t.today}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.quickDateChip} onPress={() => setEditNextBillingDate(addDays(new Date(), 7))}>
                <Text style={styles.quickDateText}>{t.plus7Days}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.quickDateChip} onPress={() => setEditNextBillingDate(addMonths(new Date(), 1))}>
                <Text style={styles.quickDateText}>{t.plus1Month}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.quickDateChip} onPress={() => setEditNextBillingDate(addYears(new Date(), 1))}>
                <Text style={styles.quickDateText}>{t.plus1Year}</Text>
              </TouchableOpacity>
            </View>

            {/* Deneme Sürümü Toggle */}
            <View style={styles.switchRow}>
              <View style={styles.switchLeft}>
                <View style={styles.switchIconBg}>
                  <Ionicons name="flask" size={18} color={COLORS.warning} />
                </View>
                <View>
                  <Text style={styles.switchLabel}>{t.isTrial}</Text>
                  <Text style={styles.switchSub}>{editIsTrial ? t.trialActiveSub : t.trialInactiveSub}</Text>
                </View>
              </View>
              <Switch
                value={editIsTrial}
                onValueChange={handleToggleTrial}
                trackColor={{ false: COLORS.border, true: COLORS.warning + '88' }}
                thumbColor={editIsTrial ? COLORS.warning : COLORS.textSecondary}
              />
            </View>

            {/* Deneme Bitiş Tarihi */}
            {editIsTrial && (
              <View style={styles.trialSection}>
                <Text style={[styles.label, { color: COLORS.warning }]}>{t.trialEndDate}</Text>

                {Platform.OS === 'web' ? (
                  <View style={[styles.webDateBox, { borderColor: COLORS.warning + '66' }]}>
                    <Ionicons name="time" size={18} color={COLORS.warning} style={{ marginRight: 10 }} />
                    <input
                      type="date"
                      style={{
                        background: 'transparent', border: 'none', color: '#FFFFFF', fontSize: '15px', fontWeight: '600',
                        outline: 'none', width: '100%', cursor: 'pointer', colorScheme: 'dark'
                      }}
                      value={editTrialEndDate ? format(editTrialEndDate, 'yyyy-MM-dd') : ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          const [y, m, d] = e.target.value.split('-').map(Number);
                          setEditTrialEndDate(new Date(y, m - 1, d));
                        } else {
                          setEditTrialEndDate(null);
                        }
                      }}
                    />
                  </View>
                ) : (
                  <TouchableOpacity style={[styles.dateButton, styles.dateButtonTrial]} onPress={() => setShowEditTrialEndPicker(true)} activeOpacity={0.7}>
                    <Ionicons name="time-outline" size={18} color={COLORS.warning} />
                    <Text style={[styles.dateText, editTrialEndDate && styles.dateTextActive]}>
                      {editTrialEndDate ? format(editTrialEndDate, 'dd MMM yyyy') : t.selectDate}
                    </Text>
                  </TouchableOpacity>
                )}

                <View style={styles.quickDateRow}>
                  <TouchableOpacity style={[styles.quickDateChip, styles.quickDateChipTrial]} onPress={() => setEditTrialEndDate(addDays(new Date(), 3))}>
                    <Text style={[styles.quickDateText, { color: COLORS.warning }]}>{t.days3}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.quickDateChip, styles.quickDateChipTrial]} onPress={() => setEditTrialEndDate(addDays(new Date(), 7))}>
                    <Text style={[styles.quickDateText, { color: COLORS.warning }]}>{t.days7}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.quickDateChip, styles.quickDateChipTrial]} onPress={() => setEditTrialEndDate(addDays(new Date(), 14))}>
                    <Text style={[styles.quickDateText, { color: COLORS.warning }]}>{t.days14}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.quickDateChip, styles.quickDateChipTrial]} onPress={() => setEditTrialEndDate(addDays(new Date(), 30))}>
                    <Text style={[styles.quickDateText, { color: COLORS.warning }]}>{t.days30}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Kategori Seçimi */}
            <Text style={styles.label}>{t.category}</Text>
            <View style={styles.categoryGrid}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryButton, editCategory === cat && styles.categoryButtonActive]}
                  onPress={() => setEditCategory(cat)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.categoryText, editCategory === cat && styles.categoryTextActive]}>
                    {t.categories[cat]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Güncelle Butonu */}
            <TouchableOpacity style={styles.saveButtonContainer} onPress={submitEditForm} activeOpacity={0.85}>
              <LinearGradient colors={['#7C3AED', '#4F46E5']} style={styles.saveButton} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.saveButtonText}>{t.updateSubscriptionBtn}</Text>
              </LinearGradient>
            </TouchableOpacity>

          </ScrollView>
        </View>
      </Modal>

      {/* ─── Düzenleme Onay Modalı (Pop-up) ─── */}
      <Modal visible={confirmEditModalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { zIndex: 999 }]}>
            <View style={[styles.modalIconContainer, { backgroundColor: COLORS.primary + '18' }]}>
              <Ionicons name="help-circle-outline" size={36} color={COLORS.primary} />
            </View>
            <Text style={styles.modalTitle}>{t.confirmUpdateTitle}</Text>
            <Text style={styles.modalMessage}>
              {t.confirmUpdateMsg}
            </Text>
            <View style={styles.modalButtonRow}>
              <TouchableOpacity style={[styles.modalButton, styles.modalCancelButton]} onPress={() => setConfirmEditModalVisible(false)} activeOpacity={0.8}>
                <Ionicons name="close" size={28} color={COLORS.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.modalEditConfirmButton]} onPress={confirmEdit} activeOpacity={0.8}>
                <Ionicons name="checkmark" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Date Pickers for Native Devices */}
      {Platform.OS !== 'web' && (
        <>
          <DateTimePickerModal
            isVisible={showEditNextBillingPicker}
            mode="date"
            date={editNextBillingDate || new Date()}
            onConfirm={(date) => { setEditNextBillingDate(date); setShowEditNextBillingPicker(false); }}
            onCancel={() => setShowEditNextBillingPicker(false)}
          />
          <DateTimePickerModal
            isVisible={showEditTrialEndPicker}
            mode="date"
            date={editTrialEndDate || new Date()}
            onConfirm={(date) => { setEditTrialEndDate(date); setShowEditTrialEndPicker(false); }}
            onCancel={() => setShowEditTrialEndPicker(false)}
          />
        </>
      )}

      {/* ─── Üst Alan: Karşılama ve Aylık Toplam ─── */}
      <LinearGradient colors={['#1A1A2E', '#0F0F1A']} style={styles.header}>
        <View style={styles.greetingRow}>
          <View>
            <Text style={styles.greetingTitle}>SubVault</Text>
            <Text style={styles.greeting}>
              {t.greetingHello}, {user?.name?.split(' ')[0] || t.defaultUser}!
            </Text>
          </View>

          <TouchableOpacity
            style={styles.headerAddBtn}
            onPress={() => navigation.navigate('AddSubscription')}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#7C3AED', '#4F46E5']}
              style={styles.headerAddGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.headerAddText}>{t.quickAdd}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <LinearGradient
          colors={['#7C3AED25', '#4F46E518']}
          style={styles.totalCard}
        >
          <Text style={styles.totalLabel}>{t.monthlyTotal}</Text>
          <Text style={styles.totalAmount}>
            {hasForeignCurrency ? '≈ ' : ''}{Number(monthlyTotal).toFixed(2)} ₺
          </Text>
          {formattedBreakdown ? (
            <View style={styles.breakdownPill}>
              <Ionicons name="swap-horizontal" size={13} color="#A78BFA" />
              <Text style={styles.breakdownPillText}>{formattedBreakdown}</Text>
            </View>
          ) : null}
          {hasForeignCurrency && exchangeRates && (
            <Text style={styles.rateHintText}>
              1$ ≈ {Number(exchangeRates.USD || 34.5).toFixed(2)}₺ • 1€ ≈ {Number(exchangeRates.EUR || 37.5).toFixed(2)}₺
            </Text>
          )}
          <View style={styles.totalMetaRow}>
            <View style={styles.metaChip}>
              <Ionicons name="checkmark-circle" size={13} color={COLORS.accent} />
              <Text style={styles.metaChipText}>{activeCount} {t.active.toLowerCase()}</Text>
            </View>
            {trialCount > 0 && (
              <View style={[styles.metaChip, styles.metaChipTrial]}>
                <Ionicons name="flask" size={13} color={COLORS.warning} />
                <Text style={[styles.metaChipText, { color: COLORS.warning }]}>
                  {trialCount} {t.trial.toLowerCase()}
                </Text>
              </View>
            )}
          </View>
        </LinearGradient>

        {expiringTrials.length > 0 && (
          <View style={{ marginTop: 12, backgroundColor: '#F59E0B1A', borderWidth: 1, borderColor: '#F59E0B55', borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name="notifications" size={20} color={COLORS.warning} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.warning, fontSize: 12, fontWeight: '700' }}>{t.trialReminderBannerTitle}</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 11, marginTop: 2 }}>
                {expiringTrials.map(x => x.platformName).join(', ')} ({expiringTrials.length}) {t.trialReminderBannerDesc}
              </Text>
            </View>
          </View>
        )}
      </LinearGradient>

      {/* ─── Yaklaşan Ödemeler / Boş Durum ─── */}
      <View style={styles.listContainer}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t.upcomingPayments}</Text>
          {subscriptions.length > 0 && (
            <TouchableOpacity onPress={() => navigation.navigate('Subscriptions')}>
              <Text style={styles.seeAllText}>{t.seeAll} ({subscriptions.length})</Text>
            </TouchableOpacity>
          )}
        </View>

        {subscriptions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBg}>
              <Ionicons name="card-outline" size={48} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyText}>{t.noSubscriptions}</Text>
            <Text style={styles.emptyDesc}>
              {t.emptySubDesc}
            </Text>

            {/* İlk Aboneliğini Ekle Butonu */}
            <TouchableOpacity
              style={styles.emptyMainButton}
              onPress={() => navigation.navigate('AddSubscription')}
              activeOpacity={0.85}
            >
              <LinearGradient colors={['#7C3AED', '#4F46E5']} style={styles.emptyMainGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="add-circle" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.emptyMainText}>{t.addFirst}</Text>
              </LinearGradient>
            </TouchableOpacity>

            {/* Deneme Sürümü Ekle Butonu */}
            <TouchableOpacity
              style={styles.emptyTrialButton}
              onPress={() => navigation.navigate('AddSubscription', { defaultTrial: true })}
              activeOpacity={0.7}
            >
              <Ionicons name="flask-outline" size={18} color={COLORS.accent} style={{ marginRight: 8 }} />
              <Text style={styles.emptyTrialText}>{t.addTrialFirst}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={subscriptions}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <SubscriptionCard
                item={item}
                onDelete={promptDelete}
                onEdit={promptEdit}
                t={t}
                language={language}
              />
            )}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={COLORS.primary}
              />
            }
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },

  // MODAL VE ONAY PENCERELERİ İÇİN STİLLER
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 24,
    width: '85%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  modalIconContainer: {
    marginBottom: 16,
    backgroundColor: COLORS.danger + '18',
    padding: 16,
    borderRadius: 50,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  modalMessage: {
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  modalButtonRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    width: '100%',
  },
  modalButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  modalCancelButton: {
    backgroundColor: COLORS.inputBg,
    borderColor: COLORS.border,
  },
  modalConfirmButton: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
    shadowColor: COLORS.danger,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  modalEditConfirmButton: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },

  // DÜZENLEME FORMU (TAM EKRAN) STİLLERİ
  fullScreenModal: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  fullScreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  fullScreenTitle: { color: COLORS.text, fontSize: 18, fontWeight: '700' },
  closeBtn: {
    width: 40, height: 40,
    borderRadius: 12, backgroundColor: COLORS.inputBg,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.border,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40, paddingTop: 10 },
  label: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8, marginTop: 18 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 14, height: 52 },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.text, fontSize: 15 },
  optionGroup: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  optionButton: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: COLORS.inputBg, borderWidth: 1, borderColor: COLORS.border },
  optionButtonActive: { backgroundColor: COLORS.primary + '33', borderColor: COLORS.primary },
  optionText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '500' },
  optionTextActive: { color: COLORS.primary, fontWeight: '700' },
  webDateBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 14, height: 52 },
  dateButton: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.inputBg, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 14, height: 52 },
  dateButtonTrial: { borderColor: COLORS.warning + '66' },
  dateText: { color: COLORS.textSecondary, fontSize: 15 },
  dateTextActive: { color: COLORS.text, fontWeight: '600' },
  quickDateRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  quickDateChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  quickDateChipTrial: { borderColor: COLORS.warning + '44' },
  quickDateText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.card, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 16, paddingVertical: 14, marginTop: 20 },
  switchLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchIconBg: { width: 36, height: 36, borderRadius: 10, backgroundColor: COLORS.warning + '18', justifyContent: 'center', alignItems: 'center' },
  switchLabel: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  switchSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  trialSection: { marginTop: 6, padding: 14, backgroundColor: COLORS.warning + '0D', borderRadius: 14, borderWidth: 1, borderColor: COLORS.warning + '33' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryButton: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: COLORS.inputBg, borderWidth: 1, borderColor: COLORS.border },
  categoryButtonActive: { backgroundColor: COLORS.primary + '33', borderColor: COLORS.primary },
  categoryText: { color: COLORS.textSecondary, fontSize: 13 },
  categoryTextActive: { color: COLORS.primary, fontWeight: '700' },
  saveButtonContainer: { borderRadius: 14, overflow: 'hidden', marginTop: 32, marginBottom: 20, shadowColor: '#7C3AED', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  saveButton: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },

  // GENEL EKRAN STİLLERİ
  header: { paddingTop: 54, paddingHorizontal: 20, paddingBottom: 20 },
  greetingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  greetingTitle: { color: COLORS.primary, fontSize: 13, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase' },
  greeting: { color: COLORS.text, fontSize: 20, fontWeight: '700', marginTop: 2 },
  headerAddBtn: { borderRadius: 12, overflow: 'hidden' },
  headerAddGradient: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12 },
  headerAddText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginLeft: 4 },
  totalCard: { borderRadius: 20, padding: 22, borderWidth: 1, borderColor: '#7C3AED44', alignItems: 'center' },
  totalLabel: { color: COLORS.textSecondary, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6, fontWeight: '600' },
  totalAmount: { color: COLORS.text, fontSize: 38, fontWeight: '800', letterSpacing: -1 },
  breakdownPill: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, backgroundColor: '#7C3AED22', borderColor: '#7C3AED55', borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  breakdownPillText: { color: '#DDD6FE', fontSize: 12, fontWeight: '700' },
  rateHintText: { color: COLORS.textSecondary, fontSize: 10, marginTop: 4, fontWeight: '500' },
  totalMetaRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.card, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: COLORS.border },
  metaChipTrial: { borderColor: COLORS.warning + '44' },
  metaChipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  listContainer: { flex: 1, paddingHorizontal: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, marginTop: 6 },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700' },
  seeAllText: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20 },
  emptyIconBg: { width: 80, height: 80, borderRadius: 24, backgroundColor: COLORS.primary + '18', justifyContent: 'center', alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: COLORS.primary + '33' },
  emptyText: { color: COLORS.text, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptyDesc: { color: COLORS.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 18, maxWidth: 280 },
  emptyMainButton: { marginTop: 22, borderRadius: 14, overflow: 'hidden', width: '100%', maxWidth: 280, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6 },
  emptyMainGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14 },
  emptyMainText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  emptyTrialButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: COLORS.accent + '55', backgroundColor: COLORS.card, width: '100%', maxWidth: 280 },
  emptyTrialText: { color: COLORS.accent, fontSize: 14, fontWeight: '700' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: 16, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden', paddingRight: 8 },
  categoryStripe: { width: 4, height: '100%', position: 'absolute', left: 0 },
  iconContainer: { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginLeft: 14, marginVertical: 14 },
  cardContent: { flex: 1, marginLeft: 12 },
  platformName: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  cardMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 8 },
  category: { color: COLORS.textSecondary, fontSize: 12 },
  trialBadge: { backgroundColor: '#F59E0B22', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: '#F59E0B66' },
  trialBadgeText: { color: '#F59E0B', fontSize: 10, fontWeight: '600' },
  cardRight: { alignItems: 'flex-end', marginLeft: 8 },
  price: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  tryEqText: { color: '#A78BFA', fontSize: 10, fontWeight: '600', marginTop: 2 },
  dateBadge: { marginTop: 4, backgroundColor: COLORS.border, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  dateBadgeUrgent: { backgroundColor: '#EF444422', borderWidth: 1, borderColor: '#EF444466' },
  dateLabel: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '500' },
  dateLabelUrgent: { color: '#EF4444' },

  // DÜZENLEME VE SİLME BUTONLARI (KARE KUTU TASARIMI)
  cardActions: {
    flexDirection: 'row',
    marginLeft: 8,
    gap: 8,
  },
  actionBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  editBox: {
    backgroundColor: COLORS.primary + '18',
    borderColor: COLORS.primary + '44',
  },
  deleteBox: {
    backgroundColor: COLORS.danger + '18',
    borderColor: COLORS.danger + '44',
  },
});