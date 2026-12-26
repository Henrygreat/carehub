# EnCare Carer Mobile App (iOS & Android)

Native React Native / Expo Router companion app for the **EnCare** (`carehub`) PostgreSQL platform.

## Features
- **Bearer-Token Mobile Auth:** Authenticates via `POST /api/v1/auth/mobile/login` with tokens stored securely in iOS Keychain / Android Keystore (`expo-secure-store`).
- **Biometric Unlock:** Face ID / Touch ID / Android Biometrics protection via `expo-local-authentication`.
- **Today's Run & GPS ECM:** Pulls `GET /api/v1/visits/my-day` with client key-safe hints, allergies, tap-to-call, and one-tap GPS Check-In / Check-Out (`expo-location`).
- **Offline SQLite Cache & Sync Queue:** Caches the daily run sheet in `expo-sqlite` and queues GPS check-in/out & incident reports while offline.
- **Mobile eMAR & Incident Reporting:** Record medication rounds and report falls or safeguarding concerns directly from the field.

## Local Development

```bash
cd apps/mobile
npm install
EXPO_PUBLIC_API_BASE_URL=http://localhost:3000 npx expo start
```

## Production Builds (EAS)

```bash
cd apps/mobile
npx eas build --platform all --profile production
```
