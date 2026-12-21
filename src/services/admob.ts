import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  AppOpenAdPluginEvents,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  RewardAdPluginEvents,
  type AdMobBannerSize,
  type AdMobRewardItem,
} from '@capacitor-community/admob';
import {
  ADMOB_ANDROID_APP_ID,
  ADMOB_APP_OPEN_AD_UNIT_ID,
  ADMOB_BANNER_AD_UNIT_ID,
  ADMOB_IS_TESTING,
  ADMOB_PROD_APP_OPEN_AD_UNIT_ID,
  ADMOB_PROD_BANNER_AD_UNIT_ID,
  ADMOB_PROD_REWARDED_AD_UNIT_ID,
  ADMOB_REWARDED_AD_UNIT_ID,
} from '../data/gameData';

export interface RewardedAdShowResult {
  rewarded: boolean;
  simulated: boolean;
  cancelled?: boolean;
  amount?: number;
  type?: string;
  error?: string;
}

export interface AppOpenAdResult {
  shown: boolean;
  simulated: boolean;
  error?: string;
}

const APP_OPEN_LOAD_TIMEOUT_MS = 4000;
const REWARDED_PREPARE_TIMEOUT_MS = 12000;
const REWARDED_DISMISS_GRACE_MS = 1500;

let initialized = false;
let initPromise: Promise<boolean> | null = null;
let consentChecked = false;
let canRequestAds = true;
let privacyOptionsRequired = false;
let appOpenAttemptedThisSession = false;
let fullscreenAdActive = false;
let rewardedAdInFlight: Promise<RewardedAdShowResult> | null = null;

let bannerShown = false;
let bannerHeightPx = 0;
let bannerShowPromise: Promise<boolean> | null = null;
let bannerListenersRegistered = false;
let bannerListenerPromise: Promise<void> | null = null;

export function isNativeAdMobAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isRewardedAdBusy(): boolean {
  return rewardedAdInFlight !== null;
}

export function getBannerHeightPx(): number {
  return bannerHeightPx;
}

export function isBannerAdVisible(): boolean {
  return bannerShown;
}

export function isPrivacyOptionsRequired(): boolean {
  return isNativeAdMobAvailable() && privacyOptionsRequired;
}

export async function openPrivacyOptionsForm(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;
  try {
    await AdMob.showPrivacyOptionsForm();
    const updated = await withTimeout(AdMob.requestConsentInfo(), 4000);
    if (updated) {
      privacyOptionsRequired =
        String(updated.privacyOptionsRequirementStatus) === 'REQUIRED';
      canRequestAds = updated.canRequestAds !== false;
    }
    return true;
  } catch (err) {
    console.warn('Unable to open AdMob privacy options form:', err);
    return false;
  }
}

function applyBannerTopInset(heightPx: number): void {
  const normalized = Math.max(
    0,
    Math.ceil(Number.isFinite(heightPx) ? heightPx : 0)
  );
  bannerHeightPx = normalized;
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty(
      '--admob-banner-top',
      `${normalized}px`
    );
  }
}

export function getAdMobConfig() {
  return {
    appId: ADMOB_ANDROID_APP_ID,
    bannerAdUnitId: ADMOB_BANNER_AD_UNIT_ID,
    prodBannerAdUnitId: ADMOB_PROD_BANNER_AD_UNIT_ID,
    appOpenAdUnitId: ADMOB_APP_OPEN_AD_UNIT_ID,
    prodAppOpenAdUnitId: ADMOB_PROD_APP_OPEN_AD_UNIT_ID,
    rewardedAdUnitId: ADMOB_REWARDED_AD_UNIT_ID,
    prodRewardedAdUnitId: ADMOB_PROD_REWARDED_AD_UNIT_ID,
    isTesting: ADMOB_IS_TESTING,
    isNative: isNativeAdMobAvailable(),
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(null);
      });
  });
}

function extractErrorInfo(err: unknown): { code: string; message: string } {
  if (!err || typeof err !== 'object') {
    return { code: '', message: typeof err === 'string' ? err : '' };
  }
  const obj = err as { code?: unknown; message?: unknown };
  return {
    code: typeof obj.code === 'string' ? obj.code : String(obj.code ?? ''),
    message: typeof obj.message === 'string' ? obj.message : '',
  };
}

