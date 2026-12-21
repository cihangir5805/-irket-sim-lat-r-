import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  AVM_ROWS,
  DIFFICULTIES,
  LOAN_TIERS,
  SHELF_TEMPLATES,
} from '../data/gameData';
import {
  isPrivacyOptionsRequired,
  openPrivacyOptionsForm,
} from '../services/admob';
import type {
  Clan,
  ClanMessage,
  DifficultyId,
  DirectMessage,
  Friendship,
  GameState,
  GlobalChatMessage,
  OnlinePlayer,
  SheetId,
} from '../types/game';
import {
  formatClock,
  formatDuration,
  formatMoney,
  getAvmSlotCost,
  getDifficulty,
  getFriendshipKey,
  isPlayerOnline,
  isVisiblePlayer,
  sanitizeName,
} from '../utils/gameLogic';

interface BottomSheetProps {
  sheet: SheetId;
  state: GameState;
  onClose: () => void;
  onSwitchSheet: (sheet: SheetId) => void;
  onPickDifficulty: (diff: DifficultyId) => void;
  isSignedIn: boolean;
  isOnline: boolean;
  currentUid: string;
  chatError: string;
  players: Record<string, OnlinePlayer>;
  globalMessages: GlobalChatMessage[];
  friendships: Friendship[];
  directMessages: DirectMessage[];
  clans: Clan[];
  clanMessages: ClanMessage[];
  onRetryAnonChat: () => Promise<boolean>;
  onSendGlobal: (msg: string) => Promise<boolean>;
  onSendFriendReq: (uid: string) => Promise<boolean>;
  onAcceptFriendReq: (uid: string) => Promise<boolean>;
  onRemoveFriend: (uid: string) => Promise<boolean>;
  onSendDm: (uid: string, msg: string) => Promise<boolean>;
  onCreateClan: (name: string, tag: string) => Promise<boolean>;
  onJoinClan: (clanId: string) => Promise<boolean>;
  onLeaveClan: () => Promise<void>;
  onSendClanMsg: (clanId: string, msg: string) => Promise<boolean>;
  onBankDeposit: (kind: 'dem' | 'term', amount: number) => void;
  onBankWithdraw: (kind: 'dem' | 'term') => void;
  onTakeLoan: (tierId: string) => void;
  onPayLoanInstallment: (loanId: string) => void;
  onPayLoanFull: (loanId: string) => void;
  onUpgradeStore: () => void;
  onStartMiniGame: () => void;
  onUnlockShelf: (shelfId: string) => void;
  onBuyAvmSlot: (floor: number, col: number) => void;
  onSaveName: (name: string) => Promise<string>;
  onToggleSound: () => void;
  onSignOut: () => void;
  onOpenReset: () => void;
}

