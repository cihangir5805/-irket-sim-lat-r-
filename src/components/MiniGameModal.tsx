import { useEffect, useRef, useState } from 'react';
import { Flame, Timer, Trophy, X } from 'lucide-react';
import {
  MINIGAME_BEST_KEY,
  MINIGAME_DURATION_SECONDS,
  MINIGAME_NORMAL_EMOJIS,
} from '../data/gameData';
import { isNativeAdMobAvailable, showRewardedAd } from '../services/admob';
import type { MiniGameResult } from '../types/game';
import {
  computeMiniGameReward,
  formatMoney,
  getComboMultiplier,
  readMiniGameBest,
} from '../utils/gameLogic';

type TargetKind = 'normal' | 'vip' | 'gift' | 'hazard';

interface SpawnTarget {
  id: number;
  kind: TargetKind;
  emoji: string;
  xPct: number;
  yPct: number;
  createdAt: number;
  ttlMs: number;
}

interface FloatingNote {
  id: number;
  xPct: number;
  yPct: number;
  text: string;
  tone: 'good' | 'vip' | 'gift' | 'bad';
}

interface MiniGameModalProps {
  open: boolean;
  storeLevel: number;
  onPlayTone: (freqs: number[], duration?: number) => void;
  onComplete: (result: MiniGameResult) => void;
  onDoubleReward: (extraMoney: number, simulated: boolean) => void;
  onCancel: () => void;
}