async function syncPrivacyConsentOnce(): Promise<void> {
  if (consentChecked || !isNativeAdMobAvailable()) return;
  consentChecked = true;
  try {
    const info = await withTimeout(AdMob.requestConsentInfo(), 4000);
    if (!info) return;

    privacyOptionsRequired =
      String(info.privacyOptionsRequirementStatus) === 'REQUIRED';

    if (
      info.isConsentFormAvailable &&
      info.status === AdmobConsentStatus.REQUIRED
    ) {
      const updated = await AdMob.showConsentForm();
      privacyOptionsRequired =
        String(updated.privacyOptionsRequirementStatus) === 'REQUIRED';
      canRequestAds = updated.canRequestAds !== false;
    } else {
      canRequestAds = info.canRequestAds !== false;
    }
  } catch (err) {
    console.warn('AdMob UMP consent check skipped:', err);
  }
}

export async function initializeAdMob(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;
  if (initialized) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const ok = await withTimeout(
        AdMob.initialize({
          initializeForTesting: ADMOB_IS_TESTING,
        }).then(() => true),
        5000
      );
      if (ok) {
        await syncPrivacyConsentOnce();
        initialized = true;
        return true;
      }
      initPromise = null;
      return false;
    } catch (err) {
      console.warn('AdMob initialization failed, continuing without blocking:', err);
      initPromise = null;
      return false;
    }
  })();

  return initPromise;
}

async function ensureBannerListeners(): Promise<void> {
  if (bannerListenersRegistered) return;
  if (bannerListenerPromise) return bannerListenerPromise;

  bannerListenerPromise = (async () => {
    await AdMob.addListener(
      BannerAdPluginEvents.SizeChanged,
      (size: AdMobBannerSize) => {
        const height = Number(size?.height ?? 0);
        applyBannerTopInset(height);
        bannerShown = height > 0;
      }
    );

    await AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
      bannerShown = true;
      if (bannerHeightPx <= 0 && typeof AdMob.getBannerSize === 'function') {
        void AdMob.getBannerSize()
          .then((size) => {
            if (size && Number(size.height) > 0) {
              applyBannerTopInset(size.height);
            }
          })
          .catch(() => {});
      }
    });

    await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, (err) => {
      console.warn('AdMob Top Banner failed to load:', err?.message || err);
      bannerShown = false;
      applyBannerTopInset(0);
    });

    bannerListenersRegistered = true;
  })().catch((err) => {
    bannerListenerPromise = null;
    throw err;
  });

  return bannerListenerPromise;
}

/**
 * Displays a native adaptive AdMob banner at TOP_CENTER.
 * Guarded against duplicate banner creation and duplicate event listeners.
 * Uses BannerAdPluginEvents.SizeChanged to reserve empty top header padding below status bar/notch.
 */
export async function showTopBanner(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;
  if (!ADMOB_BANNER_AD_UNIT_ID) return false;
  if (bannerShown) return true;
  if (bannerShowPromise) return bannerShowPromise;

  bannerShowPromise = (async () => {
    try {
      const sdkReady = await initializeAdMob();
      if (!sdkReady || !canRequestAds) {
        applyBannerTopInset(0);
        return false;
      }

      await ensureBannerListeners();

      await AdMob.showBanner({
        adId: ADMOB_BANNER_AD_UNIT_ID,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.TOP_CENTER,
        margin: 0,
        isTesting: ADMOB_IS_TESTING,
      });

      bannerShown = true;
      return true;
    } catch (err) {
      console.warn('Failed to show AdMob Top Banner, continuing normally:', err);
      bannerShown = false;
      applyBannerTopInset(0);
      return false;
    } finally {
      bannerShowPromise = null;
    }
  })();

  return bannerShowPromise;
}

export async function hideTopBanner(): Promise<void> {
  applyBannerTopInset(0);
  if (!isNativeAdMobAvailable() || !bannerShown) return;
  try {
    await AdMob.hideBanner();
  } catch {
    // ignore
  }
}

export async function removeTopBanner(): Promise<void> {
  bannerShown = false;
  applyBannerTopInset(0);
  if (!isNativeAdMobAvailable()) return;
  try {
    await AdMob.removeBanner();
  } catch {
    // ignore
  }
}

/**
 * Loads and displays a Google AdMob App Open ad on Android launch.
 * Never throws or blocks game startup if an ad fails to load or times out.
 * Never shows over another fullscreen ad.
 */
