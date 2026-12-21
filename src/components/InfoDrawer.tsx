import {
  Info,
  Maximize2,
  Minimize2,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SOCIAL_LINKS } from '../data/gameData';
import type { LeaderboardRow } from '../types/game';
import { formatMoney, xpForLevel } from '../utils/gameLogic';

interface InfoDrawerProps {
  open: boolean;
  onClose: () => void;
  leaderboard: LeaderboardRow[];
  playerLevel: number;
  playerXp: number;
  playerName: string;
  totalEarned: number;
  totalSales: number;
  soundEnabled: boolean;
  isFullscreen: boolean;
  canFullscreen: boolean;
  isOnline: boolean;
  onToggleSound: () => void;
  onToggleFullscreen: () => void;
  onOpenReset: () => void;
}

export default function InfoDrawer({
  open,
  onClose,
  leaderboard,
  playerLevel,
  playerXp,
  playerName,
  totalEarned,
  totalSales,
  soundEnabled,
  isFullscreen,
  canFullscreen,
  isOnline,
  onToggleSound,
  onToggleFullscreen,
  onOpenReset,
}: InfoDrawerProps) {
  if (!open) return null;

  const xpNeeded = xpForLevel(playerLevel);
  const xpPct = playerLevel >= 50 ? 100 : Math.min(100, Math.round((playerXp / xpNeeded) * 100));
  const selfRow = leaderboard.find((r) => r.isSelf);

  return (
    <div
      className="fixed inset-0 z-[110] flex bg-black/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Profil ve Liderlik Tablosu"
        onClick={(e) => e.stopPropagation()}
        className="safe-pt safe-pb safe-px flex h-full w-full max-w-sm flex-col border-r border-white/10 bg-[#151e31] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Info className="h-4.5 w-4.5 text-sky-400" />
            <h2 className="font-display text-base font-bold text-white">
              Profil & Sıralama
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <section className="space-y-2.5 rounded-xl border border-white/10 bg-[#0f172a] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-400">Patron Profili</div>
                <div className="text-sm font-bold text-white">{playerName}</div>
              </div>
              <div className="text-right">
                <div className="mono text-sm font-bold text-sky-300">
                  Sv.{playerLevel}/50
                </div>
                <div className="mono text-[11px] text-slate-400">
                  {playerLevel >= 50 ? 'Maks Seviye' : `${Math.floor(playerXp)}/${xpNeeded} XP`}
                </div>
              </div>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full bg-sky-400 transition-all"
                style={{ width: `${xpPct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-white/5 bg-slate-900/80 px-2.5 py-2">
                <span className="text-slate-400">Skor (Ciro): </span>
                <b className="mono text-emerald-400">{formatMoney(totalEarned)}</b>
              </div>
              <div className="rounded-lg border border-white/5 bg-slate-900/80 px-2.5 py-2">
                <span className="text-slate-400">Satış: </span>
                <b className="mono text-amber-300">
                  {totalSales.toLocaleString('tr-TR')}
                </b>
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
                <span>Liderlik Tablosu (Tüm Oyuncular)</span>
              </div>
              <span className="mono text-[11px] text-slate-400">
                {selfRow ? `Sıran: #${selfRow.rank} · ` : ''}
                {isOnline ? 'Canlı' : 'Yerel'}
              </span>
            </div>

            <div className="space-y-1.5" data-testid="leaderboard-list">
              {leaderboard.map((row) => {
                const badge =
                  row.rank === 1
                    ? '🥇'
                    : row.rank === 2
                    ? '🥈'
                    : row.rank === 3
                    ? '🥉'
                    : `#${row.rank}`;
                return (
                  <div
                    key={row.uid}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      row.isSelf
                        ? 'border-emerald-400/50 bg-emerald-500/12'
                        : 'border-white/10 bg-[#0f172a]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="mono w-7 shrink-0 text-center text-xs font-bold text-amber-300">
                        {badge}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-white">
                            {row.name}
                          </span>
                          {row.isSelf && (
                            <span className="text-[11px] font-semibold text-emerald-300">
                              (Sen)
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {row.online ? '🟢 Çevrimiçi' : '⚪ Çevrimdışı'}
                        </div>
                      </div>
                    </div>
                    <div className="mono shrink-0 text-xs font-bold text-sky-300">
                      Sv.{row.level}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-2 rounded-xl border border-white/10 bg-[#0f172a] p-3.5">
            <div className="text-xs font-bold tracking-wide text-slate-300">
              📱 SOSYAL MEDYA
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={SOCIAL_LINKS.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-200 hover:bg-red-500/20"
              >
                ▶ YouTube
              </a>
              <a
                href={SOCIAL_LINKS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-2 text-xs font-bold text-fuchsia-200 hover:bg-fuchsia-500/20"
              >
                📸 Instagram
              </a>
            </div>
          </section>
        </div>

        <div className="grid grid-cols-3 gap-2 border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-800 px-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span>{soundEnabled ? 'Ses' : 'Sessiz'}</span>
          </button>

          {canFullscreen ? (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-800 px-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              <span>{isFullscreen ? 'Çık' : 'Tam Ekran'}</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReset();
            }}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/12 px-2 text-xs font-semibold text-red-300 hover:bg-red-500/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Sıfırla</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
