import type {
  AdCampaignTemplate,
  DifficultyConfig,
  DifficultyId,
  GameTab,
  LoanTier,
  MallFloorTemplate,
  ProductTemplate,
  ShelfTemplate,
  SheetId,
  ShopUpgradeTemplate,
} from '../types/game';

export const SAVE_STORAGE_KEY = 'mega_patron_html_v3';
export const GUEST_SESSION_KEY = 'mega_patron_guest_session_v1';
export const MINIGAME_BEST_KEY = 'mega_patron_mg_best_v1';

// Google AdMob IDs (public client identifiers)
export const ADMOB_ANDROID_APP_ID =
  import.meta.env.VITE_ADMOB_APP_ID || 'ca-app-pub-6734599859746684~8228313411';

// Official Google Mobile Ads Android test ad unit IDs (used ONLY in development/test mode)
export const ADMOB_TEST_BANNER_AD_UNIT_ID =
  'ca-app-pub-3940256099942544/6300978111';
export const ADMOB_TEST_APP_OPEN_AD_UNIT_ID =
  'ca-app-pub-3940256099942544/9257395921';
export const ADMOB_TEST_REWARDED_AD_UNIT_ID =
  'ca-app-pub-3940256099942544/5224354917';

// Always force Google test ads during dev (`vite`), test (`--mode test`), or any non-production mode.
// Production builds (`vite build`) read VITE_ADMOB_IS_TESTING="false" from .env.production.
export const ADMOB_IS_TESTING =
  import.meta.env.MODE !== 'production' ||
  import.meta.env.VITE_ADMOB_IS_TESTING !== 'false';

export const ADMOB_PROD_BANNER_AD_UNIT_ID =
  import.meta.env.VITE_ADMOB_BANNER_AD_UNIT_ID ||
  'ca-app-pub-6734599859746684/9978780295';

export const ADMOB_PROD_APP_OPEN_AD_UNIT_ID =
  import.meta.env.VITE_ADMOB_APP_OPEN_AD_UNIT_ID ||
  'ca-app-pub-6734599859746684/8209800418';

export const ADMOB_PROD_REWARDED_AD_UNIT_ID =
  import.meta.env.VITE_ADMOB_REWARDED_AD_UNIT_ID ||
  'ca-app-pub-6734599859746684/7150201314';

// Active unit IDs used at runtime:
// - Dev/test mode: Google official Android test IDs
// - Production build (VITE_ADMOB_IS_TESTING="false"): exact production unit IDs only
export const ADMOB_BANNER_AD_UNIT_ID = ADMOB_IS_TESTING
  ? ADMOB_TEST_BANNER_AD_UNIT_ID
  : ADMOB_PROD_BANNER_AD_UNIT_ID;

export const ADMOB_APP_OPEN_AD_UNIT_ID = ADMOB_IS_TESTING
  ? ADMOB_TEST_APP_OPEN_AD_UNIT_ID
  : ADMOB_PROD_APP_OPEN_AD_UNIT_ID;

export const ADMOB_REWARDED_AD_UNIT_ID = ADMOB_IS_TESTING
  ? ADMOB_TEST_REWARDED_AD_UNIT_ID
  : ADMOB_PROD_REWARDED_AD_UNIT_ID;

export const REWARDED_AD_COOLDOWN_MS = 30_000;
export const REWARDED_AD_DAILY_LIMIT = 10;
export const REWARDED_AD_TOP_BONUS = 5000;
export const MINIGAME_DURATION_SECONDS = 20;

export const SOCIAL_LINKS = {
  youtube: 'https://youtube.com/@gamingtr58?si=JvamAriFw_jnQFnd',
  instagram: 'https://www.instagram.com/cihangir58svs?cnvx=MWpybTRxbDFkM2s4aA==',
};

