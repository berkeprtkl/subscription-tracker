import axios from 'axios';
import { Platform } from 'react-native';
import storage from '../utils/storage';

// ─── Temel API Ayarları ────────────────────────────────────────────────────────
// Android emülatörde 10.0.2.2, iOS / Web simülatörde localhost
// Gerçek cihaz / yayın için frontend/.env içinde EXPO_PUBLIC_API_URL tanımla
// (örn. http://192.168.1.20:8080/api). Tanımsızsa aşağıdaki varsayılanlar kullanılır.
const DEFAULT_URL = Platform.OS === 'android'
  ? 'http://10.0.2.2:8080/api'
  : 'http://localhost:8080/api';
const BASE_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_URL;

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Request Interceptor: Her isteğe JWT token ekle ───────────────────────────
api.interceptors.request.use(
  async (config) => {
    const token = await storage.getItem('jwt_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── 401 Oturum Düşürücü Callback ────────────────────────────────────────────
let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

// ─── Response Interceptor: Hataları merkezi yönet ─────────────────────────────
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const reqUrl = error.config?.url || '';
    if (error.response?.status === 401 && !reqUrl.includes('/auth/login')) {
      // Token süresi dolmuşsa veya geçersizse güvenli depodan temizle ve oturumu kapat
      await storage.deleteItem('jwt_token');
      await storage.deleteItem('user_data');
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
    }
    return Promise.reject(error);
  }
);

// ─── Auth Servisleri ──────────────────────────────────────────────────────────
export const authService = {
  /**
   * Yeni kullanıcı kaydı.
   * @param {string} name
   * @param {string} email
   * @param {string} password
   */
  register: async (name, email, password) => {
    const response = await api.post('/auth/register', { name, email, password });
    return response.data;
  },

  /**
   * Kullanıcı girişi.
   * @param {string} email
   * @param {string} password
   */
  login: async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    return response.data;
  },
};

// ─── Abonelik Servisleri ──────────────────────────────────────────────────────
export const subscriptionService = {
  /**
   * Tüm abonelikleri listele.
   */
  getAll: async () => {
    const response = await api.get('/subscriptions');
    return response.data;
  },

  /**
   * Yeni abonelik ekle.
   * @param {Object} subscriptionData
   */
  add: async (subscriptionData) => {
    const response = await api.post('/subscriptions', subscriptionData);
    return response.data;
  },

  /**
   * Abonelik güncelle.
   * @param {string} id - UUID
   * @param {Object} subscriptionData
   */
  update: async (id, subscriptionData) => {
    const response = await api.put(`/subscriptions/${id}`, subscriptionData);
    return response.data;
  },

  /**
   * Abonelik sil.
   * @param {string} id - UUID
   */
  delete: async (id) => {
    await api.delete(`/subscriptions/${id}`);
  },

  /**
   * İstatistik verisi: Aylık toplam + kategori dağılımı.
   */
  getStats: async () => {
    const response = await api.get('/subscriptions/stats');
    return response.data;
  },
};

export default api;