export default function BottomSheet({
  sheet,
  state,
  onClose,
  onSwitchSheet,
  onPickDifficulty,
  isSignedIn,
  isOnline,
  currentUid,
  chatError,
  players,
  globalMessages,
  friendships,
  directMessages,
  clans,
  clanMessages,
  onRetryAnonChat,
  onSendGlobal,
  onSendFriendReq,
  onAcceptFriendReq,
  onRemoveFriend,
  onSendDm,
  onCreateClan,
  onJoinClan,
  onLeaveClan,
  onSendClanMsg,
  onBankDeposit,
  onBankWithdraw,
  onTakeLoan,
  onPayLoanInstallment,
  onPayLoanFull,
  onUpgradeStore,
  onStartMiniGame,
  onUnlockShelf,
  onBuyAvmSlot,
  onSaveName,
  onToggleSound,
  onSignOut,
  onOpenReset,
}: BottomSheetProps) {
  const [chatChannel, setChatChannel] = useState<string>('global');
  const [globalText, setGlobalText] = useState('');
  const [dmText, setDmText] = useState('');
  const [clanText, setClanText] = useState('');
  const [sending, setSending] = useState(false);
  const [newClanName, setNewClanName] = useState('');
  const [newClanTag, setNewClanTag] = useState('');
  const [clanError, setClanError] = useState('');
  const [bankAmount, setBankAmount] = useState('500');
  const [nameInput, setNameInput] = useState(state.v3.name || 'Patron');
  const [nameMsg, setNameMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [savingName, setSavingName] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNameInput(state.v3.name || 'Patron');
  }, [state.v3.name, sheet]);

  useEffect(() => {
    if (sheet === 'chat' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [sheet, chatChannel, globalMessages.length, directMessages.length]);

  if (!sheet) return null;

  const isDiffModal = sheet === 'diff';
  const currentBranch =
    state.markets.find((m) => m.id === state.activeBranchId) || state.markets[0];
  const myClan = clans.find((c) => Array.isArray(c.members) && c.members.includes(currentUid));

  const incomingRequests = friendships.filter(
    (f) => f.st === 'p' && f.to === currentUid
  );
  const acceptedFriends = friendships
    .filter((f) => f.st === 'a')
    .map((f) => (f.f === currentUid ? f.to : f.f));
  const pendingOut = friendships
    .filter((f) => f.st === 'p' && f.f === currentUid)
    .map((f) => f.to);

  const otherPlayers = Object.values(players).filter(
    (p) =>
      p.uid !== currentUid &&
      isVisiblePlayer(p, currentUid) &&
      !acceptedFriends.includes(p.uid) &&
      !pendingOut.includes(p.uid) &&
      !incomingRequests.some((r) => r.f === p.uid)
  );

  const getPlayerLabel = (uid: string) =>
    sanitizeName(players[uid]?.n, 24) || 'Oyuncu';

  const now = Date.now();
  const termReady = state.v3.term > 0 && now - (state.v3.termAt || 0) >= 120_000;
  const termRemainSec =
    state.v3.term > 0
      ? Math.max(0, Math.ceil((120_000 - (now - (state.v3.termAt || 0))) / 1000))
      : 0;
  const storeCost = Math.floor(
    2000 * Math.pow(1.9, state.v3.store - 1) * getDifficulty(state).costMult
  );
  const mgCooldownSec = Math.max(
    0,
    Math.ceil((60_000 - (now - (state.v3.mgAt || 0))) / 1000)
  );

  const handleSendGlobalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const txt = globalText.trim();
    if (!txt || sending) return;
    setSending(true);
    try {
      const ok = await onSendGlobal(txt);
      if (ok) setGlobalText('');
    } finally {
      setSending(false);
    }
  };

  const handleSendDmSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const txt = dmText.trim();
    if (!txt || sending || chatChannel === 'global') return;
    setSending(true);
    try {
      const ok = await onSendDm(chatChannel, txt);
      if (ok) setDmText('');
    } finally {
      setSending(false);
    }
  };

  const handleSendClanSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const txt = clanText.trim();
    if (!txt || sending || !myClan) return;
    setSending(true);
    try {
      const ok = await onSendClanMsg(myClan.id, txt);
      if (ok) setClanText('');
    } finally {
      setSending(false);
    }
  };

  const handleCreateClan = async (e: FormEvent) => {
    e.preventDefault();
    const cn = newClanName.trim();
    if (cn.length < 2) {
      setClanError('Klan adı en az 2 karakter olmalı.');
      return;
    }
    setClanError('');
    const ok = await onCreateClan(cn, newClanTag);
    if (ok) {
      setNewClanName('');
      setNewClanTag('');
    } else {
      setClanError('Klan oluşturulamadı.');
    }
  };

  const handleSaveNameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (savingName) return;
    setSavingName(true);
    setNameMsg(null);
    try {
      const err = await onSaveName(nameInput);
      if (err) setNameMsg({ text: err, ok: false });
      else setNameMsg({ text: 'Oyuncu adı güncellendi!', ok: true });
    } finally {
      setSavingName(false);
    }
  };

  const renderNeedAuth = (title: string) => (
    <div className="space-y-3 rounded-xl border border-white/10 bg-[#0f172a] p-4 text-center">
      <div className="text-sm font-bold text-white">{title}</div>
      <p className="text-xs text-slate-400">
        Çevrimiçi özellikleri kullanmak için e-posta hesabınla giriş yap veya bağlantıyı yeniden dene.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => void onRetryAnonChat()}
          className="h-9 rounded-lg border border-white/15 bg-slate-800 px-4 text-xs font-semibold text-slate-200 hover:bg-slate-700"
        >
          Tekrar Bağlan
        </button>
      </div>
    </div>
  );

  const dmMessages =
    chatChannel !== 'global'
      ? directMessages.filter(
          (m) => m.k === getFriendshipKey(currentUid, chatChannel)
        )
      : [];

  return (
    <div
      className="safe-pt safe-px fixed inset-0 z-[95] flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => {
        if (!isDiffModal) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="safe-pb safe-sheet-max flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-white/15 bg-[#151e31] shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h3 className="font-display text-base font-bold text-white">
            {sheet === 'diff' && '🎯 Zorluk Seviyesi Seç'}
            {sheet === 'chat' && '💬 Çevrimiçi Sohbet'}
            {sheet === 'friends' && '👥 Arkadaşlar'}
            {sheet === 'clan' && '🛡️ Klanlar'}
            {sheet === 'bank' && '🏦 Ticaret Bankası'}
            {sheet === 'store' && '🏬 Mağaza & Mini Oyun'}
            {sheet === 'set' && '⚙️ Ayarlar & Profil'}
          </h3>
          {!isDiffModal && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {sheet === 'diff' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-300">
                Şirketini nasıl yönetmek istersin? Başlangıç bütçesi ve gelir çarpanı seçimine göre belirlenir.
              </p>
              {(['easy', 'mid', 'hard'] as DifficultyId[]).map((diffKey) => {
                const cfg = DIFFICULTIES[diffKey];
                return (
                  <button
                    key={diffKey}
                    type="button"
                    data-testid={`pick-diff-${diffKey}`}
                    onClick={() => onPickDifficulty(diffKey)}
                    className="flex w-full items-start gap-3 rounded-xl border border-white/10 bg-[#0f172a] p-3.5 text-left transition hover:border-emerald-400/60 hover:bg-slate-800"
                  >
                    <span className="text-2xl">{cfg.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-sm font-bold text-white">
                        {cfg.n}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{cfg.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {sheet === 'chat' && (
            <div className="space-y-3">
              {!isSignedIn ? (
                renderNeedAuth('Sohbete katılmak için giriş yap')
              ) : (
                <>
                  {chatError && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/35 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                      <span>{chatError}</span>
                      <button
                        type="button"
                        onClick={() => void onRetryAnonChat()}
                        className="rounded bg-red-500/30 px-2 py-1 text-[11px] font-bold hover:bg-red-500/40"
                      >
                        Tekrar Dene
                      </button>
                    </div>
                  )}

                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setChatChannel('global')}
                      className={`h-8 shrink-0 rounded-lg border px-3 text-xs font-bold ${
                        chatChannel === 'global'
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                          : 'border-white/10 bg-[#0f172a] text-slate-300'
                      }`}
                    >
                      🌍 Herkese Açık
                    </button>
                    {acceptedFriends.map((fUid) => (
                      <button
                        key={fUid}
                        type="button"
                        onClick={() => setChatChannel(fUid)}
                        className={`h-8 shrink-0 rounded-lg border px-3 text-xs font-bold ${
                          chatChannel === fUid
                            ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                            : 'border-white/10 bg-[#0f172a] text-slate-300'
                        }`}
                      >
                        {isPlayerOnline(players[fUid]) ? '🟢' : '⚪'}{' '}
                        {getPlayerLabel(fUid)}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => onSwitchSheet('friends')}
                      className="h-8 shrink-0 rounded-lg border border-white/10 bg-slate-800 px-3 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                    >
                      👥 Arkadaş Listesi
                    </button>
                  </div>

                  <div
                    ref={chatScrollRef}
                    className="h-64 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-[#0f172a] p-3"
                  >
                    {chatChannel === 'global' ? (
                      globalMessages.length === 0 ? (
                        <p className="text-center text-xs text-slate-400">
                          {isOnline
                            ? 'Henüz mesaj yok. İlk mesajı sen yaz!'
                            : 'Bağlantı kuruluyor...'}
                        </p>
                      ) : (
                        globalMessages.map((msg) => {
                          const mine = msg.uid === currentUid;
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col ${
                                mine ? 'items-end' : 'items-start'
                              }`}
                            >
                              <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                                <span className="font-semibold text-slate-300">
                                  {msg.n}
                                </span>
                                <span>{formatClock(msg.t)}</span>
                              </div>
                              <div
                                className={`max-w-[82%] break-words rounded-xl px-3 py-1.5 text-xs ${
                                  mine
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-800 text-slate-100'
                                }`}
                              >
                                {msg.m}
                              </div>
                            </div>
                          );
                        })
                      )
                    ) : dmMessages.length === 0 ? (
                      <p className="text-center text-xs text-slate-400">
                        Henüz özel mesaj yok.
                      </p>
                    ) : (
                      dmMessages.map((msg) => {
                        const mine = msg.f === currentUid;
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${
                              mine ? 'items-end' : 'items-start'
                            }`}
                          >
                            <span className="mb-0.5 text-[10px] text-slate-400">
                              {formatClock(msg.t)}
                            </span>
                            <div
                              className={`max-w-[82%] break-words rounded-xl px-3 py-1.5 text-xs ${
                                mine
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-800 text-slate-100'
                              }`}
                            >
                              {msg.m}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form
                    onSubmit={
                      chatChannel === 'global'
                        ? (e) => void handleSendGlobalSubmit(e)
                        : (e) => void handleSendDmSubmit(e)
                    }
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      maxLength={200}
                      value={chatChannel === 'global' ? globalText : dmText}
                      onChange={(e) =>
                        chatChannel === 'global'
                          ? setGlobalText(e.target.value)
                          : setDmText(e.target.value)
                      }
                      placeholder={
                        chatChannel === 'global'
                          ? 'Herkese açık mesaj yaz...'
                          : `${getPlayerLabel(chatChannel)} için mesaj yaz...`
                      }
                      className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0f172a] px-3 text-xs text-white outline-none focus:border-emerald-400"
                    />
                    <button
                      type="submit"
                      disabled={sending}
                      className="h-10 shrink-0 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-emerald-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      Gönder
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {sheet === 'friends' && (
            <div className="space-y-4">
              {!isSignedIn ? (
                renderNeedAuth('Arkadaş listesi için giriş yap')
              ) : (
                <>
                  {incomingRequests.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-amber-300">
                        Gelen İstekler ({incomingRequests.length})
                      </div>
                      {incomingRequests.map((req) => (
                        <div
                          key={req.key}
                          className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-[#0f172a] px-3 py-2"
                        >
                          <span className="truncate text-xs font-semibold text-white">
                            {getPlayerLabel(req.f)}
                          </span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void onAcceptFriendReq(req.f)}
                              className="h-8 rounded-lg bg-emerald-500 px-2.5 text-xs font-bold text-emerald-950"
                            >
                              Kabul Et
                            </button>
                            <button
                              type="button"
                              onClick={() => void onRemoveFriend(req.f)}
                              className="h-8 rounded-lg bg-slate-800 px-2.5 text-xs font-semibold text-slate-300"
                            >
                              Reddet
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-200">
                      Arkadaşların ({acceptedFriends.length})
                    </div>
                    {acceptedFriends.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-white/10 bg-[#0f172a] p-3 text-xs text-slate-400">
                        Henüz arkadaşın yok. Aşağıdaki oyunculardan istek gönderebilirsin.
                      </p>
                    ) : (
                      acceptedFriends.map((fUid) => (
                        <div
                          key={fUid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0f172a] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-white">
                              {isPlayerOnline(players[fUid]) ? '🟢' : '⚪'}{' '}
                              {getPlayerLabel(fUid)}
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setChatChannel(fUid);
                                onSwitchSheet('chat');
                              }}
                              className="h-8 rounded-lg bg-sky-600 px-2.5 text-xs font-bold text-white"
                            >
                              ✉️ Mesaj
                            </button>
                            <button
                              type="button"
                              onClick={() => void onRemoveFriend(fUid)}
                              className="h-8 rounded-lg bg-red-500/20 px-2.5 text-xs font-semibold text-red-300"
                            >
                              Çıkar
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-200">
                      Diğer Oyuncular
                    </div>
                    {otherPlayers.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Listelenecek başka oyuncu bulunamadı.
                      </p>
                    ) : (
                      otherPlayers.map((p) => (
                        <div
                          key={p.uid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0f172a] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-white">
                              {isPlayerOnline(p) ? '🟢' : '⚪'} {p.n}
                            </div>
                            <div className="mono text-[10px] text-slate-400">
                              Sv.{p.l || 1}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onSendFriendReq(p.uid)}
                            className="h-8 rounded-lg bg-emerald-500/20 px-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
                          >
                            ➕ Ekle
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {sheet === 'clan' && (
            <div className="space-y-4">
              {!isSignedIn ? (
                renderNeedAuth('Klanlara katılmak için giriş yap')
              ) : (
                <>
                  {myClan && (
                    <div className="space-y-3 rounded-xl border border-emerald-500/35 bg-[#0f172a] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-display text-sm font-bold text-white">
                            [{myClan.tag}] {myClan.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Üye: {myClan.members.length}/50
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onLeaveClan()}
                          className="h-8 rounded-lg border border-red-500/35 bg-red-500/15 px-3 text-xs font-bold text-red-300"
                        >
                          Ayrıl
                        </button>
                      </div>

                      <div className="h-44 space-y-2 overflow-y-auto rounded-lg border border-white/5 bg-slate-950/60 p-2.5">
                        {clanMessages.length === 0 ? (
                          <p className="text-center text-xs text-slate-400">
                            Klan sohbetinde henüz mesaj yok.
                          </p>
                        ) : (
                          clanMessages.map((msg) => (
                            <div key={msg.id} className="text-xs">
                              <span className="font-bold text-emerald-300">
                                {msg.n}:{' '}
                              </span>
                              <span className="text-slate-200">{msg.m}</span>
                              <span className="ml-1.5 text-[10px] text-slate-500">
                                {formatClock(msg.t)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>

                      <form
                        onSubmit={(e) => void handleSendClanSubmit(e)}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          maxLength={200}
                          value={clanText}
                          onChange={(e) => setClanText(e.target.value)}
                          placeholder="Klan sohbetine yaz..."
                          className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-900 px-3 text-xs text-white outline-none focus:border-emerald-400"
                        />
                        <button
                          type="submit"
                          disabled={sending}
                          className="h-9 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-emerald-950"
                        >
                          Gönder
                        </button>
                      </form>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => void handleCreateClan(e)}
                    className="space-y-2 rounded-xl border border-white/10 bg-[#0f172a] p-3.5"
                  >
                    <div className="text-xs font-bold text-white">
                      Yeni Klan Kur
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={24}
                        value={newClanName}
                        onChange={(e) => setNewClanName(e.target.value)}
                        placeholder="Klan adı"
                        className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-900 px-3 text-xs text-white outline-none"
                      />
                      <input
                        type="text"
                        maxLength={4}
                        value={newClanTag}
                        onChange={(e) => setNewClanTag(e.target.value)}
                        placeholder="TAG"
                        className="h-9 w-20 rounded-lg border border-white/10 bg-slate-900 px-2 text-center text-xs uppercase text-white outline-none"
                      />
                      <button
                        type="submit"
                        className="h-9 rounded-lg bg-sky-600 px-3 text-xs font-bold text-white"
                      >
                        Kur
                      </button>
                    </div>
                    {clanError && (
                      <div className="text-xs text-red-300">{clanError}</div>
                    )}
                  </form>

                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-200">
                      Mevcut Klanlar ({clans.length})
                    </div>
                    {clans.map((clan) => {
                      const joined = clan.members.includes(currentUid);
                      return (
                        <div
                          key={clan.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0f172a] px-3 py-2"
                        >
                          <div>
                            <div className="text-xs font-bold text-white">
                              [{clan.tag}] {clan.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {clan.members.length}/50 üye
                            </div>
                          </div>
                          {joined ? (
                            <span className="text-xs font-bold text-emerald-400">
                              Üyesin
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void onJoinClan(clan.id)}
                              className="h-8 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-emerald-950"
                            >
                              Katıl
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {sheet === 'bank' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-[#0f172a] p-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-white">
                      Vadesiz Hesap
                    </div>
                    <div className="text-xs text-slate-400">
                      Her saniye hafif faiz işler.
                    </div>
                  </div>
                  <div className="mono text-base font-bold text-emerald-400">
                    {formatMoney(state.v3.dem)}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    type="number"
                    min={1}
                    value={bankAmount}
                    onChange={(e) => setBankAmount(e.target.value)}
                    className="h-9 w-28 rounded-lg border border-white/10 bg-slate-900 px-3 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => onBankDeposit('dem', Math.max(0, Math.floor(Number(bankAmount))))}
                    className="h-9 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-emerald-950"
                  >
                    Yatır
                  </button>
                  <button
                    type="button"
                    disabled={state.v3.dem <= 0}
                    onClick={() => onBankWithdraw('dem')}
                    className="h-9 rounded-lg border border-white/10 bg-slate-800 px-3 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    Tümünü Çek
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0f172a] p-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-white">
                      Vadeli Hesap (+%12 / 120 sn)
                    </div>
                    <div className="text-xs text-slate-400">
                      {state.v3.term > 0
                        ? termReady
                          ? 'Vade doldu! Çekmeye hazır.'
                          : `Kalan süre: ${formatDuration(termRemainSec)}`
                        : 'Tek seferde bir vadeli mevduat açabilirsin.'}
                    </div>
                  </div>
                  <div className="mono text-base font-bold text-sky-300">
                    {formatMoney(state.v3.term)}
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  {state.v3.term <= 0 ? (
                    <button
                      type="button"
                      onClick={() => onBankDeposit('term', Math.max(0, Math.floor(Number(bankAmount))))}
                      className="h-9 rounded-lg bg-sky-600 px-3 text-xs font-bold text-white"
                    >
                      Vadeli Yatır
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!termReady}
                      onClick={() => onBankWithdraw('term')}
                      className="h-9 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-emerald-950 disabled:opacity-40"
                    >
                      {termReady
                        ? `Çek (+%12)`
                        : `${formatDuration(termRemainSec)}`}
                    </button>
                  )}
                </div>
              </div>

              {state.v3.loans.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-amber-300">
                    Aktif Kredilerin
                  </div>
                  {state.v3.loans.map((loan) => (
                    <div
                      key={loan.id}
                      className="rounded-xl border border-amber-400/35 bg-[#0f172a] p-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <strong className="text-white">{loan.name}</strong>
                        <span className="mono text-amber-300">
                          Kalan: {formatMoney(loan.remainingOwed)} ({loan.installmentsRemaining} taksit)
                        </span>
                      </div>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={state.money < Math.min(loan.installmentAmount, loan.remainingOwed)}
                          onClick={() => onPayLoanInstallment(loan.id)}
                          className="h-8 flex-1 rounded-lg bg-amber-500 px-2.5 text-xs font-bold text-amber-950 disabled:opacity-40"
                        >
                          Taksit Öde ({formatMoney(Math.min(loan.installmentAmount, loan.remainingOwed))})
                        </button>
                        <button
                          type="button"
                          disabled={state.money < loan.remainingOwed}
                          onClick={() => onPayLoanFull(loan.id)}
                          className="h-8 rounded-lg bg-emerald-500 px-2.5 text-xs font-bold text-emerald-950 disabled:opacity-40"
                        >
                          Hepsini Öde
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-200">
                  Kredi Paketleri (Maks. 2 aktif kredi)
                </div>
                {LOAN_TIERS.map((tier) => (
                  <div
                    key={tier.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0f172a] px-3 py-2.5"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        {tier.name} · {formatMoney(tier.principal)}
                      </div>
                      <div className="mono text-[11px] text-slate-400">
                        %{tier.interestRate} faiz · {tier.installments} taksit x{' '}
                        {formatMoney(tier.installmentAmount)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={state.v3.loans.length >= 2}
                      onClick={() => onTakeLoan(tier.id)}
                      className="h-8 rounded-lg bg-sky-600 px-3 text-xs font-bold text-white disabled:opacity-40"
                    >
                      Çek
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sheet === 'store' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f172a] p-3.5">
                <div>
                  <div className="text-sm font-bold text-white">
                    🏬 Ana Mağaza Büyütme · Sv.{state.v3.store}/10
                  </div>
                  <div className="text-xs text-slate-400">
                    Her seviye tüm gelirlerini +%10 artırır.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={state.v3.store >= 10 || state.money < storeCost}
                  onClick={onUpgradeStore}
                  className="h-9 rounded-lg bg-emerald-500 px-3.5 text-xs font-bold text-emerald-950 disabled:opacity-40"
                >
                  {state.v3.store >= 10
                    ? 'Maksimum'
                    : `Büyüt (${formatMoney(storeCost)})`}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3.5">
                <div>
                  <div className="text-sm font-bold text-white">
                    🎮 Hızlı Kasa Mini Oyunu
                  </div>
                  <div className="text-xs text-amber-200">
                    20 saniyede müşterilere dokun, ekstra nakit ve XP kazan!
                  </div>
                </div>
                <button
                  type="button"
                  disabled={mgCooldownSec > 0}
                  onClick={onStartMiniGame}
                  className="h-9 rounded-lg bg-amber-500 px-3.5 text-xs font-bold text-amber-950 disabled:opacity-40"
                >
                  {mgCooldownSec > 0
                    ? `Bekle: ${mgCooldownSec} sn`
                    : 'Oyna'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-200">
                  Yeni Reyon Aç ({currentBranch.id}. Şube)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {SHELF_TEMPLATES.map((tpl) => {
                    const owned = currentBranch.shelves.some((s) => s.id === tpl.id);
                    const cost = Math.floor(
                      tpl.upgradeBaseCost * 2.2 * getDifficulty(state).costMult
                    );
                    return (
                      <div
                        key={tpl.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0f172a] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-white">
                            {tpl.icon} {tpl.name}
                          </div>
                        </div>
                        {owned ? (
                          <span className="text-[11px] font-bold text-emerald-400">
                            Açık
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={state.money < cost}
                            onClick={() => onUnlockShelf(tpl.id)}
                            className="h-7 rounded-lg bg-sky-600 px-2.5 text-[11px] font-bold text-white disabled:opacity-40"
                          >
                            {formatMoney(cost)}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-200">
                  AVM Kat Standları (Pasif Gelir)
                </div>
                {AVM_ROWS.map(([rowName, icons], rowIdx) => {
                  const floor = rowIdx + 1;
                  return (
                    <div
                      key={rowName}
                      className="rounded-xl border border-white/10 bg-[#0f172a] p-3"
                    >
                      <div className="mb-2 text-xs font-bold text-violet-300">
                        {floor}. Kat: {rowName}
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {icons.map((ic, colIdx) => {
                          const key = `${floor}_${colIdx}`;
                          const lvl = state.v3.avm[key] || 0;
                          const cost = getAvmSlotCost(state, floor, colIdx, lvl);
                          return (
                            <button
                              key={key}
                              type="button"
                              disabled={state.money < cost}
                              onClick={() => onBuyAvmSlot(floor, colIdx)}
                              className="flex flex-col items-center rounded-lg border border-white/10 bg-slate-900 p-1.5 text-[10px] hover:bg-slate-800 disabled:opacity-40"
                            >
                              <span className="text-lg">{ic}</span>
                              <span className="mono font-bold text-amber-300">
                                Sv.{lvl}
                              </span>
                              <span className="mono truncate text-emerald-400">
                                {formatMoney(cost)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {sheet === 'set' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => void handleSaveNameSubmit(e)}
                className="space-y-2 rounded-xl border border-white/10 bg-[#0f172a] p-3.5"
              >
                <label className="block text-xs font-bold text-white">
                  Profil / Sohbet Adı
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-900 px-3 text-xs text-white outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    disabled={savingName}
                    className="h-9 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-emerald-950"
                  >
                    Kaydet
                  </button>
                </div>
                {nameMsg && (
                  <div
                    className={`text-xs ${
                      nameMsg.ok ? 'text-emerald-400' : 'text-red-300'
                    }`}
                  >
                    {nameMsg.text}
                  </div>
                )}
              </form>

              <div className="rounded-xl border border-white/10 bg-[#0f172a] p-3.5 text-xs">
                <div className="text-slate-400">Zorluk Modu</div>
                <div className="mt-1 font-bold text-white">
                  {getDifficulty(state).emoji} {getDifficulty(state).n} —{' '}
                  {getDifficulty(state).desc}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleSound}
                  className="h-10 rounded-xl border border-white/10 bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
                >
                  {state.soundEnabled ? '🔊 Ses Açık' : '🔇 Ses Kapalı'}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="h-10 rounded-xl border border-white/10 bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
                >
                  🚪 Çıkış Yap
                </button>
              </div>

              {isPrivacyOptionsRequired() && (
                <button
                  type="button"
                  onClick={() => void openPrivacyOptionsForm()}
                  className="h-10 w-full rounded-xl border border-sky-400/35 bg-sky-500/15 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
                >
                  🛡️ Reklam Gizlilik Seçenekleri
                </button>
              )}

              <button
                type="button"
                onClick={onOpenReset}
                className="h-10 w-full rounded-xl border border-red-500/35 bg-red-500/15 text-xs font-bold text-red-300 hover:bg-red-500/25"
              >
                🔄 Oyunu Sıfırla
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
