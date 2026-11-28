# SubVault

> Track your digital subscriptions and free trials in one place — with multi-currency support, spending statistics and a fully audited admin panel.

SubVault is a full-stack app made of three parts that communicate over a REST API:

| Part | Purpose | Technology |
|------|---------|-----------|
| **Backend** | REST API, business logic, security, persistence | Java 17 · Spring Boot 3.2 · PostgreSQL |
| **Mobile App** | End-user app (Android / iOS / Web) | React Native 0.76 · Expo SDK 52 |
| **Admin Panel** | Monitoring, user management, audit log inspection | Single-file HTML / CSS / Vanilla JS |

## Features

**Mobile app**
- Register / login with validation (email format, 8–72 char password); token stored securely on device
- Dashboard with monthly total, active/trial counters and upcoming payments with urgency badges (*Today*, *Tomorrow*, *N days left*)
- Add / edit / delete subscriptions with confirmation dialogs and quick date chips (*+7 days*, *+1 month*, *+1 year*)
- Live search and *All / Active / Trial* filters
- Free-trial tracking with a simulated reminder banner for trials ending within 0–3 days
- Overdue billing dates automatically roll forward (+1 month / +1 year)
- Statistics: monthly total, yearly projection, currency breakdown cards, category pie chart
- Multi-currency (TRY, USD, EUR, GBP) with hybrid display: `≈ 950.00 ₺` + `200.00 ₺ + 20.00 €`
- Account page: edit name / email / password (requires current password), language switch, logout
- Full Turkish / English UI, switchable at runtime; automatic logout on any `401`

**Admin panel**
- Separate admin accounts and JWT, brute-force lockout
- Dashboard with 7 clickable KPI cards, 14-day activity chart and top actions; auto-refresh every 60 s
- A dedicated page per KPI: All Users, New Users, All Subscriptions, Audit Logs, Last 24h Activity, Failed Actions, Logins (24h)
- User drawer: profile, subscriptions, estimated spend, recent activity, delete user
- Log drawer: field-by-field **old → new** diff, attempted values on failure, IP, device, actor timeline
- Search, filters, server-side pagination, TR / EN switch

## Technology Stack

| Layer | Technologies |
|-------|-------------|
| **Backend** | Java 17 · Spring Boot 3.2 (Web, Security 6, Data JPA, Validation, Scheduling, Async) · PostgreSQL · JJWT 0.12 · BCrypt · Java `HttpClient` · JUnit 5 + Mockito · Maven Wrapper |
| **Mobile** | React Native 0.76 · Expo SDK 52 · React 18 · React Navigation 6 (stack + tabs) · Axios · expo-secure-store · AsyncStorage · react-native-chart-kit · date-fns · React Context |
| **Admin** | HTML5 · CSS3 (custom dark theme) · Vanilla JS with `fetch`; no dependencies, no build step |

## Architecture

```mermaid
flowchart LR
    M["📱 Mobile App<br/>React Native + Expo"] -- "REST + JWT" --> F
    A["🖥️ Admin Panel<br/>HTML + JS"] -- "REST + Admin JWT" --> F
    subgraph Backend["☕ Spring Boot :8080"]
        F["Security Filters<br/>JWT · Admin JWT · Headers · CORS"] --> C["Controllers<br/>Auth · Subscription · Admin"]
        C --> S["Services<br/>Auth · Subscription · Admin · AuditLog<br/>ExchangeRate · TrialReminder · LoginAttempt"]
        S --> R["JPA Repositories"]
    end
    R --> DB[("🐘 PostgreSQL")]
    S -. "every 12h, with fallback" .-> FX["🌐 open.er-api.com"]
```

**Backend** uses a layered design (Controller → Service → Repository → Entity):
- `config` — security filter chain, CORS, security headers, first-admin initializer, global exception handler
- `controller` — HTTP endpoints, validation, IP / User-Agent capture, audit logging
- `dto` — request/response objects; entities are never exposed directly
- `service` — business rules: auth, CRUD with ownership checks, statistics, currency conversion, auditing, scheduling
- `repository` / `entity` — Spring Data JPA over 4 tables
- `security` — JWT utilities, user & admin filters, login-attempt tracking

