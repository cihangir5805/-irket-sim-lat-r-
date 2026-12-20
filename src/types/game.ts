export type GameTab =
  | 'markets'
  | 'upgrades'
  | 'logistics'
  | 'quests'
  | 'ads'
  | 'mall';

export type SheetId =
  | 'diff'
  | 'chat'
  | 'friends'
  | 'clan'
  | 'bank'
  | 'store'
  | 'set'
  | null;

export type DifficultyId = 'easy' | 'mid' | 'hard';

export type QuestType =
  | 'sell_items'
  | 'sell_veg'
  | 'sell_chips'
  | 'earn_money'
  | 'logistics_orders'
  | 'upgrade_action'
  | 'run_ad';

export interface DifficultyConfig {
  n: string;
  m: number;
  buyMult: number;
  costMult: number;
  deliveryMult: number;
  startMoney: number;
  startPop: number;
  emoji: string;
  desc: string;
}

export interface ShelfTemplate {
  id: string;
  icon: string;
  name: string;
  subtitle: string;
  upgradeBaseCost: number;
}

export interface ProductTemplate {
  id: string;
  shelfId: string;
  name: string;
  icon: string;
  unit: string;
  maxStock: number;
  buyCost: number;
  sellPrice: number;
  deliverySeconds: number;
}

export interface ShopUpgradeTemplate {
  id: string;
  name: string;
  desc: string;
  baseCost: number;
  costGrowth: number;
  baseIncome: number;
  maxLevel: number;
}

export interface AdCampaignTemplate {
  id: string;
  rank: number;
  icon: string;
  name: string;
  desc: string;
  cost: number;
  duration: number;
  popBoost: number;
  permGain: number;
}

export interface MallFloorTemplate {
  floor: number;
  id: string;
  icon: string;
  name: string;
  desc: string;
  unlockCost: number;
  baseIncome: number;
  upgradeBaseCost: number;
}

export interface LoanTier {
  id: string;
  name: string;
  principal: number;
  interestRate: number;
  installments: number;
  installmentAmount: number;
  totalOwed: number;
}

export interface ActiveLoan {
  id: string;
  tierId: string;
  name: string;
  principal: number;
  interestRate: number;
  totalOwed: number;
  remainingOwed: number;
  installmentsTotal: number;
  installmentsRemaining: number;
  installmentAmount: number;
  takenAt: number;
}

export interface ProductStock {
  id: string;
  stock: number;
}

export interface MarketShelf {
  id: string;
  level: number;
  products: ProductStock[];
}

export interface MarketBranch {
  id: number;
  name: string;
  shopLevel: number;
  shopUpgrades: Record<string, number>;
  hasCashier: boolean;
  hasRestocker: boolean;
  shelves: MarketShelf[];
}

export interface Shipment {
  id: string;
  branchId: number;
  shelfId: string;
  productId: string;
  productName: string;
  productIcon: string;
  quantity: number;
  totalSeconds: number;
  remainingSeconds: number;
}

export interface DailyQuest {
  id: string;
  type: QuestType;
  title: string;
  desc: string;
  target: number;
  progress: number;
  rewardMoney: number;
  rewardPop: number;
  claimed: boolean;
}

export interface AdState {
  activeUntil: number;
  timesRun: number;
}

export interface MallFloorState {
  id: string;
  unlocked: boolean;
  level: number;
  hasManager: boolean;
}

export interface V3State {
  diff: DifficultyId | null;
  lvl: number;
  xp: number;
  got: number[];
  dem: number;
  term: number;
  termAt: number;
  store: number;
  avm: Record<string, number>;
  pa: number;
  ls: number;
  mgAt: number;
  name: string;
  customNameEdited: boolean;
  loans: ActiveLoan[];
  rewardedAdsWatched?: number;
  lastRewardedAdAt?: number;
  adHudCount?: number;
  adHudDate?: string;
}

export interface GameState {
  money: number;
  totalEarned: number;
  totalSales: number;
  permPopularity: number;
  activeTab: GameTab;
  activeBranchId: number;
  soundEnabled: boolean;
  dayNumber: number;
  daySecondsRemaining: number;
  dailyQuests: DailyQuest[];
  dailyBonusClaimed: boolean;
  markets: MarketBranch[];
  shipments: Shipment[];
  ads: Record<string, AdState>;
  mall: MallFloorState[];
  mallBoostUntil: number;
  v3: V3State;
}

export interface FeedEntry {
  time: string;
  msg: string;
  amount: string;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
}

export interface OnlinePlayer {
  uid: string;
  n: string;
  l: number;
  online: boolean;
  lastSeen?: number;
  updatedAt?: number | { toMillis?: () => number; seconds?: number };
}

export interface LeaderboardRow {
  rank: number;
  uid: string;
  name: string;
  level: number;
  online: boolean;
  isSelf: boolean;
}

export interface GlobalChatMessage {
  id: string;
  uid: string;
  n: string;
  m: string;
  t: number;
  createdAt?: unknown;
}

export interface Friendship {
  key: string;
  f: string;
  to: string;
  participants: string[];
  st: 'p' | 'a';
  t: number;
}

export interface DirectMessage {
  id: string;
  k: string;
  f: string;
  to: string;
  participants: string[];
  m: string;
  t: number;
}

export interface Clan {
  id: string;
  name: string;
  tag: string;
  ownerUid: string;
  members: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClanMessage {
  id: string;
  clanId: string;
  uid: string;
  n: string;
  m: string;
  t: number;
}

export interface BulkBuyPlan {
  levelsToBuy: number;
  totalCost: number;
  nextSingleCost: number;
  canBuyOne: boolean;
  canBuyMax: boolean;
  isMaxed: boolean;
}

export interface MiniGameResult {
  score: number;
  served: number;
  bestStreak: number;
  moneyReward: number;
  xpReward: number;
}