export async function showAppOpenAdOnLaunch(): Promise<AppOpenAdResult> {
  if (appOpenAttemptedThisSession) {
    return { shown: false, simulated: false };
  }
  if (fullscreenAdActive || rewardedAdInFlight !== null) {
    return {
      shown: false,
      simulated: false,
      error: 'Another fullscreen ad is already active',
    };
  }
  appOpenAttemptedThisSession = true;

  if (!isNativeAdMobAvailable()) {
    return { shown: false, simulated: true };
  }

  if (!ADMOB_APP_OPEN_AD_UNIT_ID) {
    console.warn(
      'App Open Ad Unit ID (VITE_ADMOB_APP_OPEN_AD_UNIT_ID) is not configured for production; launching without App Open ad.'
    );
    return {
      shown: false,
      simulated: false,
      error: 'App Open Ad Unit ID is not configured',
    };
  }

  const sdkReady = await initializeAdMob();
  if (!sdkReady || !canRequestAds) {
    return {
      shown: false,
      simulated: false,
      error: !sdkReady
        ? 'AdMob SDK initialization timed out or failed'
        : 'Ads paused awaiting privacy consent',
    };
  }

  if (fullscreenAdActive || rewardedAdInFlight !== null) {
    return {
      shown: false,
      simulated: false,
      error: 'Another fullscreen ad is already active',
    };
  }

  fullscreenAdActive = true;

  return new Promise<AppOpenAdResult>((resolve) => {
    let settled = false;
    let opened = false;
    const handles: PluginListenerHandle[] = [];

    const cleanup = () => {
      handles.forEach((h) => {
        h.remove().catch(() => {});
      });
    };

    const finish = (result: AppOpenAdResult) => {
      if (settled) return;
      settled = true;
      fullscreenAdActive = false;
      clearTimeout(loadGuardTimer);
      cleanup();
      resolve(result);
    };

    // Never block launch or pop up mid-gameplay if network is slow/offline
    const loadGuardTimer = setTimeout(() => {
      if (!opened) {
        finish({ shown: false, simulated: false, error: 'App Open ad load timeout' });
      }
    }, APP_OPEN_LOAD_TIMEOUT_MS);

    const run = async () => {
      try {
        handles.push(
          await AdMob.addListener(AppOpenAdPluginEvents.Opened, () => {
            opened = true;
            // Once visible, allow natural viewing/dismissal without timing out mid-ad
            clearTimeout(loadGuardTimer);
          })
        );
        handles.push(
          await AdMob.addListener(AppOpenAdPluginEvents.Closed, () => {
            finish({ shown: true, simulated: false });
          })
        );
        handles.push(
          await AdMob.addListener(AppOpenAdPluginEvents.FailedToLoad, (err) => {
            finish({
              shown: false,
              simulated: false,
              error: err?.message || 'App Open ad failed to load',
            });
          })
        );
        handles.push(
          await AdMob.addListener(AppOpenAdPluginEvents.FailedToShow, (err) => {
            finish({
              shown: false,
              simulated: false,
              error: err?.message || 'App Open ad failed to show',
            });
          })
        );

        await AdMob.loadAppOpen({ adId: ADMOB_APP_OPEN_AD_UNIT_ID });
        if (settled) return;

        await AdMob.showAppOpen({ adId: ADMOB_APP_OPEN_AD_UNIT_ID });
        if (!settled) {
          finish({ shown: true, simulated: false });
        }
      } catch (err) {
        finish({
          shown: false,
          simulated: false,
          error: err instanceof Error ? err.message : 'App Open ad unavailable',
        });
      }
    };

    void run();
  });
}

