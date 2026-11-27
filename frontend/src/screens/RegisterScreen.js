import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator,
  ScrollView, Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const COLORS = {
  background: '#0F0F1A',
  card: '#1A1A2E',
  primary: '#7C3AED',
  accent: '#06D6A0',
  text: '#FFFFFF',
  textSecondary: '#8892A4',
  inputBg: '#252540',
  border: '#3A3A5C',
  danger: '#EF4444',
};

// E-posta format doğrulama
const isValidEmail = (email) => {
  const regex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
  if (!regex.test(email)) return false;
  if (email.includes('@gmal.') || email.includes('@gamil.')) return false;
  return true;
};

export default function RegisterScreen({ navigation }) {
  const { t } = useLanguage();
  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // ─── Estetik Özel Hata / Uyarı Modalı State'leri ───
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertType, setAlertType] = useState('error'); // 'error' | 'success'

  const displayAlert = (title, message, type = 'error') => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertType(type);
    setAlertVisible(true);
  };

  const handleRegister = async () => {
    // 1. Boş Alan Kontrolü
    if (!name.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) {
      displayAlert(t.error || 'Hata', 'Lütfen tüm alanları doldurun.');
      return;
    }

    // 2. E-Posta Format Kontrolü
    if (!isValidEmail(email.trim())) {
      displayAlert(t.error || 'Hata', 'Lütfen geçerli bir e-posta adresi girin (örn: ornek@gmail.com).');
      return;
    }

    // 3. Şifre Uzunluk Kontrolü
    if (password.length < 6) {
      displayAlert(t.error || 'Hata', 'Şifre en az 6 karakter olmalıdır.');
      return;
    }

    // 4. Şifre Eşleşme Kontrolü
    if (password !== confirmPassword) {
      displayAlert(t.error || 'Hata', 'Girdiğiniz şifreler birbiriyle eşleşmiyor.');
      return;
    }

    setIsLoading(true);
    try {
      await register(name.trim(), email.trim(), password);
    } catch (error) {
      console.log('=== REGISTER ERROR ===', error.response?.data);

      let customMessage = 'Kayıt başarısız. Lütfen tekrar deneyin.';
      const serverMsg = error.response?.data?.message || error.message;

      if (serverMsg) {
        if (
          serverMsg.includes('zaten kullanılıyor') ||
          serverMsg.includes('already exists') ||
          serverMsg.toLowerCase().includes('email') ||
          serverMsg.toLowerCase().includes('e-posta')
        ) {
          customMessage = 'Bu e-posta adresiyle zaten kayıtlı bir hesap bulunmaktadır. Lütfen giriş yapın veya farklı bir e-posta adresi deneyin.';
        } else {
          customMessage = serverMsg;
        }
      }

      displayAlert(t.error || 'Kayıt Başarısız', customMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* ─── Başlık ─── */}
        <View style={styles.header}>
          <LinearGradient
            colors={['#06D6A0', '#059669']}
            style={styles.logoContainer}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Ionicons name="person-add" size={36} color="#FFFFFF" />
          </LinearGradient>
          <Text style={styles.appName}>SubVault</Text>
          <Text style={styles.tagline}>Hesap oluştur, takibe başla</Text>
        </View>

        {/* ─── Form Kartı ─── */}
        <View style={styles.card}>
          <Text style={styles.title}>{t.register}</Text>

          {/* İsim */}
          <View style={styles.inputWrapper}>
            <Ionicons name="person-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder={t.name || "Ad Soyad"}
              placeholderTextColor={COLORS.textSecondary}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />
          </View>

          {/* Email */}
          <View style={styles.inputWrapper}>
            <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder={t.email || "E-Posta Adresi"}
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
              placeholder={t.password || "Şifre"}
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

          {/* Şifre Tekrarı */}
          <View style={styles.inputWrapper}>
            <Ionicons name="key-outline" size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Şifre Tekrarı"
              placeholderTextColor={COLORS.textSecondary}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPassword}
            />
            <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeIcon}>
              <Ionicons
                name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={COLORS.textSecondary}
              />
            </TouchableOpacity>
          </View>

          {/* Kayıt Butonu */}
          <TouchableOpacity
            style={styles.buttonContainer}
            onPress={handleRegister}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#06D6A0', '#059669']}
              style={styles.button}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>{t.registerButton || "Kayıt Ol"}</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Giriş Yap Linki */}
          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.linkText}>{t.hasAccount || "Zaten hesabınız var mı?"}</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>

      {/* ─── Estetik Özel Uyarı Modalı ─── */}
      <Modal visible={alertVisible} transparent animationType="fade" onRequestClose={() => setAlertVisible(false)}>
        <View style={styles.alertOverlay}>
          <View style={styles.alertCard}>
            <View style={[
              styles.alertIconCircle,
              { backgroundColor: alertType === 'success' ? 'rgba(6, 214, 160, 0.15)' : 'rgba(239, 68, 68, 0.15)' }
            ]}>
              <Ionicons
                name={alertType === 'success' ? 'checkmark-circle' : 'alert-circle'}
                size={38}
                color={alertType === 'success' ? COLORS.accent : COLORS.danger}
              />
            </View>

            <Text style={styles.alertTitle}>{alertTitle}</Text>
            <Text style={styles.alertMessage}>{alertMessage}</Text>

            <TouchableOpacity
              style={[
                styles.alertButton,
                { backgroundColor: alertType === 'success' ? COLORS.accent : COLORS.danger }
              ]}
              onPress={() => setAlertVisible(false)}
            >
              <Text style={styles.alertButtonText}>Tamam</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: {
    flexGrow: 1, justifyContent: 'center',
    paddingHorizontal: 24, paddingVertical: 40,
  },
  header: { alignItems: 'center', marginBottom: 32 },
  logoContainer: {
    width: 80, height: 80, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
    shadowColor: '#06D6A0', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5, shadowRadius: 16, elevation: 12,
  },
  appName: { fontSize: 32, fontWeight: '800', color: COLORS.text, letterSpacing: 1 },
  tagline: { fontSize: 14, color: COLORS.textSecondary, marginTop: 6 },
  card: {
    backgroundColor: COLORS.card, borderRadius: 24, padding: 28,
    borderWidth: 1, borderColor: COLORS.border,
  },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.text, marginBottom: 24 },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg,
    borderRadius: 14, borderWidth: 1, borderColor: COLORS.border,
    marginBottom: 14, paddingHorizontal: 14, height: 52,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.text, fontSize: 15 },
  eyeIcon: { padding: 4 },
  buttonContainer: {
    borderRadius: 14, overflow: 'hidden', marginTop: 10,
    shadowColor: '#06D6A0', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
  },
  button: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  linkButton: { marginTop: 20, alignItems: 'center' },
  linkText: { color: COLORS.accent, fontSize: 14, fontWeight: '500' },

  // Estetik Modal Stilleri
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  alertCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  alertIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  alertTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  alertMessage: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  alertButton: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
});