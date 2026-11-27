import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Switch, ActivityIndicator, Platform, Modal
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { format, addDays, addMonths, addYears } from 'date-fns';
import { useLanguage } from '../context/LanguageContext';
import { subscriptionService } from '../services/api';
import { showAlert } from '../utils/alert';

const COLORS = {
  background: '#0F0F1A',
  card: '#1A1A2E',
  primary: '#7C3AED',
  accent: '#06D6A0',
  warning: '#F59E0B',
  text: '#FFFFFF',
  textSecondary: '#8892A4',
  inputBg: '#252540',
  border: '#3A3A5C',
  danger: '#EF4444',
};

const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'];
const CATEGORIES = ['Streaming', 'Music', 'Productivity', 'Gaming', 'Cloud', 'Other'];
const BILLING_CYCLES = ['MONTHLY', 'YEARLY'];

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

export default function AddSubscriptionScreen({ route, navigation }) {
  const { t } = useLanguage();

  const [platformName, setPlatformName] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState('TRY');
  const [billingCycle, setBillingCycle] = useState('MONTHLY');
  const [nextBillingDate, setNextBillingDate] = useState(addMonths(new Date(), 1));
  const [isTrial, setIsTrial] = useState(false);
  const [trialEndDate, setTrialEndDate] = useState(null);
  const [category, setCategory] = useState('Streaming');

  // Başarı modalını kontrol eden state
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const [showNextBillingPicker, setShowNextBillingPicker] = useState(false);
  const [showTrialEndPicker, setShowTrialEndPicker] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Sayfaya defaultTrial ile gelinirse otomatik deneme moduna geç
  useEffect(() => {
    if (route?.params?.defaultTrial) {
      setIsTrial(true);
      setTrialEndDate(addDays(new Date(), 7));
    }
  }, [route?.params?.defaultTrial]);

  const handleToggleTrial = (val) => {
    setIsTrial(val);
    if (val && !trialEndDate) {
      setTrialEndDate(addDays(new Date(), 7));
    }
  };

  const handleSave = async () => {
    if (!platformName.trim()) {
      showAlert(t.error, 'Lütfen platform adını giriniz.');
      return;
    }
    if (price === '' || isNaN(Number(price)) || Number(price) < 0) {
      showAlert(t.error, 'Lütfen geçerli bir fiyat giriniz.');
      return;
    }
    if (isTrial && !trialEndDate) {
      showAlert(t.error, 'Deneme sürümü için lütfen bitiş tarihini seçiniz.');
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        platformName: platformName.trim(),
        price: Number(price),
        currency,
        billingCycle,
        nextBillingDate: nextBillingDate ? format(nextBillingDate, 'yyyy-MM-dd') : null,
        isTrial,
        trialEndDate: isTrial && trialEndDate ? format(trialEndDate, 'yyyy-MM-dd') : null,
        category,
      };

      await subscriptionService.add(payload);

      // Kayıt başarılı olunca ekranın ortasında modal açılır
      setShowSuccessModal(true);

    } catch (error) {
      const message = error.response?.data?.message || 'Abonelik eklenirken hata oluştu.';
      showAlert(t.error, message);
    } finally {
      setIsLoading(false);
    }
  };

  // Modal içindeki onayla butonuna basınca çalışacak fonksiyon
  const handleSuccessConfirm = () => {
    setShowSuccessModal(false);
    resetForm();
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Subscriptions');
    }
  };

  const resetForm = () => {
    setPlatformName('');
    setPrice('');
    setCurrency('TRY');
    setBillingCycle('MONTHLY');
    setNextBillingDate(addMonths(new Date(), 1));
    setIsTrial(false);
    setTrialEndDate(null);
    setCategory('Streaming');
  };

  return (
    <View style={styles.container}>
      {/* ─── Başarı Modalı (Pop-up) ─── */}
      <Modal
        visible={showSuccessModal}
        transparent={true}
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <Ionicons name="checkmark-circle" size={60} color={COLORS.accent} />
            </View>
            <Text style={styles.modalTitle}>Başarılı!</Text>
            <Text style={styles.modalMessage}>Abonelik başarıyla eklendi.</Text>
            <TouchableOpacity
              style={styles.modalButton}
              onPress={handleSuccessConfirm}
              activeOpacity={0.8}
            >
              <Text style={styles.modalButtonText}>Tamam</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ─── Header ─── */}
      <LinearGradient colors={['#1A1A2E', '#0F0F1A']} style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Main');
              }
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={22} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t.addSubscription}</Text>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Platform Adı */}
        <Text style={styles.label}>{t.platformName}</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="apps-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Netflix, Spotify, ChatGPT..."
            placeholderTextColor={COLORS.textSecondary}
            value={platformName}
            onChangeText={setPlatformName}
          />
        </View>

        {/* Fiyat */}
        <Text style={styles.label}>{t.price}</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="cash-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor={COLORS.textSecondary}
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
          />
        </View>

        {/* Para Birimi */}
        <Text style={styles.label}>{t.currency}</Text>
        <OptionGroup options={CURRENCIES} selected={currency} onSelect={setCurrency} />

        {/* Faturalama Döngüsü */}
        <Text style={styles.label}>{t.billingCycle}</Text>
        <OptionGroup
          options={BILLING_CYCLES}
          selected={billingCycle}
          onSelect={setBillingCycle}
          labelMap={{ MONTHLY: t.monthly, YEARLY: t.yearly }}
        />

        {/* ─── Sonraki Ödeme Tarihi ─── */}
        <Text style={styles.label}>{t.nextBillingDate}</Text>
        {Platform.OS === 'web' ? (
          <View style={styles.webDateBox}>
            <Ionicons name="calendar" size={18} color={COLORS.primary} style={{ marginRight: 10 }} />
            <input
              type="date"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#FFFFFF',
                fontSize: '15px',
                fontWeight: '600',
                outline: 'none',
                width: '100%',
                cursor: 'pointer',
                colorScheme: 'dark',
              }}
              value={nextBillingDate ? format(nextBillingDate, 'yyyy-MM-dd') : ''}
              onChange={(e) => {
                if (e.target.value) {
                  const [y, m, d] = e.target.value.split('-').map(Number);
                  setNextBillingDate(new Date(y, m - 1, d));
                } else {
                  setNextBillingDate(null);
                }
              }}
            />
          </View>
        ) : (
          <TouchableOpacity
            style={styles.dateButton}
            onPress={() => setShowNextBillingPicker(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="calendar-outline" size={18} color={COLORS.textSecondary} />
            <Text style={[styles.dateText, nextBillingDate && styles.dateTextActive]}>
              {nextBillingDate ? format(nextBillingDate, 'dd MMM yyyy') : t.selectDate}
            </Text>
          </TouchableOpacity>
        )}

        {/* Hızlı Tarih Seçim Butonları */}
        <View style={styles.quickDateRow}>
          <TouchableOpacity
            style={styles.quickDateChip}
            onPress={() => setNextBillingDate(new Date())}
          >
            <Text style={styles.quickDateText}>Bugün</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickDateChip}
            onPress={() => setNextBillingDate(addDays(new Date(), 7))}
          >
            <Text style={styles.quickDateText}>+7 Gün</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickDateChip}
            onPress={() => setNextBillingDate(addMonths(new Date(), 1))}
          >
            <Text style={styles.quickDateText}>+1 Ay</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickDateChip}
            onPress={() => setNextBillingDate(addYears(new Date(), 1))}
          >
            <Text style={styles.quickDateText}>+1 Yıl</Text>
          </TouchableOpacity>
        </View>

        {/* ─── Deneme Sürümü Toggle ─── */}
        <View style={styles.switchRow}>
          <View style={styles.switchLeft}>
            <View style={styles.switchIconBg}>
              <Ionicons name="flask" size={18} color={COLORS.warning} />
            </View>
            <View>
              <Text style={styles.switchLabel}>{t.isTrial}</Text>
              <Text style={styles.switchSub}>{isTrial ? 'Deneme süresi aktif' : 'Ücretsiz deneme değil'}</Text>
            </View>
          </View>
          <Switch
            value={isTrial}
            onValueChange={handleToggleTrial}
            trackColor={{ false: COLORS.border, true: COLORS.warning + '88' }}
            thumbColor={isTrial ? COLORS.warning : COLORS.textSecondary}
          />
        </View>

        {/* ─── Deneme Bitiş Tarihi (Sadece isTrial=true ise) ─── */}
        {isTrial && (
          <View style={styles.trialSection}>
            <Text style={[styles.label, { color: COLORS.warning }]}>{t.trialEndDate}</Text>

            {Platform.OS === 'web' ? (
              <View style={[styles.webDateBox, { borderColor: COLORS.warning + '66' }]}>
                <Ionicons name="time" size={18} color={COLORS.warning} style={{ marginRight: 10 }} />
                <input
                  type="date"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#FFFFFF',
                    fontSize: '15px',
                    fontWeight: '600',
                    outline: 'none',
                    width: '100%',
                    cursor: 'pointer',
                    colorScheme: 'dark',
                  }}
                  value={trialEndDate ? format(trialEndDate, 'yyyy-MM-dd') : ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      const [y, m, d] = e.target.value.split('-').map(Number);
                      setTrialEndDate(new Date(y, m - 1, d));
                    } else {
                      setTrialEndDate(null);
                    }
                  }}
                />
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.dateButton, styles.dateButtonTrial]}
                onPress={() => setShowTrialEndPicker(true)}
                activeOpacity={0.7}
              >
                <Ionicons name="time-outline" size={18} color={COLORS.warning} />
                <Text style={[styles.dateText, trialEndDate && styles.dateTextActive]}>
                  {trialEndDate ? format(trialEndDate, 'dd MMM yyyy') : t.selectDate}
                </Text>
              </TouchableOpacity>
            )}

            {/* Hızlı Deneme Süreleri */}
            <View style={styles.quickDateRow}>
              <TouchableOpacity
                style={[styles.quickDateChip, styles.quickDateChipTrial]}
                onPress={() => setTrialEndDate(addDays(new Date(), 3))}
              >
                <Text style={[styles.quickDateText, { color: COLORS.warning }]}>3 Gün</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickDateChip, styles.quickDateChipTrial]}
                onPress={() => setTrialEndDate(addDays(new Date(), 7))}
              >
                <Text style={[styles.quickDateText, { color: COLORS.warning }]}>7 Gün</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickDateChip, styles.quickDateChipTrial]}
                onPress={() => setTrialEndDate(addDays(new Date(), 14))}
              >
                <Text style={[styles.quickDateText, { color: COLORS.warning }]}>14 Gün</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickDateChip, styles.quickDateChipTrial]}
                onPress={() => setTrialEndDate(addDays(new Date(), 30))}
              >
                <Text style={[styles.quickDateText, { color: COLORS.warning }]}>30 Gün</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ─── Kategori Seçimi ─── */}
        <Text style={styles.label}>{t.category}</Text>
        <View style={styles.categoryGrid}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.categoryButton, category === cat && styles.categoryButtonActive]}
              onPress={() => setCategory(cat)}
              activeOpacity={0.7}
            >
              <Text style={[styles.categoryText, category === cat && styles.categoryTextActive]}>
                {t.categories[cat]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ─── Kaydet Butonu ─── */}
        <TouchableOpacity
          style={styles.saveButtonContainer}
          onPress={handleSave}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['#7C3AED', '#4F46E5']}
            style={styles.saveButton}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.saveButtonText}>{t.save}</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      {/* ─── Mobil Native Tarih Seçiciler ─── */}
      {Platform.OS !== 'web' && (
        <>
          <DateTimePickerModal
            isVisible={showNextBillingPicker}
            mode="date"
            date={nextBillingDate || new Date()}
            onConfirm={(date) => {
              setNextBillingDate(date);
              setShowNextBillingPicker(false);
            }}
            onCancel={() => setShowNextBillingPicker(false)}
            minimumDate={new Date()}
          />
          <DateTimePickerModal
            isVisible={showTrialEndPicker}
            mode="date"
            date={trialEndDate || new Date()}
            onConfirm={(date) => {
              setTrialEndDate(date);
              setShowTrialEndPicker(false);
            }}
            onCancel={() => setShowTrialEndPicker(false)}
            minimumDate={new Date()}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  // EKLENEN MODAL (POP-UP) STİLLERİ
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
    width: '80%',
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
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  modalMessage: {
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 24,
  },
  modalButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },

  header: {
    paddingTop: 54,
    paddingBottom: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40, paddingTop: 10 },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginTop: 18,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.text, fontSize: 15 },
  optionGroup: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  optionButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.inputBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  optionButtonActive: {
    backgroundColor: COLORS.primary + '33',
    borderColor: COLORS.primary,
  },
  optionText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '500' },
  optionTextActive: { color: COLORS.primary, fontWeight: '700' },
  webDateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 52,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.inputBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 52,
  },
  dateButtonTrial: { borderColor: COLORS.warning + '66' },
  dateText: { color: COLORS.textSecondary, fontSize: 15 },
  dateTextActive: { color: COLORS.text, fontWeight: '600' },
  quickDateRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  quickDateChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickDateChipTrial: {
    borderColor: COLORS.warning + '44',
  },
  quickDateText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 20,
  },
  switchLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.warning + '18',
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchLabel: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  switchSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  trialSection: {
    marginTop: 6,
    padding: 14,
    backgroundColor: COLORS.warning + '0D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.warning + '33',
  },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.inputBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  categoryButtonActive: {
    backgroundColor: COLORS.primary + '33',
    borderColor: COLORS.primary,
  },
  categoryText: { color: COLORS.textSecondary, fontSize: 13 },
  categoryTextActive: { color: COLORS.primary, fontWeight: '700' },
  saveButtonContainer: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 32,
    marginBottom: 20,
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  saveButton: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});