export async function showRewardedAd(
  onWebPreviewProgress?: (remainingSeconds: number) => void
): Promise<RewardedAdShowResult> {
  if (rewardedAdInFlight || fullscreenAdActive) {
    return {
      rewarded: false,
      simulated: false,
      error: 'Zaten bir reklam açılıyor, lütfen bekle.',
    };
  }

  fullscreenAdActive = true;

  const runTask = async (): Promise<RewardedAdShowResult> => {
    if (!isNativeAdMobAvailable()) {
      for (let sec = 5; sec >= 1; sec--) {
        onWebPreviewProgress?.(sec);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      onWebPreviewProgress?.(0);
      return {
        rewarded: true,
        simulated: true,
        amount: 1,
        type: 'web_preview_bonus',
      };
    }

    const sdkReady = await initializeAdMob();
    if (!sdkReady || !canRequestAds) {
      return {
        rewarded: false,
        simulated: false,
        error: !sdkReady
          ? 'Reklam servisi başlatılamadı. Lütfen tekrar dene.'
          : 'Reklam gizlilik onayı olmadan reklam gösterilemiyor.',
      };
    }

    return new Promise<RewardedAdShowResult>((resolve) => {
      let earnedReward = false;
      let rewardItem: AdMobRewardItem | undefined;
      let settled = false;
      const handles: PluginListenerHandle[] = [];
      let prepareGuardTimer: ReturnType<typeof setTimeout> | null = null;
      let dismissGraceTimer: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        if (prepareGuardTimer) clearTimeout(prepareGuardTimer);
        if (dismissGraceTimer) clearTimeout(dismissGraceTimer);
        handles.forEach((h) => {
          h.remove().catch(() => {});
        });
      };

      const finish = (result: RewardedAdShowResult) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(result);
      };

      const setup = async () => {
        try {
          handles.push(
            await AdMob.addListener(RewardAdPluginEvents.Rewarded, (reward) => {
              earnedReward = true;
              rewardItem = reward;
            })
          );
          handles.push(
            await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
              finish({
                rewarded: earnedReward,
                simulated: false,
                cancelled: !earnedReward,
                amount: earnedReward ? rewardItem?.amount : undefined,
                type: earnedReward ? rewardItem?.type : undefined,
                error: earnedReward
                  ? undefined
                  : 'Reklam tamamlanmadığı için ödül verilmedi.',
              });
            })
          );
          handles.push(
            await AdMob.addListener(RewardAdPluginEvents.FailedToShow, (err) => {
              finish({
                rewarded: false,
                simulated: false,
                error: err?.message || 'Reklam gösterilemedi. Lütfen tekrar dene.',
              });
            })
          );
          handles.push(
            await AdMob.addListener(RewardAdPluginEvents.FailedToLoad, (err) => {
              finish({
                rewarded: false,
                simulated: false,
                error: err?.message || 'Reklam yüklenemedi. İnternet bağlantını kontrol et.',
              });
            })
          );

          prepareGuardTimer = setTimeout(() => {
            finish({
              rewarded: false,
              simulated: false,
              error: 'Reklam zaman aşımına uğradı. Lütfen tekrar dene.',
            });
          }, REWARDED_PREPARE_TIMEOUT_MS);

          await AdMob.prepareRewardVideoAd({
            adId: ADMOB_REWARDED_AD_UNIT_ID,
            isTesting: ADMOB_IS_TESTING,
          });

          if (prepareGuardTimer) {
            clearTimeout(prepareGuardTimer);
            prepareGuardTimer = null;
          }

          if (settled) return;

          // Native plugin resolves showRewardVideoAd() ONLY in onUserEarnedReward,
          // and rejects with code REWARDED_AD_CANCELLED if dismissed early.
          const resolvedReward = await AdMob.showRewardVideoAd();
          if (
            resolvedReward &&
            (typeof resolvedReward.amount === 'number' ||
              typeof resolvedReward.type === 'string')
          ) {
            earnedReward = true;
            rewardItem = resolvedReward;
          }

          if (settled) return;

          if (earnedReward) {
            // Wait briefly for the user to close the ad overlay cleanly
            dismissGraceTimer = setTimeout(() => {
              finish({
                rewarded: true,
                simulated: false,
                amount: rewardItem?.amount,
                type: rewardItem?.type,
              });
            }, REWARDED_DISMISS_GRACE_MS);
          } else {
            finish({
              rewarded: false,
              simulated: false,
              cancelled: true,
              error: 'Reklam tamamlanmadığı için ödül verilmedi.',
            });
          }
        } catch (err) {
          const { code, message } = extractErrorInfo(err);
          const isCancelled =
            code === 'REWARDED_AD_CANCELLED' ||
            message.toLowerCase().includes('dismissed before earning');

          if (isCancelled && !earnedReward) {
            finish({
              rewarded: false,
              simulated: false,
              cancelled: true,
              error: 'Reklam tamamlanmadığı için ödül verilmedi.',
            });
            return;
          }

          finish({
            rewarded: false,
            simulated: false,
            error: message || 'Reklam oynatılırken bir hata oluştu.',
          });
        }
      };

      void setup();
    });
  };

  rewardedAdInFlight = runTask().finally(() => {
    rewardedAdInFlight = null;
    fullscreenAdActive = false;
  });

  return rewardedAdInFlight;
}
