import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { GUEST_SESSION_KEY } from '../data/gameData';
import type {
  Clan,
  ClanMessage,
  DirectMessage,
  Friendship,
  GameState,
  GlobalChatMessage,
  OnlinePlayer,
} from '../types/game';
import {
  getFriendshipKey,
  isExcludedPlayerName,
  isNameTaken,
  isVisibleGlobalMessage,
  isVisiblePlayer,
  resolveDisplayName,
  sanitizeName,
} from '../utils/gameLogic';
import {
  FirestoreOperationType,
  auth,
  db,
  handleFirestoreError,
  testFirestoreConnection,
} from './firebase';

const NATIVE_PROTOCOLS = ['file:', 'content:', 'capacitor:', 'ionic:', 'app:'];

function logFirestoreError(
  error: unknown,
  op: FirestoreOperationType,
  path: string
): void {
  try {
    handleFirestoreError(error, op, path);
  } catch {
    // swallowed so UI keeps working
  }
}

export function formatChatError(error: unknown): string {
  const errObj = error as { code?: string; message?: string } | null;
  const code = errObj?.code ? String(errObj.code) : '';
  const combined = `${code} ${errObj?.message ? String(errObj.message) : ''}`.toLowerCase();
  if (combined.includes('operation-not-allowed') || combined.includes('admin-restricted-operation')) {
    return 'E-posta hesabınla giriş yaparak sohbete bağlanabilirsin.';
  }
  if (combined.includes('permission-denied')) {
    return 'Sohbet erişim izni reddedildi (permission-denied). Lütfen e-posta hesabınla giriş yapıp tekrar dene.';
  }
  if (combined.includes('network-request-failed') || combined.includes('client is offline')) {
    return 'İnternet bağlantısı kurulamadı. Bağlantını kontrol edip tekrar dene.';
  }
  return `Çevrimiçi sohbete bağlanılamadı${code ? ` (${code})` : ''}. Tekrar dene.`;
}

export function formatAuthError(error: unknown): string {
  const errObj = error as { code?: string; message?: string } | null;
  const code = errObj?.code ? String(errObj.code) : '';
  const combined = `${code} ${errObj?.message ? String(errObj.message) : ''}`.toLowerCase();
  if (combined.includes('unauthorized-domain')) {
    return `Bu alan adı (${location.hostname}) Firebase Console üzerinde yetkilendirilmemiş.`;
  }
  if (combined.includes('email-already-in-use')) {
    return 'Bu e-posta ile zaten hesap var. "Hesabım Var" sekmesinden giriş yap.';
  }
  if (
    combined.includes('invalid-credential') ||
    combined.includes('wrong-password') ||
    combined.includes('user-not-found')
  ) {
    return 'E-posta veya şifre hatalı.';
  }
  if (combined.includes('weak-password')) {
    return 'Şifren en az 6 karakter olmalı.';
  }
  if (combined.includes('operation-not-allowed') || combined.includes('admin-restricted-operation')) {
    return 'E-posta/Şifre girişi Firebase Console üzerinden etkinleştirilmemiş.';
  }
  if (combined.includes('network-request-failed')) {
    return 'İnternet bağlantısı kurulamadı.';
  }
  return `Giriş işlemi başarısız oldu (${code || 'hata'}). Lütfen bilgilerini kontrol et.`;
}

export interface AuthChangePayload {
  user: User | null;
  ready: boolean;
  guestMode: boolean;
  resolvedName?: string;
  hasCustomName?: boolean;
  cloudGameState?: Partial<GameState>;
}

export interface OnlineServiceCallbacks {
  getPlayerProfile: () => { name: string; level: number; guestName?: string; customNameEdited?: boolean };
  onAuthChange: (payload: AuthChangePayload) => void;
  onOnlineChange: (online: boolean) => void;
  onChatError: (msg: string) => void;
  onPlayers: (players: Record<string, OnlinePlayer>) => void;
  onGlobalMessages: (messages: GlobalChatMessage[]) => void;
  onFriendships: (friendships: Friendship[]) => void;
  onDirectMessages: (messages: DirectMessage[]) => void;
  onClans: (clans: Clan[]) => void;
  onClanMessages: (messages: ClanMessage[]) => void;
}

