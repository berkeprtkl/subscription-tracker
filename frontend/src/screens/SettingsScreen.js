import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Alert,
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
  border: '#2A2A3E',
  danger: '#EF4444',
};

export default function SettingsScreen() {
  const { user, logout } = useAuth();
  const { t, language, changeLanguage } = useLanguage();

  const handleLogout = () => {
    Alert.alert(t.logout, 'Çıkış yapmak istediğine emin misin?', [
      { text: t.cancel, style: 'cancel' },
      { text: t.logout, style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* ─── Header ─── */}
      <LinearGradient
        colors={['#1A1A2E', '#0F0F1A']}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>{t.language} & Ayarlar</Text>
      </LinearGradient>

      <View style={styles.content}>
        {/* ─── Kullanıcı Profil Kartı ─── */}
        <View style={styles.profileCard}>
          <LinearGradient
            colors={['#7C3AED', '#4F46E5']}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>
              {user?.name?.charAt(0).toUpperCase()}
            </Text>
          </LinearGradient>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user?.name}</Text>
            <Text style={styles.profileEmail}>{user?.email}</Text>
          </View>
        </View>

        {/* ─── Dil Seçimi ─── */}
        <Text style={styles.sectionLabel}>{t.language}</Text>
        <View style={styles.section}>
          {/* Türkçe */}
          <TouchableOpacity
            style={styles.languageRow}
            onPress={() => changeLanguage('tr')}
          >
            <View style={styles.languageLeft}>
              <Text style={styles.flag}>🇹🇷</Text>
              <Text style={styles.languageName}>Türkçe</Text>
            </View>
            {language === 'tr' && (
              <Ionicons name="checkmark-circle" size={22} color={COLORS.accent} />
            )}
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* English */}
          <TouchableOpacity
            style={styles.languageRow}
            onPress={() => changeLanguage('en')}
          >
            <View style={styles.languageLeft}>
              <Text style={styles.flag}>🇬🇧</Text>
              <Text style={styles.languageName}>English</Text>
            </View>
            {language === 'en' && (
              <Ionicons name="checkmark-circle" size={22} color={COLORS.accent} />
            )}
          </TouchableOpacity>
        </View>

        {/* ─── Uygulama Bilgisi ─── */}
        <Text style={styles.sectionLabel}>Uygulama</Text>
        <View style={styles.section}>
          <View style={styles.infoRow}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.infoText}>SubVault v1.0.0</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Ionicons name="shield-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.infoText}>JWT Güvenlik Aktif</Text>
          </View>
        </View>

        {/* ─── Çıkış Butonu ─── */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
          <Text style={styles.logoutText}>{t.logout}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingTop: 60, paddingBottom: 20, paddingHorizontal: 20 },
  headerTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  profileCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.card, borderRadius: 20,
    padding: 18, marginBottom: 28,
    borderWidth: 1, borderColor: COLORS.border,
  },
  avatar: {
    width: 52, height: 52, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  profileInfo: { marginLeft: 14 },
  profileName: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  profileEmail: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  sectionLabel: {
    color: COLORS.textSecondary, fontSize: 11, fontWeight: '700',
    letterSpacing: 1, textTransform: 'uppercase', marginBottom: 10,
  },
  section: {
    backgroundColor: COLORS.card, borderRadius: 16,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: 24,
    overflow: 'hidden',
  },
  languageRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingVertical: 16,
  },
  languageLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flag: { fontSize: 22 },
  languageName: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  divider: { height: 1, backgroundColor: COLORS.border, marginHorizontal: 18 },
  infoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 18, paddingVertical: 14,
  },
  infoText: { color: COLORS.textSecondary, fontSize: 14 },
  logoutButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, backgroundColor: COLORS.card, borderRadius: 16,
    paddingVertical: 16, borderWidth: 1, borderColor: COLORS.danger + '44',
    marginTop: 'auto', marginBottom: 12,
  },
  logoutText: { color: COLORS.danger, fontSize: 15, fontWeight: '700' },
});