export const EXCLUDED_UIDS = new Set<string>([
  '3Y8zEj9uCnbbl2TKB1qBjSuz3Jx2',
  'Be9xuDiAJNMt6mywbKSMpjPZcDg1',
  'DqnpnZj35TcfIKnlqT4tZixBCbz2',
  'DtulfXZJDUR7ueHcSG1IRzKCOIL2',
  'JSA1ZYUBqta3CzKIlEWRttEiFjP2',
  'KJji2Mwto9MWG2tEbfMajFCQuu53',
  'KqaxLmk7JwSIj88MF2jvI6FwnZv1',
  'OSB50tWEhfczRaDz9CPJcfL1TLJ2',
  'SHoNIKFOjTOyzMBpn1zRCF7G3yz2',
  'ciuicl9hs3ViyBikHHYz2LC6n6w2',
  'lRVeHEB6wMfIQ0StDy6NlanEhYx2',
  'ly3mImNpVvMlEkFJ411wjUkjcZo1',
  'nmkoyVyzIjNKBRYn2wPhmHvuexe2',
  'qh2Ig9udqlQmGouyMHLENUukLC62',
  'tFsq1HO7pbT8GU6aPUk5sEyMMZf2',
  'vf9XaVGsrGMlhzMD2YGL2ffPt0j1',
  'zfm83oVgfPboD3jswTYSN3O07942',
]);

export const EXCLUDED_NAME_PATTERNS: RegExp[] = [
  /^patron\s+(ahmet|mehmet|html|react|test)$/i,
  /^test\s*kullanici$/i,
  /^demo\s+patron$/i,
  /^cihangir$/i,
  /^cihangircetindag9$/i,
  /^probe(anon|name)?$/i,
];

export const EXCLUDED_MESSAGE_IDS = new Set<string>([
  'm_mx69xn7w_z552e',
  'm_mx6c0imq_jx6xu',
  'm_mx6cr3ix_59s2w',
  'm_mx6crdcu_l3cww',
  'm_mx746y5l_fknhi',
]);

export const SHELF_TEMPLATES: ShelfTemplate[] = [
  { id: 'veg', icon: '🥬', name: 'Sebze & Meyve', subtitle: 'Taze günlük manav reyonu · 30 sn lojistik', upgradeBaseCost: 220 },
  { id: 'chips', icon: '🍟', name: 'Cips & Atıştırmalık', subtitle: 'Hızlı tüketim ve içecekler · 38 sn lojistik', upgradeBaseCost: 380 },
  { id: 'frozen', icon: '🧊', name: 'Donmuş Yemekler', subtitle: 'Soğuk zincir ürünleri · 48 sn lojistik', upgradeBaseCost: 680 },
  { id: 'tech', icon: '📱', name: 'Aktüel Teknoloji', subtitle: 'Yüksek kârlı elektronik fırsatlar · 58 sn lojistik', upgradeBaseCost: 1400 },
  { id: 'bakery', icon: '🍞', name: 'Fırın & Ekmek', subtitle: 'Sıcak ekmek ve poğaça · 28 sn lojistik', upgradeBaseCost: 300 },
  { id: 'dairy', icon: '🥛', name: 'Süt & Kahvaltılık', subtitle: 'Peynir, süt, yumurta · 34 sn lojistik', upgradeBaseCost: 520 },
  { id: 'meat', icon: '🥩', name: 'Kasap', subtitle: 'Taze et ürünleri · 44 sn lojistik', upgradeBaseCost: 900 },
  { id: 'clean', icon: '🧴', name: 'Temizlik', subtitle: 'Ev bakım ürünleri · 40 sn lojistik', upgradeBaseCost: 1000 },
  { id: 'cosm', icon: '💄', name: 'Kozmetik', subtitle: 'Yüksek kârlı bakım · 50 sn lojistik', upgradeBaseCost: 1800 },
  { id: 'toy', icon: '🧸', name: 'Oyuncak', subtitle: 'Çocuk dünyası · 56 sn lojistik', upgradeBaseCost: 2300 },
];

