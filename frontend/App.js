import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from './src/context/AuthContext';
import { LanguageProvider } from './src/context/LanguageContext';
import AppNavigator from './src/navigation/AppNavigator';

/**
 * SubVault Uygulamasının kök bileşeni.
 *
 * Sıralama önemli:
 * 1. LanguageProvider → Dil bilgisi (TR/EN) tüm uygulamada erişilebilir
 * 2. AuthProvider     → JWT token ve kullanıcı bilgisi tüm uygulamada erişilebilir
 * 3. AppNavigator     → Ekranlar arası yönlendirme
 */
export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <StatusBar style="light" backgroundColor="#0F0F1A" />
        <AppNavigator />
      </AuthProvider>
    </LanguageProvider>
  );
}
