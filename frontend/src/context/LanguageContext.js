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
    confirmPassword: 'Şifre Tekrarı',
    name: 'İsim',
    loginButton: 'Giriş Yap',
    registerButton: 'Kayıt Ol',
    noAccount: 'Hesabın yok mu? Kayıt Ol',
    hasAccount: 'Zaten hesabın var mı? Giriş Yap',
    taglineLogin: 'Aboneliklerini akıllıca yönet',
    taglineRegister: 'Hesap oluştur, takibe başla',
    forgotPasswordLink: 'Şifremi unuttum?',
    forgotPasswordTitle: 'Şifremi Unuttum',
    forgotPasswordDesc: 'Kayıtlı e-posta adresinizi girin, size bir şifre sıfırlama bağlantısı gönderelim.',
    yourEmailPlaceholder: 'E-posta adresiniz',
    send: 'Gönder',
    ok: 'Tamam',
    infoTitle: 'Bilgilendirme',
    forgotPasswordSimulatedMsg: 'Eğer sistemimizde bu e-posta adresi kayıtlıysa, şifre sıfırlama bağlantısı gönderilmiştir.',
    missingInfoTitle: 'Eksik Bilgi',
    fillAllFieldsMsg: 'Lütfen tüm alanları doldurun.',
    invalidEmailTitle: 'Geçersiz E-posta',
    invalidEmailMsg: 'Lütfen geçerli bir e-posta adresi giriniz (örn: ornek@gmail.com).',
    passwordMinMsg: 'Şifre en az 8 karakter olmalıdır.',
    passwordMismatchTitle: 'Eşleşmeyen Şifre',
    passwordMismatchMsg: 'Girdiğiniz şifreler birbiriyle eşleşmiyor.',
    loginFailedMsg: 'Giriş başarısız. Bilgilerinizi kontrol edin.',
    registerFailedMsg: 'Kayıt başarısız. Lütfen tekrar deneyin.',
    emailAlreadyUsedMsg: 'Bu e-posta adresiyle zaten kayıtlı bir hesap bulunmaktadır. Lütfen giriş yapın veya farklı bir e-posta adresi deneyin.',
    connectionErrorTitle: 'Bağlantı Hatası',
    connectionErrorMsg: 'Sunucuya ulaşılamadı veya bir hata oluştu. Lütfen daha sonra tekrar deneyin.',

    // Dashboard & Abonelikler
    dashboard: 'Ana Sayfa',
    subscriptions: 'Abonelikler',
    statistics: 'İstatistik',
    account: 'Hesabım',
    greetingHello: '👋 Merhaba',
    defaultUser: 'Kullanıcı',
    monthlyTotal: 'Aylık Toplam',
    upcomingPayments: 'Yaklaşan Ödemeler',
    seeAll: 'Tümünü Gör',
    totalSubscriptionsCount: 'toplam abonelik',
    noSubscriptions: 'Henüz abonelik eklenmedi',
    noSearchResults: 'Arama sonucu bulunamadı',
    tryDifferentSearch: 'Farklı bir arama terimi deneyin',
    emptySubDesc: 'Aboneliklerini ekleyerek aylık harcamalarını ve ödeme günlerini anında takip et.',
    addFirst: 'İlk aboneliğini ekle!',
    addTrialFirst: 'Deneme sürümü ekle!',
    daysLeft: 'gün kaldı',
    trialEnding: 'Deneme Bitiyor',
    trialReminderBannerTitle: '🔔 Deneme Süresi Hatırlatıcısı (Simülasyon)',
    trialReminderBannerDesc: 'deneme aboneliğinizin bitmesine az kaldı. Otomatik hatırlatma bildirimi oluşturuldu.',
    today: 'Bugün',
    tomorrow: 'Yarın',
    overdue: 'Geçti',
    plus7Days: '+7 Gün',
    plus1Month: '+1 Ay',
    plus1Year: '+1 Yıl',
    days3: '3 Gün',
    days7: '7 Gün',
    days14: '14 Gün',
    days30: '30 Gün',
    searchPlaceholder: 'Abonelik ara...',
    all: 'Tümü',
    active: 'Aktif',
    trial: 'Deneme',
    quickAdd: 'Yeni Ekle',
    addNew: '+ Abonelik Ekle',
    back: 'Geri',
    selectDate: 'Tarih seçin',

    // Ekle / Düzenle Formu
    addSubscription: 'Abonelik Ekle',
    editSubscriptionTitle: 'Aboneliği Düzenle',
    updateSubscriptionBtn: 'Güncelle',
    confirmUpdateTitle: 'Aboneliği Güncelle',
    confirmUpdateMsg: 'Aboneliğinizi güncellemek istediğinizden emin misiniz?',
    deleteSubscriptionTitle: 'Aboneliği Sil',
    platformName: 'Platform Adı',
    price: 'Fiyat',
    currency: 'Para Birimi',
    billingCycle: 'Faturalama Döngüsü',
    monthly: 'Aylık',
    yearly: 'Yıllık',
    nextBillingDate: 'Sonraki Ödeme Tarihi',
    isTrial: 'Deneme Sürümü',
    trialActiveSub: 'Deneme süresi aktif',
    trialInactiveSub: 'Ücretsiz deneme değil',
    trialEndDate: 'Deneme Bitiş Tarihi',
    category: 'Kategori',
    save: 'Kaydet',
    cancel: 'İptal',
    enterPlatformMsg: 'Lütfen platform adını giriniz.',
    enterValidPriceMsg: 'Lütfen geçerli bir fiyat giriniz.',
    selectTrialEndMsg: 'Deneme sürümü için lütfen bitiş tarihini seçiniz.',
    subAddedSuccessMsg: 'Abonelik başarıyla eklendi.',
    subAddErrorMsg: 'Abonelik eklenirken hata oluştu.',
    subUpdateErrorMsg: 'Güncelleme işlemi başarısız.',
    subDeleteErrorMsg: 'Silme işlemi başarısız.',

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
    detailsHeader: 'Detay',
    noData: 'Gösterilecek veri yok',
    currencyBreakdownLabel: 'Döviz Kırılımı',
    yearlyProjectionLabel: 'Yıllık Tahmini Toplam',
    activeExchangeRatesLabel: 'Aktif Kur Bilgisi',
    perMonthShort: '/ay',
    approxTryEquivalent: 'Yaklaşık TL Karşılığı',

    // Hesabım & Ayarlar
    editAccountMenu: 'Hesabımı Düzenle',
    systemAndSecurity: 'Sistem & Güvenlik',
    jwtAuthLabel: 'JWT Kimlik Doğrulama',
    secureBadge: 'Güvenli',
    appVersionLabel: 'Uygulama Sürümü',
    newPasswordPlaceholder: 'Yeni şifre girin...',
    pressGreenCheckHint: 'Güncellemeyi kaydetmek için yeşil onay (✓) butonuna basın.',
    verifyNewPasswordTitle: 'Yeni Şifreyi Doğrula',
    verifyNewPasswordDesc: 'Hata yapmamak için lütfen belirlediğiniz yeni şifreyi tekrar giriniz.',
    repeatNewPasswordPh: 'Yeni şifrenizi tekrar girin',
    continueBtn: 'Devam Et',
    securityConfirmTitle: 'Güvenlik Onayı',
    securityConfirmDesc: 'Değişiklikleri kaydetmek için lütfen mevcut şifrenizi giriniz.',
    currentPasswordPh: 'Mevcut Şifreniz',
    enterCurrentPasswordMsg: 'Değişiklikleri kaydetmek için mevcut şifrenizi girmelisiniz.',
    profileUpdatedMsg: 'Hesap bilgileriniz güvenle güncellendi.',

    // Genel
    logout: 'Çıkış Yap',
    logoutConfirm: 'Çıkış yapmak istediğinize emin misiniz?',
    error: 'Hata',
    success: 'Başarılı!',
    loading: 'Yükleniyor...',
    delete: 'Sil',
    edit: 'Düzenle',
    confirm: 'Onayla',
    deleteConfirm: 'aboneliğinizi silmek istediğinize emin misiniz?',
    language: 'Dil',
  },

  en: {
    // Auth Screens
    login: 'Login',
    register: 'Register',
    email: 'Email',
    password: 'Password',
    confirmPassword: 'Confirm Password',
    name: 'Name',
    loginButton: 'Sign In',
    registerButton: 'Create Account',
    noAccount: "Don't have an account? Sign Up",
    hasAccount: 'Already have an account? Sign In',
    taglineLogin: 'Manage your subscriptions smartly',
    taglineRegister: 'Create an account, start tracking',
    forgotPasswordLink: 'Forgot password?',
    forgotPasswordTitle: 'Forgot Password',
    forgotPasswordDesc: 'Enter your registered email address and we will send you a password reset link.',
    yourEmailPlaceholder: 'Your email address',
    send: 'Send',
    ok: 'OK',
    infoTitle: 'Information',
    forgotPasswordSimulatedMsg: 'If this email address is registered in our system, a password reset link has been sent.',
    missingInfoTitle: 'Missing Information',
    fillAllFieldsMsg: 'Please fill in all fields.',
    invalidEmailTitle: 'Invalid Email',
    invalidEmailMsg: 'Please enter a valid email address (e.g., example@gmail.com).',
    passwordMinMsg: 'Password must be at least 8 characters long.',
    passwordMismatchTitle: 'Password Mismatch',
    passwordMismatchMsg: 'The passwords you entered do not match.',
    loginFailedMsg: 'Login failed. Please check your credentials.',
    registerFailedMsg: 'Registration failed. Please try again.',
    emailAlreadyUsedMsg: 'An account with this email address already exists. Please sign in or try a different email.',
    connectionErrorTitle: 'Connection Error',
    connectionErrorMsg: 'Could not reach the server. Please try again later.',

    // Dashboard & Subscriptions
    dashboard: 'Home',
    subscriptions: 'Subscriptions',
    statistics: 'Statistics',
    account: 'Account',
    greetingHello: '👋 Hello',
    defaultUser: 'User',
    monthlyTotal: 'Monthly Total',
    upcomingPayments: 'Upcoming Payments',
    seeAll: 'See All',
    totalSubscriptionsCount: 'total subscriptions',
    noSubscriptions: 'No subscriptions added yet',
    noSearchResults: 'No search results found',
    tryDifferentSearch: 'Try a different search term',
    emptySubDesc: 'Add your subscriptions to track your monthly expenses and billing dates effortlessly.',
    addFirst: 'Add your first subscription!',
    addTrialFirst: 'Add a free trial!',
    daysLeft: 'days left',
    trialEnding: 'Trial Ending',
    trialReminderBannerTitle: '🔔 Trial Expiry Reminder (Simulation)',
    trialReminderBannerDesc: 'trial subscription(s) expiring soon. Automated reminder notification simulated.',
    today: 'Today',
    tomorrow: 'Tomorrow',
    overdue: 'Overdue',
    plus7Days: '+7 Days',
    plus1Month: '+1 Month',
    plus1Year: '+1 Year',
    days3: '3 Days',
    days7: '7 Days',
    days14: '14 Days',
    days30: '30 Days',
    searchPlaceholder: 'Search subscriptions...',
    all: 'All',
    active: 'Active',
    trial: 'Trial',
    quickAdd: 'Add New',
    addNew: '+ Add Subscription',
    back: 'Back',
    selectDate: 'Select date',

    // Add / Edit Form
    addSubscription: 'Add Subscription',
    editSubscriptionTitle: 'Edit Subscription',
    updateSubscriptionBtn: 'Update',
    confirmUpdateTitle: 'Update Subscription',
    confirmUpdateMsg: 'Are you sure you want to update this subscription?',
    deleteSubscriptionTitle: 'Delete Subscription',
    platformName: 'Platform Name',
    price: 'Price',
    currency: 'Currency',
    billingCycle: 'Billing Cycle',
    monthly: 'Monthly',
    yearly: 'Yearly',
    nextBillingDate: 'Next Billing Date',
    isTrial: 'Free Trial',
    trialActiveSub: 'Free trial is active',
    trialInactiveSub: 'Not a free trial',
    trialEndDate: 'Trial End Date',
    category: 'Category',
    save: 'Save',
    cancel: 'Cancel',
    enterPlatformMsg: 'Please enter the platform name.',
    enterValidPriceMsg: 'Please enter a valid price.',
    selectTrialEndMsg: 'Please select an end date for the free trial.',
    subAddedSuccessMsg: 'Subscription added successfully.',
    subAddErrorMsg: 'An error occurred while adding the subscription.',
    subUpdateErrorMsg: 'Failed to update subscription.',
    subDeleteErrorMsg: 'Failed to delete subscription.',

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
    detailsHeader: 'Details',
    noData: 'No data to display',
    currencyBreakdownLabel: 'Currency Breakdown',
    yearlyProjectionLabel: 'Est. Yearly Total',
    activeExchangeRatesLabel: 'Active Exchange Rates',
    perMonthShort: '/mo',
    approxTryEquivalent: 'Approx. TRY Equivalent',

    // Account & Settings
    editAccountMenu: 'Edit My Account',
    systemAndSecurity: 'System & Security',
    jwtAuthLabel: 'JWT Authentication',
    secureBadge: 'Secure',
    appVersionLabel: 'App Version',
    newPasswordPlaceholder: 'Enter new password...',
    pressGreenCheckHint: 'Press the green check (✓) button to save your changes.',
    verifyNewPasswordTitle: 'Verify New Password',
    verifyNewPasswordDesc: 'Please re-enter your new password to avoid typos.',
    repeatNewPasswordPh: 'Re-enter your new password',
    continueBtn: 'Continue',
    securityConfirmTitle: 'Security Confirmation',
    securityConfirmDesc: 'Please enter your current password to save changes.',
    currentPasswordPh: 'Your Current Password',
    enterCurrentPasswordMsg: 'You must enter your current password to save changes.',
    profileUpdatedMsg: 'Your account information has been updated securely.',

    // General
    logout: 'Logout',
    logoutConfirm: 'Are you sure you want to log out?',
    error: 'Error',
    success: 'Success!',
    loading: 'Loading...',
    delete: 'Delete',
    edit: 'Edit',
    confirm: 'Confirm',
    deleteConfirm: 'subscription will be deleted. Are you sure?',
    language: 'Language',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState('tr');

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

  const t = translations[language] || translations.tr;

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage, LanguageProvider içinde kullanılmalıdır');
  }
  return context;
}
