import type { GameState } from '../types/game';
import {
  formatMoney,
  getCustomerMultiplier,
  getDeliverySeconds,
  getNewBranchCost,
  getProductBuyCost,
  getProductTemplate,
  getShelfTemplate,
} from '../utils/gameLogic';

interface MarketsTabProps {
  state: GameState;
  onSelectBranch: (branchId: number) => void;
  onBuyNewBranch: () => void;
  onOrderProduct: (
    branchId: number,
    shelfId: string,
    productId: string,
    qty: number
  ) => void;
  onOrderShelfAll: (branchId: number, shelfId: string) => void;
  onOrderAllShelves: (branchId: number) => void;
  onGoToUpgrades: () => void;
}

export default function MarketsTab({
  state,
  onSelectBranch,
  onBuyNewBranch,
  onOrderProduct,
  onOrderShelfAll,
  onOrderAllShelves,
  onGoToUpgrades,
}: MarketsTabProps) {
  const branch =
    state.markets.find((m) => m.id === state.activeBranchId) || state.markets[0];
  const nextBranchId = state.markets.length + 1;
  const nextCost = getNewBranchCost(state, nextBranchId);
  const branchShipments = state.shipments.filter((s) => s.branchId === branch.id);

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

        <button
          type="button"
          disabled={state.money < nextCost}
          onClick={onBuyNewBranch}
          className="h-9 rounded-lg bg-sky-600 px-3 text-xs font-bold text-white transition hover:bg-sky-500 disabled:opacity-40"
        >
          ➕ {nextBranchId}. Şube ({formatMoney(nextCost)})
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-[#151e31] p-4">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            {branch.name}
          </h2>
          <p className="mono mt-0.5 text-xs text-slate-400">
            Müşteri x{getCustomerMultiplier(state).toFixed(2)} · Yoldaki:{' '}
            {branchShipments.length} araç
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onGoToUpgrades}
            className="h-9 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
          >
            ⬆️ Yükseltmeler
          </button>
          <button
            type="button"
            onClick={() => onOrderAllShelves(branch.id)}
            className="h-9 rounded-lg bg-amber-500 px-3 text-xs font-bold text-amber-950 hover:bg-amber-400"
          >
            🚚 Tüm Eksikleri Doldur
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {branch.shelves.map((shelf) => {
          const shelfTpl = getShelfTemplate(shelf.id);
          if (!shelfTpl) return null;
          return (
            <div
              key={shelf.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#151e31] p-3.5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{shelfTpl.icon}</span>
                  <div>
                    <div className="text-sm font-bold text-white">
                      {shelfTpl.name}{' '}
                      <span className="mono text-xs text-sky-300">
                        Sv.{shelf.level}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOrderShelfAll(branch.id, shelf.id)}
                  className="h-8 rounded-lg border border-white/10 bg-slate-800 px-2.5 text-xs font-semibold text-amber-300 hover:bg-slate-700"
                >
                  📦 Doldur
                </button>
              </div>

              <div className="space-y-2">
                {shelf.products.map((prod) => {
                  const tpl = getProductTemplate(prod.id);
                  if (!tpl) return null;
                  const buyCost = getProductBuyCost(state, tpl);
                  const seconds = getDeliverySeconds(state, tpl.deliverySeconds);
                  const sellPrice = Math.round(
                    tpl.sellPrice * (1 + (shelf.level - 1) * 0.25)
                  );
                  const incoming = branchShipments
                    .filter((s) => s.productId === prod.id)
                    .sort((a, b) => a.remainingSeconds - b.remainingSeconds);
                  const incomingQty = incoming.reduce((sum, s) => sum + s.quantity, 0);
                  const missing = Math.max(0, tpl.maxStock - prod.stock - incomingQty);
                  const qty = Math.min(5, missing);
                  const cost = qty * buyCost;
                  const pct = Math.round((prod.stock / tpl.maxStock) * 100);

                  return (
                    <div
                      key={prod.id}
                      className="rounded-lg border border-white/5 bg-[#0f172a] px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-white">
                            {tpl.icon} {tpl.name}
                          </div>
                          <div className="mono text-[11px] text-slate-400">
                            Alış {formatMoney(buyCost)} · Satış{' '}
                            <b className="text-emerald-400">
                              {formatMoney(sellPrice)}
                            </b>{' '}
                            · {seconds}sn
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <div className="mono text-xs font-bold text-slate-200">
                              {prod.stock}/{tpl.maxStock}
                            </div>
                            {incomingQty > 0 && (
                              <div className="mono text-[10px] text-sky-300">
                                🚚 +{incomingQty} ({incoming[0].remainingSeconds}sn)
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={qty <= 0 || state.money < cost}
                            onClick={() =>
                              onOrderProduct(branch.id, shelf.id, prod.id, qty)
                            }
                            className="h-8 rounded-lg border border-white/10 bg-slate-800 px-2.5 text-xs font-semibold text-amber-300 hover:bg-slate-700 disabled:opacity-40"
                          >
                            {missing === 0
                              ? incomingQty > 0
                                ? 'Yolda'
                                : 'Dolu'
                              : `+${qty} (${formatMoney(cost)})`}
                          </button>
                        </div>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
                        <div
                          className={`h-full transition-all ${
                            pct === 0
                              ? 'bg-red-500'
                              : pct < 35
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