export const PRODUCT_TEMPLATES: ProductTemplate[] = [
  { id: 'domates', shelfId: 'veg', name: 'Domates', icon: '🍅', unit: 'kg', maxStock: 16, buyCost: 8, sellPrice: 20, deliverySeconds: 30 },
  { id: 'muz', shelfId: 'veg', name: 'İthal Muz', icon: '🍌', unit: 'kg', maxStock: 14, buyCost: 10, sellPrice: 24, deliverySeconds: 32 },
  { id: 'elma', shelfId: 'veg', name: 'Amasya Elması', icon: '🍎', unit: 'kg', maxStock: 16, buyCost: 7, sellPrice: 17, deliverySeconds: 30 },
  { id: 'cips', shelfId: 'chips', name: 'Patates Cipsi', icon: '🥔', unit: 'pkt', maxStock: 15, buyCost: 12, sellPrice: 29, deliverySeconds: 36 },
  { id: 'cikolata', shelfId: 'chips', name: 'Fındıklı Çikolata', icon: '🍫', unit: 'adt', maxStock: 15, buyCost: 11, sellPrice: 26, deliverySeconds: 38 },
  { id: 'kola', shelfId: 'chips', name: 'Soğuk Kola', icon: '🥤', unit: 'şişe', maxStock: 18, buyCost: 13, sellPrice: 31, deliverySeconds: 40 },
  { id: 'pizza', shelfId: 'frozen', name: 'Donmuş Pizza', icon: '🍕', unit: 'kutu', maxStock: 10, buyCost: 28, sellPrice: 66, deliverySeconds: 46 },
  { id: 'manti', shelfId: 'frozen', name: 'Kayseri Mantısı', icon: '🥟', unit: 'pkt', maxStock: 10, buyCost: 32, sellPrice: 74, deliverySeconds: 48 },
  { id: 'kofte', shelfId: 'frozen', name: 'Dondurulmuş Köfte', icon: '🥩', unit: 'pkt', maxStock: 10, buyCost: 35, sellPrice: 82, deliverySeconds: 50 },
  { id: 'kulaklik', shelfId: 'tech', name: 'Bluetooth Kulaklık', icon: '🎧', unit: 'adt', maxStock: 6, buyCost: 95, sellPrice: 220, deliverySeconds: 55 },
  { id: 'powerbank', shelfId: 'tech', name: 'Hızlı Powerbank', icon: '🔋', unit: 'adt', maxStock: 6, buyCost: 110, sellPrice: 255, deliverySeconds: 58 },
  { id: 'akillisaat', shelfId: 'tech', name: 'Akıllı Saat', icon: '⌚', unit: 'adt', maxStock: 5, buyCost: 145, sellPrice: 335, deliverySeconds: 60 },
  { id: 'ekmek', shelfId: 'bakery', name: 'Köy Ekmeği', icon: '🥖', unit: 'adt', maxStock: 20, buyCost: 5, sellPrice: 13, deliverySeconds: 26 },
  { id: 'pogaca', shelfId: 'bakery', name: 'Peynirli Poğaça', icon: '🥐', unit: 'adt', maxStock: 16, buyCost: 9, sellPrice: 22, deliverySeconds: 28 },
  { id: 'sut', shelfId: 'dairy', name: 'Günlük Süt', icon: '🥛', unit: 'lt', maxStock: 14, buyCost: 18, sellPrice: 42, deliverySeconds: 32 },
  { id: 'peynir', shelfId: 'dairy', name: 'Beyaz Peynir', icon: '🧀', unit: 'kg', maxStock: 10, buyCost: 40, sellPrice: 95, deliverySeconds: 36 },
  { id: 'kuzu', shelfId: 'meat', name: 'Kuzu Pirzola', icon: '🍖', unit: 'kg', maxStock: 8, buyCost: 120, sellPrice: 280, deliverySeconds: 44 },
  { id: 'tavuk', shelfId: 'meat', name: 'Bütün Tavuk', icon: '🍗', unit: 'adt', maxStock: 10, buyCost: 60, sellPrice: 140, deliverySeconds: 42 },
  { id: 'deterjan', shelfId: 'clean', name: 'Çamaşır Deterjanı', icon: '🧴', unit: 'adt', maxStock: 10, buyCost: 70, sellPrice: 165, deliverySeconds: 40 },
  { id: 'sabun', shelfId: 'clean', name: 'Sıvı Sabun', icon: '🧼', unit: 'adt', maxStock: 12, buyCost: 25, sellPrice: 60, deliverySeconds: 38 },
  { id: 'parfum', shelfId: 'cosm', name: 'Parfüm', icon: '🌸', unit: 'adt', maxStock: 6, buyCost: 160, sellPrice: 380, deliverySeconds: 50 },
  { id: 'ruj', shelfId: 'cosm', name: 'Mat Ruj', icon: '💄', unit: 'adt', maxStock: 8, buyCost: 85, sellPrice: 200, deliverySeconds: 48 },
  { id: 'ayicik', shelfId: 'toy', name: 'Peluş Ayıcık', icon: '🧸', unit: 'adt', maxStock: 6, buyCost: 130, sellPrice: 310, deliverySeconds: 54 },
  { id: 'lego', shelfId: 'toy', name: 'Yapı Seti', icon: '🧱', unit: 'adt', maxStock: 5, buyCost: 180, sellPrice: 420, deliverySeconds: 56 },
];

