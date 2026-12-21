import { PlayCircle } from 'lucide-react';
import {
  ADMOB_APP_OPEN_AD_UNIT_ID,
  ADMOB_IS_TESTING,
} from '../data/gameData';
import { isNativeAdMobAvailable } from '../services/admob';

interface EntryAdModalProps {
  open: boolean;
  secondsLeft: number;
  totalSeconds: number;
  onContinue: () => void;
}

export default function EntryAdModal({
  open,
  secondsLeft,
  totalSeconds,
  onContinue,
}: EntryAdModalProps) {
  if (!open) return null;

  const pct = Math.min(
    100,
    Math.max(0, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100))
  );
  const canClose = secondsLeft <= 0;
  const isNative = isNativeAdMobAvailable();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Giriş Reklamı"
      data-testid="entry-ad-modal"
      className="safe-pt safe-pb safe-px fixed inset-0 z-[170] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl border border-amber-400/35 bg-[#151e31] p-5 text-center shadow-2xl">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">
            {ADMOB_IS_TESTING ? 'TEST REKLAMI' : 'REKLAM'}
          </span>
          <span
            data-testid="entry-ad-timer"
            className="mono font-bold text-sky-300"
          >
            {canClose ? 'Hazır' : `${secondsLeft} sn`}
          </span>
        </div>

        <div className="mx-auto mt-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/25 to-emerald-500/25 text-amber-300">
          <PlayCircle className="h-8 w-8" />
        </div>

        <h3 className="font-display mt-3 text-lg font-bold text-white">
          Şirket Simülatörü Başlıyor
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          {isNative
            ? 'Google AdMob açılış reklamı yükleniyor...'
            : 'Web önizlemesinde kısa giriş reklamı gösteriliyor. Android APK buildde gerçek AdMob App Open reklamı açılır.'}
        </p>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-900">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mono mt-2 text-[10px] text-slate-500">
          App Open ID:{' '}
          {ADMOB_APP_OPEN_AD_UNIT_ID || 'Yapılandırılmadı (VITE_ADMOB_APP_OPEN_AD_UNIT_ID)'}
        </div>

        <button
          type="button"
          disabled={!canClose}
          data-testid="entry-ad-continue-btn"
          onClick={onContinue}
          className="mt-4 h-10 w-full rounded-xl bg-emerald-500 text-xs font-extrabold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {canClose
            ? 'Oyuna Devam Et'
            : `Lütfen Bekle (${secondsLeft} sn)...`}
        </button>
      </div>
    </div>
  );
}
