# Company Simulator (Şirket Simülatörü)

Modular React + TypeScript + Vite + Tailwind CSS v4 business simulation game with Firebase online features (email authentication, leaderboard, global chat, direct messages, friends, clans, cloud saves) and native **Google Mobile Ads SDK (AdMob)** integration for Android via Capacitor (`@capacitor-community/admob`).

## Project Structure

- `src/types/game.ts` — Shared TypeScript interfaces and game state types
- `src/data/gameData.ts` — Economy data, AdMob IDs, and Google official Android test Ad Unit IDs
- `src/utils/gameLogic.ts` — Simulation tick, quests, leaderboard, and mini-game scoring
- `src/services/firebase.ts` — Firebase App, named Firestore database, and Email Auth initialization
- `src/services/onlineService.ts` — Live sync for presence, chat, friendships, clans, and cloud saves
- `src/services/admob.ts` — Native AdMob wrapper (`AdMob.initialize`, `showTopBanner`, `loadAppOpen` / `showAppOpen`, `prepareRewardVideoAd` / `showRewardVideoAd`) with non-blocking launch failure fallback and safe-area top banner layout tracking
- `src/components/` — Modular React UI components
- `android/` — Generated Capacitor Android project configured with `APPLICATION_ID`, `AD_ID`, `ACCESS_NETWORK_STATE`, ProGuard rules, and `targetSdkVersion`
- `capacitor.config.ts` — Capacitor app ID (`com.companysimulator.game`), app name, and AdMob App ID

## Google AdMob Configuration

### Configured IDs
- **Android App ID** (in `android/app/src/main/AndroidManifest.xml`, `capacitor.config.ts`, `src/data/gameData.ts`):
  `ca-app-pub-6734599859746684~8228313411`
- **Production Banner Ad Unit ID**:
  `ca-app-pub-6734599859746684/9978780295`
- **Production App Open Ad Unit ID**:
  `ca-app-pub-6734599859746684/8209800418`
- **Production Rewarded Ad Unit ID**:
  `ca-app-pub-6734599859746684/7150201314`

### Development & Testing (Automatic in `npm run dev` / Debug Builds)
During local development (`npm run dev`, `.env.development`) and automated test runs, `ADMOB_IS_TESTING` is always forced to `true` (`initializeForTesting: true`) and uses **Google's official Android test ad unit IDs**:
- **Test Banner Ad Unit ID**: `ca-app-pub-3940256099942544/6300978111`
- **Test App Open Ad Unit ID**: `ca-app-pub-3940256099942544/9257395921`
- **Test Rewarded Ad Unit ID**: `ca-app-pub-3940256099942544/5224354917`

### Production Release Configuration (`.env.production`)
`.env.production` configures production builds (`npm run build` / signed release APK & AAB) with `VITE_ADMOB_IS_TESTING="false"` and the exact production AdMob IDs:
```bash
VITE_ADMOB_IS_TESTING="false"
VITE_ADMOB_APP_ID="ca-app-pub-6734599859746684~8228313411"
VITE_ADMOB_BANNER_AD_UNIT_ID="ca-app-pub-6734599859746684/9978780295"
VITE_ADMOB_APP_OPEN_AD_UNIT_ID="ca-app-pub-6734599859746684/8209800418"
VITE_ADMOB_REWARDED_AD_UNIT_ID="ca-app-pub-6734599859746684/7150201314"
```

## Build the Android APK / AAB

### Option A: Automatic APK Build on GitHub Actions (`.github/workflows/android-apk.yml`)
1. In your GitHub repository, open **Settings → Secrets and variables → Actions** and add:
   - `ADMOB_APP_ID` = `ca-app-pub-6734599859746684~8228313411`
   - `ADMOB_BANNER_AD_UNIT_ID` = `ca-app-pub-6734599859746684/9978780295`
   - `ADMOB_APP_OPEN_AD_UNIT_ID` = `ca-app-pub-6734599859746684/8209800418`
   - `ADMOB_REWARDED_AD_UNIT_ID` = `ca-app-pub-6734599859746684/7150201314`
   - `ADMOB_IS_TESTING` = `"true"` for Google test ads, or `"false"` for live production ads
   - Optional (for signed Play Store Release `.apk` & `.aab`): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
2. Push to `main` (or trigger **Build Android APK** in the **Actions** tab) and download the built `.apk` from **Artifacts**.

### Option B: Local Build Prerequisites
- **Node.js 24+** (required by `@capacitor/cli` v9)
- **Android Studio** (with Android SDK + JDK 21)

#### 1. Build Web Assets & Sync Android Project
```bash
npm install
npm run build
npx cap sync android
```

### 2. Build Debug APK (for Testing Google Test Ads on Device)
```bash
cd android
./gradlew assembleDebug
```
Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

### 3. Build Signed Release APK / AAB (for Google Play)
1. Generate a signing keystore (one time):
   ```bash
   keytool -genkey -v -keystore company-simulator-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias company-sim
   ```
2. Open `android/` in **Android Studio** (`npx cap open android`), select **Build → Generate Signed App Bundle / APK**, choose your `.jks` keystore, and select the `release` build variant (Google Play requires `.aab` App Bundle for store submissions, or `.apk` for direct sideloading).
   - Command-line unsigned/configured release commands:
     ```bash
     cd android
     ./gradlew bundleRelease   # Generates Play Store .aab
     ./gradlew assembleRelease # Generates .apk
     ```

## Google Play & AdMob Policy Checklist
- Keep `VITE_ADMOB_IS_TESTING="true"` during development and testing.
- Create a dedicated **App Open** ("Uygulama Açılış") ad unit in AdMob and set `VITE_ADMOB_APP_OPEN_AD_UNIT_ID` before releasing to Google Play.
- Add `app-ads.txt` on your developer website listed in Google Play Console.
- Complete the **Data Safety** and **Advertising ID (`AD_ID`)** declaration in Google Play Console.
