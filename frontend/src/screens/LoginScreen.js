import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator,
  ScrollView, Modal
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';

const COLORS = {
  background: '#0F0F1A',
  card: '#1A1A2E',
  primary: '#7C3AED',
  primaryLight: '#9D5AF5',
  accent: '#06D6A0',
  text: '#FFFFFF',
  textSecondary: '#8892A4',
  inputBg: '#252540',
  border: '#3A3A5C',
  error: '#FF6B6B',
};

// E-posta doğrulama fonksiyonu
const isValidEmail = (email) => {
  const regex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
  if (!regex.test(email)) return false;
  // Sık yapılan yazım hatalarını engelleme (örn: gmal.com)
  if (email.includes('@gmal.') || email.includes('@gamil.')) return false;
  return true;
};

export default function LoginScreen({ navigation }) {
  const { t } = useLanguage();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Şifremi Unuttum State'leri
  const [forgotPasswordVisible, setForgotPasswordVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  // Estetik Uyarı (Alert) Modalları İçin State'ler
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertType, setAlertType] = useState('success'); // 'success' veya 'error'
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');

  const showCustomAlert = (type, title, message) => {
    setAlertType(type);
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      showCustomAlert('error', 'Eksik Bilgi', 'Lütfen tüm alanları doldurun.');
      return;
    }

    if (!isValidEmail(email.trim())) {
      showCustomAlert('error', 'Geçersiz E-posta', 'Lütfen geçerli bir e-posta adresi giriniz (örn: ornek@gmail.com).');
      return;
    }

    setIsLoading(true);
    try {
      await login(email.trim(), password);
    } catch (error) {
      const message = error.response?.data?.message || 'Giriş başarısız. Bilgilerinizi kontrol edin.';
      showCustomAlert('error', 'Hata', message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail.trim()) {
      showCustomAlert('error', 'Eksik Bilgi', 'Lütfen e-posta adresinizi giriniz.');
      return;
    }

    if (!isValidEmail(resetEmail.trim())) {
      showCustomAlert('error', 'Geçersiz Format', 'Lütfen geçerli bir e-posta formatı giriniz (örn: ornek@gmail.com).');
      return;
    }

    setIsResetting(true);

    try {
      // Backend'e isteği atıyoruz
      await api.post('/auth/forgot-password', { email: resetEmail.trim() });

      // Güvenlik Standartı: İşlem başarılı da olsa, mail veritabanında olmasa da aynı mesajı gösteriyoruz.
      setForgotPasswordVisible(false);
      setResetEmail('');
      showCustomAlert('success', 'Bilgilendirme', 'Eğer sistemimizde bu e-posta adresi kayıtlıysa, şifre sıfırlama bağlantısı gönderilmiştir.');

    } catch (error) {
      // Sadece sunucu çöktüyse veya internet koptuysa bu hatayı göster
      setForgotPasswordVisible(false);
      showCustomAlert('error', 'Bağlantı Hatası', 'Sunucuya ulaşılamadı veya bir hata oluştu. Lütfen daha sonra tekrar deneyin.');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* ─── Şifremi Unuttum Modalı ─── */}
      <Modal visible={forgotPasswordVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={[styles.modalIconContainer, { backgroundColor: COLORS.primary + '18' }]}>
              <Ionicons name="mail-unread-outline" size={36} color={COLORS.primary} />
            </View>
            <Text style={styles.modalTitle}>Şifremi Unuttum</Text>
            <Text style={styles.modalMessage}>
              Kayıtlı e-posta adresinizi girin, size bir şifre sıfırlama bağlantısı gönderelim.
            </Text>

            <View style={[styles.inputWrapper, { width: '100%', marginBottom: 20 }]}>
              <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="E-posta adresiniz"
                placeholderTextColor={COLORS.textSecondary}
                value={resetEmail}
                onChangeText={setResetEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalCancelButton]}
                onPress={() => {
                  setForgotPasswordVisible(false);
                  setResetEmail('');
                }}
                disabled={isResetting}
              >
                <Text style={styles.modalCancelText}>İptal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.modalConfirmButton]}
                onPress={handleForgotPassword}
                disabled={isResetting}
              >
                {isResetting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalConfirmText}>Gönder</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ─── Estetik Uyarı (Alert) Modalı ─── */}
      <Modal visible={alertVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={[
              styles.modalIconContainer,
              { backgroundColor: alertType === 'success' ? COLORS.accent + '18' : COLORS.error + '18' }
            ]}>
              <Ionicons
                name={alertType === 'success' ? "checkmark-circle" : "close-circle"}
                size={40}
                color={alertType === 'success' ? COLORS.accent : COLORS.error}
              />
            </View>
            <Text style={styles.modalTitle}>{alertTitle}</Text>
            <Text style={styles.modalMessage}>{alertMessage}</Text>
            <TouchableOpacity
              style={[
                styles.alertButton,
                { backgroundColor: alertType === 'success' ? COLORS.accent : COLORS.error }
              ]}
              onPress={() => setAlertVisible(false)}
            >
              <Text style={styles.alertButtonText}>Tamam</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ─── Logo / Başlık ─── */}
        <View style={styles.header}>
          <LinearGradient
            colors={['#7C3AED', '#4F46E5']}
            style={styles.logoContainer}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Ionicons name="shield-checkmark" size={40} color="#FFFFFF" />
          </LinearGradient>
          <Text style={styles.appName}>SubVault</Text>
          <Text style={styles.tagline}>Aboneliklerini akıllıca yönet</Text>
        </View>

        {/* ─── Form Kartı ─── */}
        <View style={styles.card}>
          <Text style={styles.title}>{t.login}</Text>

          {/* Email */}
          <View style={styles.inputWrapper}>
            <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder={t.email}
              placeholderTextColor={COLORS.textSecondary}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          {/* Şifre */}
          <View style={styles.inputWrapper}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder={t.password}
              placeholderTextColor={COLORS.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={COLORS.textSecondary}
              />
            </TouchableOpacity>
          </View>

          {/* Şifremi Unuttum Linki */}
          <TouchableOpacity
            style={styles.forgotPasswordContainer}
            onPress={() => setForgotPasswordVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.forgotPasswordText}>Şifremi unuttum?</Text>
          </TouchableOpacity>

          {/* Giriş Butonu */}
          <TouchableOpacity
            style={styles.buttonContainer}
            onPress={handleLogin}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#7C3AED', '#4F46E5']}
              style={styles.button}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>{t.loginButton}</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Kayıt Ol Linki */}
          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => navigation.navigate('Register')}
          >
            <Text style={styles.linkText}>{t.noAccount}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 40 },
  header: { alignItems: 'center', marginBottom: 40 },
  logoContainer: { width: 80, height: 80, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 16, shadowColor: '#7C3AED', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 12 },
  appName: { fontSize: 32, fontWeight: '800', color: COLORS.text, letterSpacing: 1 },
  tagline: { fontSize: 14, color: COLORS.textSecondary, marginTop: 6 },
  card: { backgroundColor: COLORS.card, borderRadius: 24, padding: 28, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.text, marginBottom: 24 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 14, paddingHorizontal: 14, height: 52 },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.text, fontSize: 15 },
  eyeIcon: { padding: 4 },
  forgotPasswordContainer: { alignSelf: 'flex-end', marginBottom: 20, marginTop: -4 },
  forgotPasswordText: { color: COLORS.primaryLight, fontSize: 13, fontWeight: '600' },
  buttonContainer: { borderRadius: 14, overflow: 'hidden', shadowColor: '#7C3AED', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  button: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  linkButton: { marginTop: 20, alignItems: 'center' },
  linkText: { color: COLORS.primary, fontSize: 14, fontWeight: '500' },

  // Ortak Modal Stilleri
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  modalContent: { backgroundColor: COLORS.card, borderRadius: 20, padding: 24, width: '100%', maxWidth: 340, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 10 },
  modalIconContainer: { marginBottom: 16, padding: 16, borderRadius: 50 },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' },
  modalMessage: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  modalButtonRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: 12 },
  modalButton: { flex: 1, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  modalCancelButton: { backgroundColor: COLORS.inputBg, borderColor: COLORS.border },
  modalCancelText: { color: COLORS.textSecondary, fontSize: 15, fontWeight: '600' },
  modalConfirmButton: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  modalConfirmText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },

  // Custom Alert Butonu
  alertButton: { height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', width: '100%', marginTop: 10 },
  alertButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});