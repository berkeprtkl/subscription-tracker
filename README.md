# SubVault

> Dijital aboneliklerini ve deneme sürümlerini takip et.

## Proje Yapısı

```
subscription-tracker/
├── backend/        # Spring Boot 3.2 REST API (Java 17, PostgreSQL, JWT)
├── frontend/       # React Native (Expo) mobil/web uygulaması
└── admin-panel/    # Tek dosyalık admin paneli (index.html)
```

Backend paketleri (`com.subvault`): `config` (güvenlik, CORS, AdminInitializer), `controller` (Auth, Subscription, Admin), `dto`, `entity` (User, Subscription, Admin, AuditLog), `repository`, `security` (JWT + admin JWT filtreleri), `service` (Auth, Subscription, Admin, AuditLog, TrialReminder).

Frontend ekranları: Login, Register, Dashboard, Subscriptions, AddSubscription, Statistics, Account, Settings (TR/EN dil desteği).

## Kurulum

### 1. PostgreSQL

```sql
CREATE DATABASE subvault_db;
```

### 2. Backend

Gizli bilgiler koda yazılmaz; ortam değişkenlerinden veya `backend/.env` dosyasından okunur.

```bash
cd backend
copy .env.example .env      # Windows (Linux/macOS: cp)
# .env içindeki DB_PASSWORD, JWT_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD değerlerini doldur
mvnw.cmd spring-boot:run     # Linux/macOS: ./mvnw spring-boot:run
```

Backend `http://localhost:8080` adresinde çalışır. Komutu `backend` klasöründen çalıştır (`.env` oradan okunur).

| Değişken | Açıklama | Varsayılan |
|----------|----------|------------|
| `DB_URL` | JDBC adresi | `jdbc:postgresql://localhost:5432/subvault_db` |
| `DB_USERNAME` | DB kullanıcısı | `postgres` |
| `DB_PASSWORD` | DB şifresi | zorunlu |
| `JWT_SECRET` | JWT imza anahtarı (en az 32 karakter) | zorunlu |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Admin girişi | zorunlu |
| `JPA_DDL_AUTO` | Hibernate şema modu | `update` |
| `JPA_SHOW_SQL` | SQL loglama | `false` |

### 3. Frontend

```bash
cd frontend
npm install
npx expo start
```

API adresi varsayılan olarak Android emülatörde `http://10.0.2.2:8080/api`, diğerlerinde `http://localhost:8080/api`. Gerçek cihazda `frontend/.env` oluşturup şunu yaz:

```
EXPO_PUBLIC_API_URL=http://BILGISAYARIN_IP:8080/api
```

### 4. Admin paneli

`admin-panel/index.html` dosyasını tarayıcıda aç. Varsayılan backend adresi `http://localhost:8080`; değiştirmek için `index.html?api=http://host:8080` kullan (adres localStorage'a da `subvault_api` anahtarıyla kaydedilebilir).

## Testler

```bash
cd backend
mvnw.cmd test
```

Şu an `JwtUtil` ve `SubscriptionService` için birim testleri var (veritabanı gerektirmez).

## API Endpoint'leri

| Method | URL | Açıklama | Auth |
|--------|-----|----------|------|
| POST | `/api/auth/register` | Kayıt | - |
| POST | `/api/auth/login` | Giriş | - |
| POST | `/api/auth/forgot-password` | Şifremi unuttum | - |
| PUT | `/api/auth/update-profile` | Profil güncelle | Kullanıcı |
| GET/POST | `/api/subscriptions` | Listele / ekle | Kullanıcı |
| PUT/DELETE | `/api/subscriptions/{id}` | Güncelle / sil | Kullanıcı |
| GET | `/api/subscriptions/stats` | İstatistikler | Kullanıcı |
| POST | `/api/admin/login` | Admin girişi | - |
| GET | `/api/admin/dashboard` | Genel özet | Admin |
| GET | `/api/admin/users`, `/users/{id}` | Kullanıcılar | Admin |
| DELETE | `/api/admin/users/{id}` | Kullanıcı sil | Admin |
| GET | `/api/admin/audit-logs` | Denetim kayıtları | Admin |

## Cron Job

`TrialReminderService` her gün 08:00'de deneme süresi 2 gün sonra biten abonelikleri bulur ve log basar. E-posta gönderimi şimdilik bilinçli olarak kapalıdır (kod yorum satırında).

## Bilinen Eksikler

- E-posta gönderimi kapalı (kullanıcılara açılmayacak).
- `frontend/assets` içindeki ikon/splash dosyaları placeholder.
- Yayın öncesi: tüm gizli değerleri yenile, `JPA_DDL_AUTO=validate` kullan, CORS'u kısıtla.

## Teknoloji Yığını

**Backend:** Java 17 · Spring Boot 3.2 · Spring Security 6 · JWT (jjwt 0.12) · PostgreSQL · JPA/Hibernate

**Frontend:** React Native · Expo · React Navigation · Axios · react-native-chart-kit · expo-secure-store · date-fns
