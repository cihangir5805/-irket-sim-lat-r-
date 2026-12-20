import { MALL_FLOORS } from '../data/gameData';
import type { GameState } from '../types/game';
import {
  computeBulkBuy,
  formatDuration,
  formatMoney,
  getMallFloorIncome,
  getMallFloorUpgradeCost,
} from '../utils/gameLogic';

interface MallTabProps {
  state: GameState;
  onUnlockFloor: (floorId: string) => void;
  onUpgradeFloor: (floorId: string, mode: 'one' | 'max') => void;
  onHireManager: (floorId: string) => void;
  onTriggerEvent: () => void;
}

export default function MallTab({
  state,
  onUnlockFloor,
  onUpgradeFloor,
  onHireManager,
  onTriggerEvent,
}: MallTabProps) {
  const now = Date.now();
  const unlockedCount = state.mall.filter((f) => f.unlocked).length;
  const boostActive = now < state.mallBoostUntil;
  const eventCost = 500 * Math.max(1, unlockedCount);
  const reversedFloors = [...MALL_FLOORS].reverse();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#151e31] p-4">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            🏢 Katlı AVM ({unlockedCount}/5)
          </h2>
          <p className="text-xs text-slate-400">
            Her kat 50. seviyeye kadar gelişir ve her saniye gelir verir.
          </p>
        </div>

        <button
          type="button"
          disabled={boostActive || unlockedCount === 0 || state.money < eventCost}
          onClick={onTriggerEvent}
          className="h-9 rounded-lg bg-violet-600 px-3.5 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-40"
        >
          {boostActive
            ? `🔥 2x Şenlik (${formatDuration((state.mallBoostUntil - now) / 1000)})`
            : `🎉 2x Kampanya (${formatMoney(eventCost)})`}
        </button>
      </div>

      <div className="space-y-3">
        {reversedFloors.map((tpl) => {
          const idx = tpl.floor - 1;
          const floorState = state.mall[idx];
          const canUnlock = idx === 0 || state.mall[idx - 1]?.unlocked;

          if (!floorState.unlocked) {
            return (
              <div
                key={tpl.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-white/15 bg-[#151e31]/70 p-3.5"
              >
                <div className="flex items-center gap-3">
                  <span className="mono rounded-md bg-violet-500/20 px-2 py-1 text-xs font-bold text-violet-300">
                    {tpl.floor}. KAT
                  </span>
                  <span className="text-2xl">{tpl.icon}</span>
                  <div>
                    <div className="text-sm font-bold text-white">{tpl.name}</div>
                    <div className="text-xs text-slate-400">{tpl.desc}</div>
                    <div className="mono text-xs text-amber-300">
                      +{formatMoney(tpl.baseIncome)}/sn
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canUnlock || state.money < tpl.unlockCost}
                  onClick={() => onUnlockFloor(tpl.id)}
                  className="h-9 rounded-lg bg-violet-600 px-3.5 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-40"
                >
                  {canUnlock
                    ? `İnşa Et (${formatMoney(tpl.unlockCost)})`
                    : `Önce ${tpl.floor - 1}. Katı Aç`}
                </button>
              </div>
            );
          }

          const income = getMallFloorIncome(state, floorState, tpl, now);
          const plan = computeBulkBuy(floorState.level, 50, state.money, (lvl) =>
            getMallFloorUpgradeCost(tpl, lvl)
          );
          const managerCost = Math.floor(tpl.unlockCost * 0.75);

          return (
            <div
              key={tpl.id}
              className="rounded-xl border border-violet-500/40 bg-[#151e31] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="mono rounded-md bg-violet-600 px-2 py-1 text-xs font-bold text-white">
                    {tpl.floor}. KAT
                  </span>
                  <span className="text-2xl">{tpl.icon}</span>
                  <div>
                    <div className="text-sm font-bold text-white">
                      {tpl.name}{' '}
                      <span className="mono text-xs text-violet-300">
                        Sv.{floorState.level}/50
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">{tpl.desc}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Kat Geliri</div>
                  <div className="mono text-sm font-bold text-emerald-400">
                    +{formatMoney(income)}/sn
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                <button
                  type="button"
                  disabled={!plan.canBuyOne}
                  onClick={() => onUpgradeFloor(tpl.id, 'one')}
                  className="h-8.5 rounded-lg bg-violet-600 px-3 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-40"
                >
                  {plan.isMaxed
                    ? 'Maksimum (50)'
                    : `+1 · ${formatMoney(plan.nextSingleCost)}`}
                </button>
                {!plan.isMaxed && (
                  <button
                    type="button"
                    disabled={!plan.canBuyMax}
                    onClick={() => onUpgradeFloor(tpl.id, 'max')}
                    className="h-8.5 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
                  >
                    {plan.levelsToBuy > 0
                      ? `Maks (+${plan.levelsToBuy}) · ${formatMoney(plan.totalCost)}`
                      : 'Maks'}
                  </button>
                )}

                <div className="ml-auto">
                  {floorState.hasManager ? (
                    <span className="text-xs font-bold text-emerald-400">
                      ✅ Müdür (+%40)
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={state.money < managerCost}
                      onClick={() => onHireManager(tpl.id)}
                      className="h-8.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
                    >
                      Müdür Al ({formatMoney(managerCost)})
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
