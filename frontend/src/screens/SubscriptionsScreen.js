import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  TextInput, ActivityIndicator, RefreshControl, Modal,
  ScrollView, Switch, Platform
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { format, differenceInDays, isToday, isTomorrow, addDays, addMonths, addYears } from 'date-fns';
import { tr, enUS } from 'date-fns/locale';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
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
    label: format(date, 'd MMM yyyy', { locale: language === 'tr' ? tr : enUS }),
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

export default function SubscriptionsScreen({ navigation }) {
  const { t, language } = useLanguage();
  const [subscriptions, setSubscriptions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Silme & Düzenleme Modalları
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [confirmEditModalVisible, setConfirmEditModalVisible] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [itemToEdit, setItemToEdit] = useState(null);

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

  const promptDelete = (item) => {
    setItemToDelete(item);
    setDeleteModalVisible(true);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      await subscriptionService.delete(itemToDelete.id);
      setSubscriptions((prev) => prev.filter((s) => s.id !== itemToDelete.id));
    } catch (err) {
      showAlert(t.error, t.subDeleteErrorMsg);
    } finally {
      setDeleteModalVisible(false);
      setItemToDelete(null);
    }
  };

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

  const submitEditForm = () => {
    if (!editPlatformName.trim()) {
      showAlert(t.error, t.enterPlatformMsg);
      return;
    }
    if (editPrice === '' || isNaN(Number(editPrice)) || Number(editPrice) < 0) {
      showAlert(t.error, t.enterValidPriceMsg);
      return;
    }
    setConfirmEditModalVisible(true);
  };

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
      await subscriptionService.update(itemToEdit.id, payload);
      setEditModalVisible(false);
      loadData();
    } catch (error) {
      showAlert(t.error, t.subUpdateErrorMsg);
    } finally {
      setConfirmEditModalVisible(false);
      setItemToEdit(null);
    }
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
      {/* ─── Silme Onay Modalı ─── */}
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

            <Text style={styles.label}>{t.currency}</Text>
            <OptionGroup options={CURRENCIES} selected={editCurrency} onSelect={setEditCurrency} />

            <Text style={styles.label}>{t.billingCycle}</Text>
            <OptionGroup
              options={BILLING_CYCLES}
              selected={editBillingCycle}
              onSelect={setEditBillingCycle}
              labelMap={{ MONTHLY: t.monthly, YEARLY: t.yearly }}
            />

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
                <Text style={[styles.dateTextInput, editNextBillingDate && styles.dateTextActive]}>
                  {editNextBillingDate ? format(editNextBillingDate, 'dd MMM yyyy') : t.selectDate}
                </Text>
              </TouchableOpacity>
            )}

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
                    <Text style={[styles.dateTextInput, editTrialEndDate && styles.dateTextActive]}>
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

            <Text style={styles.label}>{t.category}</Text>
            <View style={styles.categoryGrid}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryButton, editCategory === cat && styles.categoryButtonActive]}
                  onPress={() => setEditCategory(cat)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.categoryBtnText, editCategory === cat && styles.categoryBtnTextActive]}>
                    {t.categories[cat]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.saveButtonContainer} onPress={submitEditForm} activeOpacity={0.85}>
              <LinearGradient colors={['#7C3AED', '#4F46E5']} style={styles.saveButton} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.saveButtonText}>{t.updateSubscriptionBtn}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* ─── Düzenleme Onay Modalı ─── */}
      <Modal visible={confirmEditModalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { zIndex: 999 }]}>
            <View style={[styles.modalIconContainer, { backgroundColor: COLORS.primary + '18' }]}>
              <Ionicons name="help-circle-outline" size={36} color={COLORS.primary} />
            </View>
            <Text style={styles.modalTitle}>{t.confirmUpdateTitle}</Text>
            <Text style={styles.modalMessage}>{t.confirmUpdateMsg}</Text>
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

      {/* ─── Header ─── */}
      <LinearGradient colors={['#1A1A2E', '#0F0F1A']} style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>{t.subscriptions}</Text>
            <Text style={styles.headerSubtitle}>
              {subscriptions.length} {t.totalSubscriptionsCount}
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
            {searchQuery ? t.noSearchResults : t.noSubscriptions}
          </Text>
          <Text style={styles.emptySubtitle}>
            {searchQuery ? t.tryDifferentSearch : t.emptySubDesc}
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
                  {item.currency && item.currency !== 'TRY' && item.monthlyTryEquivalent != null && (
                    <Text style={{ color: '#A78BFA', fontSize: 10, fontWeight: '600', marginTop: 2 }}>
                      ≈ {Number(item.monthlyTryEquivalent).toFixed(2)} ₺{t.perMonthShort}
                    </Text>
                  )}
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={[styles.actionBox, styles.editBox]}
                    onPress={() => promptEdit(item)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="pencil" size={16} color={COLORS.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBox, styles.deleteBox]}
                    onPress={() => promptDelete(item)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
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
    paddingRight: 10,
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
  price: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  cardActions: { flexDirection: 'row', marginLeft: 8, gap: 6 },
  actionBox: { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  editBox: { backgroundColor: COLORS.primary + '18', borderColor: COLORS.primary + '44' },
  deleteBox: { backgroundColor: COLORS.danger + '18', borderColor: COLORS.danger + '44' },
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
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: COLORS.card, borderRadius: 20, padding: 24, width: '85%', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  modalIconContainer: { marginBottom: 16, backgroundColor: COLORS.danger + '18', padding: 16, borderRadius: 50 },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  modalMessage: { color: COLORS.textSecondary, fontSize: 15, textAlign: 'center', marginBottom: 24, lineHeight: 22 },
  modalButtonRow: { flexDirection: 'row', justifyContent: 'center', gap: 16, width: '100%' },
  modalButton: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  modalCancelButton: { backgroundColor: COLORS.inputBg, borderColor: COLORS.border },
  modalConfirmButton: { backgroundColor: COLORS.danger, borderColor: COLORS.danger },
  modalEditConfirmButton: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  fullScreenModal: { flex: 1, backgroundColor: COLORS.background },
  fullScreenHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: Platform.OS === 'ios' ? 50 : 20, paddingBottom: 16, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.card },
  fullScreenTitle: { color: COLORS.text, fontSize: 18, fontWeight: '700' },
  closeBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.inputBg, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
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
  dateTextInput: { color: COLORS.textSecondary, fontSize: 15 },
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
  categoryBtnText: { color: COLORS.textSecondary, fontSize: 13 },
  categoryBtnTextActive: { color: COLORS.primary, fontWeight: '700' },
  saveButtonContainer: { borderRadius: 14, overflow: 'hidden', marginTop: 32, marginBottom: 20 },
  saveButton: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