**Mobile app:** `LanguageProvider` → `AuthProvider` → `AppNavigator`. Logged-out users see Login / Register; logged-in users get tabs (Dashboard · Subscriptions · Statistics · Account) plus the Add Subscription screen. One Axios instance attaches the Bearer token and triggers a global logout on `401`. `storage.js` uses SecureStore on mobile and AsyncStorage on web.

## Project Structure

```
subscription-tracker/
├── backend/src/main/java/com/subvault/
│   ├── config/  controller/  dto/  entity/  repository/  security/  service/
│   └── (tests in backend/src/test/java/com/subvault/)
├── frontend/src/
│   ├── context/      # AuthContext, LanguageContext (TR/EN)
│   ├── navigation/   # AppNavigator (stack + tabs)
│   ├── screens/      # Login, Register, Dashboard, Subscriptions, AddSubscription, Statistics, Account
│   ├── services/     # api.js (Axios + interceptors)
│   └── utils/        # storage.js, alert.js
└── admin-panel/index.html
```

## Data Model

| Table | Key fields |
|-------|-----------|
| `users` | `id` (UUID), `name`, `email` (unique), `password_hash`, `created_at` |
| `subscriptions` | `id`, `user_id` → users, `platform_name`, `price`, `currency`, `billing_cycle` (MONTHLY/YEARLY), `next_billing_date`, `is_trial`, `trial_end_date`, `category` |
| `admins` | `id`, `username`, `password_hash`, `failed_login_attempts`, `locked_until`, `last_login_at/ip`, `is_active` |
| `audit_logs` | `id`, `actor_type`, `actor_identifier`, `user_id`, `action`, `resource_type/id`, `details` (JSON), `ip_address`, `user_agent`, `success`, `failure_reason`, `created_at` (indexed) |

## Security

- **Passwords:** BCrypt, 8–72 characters (72 is the BCrypt limit, which blocks long-password DoS); hashes are never serialized (`@JsonIgnore`)
- **Authentication:** stateless JWT (HMAC-SHA, 24 h); separate admin token, re-checked against the DB on every request (must exist, be active and unlocked)
- **Brute force:** 5 failed logins → 15-minute lock, for both users and admins
- **Authorization:** subscription update/delete checks ownership → `403` for others
- **Headers:** `X-Frame-Options: DENY`, `nosniff`, HSTS, `Referrer-Policy`, `Content-Security-Policy`
- **Hardening:** generic login errors (no user enumeration), `GlobalExceptionHandler` (no stack-trace leaks), sanitized `X-Forwarded-For`
- **Secrets:** read from env variables / git-ignored `backend/.env`, never hardcoded
- **Profile changes:** require the current password; failed and cancelled attempts are audited

## Multi-Currency (Hybrid) Engine

Adding `200 TRY + 20 EUR` as `220` would be wrong, and showing only separate totals would break the pie chart. `ExchangeRateService` combines both views:

1. **Normalized total:** every subscription is converted to a monthly TRY value, so totals, yearly projection and the pie chart are correct (`≈ 950.00 ₺`).
2. **Native breakdown:** the exact amount per currency is always shown underneath (`200.00 ₺ + 20.00 €`).
3. **Per card:** foreign-currency subscriptions show `≈ 750.00 ₺/mo`.

Rates come from `open.er-api.com` in a background thread, cached for 12 hours. If the API is unreachable, fallback rates are used (`1 USD = 34.50`, `1 EUR = 37.50`, `1 GBP = 43.80` TRY), so the external API can never break the app. Yearly plans are divided by 12. The same engine is used by the mobile app and the admin panel.

## Audit Logging

Every security-relevant or data-changing action is written **asynchronously** (`@Async`) to `audit_logs`. Each entry records who, what, on which resource, from where (IP, User-Agent) and the outcome, plus a JSON payload:

