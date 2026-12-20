import type { MouseEvent } from 'react';
import { AD_CAMPAIGNS } from '../data/gameData';
import type { FeedEntry, GameState, GameTab } from '../types/game';
import { formatDuration, formatMoney } from '../utils/gameLogic';

interface SidebarFeedProps {
  state: GameState;
  feedEntries: FeedEntry[];
  onSwitchTab: (tab: GameTab) => void;
  onClaimQuest: (questId: string, e: MouseEvent<HTMLButtonElement>) => void;
}

export default function SidebarFeed({
  state,
  feedEntries,
  onSwitchTab,
  onClaimQuest,
}: SidebarFeedProps) {
  const now = Date.now();
  const activeAds = AD_CAMPAIGNS.filter(
    (c) => state.ads[c.id] && state.ads[c.id].activeUntil > now
  );

  return (
    <aside className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-[#151e31] p-3.5">
        <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-display text-sm font-bold text-white">
            📅 Gün {state.dayNumber} Görevleri
          </span>
          <button
            type="button"
            onClick={() => onSwitchTab('quests')}
            className="mono text-xs font-semibold text-sky-300 hover:underline"
          >
            {formatDuration(state.daySecondsRemaining)}
          </button>
        </div>

        <div className="space-y-2">
          {state.dailyQuests.map((q) => {
            const done = q.progress >= q.target;
            const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
            return (
              <div
                key={q.id}
                className="rounded-lg border border-white/5 bg-[#0f172a] p-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`font-semibold ${
                      q.claimed ? 'text-emerald-300 line-through' : 'text-slate-100'
                    }`}
                  >
                    {q.title}
                  </span>
                  <span className="mono text-slate-400">
                    {Math.min(q.progress, q.target)}/{q.target}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
                  <div
                    className={`h-full transition-all ${
                      done ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="mono text-[11px] text-amber-300">
                    +{formatMoney(q.rewardMoney)} · +{q.rewardPop} Pop
                  </span>
                  {done && !q.claimed ? (
                    <button
                      type="button"
                      onClick={(e) => onClaimQuest(q.id, e)}
                      className="h-6 rounded-md bg-emerald-500 px-2 text-[11px] font-bold text-emerald-950"
                    >
                      Ödülü Al
                    </button>
                  ) : q.claimed ? (
                    <span className="text-[11px] font-bold text-emerald-400">
                      Alındı
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#151e31] p-3.5">
        <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-display text-sm font-bold text-white">
            🚚 Yoldaki Sevkiyatlar
          </span>
          <button
            type="button"
            onClick={() => onSwitchTab('logistics')}
            className="text-xs font-semibold text-sky-300 hover:underline"
          >
            Tümü ({state.shipments.length})
          </button>
        </div>

        <div className="max-h-44 space-y-2 overflow-y-auto">
          {state.shipments.length === 0 ? (
            <p className="text-xs text-slate-400">Şu an yolda araç yok.</p>
          ) : (
            state.shipments.slice(0, 6).map((ship) => {
              const pct = Math.min(
                100,
                Math.max(
                  0,
                  Math.round(
                    ((ship.totalSeconds - ship.remainingSeconds) /
                      ship.totalSeconds) *
                      100
                  )
                )
              );
              return (
                <div
                  key={ship.id}
                  className="rounded-lg border border-white/5 bg-[#0f172a] p-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-slate-200">
                      {ship.productIcon} {ship.productName} (+{ship.quantity})
                    </span>
                    <span className="mono shrink-0 font-bold text-sky-300">
                      {ship.remainingSeconds} sn
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-950">
                    <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {activeAds.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-[#151e31] p-3.5">
          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-display text-sm font-bold text-white">
              📢 Aktif Reklamlar
            </span>
          </div>
          <div className="space-y-1.5">
            {activeAds.map((c) => {
              const sec = Math.ceil((state.ads[c.id].activeUntil - now) / 1000);
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-white/5 bg-[#0f172a] px-2.5 py-1.5 text-xs"
                >
                  <span>
                    {c.icon} {c.name}{' '}
                    <b className="text-pink-400">(+{c.popBoost})</b>
                  </span>
                  <span className="mono font-bold text-emerald-400">{sec} sn</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-[#151e31] p-3.5">
        <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-display text-sm font-bold text-white">
            🧾 Canlı İşlemler
          </span>
          <span className="mono text-xs text-slate-400">
            {state.totalSales} İşlem
          </span>
        </div>

        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {feedEntries.map((entry, idx) => (
            <div
              key={`${entry.time}-${idx}`}
              className="flex items-start justify-between gap-2 rounded-lg border border-white/5 bg-[#0f172a] px-2.5 py-2 text-xs leading-snug"
            >
              <span className="text-slate-200">
                <span className="mono mr-1.5 text-[10px] text-slate-500">
                  [{entry.time}]
                </span>
                {entry.msg}
              </span>
              {entry.amount && (
                <span className="mono shrink-0 font-bold text-emerald-400">
                  {entry.amount}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
