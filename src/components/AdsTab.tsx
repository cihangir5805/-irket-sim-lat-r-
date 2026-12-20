import { useState, type MouseEvent } from 'react';
import {
  AD_CAMPAIGNS,
  REWARDED_AD_COOLDOWN_MS,
} from '../data/gameData';
import { isNativeAdMobAvailable, showRewardedAd } from '../services/admob';
import type { GameState } from '../types/game';
import {
  computeRewardedAdCashBonus,
  formatDuration,
  formatMoney,
  getCustomerMultiplier,
  getTotalPopularity,
} from '../utils/gameLogic';

interface AdsTabProps {
  state: GameState;
  onLaunchAd: (adId: string, e: MouseEvent<HTMLButtonElement>) => void;
  onClaimRewardedAdBonus: (bonusMoney: number, simulated: boolean) => void;
  onRewardedAdError: (msg: string) => void;
}

export default function AdsTab({
  state,
  onLaunchAd,
  onClaimRewardedAdBonus,
  onRewardedAdError,
}: AdsTabProps) {
  const [adBusy, setAdBusy] = useState(false);
  const [previewSec, setPreviewSec] = useState(0);

  const now = Date.now();
  const isNative = isNativeAdMobAvailable();
  const bonusCash = computeRewardedAdCashBonus(state);
  const lastAt = state.v3.lastRewardedAdAt || 0;
  const cooldownLeftSec = Math.max(
    0,
    Math.ceil((lastAt + REWARDED_AD_COOLDOWN_MS - now) / 1000)
  );
  const watchedCount = state.v3.rewardedAdsWatched || 0;

  const handleWatchRewarded = async () => {
    if (adBusy || cooldownLeftSec > 0) return;
    setAdBusy(true);
    setPreviewSec(0);
    try {
      const result = await showRewardedAd((sec) => setPreviewSec(sec));
      if (result.rewarded) {
        onClaimRewardedAdBonus(bonusCash, result.simulated);
      } else if (result.error) {
        onRewardedAdError(result.error);
      } else {
        onRewardedAdError('Reklam tamamlanmadığı için ödül verilmedi.');
      }
    } finally {
      setAdBusy(false);
      setPreviewSec(0);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-white/10 bg-[#151e31] p-3">
          <div className="text-[11px] text-slate-400">Popülerlik</div>
          <div className="mono text-base font-bold text-pink-400">
            {getTotalPopularity(state, now)}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#151e31] p-3">
          <div className="text-[11px] text-slate-400">Kalıcı Ün</div>
          <div className="mono text-base font-bold text-white">
            {state.permPopularity}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#151e31] p-3">
          <div className="text-[11px] text-slate-400">Müşteri Çarpanı</div>
          <div className="mono text-base font-bold text-emerald-400">
            x{getCustomerMultiplier(state, now).toFixed(2)}
          </div>
        </div>
      </div>

      {/* Rewarded Video AdMob card */}
      <div className="rounded-xl border border-emerald-400/45 bg-gradient-to-br from-emerald-500/15 via-[#151e31] to-sky-500/10 p-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-2xl">
              🎬
            </span>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-white">
                Ödüllü Video Reklam İzle
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                Kısa bir reklam izleyerek anında{' '}
                <b className="mono text-emerald-300">
                  +{formatMoney(bonusCash)}
                </b>{' '}
                nakit, <b className="text-pink-300">+5 Popülerlik</b> ve{' '}
                <b className="text-amber-300">60 sn 2x AVM Boost</b> kazan!
              </p>
              <div className="mono mt-1.5 text-[11px] text-slate-400">
                İzlenen: {watchedCount} ·{' '}
                {isNative ? 'Android AdMob Aktif' : 'Web Önizleme Modu'}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={adBusy || cooldownLeftSec > 0}
            data-testid="watch-rewarded-ad-btn"
            onClick={() => void handleWatchRewarded()}
            className="h-10 shrink-0 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {adBusy
              ? previewSec > 0
                ? `Önizleme (${previewSec} sn)...`
                : 'Reklam Açılıyor...'
              : cooldownLeftSec > 0
              ? `Hazır: ${formatDuration(cooldownLeftSec)}`
              : `▶ Reklam İzle (+${formatMoney(bonusCash)})`}
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {AD_CAMPAIGNS.map((campaign) => {
          const ad = state.ads[campaign.id];
          const active = !!(ad && ad.activeUntil > now);
          const remaining = active ? Math.ceil((ad.activeUntil - now) / 1000) : 0;

          return (
            <div
              key={campaign.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-[#151e31] p-3.5 ${
                active ? 'border-pink-400/50' : 'border-white/10'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="text-2xl">{campaign.icon}</span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">
                    {campaign.rank}. {campaign.name}{' '}
                    {active && (
                      <span className="mono text-xs text-pink-400">
                        · Yayında ({formatDuration(remaining)})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{campaign.desc}</p>
                  <div className="mono mt-1 text-[11px] text-slate-300">
                    <span className="text-pink-400">+{campaign.popBoost} Aktif</span>{' '}
                    ·{' '}
                    <span className="text-emerald-400">
                      +{campaign.permGain} Kalıcı
                    </span>{' '}
                    ·{' '}
                    <span className="text-sky-300">{campaign.duration} sn</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  disabled={state.money < campaign.cost}
                  onClick={(e) => onLaunchAd(campaign.id, e)}
                  className="h-9 rounded-lg bg-pink-600 px-3.5 text-xs font-bold text-white hover:bg-pink-500 disabled:opacity-40"
                >
                  {active
                    ? `Yenile (${formatMoney(campaign.cost)})`
                    : `Yayınla (${formatMoney(campaign.cost)})`}
                </button>
                <span className="mono text-[11px] text-slate-400">
                  Toplam: {ad?.timesRun || 0}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
