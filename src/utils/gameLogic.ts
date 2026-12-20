import {
  AD_CAMPAIGNS,
  BRANCH_NAMES,
  CUSTOMER_NAMES,
  DIFFICULTIES,
  EXCLUDED_MESSAGE_IDS,
  EXCLUDED_NAME_PATTERNS,
  EXCLUDED_UIDS,
  MALL_FLOORS,
  MINIGAME_BEST_KEY,
  PRODUCT_TEMPLATES,
  REWARDED_AD_DAILY_LIMIT,
  SAVE_STORAGE_KEY,
  SHELF_TEMPLATES,
  SHOP_UPGRADES,
  VALID_TABS,
} from '../data/gameData';
import type {
  BulkBuyPlan,
  DailyQuest,
  DifficultyConfig,
  GameState,
  GameTab,
  GlobalChatMessage,
  LeaderboardRow,
  MallFloorState,
  MallFloorTemplate,
  MarketBranch,
  MiniGameResult,
  OnlinePlayer,
  ProductTemplate,
  QuestType,
  ShelfTemplate,
  ShopUpgradeTemplate,
} from '../types/game';

export function formatMoney(amount: number): string {
  return '₺' + Math.floor(amount).toLocaleString('tr-TR');
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return `${s} sn`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m} dk ${String(rem).padStart(2, '0')} sn`;
}

export function sanitizeName(raw: unknown, maxLen = 24): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, maxLen).trim();
}

export function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, '').toLowerCase();
}

export function isValidEmail(raw: unknown): boolean {
  const e = normalizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(e);
}

export function nameKey(raw: string): string {
  const s = sanitizeName(raw, 24);
  return s ? s.toLocaleLowerCase('tr-TR') : '';
}

export function isNameTaken(
  candidate: string,
  players: Record<string, OnlinePlayer>,
  ignoreUid = '',
  extraNames: string[] = []
): boolean {
  const target = nameKey(sanitizeName(candidate, 24));
  if (!target) return false;
  for (const p of Object.values(players)) {
    if (!p || !p.uid || (ignoreUid && p.uid === ignoreUid) || EXCLUDED_UIDS.has(p.uid)) {
      continue;
    }
    const existing = sanitizeName(p.n, 24);
    if (existing && nameKey(existing) === target) return true;
  }
  for (const extra of extraNames) {
    if (nameKey(extra) === target) return true;
  }
  return false;
}

export function isExcludedPlayerName(name: string): boolean {
  const clean = sanitizeName(name, 24);
  if (!clean) return false;
  return EXCLUDED_NAME_PATTERNS.some((re) => re.test(clean));
}

export function resolveDisplayName(
  displayName: string | null | undefined,
  email: string | null | undefined,
  maxLen = 24
): string {
  const clean = sanitizeName(displayName, maxLen);
  if (clean && !isExcludedPlayerName(clean)) return clean;
  if (typeof email === 'string' && email.includes('@')) {
    const derived = sanitizeName(
      (email.split('@')[0] || '')
        .replace(/[._-]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toLocaleUpperCase('tr-TR') + part.slice(1))
        .join(' '),
      maxLen
    );
    if (derived && !isExcludedPlayerName(derived)) return derived;
  }
  return 'Patron';
}

export function getDifficulty(state: Pick<GameState, 'v3'>): DifficultyConfig {
  return DIFFICULTIES[state?.v3?.diff || 'mid'] || DIFFICULTIES.mid;
}

export function getProductTemplate(productId: string): ProductTemplate | undefined {
  return PRODUCT_TEMPLATES.find((p) => p.id === productId);
}

export function getShelfTemplate(shelfId: string): ShelfTemplate | undefined {
  return SHELF_TEMPLATES.find((s) => s.id === shelfId);
}

export function getProductBuyCost(state: GameState, tpl: ProductTemplate): number {
  return Math.ceil(tpl.buyCost * getDifficulty(state).buyMult);
}

export function getDeliverySeconds(state: GameState, baseSeconds: number): number {
  return Math.max(5, Math.round(baseSeconds * getDifficulty(state).deliveryMult));
}

export function getNewBranchCost(state: GameState, nextBranchId: number): number {
  return Math.floor(4500 * Math.pow(2.5, nextBranchId - 2) * getDifficulty(state).costMult);
}

export function getShopMainUpgradeCost(
  state: GameState,
  currentLevel: number,
  branchId: number
): number {
  return Math.floor(600 * branchId * Math.pow(1.65, currentLevel - 1) * getDifficulty(state).costMult);
}

export function getShopModuleUpgradeCost(
  state: GameState,
  tpl: ShopUpgradeTemplate,
  currentLevel: number
): number {
  return Math.floor(tpl.baseCost * Math.pow(tpl.costGrowth, Number(currentLevel)) * getDifficulty(state).costMult);
}

export function getShelfUpgradeCost(
  state: GameState,
  baseCost: number,
  currentLevel: number
): number {
  return Math.floor(baseCost * Math.pow(1.7, currentLevel - 1) * getDifficulty(state).costMult);
}

export function getMallFloorUpgradeCost(
  tpl: MallFloorTemplate,
  currentLevel: number
): number {
  return Math.floor(tpl.upgradeBaseCost * Math.pow(1.6, currentLevel - 1));
}

export function getStaffCost(
  state: GameState,
  kind: 'cashier' | 'restocker',
  branchId: number
): number {
  return Math.floor((kind === 'cashier' ? 900 : 1600) * branchId * getDifficulty(state).costMult);
}

export function getAvmSlotCost(
  state: GameState,
  floor: number,
  colIndex: number,
  currentLevel: number
): number {
  return Math.floor(
    300 * floor * floor * (1 + colIndex * 0.5) * Math.pow(1.6, currentLevel) * getDifficulty(state).costMult
  );
}

export function computeBulkBuy(
  currentLevel: number,
  maxLevel: number,
  money: number,
  costFn: (lvl: number) => number
): BulkBuyPlan {
  if (currentLevel >= maxLevel) {
    return {
      levelsToBuy: 0,
      totalCost: 0,
      nextSingleCost: 0,
      canBuyOne: false,
      canBuyMax: false,
      isMaxed: true,
    };
  }
  const nextSingleCost = costFn(currentLevel);
  let levelsToBuy = 0;
  let totalCost = 0;
  let lvl = currentLevel;
  while (lvl < maxLevel) {
    const step = costFn(lvl);
    if (totalCost + step <= money) {
      totalCost += step;
      levelsToBuy += 1;
      lvl += 1;
    } else {
      break;
    }
  }
  return {
    levelsToBuy,
    totalCost,
    nextSingleCost,
    canBuyOne: money >= nextSingleCost,
    canBuyMax: levelsToBuy > 0,
    isMaxed: false,
  };
}

export function getBranchPassiveIncome(branch: MarketBranch): number {
  let income = branch.shopLevel > 1 ? (branch.shopLevel - 1) * 24 * branch.id : 0;
  SHOP_UPGRADES.forEach((tpl) => {
    const lvl = branch.shopUpgrades[tpl.id] || 0;
    if (lvl > 0) income += lvl * tpl.baseIncome * branch.id;
  });
  return income;
}

export function createBranch(id: number): MarketBranch {
  return {
    id,
    name: `${id}. Şube: ${BRANCH_NAMES[id - 1] || 'Yeni Market Şubesi'}`,
    shopLevel: 1,
    shopUpgrades: { pos: 0, lighting: 0, cooling: 0, loyalty: 0 },
    hasCashier: false,
    hasRestocker: false,
    shelves: SHELF_TEMPLATES.slice(0, 2).map((tpl) => ({
      id: tpl.id,
      level: 1,
      products: PRODUCT_TEMPLATES.filter((p) => p.shelfId === tpl.id).map((p) => ({
        id: p.id,
        stock: Math.max(2, Math.floor(p.maxStock * 0.65)),
      })),
    })),
  };
}

export function generateDailyQuests(dayNumber: number, branchCount: number): DailyQuest[] {
  const mult = Math.max(1, dayNumber * 0.45 + (branchCount - 1) * 0.6);
  const factories: Array<() => DailyQuest> = [
    () => {
      const target = Math.round(18 * Math.min(4, mult));
      return {
        id: `q-${dayNumber}-sell`,
        type: 'sell_items',
        title: 'Hızlı Kasa Trafiği',
        desc: `Bugün toplam ${target} adet ürün sat.`,
        target,
        progress: 0,
        rewardMoney: Math.round(450 * mult),
        rewardPop: 4,
        claimed: false,
      };
    },
    () => {
      const target = Math.round(6 * Math.min(3.5, mult));
      return {
        id: `q-${dayNumber}-veg`,
        type: 'sell_veg',
        title: 'Taze Manav Talebi',
        desc: `Bugün ${target} kg Sebze & Meyve sat.`,
        target,
        progress: 0,
        rewardMoney: Math.round(350 * mult),
        rewardPop: 3,
        claimed: false,
      };
    },
    () => {
      const target = Math.round(6 * Math.min(3.5, mult));
      return {
        id: `q-${dayNumber}-chips`,
        type: 'sell_chips',
        title: 'Atıştırmalık Şöleni',
        desc: `Bugün ${target} adet Cips & Atıştırmalık sat.`,
        target,
        progress: 0,
        rewardMoney: Math.round(400 * mult),
        rewardPop: 3,
        claimed: false,
      };
    },
    () => {
      const target = Math.round(1200 * mult);
      return {
        id: `q-${dayNumber}-earn`,
        type: 'earn_money',
        title: 'Günlük Ciro Hedefi',
        desc: `Bugün toplam ${formatMoney(target)} ciro elde et.`,
        target,
        progress: 0,
        rewardMoney: Math.round(650 * mult),
        rewardPop: 5,
        claimed: false,
      };
    },
    () => {
      const target = Math.min(6, 2 + Math.floor(dayNumber / 3));
      return {
        id: `q-${dayNumber}-log`,
        type: 'logistics_orders',
        title: 'Tedarik Zinciri',
        desc: `Lojistik üzerinden ${target} yeni sevkiyat başlat.`,
        target,
        progress: 0,
        rewardMoney: Math.round(500 * mult),
        rewardPop: 4,
        claimed: false,
      };
    },
    () => ({
      id: `q-${dayNumber}-upg`,
      type: 'upgrade_action',
      title: 'Mağaza Yatırımı',
      desc: 'Dükkanını, bir reyonunu veya AVM katını 1 kez geliştir.',
      target: 1,
      progress: 0,
      rewardMoney: Math.round(700 * mult),
      rewardPop: 6,
      claimed: false,
    }),
    () => ({
      id: `q-${dayNumber}-ad`,
      type: 'run_ad',
      title: 'Marka Bilinirliği',
      desc: 'Reklam Ajansı üzerinden 1 reklam kampanyası yayınla.',
      target: 1,
      progress: 0,
      rewardMoney: Math.round(550 * mult),
      rewardPop: 6,
      claimed: false,
    }),
  ];

  const offset = (dayNumber - 1) % factories.length;
  const result: DailyQuest[] = [];
  const used = new Set<QuestType>();
  for (let i = 0; i < factories.length && result.length < 3; i++) {
    const q = factories[(offset + i * 2) % factories.length]();
    if (!used.has(q.type)) {
      used.add(q.type);
      result.push(q);
    }
  }
  return result;
}

export function createInitialState(): GameState {
  const ads: GameState['ads'] = {};
  AD_CAMPAIGNS.forEach((c) => {
    ads[c.id] = { activeUntil: 0, timesRun: 0 };
  });
  return {
    money: 5000,
    totalEarned: 0,
    totalSales: 0,
    permPopularity: 10,
    activeTab: 'markets',
    activeBranchId: 1,
    soundEnabled: true,
    dayNumber: 1,
    daySecondsRemaining: 90,
    dailyQuests: generateDailyQuests(1, 1),
    dailyBonusClaimed: false,
    markets: [createBranch(1)],
    shipments: [],
    ads,
    mall: MALL_FLOORS.map((f) => ({
      id: f.id,
      unlocked: false,
      level: 1,
      hasManager: false,
    })),
    mallBoostUntil: 0,
    v3: {
      diff: null,
      lvl: 1,
      xp: 0,
      got: [],
      dem: 0,
      term: 0,
      termAt: 0,
      store: 1,
      avm: {},
      pa: 0,
      ls: 0,
      mgAt: 0,
      name: 'Patron',
      customNameEdited: false,
      loans: [],
      rewardedAdsWatched: 0,
      lastRewardedAdAt: 0,
      adHudCount: 0,
      adHudDate: '',
    },
  };
}

export function normalizeState(raw: Partial<GameState> | null | undefined): GameState {
  const base = createInitialState();
  if (!raw || !Array.isArray(raw.markets) || raw.markets.length === 0) return base;
  const tab: GameTab = VALID_TABS.includes(raw.activeTab as GameTab)
    ? (raw.activeTab as GameTab)
    : 'markets';
  return {
    ...base,
    ...raw,
    activeTab: tab,
    ads: { ...base.ads, ...(raw.ads || {}) },
    shipments: Array.isArray(raw.shipments) ? raw.shipments : [],
    dailyQuests:
      Array.isArray(raw.dailyQuests) && raw.dailyQuests.length > 0
        ? raw.dailyQuests
        : base.dailyQuests,
    mall:
      Array.isArray(raw.mall) && raw.mall.length === base.mall.length
        ? raw.mall
        : base.mall,
    v3: {
      ...base.v3,
      ...(raw.v3 || {}),
      loans: Array.isArray(raw.v3?.loans) ? raw.v3.loans : [],
    },
  };
}

export function loadSavedState(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    return raw ? normalizeState(JSON.parse(raw) as Partial<GameState>) : createInitialState();
  } catch {
    return createInitialState();
  }
}

export function cloneState<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function getTotalPopularity(state: GameState, now = Date.now()): number {
  let boost = 0;
  AD_CAMPAIGNS.forEach((c) => {
    const ad = state.ads[c.id];
    if (ad && ad.activeUntil > now) boost += c.popBoost;
  });
  return state.permPopularity + boost;
}

export function getCustomerMultiplier(state: GameState, now = Date.now()): number {
  return 1 + getTotalPopularity(state, now) / 100;
}

export function getMallFloorIncome(
  state: GameState,
  floorState: MallFloorState,
  tpl: MallFloorTemplate,
  now = Date.now()
): number {
  if (!floorState.unlocked) return 0;
  const lvlMult = Math.pow(1.35, floorState.level - 1);
  const managerMult = floorState.hasManager ? 1.4 : 1;
  const boostMult = now < state.mallBoostUntil ? 2 : 1;
  const popMult = 1 + getTotalPopularity(state, now) / 200;
  return Math.round(tpl.baseIncome * lvlMult * managerMult * boostMult * popMult);
}

export function getAvmSlotsIncome(state: GameState): number {
  let total = 0;
  for (const key in state.v3.avm) {
    const [floor, col] = key.split('_').map(Number);
    total += floor * (1 + col * 0.3) * state.v3.avm[key] * 1.2;
  }
  return total;
}

export function estimateIncomePerSecond(state: GameState, now = Date.now()): number {
  let total = 0;
  const custMult = getCustomerMultiplier(state, now);
  state.markets.forEach((branch) => {
    total += getBranchPassiveIncome(branch);
    const prices: number[] = [];
    branch.shelves.forEach((shelf) => {
      shelf.products.forEach((prod) => {
        const tpl = getProductTemplate(prod.id);
        if (prod.stock > 0 && tpl) {
          prices.push(Math.round(tpl.sellPrice * (1 + (shelf.level - 1) * 0.25)));
        }
      });
    });
    if (prices.length > 0) {
      const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
      total += avg * ((branch.hasCashier ? 2 : 1) + (custMult - 1) * 0.65) * 1.25;
    }
  });
  state.mall.forEach((floorState, idx) => {
    if (floorState.unlocked && MALL_FLOORS[idx]) {
      total += getMallFloorIncome(state, floorState, MALL_FLOORS[idx], now);
    }
  });
  const diff = getDifficulty(state);
  const mult = diff.m * (1 + ((state.v3 ? state.v3.store : 1) - 1) * 0.1) * (1 + getTotalPopularity(state, now) / 150);
  const avmIncome = getAvmSlotsIncome(state) * diff.m;
  return Math.round(total * mult + avmIncome);
}

export function xpForLevel(level: number): number {
  return 60 + level * 40;
}

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getDailyAdWatchCount(state: GameState): number {
  const today = getTodayKey();
  if (state.v3.adHudDate !== today) return 0;
  return Math.max(0, Math.min(REWARDED_AD_DAILY_LIMIT, state.v3.adHudCount || 0));
}

export function incrementDailyAdWatchCount(state: GameState): number {
  const today = getTodayKey();
  const current = state.v3.adHudDate === today ? state.v3.adHudCount || 0 : 0;
  const next = Math.min(REWARDED_AD_DAILY_LIMIT, current + 1);
  state.v3.adHudDate = today;
  state.v3.adHudCount = next;
  return next;
}

export function computeRewardedAdCashBonus(state: GameState): number {
  const income = estimateIncomePerSecond(state);
  const level = Math.max(1, state.v3.lvl || 1);
  return Math.max(1500, Math.round(Math.max(income * 30, 800 * level)));
}

export function progressQuests(state: GameState, type: QuestType, amount: number): void {
  if (amount <= 0) return;
  state.dailyQuests.forEach((q) => {
    if (q.type === type && !q.claimed) {
      q.progress = Math.min(q.target, q.progress + amount);
    }
  });
}

export function buyShopModule(
  state: GameState,
  branchId: number,
  upgradeId: string,
  mode: 'one' | 'max'
): { purchased: number; spent: number; incomeGain: number; newLevel: number } | null {
  const branch = state.markets.find((m) => m.id === branchId);
  const tpl = SHOP_UPGRADES.find((u) => u.id === upgradeId);
  if (!branch || !tpl) return null;
  const current = branch.shopUpgrades[upgradeId] || 0;
  const plan = computeBulkBuy(current, tpl.maxLevel, state.money, (lvl) =>
    getShopModuleUpgradeCost(state, tpl, lvl)
  );
  if (mode === 'one') {
    if (!plan.canBuyOne) return null;
    state.money -= plan.nextSingleCost;
    branch.shopUpgrades[upgradeId] = current + 1;
    progressQuests(state, 'upgrade_action', 1);
    return {
      purchased: 1,
      spent: plan.nextSingleCost,
      incomeGain: tpl.baseIncome * branch.id,
      newLevel: current + 1,
    };
  }
  if (!plan.canBuyMax) return null;
  state.money -= plan.totalCost;
  branch.shopUpgrades[upgradeId] = current + plan.levelsToBuy;
  progressQuests(state, 'upgrade_action', plan.levelsToBuy);
  return {
    purchased: plan.levelsToBuy,
    spent: plan.totalCost,
    incomeGain: tpl.baseIncome * branch.id * plan.levelsToBuy,
    newLevel: current + plan.levelsToBuy,
  };
}

export function buyShopMainLevel(
  state: GameState,
  branchId: number,
  mode: 'one' | 'max'
): { purchased: number; spent: number; incomeGain: number; newLevel: number } | null {
  const branch = state.markets.find((m) => m.id === branchId);
  if (!branch) return null;
  const plan = computeBulkBuy(branch.shopLevel, 50, state.money, (lvl) =>
    getShopMainUpgradeCost(state, lvl, branch.id)
  );
  if (mode === 'one') {
    if (!plan.canBuyOne) return null;
    state.money -= plan.nextSingleCost;
    branch.shopLevel += 1;
    progressQuests(state, 'upgrade_action', 1);
    return {
      purchased: 1,
      spent: plan.nextSingleCost,
      incomeGain: 24 * branch.id,
      newLevel: branch.shopLevel,
    };
  }
  if (!plan.canBuyMax) return null;
  state.money -= plan.totalCost;
  branch.shopLevel += plan.levelsToBuy;
  progressQuests(state, 'upgrade_action', plan.levelsToBuy);
  return {
    purchased: plan.levelsToBuy,
    spent: plan.totalCost,
    incomeGain: 24 * branch.id * plan.levelsToBuy,
    newLevel: branch.shopLevel,
  };
}

export function buyShelfLevel(
  state: GameState,
  branchId: number,
  shelfId: string,
  mode: 'one' | 'max'
): { purchased: number; spent: number; newLevel: number } | null {
  const shelf = state.markets
    .find((m) => m.id === branchId)
    ?.shelves.find((s) => s.id === shelfId);
  const tpl = getShelfTemplate(shelfId);
  if (!shelf || !tpl) return null;
  const plan = computeBulkBuy(shelf.level, 50, state.money, (lvl) =>
    getShelfUpgradeCost(state, tpl.upgradeBaseCost, lvl)
  );
  if (mode === 'one') {
    if (!plan.canBuyOne) return null;
    state.money -= plan.nextSingleCost;
    shelf.level += 1;
    progressQuests(state, 'upgrade_action', 1);
    return { purchased: 1, spent: plan.nextSingleCost, newLevel: shelf.level };
  }
  if (!plan.canBuyMax) return null;
  state.money -= plan.totalCost;
  shelf.level += plan.levelsToBuy;
  progressQuests(state, 'upgrade_action', plan.levelsToBuy);
  return { purchased: plan.levelsToBuy, spent: plan.totalCost, newLevel: shelf.level };
}

export function buyMallFloorLevel(
  state: GameState,
  floorId: string,
  mode: 'one' | 'max'
): { purchased: number; spent: number; newLevel: number } | null {
  const idx = MALL_FLOORS.findIndex((f) => f.id === floorId);
  const tpl = MALL_FLOORS[idx];
  const floorState = state.mall[idx];
  if (!tpl || !floorState || !floorState.unlocked) return null;
  const plan = computeBulkBuy(floorState.level, 50, state.money, (lvl) =>
    getMallFloorUpgradeCost(tpl, lvl)
  );
  if (mode === 'one') {
    if (!plan.canBuyOne) return null;
    state.money -= plan.nextSingleCost;
    floorState.level += 1;
    progressQuests(state, 'upgrade_action', 1);
    return { purchased: 1, spent: plan.nextSingleCost, newLevel: floorState.level };
  }
  if (!plan.canBuyMax) return null;
  state.money -= plan.totalCost;
  floorState.level += plan.levelsToBuy;
  progressQuests(state, 'upgrade_action', plan.levelsToBuy);
  return { purchased: plan.levelsToBuy, spent: plan.totalCost, newLevel: floorState.level };
}

export function isPlayerOnline(player: OnlinePlayer | null | undefined, now = Date.now()): boolean {
  if (!player || !player.online) return false;
  let lastSeen = player.lastSeen || 0;
  try {
    if (typeof player.updatedAt === 'number') {
      lastSeen = player.updatedAt;
    } else if (player.updatedAt && typeof player.updatedAt.toMillis === 'function') {
      lastSeen = player.updatedAt.toMillis();
    }
  } catch {
    // ignore timestamp conversion errors
  }
  return now - lastSeen < 150_000;
}

export function isVisiblePlayer(player: OnlinePlayer | null | undefined, selfUid = ''): boolean {
  if (!player || !player.uid || EXCLUDED_UIDS.has(player.uid)) return false;
  const name = sanitizeName(player.n, 24);
  if (name && EXCLUDED_NAME_PATTERNS.some((re) => re.test(name))) return false;
  if (selfUid && player.uid === selfUid) return true;
  return !!name;
}

function extractSeconds(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.floor(value > 1e12 ? value / 1000 : value);
  }
  if (typeof value === 'object') {
    const obj = value as { seconds?: number; toMillis?: () => number };
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return Math.floor(obj.seconds);
    }
    if (typeof obj.toMillis === 'function') {
      try {
        return Math.floor(obj.toMillis() / 1000);
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function isVisibleGlobalMessage(msg: GlobalChatMessage | null | undefined): boolean {
  if (!msg || !msg.id || EXCLUDED_MESSAGE_IDS.has(msg.id) || (msg.uid && EXCLUDED_UIDS.has(msg.uid))) {
    return false;
  }
  const name = sanitizeName(msg.n, 24);
  if (name && EXCLUDED_NAME_PATTERNS.some((re) => re.test(name))) return false;
  const sec = extractSeconds(msg.createdAt);
  if (sec === null) {
    return !(typeof msg.t === 'number' && msg.t >= 1_796_000_000_000 && msg.t <= 1_796_307_720_000);
  }
  return sec > 0;
}

export function buildLeaderboard(
  players: Record<string, OnlinePlayer>,
  selfUid: string,
  selfLevel: number,
  selfName: string,
  now = Date.now()
): LeaderboardRow[] {
  const map = new Map<string, Omit<LeaderboardRow, 'rank'>>();
  Object.values(players).forEach((p) => {
    if (!isVisiblePlayer(p, selfUid)) return;
    const isSelf = !!(selfUid && p.uid === selfUid);
    const level = isSelf
      ? Math.max(1, Math.min(50, Math.floor(selfLevel || p.l || 1)))
      : Math.max(1, Math.floor(p.l || 1));
    const name = isSelf
      ? sanitizeName(selfName, 24) || sanitizeName(p.n, 24) || 'Patron'
      : sanitizeName(p.n, 24) || 'Oyuncu';
    map.set(p.uid, {
      uid: p.uid,
      name,
      level,
      online: isSelf ? true : isPlayerOnline(p, now),
      isSelf,
    });
  });

  if (!selfUid || (!map.has(selfUid) && !EXCLUDED_UIDS.has(selfUid))) {
    const uid = selfUid || '__local_player__';
    map.set(uid, {
      uid,
      name: sanitizeName(selfName, 24) || 'Patron',
      level: Math.max(1, Math.min(50, Math.floor(selfLevel || 1))),
      online: true,
      isSelf: true,
    });
  }

  return Array.from(map.values())
    .sort((a, b) => {
      if (b.level !== a.level) return b.level - a.level;
      if (a.online !== b.online) return a.online ? -1 : 1;
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      return a.name.localeCompare(b.name, 'tr');
    })
    .map((row, i) => ({ ...row, rank: i + 1 }));
}

export interface TickResult {
  secEarned: number;
  events: Array<{ msg: string; amount: string }>;
  leveledUpTo: number | null;
  delivered: boolean;
  newDayStarted: boolean;
}

export function processTick(state: GameState, now = Date.now()): TickResult {
  const events: Array<{ msg: string; amount: string }> = [];
  let rawEarned = 0;
  const startMoney = state.money;
  const remainingShipments = [];
  let delivered = false;

  for (const ship of state.shipments) {
    ship.remainingSeconds -= 1;
    if (ship.remainingSeconds <= 0) {
      const prod = state.markets
        .find((m) => m.id === ship.branchId)
        ?.shelves.find((s) => s.id === ship.shelfId)
        ?.products.find((p) => p.id === ship.productId);
      const tpl = getProductTemplate(ship.productId);
      if (prod && tpl) {
        prod.stock = Math.min(tpl.maxStock, prod.stock + ship.quantity);
        delivered = true;
        events.push({
          msg: `🚚 ${ship.branchId}. Şube: ${ship.productIcon} +${ship.quantity} ${ship.productName} teslim edildi`,
          amount: '',
        });
      }
    } else {
      remainingShipments.push(ship);
    }
  }
  state.shipments = remainingShipments;

  state.markets.forEach((branch) => {
    if (!branch.hasRestocker) return;
    branch.shelves.forEach((shelf) => {
      shelf.products.forEach((prod) => {
        const tpl = getProductTemplate(prod.id);
        if (!tpl) return;
        const incoming = state.shipments
          .filter((s) => s.branchId === branch.id && s.productId === prod.id)
          .reduce((sum, s) => sum + s.quantity, 0);
        if (prod.stock + incoming < Math.ceil(tpl.maxStock * 0.35) && incoming === 0) {
          const qty = Math.min(5, tpl.maxStock - prod.stock);
          const unitCost = getProductBuyCost(state, tpl);
          const seconds = getDeliverySeconds(state, tpl.deliverySeconds);
          const totalCost = qty * unitCost;
          if (qty > 0 && state.money >= totalCost) {
            state.money -= totalCost;
            state.shipments.push({
              id: `ship-${now}-${Math.random().toString(36).slice(2, 6)}`,
              branchId: branch.id,
              shelfId: shelf.id,
              productId: prod.id,
              productName: tpl.name,
              productIcon: tpl.icon,
              quantity: qty,
              totalSeconds: seconds,
              remainingSeconds: seconds,
            });
            progressQuests(state, 'logistics_orders', 1);
            events.push({
              msg: `🧑‍🔧 ${branch.id}. Şube sorumlusu ${tpl.icon} +${qty} ${tpl.name} sipariş etti (${seconds} sn)`,
              amount: '',
            });
          }
        }
      });
    });
  });

  const custMult = getCustomerMultiplier(state, now);
  state.markets.forEach((branch) => {
    const available: Array<{
      shelf: MarketBranch['shelves'][number];
      prod: MarketBranch['shelves'][number]['products'][number];
      tpl: ProductTemplate;
    }> = [];
    branch.shelves.forEach((shelf) => {
      shelf.products.forEach((prod) => {
        const tpl = getProductTemplate(prod.id);
        if (prod.stock > 0 && tpl) available.push({ shelf, prod, tpl });
      });
    });
    if (available.length > 0) {
      const extra = Math.random() < (custMult - 1) * 0.65 ? 1 : 0;
      const picks = Math.min(available.length, (branch.hasCashier ? 2 : 1) + extra);
      const chosen = [...available].sort(() => Math.random() - 0.5).slice(0, picks);
      let saleTotal = 0;
      let itemsSold = 0;
      const parts: string[] = [];
      chosen.forEach((item) => {
        if (item.prod.stock <= 0) return;
        const maxQty = item.shelf.id === 'veg' || item.shelf.id === 'chips' ? 2 : 1;
        const qty = Math.min(item.prod.stock, 1 + (maxQty > 1 && Math.random() < 0.45 ? 1 : 0));
        item.prod.stock -= qty;
        const price = Math.round(item.tpl.sellPrice * (1 + (item.shelf.level - 1) * 0.25));
        saleTotal += price * qty;
        itemsSold += qty;
        if (item.shelf.id === 'veg') progressQuests(state, 'sell_veg', qty);
        if (item.shelf.id === 'chips') progressQuests(state, 'sell_chips', qty);
        parts.push(`${qty}x ${item.tpl.icon} ${item.tpl.name}`);
      });
      if (saleTotal > 0) {
        state.money += saleTotal;
        state.totalEarned += saleTotal;
        state.totalSales += 1;
        rawEarned += saleTotal;
        progressQuests(state, 'sell_items', itemsSold);
        const customer = CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)];
        events.push({
          msg: `${customer} (${branch.id}. Şb): ${parts.join(', ')} aldı`,
          amount: `+${formatMoney(saleTotal)}`,
        });
      }
    }
    const passive = getBranchPassiveIncome(branch);
    if (passive > 0) {
      state.money += passive;
      state.totalEarned += passive;
      rawEarned += passive;
    }
  });

  state.mall.forEach((floorState, idx) => {
    if (floorState.unlocked && MALL_FLOORS[idx]) {
      const floorInc = getMallFloorIncome(state, floorState, MALL_FLOORS[idx], now);
      state.money += floorInc;
      state.totalEarned += floorInc;
      rawEarned += floorInc;
    }
  });

  if (rawEarned > 0) progressQuests(state, 'earn_money', rawEarned);

  state.daySecondsRemaining -= 1;
  let newDayStarted = false;
  if (state.daySecondsRemaining <= 0) {
    state.dayNumber += 1;
    state.daySecondsRemaining = 90;
    state.dailyQuests = generateDailyQuests(state.dayNumber, state.markets.length);
    state.dailyBonusClaimed = false;
    newDayStarted = true;
    events.push({
      msg: `📅 Gün ${state.dayNumber} başladı! Yeni günlük görevler tanımlandı.`,
      amount: '',
    });
  }

  const v3 = state.v3;
  const diff = getDifficulty(state);
  let delta = state.money - startMoney;
  const mult = diff.m * (1 + (v3.store - 1) * 0.1) * (1 + getTotalPopularity(state, now) / 150);
  if (delta > 0) {
    state.money = startMoney + delta * mult;
    delta *= mult;
  }
  const avmDelta = getAvmSlotsIncome(state) * diff.m;
  state.money += avmDelta;
  delta += avmDelta;

  const secEarned = Math.max(0, Math.round(delta));
  const salesGain = state.totalSales - v3.ls;
  v3.ls = state.totalSales;
  if (salesGain > 0) {
    v3.pa += salesGain;
    while (v3.pa >= 25 && state.permPopularity < 100) {
      v3.pa -= 25;
      state.permPopularity += 1;
    }
  }

  v3.xp += 1 + Math.max(0, delta) / 40;
  let leveledUpTo: number | null = null;
  while (v3.lvl < 50 && v3.xp >= xpForLevel(v3.lvl)) {
    v3.xp -= xpForLevel(v3.lvl);
    v3.lvl += 1;
    leveledUpTo = v3.lvl;
    let msg = `⭐ Oyuncu Seviye ${v3.lvl}!`;
    if (v3.lvl % 5 === 0 && !v3.got.includes(v3.lvl)) {
      v3.got.push(v3.lvl);
      if (v3.lvl === 10) {
        state.markets.push(createBranch(state.markets.length + 1));
        msg += ' Ödül: yeni mağaza açıldı!';
      } else {
        const reward = v3.lvl * 200;
        state.money += reward;
        msg += ` Ödül: +${formatMoney(reward)}`;
      }
    }
    events.push({ msg, amount: '' });
  }
  if (v3.lvl >= 50) v3.xp = 0;

  v3.dem *= 1.0004;
  if (v3.term > 0 && !v3.termAt) v3.termAt = now;

  return { secEarned, events, leveledUpTo, delivered, newDayStarted };
}

export function getComboMultiplier(streak: number): number {
  if (streak >= 14) return 3;
  if (streak >= 8) return 2;
  if (streak >= 4) return 1.5;
  return 1;
}

export function computeMiniGameReward(
  score: number,
  storeLevel: number,
  bestStreak: number,
  instantCash = 0
): Pick<MiniGameResult, 'moneyReward' | 'xpReward'> {
  const s = Math.max(0, Math.floor(score));
  const lvl = Math.max(1, Math.floor(storeLevel || 1));
  const streakBonus = Math.max(0, Math.floor(bestStreak)) * (8 + 3 * lvl);
  return {
    moneyReward: s * (20 + 6 * lvl) + streakBonus + Math.max(0, Math.floor(instantCash)),
    xpReward: Math.max(0, s * 2 + Math.floor(bestStreak / 2)),
  };
}

export function readMiniGameBest(): number {
  try {
    const val = Number(localStorage.getItem(MINIGAME_BEST_KEY) || 0);
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

export function getFriendshipKey(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export function formatClock(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatClockSeconds(): string {
  try {
    return new Date().toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '--:--';
  }
}
