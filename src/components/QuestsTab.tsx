import type { MouseEvent } from 'react';
import type { GameState } from '../types/game';
import { formatDuration, formatMoney } from '../utils/gameLogic';

interface QuestsTabProps {
  state: GameState;
  onClaimQuest: (questId: string, e: MouseEvent<HTMLButtonElement>) => void;
  onClaimBonus: () => void;
}

export default function QuestsTab({
  state,
  onClaimQuest,
  onClaimBonus,
}: QuestsTabProps) {
  const dayPct = Math.round(((90 - state.daySecondsRemaining) / 90) * 100);
  const completedCount = state.dailyQuests.filter(
    (q) => q.progress >= q.target
  ).length;
  const allClaimed =
    state.dailyQuests.length > 0 && state.dailyQuests.every((q) => q.claimed);
  const grandBonus = Math.round(1000 * (1 + (state.dayNumber - 1) * 0.35));

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-[#151e31] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              📅 Gün {state.dayNumber} Görevleri
            </h2>
            <p className="text-xs text-slate-400">
              Tamamlanan: {completedCount}/{state.dailyQuests.length}
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Yeni Güne</div>
            <div className="mono text-sm font-bold text-sky-300">
              {formatDuration(state.daySecondsRemaining)}
            </div>
          </div>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
          <div
            className="h-full bg-amber-400 transition-all"
            style={{ width: `${dayPct}%` }}
          />
        </div>
      </div>

      <div className="space-y-3">
        {state.dailyQuests.map((q) => {
          const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
          const done = q.progress >= q.target;
          return (
            <div
              key={q.id}
              className={`rounded-xl border bg-[#151e31] p-4 ${
                q.claimed
                  ? 'border-emerald-500/35'
                  : done
                  ? 'border-amber-400/50'
                  : 'border-white/10'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-white">
                    {q.title}{' '}
                    {q.claimed && (
                      <span className="text-xs text-emerald-400">✓ Alındı</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{q.desc}</p>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950">
                      <div
                        className={`h-full transition-all ${
                          done ? 'bg-emerald-500' : 'bg-sky-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="mono text-xs text-slate-300">
                      {Math.min(q.progress, q.target)} / {q.target}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span className="mono text-xs text-amber-300">
                    +{formatMoney(q.rewardMoney)} · +{q.rewardPop} Pop
                  </span>
                  <button
                    type="button"
                    disabled={!done || q.claimed}
                    onClick={(e) => onClaimQuest(q.id, e)}
                    className={`h-9 rounded-lg px-3.5 text-xs font-bold transition disabled:opacity-50 ${
                      done && !q.claimed
                        ? 'bg-emerald-500 text-emerald-950 hover:bg-emerald-400'
                        : 'border border-white/10 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {q.claimed ? 'Tamamlandı' : done ? 'Ödülü Al' : 'Devam Ediyor'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4">
        <div>
          <div className="font-display text-sm font-bold text-white">
            🎁 Gün {state.dayNumber} Büyük Tamamlama Bonusu
          </div>
          <div className="text-xs text-amber-200">
            3 görevi de bitirince +{formatMoney(grandBonus)} ve +10 Popülerlik kazan!
          </div>
        </div>
        <button
          type="button"
          disabled={!allClaimed || state.dailyBonusClaimed}
          onClick={onClaimBonus}
          className="h-9 rounded-lg bg-amber-500 px-3.5 text-xs font-bold text-amber-950 hover:bg-amber-400 disabled:opacity-40"
        >
          {state.dailyBonusClaimed
            ? 'Bonus Alındı'
            : allClaimed
            ? 'Büyük Bonusu Al'
            : '3 Görevi Bitir'}
        </button>
      </div>
    </div>
  );
}
