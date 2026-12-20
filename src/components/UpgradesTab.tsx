import type { MouseEvent } from 'react';
import { SHOP_UPGRADES } from '../data/gameData';
import type { GameState } from '../types/game';
import {
  computeBulkBuy,
  formatMoney,
  getBranchPassiveIncome,
  getShelfTemplate,
  getShelfUpgradeCost,
  getShopMainUpgradeCost,
  getShopModuleUpgradeCost,
  getStaffCost,
} from '../utils/gameLogic';

interface UpgradesTabProps {
  state: GameState;
  onSelectBranch: (branchId: number) => void;
  onUpgradeShopMain: (
    branchId: number,
    mode: 'one' | 'max',
    e: MouseEvent<HTMLButtonElement>
  ) => void;
  onUpgradeShopModule: (
    branchId: number,
    upgradeId: string,
    mode: 'one' | 'max',
    e: MouseEvent<HTMLButtonElement>
  ) => void;
  onUpgradeShelf: (
    branchId: number,
    shelfId: string,
    mode: 'one' | 'max'
  ) => void;
  onHireStaff: (branchId: number, kind: 'cashier' | 'restocker') => void;
}

export default function UpgradesTab({
  state,
  onSelectBranch,
  onUpgradeShopMain,
  onUpgradeShopModule,
  onUpgradeShelf,
  onHireStaff,
}: UpgradesTabProps) {
  const branch =
    state.markets.find((m) => m.id === state.activeBranchId) || state.markets[0];
  const passiveIncome = getBranchPassiveIncome(branch);
  const mainPlan = computeBulkBuy(branch.shopLevel, 50, state.money, (lvl) =>
    getShopMainUpgradeCost(state, lvl, branch.id)
  );
  const cashierCost = getStaffCost(state, 'cashier', branch.id);
  const restockerCost = getStaffCost(state, 'restocker', branch.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {state.markets.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectBranch(m.id)}
              className={`h-9 rounded-lg border px-3 text-xs font-semibold transition ${
                m.id === branch.id
                  ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-[#151e31] text-slate-300 hover:bg-slate-800'
              }`}
            >
              🏪 {m.id}. Şube · Sv.{m.shopLevel}
            </button>
          ))}
        </div>
        <div className="mono text-xs font-bold text-amber-300">
          Şube Pasif Gelir: +{formatMoney(passiveIncome)}/sn
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-[#151e31] p-4">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            🏢 {branch.id}. Şube Ana Dükkan · Sv.{branch.shopLevel}/50
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Her ana seviye şubeye +{formatMoney(24 * branch.id)}/sn pasif gelir ekler.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!mainPlan.canBuyOne}
            onClick={(e) => onUpgradeShopMain(branch.id, 'one', e)}
            className="h-9 rounded-lg bg-amber-500 px-3 text-xs font-bold text-amber-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {mainPlan.isMaxed
              ? 'Maksimum (50)'
              : `+1 · ${formatMoney(mainPlan.nextSingleCost)}`}
          </button>
          {!mainPlan.isMaxed && (
            <button
              type="button"
              disabled={!mainPlan.canBuyMax}
              onClick={(e) => onUpgradeShopMain(branch.id, 'max', e)}
              className="h-9 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {mainPlan.levelsToBuy > 0
                ? `Maks (+${mainPlan.levelsToBuy}) · ${formatMoney(mainPlan.totalCost)}`
                : 'Maks (Yetersiz)'}
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#151e31] p-4">
        <div className="mb-3 border-b border-white/10 pb-2.5">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              ⚙️ Dükkan İçi Gelir Sistemleri
            </h3>
            <p className="text-xs text-slate-400">
              Tüm sistemler 50. seviyeye kadar tek tek veya parana göre Maks ile yükseltilir.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {SHOP_UPGRADES.map((tpl) => {
            const currentLvl = branch.shopUpgrades[tpl.id] || 0;
            const plan = computeBulkBuy(currentLvl, tpl.maxLevel, state.money, (lvl) =>
              getShopModuleUpgradeCost(state, tpl, lvl)
            );
            const currentInc = currentLvl * tpl.baseIncome * branch.id;
            const perLvlInc = tpl.baseIncome * branch.id;

            return (
              <div
                key={tpl.id}
                data-testid={`upgrade-card-${tpl.id}`}
                className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#0f172a] p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-white">{tpl.name}</strong>
                    <span className="mono text-xs font-bold text-amber-300">
                      Sv.{currentLvl}/{tpl.maxLevel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {tpl.desc}
                  </p>
                  <div className="mono mt-2 text-xs text-emerald-400">
                    Mevcut: +{formatMoney(currentInc)}/sn · Seviye başı +
                    {formatMoney(perLvlInc)}/sn
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-white/5 pt-2.5">
                  <button
                    type="button"
                    disabled={!plan.canBuyOne}
                    data-testid={`buy-one-${tpl.id}`}
                    onClick={(e) => onUpgradeShopModule(branch.id, tpl.id, 'one', e)}
                    className="h-8.5 flex-1 rounded-lg bg-emerald-500 px-2.5 text-xs font-bold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {plan.isMaxed
                      ? 'Maksimum (50)'
                      : `+1 · ${formatMoney(plan.nextSingleCost)}`}
                  </button>
                  {!plan.isMaxed && (
                    <button
                      type="button"
                      disabled={!plan.canBuyMax}
                      data-testid={`buy-max-${tpl.id}`}
                      onClick={(e) => onUpgradeShopModule(branch.id, tpl.id, 'max', e)}
                      className="h-8.5 flex-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {plan.levelsToBuy > 0
                        ? `Maks (+${plan.levelsToBuy}) · ${formatMoney(plan.totalCost)}`
                        : 'Maks (Yetersiz)'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#151e31] p-4">
        <div className="mb-3 border-b border-white/10 pb-2.5">
          <h3 className="font-display text-base font-bold text-white">
            🏷️ Reyon Fiyat Yükseltmeleri
          </h3>
          <p className="text-xs text-slate-400">
            Her reyon seviyesi satış fiyatını +%25 artırır (En fazla 50. seviye).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {branch.shelves.map((shelf) => {
            const tpl = getShelfTemplate(shelf.id);
            if (!tpl) return null;
            const plan = computeBulkBuy(shelf.level, 50, state.money, (lvl) =>
              getShelfUpgradeCost(state, tpl.upgradeBaseCost, lvl)
            );
            return (
              <div
                key={shelf.id}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/10 bg-[#0f172a] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{tpl.icon}</span>
                    <span className="text-sm font-semibold text-white">
                      {tpl.name}
                    </span>
                  </div>
                  <span className="mono text-xs font-bold text-sky-300">
                    Sv.{shelf.level}/50
                  </span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!plan.canBuyOne}
                    onClick={() => onUpgradeShelf(branch.id, shelf.id, 'one')}
                    className="h-8 flex-1 rounded-lg border border-white/10 bg-slate-800 px-2.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {plan.isMaxed
                      ? 'Maksimum'
                      : `+1 · ${formatMoney(plan.nextSingleCost)}`}
                  </button>
                  {!plan.isMaxed && (
                    <button
                      type="button"
                      disabled={!plan.canBuyMax}
                      onClick={() => onUpgradeShelf(branch.id, shelf.id, 'max')}
                      className="h-8 flex-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {plan.levelsToBuy > 0
                        ? `Maks (+${plan.levelsToBuy}) · ${formatMoney(plan.totalCost)}`
                        : 'Maks'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#151e31] p-3.5">
          <div>
            <div className="text-sm font-bold text-white">👩‍💼 Kasiyer</div>
            <div className="text-xs text-slate-400">
              Her saniye müşteri sepetine ekstra ürün ekler.
            </div>
          </div>
          {branch.hasCashier ? (
            <span className="text-xs font-bold text-emerald-400">Aktif</span>
          ) : (
            <button
              type="button"
              disabled={state.money < cashierCost}
              onClick={() => onHireStaff(branch.id, 'cashier')}
              className="h-9 shrink-0 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-emerald-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              Al ({formatMoney(cashierCost)})
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#151e31] p-3.5">
          <div>
            <div className="text-sm font-bold text-white">
              🧑‍🔧 Lojistik Sorumlusu
            </div>
            <div className="text-xs text-slate-400">
              Azalan ürünler için otomatik sipariş verir.
            </div>
          </div>
          {branch.hasRestocker ? (
            <span className="text-xs font-bold text-sky-300">Aktif</span>
          ) : (
            <button
              type="button"
              disabled={state.money < restockerCost}
              onClick={() => onHireStaff(branch.id, 'restocker')}
              className="h-9 shrink-0 rounded-lg bg-sky-600 px-3 text-xs font-bold text-white hover:bg-sky-500 disabled:opacity-40"
            >
              Al ({formatMoney(restockerCost)})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
