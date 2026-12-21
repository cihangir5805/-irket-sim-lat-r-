import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import AdsTab from './components/AdsTab';
import AuthModal from './components/AuthModal';
import BottomSheet from './components/BottomSheet';
import EntryAdModal from './components/EntryAdModal';
import HeaderHUD from './components/HeaderHUD';
import InfoDrawer from './components/InfoDrawer';
import LogisticsTab from './components/LogisticsTab';
import MallTab from './components/MallTab';
import MarketsTab from './components/MarketsTab';
import MiniGameModal from './components/MiniGameModal';
import QuestsTab from './components/QuestsTab';
import SidebarFeed from './components/SidebarFeed';
import UpgradesTab from './components/UpgradesTab';
import {
  AD_CAMPAIGNS,
  BOTTOM_NAV_ITEMS,
  DIFFICULTIES,
  GUEST_SESSION_KEY,
  LOAN_TIERS,
  MALL_FLOORS,
  PRODUCT_TEMPLATES,
  REWARDED_AD_DAILY_LIMIT,
  REWARDED_AD_TOP_BONUS,
  SAVE_STORAGE_KEY,
  TOP_TABS,
} from './data/gameData';
import {
  isNativeAdMobAvailable,
  showAppOpenAdOnLaunch,
  showRewardedAd,
  showTopBanner,
} from './services/admob';
import { createOnlineService } from './services/onlineService';
import type {
  Clan,
  ClanMessage,
  DifficultyId,
  DirectMessage,
  FeedEntry,
  FloatingText,
  Friendship,
  GameState,
  GlobalChatMessage,
  MiniGameResult,
  OnlinePlayer,
  SheetId,
} from './types/game';
import {
  buildLeaderboard,
  buyMallFloorLevel,
  buyShelfLevel,
  buyShopMainLevel,
  buyShopModule,
  cloneState,
  createBranch,
  createInitialState,
  estimateIncomePerSecond,
  formatClockSeconds,
  formatMoney,
  getDailyAdWatchCount,
  getDeliverySeconds,
  getDifficulty,
  getNewBranchCost,
  getProductBuyCost,
  getProductTemplate,
  getShelfTemplate,
  getStaffCost,
  getTotalPopularity,
  incrementDailyAdWatchCount,
  isValidEmail,
  loadSavedState,
  normalizeEmail,
  normalizeState,
  processTick,
  progressQuests,
  sanitizeName,
  xpForLevel,
} from './utils/gameLogic';

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [state, setState] = useState<GameState>(() => loadSavedState());
  const stateRef = useRef<GameState>(state);
  const [feedEntries, setFeedEntries] = useState<FeedEntry[]>([
    {
      time: formatClockSeconds(),
      msg: '🏪 Şirket Simülatörü hazır. İyi kazançlar Patron!',
      amount: '',
    },
  ]);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [toast, setToast] = useState('');
  const [activeSheet, setActiveSheet] = useState<SheetId>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [miniGameOpen, setMiniGameOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [topAdBusy, setTopAdBusy] = useState(false);
  const [topAdPreviewSec, setTopAdPreviewSec] = useState(0);
  const [entryAdOpen, setEntryAdOpen] = useState(() => !isNativeAdMobAvailable());
  const [entryAdSeconds, setEntryAdSeconds] = useState(5);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const canFullscreen =
    typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;

  // Online state
  const [authReady, setAuthReady] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [guestMode, setGuestMode] = useState(autostart);
  const [currentUid, setCurrentUid] = useState('');
  const [isOnline, setIsOnline] = useState(false);
  const [chatError, setChatError] = useState('');
  const [players, setPlayers] = useState<Record<string, OnlinePlayer>>({});
  const [globalMessages, setGlobalMessages] = useState<GlobalChatMessage[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([]);
  const [clans, setClans] = useState<Clan[]>([]);
  const [clanMessages, setClanMessages] = useState<ClanMessage[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onlineRef = useRef<ReturnType<typeof createOnlineService> | null>(null);
  const cloudSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const entryAdShownRef = useRef(false);
  const nativeLaunchAdsStartedRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }, []);

  const pushFeed = useCallback((msg: string, amount = '') => {
    setFeedEntries((prev) =>
      [{ time: formatClockSeconds(), msg, amount }, ...prev].slice(0, 28)
    );
  }, []);

  const spawnFloat = useCallback((text: string, e?: MouseEvent<HTMLElement>) => {
    const x = e ? e.clientX : window.innerWidth / 2;
    const y = e ? e.clientY - 12 : 120;
    const id = Date.now() + Math.random();
    setFloatingTexts((prev) => [...prev.slice(-8), { id, x, y, text }]);
    setTimeout(() => {
      setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
    }, 900);
  }, []);

  const playTone = useCallback((freqs: number[], duration = 0.04) => {
    if (!stateRef.current.soundEnabled) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.055;
        gain.gain.setValueAtTime(0.055, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.07);
      });
    } catch {
      // ignore audio restrictions
    }
  }, []);

  const mutateState = useCallback((updater: (draft: GameState) => void) => {
    setState((prev) => {
      const next = cloneState(prev);
      updater(next);
      stateRef.current = next;
      try {
        localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Initialize Firebase Online Service
  useEffect(() => {
    const service = createOnlineService({
      getPlayerProfile: () => ({
        name: stateRef.current.v3.name,
        level: stateRef.current.v3.lvl,
        guestName: localStorage.getItem(GUEST_SESSION_KEY) || '',
        customNameEdited: stateRef.current.v3.customNameEdited,
      }),
      onAuthChange: (payload) => {
        setAuthReady(payload.ready);
        setIsSignedIn(!!payload.user && !payload.user.isAnonymous);
        setGuestMode(payload.guestMode);
        setCurrentUid(payload.user?.uid || '');

        if (payload.cloudGameState) {
          const merged = normalizeState(payload.cloudGameState);
          if (payload.resolvedName) {
            merged.v3.name = payload.resolvedName;
            merged.v3.customNameEdited = !!payload.hasCustomName;
          }
          stateRef.current = merged;
          setState(merged);
          try {
            localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
        } else if (payload.resolvedName) {
          mutateState((draft) => {
            draft.v3.name = payload.resolvedName!;
            if (payload.hasCustomName !== undefined) {
              draft.v3.customNameEdited = payload.hasCustomName;
            }
          });
        }
      },
      onOnlineChange: setIsOnline,
      onChatError: setChatError,
      onPlayers: setPlayers,
      onGlobalMessages: setGlobalMessages,
      onFriendships: setFriendships,
      onDirectMessages: setDirectMessages,
      onClans: setClans,
      onClanMessages: setClanMessages,
    });
    onlineRef.current = service;
    const stop = service.start();
    return () => {
      stop();
      onlineRef.current = null;
    };
  }, [mutateState]);

  // Web preview entry countdown (non-native browser mode only)
  useEffect(() => {
    if (isNativeAdMobAvailable()) {
      setEntryAdOpen(false);
      return;
    }
    if (entryAdShownRef.current) return;
    entryAdShownRef.current = true;

    setEntryAdOpen(true);
    setEntryAdSeconds(5);
    let remaining = 5;
    const timer = setInterval(() => {
      remaining -= 1;
      setEntryAdSeconds(Math.max(0, remaining));
      if (remaining <= 0) {
        clearInterval(timer);
        setTimeout(() => setEntryAdOpen(false), 450);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Show native App Open ad once after initial game setup is ready, then load Top Banner
  useEffect(() => {
    if (!isNativeAdMobAvailable()) return;
    if (!authReady) return;
    if (nativeLaunchAdsStartedRef.current) return;
    nativeLaunchAdsStartedRef.current = true;

    void showAppOpenAdOnLaunch().finally(() => {
      void showTopBanner();
    });
  }, [authReady]);

  // Open difficulty sheet once ready if not chosen yet
  useEffect(() => {
    if (!authReady) return;
    if (!isSignedIn && !guestMode) return;
    if (!state.v3.diff && !activeSheet) {
      setActiveSheet('diff');
    }
  }, [authReady, isSignedIn, guestMode, state.v3.diff, activeSheet]);

  // Debounced cloud save for signed-in users
  useEffect(() => {
    if (!isSignedIn) return;
    if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    cloudSaveTimerRef.current = setTimeout(() => {
      void onlineRef.current?.saveCloudGameState(stateRef.current);
    }, 5000);
    return () => {
      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    };
  }, [isSignedIn, state.v3.lvl, state.markets.length, state.totalEarned]);

  // 1-second simulation tick loop
  useEffect(() => {
    const interval = setInterval(() => {
      if (!stateRef.current.v3.diff) return;
      let events: Array<{ msg: string; amount: string }> = [];
      let leveledUpTo: number | null = null;
      mutateState((draft) => {
        const res = processTick(draft, Date.now());
        events = res.events;
        leveledUpTo = res.leveledUpTo;
      });
      if (events.length > 0) {
        setFeedEntries((prev) =>
          [
            ...events
              .slice(0, 4)
              .map((ev) => ({ time: formatClockSeconds(), ...ev })),
            ...prev,
          ].slice(0, 28)
        );
      }
      if (leveledUpTo !== null) {
        playTone([523, 659, 784, 1046], 0.06);
        showToast(`⭐ Tebrikler! Seviye ${leveledUpTo} oldun!`);
        void onlineRef.current?.upsertPresence(true);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [mutateState, playTone, showToast]);

  const handleSaveNow = useCallback(() => {
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(stateRef.current));
    } catch {
      // ignore
    }
    if (isSignedIn) {
      void onlineRef.current?.saveCloudGameState(stateRef.current);
    }
    showToast('💾 Oyun kaydedildi!');
  }, [isSignedIn, showToast]);

  const handlePickDifficulty = useCallback(
    (diffId: DifficultyId) => {
      const cfg = DIFFICULTIES[diffId];
      mutateState((draft) => {
        draft.v3.diff = diffId;
        draft.money = cfg.startMoney;
        draft.permPopularity = cfg.startPop;
      });
      setActiveSheet(null);
      playTone([523, 659, 784], 0.05);
      showToast(`${cfg.emoji} ${cfg.n} modu seçildi!`);
    },
    [mutateState, playTone, showToast]
  );

  const handleOrderProduct = useCallback(
    (branchId: number, shelfId: string, productId: string, qty: number) => {
      const tpl = getProductTemplate(productId);
      if (!tpl || qty <= 0) return;
      const cost = qty * getProductBuyCost(stateRef.current, tpl);
      if (stateRef.current.money < cost) {
        showToast('Yetersiz bakiye!');
        return;
      }
      const sec = getDeliverySeconds(stateRef.current, tpl.deliverySeconds);
      mutateState((draft) => {
        draft.money -= cost;
        draft.shipments.push({
          id: `ship-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          branchId,
          shelfId,
          productId: tpl.id,
          productName: tpl.name,
          productIcon: tpl.icon,
          quantity: qty,
          totalSeconds: sec,
          remainingSeconds: sec,
        });
        progressQuests(draft, 'logistics_orders', 1);
      });
      playTone([440, 587], 0.04);
      pushFeed(
        `🚚 ${branchId}. Şube: ${tpl.icon} +${qty} ${tpl.name} yola çıktı (${sec} sn)`,
        `-${formatMoney(cost)}`
      );
    },
    [mutateState, playTone, pushFeed, showToast]
  );

  const handleOrderShelfAll = useCallback(
    (branchId: number, shelfId: string) => {
      let orderedCount = 0;
      let spent = 0;
      mutateState((draft) => {
        const shelf = draft.markets
          .find((m) => m.id === branchId)
          ?.shelves.find((s) => s.id === shelfId);
        if (!shelf) return;
        shelf.products.forEach((p) => {
          const tpl = getProductTemplate(p.id);
          if (!tpl) return;
          const incoming = draft.shipments
            .filter((s) => s.branchId === branchId && s.productId === tpl.id)
            .reduce((sum, s) => sum + s.quantity, 0);
          const qty = Math.min(5, Math.max(0, tpl.maxStock - p.stock - incoming));
          if (qty <= 0) return;
          const cost = qty * getProductBuyCost(draft, tpl);
          if (draft.money >= cost) {
            const sec = getDeliverySeconds(draft, tpl.deliverySeconds);
            draft.money -= cost;
            spent += cost;
            orderedCount += 1;
            draft.shipments.push({
              id: `ship-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              branchId,
              shelfId,
              productId: tpl.id,
              productName: tpl.name,
              productIcon: tpl.icon,
              quantity: qty,
              totalSeconds: sec,
              remainingSeconds: sec,
            });
            progressQuests(draft, 'logistics_orders', 1);
          }
        });
      });
      if (orderedCount > 0) {
        playTone([440, 587], 0.04);
        pushFeed(
          `📦 ${orderedCount} ürün için sevkiyat başlatıldı`,
          `-${formatMoney(spent)}`
        );
      }
    },
    [mutateState, playTone, pushFeed]
  );

  const handleOrderAllShelves = useCallback(
    (branchId: number) => {
      let orderedCount = 0;
      let spent = 0;
      mutateState((draft) => {
        const branch = draft.markets.find((m) => m.id === branchId);
        if (!branch) return;
        branch.shelves.forEach((shelf) => {
          shelf.products.forEach((p) => {
            const tpl = getProductTemplate(p.id);
            if (!tpl) return;
            const incoming = draft.shipments
              .filter((s) => s.branchId === branchId && s.productId === tpl.id)
              .reduce((sum, s) => sum + s.quantity, 0);
            const qty = Math.min(5, Math.max(0, tpl.maxStock - p.stock - incoming));
            if (qty <= 0) return;
            const cost = qty * getProductBuyCost(draft, tpl);
            if (draft.money >= cost) {
              const sec = getDeliverySeconds(draft, tpl.deliverySeconds);
              draft.money -= cost;
              spent += cost;
              orderedCount += 1;
              draft.shipments.push({
                id: `ship-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                branchId,
                shelfId: shelf.id,
                productId: tpl.id,
                productName: tpl.name,
                productIcon: tpl.icon,
                quantity: qty,
                totalSeconds: sec,
                remainingSeconds: sec,
              });
              progressQuests(draft, 'logistics_orders', 1);
            }
          });
        });
      });
      if (orderedCount > 0) {
        playTone([440, 659], 0.04);
        pushFeed(
          `🚚 ${branchId}. Şube tüm eksikleri sipariş edildi`,
          `-${formatMoney(spent)}`
        );
      }
    },
    [mutateState, playTone, pushFeed]
  );

  const handleBuyNewBranch = useCallback(() => {
    const nextId = stateRef.current.markets.length + 1;
    const cost = getNewBranchCost(stateRef.current, nextId);
    if (stateRef.current.money < cost) return;
    mutateState((draft) => {
      draft.money -= cost;
      draft.markets.push(createBranch(nextId));
      draft.activeBranchId = nextId;
    });
    playTone([523, 659, 784], 0.055);
    pushFeed(`🏪 ${nextId}. Şube açıldı!`, `-${formatMoney(cost)}`);
    showToast(`🏪 ${nextId}. Şube açıldı!`);
  }, [mutateState, playTone, pushFeed, showToast]);

  const handleUpgradeShopMain = useCallback(
    (branchId: number, mode: 'one' | 'max', e: MouseEvent<HTMLButtonElement>) => {
      let res: ReturnType<typeof buyShopMainLevel> = null;
      mutateState((draft) => {
        res = buyShopMainLevel(draft, branchId, mode);
      });
      if (res) {
        const r = res as NonNullable<ReturnType<typeof buyShopMainLevel>>;
        playTone([523, 659], 0.04);
        spawnFloat(`+${r.purchased} Sv`, e);
        pushFeed(
          `🏢 ${branchId}. Şube Sv.${r.newLevel} (+${formatMoney(r.incomeGain)}/sn)`,
          `-${formatMoney(r.spent)}`
        );
      }
    },
    [mutateState, playTone, spawnFloat, pushFeed]
  );

  const handleUpgradeShopModule = useCallback(
    (
      branchId: number,
      upgradeId: string,
      mode: 'one' | 'max',
      e: MouseEvent<HTMLButtonElement>
    ) => {
      let res: ReturnType<typeof buyShopModule> = null;
      mutateState((draft) => {
        res = buyShopModule(draft, branchId, upgradeId, mode);
      });
      if (res) {
        const r = res as NonNullable<ReturnType<typeof buyShopModule>>;
        playTone([523, 698], 0.04);
        spawnFloat(`+${r.purchased} Sv`, e);
        pushFeed(
          `⚙️ Sistem Sv.${r.newLevel} (+${formatMoney(r.incomeGain)}/sn)`,
          `-${formatMoney(r.spent)}`
        );
      }
    },
    [mutateState, playTone, spawnFloat, pushFeed]
  );

  const handleUpgradeShelf = useCallback(
    (branchId: number, shelfId: string, mode: 'one' | 'max') => {
      let res: ReturnType<typeof buyShelfLevel> = null;
      mutateState((draft) => {
        res = buyShelfLevel(draft, branchId, shelfId, mode);
      });
      if (res) {
        const r = res as NonNullable<ReturnType<typeof buyShelfLevel>>;
        const tpl = getShelfTemplate(shelfId);
        playTone([494, 659], 0.04);
        pushFeed(
          `🏷️ ${tpl?.name || 'Reyon'} Sv.${r.newLevel}`,
          `-${formatMoney(r.spent)}`
        );
      }
    },
    [mutateState, playTone, pushFeed]
  );

  const handleHireStaff = useCallback(
    (branchId: number, kind: 'cashier' | 'restocker') => {
      const cost = getStaffCost(stateRef.current, kind, branchId);
      if (stateRef.current.money < cost) return;
      mutateState((draft) => {
        const branch = draft.markets.find((m) => m.id === branchId);
        if (!branch) return;
        if (kind === 'cashier' && !branch.hasCashier) {
          draft.money -= cost;
          branch.hasCashier = true;
        } else if (kind === 'restocker' && !branch.hasRestocker) {
          draft.money -= cost;
          branch.hasRestocker = true;
        }
      });
      playTone([523, 784], 0.045);
      pushFeed(
        kind === 'cashier'
          ? `👩‍💼 ${branchId}. Şube Kasiyer işe alındı`
          : `🧑‍🔧 ${branchId}. Şube Lojistik Sorumlusu işe alındı`,
        `-${formatMoney(cost)}`
      );
    },
    [mutateState, playTone, pushFeed]
  );

  const handleClaimQuest = useCallback(
    (questId: string, e: MouseEvent<HTMLButtonElement>) => {
      let reward = 0;
      let pop = 0;
      mutateState((draft) => {
        const q = draft.dailyQuests.find((item) => item.id === questId);
        if (!q || q.claimed || q.progress < q.target) return;
        q.claimed = true;
        draft.money += q.rewardMoney;
        draft.totalEarned += q.rewardMoney;
        draft.permPopularity += q.rewardPop;
        reward = q.rewardMoney;
        pop = q.rewardPop;
      });
      if (reward > 0) {
        playTone([587, 784, 987], 0.05);
        spawnFloat(`+${formatMoney(reward)}`, e);
        pushFeed(`📅 Görev ödülü alındı (+${pop} Pop)`, `+${formatMoney(reward)}`);
      }
    },
    [mutateState, playTone, spawnFloat, pushFeed]
  );

  const handleClaimDailyBonus = useCallback(() => {
    const bonus = Math.round(1000 * (1 + (stateRef.current.dayNumber - 1) * 0.35));
    mutateState((draft) => {
      if (draft.dailyBonusClaimed) return;
      if (!draft.dailyQuests.every((q) => q.claimed)) return;
      draft.dailyBonusClaimed = true;
      draft.money += bonus;
      draft.totalEarned += bonus;
      draft.permPopularity += 10;
    });
    playTone([523, 659, 784, 1046], 0.06);
    showToast(`🎁 Büyük bonus alındı: +${formatMoney(bonus)}!`);
  }, [mutateState, playTone, showToast]);

  const handleLaunchAd = useCallback(
    (adId: string, e: MouseEvent<HTMLButtonElement>) => {
      const tpl = AD_CAMPAIGNS.find((c) => c.id === adId);
      if (!tpl || stateRef.current.money < tpl.cost) return;
      mutateState((draft) => {
        draft.money -= tpl.cost;
        const prev = draft.ads[adId] || { activeUntil: 0, timesRun: 0 };
        const base = Math.max(Date.now(), prev.activeUntil);
        draft.ads[adId] = {
          activeUntil: base + tpl.duration * 1000,
          timesRun: prev.timesRun + 1,
        };
        draft.permPopularity += tpl.permGain;
        progressQuests(draft, 'run_ad', 1);
      });
      playTone([523, 659, 784], 0.045);
      spawnFloat(`+${tpl.popBoost} Pop`, e);
      pushFeed(`${tpl.icon} ${tpl.name} yayında!`, `-${formatMoney(tpl.cost)}`);
    },
    [mutateState, playTone, spawnFloat, pushFeed]
  );

  const handleClaimRewardedAdBonus = useCallback(
    (bonusMoney: number, simulated: boolean) => {
      const now = Date.now();
      mutateState((draft) => {
        draft.money += bonusMoney;
        draft.totalEarned += bonusMoney;
        draft.permPopularity += 5;
        draft.mallBoostUntil = Math.max(draft.mallBoostUntil, now) + 60_000;
        draft.v3.rewardedAdsWatched = (draft.v3.rewardedAdsWatched || 0) + 1;
        draft.v3.lastRewardedAdAt = now;
        incrementDailyAdWatchCount(draft);
      });
      playTone([587, 784, 1046], 0.06);
      pushFeed(
        simulated
          ? '🎬 Ödüllü Reklam (Önizleme): +5 Pop & 60sn 2x Boost'
          : '🎬 AdMob Ödüllü Reklam: +5 Pop & 60sn 2x Boost',
        `+${formatMoney(bonusMoney)}`
      );
      showToast(`🎉 +${formatMoney(bonusMoney)}, +5 Pop ve 60 sn 2x Boost!`);
    },
    [mutateState, playTone, pushFeed, showToast]
  );

  const handleRewardedAdError = useCallback(
    (msg: string) => {
      showToast(`⚠️ ${msg}`);
    },
    [showToast]
  );

  const handleWatchTopAd = useCallback(async () => {
    if (topAdBusy) return;
    if (getDailyAdWatchCount(stateRef.current) >= REWARDED_AD_DAILY_LIMIT) {
      showToast('Bugünkü 10 reklam hakkını tamamladın!');
      return;
    }
    setTopAdBusy(true);
    setTopAdPreviewSec(0);
    try {
      const res = await showRewardedAd((sec) => setTopAdPreviewSec(sec));
      if (res.rewarded) {
        let newCount = 0;
        mutateState((draft) => {
          draft.money += REWARDED_AD_TOP_BONUS;
          draft.totalEarned += REWARDED_AD_TOP_BONUS;
          draft.v3.rewardedAdsWatched = (draft.v3.rewardedAdsWatched || 0) + 1;
          newCount = incrementDailyAdWatchCount(draft);
        });
        playTone([587, 784, 1046], 0.06);
        pushFeed(
          `🎬 Ödüllü Reklam (${REWARDED_AD_DAILY_LIMIT}/${newCount})`,
          `+${formatMoney(REWARDED_AD_TOP_BONUS)}`
        );
        showToast(
          `🎬 Reklam ${REWARDED_AD_DAILY_LIMIT}/${newCount} · +${formatMoney(REWARDED_AD_TOP_BONUS)}!`
        );
      } else if (res.error) {
        showToast(`⚠️ ${res.error}`);
      } else {
        showToast('⚠️ Reklam tamamlanmadığı için ödül verilmedi.');
      }
    } finally {
      setTopAdBusy(false);
      setTopAdPreviewSec(0);
    }
  }, [mutateState, playTone, pushFeed, showToast, topAdBusy]);

  const handleUnlockFloor = useCallback(
    (floorId: string) => {
      const idx = MALL_FLOORS.findIndex((f) => f.id === floorId);
      const tpl = MALL_FLOORS[idx];
      if (!tpl || stateRef.current.money < tpl.unlockCost) return;
      mutateState((draft) => {
        if (draft.mall[idx].unlocked) return;
        draft.money -= tpl.unlockCost;
        draft.mall[idx].unlocked = true;
      });
      playTone([523, 659, 784], 0.05);
      pushFeed(`🏢 ${tpl.floor}. Kat: ${tpl.name} açıldı!`, `-${formatMoney(tpl.unlockCost)}`);
    },
    [mutateState, playTone, pushFeed]
  );

  const handleUpgradeFloor = useCallback(
    (floorId: string, mode: 'one' | 'max') => {
      let res: ReturnType<typeof buyMallFloorLevel> = null;
      mutateState((draft) => {
        res = buyMallFloorLevel(draft, floorId, mode);
      });
      if (res) {
        const r = res as NonNullable<ReturnType<typeof buyMallFloorLevel>>;
        const tpl = MALL_FLOORS.find((f) => f.id === floorId);
        playTone([523, 659], 0.04);
        pushFeed(
          `🏢 ${tpl?.name || 'AVM Katı'} Sv.${r.newLevel}`,
          `-${formatMoney(r.spent)}`
        );
      }
    },
    [mutateState, playTone, pushFeed]
  );

  const handleHireManager = useCallback(
    (floorId: string) => {
      const idx = MALL_FLOORS.findIndex((f) => f.id === floorId);
      const tpl = MALL_FLOORS[idx];
      if (!tpl) return;
      const cost = Math.floor(tpl.unlockCost * 0.75);
      if (stateRef.current.money < cost) return;
      mutateState((draft) => {
        if (draft.mall[idx].hasManager) return;
        draft.money -= cost;
        draft.mall[idx].hasManager = true;
      });
      playTone([523, 784], 0.045);
      pushFeed(`👔 ${tpl.floor}. Kat Müdürü işe alındı`, `-${formatMoney(cost)}`);
    },
    [mutateState, playTone, pushFeed]
  );

  const handleTriggerMallEvent = useCallback(() => {
    const unlockedCount = stateRef.current.mall.filter((f) => f.unlocked).length;
    const cost = 500 * Math.max(1, unlockedCount);
    if (unlockedCount === 0 || stateRef.current.money < cost) return;
    mutateState((draft) => {
      draft.money -= cost;
      draft.mallBoostUntil = Date.now() + 60_000;
    });
    playTone([587, 740, 987], 0.055);
    pushFeed('🎉 AVM 2x Kampanya Şenliği başladı (60 sn)!', `-${formatMoney(cost)}`);
  }, [mutateState, playTone, pushFeed]);

  const handleBankDeposit = useCallback(
    (kind: 'dem' | 'term', amount: number) => {
      if (amount <= 0 || stateRef.current.money < amount) return;
      if (kind === 'term' && stateRef.current.v3.term > 0) return;
      mutateState((draft) => {
        draft.money -= amount;
        if (kind === 'dem') {
          draft.v3.dem += amount;
        } else {
          draft.v3.term = amount;
          draft.v3.termAt = Date.now();
        }
      });
      playTone([440, 554], 0.04);
      pushFeed(
        kind === 'dem'
          ? '🏦 Vadesiz hesaba yatırıldı'
          : '🏦 120 sn Vadeli hesaba yatırıldı',
        `-${formatMoney(amount)}`
      );
    },
    [mutateState, playTone, pushFeed]
  );

  const handleBankWithdraw = useCallback(
    (kind: 'dem' | 'term') => {
      let amount = 0;
      mutateState((draft) => {
        if (kind === 'dem' && draft.v3.dem > 0) {
          amount = Math.floor(draft.v3.dem);
          draft.money += amount;
          draft.v3.dem = 0;
        } else if (kind === 'term' && draft.v3.term > 0) {
          if (Date.now() - (draft.v3.termAt || 0) < 120_000) return;
          amount = Math.round(draft.v3.term * 1.12);
          draft.money += amount;
          draft.v3.term = 0;
          draft.v3.termAt = 0;
        }
      });
      if (amount > 0) {
        playTone([523, 784], 0.045);
        pushFeed(
          kind === 'dem'
            ? '🏦 Vadesiz hesaptan çekildi'
            : '🏦 Vadeli hesap +%12 faiziyle çekildi',
          `+${formatMoney(amount)}`
        );
      }
    },
    [mutateState, playTone, pushFeed]
  );

  const handleTakeLoan = useCallback(
    (tierId: string) => {
      const tier = LOAN_TIERS.find((t) => t.id === tierId);
      if (!tier || stateRef.current.v3.loans.length >= 2) return;
      mutateState((draft) => {
        draft.money += tier.principal;
        draft.v3.loans.push({
          id: `ln_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          tierId: tier.id,
          name: tier.name,
          principal: tier.principal,
          interestRate: tier.interestRate,
          totalOwed: tier.totalOwed,
          remainingOwed: tier.totalOwed,
          installmentsTotal: tier.installments,
          installmentsRemaining: tier.installments,
          installmentAmount: tier.installmentAmount,
          takenAt: Date.now(),
        });
      });
      playTone([523, 659], 0.045);
      pushFeed(`🏦 ${tier.name} çekildi`, `+${formatMoney(tier.principal)}`);
    },
    [mutateState, playTone, pushFeed]
  );

  const handlePayLoanInstallment = useCallback(
    (loanId: string) => {
      let paid = 0;
      mutateState((draft) => {
        const idx = draft.v3.loans.findIndex((l) => l.id === loanId);
        if (idx === -1) return;
        const loan = draft.v3.loans[idx];
        const due = Math.min(loan.installmentAmount, loan.remainingOwed);
        if (draft.money < due) return;
        draft.money -= due;
        paid = due;
        loan.remainingOwed = Math.max(0, loan.remainingOwed - due);
        loan.installmentsRemaining = Math.max(0, loan.installmentsRemaining - 1);
        if (loan.remainingOwed <= 0 || loan.installmentsRemaining <= 0) {
          draft.v3.loans.splice(idx, 1);
        }
      });
      if (paid > 0) {
        playTone([440, 587], 0.04);
        pushFeed('🏦 Kredi taksiti ödendi', `-${formatMoney(paid)}`);
      }
    },
    [mutateState, playTone, pushFeed]
  );

  const handlePayLoanFull = useCallback(
    (loanId: string) => {
      let paid = 0;
      mutateState((draft) => {
        const idx = draft.v3.loans.findIndex((l) => l.id === loanId);
        if (idx === -1) return;
        const loan = draft.v3.loans[idx];
        if (draft.money < loan.remainingOwed) return;
        draft.money -= loan.remainingOwed;
        paid = loan.remainingOwed;
        draft.v3.loans.splice(idx, 1);
      });
      if (paid > 0) {
        playTone([523, 784], 0.045);
        pushFeed('🏦 Kredi borcu tamamen kapatıldı!', `-${formatMoney(paid)}`);
      }
    },
    [mutateState, playTone, pushFeed]
  );

  const handleUpgradeStore = useCallback(() => {
    const lvl = stateRef.current.v3.store;
    if (lvl >= 10) return;
    const cost = Math.floor(2000 * Math.pow(1.9, lvl - 1) * getDifficulty(stateRef.current).costMult);
    if (stateRef.current.money < cost) return;
    mutateState((draft) => {
      draft.money -= cost;
      draft.v3.store += 1;
      progressQuests(draft, 'upgrade_action', 1);
    });
    playTone([523, 659, 784], 0.05);
    pushFeed(`🏬 Mağaza Sv.${lvl + 1} seviyesine büyütüldü!`, `-${formatMoney(cost)}`);
  }, [mutateState, playTone, pushFeed]);

  const handleUnlockShelf = useCallback(
    (shelfId: string) => {
      const tpl = getShelfTemplate(shelfId);
      if (!tpl) return;
      const cost = Math.floor(
        tpl.upgradeBaseCost * 2.2 * getDifficulty(stateRef.current).costMult
      );
      if (stateRef.current.money < cost) return;
      mutateState((draft) => {
        const branch =
          draft.markets.find((m) => m.id === draft.activeBranchId) ||
          draft.markets[0];
        if (!branch || branch.shelves.some((s) => s.id === shelfId)) return;
        draft.money -= cost;
        branch.shelves.push({
          id: tpl.id,
          level: 1,
          products: PRODUCT_TEMPLATES.filter((p) => p.shelfId === tpl.id).map(
            (p) => ({
              id: p.id,
              stock: Math.max(2, Math.floor(p.maxStock * 0.5)),
            })
          ),
        });
      });
      playTone([523, 659], 0.045);
      pushFeed(`🛒 ${tpl.icon} ${tpl.name} reyonu açıldı!`, `-${formatMoney(cost)}`);
    },
    [mutateState, playTone, pushFeed]
  );

  const handleBuyAvmSlot = useCallback(
    (floor: number, col: number) => {
      const key = `${floor}_${col}`;
      const curLvl = stateRef.current.v3.avm[key] || 0;
      const cost = Math.floor(
        300 * floor * floor * (1 + col * 0.5) * Math.pow(1.6, curLvl) * getDifficulty(stateRef.current).costMult
      );
      if (stateRef.current.money < cost) return;
      mutateState((draft) => {
        draft.money -= cost;
        draft.v3.avm[key] = (draft.v3.avm[key] || 0) + 1;
        progressQuests(draft, 'upgrade_action', 1);
      });
      playTone([494, 659], 0.04);
      pushFeed(`🏬 ${floor}. Kat AVM standı Sv.${curLvl + 1} oldu`, `-${formatMoney(cost)}`);
    },
    [mutateState, playTone, pushFeed]
  );

  const handleMiniGameComplete = useCallback(
    (result: MiniGameResult) => {
      mutateState((draft) => {
        draft.v3.mgAt = Date.now();
        draft.money += result.moneyReward;
        draft.totalEarned += result.moneyReward;
        draft.v3.xp += result.xpReward;
        while (draft.v3.lvl < 50 && draft.v3.xp >= xpForLevel(draft.v3.lvl)) {
          draft.v3.xp -= xpForLevel(draft.v3.lvl);
          draft.v3.lvl += 1;
        }
      });
      pushFeed(
        `🎮 Hızlı Kasa (${result.score} puan, +${result.xpReward} XP)`,
        `+${formatMoney(result.moneyReward)}`
      );
    },
    [mutateState, pushFeed]
  );

  const handleMiniGameDoubleReward = useCallback(
    (extraMoney: number, simulated: boolean) => {
      mutateState((draft) => {
        draft.money += extraMoney;
        draft.totalEarned += extraMoney;
        draft.v3.rewardedAdsWatched = (draft.v3.rewardedAdsWatched || 0) + 1;
        incrementDailyAdWatchCount(draft);
      });
      playTone([659, 880, 1046], 0.06);
      pushFeed(
        simulated
          ? '🎬 Mini Oyun 2x Bonus (Önizleme)'
          : '🎬 Mini Oyun 2x AdMob Bonusu',
        `+${formatMoney(extraMoney)}`
      );
      showToast(`🎉 Ödül 2x yapıldı (+${formatMoney(extraMoney)})!`);
    },
    [mutateState, playTone, pushFeed, showToast]
  );

  const handleEmailSubmit = useCallback(
    async (
      mode: 'register' | 'login',
      email: string,
      password: string,
      name: string
    ) => {
      const normalized = normalizeEmail(email);
      if (!isValidEmail(normalized)) return 'Geçerli bir e-posta adresi yaz.';
      if (password.length < 6) return 'Şifre en az 6 karakter olmalıdır.';
      if (!onlineRef.current) return 'Bağlantı servisi hazır değil.';

      try {
        if (mode === 'register') {
          const cleanName = sanitizeName(name, 24);
          const avail = await onlineRef.current.checkPlayerNameAvailable(cleanName);
          if (!avail.available) return avail.reason;
          await onlineRef.current.registerEmailUser(
            normalized,
            password,
            cleanName,
            stateRef.current
          );
          mutateState((draft) => {
            draft.v3.name = cleanName;
            draft.v3.customNameEdited = true;
          });
          showToast('🚀 Kayıt başarılı! Hoş geldin.');
          return '';
        }
        const res = await onlineRef.current.loginEmailUser(normalized, password);
        if (res.cloudGameState) {
          const merged = normalizeState(res.cloudGameState);
          merged.v3.name = res.customName;
          stateRef.current = merged;
          setState(merged);
        } else {
          mutateState((draft) => {
            draft.v3.name = res.customName;
          });
        }
        showToast('🔓 Giriş başarılı!');
        return '';
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('email-already-in-use')) {
          return 'Bu e-posta zaten kayıtlı. "Hesabım Var" sekmesinden giriş yap.';
        }
        if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
          return 'E-posta veya şifre hatalı.';
        }
        return 'Giriş yapılamadı. Lütfen bilgilerini kontrol et.';
      }
    },
    [mutateState, showToast]
  );

  const handleSaveName = useCallback(
    async (rawName: string): Promise<string> => {
      const clean = sanitizeName(rawName, 24);
      if (clean.length < 2) return 'Oyuncu adı en az 2 karakter olmalıdır.';
      if (onlineRef.current) {
        const check = await onlineRef.current.checkPlayerNameAvailable(
          clean,
          currentUid
        );
        if (!check.available) return check.reason;
      }
      mutateState((draft) => {
        draft.v3.name = clean;
        draft.v3.customNameEdited = true;
      });
      if (!isSignedIn) {
        try {
          localStorage.setItem(GUEST_SESSION_KEY, clean);
        } catch {
          // ignore
        }
      }
      await onlineRef.current?.updateUserName(clean, true);
      return '';
    },
    [currentUid, isSignedIn, mutateState]
  );

  const handleConfirmReset = useCallback(() => {
    const fresh = createInitialState();
    fresh.v3.name = stateRef.current.v3.name;
    fresh.v3.customNameEdited = stateRef.current.v3.customNameEdited;
    stateRef.current = fresh;
    setState(fresh);
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    setResetModalOpen(false);
    setActiveSheet('diff');
    showToast('🔄 Oyun sıfırlandı.');
  }, [showToast]);

  const incomePerSec = useMemo(() => estimateIncomePerSecond(state), [state]);
  const popularity = useMemo(() => getTotalPopularity(state), [state]);
  const leaderboard = useMemo(
    () => buildLeaderboard(players, currentUid, state.v3.lvl, state.v3.name),
    [players, currentUid, state.v3.lvl, state.v3.name]
  );
  const pendingFriendRequests = useMemo(
    () => friendships.filter((f) => f.st === 'p' && f.to === currentUid).length,
    [friendships, currentUid]
  );
  const adWatchCount = getDailyAdWatchCount(state);

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <HeaderHUD
        money={state.money}
        incomePerSec={incomePerSec}
        popularity={popularity}
        dayNumber={state.dayNumber}
        daySecondsRemaining={state.daySecondsRemaining}
        playerLevel={state.v3.lvl}
        playerName={state.v3.name}
        isSignedIn={isSignedIn || guestMode}
        isOnline={isOnline}
        adWatchCount={adWatchCount}
        adBusy={topAdBusy}
        adPreviewSec={topAdPreviewSec}
        onWatchTopAd={() => void handleWatchTopAd()}
        onOpenMenu={() => setDrawerOpen(true)}
        onOpenProfile={() => setActiveSheet('set')}
        onSave={handleSaveNow}
      />

      <main className="safe-px mx-auto max-w-[1440px] px-3 py-3 sm:px-4">
        <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
          {TOP_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`tab-${tab.id}`}
              onClick={() =>
                mutateState((draft) => {
                  draft.activeTab = tab.id;
                })
              }
              className={`h-9 shrink-0 rounded-xl border px-3.5 text-xs font-bold transition ${
                state.activeTab === tab.id
                  ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-[#151e31] text-slate-300 hover:bg-slate-800'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {state.activeTab === 'markets' && (
              <MarketsTab
                state={state}
                onSelectBranch={(id) =>
                  mutateState((draft) => {
                    draft.activeBranchId = id;
                  })
                }
                onBuyNewBranch={handleBuyNewBranch}
                onOrderProduct={handleOrderProduct}
                onOrderShelfAll={handleOrderShelfAll}
                onOrderAllShelves={handleOrderAllShelves}
                onGoToUpgrades={() =>
                  mutateState((draft) => {
                    draft.activeTab = 'upgrades';
                  })
                }
              />
            )}
            {state.activeTab === 'upgrades' && (
              <UpgradesTab
                state={state}
                onSelectBranch={(id) =>
                  mutateState((draft) => {
                    draft.activeBranchId = id;
                  })
                }
                onUpgradeShopMain={handleUpgradeShopMain}
                onUpgradeShopModule={handleUpgradeShopModule}
                onUpgradeShelf={handleUpgradeShelf}
                onHireStaff={handleHireStaff}
              />
            )}
            {state.activeTab === 'logistics' && (
              <LogisticsTab
                state={state}
                onOrderProduct={handleOrderProduct}
              />
            )}
            {state.activeTab === 'quests' && (
              <QuestsTab
                state={state}
                onClaimQuest={handleClaimQuest}
                onClaimBonus={handleClaimDailyBonus}
              />
            )}
            {state.activeTab === 'ads' && (
              <AdsTab
                state={state}
                onLaunchAd={handleLaunchAd}
                onClaimRewardedAdBonus={handleClaimRewardedAdBonus}
                onRewardedAdError={handleRewardedAdError}
              />
            )}
            {state.activeTab === 'mall' && (
              <MallTab
                state={state}
                onUnlockFloor={handleUnlockFloor}
                onUpgradeFloor={handleUpgradeFloor}
                onHireManager={handleHireManager}
                onTriggerEvent={handleTriggerMallEvent}
              />
            )}
          </div>

          <div className="lg:col-span-4">
            <SidebarFeed
              state={state}
              feedEntries={feedEntries}
              onSwitchTab={(tab) =>
                mutateState((draft) => {
                  draft.activeTab = tab;
                })
              }
              onClaimQuest={handleClaimQuest}
            />
          </div>
        </div>
      </main>

      <nav
        aria-label="Alt sosyal ve finans menüsü"
        data-testid="bottom-nav"
        className="safe-pb safe-px fixed inset-x-0 bottom-0 z-[80] border-t border-white/10 bg-[#0d1526]/95 backdrop-blur-md"
      >
        <div className="mx-auto grid h-[68px] max-w-3xl grid-cols-6 gap-1 px-2 py-1.5">
          {BOTTOM_NAV_ITEMS.map((item) => {
            const active = activeSheet === item.id;
            const showBadge = item.id === 'friends' && pendingFriendRequests > 0;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                onClick={() =>
                  setActiveSheet((prev) => (prev === item.id ? null : item.id))
                }
                className={`relative flex flex-col items-center justify-center rounded-xl border text-[11px] font-bold transition ${
                  active
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/10 bg-[#151e31]/90 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="text-base leading-none">{item.icon}</span>
                <span className="mt-1 truncate">{item.label}</span>
                {showBadge && (
                  <span className="mono absolute top-1 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-extrabold text-amber-950">
                    {pendingFriendRequests}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <BottomSheet
        sheet={activeSheet}
        state={state}
        onClose={() => setActiveSheet(null)}
        onSwitchSheet={(s) => setActiveSheet(s)}
        onPickDifficulty={handlePickDifficulty}
        isSignedIn={isSignedIn || guestMode}
        isOnline={isOnline}
        currentUid={currentUid}
        chatError={chatError}
        players={players}
        globalMessages={globalMessages}
        friendships={friendships}
        directMessages={directMessages}
        clans={clans}
        clanMessages={clanMessages}
        onRetryAnonChat={() =>
          onlineRef.current?.signInAnon() ?? Promise.resolve(false)
        }
        onSendGlobal={(msg) =>
          onlineRef.current?.sendGlobalMessage(msg) ?? Promise.resolve(false)
        }
        onSendFriendReq={(uid) =>
          onlineRef.current?.sendFriendRequest(uid) ?? Promise.resolve(false)
        }
        onAcceptFriendReq={(uid) =>
          onlineRef.current?.acceptFriendRequest(uid) ?? Promise.resolve(false)
        }
        onRemoveFriend={(uid) =>
          onlineRef.current?.removeFriend(uid) ?? Promise.resolve(false)
        }
        onSendDm={(uid, msg) =>
          onlineRef.current?.sendDirectMessage(uid, msg) ?? Promise.resolve(false)
        }
        onCreateClan={(name, tag) =>
          onlineRef.current?.createClan(name, tag) ?? Promise.resolve(false)
        }
        onJoinClan={(id) =>
          onlineRef.current?.joinClan(id) ?? Promise.resolve(false)
        }
        onLeaveClan={() => onlineRef.current?.leaveClan() ?? Promise.resolve()}
        onSendClanMsg={(id, msg) =>
          onlineRef.current?.sendClanMessage(id, msg) ?? Promise.resolve(false)
        }
        onBankDeposit={handleBankDeposit}
        onBankWithdraw={handleBankWithdraw}
        onTakeLoan={handleTakeLoan}
        onPayLoanInstallment={handlePayLoanInstallment}
        onPayLoanFull={handlePayLoanFull}
        onUpgradeStore={handleUpgradeStore}
        onStartMiniGame={() => {
          setActiveSheet(null);
          setMiniGameOpen(true);
        }}
        onUnlockShelf={handleUnlockShelf}
        onBuyAvmSlot={handleBuyAvmSlot}
        onSaveName={handleSaveName}
        onToggleSound={() =>
          mutateState((draft) => {
            draft.soundEnabled = !draft.soundEnabled;
          })
        }
        onSignOut={() => {
          setActiveSheet(null);
          setGuestMode(false);
          void onlineRef.current?.signOutUser();
        }}
        onOpenReset={() => setResetModalOpen(true)}
      />

      <InfoDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        leaderboard={leaderboard}
        playerLevel={state.v3.lvl}
        playerXp={state.v3.xp}
        playerName={state.v3.name}
        totalEarned={state.totalEarned}
        totalSales={state.totalSales}
        soundEnabled={state.soundEnabled}
        isFullscreen={isFullscreen}
        canFullscreen={canFullscreen}
        isOnline={isOnline}
        onToggleSound={() =>
          mutateState((draft) => {
            draft.soundEnabled = !draft.soundEnabled;
          })
        }
        onToggleFullscreen={() => {
          if (document.fullscreenElement) {
            void document.exitFullscreen();
          } else {
            void document.documentElement.requestFullscreen();
          }
        }}
        onOpenReset={() => setResetModalOpen(true)}
      />

      <AuthModal
        open={authReady && !isSignedIn && !guestMode}
        onEmailSubmit={handleEmailSubmit}
      />

      <EntryAdModal
        open={entryAdOpen}
        secondsLeft={entryAdSeconds}
        totalSeconds={5}
        onContinue={() => setEntryAdOpen(false)}
      />

      <MiniGameModal
        open={miniGameOpen}
        storeLevel={state.v3.store}
        onPlayTone={playTone}
        onComplete={handleMiniGameComplete}
        onDoubleReward={handleMiniGameDoubleReward}
        onCancel={() => setMiniGameOpen(false)}
      />

      {resetModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Oyunu Sıfırla"
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#151e31] p-5 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-white">
              🔄 Oyunu Sıfırla
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Tüm market şubelerin, paran ve ilerlemen sıfırlanacak. Emin misin?
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="h-9 flex-1 rounded-lg border border-white/15 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="h-9 flex-1 rounded-lg bg-red-600 text-xs font-bold text-white hover:bg-red-500"
              >
                Evet, Sıfırla
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="safe-top-offset fixed right-4 z-[160] rounded-xl border border-emerald-400/50 bg-[#151e31] px-4 py-2 text-xs font-bold text-emerald-300 shadow-lg">
          {toast}
        </div>
      )}

      {floatingTexts.map((ft) => (
        <div
          key={ft.id}
          style={{ left: `${ft.x}px`, top: `${ft.y}px` }}
          className="float-text mono text-xs font-extrabold text-emerald-300 drop-shadow"
        >
          {ft.text}
        </div>
      ))}
    </div>
  );
}