export const SHOP_UPGRADES: ShopUpgradeTemplate[] = [
  { id: 'pos', name: 'Akıllı POS & Hızlı Kasa', desc: 'Kasa kuyruğunu hızlandırır ve saniyelik ek hizmet geliri sağlar.', baseCost: 450, costGrowth: 1.55, baseIncome: 12, maxLevel: 50 },
  { id: 'lighting', name: 'Mağaza Vitrini & LED', desc: 'Müşterilerin mağazada kalma süresini ve anlık gelirini artırır.', baseCost: 750, costGrowth: 1.6, baseIncome: 22, maxLevel: 50 },
  { id: 'cooling', name: 'Soğuk Zincir & Depo', desc: 'Ürün tazeliğini koruyarak mağazaya saniyelik ekstra kâr ekler.', baseCost: 1350, costGrowth: 1.65, baseIncome: 40, maxLevel: 50 },
  { id: 'loyalty', name: 'Müşteri Sadakat Kartı', desc: 'Düzenli abonelerden her saniye ek mağaza geliri kazandırır.', baseCost: 2400, costGrowth: 1.7, baseIncome: 75, maxLevel: 50 },
];

export const AD_CAMPAIGNS: AdCampaignTemplate[] = [
  { id: 'gazete', rank: 1, icon: '📰', name: 'Gazete İlanı', desc: 'Yerel günlük gazete ilanı ile mahalle sakinlerine duyuru yap.', cost: 250, duration: 45, popBoost: 15, permGain: 1 },
  { id: 'dergi', rank: 2, icon: '📖', name: 'Dergi Reklamı', desc: 'Alışveriş ve yaşam dergilerinde tam sayfa parlak baskı.', cost: 750, duration: 60, popBoost: 45, permGain: 3 },
  { id: 'afis', rank: 3, icon: '🪧', name: 'Sokak Afişi', desc: 'Otobüs duraklarına ve işlek meydanlara asılan renkli afişler.', cost: 2000, duration: 75, popBoost: 95, permGain: 7 },
  { id: 'tv', rank: 4, icon: '📺', name: 'TV Reklamı', desc: 'Prime-time dizileri arasında yayınlanan sesli televizyon reklamı.', cost: 5500, duration: 90, popBoost: 200, permGain: 15 },
  { id: 'pankart', rank: 5, icon: '🛣️', name: 'Dev Yol Pankartı', desc: 'Şehir otoyollarındaki dev LED panolar ve köprü üstü brandalar.', cost: 12000, duration: 120, popBoost: 420, permGain: 30 },
];

export const MALL_FLOORS: MallFloorTemplate[] = [
  { floor: 1, id: 'optik', icon: '👓', name: 'Gözlükçü (Optik Dünyası)', desc: 'Güneş gözlüğü, numaralı çerçeve, mavi ışık korumalı cam ve lens.', unlockCost: 3500, baseIncome: 65, upgradeBaseCost: 1200 },
  { floor: 2, id: 'giyim', icon: '👗', name: 'Elbise & Giyim Mağazası', desc: 'Abiye elbise, günlük kombin, kot pantolon, ceket ve ayakkabı.', unlockCost: 8500, baseIncome: 155, upgradeBaseCost: 2600 },
  { floor: 3, id: 'oyun', icon: '🕹️', name: 'Oyun Alanı (Arcade & VR)', desc: 'Atari makineleri, basketbol potası, VR gözlük alanı ve langırt.', unlockCost: 18000, baseIncome: 340, upgradeBaseCost: 5200 },
  { floor: 4, id: 'icafe', icon: '💻', name: 'İnternet Kafe & E-Spor Arena', desc: 'RTX oyuncu bilgisayarları, fiber internet, saatlik VIP masa.', unlockCost: 36000, baseIncome: 720, upgradeBaseCost: 10500 },
  { floor: 5, id: 'teras', icon: '☕', name: 'Teras Kafe & Gurme Katı', desc: 'Şehir manzaralı özel kahve barı, tatlı vitrini ve dinlenme alanı.', unlockCost: 75000, baseIncome: 1600, upgradeBaseCost: 22000 },
];

