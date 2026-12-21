import { Menu, PlayCircle, Save } from 'lucide-react';
import { REWARDED_AD_DAILY_LIMIT, REWARDED_AD_TOP_BONUS } from '../data/gameData';
import { formatDuration, formatMoney } from '../utils/gameLogic';

interface HeaderHUDProps {
  money: number;
  incomePerSec: number;
  popularity: number;
  dayNumber: number;
  daySecondsRemaining: number;
  playerLevel: number;
  playerName: string;
  isSignedIn: boolean;
  isOnline: boolean;
  adWatchCount: number;
  adBusy: boolean;
  adPreviewSec: number;
  onWatchTopAd: () => void;
  onOpenMenu: () => void;
  onOpenProfile: () => void;
  onSave: () => void;
}

export default function HeaderHUD({
  money,
  incomePerSec,
  popularity,
  dayNumber,
  daySecondsRemaining,
  playerLevel,
  playerName,
  isSignedIn,
  isOnline,
  adWatchCount,
  adBusy,
  adPreviewSec,
  onWatchTopAd,
  onOpenMenu,
  onOpenProfile,
  onSave,
}: HeaderHUDProps) {
  const limitReached = adWatchCount >= REWARDED_AD_DAILY_LIMIT;

  return (
    <header
      data-testid="header-hud"
      className="safe-pt safe-px sticky top-0 z-40 border-b border-white/10 bg-[#0b1120]/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4 lg:flex-nowrap lg:gap-4">
        <div className="order-1 flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Menü ve Liderlik Tablosu"
            data-testid="hud-menu-btn"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-slate-200 transition hover:bg-slate-700"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <div className="flex items-center gap-2">
            <span className="text-xl leading-none" aria-hidden="true">
              🏪
            </span>
            <span className="font-display text-sm font-extrabold tracking-tight text-white sm:text-base">
              Şirket Simülatörü
            </span>
          </div>
        </div>

        <div className="order-3 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#151e31]/90 px-3 py-2 lg:order-2 lg:w-auto lg:flex-1 lg:flex-nowrap lg:justify-center lg:gap-4 lg:px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex flex-col">
              <span className="text-[11px] font-medium text-slate-400">Kasa</span>
              <span
                className="mono text-sm font-bold text-emerald-400 sm:text-base"
                data-testid="hud-money"
              >
                {formatMoney(money)}
              </span>
            </div>

            <button
              type="button"
              disabled={adBusy || limitReached}
              data-testid="hud-ad-btn"
              onClick={onWatchTopAd}
              className="mono inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/60 bg-gradient-to-r from-amber-500 to-emerald-500 px-3 text-xs font-extrabold text-slate-950 shadow-md transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <PlayCircle className="h-4 w-4 shrink-0 text-slate-950" />
              <span>
                {adBusy
                  ? adPreviewSec > 0
                    ? `Reklam (${adPreviewSec} sn)`
                    : 'Reklam Açılıyor...'
                  : limitReached
                  ? `Reklam ${REWARDED_AD_DAILY_LIMIT}/${adWatchCount} (Doldu)`
                  : `Reklam ${REWARDED_AD_DAILY_LIMIT}/${adWatchCount} (+${formatMoney(REWARDED_AD_TOP_BONUS)})`}
              </span>
            </button>
          </div>

          <div className="hidden h-6 w-px bg-white/10 sm:block" />

          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-slate-400">Gelir</span>
            <span className="mono text-sm font-bold text-amber-400 sm:text-base">
              {formatMoney(incomePerSec)}/sn
            </span>
          </div>

          <div className="hidden h-6 w-px bg-white/10 sm:block" />

          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-slate-400">Seviye</span>
            <span
              className="mono text-sm font-bold text-sky-300 sm:text-base"
              data-testid="hud-level"
            >
              Sv.{playerLevel}/50
            </span>
          </div>

          <div className="hidden h-6 w-px bg-white/10 md:block" />

          <div className="hidden flex-col md:flex">
            <span className="text-[11px] font-medium text-slate-400">Popülerlik</span>
            <span className="mono text-sm font-bold text-pink-400">
              {popularity} Puan
            </span>
          </div>

          <div className="hidden h-6 w-px bg-white/10 lg:block" />

          <div className="hidden flex-col lg:flex">
            <span className="text-[11px] font-medium text-slate-400">Gün</span>
            <span className="mono text-sm font-bold text-slate-200">
              {dayNumber} · {formatDuration(daySecondsRemaining)}
            </span>
          </div>
        </div>

        <div className="order-2 flex shrink-0 items-center gap-2 lg:order-3">
          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-slate-800 px-2.5 text-xs font-semibold transition hover:bg-slate-700"
          >
            <span>{isSignedIn && isOnline ? '🟢' : isSignedIn ? '💬' : '👤'}</span>
            <span className="max-w-[100px] truncate text-slate-100">
              {playerName || 'Patron'}
            </span>
          </button>
          <button
            type="button"
            onClick={onSave}
            aria-label="Oyunu Kaydet"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-slate-800 px-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Kaydet</span>
          </button>
        </div>
      </div>
    </header>
  );
}