```json
{ "summary": "Subscription updated: Netflix",
  "changes": [{ "label": "Price", "oldValue": "149.90 TRY", "newValue": "199.90 TRY" }],
  "attempted": {}, "snapshot": { "Platform": "Netflix" } }
```

Actions: `REGISTER`, `LOGIN`, `UPDATE_PROFILE`, `PROFILE_EDIT_CANCELLED`, `FORGOT_PASSWORD`, `SUBSCRIPTION_ADDED / UPDATED / DELETED` (each also has a `_FAILED` variant), `ADMIN_LOGIN` / `_FAILED` / `_BLOCKED`, `ADMIN_ACCOUNT_LOCKED`, `ADMIN_DELETE_USER`, `TRIAL_REMINDER_SIMULATED`.

## Scheduled Jobs & Simulations

- **Trial reminder:** cron `0 0 8 * * *` finds trials ending in exactly 2 days and writes a `TRIAL_REMINDER_SIMULATED` log; real email sending is intentionally disabled.
- **Forgot password:** simulated; always returns the same neutral message and sends no email.
- **Billing roll-forward:** overdue billing dates are moved forward and saved when subscriptions are listed.

## API

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/register`, `/login` | Register / login, returns JWT | — |
| POST | `/api/auth/forgot-password` | Simulated reset | — |
| PUT | `/api/auth/update-profile` | Update profile (current password required) | User |
| POST | `/api/auth/audit-event` | Report client-side event | User |
| GET / POST | `/api/subscriptions` | List / add | User |
| PUT / DELETE | `/api/subscriptions/{id}` | Update / delete (owner only) | User |
| GET | `/api/subscriptions/stats` | Totals, projection, categories, currency breakdown, rates | User |
| POST | `/api/admin/login` | Admin login | — |
| GET | `/api/admin/dashboard` | KPIs and charts | Admin |
| GET / DELETE | `/api/admin/users`, `/users/{id}` | List / detail / delete users | Admin |
| GET | `/api/admin/subscriptions` | All subscriptions + summary | Admin |
| GET | `/api/admin/audit-logs`, `/audit-logs/{id}` | Filtered logs / full detail | Admin |

## Setup

**Requirements:** Java 17+, PostgreSQL 14+, Node.js 18+, and an Android emulator, Expo Go (SDK 52) or a browser.

```bash
# 1. Database
CREATE DATABASE subvault_db;

# 2. Backend (run from the backend folder so .env is loaded)
cd backend
copy .env.example .env        # fill DB_PASSWORD, JWT_SECRET (≥32 chars), ADMIN_USERNAME, ADMIN_PASSWORD
mvnw.cmd spring-boot:run      # Linux/macOS: ./mvnw spring-boot:run → http://localhost:8080

# 3. Mobile app
cd frontend
npm install
npx expo start                # a = Android emulator, w = web, or scan the QR code with Expo Go
```

On a physical phone, create `frontend/.env` with `EXPO_PUBLIC_API_URL=http://YOUR_PC_IP:8080/api`.
**Admin panel:** open `admin-panel/index.html` and log in with your `ADMIN_*` credentials (use `?api=http://host:8080` for another backend).

## Testing

`cd backend && mvnw.cmd test` runs **16 tests, all passing**, with no database required:
- `JwtUtilTest` — user vs. admin claims, rejects tampered tokens and tokens signed with another secret
- `SecurityHardeningTest` — user/admin lockout, admin filter blocking, IP sanitization, password bounds
- `SubscriptionServiceTest` — CRUD, ownership checks, hybrid multi-currency stats

## Limitations & Roadmap

- Forgot-password and trial reminder emails are **simulated** by design.
- Before production: HTTPS, restrict CORS (currently `*`), rotate secrets, switch to `JPA_DDL_AUTO=validate` with Flyway, move the login-attempt store to Redis/DB.
- Future work: real email/push notifications, frontend tests and CI, admin-editable exchange rates, CSV/PDF export, budgets, EAS store builds.
