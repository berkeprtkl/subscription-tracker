import React, { createContext, useContext, useState, useEffect } from 'react';
import storage from '../utils/storage';
import { authService, setUnauthorizedHandler } from '../services/api';

// ─── Context Oluşturma ─────────────────────────────────────────────────────────
const AuthContext = createContext(null);

/**
 * AuthProvider: JWT token ve kullanıcı bilgisini tüm uygulamaya sağlar.
 * Token güvenli şekilde saklanır.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);       // { name, email, token }
  const [isLoading, setIsLoading] = useState(true); // Başlangıç token kontrolü

  // ─── Uygulama açıldığında kayıtlı token'ı kontrol et ──────────────────────
  useEffect(() => {
    const loadStoredAuth = async () => {
      try {
        const token = await storage.getItem('jwt_token');
        const userJson = await storage.getItem('user_data');

        if (token && userJson) {
          setUser(JSON.parse(userJson));
        }
      } catch (error) {
        console.error('Auth yükleme hatası:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadStoredAuth();
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // ─── Giriş işlemi ─────────────────────────────────────────────────────────
  const login = async (email, password) => {
    const data = await authService.login(email, password);

    const userData = {
      name: data.name,
      email: data.email,
      token: data.token,
    };

    // Güvenli depolama
    await storage.setItem('jwt_token', data.token);
    await storage.setItem('user_data', JSON.stringify(userData));

    setUser(userData);
    return userData;
  };

  // ─── Kayıt işlemi ─────────────────────────────────────────────────────────
  const register = async (name, email, password) => {
    const data = await authService.register(name, email, password);

    const userData = {
      name: data.name,
      email: data.email,
      token: data.token,
    };

    await storage.setItem('jwt_token', data.token);
    await storage.setItem('user_data', JSON.stringify(userData));

    setUser(userData);
    return userData;
  };

  // ─── Profil Güncelleme (Anında Ekranı Yenilemek İçin) ────────────────────
  const updateUser = async (updatedData) => {
    // Eski verilerle yeni gelen verileri (isim, e-posta, token) birleştir
    const newUserData = { ...user, ...updatedData };

    // Güvenli depolamaya kaydet (Uygulamayı kapatıp açınca hatırlaması için)
    await storage.setItem('user_data', JSON.stringify(newUserData));
    if (updatedData.token) {
      await storage.setItem('jwt_token', updatedData.token);
    }

    // State'i güncelle (Ekrandaki ismin/mailin anında değişmesi için)
    setUser(newUserData);
  };

  // ─── Çıkış işlemi ─────────────────────────────────────────────────────────
  const logout = async () => {
    await storage.deleteItem('jwt_token');
    await storage.deleteItem('user_data');
    setUser(null);
  };

  const value = {
    user,
    isLoading,
    isAuthenticated: !!user,
    login,
    register,
    logout,
    updateUser, // Fonksiyonu dışarı aktarıyoruz
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * useAuth hook: AuthContext'e kolay erişim sağlar.
 * Kullanım: const { user, login, logout, updateUser } = useAuth();
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth, AuthProvider içinde kullanılmalıdır');
  }
  return context;
}