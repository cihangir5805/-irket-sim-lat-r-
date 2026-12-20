import { PRODUCT_TEMPLATES } from '../data/gameData';
import type { GameState } from '../types/game';
import {
  formatDuration,
  formatMoney,
  getDeliverySeconds,
  getProductBuyCost,
} from '../utils/gameLogic';

interface LogisticsTabProps {
  state: GameState;
  onOrderProduct: (
    branchId: number,
    shelfId: string,
    productId: string,
    qty: number
  ) => void;
}

export default function LogisticsTab({
  state,
  onOrderProduct,
}: LogisticsTabProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-[#151e31] p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-white">
            🚚 Yoldaki Sevkiyatlar ({state.shipments.length})
          </h2>
        </div>

        {state.shipments.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/10 bg-[#0f172a] p-4 text-center text-xs text-slate-400">
            Şu anda yolda teslimat aracı yok. Aşağıdan yeni sevkiyat başlatabilirsin.
          </p>
        ) : (
          <div className="space-y-2.5">
            {state.shipments.map((ship) => {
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
                  className="rounded-xl border border-white/5 bg-[#0f172a] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">
                      {ship.productIcon} {ship.productName}{' '}
                      <span className="text-emerald-400">+{ship.quantity}</span>{' '}
                      <span className="text-slate-400">
                        ({ship.branchId}. Şube)
                      </span>
                    </span>
                    <span className="mono font-bold text-sky-300">
                      {formatDuration(ship.remainingSeconds)}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
                    <div
                      className="h-full bg-sky-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-white/10 bg-[#151e31] p-4">
        <h3 className="mb-3 font-display text-base font-bold text-white">
          📦 Toptancı Kataloğu
        </h3>

        <div className="space-y-3">
          {state.markets.map((branch) => (
            <div
              key={branch.id}
              className="rounded-xl border border-white/10 bg-[#0f172a] p-3"
            >
              <div className="mb-2 flex items-center justify-between text-xs">
                <strong className="text-emerald-300">{branch.name}</strong>
                <span className="text-slate-400">
                  Aktif Sevkiyat:{' '}
                  {state.shipments.filter((s) => s.branchId === branch.id).length}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {PRODUCT_TEMPLATES.map((tpl) => {
                  const shelf = branch.shelves.find((s) => s.id === tpl.shelfId);
                  const prod = shelf?.products.find((p) => p.id === tpl.id);
                  if (!shelf || !prod) return null;
                  const buyCost = getProductBuyCost(state, tpl);
                  const seconds = getDeliverySeconds(state, tpl.deliverySeconds);
                  const incomingQty = state.shipments
                    .filter(
                      (s) => s.branchId === branch.id && s.productId === tpl.id
                    )
                    .reduce((sum, s) => sum + s.quantity, 0);
                  const missing = Math.max(
                    0,
                    tpl.maxStock - prod.stock - incomingQty
                  );
                  const qty = Math.min(5, missing);
                  const cost = qty * buyCost;

                  return (
                    <div
                      key={tpl.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-[#151e31]/80 px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-white">
                          {tpl.icon} {tpl.name}
                        </div>
                        <div className="mono text-[11px] text-slate-400">
                          {prod.stock}/{tpl.maxStock} · {seconds}sn
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={qty <= 0 || state.money < cost}
                        onClick={() =>
                          onOrderProduct(branch.id, tpl.shelfId, tpl.id, qty)
                        }
                        className="h-8 shrink-0 rounded-lg bg-sky-600 px-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
                      >
                        {missing === 0
                          ? incomingQty > 0
                            ? 'Yolda'
                            : 'Dolu'
                          : `+${qty} (${formatMoney(cost)})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
