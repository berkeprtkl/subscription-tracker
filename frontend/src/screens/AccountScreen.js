import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal, TextInput, ActivityIndicator, Platform
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { subscriptionService } from '../services/api';
import api from '../services/api';

const COLORS = {
  background: '#0F0F1A',
  card: '#1A1A2E',
  primary: '#7C3AED',
  accent: '#06D6A0',
  warning: '#F59E0B',
  text: '#FFFFFF',
  textSecondary: '#8892A4',
  border: '#2A2A3E',
  danger: '#EF4444',
  inputBg: '#252540',
};

const isValidEmail = (email) => {
  const regex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
  if (!regex.test(email)) return false;
  if (email.includes('@gmal.') || email.includes('@gamil.')) return false;
  return true;
};

const getMaskedEmail = (email) => {
  if (!email) return '';
  const parts = email.split('@');
  if (parts.length !== 2) return email;
  const name = parts[0];
  const domain = parts[1];
  if (name.length <= 1) return email;
  return `${name.charAt(0)}***@${domain}`;
};

export default function AccountScreen() {
  // updateUser Context fonksiyonu eklendi
  const { user, logout, updateUser } = useAuth();
  const { t, language, changeLanguage } = useLanguage();

  const [stats, setStats] = useState(null);
  const [activeCount, setActiveCount] = useState(0);
  const [trialCount, setTrialCount] = useState(0);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showMenuDropdown, setShowMenuDropdown] = useState(false);

  // ─── ESTETİK UYARI MODALI ───
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertType, setAlertType] = useState('success');
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');

  const showCustomAlert = (type, title, message) => {
    setAlertType(type);
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  // ─── HESABI DÜZENLE STATE'LERİ ───
  const [showEditModal, setShowEditModal] = useState(false);

  const [editName, setEditName] = useState(user?.name || '');
  const [isEditingName, setIsEditingName] = useState(false);

  const [editEmail, setEditEmail] = useState(user?.email || '');
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [showEmail, setShowEmail] = useState(false);

  const [editPassword, setEditPassword] = useState('********');
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // ─── YENİ ŞİFRE TEKRAR MODALI (Ara Adım) ───
  const [showNewPasswordConfirmModal, setShowNewPasswordConfirmModal] = useState(false);
  const [newPasswordConfirmValue, setNewPasswordConfirmValue] = useState('');
  const [showNewPasswordConfirmObj, setShowNewPasswordConfirmObj] = useState(false);

  // ─── MEVCUT ŞİFRE ONAY MODALI (Son Adım) ───
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const loadProfileData = async () => {
        try {
          const [subs, st] = await Promise.all([
            subscriptionService.getAll(),
            subscriptionService.getStats(),
          ]);
          setStats(st);
          if (subs) {
            setActiveCount(subs.filter((s) => !s.isTrial).length);
            setTrialCount(subs.filter((s) => s.isTrial).length);
          }
        } catch (e) {
          console.error('Hesap verisi alınamadı:', e);
        }
      };
      loadProfileData();
    }, [])
  );

  const openEditModal = () => {
    setShowMenuDropdown(false);
    setEditName(user?.name || '');
    setEditEmail(user?.email || '');
    setEditPassword('********');
    setShowEditModal(true);
  };

  const closeEditModal = () => {
    setShowEditModal(false);
    setIsEditingName(false);
    setIsEditingEmail(false);
    setIsEditingPassword(false);
    setShowEmail(false);
    setShowPassword(false);
  };

  const handleEditNameClick = () => setIsEditingName(true);
  const handleEditEmailClick = () => setIsEditingEmail(true);
  const handleEditPasswordClick = () => {
    setIsEditingPassword(true);
    setEditPassword('');
    setShowPassword(false);
  };

  // ─── DÜZENLEMEYİ İPTAL ETME FONKSİYONLARI ───
  const cancelEditName = () => {
    setIsEditingName(false);
    setEditName(user?.name || '');
  };

  const cancelEditEmail = () => {
    setIsEditingEmail(false);
    setEditEmail(user?.email || '');
    setShowEmail(false);
  };

  const cancelEditPassword = () => {
    setIsEditingPassword(false);
    setEditPassword('********');
    setShowPassword(false);
  };

  const handleSaveInit = () => {
    if (isEditingEmail && !isValidEmail(editEmail.trim())) {
      showCustomAlert('error', 'Geçersiz Format', 'Lütfen geçerli bir e-posta adresi giriniz (örn: ornek@gmail.com).');
      return;
    }

    if (isEditingPassword && editPassword !== '********' && editPassword.trim() !== '') {
      setNewPasswordConfirmValue('');
      setShowNewPasswordConfirmObj(false);
      setShowNewPasswordConfirmModal(true);
    } else {
      setCurrentPassword('');
      setShowConfirmModal(true);
    }
  };

  const handleNewPasswordConfirmNext = () => {
    if (newPasswordConfirmValue !== editPassword) {
      showCustomAlert('error', 'Eşleşmeyen Şifre', 'Girdiğiniz yeni şifreler birbiriyle eşleşmiyor.');
      return;
    }

    setShowNewPasswordConfirmModal(false);
    setCurrentPassword('');
    setTimeout(() => setShowConfirmModal(true), Platform.OS === 'ios' ? 400 : 100);
  };

  const handleConfirmSave = async () => {
    if (!currentPassword.trim()) {
      showCustomAlert('error', 'Eksik Bilgi', 'Değişiklikleri kaydetmek için mevcut şifrenizi girmelisiniz.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        currentPassword: currentPassword,
        name: isEditingName ? editName : null,
        email: isEditingEmail ? editEmail : null,
        newPassword: isEditingPassword && editPassword !== '********' ? editPassword : null,
      };

      const response = await api.put('/auth/update-profile', payload);

      // Backend'den dönen yeni bilgileri context'e aktararak ekrandaki veriyi anında güncelliyoruz
      if (updateUser) {
        await updateUser({
          name: response.data?.name || user?.name,
          email: response.data?.email || user?.email,
          token: response.data?.token,
        });
      }

      setShowConfirmModal(false);
      closeEditModal();
      showCustomAlert('success', 'Başarılı!', 'Hesap bilgileriniz güvenle güncellendi.');

    } catch (error) {
      console.log('=== AXIOS HATA DETAYI ===');
      console.log('Status Code:', error.response?.status);
      console.log('Response Data:', error.response?.data);

      const errorMsg = error.response?.data?.message || `Hata Oluştu (Kod: ${error.response?.status || 'Ağ Hatası'})`;

      setShowConfirmModal(false);
      setTimeout(() => showCustomAlert('error', 'Hata', errorMsg), Platform.OS === 'ios' ? 400 : 100);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#1A1A2E', '#0F0F1A']} style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>{t.account}</Text>
          <TouchableOpacity style={styles.headerMenuBtn} onPress={() => setShowMenuDropdown(true)} activeOpacity={0.7}>
            <Ionicons name="ellipsis-vertical" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.profileCard}>
          <LinearGradient colors={['#7C3AED', '#4F46E5']} style={styles.avatar} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Text style={styles.avatarText}>{user?.name?.charAt(0).toUpperCase() || 'U'}</Text>
          </LinearGradient>
          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.profileName}>{user?.name || 'Kullanıcı'}</Text>
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={14} color={COLORS.accent} />
                <Text style={styles.verifiedText}>Aktif</Text>
              </View>
            </View>
            <Text style={styles.profileEmail}>{user?.email || ''}</Text>
          </View>
        </View>

        <View style={styles.metricsContainer}>
          <View style={styles.metricItem}>
            <Text style={styles.metricVal}>{activeCount}</Text>
            <Text style={styles.metricLbl}>{t.active}</Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricItem}>
            <Text style={styles.metricVal}>{Number(stats?.monthlyTotal || 0).toFixed(0)} ₺</Text>
            <Text style={styles.metricLbl}>{t.monthlyTotal}</Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricItem}>
            <Text style={[styles.metricVal, { color: COLORS.warning }]}>{trialCount}</Text>
            <Text style={styles.metricLbl}>{t.trial}</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>{t.language}</Text>
        <View style={styles.section}>
          <TouchableOpacity style={styles.languageRow} onPress={() => changeLanguage('tr')} activeOpacity={0.7}>
            <View style={styles.languageLeft}>
              <Text style={styles.flag}>🇹🇷</Text>
              <Text style={styles.languageName}>Türkçe</Text>
            </View>
            {language === 'tr' && <Ionicons name="checkmark-circle" size={22} color={COLORS.accent} />}
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity style={styles.languageRow} onPress={() => changeLanguage('en')} activeOpacity={0.7}>
            <View style={styles.languageLeft}>
              <Text style={styles.flag}>🇬🇧</Text>
              <Text style={styles.languageName}>English</Text>
            </View>
            {language === 'en' && <Ionicons name="checkmark-circle" size={22} color={COLORS.accent} />}
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionLabel}>Sistem & Güvenlik</Text>
        <View style={styles.section}>
          <View style={styles.infoRow}>
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.accent} />
            <Text style={styles.infoText}>JWT Kimlik Doğrulama</Text>
            <Text style={styles.infoBadge}>Güvenli</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Ionicons name="server-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.infoText}>PostgreSQL Veritabanı</Text>
            <Text style={styles.infoBadge}>Bağlı</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.infoText}>SubVault Sürümü</Text>
            <Text style={[styles.infoBadge, { color: COLORS.textSecondary }]}>v1.0.0</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={() => setShowLogoutModal(true)} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
          <Text style={styles.logoutText}>{t.logout}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* 3 NOKTA MENÜSÜ */}
      <Modal visible={showMenuDropdown} transparent animationType="fade" onRequestClose={() => setShowMenuDropdown(false)}>
        <TouchableOpacity style={styles.menuOverlay} activeOpacity={1} onPress={() => setShowMenuDropdown(false)}>
          <View style={styles.menuBox}>
            <TouchableOpacity style={styles.menuItem} onPress={openEditModal}>
              <Ionicons name="create-outline" size={20} color={COLORS.text} style={{ marginRight: 10 }} />
              <Text style={styles.menuItemText}>Hesabımı Düzenle</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* HESABIMI DÜZENLE FORM MODALI */}
      <Modal visible={showEditModal} transparent animationType="fade" onRequestClose={closeEditModal}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.editModalContent}>

            <View style={styles.editModalHeader}>
              <Text style={styles.editModalTitle}>Hesabımı Düzenle</Text>
              <TouchableOpacity onPress={closeEditModal}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* İSİM ALANI */}
            <Text style={styles.inputLabel}>İsim</Text>
            <View style={[styles.inputWrapper, isEditingName && styles.inputWrapperActive]}>
              <Ionicons name="person-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, !isEditingName && { color: COLORS.textSecondary }]}
                value={editName}
                onChangeText={setEditName}
                editable={isEditingName}
              />
              {isEditingName ? (
                <>
                  <TouchableOpacity onPress={handleSaveInit} style={styles.iconBtn}>
                    <Ionicons name="checkmark-circle" size={22} color={COLORS.accent} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={cancelEditName} style={styles.iconBtn}>
                    <Ionicons name="close" size={22} color={COLORS.danger} />
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity onPress={handleEditNameClick} style={styles.iconBtn}>
                  <Ionicons name="pencil" size={22} color={COLORS.primary} />
                </TouchableOpacity>
              )}
            </View>

            {/* E-POSTA ALANI */}
            <Text style={styles.inputLabel}>E-posta</Text>
            <View style={[styles.inputWrapper, isEditingEmail && styles.inputWrapperActive]}>
              <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, !isEditingEmail && { color: COLORS.textSecondary }]}
                value={!isEditingEmail && !showEmail ? getMaskedEmail(editEmail) : editEmail}
                onChangeText={setEditEmail}
                editable={isEditingEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              {!isEditingEmail && (
                <TouchableOpacity onPress={() => setShowEmail(!showEmail)} style={styles.iconBtn}>
                  <Ionicons name={showEmail ? 'eye-off' : 'eye'} size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
              )}
              {isEditingEmail ? (
                <>
                  <TouchableOpacity onPress={handleSaveInit} style={styles.iconBtn}>
                    <Ionicons name="checkmark-circle" size={22} color={COLORS.accent} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={cancelEditEmail} style={styles.iconBtn}>
                    <Ionicons name="close" size={22} color={COLORS.danger} />
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity onPress={handleEditEmailClick} style={styles.iconBtn}>
                  <Ionicons name="pencil" size={22} color={COLORS.primary} />
                </TouchableOpacity>
              )}
            </View>

            {/* ŞİFRE ALANI */}
            <Text style={styles.inputLabel}>Şifre</Text>
            <View style={[styles.inputWrapper, isEditingPassword && styles.inputWrapperActive]}>
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, !isEditingPassword && { color: COLORS.textSecondary }]}
                value={editPassword}
                onChangeText={setEditPassword}
                secureTextEntry={!isEditingPassword ? true : !showPassword}
                editable={isEditingPassword}
                placeholder="Yeni şifre girin..."
                placeholderTextColor={COLORS.textSecondary}
              />
              {isEditingPassword && (
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.iconBtn}>
                  <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
              )}
              {isEditingPassword ? (
                <>
                  <TouchableOpacity onPress={handleSaveInit} style={styles.iconBtn}>
                    <Ionicons name="checkmark-circle" size={22} color={COLORS.accent} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={cancelEditPassword} style={styles.iconBtn}>
                    <Ionicons name="close" size={22} color={COLORS.danger} />
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity onPress={handleEditPasswordClick} style={styles.iconBtn}>
                  <Ionicons name="pencil" size={22} color={COLORS.primary} />
                </TouchableOpacity>
              )}
            </View>

            {(isEditingName || isEditingEmail || isEditingPassword) && (
              <Text style={styles.helperText}>
                Güncellemeyi kaydetmek için yeşil onay (✓) butonuna basın.
              </Text>
            )}
          </View>
        </View>
      </Modal>

      {/* ARA ADIM: YENİ ŞİFRE TEKRAR MODALI */}
      <Modal visible={showNewPasswordConfirmModal} transparent animationType="fade" onRequestClose={() => setShowNewPasswordConfirmModal(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.confirmModalContent}>
            <View style={[styles.confirmIconBg, { backgroundColor: COLORS.primary + '22' }]}>
              <Ionicons name="lock-open-outline" size={36} color={COLORS.primary} />
            </View>
            <Text style={styles.modalTitle}>Yeni Şifreyi Doğrula</Text>
            <Text style={styles.modalDesc}>
              Lütfen az önce oluşturduğunuz yeni şifreyi onaylamak için tekrar girin.
            </Text>

            <View style={[styles.inputWrapper, { width: '100%', marginBottom: 20 }]}>
              <Ionicons name="key-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={newPasswordConfirmValue}
                onChangeText={setNewPasswordConfirmValue}
                secureTextEntry={!showNewPasswordConfirmObj}
                placeholder="Yeni şifre tekrar"
                placeholderTextColor={COLORS.textSecondary}
              />
              <TouchableOpacity onPress={() => setShowNewPasswordConfirmObj(!showNewPasswordConfirmObj)} style={styles.iconBtn}>
                <Ionicons name={showNewPasswordConfirmObj ? 'eye-off' : 'eye'} size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowNewPasswordConfirmModal(false)}>
                <Text style={styles.modalCancelText}>Geri</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalConfirmBtn, { backgroundColor: COLORS.primary }]} onPress={handleNewPasswordConfirmNext}>
                <Text style={styles.modalConfirmText}>Devam Et</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* SON ADIM: DEĞİŞİKLİKLERİ KAYDETMEK İÇİN MEVCUT ŞİFRE ONAYI */}
      <Modal visible={showConfirmModal} transparent animationType="fade" onRequestClose={() => setShowConfirmModal(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.confirmModalContent}>
            <View style={styles.confirmIconBg}>
              <Ionicons name="shield-checkmark-outline" size={36} color={COLORS.accent} />
            </View>
            <Text style={styles.modalTitle}>Kimliğinizi Doğrulayın</Text>
            <Text style={styles.modalDesc}>
              Değişiklikleri kaydetmek için lütfen şifrenizi girin.
            </Text>

            <View style={[styles.inputWrapper, { width: '100%', marginBottom: 20 }]}>
              <Ionicons name="key-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry={true}
                placeholder="Mevcut şifreniz"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowConfirmModal(false)} disabled={isSaving}>
                <Text style={styles.modalCancelText}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalConfirmBtn, { backgroundColor: COLORS.accent }]} onPress={handleConfirmSave} disabled={isSaving}>
                {isSaving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.modalConfirmText}>Onayla</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ÇIKIŞ ONAY MODALI */}
      <Modal visible={showLogoutModal} transparent animationType="fade" onRequestClose={() => setShowLogoutModal(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconBg}>
              <Ionicons name="log-out" size={28} color={COLORS.danger} />
            </View>
            <Text style={styles.modalTitle}>{t.logout}</Text>
            <Text style={styles.modalDesc}>
              {t.logoutConfirm || 'Hesabınızdan çıkış yapmak istediğinize emin misiniz?'}
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowLogoutModal(false)} activeOpacity={0.7}>
                <Text style={styles.modalCancelText}>{t.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirmBtn} onPress={async () => { setShowLogoutModal(false); await logout(); }} activeOpacity={0.8}>
                <Text style={styles.modalConfirmText}>{t.logout}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* UYARI MODALI EN ALTTA KALIYOR Kİ HEP EN ÖNDE ÇIKSIN */}
      <Modal visible={alertVisible} transparent={true} animationType="fade">
        <View style={styles.alertOverlay}>
          <View style={styles.alertContent}>
            <View style={[styles.alertIconBg, { backgroundColor: alertType === 'success' ? COLORS.accent + '18' : COLORS.danger + '18' }]}>
              <Ionicons
                name={alertType === 'success' ? "checkmark-circle" : "close-circle"}
                size={40}
                color={alertType === 'success' ? COLORS.accent : COLORS.danger}
              />
            </View>
            <Text style={styles.alertTitle}>{alertTitle}</Text>
            <Text style={styles.alertMessage}>{alertMessage}</Text>
            <TouchableOpacity
              style={[styles.alertBtn, { backgroundColor: alertType === 'success' ? COLORS.accent : COLORS.danger }]}
              onPress={() => setAlertVisible(false)}
            >
              <Text style={styles.alertBtnText}>Tamam</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingTop: 54, paddingBottom: 18, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { color: COLORS.text, fontSize: 24, fontWeight: '800' },
  headerMenuBtn: { padding: 4 },

  menuOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.2)', alignItems: 'flex-end', paddingTop: 60, paddingRight: 20 },
  menuBox: { backgroundColor: COLORS.card, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, padding: 8, minWidth: 180, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 10 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12 },
  menuItemText: { color: COLORS.text, fontSize: 15, fontWeight: '600' },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 110 },
  profileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: COLORS.border, marginBottom: 16 },
  avatar: { width: 56, height: 56, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  profileInfo: { marginLeft: 16, flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  profileName: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: COLORS.accent + '1A', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  verifiedText: { color: COLORS.accent, fontSize: 10, fontWeight: '700' },
  profileEmail: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  metricsContainer: { flexDirection: 'row', backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, paddingVertical: 14, marginBottom: 26, justifyContent: 'space-around', alignItems: 'center' },
  metricItem: { alignItems: 'center', flex: 1 },
  metricVal: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  metricLbl: { color: COLORS.textSecondary, fontSize: 11, marginTop: 4, fontWeight: '500' },
  metricDivider: { width: 1, height: 26, backgroundColor: COLORS.border },
  sectionLabel: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 10 },
  section: { backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, marginBottom: 24, overflow: 'hidden' },
  languageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 15 },
  languageLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flag: { fontSize: 22 },
  languageName: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  divider: { height: 1, backgroundColor: COLORS.border, marginHorizontal: 18 },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14 },
  infoText: { color: COLORS.textSecondary, fontSize: 14, marginLeft: 12, flex: 1 },
  infoBadge: { color: COLORS.accent, fontSize: 12, fontWeight: '600' },
  logoutButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.danger + '18', borderRadius: 16, paddingVertical: 16, borderWidth: 1, borderColor: COLORS.danger + '44', marginTop: 8 },
  logoutText: { color: COLORS.danger, fontSize: 15, fontWeight: '700' },

  modalOverlayCenter: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.75)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  editModalContent: { width: '100%', backgroundColor: COLORS.card, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: COLORS.border },
  editModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  editModalTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  inputLabel: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8, marginTop: 12 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 14, height: 52 },
  inputWrapperActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary + '11' },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.text, fontSize: 15 },
  iconBtn: { padding: 6, marginLeft: 4 },
  helperText: { color: COLORS.accent, fontSize: 12, marginTop: 10, fontStyle: 'italic', textAlign: 'center' },

  modalCard: { width: '100%', maxWidth: 340, backgroundColor: COLORS.card, borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  confirmModalContent: { width: '100%', maxWidth: 340, backgroundColor: COLORS.card, borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  modalIconBg: { width: 60, height: 60, borderRadius: 18, backgroundColor: COLORS.danger + '22', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  confirmIconBg: { width: 60, height: 60, borderRadius: 18, backgroundColor: COLORS.accent + '22', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginBottom: 8 },
  modalDesc: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  modalButtons: { flexDirection: 'row', gap: 12, width: '100%' },
  modalCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: COLORS.border, alignItems: 'center' },
  modalCancelText: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  modalConfirmBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: COLORS.danger, alignItems: 'center' },
  modalConfirmText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },

  alertOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  alertContent: { backgroundColor: COLORS.card, borderRadius: 20, padding: 24, width: '100%', maxWidth: 340, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, zIndex: 9999 },
  alertIconBg: { marginBottom: 16, padding: 16, borderRadius: 50 },
  alertTitle: { color: COLORS.text, fontSize: 20, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' },
  alertMessage: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  alertBtn: { height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', width: '100%' },
  alertBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});