export function createOnlineService(callbacks: OnlineServiceCallbacks) {
  let currentUser: User | null = null;
  let unsubs: Unsubscribe[] = [];
  let clanMsgUnsub: Unsubscribe | null = null;
  let activeClanId = '';
  let presenceTimer: ReturnType<typeof setInterval> | null = null;
  let latestClans: Clan[] = [];

  function cleanupListeners() {
    unsubs.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
    unsubs = [];
    if (clanMsgUnsub) {
      try {
        clanMsgUnsub();
      } catch {
        // ignore
      }
      clanMsgUnsub = null;
    }
    activeClanId = '';
    if (presenceTimer) {
      clearInterval(presenceTimer);
      presenceTimer = null;
    }
  }

  async function upsertPresence(online: boolean): Promise<void> {
    if (!currentUser) return;
    const profile = callbacks.getPlayerProfile();
    const name = sanitizeName(profile.name, 24) || 'Patron';
    const level = Math.max(1, Math.min(50, Math.floor(profile.level || 1)));
    const path = `players/${currentUser.uid}`;
    try {
      await setDoc(
        doc(db, 'players', currentUser.uid),
        {
          uid: currentUser.uid,
          n: name,
          l: level,
          online: !!online,
          lastSeen: Date.now(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.WRITE, path);
    }
  }

  function syncClanMessageListener(clans: Clan[]): void {
    if (!currentUser) return;
    const myClan = clans.find(
      (c) => Array.isArray(c.members) && c.members.includes(currentUser!.uid)
    );
    const nextClanId = myClan ? myClan.id : '';
    if (nextClanId === activeClanId) return;

    if (clanMsgUnsub) {
      try {
        clanMsgUnsub();
      } catch {
        // ignore
      }
      clanMsgUnsub = null;
    }
    activeClanId = nextClanId;
    callbacks.onClanMessages([]);

    if (nextClanId) {
      const path = `clans/${nextClanId}/messages`;
      clanMsgUnsub = onSnapshot(
        query(collection(db, 'clans', nextClanId, 'messages'), orderBy('t', 'desc'), limit(100)),
        (snap) => {
          callbacks.onClanMessages(
            snap.docs.map((d) => d.data() as ClanMessage).reverse()
          );
        },
        (err) => {
          logFirestoreError(err, FirestoreOperationType.LIST, path);
          callbacks.onChatError(formatChatError(err));
        }
      );
    }
  }

  function subscribeAll(user: User): void {
    cleanupListeners();
    void upsertPresence(true);
    presenceTimer = setInterval(() => {
      void upsertPresence(true);
    }, 60_000);

    unsubs.push(
      onSnapshot(
        query(collection(db, 'players'), limit(200)),
        (snap) => {
          const map: Record<string, OnlinePlayer> = {};
          snap.docs.forEach((d) => {
            const p = d.data() as OnlinePlayer;
            if (p && p.uid === user.uid && p.n && isExcludedPlayerName(p.n)) {
              deleteDoc(doc(db, 'players', user.uid)).catch(() => {});
              return;
            }
            if (isVisiblePlayer(p, user.uid)) map[p.uid] = p;
          });
          callbacks.onPlayers(map);
          callbacks.onOnlineChange(true);
        },
        (err) => {
          logFirestoreError(err, FirestoreOperationType.LIST, 'players');
          callbacks.onChatError(formatChatError(err));
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'global_messages'), orderBy('t', 'desc'), limit(100)),
        (snap) => {
          const msgs = snap.docs
            .map((d) => d.data() as GlobalChatMessage)
            .filter((m) => isVisibleGlobalMessage(m) || m.uid === user.uid)
            .reverse();
          callbacks.onGlobalMessages(msgs);
          callbacks.onOnlineChange(true);
          callbacks.onChatError('');
        },
        (err) => {
          logFirestoreError(err, FirestoreOperationType.LIST, 'global_messages');
          callbacks.onChatError(formatChatError(err));
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'friendships'), where('participants', 'array-contains', user.uid)),
        (snap) => {
          callbacks.onFriendships(snap.docs.map((d) => d.data() as Friendship));
        },
        (err) => {
          logFirestoreError(err, FirestoreOperationType.LIST, 'friendships');
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'direct_messages'), where('participants', 'array-contains', user.uid)),
        (snap) => {
          const msgs = snap.docs
            .map((d) => d.data() as DirectMessage)
            .sort((a, b) => (a.t || 0) - (b.t || 0))
            .slice(-200);
          callbacks.onDirectMessages(msgs);
        },
        (err) => {
          logFirestoreError(err, FirestoreOperationType.LIST, 'direct_messages');
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'clans'), limit(50)),
        (snap) => {
          const clans = snap.docs
            .map((d) => d.data() as Clan)
            .sort((a, b) => (b.members?.length || 0) - (a.members?.length || 0));
          latestClans = clans;
          callbacks.onClans(clans);
          syncClanMessageListener(clans);
        },
        (err) => {
          logFirestoreError(err, FirestoreOperationType.LIST, 'clans');
        }
      )
    );
  }

  async function signInAnon(): Promise<boolean> {
    if (auth.currentUser) {
      callbacks.onChatError('');
      if (unsubs.length === 0) {
        const storedGuest = sanitizeName(localStorage.getItem(GUEST_SESSION_KEY) || '', 24);
        const profile = callbacks.getPlayerProfile();
        const resolved = storedGuest || sanitizeName(profile.guestName || profile.name || '', 24);
        if (resolved.length >= 2 && resolved !== 'Patron') {
          subscribeAll(auth.currentUser);
          callbacks.onAuthChange({
            user: auth.currentUser,
            ready: true,
            guestMode: true,
            resolvedName: resolved,
          });
        }
      }
      return true;
    }
    callbacks.onChatError('');
    try {
      await signInAnonymously(auth);
      return true;
    } catch (err) {
      callbacks.onChatError(formatChatError(err));
      return false;
    }
  }

  async function checkPlayerNameAvailable(
    candidate: string,
    ignoreUid = ''
  ): Promise<{ available: boolean; reason: string }> {
    const clean = sanitizeName(candidate, 24);
    if (clean.length < 2) {
      return { available: false, reason: 'Oyuncu adı en az 2 karakter olmalıdır.' };
    }
    try {
      if (!auth.currentUser) {
        return { available: true, reason: '' };
      }
      const snap = await getDocs(query(collection(db, 'players'), limit(500)));
      const map: Record<string, OnlinePlayer> = {};
      snap.docs.forEach((d) => {
        const p = d.data() as OnlinePlayer;
        if (p && p.uid) map[p.uid] = p;
      });
      if (isNameTaken(clean, map, ignoreUid)) {
        return {
          available: false,
          reason: 'Bu isim farklı bir oyuncu tarafından kullanılıyor. Lütfen başka bir isim yaz.',
        };
      }
    } catch {
      return { available: true, reason: '' };
    }
    return { available: true, reason: '' };
  }

  async function registerEmailUser(
    email: string,
    password: string,
    playerName: string,
    gameState: GameState
  ): Promise<User> {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const cleanName = sanitizeName(playerName, 24) || 'Patron';
    const path = `users/${cred.user.uid}`;
    try {
      await setDoc(
        doc(db, 'users', cred.user.uid),
        {
          uid: cred.user.uid,
          email,
          customName: cleanName,
          hasCustomName: true,
          gameState,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.CREATE, path);
    }
    return cred.user;
  }

  async function loginEmailUser(
    email: string,
    password: string
  ): Promise<{ user: User; customName: string; cloudGameState?: Partial<GameState> }> {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    let customName = sanitizeName(cred.user.displayName, 24) || 'Patron';
    let cloudGameState: Partial<GameState> | undefined;
    const path = `users/${cred.user.uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      if (snap.exists()) {
        const data = snap.data();
        customName = sanitizeName(data.customName, 24) || customName;
        if (data.gameState && typeof data.gameState === 'object') {
          cloudGameState = data.gameState as Partial<GameState>;
        }
      } else {
        await setDoc(
          doc(db, 'users', cred.user.uid),
          {
            uid: cred.user.uid,
            email,
            customName,
            hasCustomName: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.GET, path);
    }
    return { user: cred.user, customName, cloudGameState };
  }

  async function signOutUser(): Promise<void> {
    try {
      await upsertPresence(false);
      await signOut(auth);
      localStorage.removeItem(GUEST_SESSION_KEY);
    } catch {
      // ignore
    }
  }

  async function updateUserName(name: string, isCustom: boolean): Promise<void> {
    if (!currentUser) return;
    const clean = sanitizeName(name, 24) || 'Patron';
    try {
      if (!currentUser.isAnonymous) {
        await setDoc(
          doc(db, 'users', currentUser.uid),
          {
            uid: currentUser.uid,
            email: currentUser.email || '',
            customName: clean,
            hasCustomName: !!isCustom,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      await upsertPresence(true);
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.UPDATE, `users/${currentUser.uid}`);
    }
  }

  async function saveCloudGameState(state: GameState): Promise<void> {
    if (!currentUser || currentUser.isAnonymous) return;
    const path = `users/${currentUser.uid}`;
    try {
      await setDoc(
        doc(db, 'users', currentUser.uid),
        {
          uid: currentUser.uid,
          email: currentUser.email || '',
          gameState: state,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.UPDATE, path);
    }
  }

  async function sendGlobalMessage(text: string): Promise<boolean> {
    const clean = typeof text === 'string' ? text.trim().slice(0, 200) : '';
    if (!currentUser || !clean) return false;
    const name = sanitizeName(callbacks.getPlayerProfile().name, 24) || 'Patron';
    const id = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `global_messages/${id}`;
    try {
      await setDoc(doc(db, 'global_messages', id), {
        id,
        uid: currentUser.uid,
        n: name,
        m: clean,
        t: Date.now(),
        createdAt: serverTimestamp(),
      });
      callbacks.onChatError('');
      return true;
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.CREATE, path);
      callbacks.onChatError(formatChatError(err));
      return false;
    }
  }

  async function sendFriendRequest(targetUid: string): Promise<boolean> {
    if (!currentUser || !targetUid || targetUid === currentUser.uid) return false;
    const key = getFriendshipKey(currentUser.uid, targetUid);
    const path = `friendships/${key}`;
    try {
      await setDoc(doc(db, 'friendships', key), {
        key,
        f: currentUser.uid,
        to: targetUid,
        participants: [currentUser.uid, targetUid].sort(),
        st: 'p',
        t: Date.now(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.CREATE, path);
      callbacks.onChatError(formatChatError(err));
      return false;
    }
  }

  async function acceptFriendRequest(otherUid: string): Promise<boolean> {
    if (!currentUser || !otherUid) return false;
    const key = getFriendshipKey(currentUser.uid, otherUid);
    const path = `friendships/${key}`;
    try {
      await updateDoc(doc(db, 'friendships', key), {
        st: 'a',
        t: Date.now(),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.UPDATE, path);
      callbacks.onChatError(formatChatError(err));
      return false;
    }
  }

  async function removeFriend(otherUid: string): Promise<boolean> {
    if (!currentUser || !otherUid) return false;
    const key = getFriendshipKey(currentUser.uid, otherUid);
    const path = `friendships/${key}`;
    try {
      await deleteDoc(doc(db, 'friendships', key));
      return true;
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.DELETE, path);
      callbacks.onChatError(formatChatError(err));
      return false;
    }
  }

  async function sendDirectMessage(targetUid: string, text: string): Promise<boolean> {
    const clean = typeof text === 'string' ? text.trim().slice(0, 200) : '';
    if (!currentUser || !targetUid || targetUid === currentUser.uid || !clean) return false;
    const id = `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const key = getFriendshipKey(currentUser.uid, targetUid);
    const path = `direct_messages/${id}`;
    try {
      await setDoc(doc(db, 'direct_messages', id), {
        id,
        k: key,
        f: currentUser.uid,
        to: targetUid,
        participants: [currentUser.uid, targetUid].sort(),
        m: clean,
        t: Date.now(),
        createdAt: serverTimestamp(),
      });
      callbacks.onChatError('');
      return true;
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.CREATE, path);
      callbacks.onChatError(formatChatError(err));
      return false;
    }
  }

  async function leaveClan(): Promise<void> {
    if (!currentUser) return;
    const myClan = latestClans.find(
      (c) => Array.isArray(c.members) && c.members.includes(currentUser!.uid)
    );
    if (!myClan) return;
    const path = `clans/${myClan.id}`;
    try {
      const remaining = myClan.members.filter((uid) => uid !== currentUser!.uid);
      if (remaining.length === 0) {
        await deleteDoc(doc(db, 'clans', myClan.id));
      } else {
        await updateDoc(doc(db, 'clans', myClan.id), {
          members: remaining,
          ownerUid: myClan.ownerUid === currentUser.uid ? remaining[0] : myClan.ownerUid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.UPDATE, path);
      callbacks.onChatError(formatChatError(err));
    }
  }

  async function createClan(name: string, tag: string): Promise<boolean> {
    const cleanName = sanitizeName(name, 24);
    if (!currentUser || !cleanName) return false;
    await leaveClan();
    const id = `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanTag = tag.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'KLN';
    const path = `clans/${id}`;
    try {
      await setDoc(doc(db, 'clans', id), {
        id,
        name: cleanName,
        tag: cleanTag,
        ownerUid: currentUser.uid,
        members: [currentUser.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.CREATE, path);
      callbacks.onChatError(formatChatError(err));
      return false;
    }
  }

  async function joinClan(clanId: string): Promise<boolean> {
    if (!currentUser || !clanId) return false;
    const target = latestClans.find((c) => c.id === clanId);
    if (!target || target.members.includes(currentUser.uid) || target.members.length >= 50) {
      return false;
    }
    await leaveClan();
    const path = `clans/${clanId}`;
    try {
      await updateDoc(doc(db, 'clans', clanId), {
        members: [...target.members, currentUser.uid],
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.UPDATE, path);
      callbacks.onChatError(formatChatError(err));
      return false;
    }
  }

  async function sendClanMessage(clanId: string, text: string): Promise<boolean> {
    const clean = typeof text === 'string' ? text.trim().slice(0, 200) : '';
    if (!currentUser || !clanId || !clean) return false;
    const name = sanitizeName(callbacks.getPlayerProfile().name, 24) || 'Patron';
    const id = `cm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `clans/${clanId}/messages/${id}`;
    try {
      await setDoc(doc(db, 'clans', clanId, 'messages', id), {
        id,
        clanId,
        uid: currentUser.uid,
        n: name,
        m: clean,
        t: Date.now(),
        createdAt: serverTimestamp(),
      });
      callbacks.onChatError('');
      return true;
    } catch (err) {
      logFirestoreError(err, FirestoreOperationType.CREATE, path);
      callbacks.onChatError(formatChatError(err));
      return false;
    }
  }

  function start(): () => void {
    void testFirestoreConnection();
    if (!NATIVE_PROTOCOLS.includes(location.protocol)) {
      setPersistence(auth, browserLocalPersistence).catch(() => {});
    }

    let resolvedInitial = false;
    const bootTimer = setTimeout(() => {
      if (resolvedInitial) return;
      resolvedInitial = true;
      const autostart = new URLSearchParams(location.search).get('autostart') === '1';
      const storedGuest = sanitizeName(localStorage.getItem(GUEST_SESSION_KEY) || '', 24);
      if (storedGuest.length >= 2) {
        callbacks.onAuthChange({
          user: null,
          ready: true,
          guestMode: true,
          resolvedName: storedGuest,
        });
      } else {
        callbacks.onAuthChange({
          user: null,
          ready: true,
          guestMode: autostart,
        });
      }
    }, 1500);

    const authUnsub = onAuthStateChanged(auth, async (user) => {
      resolvedInitial = true;
      clearTimeout(bootTimer);
      currentUser = user;
      const autostart = new URLSearchParams(location.search).get('autostart') === '1';

      if (!user) {
        cleanupListeners();
        callbacks.onOnlineChange(false);
        callbacks.onPlayers({});
        callbacks.onGlobalMessages([]);
        callbacks.onFriendships([]);
        callbacks.onDirectMessages([]);
        callbacks.onClans([]);
        callbacks.onClanMessages([]);
        localStorage.removeItem(GUEST_SESSION_KEY);
        callbacks.onAuthChange({ user: null, ready: true, guestMode: autostart });
        return;
      }

      if (user.isAnonymous) {
        const storedGuest = sanitizeName(localStorage.getItem(GUEST_SESSION_KEY) || '', 24);
        const profile = callbacks.getPlayerProfile();
        const fallback = sanitizeName(profile.guestName || profile.name || '', 24);
        const resolved =
          storedGuest.length >= 2
            ? storedGuest
            : fallback.length >= 2 && fallback !== 'Patron'
            ? fallback
            : autostart
            ? 'Demo Patron'
            : '';
        if (!resolved) {
          cleanupListeners();
          callbacks.onOnlineChange(false);
          callbacks.onAuthChange({ user, ready: true, guestMode: false });
          return;
        }
        subscribeAll(user);
        callbacks.onAuthChange({
          user,
          ready: true,
          guestMode: true,
          resolvedName: resolved,
        });
        return;
      }

      localStorage.removeItem(GUEST_SESSION_KEY);
      const fallbackName = resolveDisplayName(user.displayName, user.email, 24);
      const profile = callbacks.getPlayerProfile();
      let resolvedName = fallbackName;
      let hasCustomName = false;
      let cloudGameState: Partial<GameState> | undefined;
      const userPath = `users/${user.uid}`;
      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          const dbName = sanitizeName(data.customName, 24);
          if (data.hasCustomName && dbName && !isExcludedPlayerName(dbName)) {
            hasCustomName = true;
            resolvedName = dbName;
          } else if (dbName && isExcludedPlayerName(dbName)) {
            await setDoc(
              userRef,
              { customName: fallbackName, hasCustomName: false, updatedAt: serverTimestamp() },
              { merge: true }
            ).catch(() => {});
          }
          if (data.gameState && typeof data.gameState === 'object') {
            cloudGameState = data.gameState as Partial<GameState>;
          }
        } else {
          const candidate =
            profile.customNameEdited && sanitizeName(profile.name, 24) && profile.name !== 'Patron'
              ? sanitizeName(profile.name, 24)
              : fallbackName;
          hasCustomName = candidate !== fallbackName && !!profile.customNameEdited;
          resolvedName = candidate;
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email || '',
            gmailName: sanitizeName(fallbackName, 32) || 'Patron',
            customName: sanitizeName(resolvedName, 24) || 'Patron',
            hasCustomName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        logFirestoreError(err, FirestoreOperationType.GET, userPath);
      }
      subscribeAll(user);
      callbacks.onAuthChange({
        user,
        ready: true,
        guestMode: false,
        resolvedName,
        hasCustomName,
        cloudGameState,
      });
    });

    const onPageHide = () => {
      void upsertPresence(false);
    };
    const onVisibilityChange = () => {
      void upsertPresence(!document.hidden);
    };

    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearTimeout(bootTimer);
      authUnsub();
      cleanupListeners();
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }

  return {
    start,
    upsertPresence,
    checkPlayerNameAvailable,
    signInAnon,
    registerEmailUser,
    loginEmailUser,
    signOutUser,
    updateUserName,
    saveCloudGameState,
    sendGlobalMessage,
    sendFriendRequest,
    acceptFriendRequest,
    removeFriend,
    sendDirectMessage,
    createClan,
    joinClan,
    leaveClan,
    sendClanMessage,
  };
}
