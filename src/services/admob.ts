import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AppOpenAdPluginEvents,
  RewardAdPluginEvents,
  type AdMobRewardItem,
} from '@capacitor-community/admob';
import {
  ADMOB_ANDROID_APP_ID,
  ADMOB_APP_OPEN_AD_UNIT_ID,
  ADMOB_IS_TESTING,
  ADMOB_PROD_APP_OPEN_AD_UNIT_ID,
  ADMOB_PROD_REWARDED_AD_UNIT_ID,
  ADMOB_REWARDED_AD_UNIT_ID,
} from '../data/gameData';

export interface RewardedAdShowResult {
  rewarded: boolean;
  simulated: boolean;
  amount?: number;
  type?: string;
  error?: string;
}

export interface AppOpenAdResult {
  shown: boolean;
  simulated: boolean;
  error?: string;
}

let initialized = false;
let initPromise: Promise<boolean> | null = null;
let appOpenAttemptedThisSession = false;

export function isNativeAdMobAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getAdMobConfig() {
  return {
    appId: ADMOB_ANDROID_APP_ID,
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

/**
 * Loads and displays a Google AdMob App Open ad on Android launch.
 * Never throws or blocks game startup if an ad fails to load or times out.
 * Runs at most once per app session to avoid interrupting gameplay.
 */
export async function showAppOpenAdOnLaunch(): Promise<AppOpenAdResult> {
  if (appOpenAttemptedThisSession) {
    return { shown: false, simulated: false };
  }
  appOpenAttemptedThisSession = true;

  if (!isNativeAdMobAvailable()) {
    return { shown: false, simulated: true };
  }

  const sdkReady = await initializeAdMob();
  if (!sdkReady) {
    return {
      shown: false,
      simulated: false,
      error: 'AdMob SDK initialization timed out or failed',
    };
  }

  return new Promise<AppOpenAdResult>((resolve) => {
    let settled = false;
    const handles: PluginListenerHandle[] = [];

    const cleanup = () => {
      handles.forEach((h) => {
        h.remove().catch(() => {});
      });
    };

    const finish = (result: AppOpenAdResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(loadGuardTimer);
      cleanup();
      resolve(result);
    };

    // Never block launch longer than 6 seconds if ad network is slow/offline
    const loadGuardTimer = setTimeout(() => {
      finish({ shown: false, simulated: false, error: 'App Open ad load timeout' });
    }, 6000);

    const run = async () => {
      try {
        handles.push(
          await AdMob.addListener(AppOpenAdPluginEvents.Opened, () => {
            // Once ad opens on screen, cancel the load timeout so player can view/close it naturally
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
        if (!settled) {
          await AdMob.showAppOpen({ adId: ADMOB_APP_OPEN_AD_UNIT_ID });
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
  if (!sdkReady) {
    return {
      rewarded: false,
      simulated: false,
      error: 'Reklam servisi başlatılamadı. Lütfen tekrar dene.',
    };
  }

  return new Promise<RewardedAdShowResult>((resolve) => {
    let earnedReward = false;
    let rewardItem: AdMobRewardItem | undefined;
    let settled = false;
    const handles: PluginListenerHandle[] = [];

    const cleanup = () => {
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
              amount: rewardItem?.amount,
              type: rewardItem?.type,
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

        await AdMob.prepareRewardVideoAd({
          adId: ADMOB_REWARDED_AD_UNIT_ID,
          isTesting: ADMOB_IS_TESTING,
        });

        await AdMob.showRewardVideoAd();
      } catch (err) {
        finish({
          rewarded: false,
          simulated: false,
          error:
            err instanceof Error
              ? err.message
              : 'Reklam oynatılırken bir hata oluştu.',
        });
      }
    };

    void setup();
  });
}