export default function MiniGameModal({
  open,
  storeLevel,
  onPlayTone,
  onComplete,
  onDoubleReward,
  onCancel,
}: MiniGameModalProps) {
  const [phase, setPhase] = useState<'playing' | 'finished'>('playing');
  const [timeLeft, setTimeLeft] = useState(MINIGAME_DURATION_SECONDS);
  const [score, setScore] = useState(0);
  const [served, setServed] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [instantCash, setInstantCash] = useState(0);
  const [targets, setTargets] = useState<SpawnTarget[]>([]);
  const [notes, setNotes] = useState<FloatingNote[]>([]);
  const [bestScore, setBestScore] = useState(() => readMiniGameBest());
  const [isNewBest, setIsNewBest] = useState(false);
  const [doubled, setDoubled] = useState(false);
  const [adBusy, setAdBusy] = useState(false);
  const [adError, setAdError] = useState('');
  const [adPreviewSec, setAdPreviewSec] = useState(0);

  const statsRef = useRef({
    score: 0,
    served: 0,
    streak: 0,
    bestStreak: 0,
    instantCash: 0,
    lastSpawnAt: 0,
    finished: false,
  });

  useEffect(() => {
    if (!open) return;
    setBestScore(readMiniGameBest());
    setIsNewBest(false);
    setDoubled(false);
    setAdBusy(false);
    setAdError('');
    setAdPreviewSec(0);
    setPhase('playing');
    setTimeLeft(MINIGAME_DURATION_SECONDS);
    setScore(0);
    setServed(0);
    setStreak(0);
    setBestStreak(0);
    setInstantCash(0);
    setNotes([]);
    statsRef.current = {
      score: 0,
      served: 0,
      streak: 0,
      bestStreak: 0,
      instantCash: 0,
      lastSpawnAt: 0,
      finished: false,
    };
    const now = Date.now();
    setTargets([
      {
        id: now + 1,
        kind: 'normal',
        emoji: MINIGAME_NORMAL_EMOJIS[0],
        xPct: 28,
        yPct: 38,
        createdAt: now,
        ttlMs: 2400,
      },
      {
        id: now + 2,
        kind: 'vip',
        emoji: '👑',
        xPct: 70,
        yPct: 58,
        createdAt: now,
        ttlMs: 2000,
      },
    ]);
  }, [open]);

  useEffect(() => {
    if (!open || phase !== 'playing') return;
    const timer = setInterval(() => {
      const now = Date.now();
      setTimeLeft((prev) => {
        const next = Math.max(0, Number((prev - 0.25).toFixed(2)));
        if (next <= 0 && !statsRef.current.finished) {
          statsRef.current.finished = true;
          const st = statsRef.current;
          const { moneyReward, xpReward } = computeMiniGameReward(
            st.score,
            storeLevel,
            st.bestStreak,
            st.instantCash
          );
          if (st.score > readMiniGameBest()) {
            try {
              localStorage.setItem(MINIGAME_BEST_KEY, String(st.score));
            } catch {
              // ignore
            }
            setBestScore(st.score);
            setIsNewBest(true);
          }
          onPlayTone([587, 740, 987], 0.05);
          setTargets([]);
          setPhase('finished');
          onComplete({
            score: st.score,
            served: st.served,
            bestStreak: st.bestStreak,
            moneyReward,
            xpReward,
          });
        }
        return next;
      });

      setTargets((prev) => {
        const alive = prev.filter((t) => now - t.createdAt < t.ttlMs);
        if (now - statsRef.current.lastSpawnAt >= 460 && alive.length < 5) {
          statsRef.current.lastSpawnAt = now;
          const roll = Math.random();
          let kind: TargetKind = 'normal';
          let emoji =
            MINIGAME_NORMAL_EMOJIS[
              Math.floor(Math.random() * MINIGAME_NORMAL_EMOJIS.length)
            ];
          let ttlMs = 2300;
          if (roll > 0.88) {
            kind = 'gift';
            emoji = '💎';
            ttlMs = 1750;
          } else if (roll > 0.72) {
            kind = 'vip';
            emoji = '👑';
            ttlMs = 1850;
          } else if (roll < 0.14 && alive.some((t) => t.kind !== 'hazard')) {
            kind = 'hazard';
            emoji = '🚫';
            ttlMs = 1950;
          }
          let xPct = 15 + Math.random() * 70;
          let yPct = 18 + Math.random() * 64;
          for (let attempt = 0; attempt < 10; attempt++) {
            const cx = 15 + Math.random() * 70;
            const cy = 18 + Math.random() * 64;
            if (!alive.some((t) => Math.hypot(t.xPct - cx, t.yPct - cy) < 22)) {
              xPct = cx;
              yPct = cy;
              break;
            }
          }
          return [
            ...alive,
            {
              id: now + Math.random(),
              kind,
              emoji,
              xPct,
              yPct,
              createdAt: now,
              ttlMs,
            },
          ];
        }
        return alive;
      });

      setNotes((prev) => prev.filter((n) => now - n.id < 700));
    }, 250);
    return () => clearInterval(timer);
  }, [open, phase, storeLevel, onComplete, onPlayTone]);

  if (!open) return null;

  const combo = getComboMultiplier(streak);
  const timePct = Math.max(0, Math.min(100, (timeLeft / MINIGAME_DURATION_SECONDS) * 100));
  const reward = computeMiniGameReward(score, storeLevel, bestStreak, instantCash);
  const isNative = isNativeAdMobAvailable();

  const pushNote = (
    xPct: number,
    yPct: number,
    text: string,
    tone: FloatingNote['tone']
  ) => {
    const id = Date.now() + Math.random();
    setNotes((prev) => [...prev.slice(-6), { id, xPct, yPct, text, tone }]);
  };

  const handleTapTarget = (target: SpawnTarget) => {
    if (phase !== 'playing') return;
    setTargets((prev) => prev.filter((t) => t.id !== target.id));

    if (target.kind === 'hazard') {
      const nextScore = Math.max(0, statsRef.current.score - 2);
      statsRef.current.score = nextScore;
      statsRef.current.streak = 0;
      setScore(nextScore);
      setStreak(0);
      onPlayTone([220, 165], 0.05);
      pushNote(target.xPct, target.yPct, '-2 Hata!', 'bad');
      return;
    }

    const nextStreak = statsRef.current.streak + 1;
    const nextBest = Math.max(statsRef.current.bestStreak, nextStreak);
    const mult = getComboMultiplier(nextStreak);
    let basePts = 1;
    let tone: FloatingNote['tone'] = 'good';
    let label = '';

    if (target.kind === 'vip') {
      basePts = 3;
      tone = 'vip';
      setTimeLeft((prev) => Math.min(MINIGAME_DURATION_SECONDS, Number((prev + 0.5).toFixed(1))));
      onPlayTone([659, 880], 0.045);
    } else if (target.kind === 'gift') {
      basePts = 5;
      tone = 'gift';
      const cash = 60 + 30 * Math.max(1, storeLevel);
      statsRef.current.instantCash += cash;
      setInstantCash(statsRef.current.instantCash);
      onPlayTone([784, 1046], 0.05);
      label = `+${Math.round(basePts * mult)} 💎`;
    } else {
      onPlayTone([523 + Math.min(350, nextStreak * 18)], 0.035);
    }

    const pts = Math.round(basePts * mult);
    statsRef.current.score += pts;
    statsRef.current.served += 1;
    statsRef.current.streak = nextStreak;
    statsRef.current.bestStreak = nextBest;
    setScore(statsRef.current.score);
    setServed(statsRef.current.served);
    setStreak(nextStreak);
    setBestStreak(nextBest);

    if (!label) {
      label =
        target.kind === 'vip'
          ? `+${pts} VIP (+0.5sn)`
          : mult > 1
          ? `+${pts} (x${mult})`
          : `+${pts}`;
    }
    pushNote(target.xPct, target.yPct, label, tone);
  };

  const handleWatchDoubleAd = async () => {
    if (adBusy || doubled || reward.moneyReward <= 0) return;
    setAdBusy(true);
    setAdError('');
    setAdPreviewSec(0);
    try {
      const result = await showRewardedAd((sec) => setAdPreviewSec(sec));
      if (result.rewarded) {
        setDoubled(true);
        onDoubleReward(reward.moneyReward, result.simulated);
      } else {
        setAdError(result.error || 'Reklam tamamlanmadığı için 2x ödül verilmedi.');
      }
    } finally {
      setAdBusy(false);
      setAdPreviewSec(0);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hızlı Kasa Mini Oyunu"
      className="safe-pt safe-pb safe-px fixed inset-0 z-[150] flex items-center justify-center bg-[#070d19]/95 p-3"
    >
      {phase === 'playing' ? (
        <div className="w-full max-w-[440px] rounded-2xl border border-white/15 bg-[#121a2d] p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                🎮 Hızlı Kasa Yarışı
              </h3>
              <p className="text-[11px] text-slate-400">
                Müşteri (+1) · 👑 VIP (+3, +0.5sn) · 💎 (+5, Nakit) · 🚫 Dokunma!
              </p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Mini oyundan çık"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/10 bg-[#0b1324] px-2.5 py-2 text-center">
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Puan
              </div>
              <div
                data-testid="minigame-score"
                className="mono text-base font-bold text-emerald-400"
              >
                {score}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0b1324] px-2.5 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] tracking-wider text-slate-400 uppercase">
                <Flame className="h-3 w-3 text-amber-400" />
                <span>Kombo</span>
              </div>
              <div
                data-testid="minigame-combo"
                className="mono text-base font-bold text-amber-300"
              >
                x{combo} <span className="text-[11px] text-slate-400">({streak})</span>
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0b1324] px-2.5 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] tracking-wider text-slate-400 uppercase">
                <Timer className="h-3 w-3 text-sky-400" />
                <span>Süre</span>
              </div>
              <div
                data-testid="minigame-time"
                className={`mono text-base font-bold ${
                  timeLeft <= 5 ? 'text-red-400' : 'text-sky-300'
                }`}
              >
                {timeLeft.toFixed(1)}s
              </div>
            </div>
          </div>

          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className={`h-full transition-colors duration-200 ${
                timeLeft <= 5
                  ? 'bg-red-500'
                  : timeLeft <= 10
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
              }`}
              style={{ width: `${timePct}%` }}
            />
          </div>

          <div
            data-testid="minigame-arena"
            className="relative mt-3 h-[320px] w-full overflow-hidden rounded-xl border border-white/15 bg-gradient-to-b from-[#0d1629] to-[#08101e] select-none"
          >
            {targets.map((target) => {
              const style = {
                normal: 'border-white/20 bg-slate-800 hover:bg-slate-700',
                vip: 'border-amber-400 bg-amber-500/25 ring-2 ring-amber-400/40',
                gift: 'border-cyan-300 bg-cyan-500/25 ring-2 ring-cyan-400/50 shadow-[0_0_16px_rgba(34,211,238,0.45)]',
                hazard: 'border-red-500/80 bg-red-950/70',
              }[target.kind];
              return (
                <button
                  key={target.id}
                  type="button"
                  data-testid={`minigame-target-${target.kind}`}
                  onClick={() => handleTapTarget(target)}
                  style={{
                    left: `${target.xPct}%`,
                    top: `${target.yPct}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute flex h-13 w-13 touch-manipulation items-center justify-center rounded-full border-2 text-2xl shadow-lg active:scale-90 ${style}`}
                >
                  {target.emoji}
                </button>
              );
            })}

            {notes.map((n) => {
              const color = {
                good: 'text-emerald-300',
                vip: 'text-amber-300',
                gift: 'text-cyan-300',
                bad: 'text-red-400',
              }[n.tone];
              return (
                <div
                  key={n.id}
                  style={{
                    left: `${n.xPct}%`,
                    top: `${n.yPct}%`,
                    transform: 'translate(-50%, -140%)',
                  }}
                  className={`mono pointer-events-none absolute text-xs font-extrabold drop-shadow ${color}`}
                >
                  {n.text}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          data-testid="minigame-results"
          className="w-full max-w-[390px] rounded-2xl border border-white/15 bg-[#121a2d] p-5 text-center shadow-2xl"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
            <Trophy className="h-6 w-6" />
          </div>
          <h3 className="font-display mt-3 text-xl font-bold text-white">
            Süre Doldu!
          </h3>
          {isNewBest && (
            <div className="mt-1 text-xs font-bold text-amber-300">
              🎉 Yeni Kişisel Rekor!
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-white/10 bg-[#0b1324] p-3">
              <div className="text-slate-400">Skor</div>
              <div className="mono mt-0.5 text-lg font-extrabold text-white">
                {score}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0b1324] p-3">
              <div className="text-slate-400">Rekor</div>
              <div className="mono mt-0.5 text-lg font-extrabold text-amber-300">
                {bestScore}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0b1324] p-3">
              <div className="text-slate-400">Müşteri</div>
              <div className="mono mt-0.5 text-base font-bold text-sky-300">
                {served}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0b1324] p-3">
              <div className="text-slate-400">En İyi Seri</div>
              <div className="mono mt-0.5 text-base font-bold text-emerald-300">
                {bestStreak}
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-emerald-500/35 bg-emerald-500/12 p-3">
            <div className="text-[11px] text-emerald-200">Kazanılan Ödül</div>
            <div className="mono mt-0.5 text-base font-extrabold text-emerald-400">
              +{formatMoney(doubled ? reward.moneyReward * 2 : reward.moneyReward)} · +
              {reward.xpReward} XP
            </div>
          </div>

          {!doubled && reward.moneyReward > 0 && (
            <button
              type="button"
              disabled={adBusy}
              data-testid="minigame-double-ad-btn"
              onClick={() => void handleWatchDoubleAd()}
              className="mt-3 h-10 w-full rounded-xl bg-amber-500 text-xs font-extrabold text-amber-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {adBusy
                ? adPreviewSec > 0
                  ? `Ödüllü Reklam Önizleme (${adPreviewSec} sn)...`
                  : 'Reklam Yükleniyor...'
                : `🎬 Reklam İzle ve Ödülü 2x Yap (+${formatMoney(reward.moneyReward)})`}
            </button>
          )}
          {!isNative && !doubled && reward.moneyReward > 0 && (
            <div className="mt-1 text-[10px] text-slate-400">
              Web önizlemesi aktif — Android APK&apos;da gerçek AdMob videosu açılır.
            </div>
          )}
          {adError && (
            <div className="mt-2 rounded-lg border border-red-500/35 bg-red-500/15 px-3 py-1.5 text-xs text-red-200">
              {adError}
            </div>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="mt-3 h-10 w-full rounded-xl bg-emerald-500 text-sm font-bold text-emerald-950 hover:bg-emerald-400"
          >
            Tamam
          </button>
        </div>
      )}
    </div>
  );
}
