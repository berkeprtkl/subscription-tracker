import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Dil Metinleri ─────────────────────────────────────────────────────────────
export const translations = {
  tr: {
    // Auth Ekranları
    login: 'Giriş Yap',
    register: 'Kayıt Ol',
    email: 'E-posta',
    password: 'Şifre',
    name: 'İsim',
    loginButton: 'Giriş Yap',
    registerButton: 'Kayıt Ol',
    noAccount: 'Hesabın yok mu? Kayıt Ol',
    hasAccount: 'Zaten hesabın var mı? Giriş Yap',

    // Dashboard
    dashboard: 'Ana Sayfa',
    subscriptions: 'Abonelikler',
    statistics: 'İstatistik',
    account: 'Hesabım',
    monthlyTotal: 'Aylık Toplam',
    upcomingPayments: 'Yaklaşan Ödemeler',
    noSubscriptions: 'Henüz abonelik eklenmedi',
    addFirst: 'İlk aboneliğini ekle!',
    addTrialFirst: 'Deneme sürümü ekle!',
    daysLeft: 'gün kaldı',
    trialEnding: 'Deneme Bitiyor',
    today: 'Bugün',
    tomorrow: 'Yarın',
    searchPlaceholder: 'Abonelik ara...',
    all: 'Tümü',
    active: 'Aktif',
    trial: 'Deneme',
    quickAdd: 'Yeni Ekle',
    addNew: '+ Abonelik Ekle',
    back: 'Geri',
    selectDate: 'Tarih seçin',

    // Ekle Formu
    addSubscription: 'Abonelik Ekle',
    platformName: 'Platform Adı',
    price: 'Fiyat',
    currency: 'Para Birimi',
    billingCycle: 'Faturalama Döngüsü',
    monthly: 'Aylık',
    yearly: 'Yıllık',
    nextBillingDate: 'Sonraki Ödeme Tarihi',
    isTrial: 'Deneme Sürümü',
    trialEndDate: 'Deneme Bitiş Tarihi',
    category: 'Kategori',
    save: 'Kaydet',
    cancel: 'İptal',

    // Kategoriler
    categories: {
      Streaming: 'Yayın',
      Music: 'Müzik',
      Productivity: 'Verimlilik',
      Gaming: 'Oyun',
      Cloud: 'Bulut',
      Other: 'Diğer',
    },

    // İstatistikler
    categoryBreakdown: 'Kategori Dağılımı',
    noData: 'Gösterilecek veri yok',

    // Genel
    logout: 'Çıkış Yap',
    logoutConfirm: 'Çıkış yapmak istediğinize emin misiniz?',
    error: 'Hata',
    success: 'Başarılı',
    loading: 'Yükleniyor...',
    delete: 'Sil',
    edit: 'Düzenle',
    confirm: 'Onayla',
    deleteConfirm: 'Bu aboneliği silmek istediğine emin misin?',
    language: 'Dil',
  },

  en: {
    // Auth Screens
    login: 'Login',
    register: 'Register',
    email: 'Email',
    password: 'Password',
    name: 'Name',
    loginButton: 'Sign In',
    registerButton: 'Create Account',
    noAccount: "Don't have an account? Sign Up",
    hasAccount: 'Already have an account? Sign In',

    // Dashboard
    dashboard: 'Home',
    subscriptions: 'Subscriptions',
    statistics: 'Statistics',
    account: 'Account',
    monthlyTotal: 'Monthly Total',
    upcomingPayments: 'Upcoming Payments',
    noSubscriptions: 'No subscriptions added yet',
    addFirst: 'Add your first subscription!',
    addTrialFirst: 'Add a free trial!',
    daysLeft: 'days left',
    trialEnding: 'Trial Ending',
    today: 'Today',
    tomorrow: 'Tomorrow',
    searchPlaceholder: 'Search subscriptions...',
    all: 'All',
    active: 'Active',
    trial: 'Trial',
    quickAdd: 'Add New',
    addNew: '+ Add Subscription',
    back: 'Back',
    selectDate: 'Select date',

    // Add Form
    addSubscription: 'Add Subscription',
    platformName: 'Platform Name',
    price: 'Price',
    currency: 'Currency',
    billingCycle: 'Billing Cycle',
    monthly: 'Monthly',
    yearly: 'Yearly',
    nextBillingDate: 'Next Billing Date',
    isTrial: 'Free Trial',
    trialEndDate: 'Trial End Date',
    category: 'Category',
    save: 'Save',
    cancel: 'Cancel',

    // Categories
    categories: {
      Streaming: 'Streaming',
      Music: 'Music',
      Productivity: 'Productivity',
      Gaming: 'Gaming',
      Cloud: 'Cloud',
      Other: 'Other',
    },

    // Statistics
    categoryBreakdown: 'Category Breakdown',
    noData: 'No data to display',

    // General
    logout: 'Logout',
    logoutConfirm: 'Are you sure you want to log out?',
    error: 'Error',
    success: 'Success',
    loading: 'Loading...',
    delete: 'Delete',
    edit: 'Edit',
    confirm: 'Confirm',
    deleteConfirm: 'Are you sure you want to delete this subscription?',
    language: 'Language',
  },
};

// ─── Context Oluşturma ─────────────────────────────────────────────────────────
const LanguageContext = createContext(null);

/**
 * LanguageProvider: Seçili dili ve çeviri fonksiyonunu tüm uygulamaya sağlar.
 * Seçim AsyncStorage'de kalıcı olarak saklanır.
 */
export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState('tr'); // Varsayılan: Türkçe

  useEffect(() => {
    const loadLanguage = async () => {
      const savedLang = await AsyncStorage.getItem('app_language');
      if (savedLang) setLanguage(savedLang);
    };
    loadLanguage();
  }, []);

  const changeLanguage = async (lang) => {
    setLanguage(lang);
    await AsyncStorage.setItem('app_language', lang);
  };

  const t = translations[language];

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

/**
 * useLanguage hook: LanguageContext'e kolay erişim sağlar.
 * Kullanım: const { t, language, changeLanguage } = useLanguage();
 */
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage, LanguageProvider içinde kullanılmalıdır');
  }
  return context;
}