export const LOAN_TIERS: LoanTier[] = [
  { id: 'loan1', name: 'Başlangıç Kredisi', principal: 1500, interestRate: 10, installments: 5, installmentAmount: 330, totalOwed: 1650 },
  { id: 'loan2', name: 'Esnaf Kredisi', principal: 5000, interestRate: 16, installments: 5, installmentAmount: 1160, totalOwed: 5800 },
  { id: 'loan3', name: 'Şube Büyüme Kredisi', principal: 15000, interestRate: 24, installments: 6, installmentAmount: 3100, totalOwed: 18600 },
  { id: 'loan4', name: 'Ticari Yatırım Kredisi', principal: 40000, interestRate: 34, installments: 8, installmentAmount: 6700, totalOwed: 53600 },
  { id: 'loan5', name: 'Holding Mega Kredisi', principal: 100000, interestRate: 45, installments: 10, installmentAmount: 14500, totalOwed: 145000 },
];

export const CUSTOMER_NAMES: string[] = [
  'Ahmet Bey',
  'Ayşe Teyze',
  'Mehmet',
  'Zeynep',
  'Emre',
  'Elif Hanım',
  'Burak',
  'Selin',
  'Kaan',
  'Fatma Teyze',
  'Berk',
  'Deniz',
];

export const BRANCH_NAMES: string[] = [
  'Ekonomik Mahalle Marketi',
  'Cadde Süper Marketi',
  'Meydan Hiper Marketi',
  'Bulvar Ekspres Marketi',
  'Lüks Semt Marketi',
];

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    n: 'Kolay',
    m: 2.2,
    buyMult: 0.65,
    costMult: 0.7,
    deliveryMult: 0.6,
    startMoney: 8500,
    startPop: 15,
    emoji: '😎',
    desc: '2.2x gelir, %35 ucuz ürün alışı, %30 ucuz yatırım, hızlı lojistik ve ₺8.500 başlangıç.',
  },
  mid: {
    n: 'Orta',
    m: 1,
    buyMult: 1,
    costMult: 1,
    deliveryMult: 1,
    startMoney: 5000,
    startPop: 10,
    emoji: '🙂',
    desc: '1.0x standart gelir ve maliyet. Dengeli klasik oyun (₺5.000 başlangıç).',
  },
  hard: {
    n: 'Zor',
    m: 0.22,
    buyMult: 1.85,
    costMult: 1.75,
    deliveryMult: 1.5,
    startMoney: 2200,
    startPop: 5,
    emoji: '😰',
    desc: '0.22x gelir, %85 pahalı stok, %75 pahalı yatırım, yavaş lojistik ve ₺2.200 bütçe!',
  },
};

export const AVM_ROWS: [string, string[]][] = [
  ['Market', ['🥬', '🥩', '🍞', '💄', '👕']],
  ['Sinema & Yemek', ['🎬', '🍔', '🍕', '🍿', '🥤']],
  ['Oyun', ['🎮', '🕹️', '🎳', '🎯', '🎰']],
  ['Dinlenme & Manzara', ['☕', '🍵', '🌅', '🧘', '🌳']],
];

export const VALID_TABS: GameTab[] = [
  'markets',
  'upgrades',
  'logistics',
  'quests',
  'ads',
  'mall',
];

export const TOP_TABS: { id: GameTab; label: string; icon: string }[] = [
  { id: 'markets', label: 'Marketler', icon: '🏪' },
  { id: 'upgrades', label: 'Yükseltmeler', icon: '⬆️' },
  { id: 'logistics', label: 'Lojistik', icon: '🚚' },
  { id: 'quests', label: 'Görevler', icon: '📅' },
  { id: 'ads', label: 'Reklamlar', icon: '📢' },
  { id: 'mall', label: 'Katlı AVM', icon: '🏢' },
];

export const BOTTOM_NAV_ITEMS: { id: Exclude<SheetId, null | 'diff'>; label: string; icon: string }[] = [
  { id: 'chat', label: 'Sohbet', icon: '💬' },
  { id: 'friends', label: 'Arkadaşlar', icon: '👥' },
  { id: 'clan', label: 'Klanlar', icon: '🛡️' },
  { id: 'bank', label: 'Banka', icon: '🏦' },
  { id: 'store', label: 'Mağaza', icon: '🏬' },
  { id: 'set', label: 'Ayarlar', icon: '⚙️' },
];

export const MINIGAME_NORMAL_EMOJIS = ['🧑', '👩', '👨', '🧔', '👵', '👴', '🧕', '👱'];
