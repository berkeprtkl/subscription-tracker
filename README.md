# SubVault 🔐

> Dijital aboneliklerini ve deneme sürümlerini akıllıca takip et.

---

## 📁 Proje Yapısı

```
subscription-tracker/
├── backend/                    # Spring Boot REST API
│   ├── pom.xml
│   └── src/main/java/com/subvault/
│       ├── SubVaultApplication.java
│       ├── config/
│       │   └── SecurityConfig.java        # Spring Security + CORS
│       ├── controller/
│       │   ├── AuthController.java        # POST /api/auth/register, /login
│       │   └── SubscriptionController.java # CRUD + /stats
│       ├── dto/                           # Request / Response nesneleri
│       ├── entity/
│       │   ├── User.java                  # users tablosu
│       │   └── Subscription.java          # subscriptions tablosu
│       ├── repository/                    # JPA repository'leri
│       ├── security/
│       │   ├── JwtUtil.java               # Token üretme/doğrulama
│       │   ├── JwtAuthFilter.java         # Her istekte çalışan filtre
│       │   └── UserDetailsServiceImpl.java
│       └── service/
│           ├── AuthService.java           # Register / Login
│           ├── SubscriptionService.java   # CRUD + İstatistik
│           └── TrialReminderService.java  # @Scheduled Cron Job
│
└── frontend/                   # React Native (Expo)
    ├── App.js
    ├── src/
    │   ├── context/
    │   │   ├── AuthContext.js   # JWT token + kullanıcı state
    │   │   └── LanguageContext.js # TR/EN çeviri sistemi
    │   ├── navigation/
    │   │   └── AppNavigator.js  # Stack + Tab navigasyon
    │   ├── screens/
    │   │   ├── LoginScreen.js
    │   │   ├── RegisterScreen.js
    │   │   ├── DashboardScreen.js      # Ana ekran
    │   │   ├── AddSubscriptionScreen.js # Ekle formu
    │   │   ├── StatisticsScreen.js     # Pasta grafik
    │   │   └── SettingsScreen.js       # Dil + Çıkış
    │   └── services/
    │       └── api.js           # Axios istemcisi
```

---

## 🚀 Kurulum

### 1. PostgreSQL Veritabanı

```sql
CREATE DATABASE subvault_db;
```

### 2. Backend (Spring Boot)

```bash
cd backend

# application.properties içindeki bilgileri düzenle:
# spring.datasource.username=SENIN_KULLANICI_ADIN
# spring.datasource.password=SENIN_SIFREN

# Maven ile çalıştır:
./mvnw spring-boot:run
# veya Windows'ta:
mvnw.cmd spring-boot:run
```

Backend `http://localhost:8080` adresinde çalışacak.

### 3. Frontend (React Native / Expo)

```bash
cd frontend

# Bağımlılıkları yükle
npm install

# Uygulamayı başlat
npx expo start
```

> ⚠️ **Önemli:** `src/services/api.js` dosyasındaki `BASE_URL` değerini güncelle:
> - Android Emülatör: `http://10.0.2.2:8080/api`
> - Gerçek cihaz: `http://BILGISAYARIN_IP:8080/api`
> - iOS Simulator: `http://localhost:8080/api`

---

## 🔌 API Endpoint'leri

| Method | URL | Açıklama | Auth |
|--------|-----|----------|------|
| POST | `/api/auth/register` | Kayıt | ❌ |
| POST | `/api/auth/login` | Giriş | ❌ |
| GET | `/api/subscriptions` | Aboneliklerimi listele | ✅ |
| POST | `/api/subscriptions` | Abonelik ekle | ✅ |
| PUT | `/api/subscriptions/{id}` | Abonelik güncelle | ✅ |
| DELETE | `/api/subscriptions/{id}` | Abonelik sil | ✅ |
| GET | `/api/subscriptions/stats` | İstatistikler | ✅ |

---

## 📱 Ekranlar

| Ekran | Açıklama |
|-------|----------|
| **Login** | JWT ile giriş |
| **Register** | Yeni hesap |
| **Dashboard** | Aylık toplam + yaklaşan ödemeler listesi |
| **Abonelik Ekle** | Form (platform, fiyat, döngü, deneme toggle) |
| **İstatistikler** | Pasta grafik + kategori dağılımı |
| **Ayarlar** | TR/EN dil seçimi + çıkış |

---

## ⏰ Cron Job

`TrialReminderService` her gün **08:00'de** çalışır:
- `is_trial = true` olan abonelikleri kontrol eder
- `trial_end_date` **tam 2 gün sonraya** denk gelenleri bulur
- Terminale uyarı logu basar
- İleride: E-posta entegrasyonu eklenecek

---

## 🛠️ Teknoloji Yığını

**Backend:** Java 17 · Spring Boot 3.2 · Spring Security 6 · JWT (jjwt 0.12) · PostgreSQL · JPA/Hibernate · Lombok

**Frontend:** React Native · Expo · React Navigation v6 · Axios · react-native-chart-kit · expo-secure-store · date-fns
