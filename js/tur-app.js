/**
 * ============================================================================
 * TUR v3.0 Main Application Controller (js/tur-app.js)
 * 四層權責隔離、零紀錄登入、雙軌金流、14項防呆、離線 NFC 站點感應、雙向同步
 * ============================================================================
 */
(function (global) {
  'use strict';

  const C = global.TurCore;
  const getZ = () => global.TurZones;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  async function ensureZonesLoaded(targetSelector = '') {
    if (global.TurZones) return global.TurZones;
    // #view-zone1 內含靜態骨架（#z1EventLobby、#z1EventDetail 與已綁定事件的控制項），
    // 不可覆寫整個 #view-zone1.innerHTML，改將載入提示放入 #z1EventLobby 並暫隱 #z1EventDetail。
    const isZone1 = targetSelector === '#view-zone1';
    let box = null;
    if (isZone1) {
      const detail = $('#z1EventDetail');
      if (detail) detail.classList.add('hidden');
      const lobby = $('#z1EventLobby');
      if (lobby) {
        lobby.classList.remove('hidden');
        box = lobby;
      }
    } else if (targetSelector) {
      box = $(targetSelector);
    }
    if (box) {
      box.innerHTML = '<div class="bg-white p-8 rounded-2xl border shadow-sm text-center text-sky-700 font-black text-sm">⏳ 正在按需載入後台管理模組，請稍候…</div>';
    }
    const ok = await C.ensureAppModule('zones');
    if (!ok || !global.TurZones) {
      if (box) {
        box.innerHTML = '<div class="bg-rose-50 text-rose-700 p-6 rounded-2xl border font-bold text-center text-xs space-y-2"><div>⚠️ 後台模組載入失敗，請確認網路連線後重試。</div><button type="button" data-retry-zones="1" class="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black text-xs">🔄 重新載入後台模組</button></div>';
        const retryBtn = box.querySelector('[data-retry-zones="1"]');
        if (retryBtn) retryBtn.onclick = () => renderCurrentView();
      }
      return null;
    }
    return global.TurZones;
  }

  function mergeVerifiedParticipants(list = [], keepForMember = false) {
    (list || []).forEach((p) => {
      if (!p || !p.participantId) return;
      const idx = State.participants.findIndex((x) => x.participantId === p.participantId);
      const merged = idx >= 0 ? { ...State.participants[idx], ...p } : { ...p };
      if (idx >= 0) State.participants[idx] = merged;
      else State.participants.push(merged);
      const curMem = State.currentMember;
      const isOwnOrKeep = Boolean(
        keepForMember ||
        (curMem && (
          (curMem.idCard && String(merged.idCard || '').trim().toUpperCase() === String(curMem.idCard).trim().toUpperCase()) ||
          (curMem.memberId && String(merged.memberId || '').trim() === String(curMem.memberId).trim())
        ))
      );
      if (isOwnOrKeep && State._verifiedMemberMap) {
        State._verifiedMemberMap.set(merged.participantId, merged);
      }
    });
  }

  function toast(msg, type = 'info', durationMs = 3400) {
    const colors = { success: 'bg-emerald-600 text-white', warn: 'bg-amber-500 text-slate-950', error: 'bg-rose-600 text-white', info: 'bg-slate-900 text-white' };
    const el = document.createElement('div');
    el.className = `pointer-events-auto flex items-start justify-between gap-2 px-3.5 py-2.5 rounded-xl shadow-lg text-xs font-bold transition-opacity duration-200 ${colors[type] || colors.info}`;
    const txt = document.createElement('span');
    txt.className = 'flex-1 break-words';
    txt.textContent = msg;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '關閉提示');
    closeBtn.className = 'shrink-0 opacity-75 hover:opacity-100 leading-none px-1 -mr-1 text-sm font-black';
    closeBtn.textContent = '✕';
    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 220);
    };
    closeBtn.onclick = dismiss;
    el.appendChild(txt);
    el.appendChild(closeBtn);
    $('#toastBox').appendChild(el);
    const maxStay = type === 'error' ? 6500 : 4800;
    const stay = Math.min(maxStay, Math.max(1500, Number(durationMs) || 3400));
    setTimeout(dismiss, stay);
  }

  /* --------------------------------------------------------------------------
   * Hardware Feedback Engine (綠/黃/紅閃 + Web Audio API + Vibration)
   * -------------------------------------------------------------------------- */
  const Feedback = (() => {
    let ctx = null;
    function ac() {
      if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ctx = new AC(); }
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function beep(freq, ms, delay = 0, type = 'sine') {
      try {
        const a = ac(); if (!a) return;
        const o = a.createOscillator(), g = a.createGain();
        o.type = type; o.frequency.value = freq; g.gain.value = 0.22;
        o.connect(g); g.connect(a.destination);
        const t = a.currentTime + delay / 1000;
        o.start(t); o.stop(t + ms / 1000);
      } catch (_) {}
    }
    function flash(cls, ms = 260) {
      const ov = $('#flashOverlay');
      ov.className = 'flash-overlay ' + cls;
      setTimeout(() => { ov.className = 'flash-overlay'; }, ms);
    }
    return {
      success() { flash('flash-green', 240); beep(1180, 90, 0); beep(1560, 110, 110); navigator.vibrate?.([80]); },
      writeOk() { flash('flash-green', 300); beep(1046, 80, 0); beep(1318, 80, 100); beep(1568, 120, 200); navigator.vibrate?.([70, 50, 70]); },
      warn() { flash('flash-yellow', 300); beep(660, 110, 0, 'triangle'); beep(540, 130, 140, 'triangle'); navigator.vibrate?.([80, 60, 80]); },
      error() { flash('flash-red', 420); beep(240, 380, 0, 'sawtooth'); navigator.vibrate?.([400]); }
    };
  })();

  /* --------------------------------------------------------------------------
   * Application State (Zero-Trace Auth in Memory / sessionStorage Only)
   * -------------------------------------------------------------------------- */
  const CFG = global.TUR_CONFIG || {};
  const initGasUrl = (localStorage.getItem('TUR_GAS_URL') || '').trim() || String(CFG.gasUrl || '').trim() || C.DEFAULT_GAS_URL || '';
  const savedSyncMode = localStorage.getItem('TUR_SYNC_MODE');
  const initSyncMode = (savedSyncMode === 'offline' || savedSyncMode === 'cloud')
    ? savedSyncMode
    : (CFG.defaultSyncMode === 'offline' ? 'offline' : (initGasUrl ? 'cloud' : 'offline'));

  /* --------------------------------------------------------------------------
   * 螢幕常亮（Screen Wake Lock）＋ Android Web NFC 前景接管護盾
   * - 防止手機休眠鎖屏或未啟動監聽時，靠卡被 Android 系統內建「標籤」服務搶走
   * -------------------------------------------------------------------------- */
  const WakeLockMgr = (() => {
    let sentinel = null;
    let requesting = false;
    const updateBadge = () => {
      const el = $('#opWakeLockBadge');
      if (el) el.classList.toggle('hidden', !sentinel);
    };
    const shouldKeepAwake = () => {
      if (State.activeView === 'operator-station' && State.currentUser?.role === 'operator') return true;
      if (State.activeView === 'runner-zone' && (State.selfServiceTab === 'write' || State.selfServiceTab === 'query')) return true;
      return false;
    };
    const release = async () => {
      const s = sentinel;
      sentinel = null;
      updateBadge();
      if (s) {
        try { await s.release(); } catch (_) {}
      }
    };
    const request = async () => {
      if (!('wakeLock' in navigator) || !navigator.wakeLock?.request) return false;
      if (document.hidden || sentinel || requesting) return Boolean(sentinel);
      requesting = true;
      try {
        const s = await navigator.wakeLock.request('screen');
        sentinel = s;
        s.addEventListener('release', () => {
          if (sentinel === s) {
            sentinel = null;
            updateBadge();
          }
        });
        updateBadge();
        return true;
      } catch (_) {
        updateBadge();
        return false;
      } finally {
        requesting = false;
      }
    };
    const sync = () => {
      if (shouldKeepAwake() && !document.hidden) {
        request();
      } else {
        release();
      }
    };
    return { sync, request, release, shouldKeepAwake };
  })();

  async function startOperatorNfcScanning({ silent = false } = {}) {
    if (!('NDEFReader' in window)) {
      if (!silent) toast('此裝置不支援 Web NFC，請使用 Android Chrome 或點擊模擬感應', 'warn');
      return false;
    }
    const btn = $('#btnToggleNfcScan');
    const banner = $('#senseResultBanner');
    try {
      await C.NFC.startScanning(
        (tag) => handleOperatorSense(tag, 'nfc'),
        (err) => toast(err.message, 'error')
      );
      State.nfcScanning = true;
      if (btn) {
        btn.textContent = '📡 請感應晶片（點擊停止）';
        btn.classList.add('nfc-btn-active');
      }
      if (banner) {
        banner.className = 'p-4 rounded-xl bg-emerald-200 border-4 border-emerald-600 text-center text-black shadow-lg';
        banner.innerHTML = '<div class="text-2xl sm:text-3xl font-black text-black">📡 請感應晶片</div>';
      }
      if (!silent) toast('📡 已啟動 NFC 感應，請感應晶片', 'success');
      return true;
    } catch (err) {
      State.nfcScanning = false;
      if (btn) {
        btn.textContent = '👆 啟動感應';
        btn.classList.remove('nfc-btn-active');
      }
      if (!silent) toast(err.message, 'warn');
      return false;
    }
  }

  function armAutoNfcForCurrentContext({ fromUserGesture = false } = {}) {
    WakeLockMgr.sync();
    // 僅於「計時站點（非 WRITER）」進站點擊時自動啟動正式感應；WRITER 與選手專區絕不啟動被動攔截以免干擾讀寫晶片
    if (!fromUserGesture || !('NDEFReader' in window) || document.hidden || C.NFC?.isBusy) return;
    if (State.activeView === 'operator-station' && State.currentUser?.role === 'operator') {
      const stCode = String(State.opLockedStation || '').trim().toUpperCase();
      if (stCode && stCode !== 'WRITER' && !State.nfcScanning && !C.NFC.isScanning) {
        startOperatorNfcScanning({ silent: true });
      }
    }
  }

  const State = {
    events: [], categories: [], stations: [], participants: [], timingLogs: [],
    historyResults: [], members: [], users: [], operatorHints: [], globalConfig: [], announcements: [], eventComments: [], syncQueue: [],
    authToken: '',
    authTokenExp: 0,
    authExpiredPaused: false,
    _lastAuthExpiredToastAt: 0,
    _authExchangePromise: null,
    _authRefreshInFlight: false,
    selfToken: '',
    lastCloudSyncAt: '',
    publicHomeTab: 'open', // 'open' | 'finished'
    openCommentEventIds: new Set(),
    lastCommentAtByMember: {},
    portalNewsSort: 'desc', // 'desc' (最新優先) | 'asc' (由舊到新)
    portalNewsExpandedId: '',
    portalNewsPage: 1,
    gasUrl: initGasUrl,
    syncMode: initSyncMode, // 'offline' (📴 單機離線) | 'cloud' (🌐 雲端連線)
    historyVersion: (localStorage.getItem('TUR_HISTORY_VER') || '').trim(),
    currentUser: { username: 'public', displayName: '民眾 / 跑者', role: 'public', allowedStation: '' },
    currentMember: null,
    _verifiedMemberMap: new Map(),
    _memberCloudSyncedKeys: new Set(),
    _regShowFormDespiteDup: '',
    pendingMemberAction: null,
    lastRegConfirm: null,
    activePillar: 'portal', // 'portal' | 'register' | 'scores' | 'timing' | 'admin'
    activeView: 'portal-home',
    scoreSubTab: 'live', // 'live' | 'history' | 'warriors' | 'cert'
    hostSubTab: 'create', // 'create' | 'recon'
    hostReconEventId: '',
    regEventId: '',
    regMode: 'solo', // 'solo' | 'group'
    groupSubMode: 'local', // 'local' (單機一次填寫) | 'collab' (線上開團邀請團員)
    collabCtx: null, // { mode, groupCode, eventId, groupName, leaderEmail, draftMemberId, authIdCard, prefillMember }
    groupHub: {
      code: '',
      draft: null,
      leaderView: null,
      leaderIdCard: '',
      loading: false,
      lastSubmitReceipt: null
    },
    multiOwner: '', // 先鎖定單一承辦人 (ownerUsername)，不同承辦人收款帳戶不同不可混單
    multiPayMode: '', // 'MANUAL_ATM' | 'ONLINE_PAYUNi'
    multiSelected: {}, // { [eventId]: { selected, catId, addons: [], customFields: {} } }
    multiLastReceipt: null,
    z1EventId: '',
    z1ViewMode: 'lobby', // 'lobby' (活動卡片列表) | 'detail' (點入單一活動細部)
    z1ActiveTab: 'setup',
    z1LobbyOwnerFilter: 'all',
    opRosterTab: 'pending', // 'pending' | 'passed' | 'dnf'
    opRosterCat: 'all',
    opRosterLimit: 60,
    loginAdminTab: 'super_admin', // 'super_admin' | 'organizer'
    z2EventId: '',
    opEventId: '',
    opLockedStation: '',
    timingEntryMode: 'staff',
    selfServiceTab: 'write', // 'write' | 'query' | 'dnf' | 'downgrade'
    selfDgEventId: '',
    selfDgVerified: null,
    opSeenDnfEventId: '',
    opSeenDnfIds: new Set(),
    groupCart: [],
    lookupSession: null,
    selectedWriterPid: null,
    nfcScanning: false,
    opNfcWasActiveBeforeWarRoom: false,
    lastScanMap: new Map(),
    pickedOpUser: null,
    // O(1) Memory Indices
    idxById: new Map(), idxByBib: new Map(), idxByUid: new Map(), idxByIdCard: new Map()
  };
  if (C.setAuthTokenProvider) {
    C.setAuthTokenProvider(() => State.authToken || '');
  }

  const DEFAULT_PUBLIC_SITE_URL = 'https://running-beta-ten.vercel.app/';

  function getConfigVal(key, fallback = '') {
    const found = State.globalConfig.find((c) => c.configKey === key);
    return found && found.configValue !== '' ? found.configValue : fallback;
  }

  function getMapSettings() {
    const readBool = (raw, fb) => {
      if (raw === undefined || raw === null || raw === '') return fb;
      if (typeof raw === 'boolean') return raw;
      const s = String(raw).trim().toLowerCase();
      if (s === '0' || s === 'false' || s === 'no' || s === 'off') return false;
      if (s === '1' || s === 'true' || s === 'yes' || s === 'on') return true;
      return fb;
    };
    const gEnable = getConfigVal('enableLiveMap', '');
    const lsEnable = localStorage.getItem('TUR_ENABLE_LIVE_MAP');
    const enableLiveMap = gEnable !== ''
      ? readBool(gEnable, true)
      : (lsEnable !== null ? readBool(lsEnable, true) : readBool(CFG.enableLiveMap, true));

    const rawPoll = Number(getConfigVal('mapPollSeconds', '') || CFG.mapPollSeconds || 30);
    const mapPollSeconds = isFinite(rawPoll) && rawPoll >= 15 ? Math.min(180, Math.round(rawPoll)) : 30;

    return {
      enableLiveMap,
      mapProvider: 'osm',
      googleMapsApiKey: '',
      allowPublicMapSwitch: false,
      mapPollSeconds
    };
  }

  function getPublicSiteUrl() {
    const saved = String(getConfigVal('siteUrl', '') || '').trim();
    if (/^https?:\/\//i.test(saved) && !/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(saved)) {
      return saved;
    }
    try {
      const origin = String(global.location?.origin || '');
      const pathname = String(global.location?.pathname || '/').replace(/index\.html$/i, '');
      if (/^https?:\/\//i.test(origin) && !/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(origin)) {
        return origin + (pathname.endsWith('/') ? pathname : pathname + '/');
      }
    } catch (_) {}
    return DEFAULT_PUBLIC_SITE_URL;
  }

  function findActiveDuplicateParticipant(eventId, { idCard = '', memberId = '', excludePid = '' } = {}) {
    if (!eventId) return null;
    const targetId = String(idCard || '').trim().toUpperCase();
    const targetMemId = String(memberId || '').trim();
    const curMemId = String(State.currentMember?.memberId || '').trim();
    const curMemIdCard = String(State.currentMember?.idCard || '').trim().toUpperCase();
    const effectiveMemId = targetMemId || (targetId && curMemIdCard && targetId === curMemIdCard ? curMemId : '');
    if (!targetId && !effectiveMemId) return null;
    return State.participants.find((p) => {
      if (!p || p.eventId !== eventId) return false;
      if (excludePid && p.participantId === excludePid) return false;
      if (String(p.payStatus || '').toUpperCase() === 'CANCELLED') return false;
      const pId = String(p.idCard || '').trim().toUpperCase();
      if (targetId && pId && pId === targetId) return true;
      const pMem = String(p.memberId || '').trim();
      if (effectiveMemId && pMem && pMem === effectiveMemId) return true;
      return false;
    }) || null;
  }

  function isActiveDuplicateIdCard(eventId, idCard, excludePid = '') {
    return Boolean(findActiveDuplicateParticipant(eventId, { idCard, excludePid }));
  }

  async function ensureMemberRegistrationsFromCloud({ eventId = '', force = false } = {}) {
    const mem = State.currentMember;
    if (!mem || !mem.idCard || !isCloudSyncEnabled()) return false;
    const idCard = String(mem.idCard || '').trim().toUpperCase();
    const knownInEv = eventId ? findActiveDuplicateParticipant(eventId, { idCard, memberId: mem.memberId }) : null;
    const needsFullDetail = Boolean(knownInEv && !knownInEv.idCard && knownInEv.amount === undefined);
    const cacheKey = `${mem.memberId || idCard}::${eventId || 'ALL'}`;
    if (!force && !needsFullDetail && State._memberCloudSyncedKeys.has(cacheKey)) return false;
    State._memberCloudSyncedKeys.add(cacheKey);
    const creds = [];
    if (knownInEv && knownInEv.participantId) creds.push(knownInEv.participantId);
    if (mem.email) creds.push(String(mem.email).trim());
    if (!creds.length) return false;
    for (const cred of creds) {
      try {
        const res = await C.gasPost(State.gasUrl, { action: 'verifyLookupRunner', idCard, cred }, { timeoutMs: 14000 });
        if (res && res.ok && Array.isArray(res.participants) && res.participants.length) {
          mergeVerifiedParticipants(res.participants, true);
          rebuildIndices(eventId || State.regEventId);
          return true;
        }
      } catch (_) {}
    }
    return false;
  }

  function rebuildIndices(scopeEventId = '') {
    State.idxById.clear(); State.idxByBib.clear(); State.idxByUid.clear(); State.idxByIdCard.clear();
    const targetEv = scopeEventId || State.opEventId || State.regEventId || State.z1EventId;
    for (const p of State.participants) {
      State.idxById.set(p.participantId, p);
      if (targetEv && p.eventId !== targetEv) continue;
      if (String(p.payStatus || '').toUpperCase() === 'CANCELLED') continue;
      if (p.bibNumber) State.idxByBib.set(String(p.bibNumber).toUpperCase(), p);
      const cleanUid = C.normalizeChipUid(p.chipUid);
      if (cleanUid) State.idxByUid.set(cleanUid, p);
      if (p.idCard) State.idxByIdCard.set(String(p.idCard).toUpperCase(), p);
    }
  }

  function saveNavState() {
    try {
      const payload = {
        activeView: State.activeView,
        scoreSubTab: State.scoreSubTab,
        hostSubTab: State.hostSubTab,
        hostReconEventId: State.hostReconEventId,
        regEventId: State.regEventId,
        regMode: State.regMode,
        z1EventId: State.z1EventId,
        z1ViewMode: State.z1ViewMode,
        z1ActiveTab: State.z1ActiveTab,
        z2EventId: State.z2EventId,
        opEventId: State.opEventId,
        timingEntryMode: State.timingEntryMode,
        selfServiceTab: State.selfServiceTab
      };
      // 僅以 sessionStorage 保存同分頁重整狀態；關閉分頁／瀏覽器重開即回首頁大廳
      sessionStorage.setItem('TUR_NAV_STATE', JSON.stringify(payload));
      localStorage.removeItem('TUR_NAV_STATE');
    } catch (_) {}
  }

  /* --------------------------------------------------------------------------
   * Sync Engine (📴 單機離線 ⇄ 🌐 雲端連線 ＋ 雙向同步 ＋ 進階單向同步)
   * -------------------------------------------------------------------------- */
  let syncPromise = null;
  let syncAgainAfter = false;
  let batchTimer = null;
  let isSyncPushing = false;
  let syncRetryTimer = null;
  let syncRetryAttempts = 0;
  let gasSupportsBatchSyncTiming = true;
  let gasSupportsTimingDelta = true;
  let lastSyncPushError = '';
  let pendingStationAuthRetry = null;
  let lastOperatorSenseAt = 0;
  let lastCloudDataVer = '';
  const eventDeltaCursorMap = new Map();
  const idCardHashCache = new Map();

  async function getCachedIdCardHash(rawIdCard) {
    const key = String(rawIdCard || '');
    if (idCardHashCache.has(key)) return idCardHashCache.get(key);
    const h = await C.sha256Hex(key);
    if (idCardHashCache.size > 4000) idCardHashCache.clear();
    idCardHashCache.set(key, h);
    return h;
  }

  function adoptDataVerFromRes(res) {
    if (!res || !res.ok || !res.dataVer) return;
    const prevVer = String(res.prevDataVer || '');
    const nextVer = String(res.dataVer || '');
    if (nextVer && (!prevVer || !lastCloudDataVer || lastCloudDataVer === prevVer)) {
      lastCloudDataVer = nextVer;
    }
  }

  function scheduleSyncPushRetry() {
    if (syncRetryTimer) return;
    if (!isCloudSyncEnabled() || State.authExpiredPaused || !State.syncQueue.length) return;
    // 前 4 次採指數快速退避（3s→6s→12s→20s），第 5 次起改為穩定每 30 秒持續巡檢，避免山區斷網超過 1 分鐘後永久放棄
    const delayMs = syncRetryAttempts < 4
      ? Math.min(20000, 3000 * Math.pow(2, syncRetryAttempts))
      : 30000;
    syncRetryAttempts++;
    syncRetryTimer = setTimeout(() => {
      syncRetryTimer = null;
      if (isCloudSyncEnabled() && !State.authExpiredPaused && State.syncQueue.length > 0) {
        if (document.hidden) {
          scheduleSyncPushRetry();
          return;
        }
        syncPushNow(true);
      }
    }, delayMs);
  }

  function resetSyncPushRetry() {
    syncRetryAttempts = 0;
    if (syncRetryTimer) {
      clearTimeout(syncRetryTimer);
      syncRetryTimer = null;
    }
  }

  function ensureBaseSuperAdmin(usersList) {
    const norm = (Array.isArray(usersList) ? usersList : []).map((u) => C.normalizeUserRecord(u)).filter((u) => u && u.username);
    const hasActiveSuper = norm.some((u) => u.role === 'super_admin' && C.isUserEnabled(u) && u.passwordHash);
    if (hasActiveSuper) return { users: norm, repaired: false };
    const baseUsers = C.buildCleanBaseUsers().map((u) => C.normalizeUserRecord(u));
    const map = new Map(norm.map((u) => [u.username.toLowerCase(), u]));
    baseUsers.forEach((bu) => {
      const k = bu.username.toLowerCase();
      if (!map.has(k) || bu.role === 'super_admin') map.set(k, bu);
    });
    return { users: [...map.values()], repaired: true };
  }

  function isCloudSyncEnabled() {
    return State.syncMode === 'cloud' && Boolean(State.gasUrl) && navigator.onLine;
  }

  function setSyncMode(mode, silent = false) {
    const next = mode === 'offline' ? 'offline' : 'cloud';
    State.syncMode = next;
    try { localStorage.setItem('TUR_SYNC_MODE', next); } catch (_) {}
    if (next === 'cloud' && State.currentUser?.role && State.currentUser.role !== 'public' && !State.authToken && !State._authExchangePromise) {
      State.authExpiredPaused = true;
    }
    updateNetworkBadge();
    if (!silent) {
      if (next === 'offline') {
        toast('📴 已切換至「單機離線」模式：所有異動只存本機，不自動上傳雲端', 'warn');
      } else if (!State.gasUrl) {
        toast('🌐 已切換至「雲端連線」，但尚未設定 GAS 網址（請至「後台管理 → 資料庫專區」設定）', 'warn');
      } else if (!navigator.onLine) {
        toast('🌐 已切換至「雲端連線」（目前裝置斷網，待恢復網路後再按「☁️ 同步」雙向同步）', 'warn');
      } else if (State.syncQueue.length > 0) {
        toast(`🌐 已切回「雲端連線」！本機有 ${State.syncQueue.length} 筆待同步資料，請點右上角「☁️ 同步 (${State.syncQueue.length})」立即雙向同步`, 'success');
      } else {
        toast('🌐 已切換至「雲端連線」模式：多機即時共用 Google 試算表', 'success');
      }
    }
    if (State.activeView === 'zone5' && getZ()) getZ().renderZone5(AppBridge);
  }

  function matchHistoryEventTarget(row, targets) {
    if (!row || !Array.isArray(targets) || !targets.length) return false;
    const rName = String(row.eventName || '').trim();
    const rDate = C.normalizeExcelDate(row.eventDate) || String(row.eventDate || '').trim();
    return targets.some((t) => {
      const tName = String(t.eventName || '').trim();
      const tDate = String(t.eventDate || '').trim();
      if (!tName || rName !== tName) return false;
      return !tDate || tDate === '-' || rDate === tDate || String(row.eventDate || '').trim() === tDate;
    });
  }

  /**
   * 佇列即時抵銷：刪除歷年場次時，先從待同步佇列剔除尚未上傳之同場匯入／修改項目，
   * 避免「先浪費數十秒上傳、再送刪除」造成卡頓與未同步堆積。
   */
  async function compactHistoryQueueForDeletion(targetEvents = []) {
    const targets = (Array.isArray(targetEvents) ? targetEvents : [])
      .map((t) => ({
        eventDate: String(t?.eventDate || '').trim() === '-' ? '' : String(t?.eventDate || '').trim(),
        eventName: String(t?.eventName || '').trim()
      }))
      .filter((t) => t.eventName);
    if (!targets.length || !State.syncQueue.length) return { removedItems: 0, prunedRows: 0 };

    let removedItems = 0;
    let prunedRows = 0;
    const nextQueue = [];
    const removeQids = [];
    const updatedItems = [];

    for (const q of State.syncQueue) {
      if (q.action === 'saveHistory' && matchHistoryEventTarget(q.payload?.history, targets)) {
        removeQids.push(q.qid);
        removedItems++;
        prunedRows++;
        continue;
      }
      if (q.action === 'batchImportHistory' && Array.isArray(q.payload?.rows)) {
        const before = q.payload.rows.length;
        const kept = q.payload.rows.filter((r) => !matchHistoryEventTarget(r, targets));
        const diff = before - kept.length;
        if (diff > 0) {
          prunedRows += diff;
          if (kept.length === 0) {
            removeQids.push(q.qid);
            removedItems++;
            continue;
          }
          const updated = { ...q, payload: { ...q.payload, rows: kept } };
          updatedItems.push(updated);
          nextQueue.push(updated);
          continue;
        }
      }
      nextQueue.push(q);
    }

    if (removeQids.length || updatedItems.length) {
      State.syncQueue = nextQueue;
      if (removeQids.length) await C.TurDB.bulkRemove('syncQueue', removeQids);
      if (updatedItems.length) await C.TurDB.bulkPut('syncQueue', updatedItems);
      updateQueueBadge();
    }
    return { removedItems, prunedRows };
  }

  async function clearSyncQueueLocal() {
    const cnt = State.syncQueue.length;
    State.syncQueue = [];
    await C.TurDB.clear('syncQueue');
    updateQueueBadge();
    updateNetworkBadge();
    return cnt;
  }

  function formatSyncActionLabel(action) {
    const map = {
      addTimingLog: '站點計時感應',
      updateParticipant: '選手報到／晶片更新',
      saveParticipant: '選手資料儲存',
      adjustTimingLog: '感應紀錄修正／取消報到',
      registerRunner: '選手報名',
      saveEvent: '活動設定更新',
      saveCategory: '組別設定更新',
      saveStation: '站點設定更新',
      saveUser: '帳號設定更新',
      saveHistory: '歷年成績更新',
      batchImportHistory: '批次匯入歷年成績',
      deleteHistoryEvent: '刪除歷年活動',
      batchDeleteHistoryEvents: '批次刪除歷年活動'
    };
    return map[action] || String(action || '未知動作');
  }

  async function removeSyncQueueItemLocal(qid) {
    const cleanQid = String(qid || '').trim();
    if (!cleanQid) return false;
    const before = State.syncQueue.length;
    State.syncQueue = State.syncQueue.filter((x) => x.qid !== cleanQid);
    await C.TurDB.remove('syncQueue', cleanQid);
    updateQueueBadge();
    updateNetworkBadge();
    return State.syncQueue.length < before;
  }

  function openSyncQueueModal() {
    const modal = $('#syncQueueModal');
    const body = $('#syncQueueModalBody');
    const title = $('#syncQueueModalTitle');
    const sub = $('#syncQueueModalSub');
    if (!modal || !body) return;
    const list = State.syncQueue || [];
    if (title) title.textContent = `☁️ 本機待同步佇列（共 ${list.length} 筆未上傳）`;
    if (sub) {
      const roleTxt = State.currentUser?.role && State.currentUser.role !== 'public'
        ? `目前身分：${State.currentUser.displayName || State.currentUser.username}（${State.currentUser.role}${State.opLockedStation ? `・${State.opLockedStation}` : ''}）${(!State.authToken || State.authExpiredPaused) ? '・🔐 尚未取得雲端憑證' : ''}・v8.0.23-20261224i`
        : '目前身分：未登入（民眾／公開模式）・v8.0.23-20261224i';
      sub.textContent = roleTxt;
    }
    if (!list.length) {
      body.innerHTML = '<div class="py-8 text-center text-emerald-700 font-black">✅ 本機已無待同步資料，與雲端完全一致！</div>';
    } else {
      body.innerHTML = `
        <div class="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold leading-relaxed">
          以下項目停留在手機本機尚未送出。若僅有少數他站／測試殘留舊紀錄，可點該筆右側「✕ 移除」單筆清除；若要全部放棄重抓，可點下方「🗑️ 清除本機舊佇列並以雲端為準」。
        </div>
        <div class="space-y-2">
          ${list.slice(0, 50).map((q, idx) => {
            const actName = formatSyncActionLabel(q.action);
            const p = q.payload || {};
            const targetHint = p.bibNumber
              ? `號碼布 ${p.bibNumber}${p.stationCode ? ` · ${p.stationCode}` : ''}`
              : (p.participantId ? `選手 ${p.participantId}` : (p.event?.nameZh || p.log?.bibNumber || ''));
            const timeStr = q.createdAt ? new Date(q.createdAt).toLocaleString('zh-TW', { hour12: false }) : '';
            const skipReason = getSyncActionSkipReason(q.action, q);
            const reason = q._lastError || skipReason || (isSyncPushing ? '正在背景上傳中…' : (navigator.onLine ? '等待排程或點擊重試上傳' : '目前無網路，待恢復連線自動上傳'));
            return `
              <div class="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-black text-slate-900 min-w-0 truncate">${idx + 1}. ${C.escapeHtml(actName)}${targetHint ? ` <span class="text-sky-700 mono">(${C.escapeHtml(String(targetHint))})</span>` : ''}</span>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <span class="text-[10px] text-slate-400 mono">${C.escapeHtml(timeStr)}</span>
                    <button type="button" data-remove-qid="${C.escapeHtml(q.qid)}" class="px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 font-black text-[10px]">✕ 移除</button>
                  </div>
                </div>
                <div class="text-[11px] font-bold text-rose-700">原因：${C.escapeHtml(reason)}</div>
              </div>`;
          }).join('')}
          ${list.length > 50 ? `<div class="text-center text-slate-500 font-bold">…尚有 ${list.length - 50} 筆未展開</div>` : ''}
        </div>`;
      body.querySelectorAll('[data-remove-qid]').forEach((btn) => {
        btn.onclick = async () => {
          const qid = btn.getAttribute('data-remove-qid');
          if (!qid) return;
          if (!confirm('確定要從本機待同步佇列移除此筆紀錄？\n（只會移除本機尚未送出的暫存，不影響雲端資料）')) return;
          await removeSyncQueueItemLocal(qid);
          openSyncQueueModal();
          toast('🗑️ 已移除該筆待同步紀錄', 'info');
        };
      });
    }
    modal.classList.remove('hidden');
  }

  function adoptHistoryVersionFromRes(res) {
    if (!res || !res.ok || !res.historyVersion) return;
    const prevVer = String(res.prevHistoryVersion || '');
    const nextVer = String(res.historyVersion || '');
    if (nextVer && State.historyVersion && prevVer && State.historyVersion === prevVer) {
      State.historyVersion = nextVer;
      try { localStorage.setItem('TUR_HISTORY_VER', nextVer); } catch (_) {}
    }
  }

  async function enqueueSync(action, payload, immediate = true) {
    // 防洗白保護：saveStation 若未帶有效 passcode，一律移除該欄位，絕不以空字串覆蓋雲端既有站點密碼
    let safePayload = payload;
    if (action === 'saveStation' && payload && payload.station && typeof payload.station === 'object') {
      const stCopy = { ...payload.station };
      if (Object.prototype.hasOwnProperty.call(stCopy, 'passcode') && !String(stCopy.passcode || '').trim()) {
        delete stCopy.passcode;
      }
      safePayload = { ...payload, station: stCopy };
    }
    const item = { qid: `Q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, action, payload: safePayload, createdAt: Date.now() };
    State.syncQueue.push(item);
    await C.TurDB.put('syncQueue', item);
    updateQueueBadge();
    updateNetworkBadge();

    // 📴 單機離線模式或無網路／無 GAS 時，只安全暫存於本機佇列，絕不自動上傳
    if (!isCloudSyncEnabled()) return;

    // 賽道高頻刷卡極速通道：閒置時 150ms 微批次合併（單刷體感無延遲、大批衝線滿 20 筆即打包省 GAS 搶鎖）；上傳中連刷則自動打包下一批
    if (action === 'addTimingLog' && !immediate) {
      const pendingLogsCnt = State.syncQueue.filter((q) => q.action === 'addTimingLog').length;
      if (pendingLogsCnt >= 20) {
        if (batchTimer) { clearTimeout(batchTimer); batchTimer = null; }
        syncPushNow(true);
        return;
      }
      if (!batchTimer) {
        const delayMs = isSyncPushing ? 400 : 150;
        batchTimer = setTimeout(() => {
          batchTimer = null;
          if (isCloudSyncEnabled()) syncPushNow(true);
        }, delayMs);
      }
      return;
    }
    // 其他批次排入若指定 immediate = false，僅靜默入列，由呼叫端排完後統一呼叫一次 syncPushNow
    if (!immediate) return;
    if (batchTimer) { clearTimeout(batchTimer); batchTimer = null; }
    syncPushNow(true);
  }

  function shouldShowSyncControls() {
    const role = State.currentUser?.role || 'public';
    const pillar = getPillarForView(State.activeView);
    return role !== 'public' || pillar === 'timing' || pillar === 'admin';
  }

  async function reauthCurrentStationAndPush() {
    if (!isCloudSyncEnabled()) {
      toast('請先確認網路連線並切換為「🌐 雲端連線」', 'warn');
      return false;
    }
    if (typeof pendingStationAuthRetry === 'function') {
      toast('🔐 正在自動重新驗證雲端站點憑證…', 'info');
      await pendingStationAuthRetry();
      if (State.authToken && !State.authExpiredPaused) {
        if (State.syncQueue.length > 0) await syncPushNow(false);
        return true;
      }
    }
    if (State.currentUser?.role !== 'operator') {
      toast('🔐 請重新登入工作人員帳號以取得雲端憑證', 'warn');
      openLoginModal(State.currentUser?.role === 'organizer' ? 'organizer' : 'super_admin');
      return false;
    }
    const evId = String(State.opEventId || State.currentUser?.allowedEventId || '').trim();
    const stCode = String(State.opLockedStation || State.currentUser?.allowedStation || '').trim().toUpperCase();
    const stName = State.currentUser?.displayName || stCode;
    const pw = prompt(`🔐 站點雲端憑證已失效或尚未取得\n\n請重新輸入「${stName} (${stCode})」的站點密碼，驗證成功將立刻自動上傳本機 ${State.syncQueue.length} 筆待同步資料：`);
    if (pw === null) return false;
    const cleanPw = String(pw).trim();
    if (!cleanPw) {
      toast('未輸入站點密碼，已取消驗證', 'warn');
      return false;
    }
    const matchedSt = (State.stations || []).find((s) => String(s.eventId || '').trim() === evId && String(s.stationCode || '').trim().toUpperCase() === stCode);
    try {
      toast('🔐 正在向雲端驗證站點密碼…', 'info');
      const res = await C.gasPost(State.gasUrl, {
        action: 'stationLogin',
        eventId: evId,
        stationId: matchedSt?.stationId || '',
        stationCode: stCode,
        passcode: cleanPw
      }, { timeoutMs: 15000, retries: 0 });
      if (res && res.ok && res.token) {
        pendingStationAuthRetry = null;
        State.authToken = String(res.token);
        State.authTokenExp = Number(res.exp || 0) || parseAuthTokenExp(State.authToken);
        State.authExpiredPaused = false;
        State._lastAuthExpiredToastAt = 0;
        saveAuthSessionStorage(State.currentUser, evId, State.authToken, State.authTokenExp);
        updateNetworkBadge();
        toast('✅ 雲端憑證驗證成功！立即上傳待同步資料…', 'success');
        if (State.syncQueue.length > 0) {
          await syncPushNow(false);
        } else {
          await syncBidirectional(false);
        }
        return true;
      }
      toast(`🔒 驗證失敗：${(res && res.error) || '無法取得雲端憑證，請確認站點密碼與 GAS 部署版本'}`, 'error');
      return false;
    } catch (err) {
      toast(`⚠️ 雲端驗證連線失敗：${err?.message || '請檢查網路'}`, 'error');
      return false;
    }
  }

  function updateOpSyncStatusBar() {
    const cnt = State.syncQueue.length;
    const isOff = State.syncMode === 'offline';
    const online = navigator.onLine;
    const hasUrl = Boolean(State.gasUrl);
    const isStaffLoggedIn = Boolean(State.currentUser?.role && State.currentUser.role !== 'public');
    const authPaused = Boolean(isStaffLoggedIn && (State.authExpiredPaused || (!State.authToken && !State._authExchangePromise)));
    const blockedCnt = State.syncQueue.filter((q) => Boolean(getSyncActionSkipReason(q.action, q))).length;

    const bar = $('#opSyncStatusBar');
    const txtEl = $('#opSyncStatusText');
    const hintEl = $('#opSyncStatusHint');
    const actBtn = $('#btnOpSyncStatusAction');
    const openBtn = $('#btnOpSyncQueueOpen');
    if (bar && txtEl) {
      let barCls = 'bg-emerald-50 border-emerald-400 text-emerald-950';
      const lastSyncTime = State.lastCloudSyncAt ? String(State.lastCloudSyncAt).slice(11, 19) : '';
      let mainText = lastSyncTime
        ? `🟢 雲端已同步（待傳 0 筆 · 同步 ${lastSyncTime}）`
        : '🟢 雲端已同步（本機待上傳 0 筆）';
      let hintText = '';
      let actLabel = '🔄 立即同步';
      let actCls = 'bg-emerald-700 hover:bg-emerald-600 text-white';

      if (isOff) {
        barCls = 'bg-amber-50 border-amber-400 text-amber-950';
        mainText = cnt > 0
          ? `📴 單機離線模式：本機待同步佇列 ${cnt} 筆未上傳`
          : '📴 單機離線模式（感應資料安全暫存於本機）';
        hintText = cnt > 0 ? '切回「🌐 雲端連線」後即可批次上傳至試算表' : '';
        actLabel = '🌐 切雲端上傳';
        actCls = 'bg-amber-600 hover:bg-amber-500 text-white';
      } else if (!online) {
        barCls = 'bg-rose-50 border-rose-400 text-rose-950';
        mainText = cnt > 0
          ? `🔴 網路斷線暫存中：本機待同步佇列 ${cnt} 筆未上傳`
          : '🔴 網路斷線中（可繼續離線感應，恢復連線自動補傳）';
        hintText = '請勿關閉視窗或清除瀏覽器資料，恢復網路後將自動補傳';
        actLabel = '🔄 重試連線';
        actCls = 'bg-rose-600 hover:bg-rose-500 text-white';
      } else if (!hasUrl) {
        barCls = 'bg-sky-50 border-sky-400 text-sky-950';
        mainText = `💻 本機模式（未綁定 GAS，待傳 ${cnt} 筆）`;
        actLabel = '🔄 同步';
        actCls = 'bg-sky-600 hover:bg-sky-500 text-white';
      } else if (authPaused) {
        barCls = 'bg-rose-50 border-rose-500 text-rose-950';
        mainText = cnt > 0
          ? `🔐 雲端憑證未連線／已過期：${cnt} 筆待上傳`
          : '🔐 雲端憑證未連線／已過期（請點右側重新驗證）';
        hintText = '點右側「🔐 重新驗證並上傳」輸入站點密碼即可立刻恢復同步，免登出、資料不遺失';
        actLabel = '🔐 重新驗證並上傳';
        actCls = 'bg-rose-600 hover:bg-rose-500 text-white';
      } else if (isSyncPushing && cnt > 0) {
        barCls = 'bg-sky-50 border-sky-400 text-sky-950';
        mainText = `🔵 正在上傳至雲端…（本機剩餘 ${cnt} 筆待同步）`;
        hintText = '背景高速傳輸中，您可繼續感應下一位選手';
        actLabel = '⏳ 上傳中…';
        actCls = 'bg-sky-600 text-white opacity-80';
      } else if (cnt > 0) {
        barCls = 'bg-amber-100 border-amber-500 text-amber-950';
        mainText = `🟠 本機待同步佇列：${cnt} 筆未上傳`;
        const firstReasonItem = State.syncQueue.find((q) => q._lastError || getSyncActionSkipReason(q.action, q));
        const firstReason = firstReasonItem ? (firstReasonItem._lastError || getSyncActionSkipReason(firstReasonItem.action, firstReasonItem)) : '';
        if (blockedCnt > 0) {
          hintText = `原因：${firstReason || `其中 ${blockedCnt} 筆屬他站／他場或無權限殘留`}（請點「📋 查看／清除」）`;
        } else if (firstReason || lastSyncPushError) {
          hintText = `原因：${firstReason || lastSyncPushError}（將自動重試，或點立即上傳）`;
        } else {
          hintText = '排隊準備送出至雲端，亦可點右側「☁️ 立即上傳」手動送出';
        }
        actLabel = '☁️ 立即上傳';
        actCls = 'bg-amber-600 hover:bg-amber-500 text-white';
      }

      bar.className = `px-3 py-2 rounded-xl border-2 ${barCls} flex flex-wrap items-center justify-between gap-2 text-xs shadow-xs transition-colors`;
      txtEl.textContent = mainText;
      if (hintEl) {
        hintEl.textContent = hintText;
        hintEl.classList.toggle('hidden', !hintText);
      }
      if (actBtn) {
        actBtn.textContent = actLabel;
        actBtn.className = `px-2.5 py-1 rounded-lg ${actCls} font-black text-[11px] whitespace-nowrap shadow-xs`;
      }
      if (openBtn) {
        openBtn.textContent = `📋 查看／清除 (${cnt})`;
        openBtn.classList.toggle('hidden', cnt === 0);
      }
    }

    const bannerTag = $('#senseBannerSyncTag');
    if (bannerTag) {
      if (isOff || !online) {
        bannerTag.textContent = `📦 已安全暫存本機（目前待傳 ${cnt} 筆，連網後自動上傳）`;
        bannerTag.className = 'mt-1 text-[11px] font-black text-amber-900';
      } else if (isSyncPushing && cnt > 0) {
        bannerTag.textContent = `🔵 正在上傳雲端…（本機剩餘 ${cnt} 筆）`;
        bannerTag.className = 'mt-1 text-[11px] font-black text-sky-800';
      } else if (cnt > 0) {
        bannerTag.textContent = `🟠 本機待同步佇列：${cnt} 筆未上傳`;
        bannerTag.className = 'mt-1 text-[11px] font-black text-amber-900';
      } else {
        bannerTag.textContent = '☁️ 已同步至雲端試算表';
        bannerTag.className = 'mt-1 text-[11px] font-black text-emerald-700';
      }
    }
  }

  function updateQueueBadge() {
    const cnt = State.syncQueue.length;
    const el = $('#pendingQueueCount');
    if (el) el.textContent = cnt;
    const icon = $('#syncBtnIcon');
    if (icon) icon.textContent = (isSyncPushing && cnt > 0) ? '🔵' : '☁️';
    const lbl = $('#syncBtnLabel');
    if (lbl) {
      if (isSyncPushing && cnt > 0) lbl.textContent = '上傳中';
      else if (cnt > 0) lbl.textContent = '待上傳';
      else lbl.textContent = '同步';
    }
    const detailQ = $('#netDetailQueueText');
    if (detailQ) {
      detailQ.textContent = `${cnt} 筆`;
      detailQ.className = `mono font-bold ${cnt > 0 ? 'text-amber-300' : 'text-slate-200'}`;
    }
    const btn = $('#btnSyncBidirectional');
    if (btn) {
      const show = shouldShowSyncControls();
      const showOnMobile = show && (cnt > 0 || isSyncPushing);
      const visCls = !show ? 'hidden' : (showOnMobile ? 'inline-flex' : 'hidden tur-sm-inline-flex');
      const toneCls = isSyncPushing && cnt > 0
        ? 'bg-sky-500 text-white font-black shadow'
        : (cnt > 0 ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow' : 'bg-sky-600 hover:bg-sky-500 text-white font-bold');
      btn.className = `${visCls} tur-util-btn ${toneCls}`;
    }
    updateOpSyncStatusBar();
  }

  function updateNetworkBadge() {
    const isOff = State.syncMode === 'offline';
    const online = navigator.onLine;
    const hasUrl = Boolean(State.gasUrl);
    const cnt = State.syncQueue.length;
    const showSync = shouldShowSyncControls();

    let label = '🌐 雲端連線';
    let shortDot = '🟢';
    let shortText = '雲端';
    let badgeCls = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/45';
    let lightBadgeCls = 'bg-emerald-100 text-emerald-800 border border-emerald-300';
    if (isOff) {
      label = '📴 單機離線';
      shortDot = '🟠';
      shortText = '離線';
      badgeCls = 'bg-amber-500/20 text-amber-300 border border-amber-400/50';
      lightBadgeCls = 'bg-amber-100 text-amber-900 border border-amber-300';
    } else if (!online) {
      label = '⚠️ 斷網暫存中';
      shortDot = '🔴';
      shortText = '斷網';
      badgeCls = 'bg-rose-500/25 text-rose-200 border border-rose-400/50';
      lightBadgeCls = 'bg-rose-100 text-rose-800 border border-rose-300';
    } else if (!hasUrl) {
      label = '💻 本機模式（未綁 GAS）';
      shortDot = '💻';
      shortText = '本機';
      badgeCls = 'bg-sky-500/20 text-sky-200 border border-sky-400/40';
      lightBadgeCls = 'bg-sky-100 text-sky-900 border border-sky-300';
    }

    const isAuthPaused = Boolean(State.authExpiredPaused && State.currentUser?.role && State.currentUser.role !== 'public');
    const authPausedLabel = isAuthPaused ? '🔐 憑證待重登' : label;
    const effectiveDot = isAuthPaused ? '🔐' : shortDot;
    const effectiveShort = isAuthPaused ? '待重登' : shortText;
    const effectiveBadgeCls = isAuthPaused
      ? 'bg-amber-500/25 text-amber-200 border border-amber-400/60'
      : badgeCls;
    const effectiveLightCls = isAuthPaused
      ? 'bg-amber-100 text-amber-900 border border-amber-400'
      : lightBadgeCls;

    const b = $('#netBadge');
    const bDot = $('#netBadgeDot');
    const bText = $('#netBadgeText');
    if (b) {
      b.className = `tur-util-btn rounded-full font-bold cursor-pointer ${effectiveBadgeCls}`;
      b.title = `${authPausedLabel}（點擊檢視連線詳情）`;
    }
    if (bDot) bDot.textContent = effectiveDot;
    if (bText) bText.textContent = effectiveShort;

    const detailStatus = $('#netDetailStatusText');
    if (detailStatus) detailStatus.textContent = authPausedLabel;

    const sw = $('#syncModeSwitcher');
    // 承辦人端移除單機／離線模式切換開關，直接維持雲端連線作業
    const showOfflineSwitch = showSync && State.currentUser?.role !== 'organizer';
    if (sw) sw.classList.toggle('hidden', !showOfflineSwitch);

    const detailSyncActions = $('#netDetailSyncActions');
    if (detailSyncActions) detailSyncActions.classList.toggle('hidden', !showSync);

    const dutyB = $('#opDutySyncBadge');
    if (dutyB) {
      dutyB.textContent = `${authPausedLabel}${cnt > 0 ? ` · 待傳 ${cnt}` : ''}`;
      dutyB.className = `px-2.5 py-1.5 rounded-xl font-black ${effectiveBadgeCls}`;
    }
    const inlineB = $('#opInlineSyncBadge');
    if (inlineB) {
      inlineB.textContent = `${authPausedLabel}${cnt > 0 ? ` · 待傳 ${cnt}` : ''}`;
      inlineB.className = `px-2.5 py-1 rounded-full text-[11px] font-black ${effectiveLightCls}`;
    }
    const runnerB = $('#runnerZoneSyncBadge');
    if (runnerB) {
      runnerB.textContent = `${authPausedLabel}${cnt > 0 ? ` · 待傳 ${cnt}` : ''}`;
      runnerB.className = `px-2.5 py-0.5 rounded-full text-[11px] font-black ${effectiveLightCls}`;
    }

    const btnOff = $('#btnSyncModeOffline');
    const btnCloud = $('#btnSyncModeCloud');
    if (btnOff && btnCloud) {
      btnOff.className = isOff
        ? 'px-2 py-1.5 rounded text-[11px] font-black bg-amber-400 text-slate-950 whitespace-nowrap transition'
        : 'px-2 py-1.5 rounded text-[11px] font-bold text-slate-300 hover:bg-slate-800 whitespace-nowrap transition';
      btnCloud.className = !isOff
        ? 'px-2 py-1.5 rounded text-[11px] font-black bg-emerald-500 text-slate-950 whitespace-nowrap transition'
        : 'px-2 py-1.5 rounded text-[11px] font-bold text-slate-300 hover:bg-slate-800 whitespace-nowrap transition';
    }
    updateQueueBadge();
  }

  /**
   * 資安鐵律：儲存活動與（選填）PAYUNi 金鑰。
   * HashKey / HashIV 嚴禁寫入 IndexedDB / localStorage / syncQueue，僅透過 HTTPS 直傳 GAS 隔離表。
   */
  async function saveEventSecurely(ev, payuniSecret = {}) {
    if (!ev || !ev.eventId) return { ok: false, error: '缺少活動資料' };
    const safeEv = C.sanitizeEventForStorage(ev);
    const hashKey = String(payuniSecret?.hashKey || '').trim();
    const hashIv = String(payuniSecret?.hashIv || '').trim();
    const hasSecretUpdate = Boolean(hashKey || hashIv);

    if (hasSecretUpdate) {
      if (!isCloudSyncEnabled()) {
        return {
          ok: false,
          error: '🔐 資安防呆：統一金流 Hash Key / Hash IV 嚴禁存入本機瀏覽器，請於「🌐 雲端連線」狀態下儲存金鑰'
        };
      }
      try {
        const res = await C.gasPost(State.gasUrl, {
          action: 'saveEvent',
          event: safeEv,
          payuniHashKey: hashKey,
          payuniHashIv: hashIv
        }, { timeoutMs: 25000 });
        if (!res || !res.ok) {
          return {
            ok: false,
            error: (res && res.error) || '雲端儲存金鑰失敗，請確認連線與登入狀態（金鑰未寫入本機）'
          };
        }
        safeEv.payuniConfigured = Boolean(res.payuniConfigured !== false);
        safeEv.payuniKeyMask = res.payuniKeyMask || safeEv.payuniKeyMask || '';
        safeEv.payuniIvMask = res.payuniIvMask || safeEv.payuniIvMask || '';
        Object.assign(ev, safeEv);
        delete ev.payuniHashKey;
        delete ev.payuniHashIv;
        delete ev.payuniHashIV;
        await C.TurDB.put('events', safeEv);
        return { ok: true, event: safeEv, cloudSaved: true };
      } catch (err) {
        return {
          ok: false,
          error: `雲端連線失敗，金鑰未寫入本機：${err?.message || String(err)}`
        };
      }
    }

    Object.assign(ev, safeEv);
    delete ev.payuniHashKey;
    delete ev.payuniHashIv;
    delete ev.payuniHashIV;
    await C.TurDB.put('events', safeEv);
    await enqueueSync('saveEvent', { event: safeEv });
    return { ok: true, event: safeEv, cloudSaved: false };
  }

  /**
   * 呼叫 Vercel Serverless `/api/payuni-checkout` 取得加密後之 UPP 表單參數並自動 POST 跳轉付款頁。
   * 前端僅傳遞 eventId / orderId / 金額資訊，絕不觸碰任何金鑰。
   */
  async function launchPayuniCheckout({ eventId, orderId, amount, prodDesc = '', paymentType = 'CREDIT', retry = false }) {
    const cleanEvId = String(eventId || '').trim();
    const cleanOrderId = String(orderId || '').trim();
    if (!cleanEvId || !cleanOrderId) {
      return { ok: false, error: '缺少活動代碼或訂單編號，無法建立統一金流付款頁' };
    }
    try {
      const origin = (typeof location !== 'undefined' && location.origin && !/^file:/i.test(location.origin))
        ? location.origin.replace(/\/+$/, '')
        : '';
      const returnUrl = origin ? `${origin}/api/payuni-return` : '';
      const resp = await fetch('/api/payuni-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: cleanEvId,
          orderId: cleanOrderId,
          amount: Math.round(Number(amount || 0)),
          prodDesc: String(prodDesc || '').trim().slice(0, 50),
          paymentType: String(paymentType || 'CREDIT').trim().toUpperCase(),
          retry: Boolean(retry),
          returnUrl
        })
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json || !json.ok || !json.actionUrl || !json.formFields) {
        return {
          ok: false,
          error: (json && json.error) || `無法建立統一金流付款頁（HTTP ${resp.status}）`
        };
      }
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = json.actionUrl;
      form.style.display = 'none';
      Object.entries(json.formFields).forEach(([k, v]) => {
        const inp = document.createElement('input');
        inp.type = 'hidden';
        inp.name = k;
        inp.value = String(v ?? '');
        form.appendChild(inp);
      });
      document.body.appendChild(form);
      form.submit();
      return { ok: true, redirected: true, mode: json.mode || 'sandbox' };
    } catch (err) {
      return {
        ok: false,
        error: `無法連線至統一金流結帳端點（/api/payuni-checkout）：${err?.message || String(err)}`
      };
    }
  }

  const PUBLIC_SYNC_ACTIONS = new Set([
    'registerRunner', 'updateSelfRegistration', 'updateBundleLast5', 'updateGroupLast5',
    'createGroupDraft', 'upsertGroupDraftMember', 'removeGroupDraftMember', 'cancelGroupDraft', 'submitGroupDraft',
    'addEventComment', 'updateOrDeleteComment', 'applySelfDowngrade', 'saveMember', 'reportRunnerDnf'
  ]);
  const OPERATOR_SYNC_ACTIONS = new Set([
    'addTimingLog', 'updateParticipant', 'batchUploadLogs', 'batchUpdateParticipants'
  ]);
  const SUPER_ONLY_SYNC_ACTIONS = new Set([
    'deleteMember', 'saveGlobalConfig', 'saveAnnouncement', 'deleteAnnouncement',
    'batchImportHistory', 'saveHistory', 'deleteHistoryEvent', 'batchDeleteHistoryEvents',
    'adminBatchUpdateSheet', 'resetCleanPlatform', 'pruneFinishedEventLogs'
  ]);

  function isOperatorStationAllowedForLog(allowedSt, logSt) {
    const allowU = String(allowedSt || '').trim().toUpperCase();
    const logU = String(logSt || '').trim().toUpperCase();
    if (!allowU || allowU === 'ALL' || !logU) return true;
    if (allowU === logU) return true;
    if (allowU === 'WRITER' && logU === 'CHECKIN') return true;
    if (allowU === 'LAP' && logU === 'FINISH') return true;
    return false;
  }

  function getSyncActionSkipReason(action, qItem = null) {
    const act = String(action || '').trim();
    if (PUBLIC_SYNC_ACTIONS.has(act)) return '';
    const hasStaffToken = Boolean(State.authToken) && !State.authExpiredPaused;
    if (!hasStaffToken) {
      const selfTk = String((qItem && qItem._selfToken) || State.selfToken || '').trim();
      if (selfTk && (act === 'updateParticipant' || act === 'addTimingLog')) return '';
      return '目前未登入或雲端憑證未連線／已過期，需重新驗證後才能上傳';
    }
    const role = String(State.currentUser?.role || '').trim().toLowerCase();
    if (role === 'super_admin') return '';
    if (role === 'organizer') {
      return SUPER_ONLY_SYNC_ACTIONS.has(act) ? '此項目僅限最高管理員上傳' : '';
    }
    if (role === 'operator') {
      if (!OPERATOR_SYNC_ACTIONS.has(act)) return `目前角色（站點作業員）無權限上傳此項目`;
      const p = qItem && qItem.payload;
      const allowEv = String(State.currentUser?.allowedEventId || State.opEventId || '').trim();
      if (act === 'addTimingLog' && p) {
        const logEv = String(p.eventId || '').trim();
        if (allowEv && allowEv !== 'ALL' && logEv && logEv !== allowEv) {
          return `他場殘留紀錄（此筆屬 ${logEv}，目前執勤場次為 ${allowEv}）`;
        }
        const allowSt = String(State.currentUser?.allowedStation || State.opLockedStation || '').trim().toUpperCase();
        const logSt = String(p.stationCode || '').trim().toUpperCase();
        if (!isOperatorStationAllowedForLog(allowSt, logSt)) {
          return `他站殘留紀錄（此筆為 ${logSt}，目前執勤站點為 ${allowSt}）`;
        }
      } else if (act === 'updateParticipant' && p && allowEv && allowEv !== 'ALL') {
        const pid = String(p.participantId || '').trim();
        const localP = pid ? State.participants.find((x) => String(x.participantId || '').trim() === pid) : null;
        const targetEv = String(p.eventId || localP?.eventId || '').trim();
        if (targetEv && targetEv !== allowEv) {
          return `他場選手殘留更新（此筆屬 ${targetEv}，目前執勤場次為 ${allowEv}）`;
        }
      }
      return '';
    }
    return `目前角色（${role || 'public'}）無權限上傳此項目`;
  }

  function canPushSyncActionNow(action, qItem = null) {
    return !getSyncActionSkipReason(action, qItem);
  }

  async function syncPushNow(silent = false) {
    if (!State.syncQueue.length) { if (!silent) toast('本機無待上傳紀錄，雲端已同步', 'info'); return { ok: true, uploaded: 0 }; }
    if (State.syncMode === 'offline') { if (!silent) toast('目前為 📴 單機離線模式，請先切回 🌐 雲端連線後再同步', 'warn'); return { ok: false, error: '單機離線模式' }; }
    if (!State.gasUrl) { if (!silent) toast(`本機已保存 ${State.syncQueue.length} 筆待同步資料（請於資料庫專區設定 GAS 網址）`, 'warn'); return { ok: false, error: '尚未設定 GAS URL' }; }
    if (!navigator.onLine) { if (!silent) toast('目前離線中，待恢復網路後請點「🔄 立即雙向同步」', 'warn'); return { ok: false, error: '目前為離線狀態' }; }

    // 修復 0ms 快速登入競態：若正在背景換發雲端 Token，先等待換發完成再推送
    if (State._authExchangePromise) {
      try { await State._authExchangePromise; } catch (_) {}
    }

    // 檢查本機 Token 是否已過期，避免明知過期仍重複撞牆
    if (State.authToken && State.authTokenExp && State.authTokenExp <= Date.now()) {
      clearStoredAuthTokenOnly();
      State.authExpiredPaused = true;
      updateNetworkBadge();
    }

    if (State.authExpiredPaused) {
      const hasPushableWhilePaused = State.syncQueue.some((q) => canPushSyncActionNow(q.action, q));
      if (!hasPushableWhilePaused) {
        if (!silent) {
          toast(`🔐 登入憑證已過期，請重新登入後再同步（本機已完整保留 ${State.syncQueue.length} 筆待傳資料）`, 'warn');
        }
        return { ok: false, error: '登入憑證已過期，請重新登入', authPaused: true, uploaded: 0 };
      }
    }

    if (syncPromise) {
      syncAgainAfter = true;
      await syncPromise;
      return { ok: true, uploaded: 0, deferred: true };
    }

    const runPush = async () => {
      // 自動清理作業員本機殘留之冗餘「取消報到 adjustTimingLog」（後端已隨 updateParticipant 自動作廢 CHECKIN）
      if (String(State.currentUser?.role || '').trim().toLowerCase() === 'operator' && State.syncQueue.length > 0) {
        const obsoleteQids = State.syncQueue
          .filter((q) => q && q.action === 'adjustTimingLog' && String(q.payload?.log?.stationCode || '').trim().toUpperCase() === 'CHECKIN' && q.payload?.log?.isValid === false)
          .map((q) => q.qid);
        if (obsoleteQids.length) {
          const obsSet = new Set(obsoleteQids);
          await C.TurDB.bulkRemove('syncQueue', obsoleteQids);
          State.syncQueue = State.syncQueue.filter((x) => !obsSet.has(x.qid));
          updateQueueBadge();
          updateNetworkBadge();
          if (!State.syncQueue.length) return { ok: true, uploaded: 0 };
        }
      }
      const snap = [...State.syncQueue];
      const logEntries = [];
      const partEntries = [];
      const hisDelMap = new Map(), hisDelQids = [];
      const hisUpsertMap = new Map(), hisUpsertQids = [];
      const others = [];
      let skippedAuthCount = 0;

      for (const q of snap) {
        const skipReason = getSyncActionSkipReason(q.action, q);
        if (skipReason) {
          skippedAuthCount++;
          q._lastError = skipReason;
          continue;
        }
        if (q.action === 'addTimingLog') {
          logEntries.push({ qid: q.qid, item: q.payload });
        } else if (q.action === 'updateParticipant' || q.action === 'saveParticipant') {
          const pObj = q.action === 'saveParticipant' ? (q.payload?.participant || q.payload) : q.payload;
          partEntries.push({ qid: q.qid, item: pObj });
        } else if (q.action === 'deleteHistoryEvent') {
          const evDate = String(q.payload?.eventDate || '').trim();
          const evName = String(q.payload?.eventName || '').trim();
          if (evName) hisDelMap.set(`${evDate}::${evName}`, { eventDate: evDate, eventName: evName });
          hisDelQids.push(q.qid);
        } else if (q.action === 'batchDeleteHistoryEvents') {
          const evs = Array.isArray(q.payload?.events) ? q.payload.events : [];
          evs.forEach((ev) => {
            const evDate = String(ev?.eventDate || '').trim();
            const evName = String(ev?.eventName || '').trim();
            if (evName) hisDelMap.set(`${evDate}::${evName}`, { eventDate: evDate, eventName: evName });
          });
          hisDelQids.push(q.qid);
        } else if (q.action === 'saveHistory') {
          const h = q.payload?.history;
          if (h && h.historyId) hisUpsertMap.set(String(h.historyId), h);
          hisUpsertQids.push(q.qid);
        } else if (q.action === 'batchImportHistory') {
          const rows = Array.isArray(q.payload?.rows) ? q.payload.rows : [];
          rows.forEach((h) => {
            if (h && h.historyId) hisUpsertMap.set(String(h.historyId), h);
          });
          hisUpsertQids.push(q.qid);
        } else {
          others.push(q);
        }
      }

      // 若佇列中沒有目前角色有權限推送的項目（例如未登入但本機殘留先前待傳資料），靜默略過不跳警告、不阻擋公開資料拉取
      const hasPushable = others.length > 0 || hisDelQids.length > 0 || hisUpsertQids.length > 0 || partEntries.length > 0 || logEntries.length > 0;
      if (!hasPushable) {
        if (!silent && skippedAuthCount > 0) {
          toast(`🔐 本機尚有 ${skippedAuthCount} 筆資料需登入對應權限帳號後方可上傳（已安全保留於本機）`, 'warn');
        }
        return { ok: true, uploaded: 0, skippedAuth: skippedAuthCount };
      }

      const handleAuthExpired = (res) => {
        if (res && res.code === 'AUTH_REQUIRED') {
          clearStoredAuthTokenOnly();
          State.authExpiredPaused = true;
          updateNetworkBadge();
          const nowTs = Date.now();
          if (!silent || nowTs - State._lastAuthExpiredToastAt > 60000) {
            State._lastAuthExpiredToastAt = nowTs;
            toast('🔐 登入憑證已過期，請重新登入後再同步（本機待傳資料已完整保留）', 'warn');
          }
          return true;
        }
        return false;
      };

      const isForbiddenRes = (res) => Boolean(res && res.code === 'FORBIDDEN');

      let uploaded = 0;
      let lastError = '';
      const guardRemovedItems = [];
      let removedLocalTimingLogCount = 0;
      const isGuardBizRejectEntry = (r) => {
        if (!r || typeof r !== 'object') return false;
        const code = String(r.code || '').trim().toUpperCase();
        if (code === 'FORBIDDEN' || code === 'AUTH_REQUIRED') return false;
        if (code === 'BIZ_REJECT') return true;
        const msg = String(r.error || '');
        return Boolean(msg && !/超時|timeout|network|failed to fetch|鎖定|lock|權限|憑證/i.test(msg));
      };
      isSyncPushing = true;
      updateNetworkBadge();
      try {
        // 1. 先執行建檔與結構寫入（registerRunner / saveEvent / saveCategory 等），但若失敗不阻斷站點感應紀錄上傳
        const mailActions = new Set(['registerRunner', 'updateParticipant', 'updateSelfRegistration', 'updateGroupLast5', 'updateBundleLast5', 'markBundlePaid', 'payuniConfirm', 'saveMember']);
        const pubSiteUrl = getPublicSiteUrl();
        let othersErrMsg = '';
        for (const it of others) {
          try {
            const body = mailActions.has(it.action)
              ? { action: it.action, siteUrl: pubSiteUrl, ...it.payload }
              : { action: it.action, ...it.payload };
            const res = await C.gasPost(State.gasUrl, body, { timeoutMs: 15000, retries: 0 });
            if (!res || !res.ok) {
              const errMsg = (res && res.error) || `同步 ${it.action} 失敗`;
              if (isForbiddenRes(res)) {
                it._lastError = errMsg || '目前登入角色無權限上傳此項目';
                console.warn('[TUR Sync Forbidden skipped]', it.action, errMsg);
                if (!silent) toast(`⚠️ 略過無權限項目「${it.action}」（已保留於本機）`, 'warn');
                continue;
              }
              if (handleAuthExpired(res)) throw new Error(errMsg);
              const isBizReject = Boolean(res && res.ok === false && res.error && !/超時|timeout|network|failed to fetch|鎖定|lock/i.test(String(res.error)));
              const retries = Number(it._retries || 0) + 1;
              if (isBizReject && (it.action !== 'registerRunner' || /重複報名|已滿|非開放/.test(errMsg) || retries >= 3)) {
                await C.TurDB.remove('syncQueue', it.qid);
                State.syncQueue = State.syncQueue.filter((x) => x.qid !== it.qid);
                console.warn('[TUR Sync BizReject removed]', it.action, errMsg);
                const pObj = it.payload || {};
                const targetTag = pObj.bibNumber
                  ? `${pObj.bibNumber}${pObj.stationCode ? ` ${pObj.stationCode}` : ''}`
                  : (pObj.log?.bibNumber ? `${pObj.log.bibNumber}${pObj.log?.stationCode ? ` ${pObj.log.stationCode}` : ''}` : formatSyncActionLabel(it.action));
                guardRemovedItems.push({ target: targetTag, error: errMsg });
                continue;
              }
              it._retries = retries;
              it._lastError = errMsg;
              C.TurDB.put('syncQueue', it).catch(() => {});
              if (!partEntries.length && !logEntries.length) throw new Error(errMsg);
              othersErrMsg = errMsg;
              continue;
            }
            adoptHistoryVersionFromRes(res);
            await C.TurDB.remove('syncQueue', it.qid);
            State.syncQueue = State.syncQueue.filter((x) => x.qid !== it.qid);
            uploaded++;
          } catch (itErr) {
            const eMsg = itErr?.message || String(itErr);
            if (State.authExpiredPaused || (!partEntries.length && !logEntries.length)) throw itErr;
            it._lastError = eMsg;
            C.TurDB.put('syncQueue', it).catch(() => {});
            othersErrMsg = eMsg;
          }
        }

        // 2. 合併執行多場歷年活動刪除
        if (hisDelQids.length) {
          const delEvents = [...hisDelMap.values()];
          if (delEvents.length) {
            let res = await C.gasPost(State.gasUrl, { action: 'batchDeleteHistoryEvents', events: delEvents }, { timeoutMs: 60000 });
            if (isForbiddenRes(res)) {
              console.warn('[TUR Sync Forbidden skipped] batchDeleteHistoryEvents', res.error);
            } else if (handleAuthExpired(res)) {
              throw new Error(res.error || '權限已過期');
            } else if (res && !res.ok && /Unknown POST action/i.test(String(res.error || ''))) {
              for (const ev of delEvents) {
                const subRes = await C.gasPost(State.gasUrl, { action: 'deleteHistoryEvent', eventDate: ev.eventDate, eventName: ev.eventName }, { timeoutMs: 60000 });
                if (isForbiddenRes(subRes)) break;
                if (handleAuthExpired(subRes)) throw new Error(subRes.error || '權限已過期');
                if (!subRes || !subRes.ok) throw new Error((subRes && subRes.error) || `刪除歷年活動「${ev.eventName}」失敗`);
                adoptHistoryVersionFromRes(subRes);
              }
            } else if (!res || !res.ok) {
              throw new Error((res && res.error) || '批次刪除歷年活動失敗');
            } else {
              adoptHistoryVersionFromRes(res);
            }
            if (isForbiddenRes(res)) {
              // 無權限刪除歷年成績，保留於本機佇列不刪除
              hisDelQids.length = 0;
            }
          }
          if (hisDelQids.length) {
            const delQidSet = new Set(hisDelQids);
            await C.TurDB.bulkRemove('syncQueue', hisDelQids);
            State.syncQueue = State.syncQueue.filter((x) => !delQidSet.has(x.qid));
            uploaded += delEvents.length || hisDelQids.length;
            updateQueueBadge();
          }
        }

        // 3. 合併執行歷年成績匯入與單筆標示
        if (hisUpsertQids.length) {
          const mergedRows = [...hisUpsertMap.values()];
          const HIS_CHUNK = 1200;
          let hisForbidden = false;
          for (let i = 0; i < mergedRows.length; i += HIS_CHUNK) {
            const chunk = mergedRows.slice(i, i + HIS_CHUNK);
            const res = await C.gasPost(State.gasUrl, { action: 'batchImportHistory', rows: chunk }, { timeoutMs: 60000 });
            if (isForbiddenRes(res)) { hisForbidden = true; console.warn('[TUR Sync Forbidden skipped] batchImportHistory', res.error); break; }
            if (handleAuthExpired(res)) throw new Error(res.error || '權限已過期');
            if (!res || !res.ok) throw new Error((res && res.error) || '批次上傳歷年成績失敗');
            adoptHistoryVersionFromRes(res);
          }
          if (!hisForbidden) {
            const upQidSet = new Set(hisUpsertQids);
            await C.TurDB.bulkRemove('syncQueue', hisUpsertQids);
            State.syncQueue = State.syncQueue.filter((x) => !upQidSet.has(x.qid));
            uploaded += mergedRows.length || hisUpsertQids.length;
            updateQueueBadge();
          }
        }

        // 4. 整理選手更新，若同時有選手更新與感應紀錄，優先合併為單次 batchSyncTiming（減少 50% GAS 往返與搶鎖時間）
        const applyLogBatchResult = async (slice, resObj) => {
          const rejList = Array.isArray(resObj?.rejectedLogs)
            ? resObj.rejectedLogs
            : (Array.isArray(resObj?.rejected) ? resObj.rejected : []);
          const rejByLogId = new Map();
          rejList.forEach((r) => {
            const lid = String(r?.logId || '').trim();
            if (lid) rejByLogId.set(lid, r);
          });
          const hasAcceptedList = Array.isArray(resObj?.acceptedLogIds);
          const accSet = hasAcceptedList ? new Set(resObj.acceptedLogIds.map((x) => String(x || '').trim())) : null;
          const doneQids = [];
          const dropGuardQids = [];
          const dropGuardLogIds = [];
          const errToPersist = [];
          slice.forEach((e) => {
            const lid = String(e.item?.logId || '').trim();
            if (rejByLogId.has(lid)) {
              const r = rejByLogId.get(lid);
              if (isGuardBizRejectEntry(r)) {
                // 防呆機制攔截：顯示原因後直接自未上傳佇列與本機暫存紀錄刪除，不留「未上傳」假象
                dropGuardQids.push(e.qid);
                if (lid) dropGuardLogIds.push(lid);
                const bibLbl = String(r?.bibNumber || e.item?.bibNumber || '').trim();
                const stLbl = String(r?.stationCode || e.item?.stationCode || '').trim();
                const targetTag = [bibLbl, stLbl].filter(Boolean).join(' ') || '感應紀錄';
                guardRemovedItems.push({ target: targetTag, error: r?.error || '防呆機制攔截' });
                console.warn('[TUR Sync GuardRemoved log]', targetTag, lid, r?.error);
                return;
              }
              const found = State.syncQueue.find((x) => x.qid === e.qid);
              if (found) {
                found._lastError = r?.error || '伺服器拒絕寫入此感應紀錄';
                errToPersist.push(found);
              }
              return;
            }
            if (!hasAcceptedList || !lid || accSet.has(lid)) {
              doneQids.push(e.qid);
            }
          });
          const removeQids = [...doneQids, ...dropGuardQids];
          if (removeQids.length) {
            const rmSet = new Set(removeQids);
            await C.TurDB.bulkRemove('syncQueue', removeQids);
            State.syncQueue = State.syncQueue.filter((x) => !rmSet.has(x.qid));
            uploaded += doneQids.length;
          }
          if (dropGuardLogIds.length) {
            const dropLogSet = new Set(dropGuardLogIds);
            const beforeLen = State.timingLogs.length;
            State.timingLogs = State.timingLogs.filter((l) => !l || !dropLogSet.has(String(l.logId || '').trim()));
            if (State.timingLogs.length < beforeLen) {
              removedLocalTimingLogCount += (beforeLen - State.timingLogs.length);
              State._dataRev = (State._dataRev || 0) + 1;
              if (getZ()?.invalidateZ1Cache) getZ().invalidateZ1Cache();
            }
            try { await C.TurDB.bulkRemove('timingLogs', dropGuardLogIds); } catch (_) {}
          }
          if (errToPersist.length) {
            C.TurDB.bulkPut('syncQueue', errToPersist).catch(() => {});
          }
          updateQueueBadge();
          updateNetworkBadge();
          return { doneCount: doneQids.length, rejCount: rejList.length, guardRemovedCount: dropGuardQids.length };
        };

        let mergedPartList = [];
        const qidsByPid = new Map();
        if (partEntries.length) {
          const mergedPartMap = new Map();
          const emptyQids = [];
          partEntries.forEach(({ qid, item }) => {
            if (!item || !item.participantId) { emptyQids.push(qid); return; }
            const pid = String(item.participantId);
            mergedPartMap.set(pid, { ...(mergedPartMap.get(pid) || {}), ...item });
            if (!qidsByPid.has(pid)) qidsByPid.set(pid, []);
            qidsByPid.get(pid).push(qid);
          });
          if (emptyQids.length) {
            const eSet = new Set(emptyQids);
            await C.TurDB.bulkRemove('syncQueue', emptyQids);
            State.syncQueue = State.syncQueue.filter((x) => !eSet.has(x.qid));
          }
          mergedPartList = [...mergedPartMap.entries()];
        }

        const applyPartBatchResult = async (slice, resObj) => {
          const rejList = Array.isArray(resObj?.rejectedParts)
            ? resObj.rejectedParts
            : (Array.isArray(resObj?.rejected) ? resObj.rejected : []);
          const rejByPid = new Map();
          rejList.forEach((r) => {
            const pid = String(r?.participantId || '').trim();
            if (pid) rejByPid.set(pid, r);
          });
          const rawAcc = Array.isArray(resObj?.acceptedPartIds)
            ? resObj.acceptedPartIds
            : (Array.isArray(resObj?.acceptedIds) ? resObj.acceptedIds : null);
          const accSet = rawAcc ? new Set(rawAcc.map((x) => String(x || '').trim())) : null;
          const doneQids = [];
          const dropGuardQids = [];
          const errToPersist = [];
          slice.forEach(([pid]) => {
            const qids = qidsByPid.get(pid) || [];
            if (rejByPid.has(pid)) {
              const r = rejByPid.get(pid);
              if (isGuardBizRejectEntry(r)) {
                dropGuardQids.push(...qids);
                guardRemovedItems.push({ target: `選手 ${pid}`, error: r?.error || '防呆機制攔截' });
                console.warn('[TUR Sync GuardRemoved part]', pid, r?.error);
                return;
              }
              qids.forEach((qid) => {
                const found = State.syncQueue.find((x) => x.qid === qid);
                if (found) {
                  found._lastError = r?.error || '伺服器拒絕更新此選手資料';
                  errToPersist.push(found);
                }
              });
              return;
            }
            if (!accSet || accSet.has(pid)) {
              doneQids.push(...qids);
            }
          });
          const removeQids = [...doneQids, ...dropGuardQids];
          if (removeQids.length) {
            const rmSet = new Set(removeQids);
            await C.TurDB.bulkRemove('syncQueue', removeQids);
            State.syncQueue = State.syncQueue.filter((x) => !rmSet.has(x.qid));
            uploaded += doneQids.length;
          }
          if (errToPersist.length) {
            C.TurDB.bulkPut('syncQueue', errToPersist).catch(() => {});
          }
          updateQueueBadge();
          updateNetworkBadge();
          return { doneCount: doneQids.length, rejCount: rejList.length, guardRemovedCount: dropGuardQids.length };
        };

        let handledCombinedTiming = false;
        if (gasSupportsBatchSyncTiming && mergedPartList.length > 0 && logEntries.length > 0 && mergedPartList.length <= 150 && logEntries.length <= 300) {
          const partChunk = mergedPartList.map(([, obj]) => obj);
          const logChunk = logEntries.map((e) => e.item);
          // 站點高頻感應採 25 秒防誤殺超時（retries:0），兼顧 GAS 冷啟動與併發鎖寫入
          const combRes = await C.gasPost(State.gasUrl, {
            action: 'batchSyncTiming',
            participantUpdates: partChunk,
            timingLogs: logChunk,
            siteUrl: pubSiteUrl,
            ...(State.selfToken ? { selfToken: State.selfToken } : {})
          }, { timeoutMs: 25000, retries: 0 });
          if (combRes && !combRes.ok && /Unknown POST action/i.test(String(combRes.error || ''))) {
            // 舊版 GAS 尚未支援 batchSyncTiming，自動降級回兩階段呼叫
            gasSupportsBatchSyncTiming = false;
          } else {
            if (handleAuthExpired(combRes)) throw new Error(combRes.error || '權限已過期');
            if (isForbiddenRes(combRes)) {
              const fMsg = combRes.error || '目前登入角色或場次無權限執行此同步';
              mergedPartList.forEach(([pid]) => {
                (qidsByPid.get(pid) || []).forEach((qid) => {
                  const found = State.syncQueue.find((x) => x.qid === qid);
                  if (found) found._lastError = fMsg;
                });
              });
              logEntries.forEach((e) => {
                const found = State.syncQueue.find((x) => x.qid === e.qid);
                if (found) found._lastError = fMsg;
              });
              handledCombinedTiming = true;
            } else if (combRes && (combRes.ok || combRes.partOk || combRes.logOk || (Array.isArray(combRes.rejectedParts) && combRes.rejectedParts.length > 0) || (Array.isArray(combRes.rejectedLogs) && combRes.rejectedLogs.length > 0))) {
              adoptDataVerFromRes(combRes);
              if (combRes.partOk || (Array.isArray(combRes.acceptedPartIds) && combRes.acceptedPartIds.length > 0) || (Array.isArray(combRes.rejectedParts) && combRes.rejectedParts.length > 0)) {
                await applyPartBatchResult(mergedPartList, combRes);
              } else if (combRes.partError) {
                mergedPartList.forEach(([pid]) => {
                  (qidsByPid.get(pid) || []).forEach((qid) => {
                    const found = State.syncQueue.find((x) => x.qid === qid);
                    if (found) found._lastError = combRes.partError;
                  });
                });
              }
              if (combRes.logOk || (Array.isArray(combRes.acceptedLogIds) && combRes.acceptedLogIds.length > 0) || (Array.isArray(combRes.rejectedLogs) && combRes.rejectedLogs.length > 0)) {
                await applyLogBatchResult(logEntries, combRes);
              } else if (combRes.logError) {
                logEntries.forEach((e) => {
                  const found = State.syncQueue.find((x) => x.qid === e.qid);
                  if (found) found._lastError = combRes.logError;
                });
              }
              handledCombinedTiming = true;
              const allHandledByGuard = Boolean(
                guardRemovedItems.length > 0 &&
                (!combRes.partError || (Array.isArray(combRes.rejectedParts) && combRes.rejectedParts.every((r) => isGuardBizRejectEntry(r) || r.code === 'FORBIDDEN'))) &&
                (!combRes.logError || (Array.isArray(combRes.rejectedLogs) && combRes.rejectedLogs.every((r) => isGuardBizRejectEntry(r) || r.code === 'FORBIDDEN')))
              );
              if (!combRes.partOk && !combRes.logOk && !allHandledByGuard) {
                throw new Error(combRes.error || combRes.logError || combRes.partError || '站點批次同步失敗');
              }
            } else {
              const cErr = (combRes && combRes.error) || '站點批次同步失敗';
              mergedPartList.forEach(([pid]) => {
                (qidsByPid.get(pid) || []).forEach((qid) => {
                  const found = State.syncQueue.find((x) => x.qid === qid);
                  if (found) found._lastError = cErr;
                });
              });
              logEntries.forEach((e) => {
                const found = State.syncQueue.find((x) => x.qid === e.qid);
                if (found) found._lastError = cErr;
              });
              throw new Error(cErr);
            }
          }
        }

        // 4B. 批次更新選手狀態 / 配號 / 晶片（每批 200 筆逐塊斷點清理，支援部分成功，12 秒快斷）
        if (!handledCombinedTiming && mergedPartList.length) {
          const PART_CHUNK = 200;
          for (let i = 0; i < mergedPartList.length; i += PART_CHUNK) {
            const slice = mergedPartList.slice(i, i + PART_CHUNK);
            const chunk = slice.map(([, obj]) => obj);
            const res = await C.gasPost(State.gasUrl, {
              action: 'batchUpdateParticipants',
              updates: chunk,
              sendMail: false,
              siteUrl: pubSiteUrl,
              ...(State.selfToken ? { selfToken: State.selfToken } : {})
            }, { timeoutMs: 25000, retries: 0 });
            if (isForbiddenRes(res)) {
              const fMsg = res.error || '目前登入角色或場次無權限更新此選手';
              slice.forEach(([pid]) => {
                (qidsByPid.get(pid) || []).forEach((qid) => {
                  const found = State.syncQueue.find((x) => x.qid === qid);
                  if (found) found._lastError = fMsg;
                });
              });
              console.warn('[TUR Sync Forbidden skipped] batchUpdateParticipants', fMsg);
              break;
            }
            if (handleAuthExpired(res)) throw new Error(res.error || '權限已過期');
            if (!res || !res.ok) {
              if (res && Array.isArray(res.rejected) && res.rejected.length > 0) {
                adoptDataVerFromRes(res);
                await applyPartBatchResult(slice, res);
                if (res.code === 'FORBIDDEN' || res.rejected.every((r) => r.code === 'FORBIDDEN' || isGuardBizRejectEntry(r))) {
                  continue;
                }
              }
              const bErr = (res && res.error) || '批次更新選手失敗';
              slice.forEach(([pid]) => {
                (qidsByPid.get(pid) || []).forEach((qid) => {
                  const found = State.syncQueue.find((x) => x.qid === qid);
                  if (found) found._lastError = bErr;
                });
              });
              if (!logEntries.length) throw new Error(bErr);
              othersErrMsg = bErr;
              break;
            }
            adoptDataVerFromRes(res);
            await applyPartBatchResult(slice, res);
          }
        }
        // 5. 最後批次寫入高頻感應紀錄（每批 400 筆逐塊斷點清理，伺服器端依 logId 去重且支援部分成功，12 秒快斷）
        if (!handledCombinedTiming && logEntries.length) {
          const LOG_CHUNK = 400;
          for (let i = 0; i < logEntries.length; i += LOG_CHUNK) {
            const slice = logEntries.slice(i, i + LOG_CHUNK);
            const chunk = slice.map((e) => e.item);
            const res = await C.gasPost(State.gasUrl, {
              action: 'batchUploadLogs',
              timingLogs: chunk,
              ...(State.selfToken ? { selfToken: State.selfToken } : {})
            }, { timeoutMs: 25000, retries: 0 });
            if (isForbiddenRes(res)) {
              const fMsg = res.error || '目前登入角色或場次無權限上傳此感應紀錄';
              slice.forEach((e) => {
                const found = State.syncQueue.find((x) => x.qid === e.qid);
                if (found) found._lastError = fMsg;
              });
              console.warn('[TUR Sync Forbidden skipped] batchUploadLogs', fMsg);
              break;
            }
            if (handleAuthExpired(res)) throw new Error(res.error || '權限已過期');
            if (!res || !res.ok) {
              if (res && Array.isArray(res.rejected) && res.rejected.length > 0) {
                adoptDataVerFromRes(res);
            await applyLogBatchResult(slice, res);
                const lErr = res.error || res.rejected[0]?.error || '部分感應紀錄遭伺服器拒絕';
                if (res.code === 'FORBIDDEN' || res.rejected.every((r) => r.code === 'FORBIDDEN' || r.code === 'BIZ_REJECT')) {
                  console.warn('[TUR Sync Partial/Rejected]', lErr);
                  continue;
                }
                throw new Error(lErr);
              }
              const lErr = (res && res.error) || '批次上傳感應紀錄失敗';
              slice.forEach((e) => {
                const found = State.syncQueue.find((x) => x.qid === e.qid);
                if (found) found._lastError = lErr;
              });
              throw new Error(lErr);
            }
            adoptDataVerFromRes(res);
            await applyLogBatchResult(slice, res);
          }
        }
        lastSyncPushError = '';
        resetSyncPushRetry();
        updateQueueBadge();
        updateNetworkBadge();
        // 即時更新感應大橫幅的同步狀態標籤，避免永遠停在「⏳ 同步雲端中…」造成誤判
        const bannerSyncEl = $('#senseBannerSyncTag');
        if (bannerSyncEl && State.syncQueue.length === 0) {
          bannerSyncEl.className = 'mt-1 text-[11px] font-black text-emerald-700';
          bannerSyncEl.textContent = `✅ 已即時同步至雲端（${C.formatDateTime().slice(11)}）`;
        }
        if (removedLocalTimingLogCount > 0) {
          scheduleOpStationRefresh();
        }
        if (guardRemovedItems.length > 0) {
          const first = guardRemovedItems[0];
          const detailTxt = guardRemovedItems.length === 1
            ? `${first.target}：${first.error}`
            : `${first.target}（${first.error}）等共 ${guardRemovedItems.length} 筆`;
          toast(`🛡️ 防呆攔截已自動移除（不留未上傳）：${detailTxt}`, 'warn', 6500);
        }
        if (!silent && (uploaded > 0 || guardRemovedItems.length === 0)) {
          toast(`☁️ 上傳完成！共寫入 ${uploaded} 筆至 Google 試算表`, 'success');
        }
      } catch (err) {
        lastError = err.message || String(err);
        lastSyncPushError = lastError;
        updateQueueBadge();
        updateNetworkBadge();
        if (!silent) toast(`上傳失敗：${lastError}`, 'error');
        else console.warn('[TUR AutoSync error]', lastError);
        if (!State.authExpiredPaused && State.syncQueue.some((q) => canPushSyncActionNow(q.action, q))) {
          scheduleSyncPushRetry();
        }
      } finally {
        isSyncPushing = false;
        syncPromise = null;
        updateQueueBadge();
        updateNetworkBadge();
        if (syncAgainAfter && State.syncQueue.length > 0 && isCloudSyncEnabled() && !State.authExpiredPaused) {
          syncAgainAfter = false;
          setTimeout(() => syncPushNow(true), 0);
        } else {
          syncAgainAfter = false;
        }
      }
      return lastError ? { ok: false, error: lastError, uploaded } : { ok: true, uploaded };
    };

    syncPromise = runPush();
    return syncPromise;
  }

  async function applyCloudBootstrap(d, { silent = false, historySkipped = false, historyVersion = '', opLightMode = false, scopedEventId = '' } = {}) {
    const keys = opLightMode
      ? ['events', 'categories', 'stations', 'participants', 'timingLogs', 'users', 'globalConfig']
      : ['events', 'categories', 'stations', 'participants', 'timingLogs', 'historyResults', 'members', 'users', 'globalConfig', 'announcements', 'eventComments'];
    const scopedEv = String(scopedEventId || '').trim();
    const eventScopedTables = new Set(['events', 'categories', 'stations', 'participants', 'timingLogs', 'eventComments']);
    if (Array.isArray(d.operatorHints)) {
      State.operatorHints = d.operatorHints;
    }
    const dbWrites = [];
    for (const k of keys) {
      if (k === 'historyResults' && historySkipped) continue; // 歷屆版本未變更時完全跳過重寫 IndexedDB
      if (!Array.isArray(d[k])) continue;
      if (k === 'users') {
        if (!d[k].length) {
          // 公開訪客拉取時伺服器會回傳空 users（防密碼外洩），切勿清空本機離線快取或覆蓋角色
          continue;
        }
        const normalizedUsers = d[k].map((u) => C.normalizeUserRecord(u)).filter((u) => u && u.username);
        const hasValidSuper = normalizedUsers.some((u) => u.role === 'super_admin' && C.isUserEnabled(u) && u.passwordHash);
        const finalUsers = hasValidSuper ? normalizedUsers : (State.currentUser?.role === 'super_admin' ? ensureBaseSuperAdmin(normalizedUsers).users : normalizedUsers);
        State.users = finalUsers;
        dbWrites.push(['users', finalUsers]);
        continue;
      }
      if (k === 'members' && !d[k].length && State.currentUser?.role !== 'super_admin') {
        // 公開訪客與非管理員拉取時伺服器刻意回傳空 members（防密碼外洩）
        continue;
      }
      let rows = k === 'events' ? d[k].map((e) => C.normalizeEventData({ ...e })) : [...d[k]];
      if (scopedEv && eventScopedTables.has(k) && Array.isArray(State[k]) && State[k].length > 0) {
        const othersEvRows = State[k].filter((x) => String(x?.eventId || '').trim() !== scopedEv);
        rows = [...othersEvRows, ...rows];
      }
      // 賽道資料防遺失：僅合併「目前角色有權限推送」之本機待傳異動，避免未登入或過期殘留舊佇列反蓋雲端最新取消報到狀態
      if (k === 'timingLogs' && State.syncQueue.length > 0) {
        const logById = new Map(rows.map((l) => [String(l.logId || ''), l]));
        State.syncQueue.forEach((q) => {
          if (!q || !canPushSyncActionNow(q.action, q)) return;
          if (q.action === 'addTimingLog' && q.payload && q.payload.logId) {
            const lid = String(q.payload.logId);
            if (!logById.has(lid)) {
              logById.set(lid, q.payload);
              rows.push(q.payload);
            }
          } else if (q.action === 'adjustTimingLog' && q.payload?.log && q.payload.log.logId) {
            const adj = q.payload.log;
            const lid = String(adj.logId);
            const idx = rows.findIndex((x) => String(x.logId || '') === lid);
            if (idx >= 0) rows[idx] = { ...rows[idx], ...adj };
            else rows.push(adj);
            logById.set(lid, adj);
          }
        });
      }
      State[k] = rows;
      if (k === 'participants') {
        if (State.syncQueue.length > 0) {
          const partIdxMap = new Map(State.participants.map((x, idx) => [String(x.participantId || ''), idx]));
          State.syncQueue.forEach((q) => {
            if (!q || !canPushSyncActionNow(q.action, q)) return;
            if (q.action === 'updateParticipant' || q.action === 'saveParticipant') {
              const patch = q.action === 'saveParticipant' ? (q.payload?.participant || q.payload) : q.payload;
              const pid = String(patch?.participantId || '');
              if (pid && partIdxMap.has(pid)) {
                const i = partIdxMap.get(pid);
                State.participants[i] = { ...State.participants[i], ...patch };
              }
            } else if (q.action === 'reportRunnerDnf' && q.payload?.participantId) {
              const pid = String(q.payload.participantId);
              if (partIdxMap.has(pid)) {
                const i = partIdxMap.get(pid);
                const curP = State.participants[i];
                const cf = C.parseJsonSafe(curP.customFieldsJson, {});
                cf.dnf = { dnfAt: q.payload.dnfAt || '', dnfNote: q.payload.dnfNote || '', source: q.payload.source || 'self_manual' };
                State.participants[i] = {
                  ...curP,
                  raceStatus: 'dnf',
                  dnfCoords: q.payload.dnfCoords || curP.dnfCoords || '',
                  customFieldsJson: JSON.stringify(cf)
                };
              }
            } else if (q.action === 'registerRunner') {
              const rs = Array.isArray(q.payload?.runners) ? q.payload.runners : (q.payload?.runner ? [q.payload.runner] : []);
              rs.forEach((r) => {
                const pid = String(r?.participantId || '');
                if (pid && !partIdxMap.has(pid)) {
                  partIdxMap.set(pid, State.participants.length);
                  State.participants.push(r);
                }
              });
            }
          });
        }
        if (State._verifiedMemberMap && State._verifiedMemberMap.size > 0) {
          State._verifiedMemberMap.forEach((vp, pid) => {
            const idx = State.participants.findIndex((x) => x.participantId === pid);
            if (idx >= 0) {
              const cur = State.participants[idx];
              // 保留伺服器最新審核/配號/賽道狀態，並還原手機公開同步被遮罩的本人完整報名欄位
              State.participants[idx] = {
                ...vp,
                ...cur,
                idCard: cur.idCard || vp.idCard,
                email: cur.email || vp.email,
                phone: cur.phone || vp.phone,
                totalAmount: cur.totalAmount !== undefined && cur.totalAmount !== '' ? cur.totalAmount : vp.totalAmount,
                remittanceLast5: cur.remittanceLast5 || vp.remittanceLast5,
                addonsDetail: cur.addonsDetail || vp.addonsDetail,
                diet: cur.diet || vp.diet,
                emergencyName: cur.emergencyName || vp.emergencyName,
                emergencyPhone: cur.emergencyPhone || vp.emergencyPhone
              };
            } else if (String(vp.payStatus || '').toUpperCase() !== 'CANCELLED') {
              State.participants.push(vp);
            }
          });
        }
      }
      dbWrites.push([k, State[k]]);
    }
    State.lastCloudSyncAt = C.formatDateTime();
    if (scopedEv) eventDeltaCursorMap.delete(scopedEv);
    else eventDeltaCursorMap.clear();
    if (historyVersion) {
      State.historyVersion = String(historyVersion);
      try { localStorage.setItem('TUR_HISTORY_VER', State.historyVersion); } catch (_) {}
    }
    State._dataRev = (State._dataRev || 0) + 1;
    if (State.currentMember) {
      const refMem = State.members.find((m) => m.memberId === State.currentMember.memberId);
      if (refMem) State.currentMember = refMem;
    } else {
      try {
        const savedMem = JSON.parse(sessionStorage.getItem('TUR_MEMBER_SESSION') || 'null');
        if (savedMem && savedMem.memberId) {
          const foundMem = State.members.find((m) => m.memberId === savedMem.memberId) || (savedMem.member || null);
          if (foundMem) State.currentMember = foundMem;
          if (savedMem.memberToken) State.memberToken = String(savedMem.memberToken);
        }
      } catch (_) {}
    }
    const cloudInited = (State.globalConfig || []).some((g) => g.configKey === 'platformInitialized' && String(g.configValue) === '1');
    if (cloudInited || (Array.isArray(d.events) && d.events.length === 0)) {
      try { localStorage.setItem('TUR_CLEAN_RESET', '1'); } catch (_) {}
    }
    if (State.currentUser && State.currentUser.role !== 'public' && Array.isArray(d.users) && d.users.length > 0) {
      const curUn = String(State.currentUser.username || '').trim().toLowerCase();
      const refreshed = State.users.find((x) => String(x.username || '').trim().toLowerCase() === curUn && C.isUserEnabled(x));
      if (refreshed) {
        State.currentUser = refreshed;
      } else {
        toast('⚠️ 您的帳號已於雲端停用或移除，系統已自動登出', 'warn');
        logoutZeroTrace();
        return;
      }
    }
    rebuildIndices();
    const scheduleIdbPersist = () => {
      if (!dbWrites.length) return;
      const staticTables = new Set(['events', 'categories', 'stations', 'users', 'globalConfig']);
      if (!State._idbTableSig) State._idbTableSig = new Map();
      const writesSnap = [];
      for (const [storeK, arr] of dbWrites) {
        const list = Array.isArray(arr) ? [...arr] : [];
        if (opLightMode && silent && staticTables.has(storeK)) {
          let sig = '';
          try { sig = JSON.stringify(list); } catch (_) { sig = `${list.length}:${Date.now()}`; }
          if (State._idbTableSig.get(storeK) === sig) continue;
          State._idbTableSig.set(storeK, sig);
        }
        writesSnap.push([storeK, list]);
      }
      if (!writesSnap.length) return;
      idbPersistChain = idbPersistChain
        .catch(() => {})
        .then(async () => {
          for (const [storeK, arr] of writesSnap) {
            await C.TurDB.clearAndFill(storeK, arr);
            await new Promise((r) => setTimeout(r, 10));
          }
        })
        .catch((e) => console.warn('[TUR IDB background persist warn]', e));
    };
    // 執勤志工背景同步：優先立刻更新畫面「未過／已過／棄賽」，再延後 80ms 背景落盤 IndexedDB，最大化手機流暢度
    if (State.activeView === 'operator-station' && State.currentUser?.role === 'operator') {
      const opEv = State.events.find((e) => e.eventId === State.opEventId);
      if (opEv) {
        checkAndNotifyNewDnfForOperator(opEv);
        if (silent) {
          const snap = buildOpStationSnapshot(opEv, State.opLockedStation);
          renderOpLiveStatusBar(opEv, snap);
          renderOpLogs(snap);
          if (State.opLockedStation !== 'WRITER') {
            updateOpFallbackStatsOnly(opEv, State.opLockedStation, snap);
            if ($('#opManualFallbackBox')?.open) renderOpFallbackPicker(opEv, State.opLockedStation, snap);
          } else {
            renderWriterList();
          }
          updateNetworkBadge();
          setTimeout(scheduleIdbPersist, 80);
          return;
        }
      }
    }
    scheduleIdbPersist();
    // 背景同步時若使用者正在前台表單填寫，避免重繪清空尚未送出的加購與自訂欄位
    const editingFormViews = ['public-register', 'public-multi', 'public-lookup', 'runner-zone'];
    if (silent && editingFormViews.includes(State.activeView)) {
      if (State.activeView === 'public-register' && State.currentMember && shouldAutoFillMemberOnRegForm() && !State._regMemberUnlockedManual && !($('#regName')?.value || '').trim()) {
        applyMemberToRegForm(State.currentMember, 'reg');
        renderMemberRegBars();
      }
      updateNetworkBadge();
      return;
    }
    renderAll();
  }

  let deltaSyncPromise = null;
  // 執勤手機／戰情室／公開即時成績通用極速增量同步：支援場次級 Write-Through 快取＋純新增增量回傳（體積降 95%+，0.25s 秒回）
  async function syncEventTimingDelta(targetEventId = '', { forceNoCache = false } = {}) {
    if (!gasSupportsTimingDelta || !isCloudSyncEnabled()) return { fallback: true };
    const evId = String(targetEventId || State.opEventId || State.currentUser?.allowedEventId || '').trim();
    if (!evId) return { fallback: true };
    const hasLocalEv = State.events.some((e) => e.eventId === evId);
    const hasLocalParts = State.participants.some((p) => p.eventId === evId);
    if (!hasLocalEv || !hasLocalParts) return { fallback: true };
    if (bidirSyncPromise) return { ok: true, skipped: true };
    if (deltaSyncPromise) return deltaSyncPromise;

    const runDelta = async () => {
      try {
        const curCursor = eventDeltaCursorMap.get(evId) || null;
        const q = { action: 'getTimingDelta', eventId: evId };
        if (forceNoCache) {
          q.nocache = '1';
        } else {
          if (curCursor?.eventVer) q.dataVer = curCursor.eventVer;
          if (curCursor?.deltaEpoch && typeof curCursor.syncedLogCount === 'number' && curCursor.syncedLogCount >= 0) {
            q.deltaEpoch = curCursor.deltaEpoch;
            q.sinceLogCount = curCursor.syncedLogCount;
          }
          if (curCursor?.partVer) {
            q.partVer = curCursor.partVer;
          }
        }

        let res = State.authToken
          ? await C.gasPost(State.gasUrl, { ...q, authToken: State.authToken }, { timeoutMs: 8000 })
          : await C.gasGet(State.gasUrl, q, { timeoutMs: 8000 });
        if (res && !res.ok && /Unknown (POST )?action/i.test(String(res.error || ''))) {
          gasSupportsTimingDelta = false;
          return { fallback: true };
        }
        if (!res || !res.ok) return { ok: false, error: res?.error || 'delta sync failed' };

        const nextEvVer = String(res.eventVer || res.dataVer || '');
        if (nextEvVer) {
          eventDeltaCursorMap.set(evId, {
            eventVer: nextEvVer,
            deltaEpoch: String(res.deltaEpoch || curCursor?.deltaEpoch || ''),
            partVer: String(res.partVer || curCursor?.partVer || ''),
            syncedLogCount: (typeof res.totalLogsCount === 'number') ? res.totalLogsCount : (curCursor?.syncedLogCount ?? -1)
          });
        }

        State.lastCloudSyncAt = C.formatDateTime();
        if (res.notModified) {
          updateQueueBadge();
          updateNetworkBadge();
          const stampEl = $('#scLiveUpdatedStamp');
          if (stampEl) stampEl.textContent = ` ｜ 同步 ${State.lastCloudSyncAt.slice(11, 19)}`;
          return { ok: true, notModified: true };
        }

        // 1. 合併本場 TimingLogs（支援純新增增量 incremental 模式，免重傳與重比整場數千筆）
        const prevEvLogs = [];
        const othersLogs = [];
        for (const l of (State.timingLogs || [])) {
          if (String(l?.eventId || '').trim() === evId) prevEvLogs.push(l);
          else othersLogs.push(l);
        }
        const prevLogMap = new Map(prevEvLogs.map((l) => [String(l.logId || ''), l]));
        const incomingLogs = Array.isArray(res.timingLogs) ? res.timingLogs : [];
        let nextEvLogs = [];
        const changedLogs = [];
        const removedLogIds = [];

        if (res.incremental) {
          const mergedMap = new Map(prevLogMap);
          for (const l of incomingLogs) {
            const lid = String(l?.logId || '');
            if (!lid) continue;
            const prev = mergedMap.get(lid);
            if (!prev || prev.sensedTime !== l.sensedTime || prev.isValid !== l.isValid || Number(prev.lapCount || 0) !== Number(l.lapCount || 0) || (prev.note || '') !== (l.note || '')) {
              changedLogs.push(l);
            }
            mergedMap.set(lid, l);
          }
          nextEvLogs = [...mergedMap.values()];
        } else {
          nextEvLogs = [...incomingLogs];
        }

        if (State.syncQueue.length > 0) {
          const logById = new Map(nextEvLogs.map((l) => [String(l.logId || ''), l]));
          State.syncQueue.forEach((sq) => {
            if (!sq || !canPushSyncActionNow(sq.action, sq)) return;
            if (sq.action === 'addTimingLog' && sq.payload?.logId && String(sq.payload.eventId || '') === evId) {
              const lid = String(sq.payload.logId);
              if (!logById.has(lid)) {
                logById.set(lid, sq.payload);
                nextEvLogs.push(sq.payload);
              }
            } else if (sq.action === 'adjustTimingLog' && sq.payload?.log?.logId && String(sq.payload.log.eventId || '') === evId) {
              const adj = sq.payload.log;
              const lid = String(adj.logId);
              const idx = nextEvLogs.findIndex((x) => String(x.logId || '') === lid);
              if (idx >= 0) nextEvLogs[idx] = { ...nextEvLogs[idx], ...adj };
              else nextEvLogs.push(adj);
              logById.set(lid, adj);
            }
          });
        }

        if (!res.incremental) {
          const nextLogIdSet = new Set();
          for (const l of nextEvLogs) {
            const lid = String(l?.logId || '');
            if (!lid) continue;
            nextLogIdSet.add(lid);
            const prev = prevLogMap.get(lid);
            if (!prev || prev.sensedTime !== l.sensedTime || prev.isValid !== l.isValid || Number(prev.lapCount || 0) !== Number(l.lapCount || 0) || (prev.note || '') !== (l.note || '')) {
              changedLogs.push(l);
            }
          }
          for (const [lid] of prevLogMap) {
            if (!nextLogIdSet.has(lid)) removedLogIds.push(lid);
          }
        }
        State.timingLogs = [...othersLogs, ...nextEvLogs];

        // 2. 原地 patch 本場選手報到／棄賽／配號／晶片 UID 精簡狀態（若伺服器標記 participantStatesUnchanged 則直接跳過）
        let partsChanged = false;
        const changedParts = [];
        let hasUnknownNewPart = false;
        const pStates = (!res.participantStatesUnchanged && Array.isArray(res.participantStates)) ? res.participantStates : [];
        if (pStates.length > 0) {
          const pIdxById = new Map(State.participants.map((p, idx) => [String(p.participantId || ''), idx]));
          for (const ps of pStates) {
            const pid = String(ps.participantId || '');
            if (!pid) continue;
            const idx = pIdxById.get(pid);
            if (idx === undefined) {
              hasUnknownNewPart = true;
              continue;
            }
            const cur = State.participants[idx];
            let nextCfJson = cur.customFieldsJson || '';
            if (ps.dnfAt || ps.dnfNote || ps.dnfCoords) {
              const cf = C.parseJsonSafe(nextCfJson, {});
              const prevDnf = cf.dnf || {};
              if (prevDnf.dnfAt !== (ps.dnfAt || prevDnf.dnfAt) || prevDnf.dnfNote !== (ps.dnfNote || prevDnf.dnfNote) || prevDnf.dnfCoords !== (ps.dnfCoords || prevDnf.dnfCoords)) {
                cf.dnf = {
                  ...prevDnf,
                  ...(ps.dnfAt ? { dnfAt: ps.dnfAt } : {}),
                  ...(ps.dnfNote ? { dnfNote: ps.dnfNote } : {}),
                  ...(ps.dnfCoords ? { dnfCoords: ps.dnfCoords } : {})
                };
                nextCfJson = JSON.stringify(cf);
              }
            }
            const nextBib = ps.bibNumber || cur.bibNumber || '';
            const nextPay = ps.payStatus || cur.payStatus || 'UNPAID';
            const nextChk = ps.checkinStatus || cur.checkinStatus || 'pending';
            const nextRace = ps.raceStatus || cur.raceStatus || 'dns';
            const nextPen = Number(ps.penaltySeconds ?? cur.penaltySeconds ?? 0);
            const nextUid = ps.chipUid || cur.chipUid || '';
            const nextCoords = ps.dnfCoords || cur.dnfCoords || '';
            if (
              cur.bibNumber !== nextBib ||
              cur.payStatus !== nextPay ||
              cur.checkinStatus !== nextChk ||
              cur.raceStatus !== nextRace ||
              Number(cur.penaltySeconds || 0) !== nextPen ||
              (cur.chipUid || '') !== nextUid ||
              (cur.dnfCoords || '') !== nextCoords ||
              (cur.customFieldsJson || '') !== nextCfJson
            ) {
              const updatedP = {
                ...cur,
                bibNumber: nextBib,
                payStatus: nextPay,
                checkinStatus: nextChk,
                raceStatus: nextRace,
                penaltySeconds: nextPen,
                chipUid: nextUid,
                dnfCoords: nextCoords,
                customFieldsJson: nextCfJson
              };
              State.participants[idx] = updatedP;
              changedParts.push(updatedP);
              partsChanged = true;
            }
          }
        }
        if (hasUnknownNewPart) {
          // 場次有新現場報名選手尚未在本機快取中，交由完整輕量同步補齊
          eventDeltaCursorMap.delete(evId);
          return { fallback: true };
        }

        State._dataRev = (State._dataRev || 0) + 1;
        if (getZ()?.invalidateZ1Cache) getZ().invalidateZ1Cache();
        if (partsChanged) rebuildIndices();

        // 3. 優先立即更新當前戰情／執勤畫面，再延後 80ms 僅以差量 bulkPut / bulkRemove 寫入異動紀錄
        if (State.activeView === 'operator-station' && State.currentUser?.role === 'operator') {
          const opEv = State.events.find((e) => e.eventId === evId);
          if (opEv) {
            checkAndNotifyNewDnfForOperator(opEv);
            const snap = buildOpStationSnapshot(opEv, State.opLockedStation);
            renderOpLiveStatusBar(opEv, snap);
            renderOpLogs(snap);
            if (State.opLockedStation !== 'WRITER') {
              updateOpFallbackStatsOnly(opEv, State.opLockedStation, snap);
              if ($('#opManualFallbackBox')?.open) renderOpFallbackPicker(opEv, State.opLockedStation, snap);
            } else {
              renderWriterList();
            }
          }
        } else if (State.activeView === 'scores' && State.scoreSubTab === 'live') {
          if (global.TurScores?.refreshLiveFromDelta) {
            global.TurScores.refreshLiveFromDelta(AppBridge);
          } else if (global.TurScores?.renderScoresView) {
            global.TurScores.renderScoresView(AppBridge);
          }
        } else if (State.activeView === 'zone1' && State.z1ViewMode === 'detail' && getZ()?.renderZone1) {
          getZ().renderZone1(AppBridge);
        }
        updateQueueBadge();
        updateNetworkBadge();

        if (changedLogs.length || removedLogIds.length || changedParts.length) {
          setTimeout(() => {
            idbPersistChain = idbPersistChain
              .catch(() => {})
              .then(async () => {
                if (removedLogIds.length) await C.TurDB.bulkRemove('timingLogs', removedLogIds);
                if (changedLogs.length) await C.TurDB.bulkPut('timingLogs', changedLogs);
                if (changedParts.length) await C.TurDB.bulkPut('participants', changedParts);
              })
              .catch((e) => console.warn('[TUR IDB delta persist warn]', e));
          }, 80);
        }

        return { ok: true, delta: true, incremental: Boolean(res.incremental) };
      } catch (err) {
        return { ok: false, error: err?.message || String(err) };
      } finally {
        deltaSyncPromise = null;
      }
    };
    deltaSyncPromise = runDelta();
    return deltaSyncPromise;
  }

  async function syncOpTimingDelta(opts = {}) {
    return syncEventTimingDelta(State.opEventId || State.currentUser?.allowedEventId || '', opts);
  }

  let bidirSyncPromise = null;
  let idbPersistChain = Promise.resolve();

  // 步驟 3：🔄 立即雙向同步（先上傳本機異動自動去重，再以歷屆版本戳增量下載雲端最新資料）
  async function syncBidirectional(silent = false, opts = {}) {
    const forceNoCache = Boolean(opts && opts.forceNoCache);
    const pullEvenIfAuthPaused = Boolean(opts && opts.pullEvenIfAuthPaused);
    const requestLite = Boolean(opts && opts.liteMode);
    if (State.syncMode === 'offline') {
      if (silent) return;
      if (!confirm('目前為 📴 單機離線模式。\n是否切換至 🌐 雲端連線，並立即執行「🔄 雙向同步（先上傳本機異動，再下載雲端最新資料）」？')) return;
      setSyncMode('cloud', true);
    }
    if (!State.gasUrl) { if (!silent) toast('尚未設定 GAS 網址（/exec），請先至「後台管理 → 資料庫專區」設定', 'warn'); return; }
    if (!navigator.onLine) { if (!silent) toast('目前裝置無網路連線，請待恢復網路後再同步', 'warn'); return; }

    // 併發鎖：防止啟動、登入、背景定時器與手動點擊同時多條打 GAS 造成手機塞車
    if (bidirSyncPromise) {
      if (silent && !forceNoCache) return bidirSyncPromise;
      try { await bidirSyncPromise; } catch (_) {}
    }

    const runBidir = async () => {
      try {
        if (State._authExchangePromise) {
          try { await State._authExchangePromise; } catch (_) {}
        }
        const tSync0 = performance.now();
        let pushed = 0;
        if (State.syncQueue.length > 0) {
          const pushRes = await syncPushNow(true);
          if (!pushRes.ok) {
            if (pushRes.authPaused && pullEvenIfAuthPaused) {
              // 即時成績等檢視端強制刷新：即使本機有憑證過期暫停佇列，仍允許下載雲端最新戰況（不覆寫本機佇列）
            } else {
              if (!silent) {
                toast(
                  pushRes.authPaused
                    ? `🔐 登入憑證已過期，請重新登入後再同步（本機已完整保留 ${State.syncQueue.length} 筆待傳資料）`
                    : `⚠️ 上傳本機異動失敗（${pushRes.error}），已中止下載以避免覆蓋本機資料！`,
                  pushRes.authPaused ? 'warn' : 'error'
                );
                if (State.syncQueue.length > 0) openSyncQueueModal();
              }
              return;
            }
          } else {
            pushed = pushRes.uploaded || 0;
          }
        }
        const isOpDutySync = State.currentUser?.role === 'operator' && (State.activeView === 'operator-station' || (State.activeView === 'scores' && Boolean(State.warRoomLiteMode)));
        const isLiveScoresOnly = State.activeView === 'scores' && State.scoreSubTab === 'live';
        const useLiteMode = Boolean(requestLite || (isOpDutySync && silent) || (isLiveScoresOnly && forceNoCache));
        const scopedEvId = (isOpDutySync && useLiteMode && State.opEventId) ? String(State.opEventId).trim() : '';
        const needsHistoryNow = (State.activeView === 'scores' && State.scoreSubTab !== 'live') || State.activeView === 'zone1' || State.activeView === 'zone4';
        const queryParams = (silent && !forceNoCache) ? { action: 'getBootstrapData' } : { action: 'getBootstrapData', nocache: '1' };
        if (silent && !forceNoCache && lastCloudDataVer) {
          queryParams.dataVer = lastCloudDataVer;
        }
        if (scopedEvId) {
          queryParams.eventId = scopedEvId;
        }
        if (useLiteMode) {
          queryParams.lite = '1';
          queryParams.skipHistory = '1';
        } else if (isOpDutySync || (!needsHistoryNow && State.historyResults.length === 0)) {
          // 執勤作業員與首次開啟非歷屆頁面時，強制先略過 6000+ 列歷屆成績以縮短 80% 同步等待時間
          queryParams.skipHistory = '1';
        } else if (State.historyResults.length > 0 && State.historyVersion) {
          // 若本機已有歷屆資料且保存過版本戳，傳給 GAS 檢查；未異動時直接跳過 6000+ 列歷屆，速度提升 5~10 倍
          queryParams.historyVer = State.historyVersion;
        }
        // 資安防護：已登入工作人員優先改用 POST 傳遞 authToken；執勤靜默輪詢採 10 秒快逾時，避免手機弱網乾等 28 秒
        const bootstrapTimeoutMs = (silent && (isOpDutySync || useLiteMode)) ? 10000 : 28000;
        let res = State.authToken
          ? await C.gasPost(State.gasUrl, { ...queryParams, authToken: State.authToken }, { timeoutMs: bootstrapTimeoutMs })
          : await C.gasGet(State.gasUrl, queryParams, { timeoutMs: bootstrapTimeoutMs });
        if (State.authToken && res && !res.ok && /Unknown POST action/i.test(String(res.error || ''))) {
          res = await C.gasGet(State.gasUrl, { ...queryParams, token: State.authToken }, { timeoutMs: bootstrapTimeoutMs });
        }
        if (!res || !res.ok) throw new Error(res?.error || '下載雲端資料失敗');
        if (res.dataVer) lastCloudDataVer = String(res.dataVer);
        // 極速版本戳短路：雲端無任何異動時 0 次反序列化、0 次 IndexedDB 重寫直接結束
        if (res.notModified) {
          State.lastCloudSyncAt = C.formatDateTime();
          updateQueueBadge();
          updateNetworkBadge();
          const stampEl = $('#scLiveUpdatedStamp');
          if (stampEl) stampEl.textContent = ` ｜ 同步 ${State.lastCloudSyncAt.slice(11, 19)}`;
          if (!silent) {
            const sec0 = ((performance.now() - tSync0) / 1000).toFixed(1);
            toast(`⚡ 雲端已是最新狀態（${sec0}s · 秒速校驗無異動）`, 'success');
          }
          return;
        }
        let hisSkipped = Boolean(res.historySkipped || isOpDutySync || useLiteMode);
        const serverHisVer = String(res.historyVersion || '');
        const dataObj = res.data || {};
        // 僅在真的需要歷屆頁面（歷年成績／八百壯士／證書）且本機無資料時才補抓歷屆全量
        if (needsHistoryNow && !isOpDutySync && !useLiteMode && hisSkipped && State.historyResults.length === 0) {
          const hRes = await C.gasGet(State.gasUrl, { action: 'getHistoryData' }, { timeoutMs: 35000 });
          if (hRes && hRes.ok && Array.isArray(hRes.historyResults)) {
            dataObj.historyResults = hRes.historyResults;
            hisSkipped = false;
          }
        }
        await applyCloudBootstrap(dataObj, { silent, historySkipped: hisSkipped, historyVersion: serverHisVer, opLightMode: useLiteMode || (isOpDutySync && silent), scopedEventId: scopedEvId });
        updateQueueBadge();
        updateNetworkBadge();
        const sec = ((performance.now() - tSync0) / 1000).toFixed(1);
        if (!silent) {
          const remainCnt = State.syncQueue.length;
          if (remainCnt > 0) {
            toast(`⚠️ 已更新雲端資料（${sec}s），但本機仍有 ${remainCnt} 筆待傳項目未能上傳，請檢視明細`, 'warn');
            openSyncQueueModal();
          } else {
            toast(`🔄 雙向同步完成（${sec}s${useLiteMode ? ' · 輕量極速' : (hisSkipped ? ' · 極速增量' : '')}）！${pushed ? `已上傳 ${pushed} 筆，` : ''}已載入最新 ${State.events.length} 場賽事、${State.participants.length} 位選手`, 'success');
          }
        }
      } catch (err) {
        updateQueueBadge();
        if (!silent) toast(`雙向同步失敗：${err.message}`, 'error');
        else console.warn('[TUR AutoSync skipped]', err.message);
      } finally {
        bidirSyncPromise = null;
      }
    };

    bidirSyncPromise = runBidir();
    return bidirSyncPromise;
  }

  // 向下相容別名
  async function syncPullFromGas(silent = false) {
    return syncBidirectional(silent);
  }

  // 步驟 4A（進階單向）：⬇️ 僅拉取雲端（新手機抓全量資料，不推送本機佇列）
  async function syncPullOnlyFromCloud() {
    if (!State.gasUrl) return toast('尚未設定 GAS 網址（/exec）', 'warn');
    if (!navigator.onLine) return toast('目前無網路連線，無法拉取雲端資料', 'warn');
    const pending = State.syncQueue.length;
    const msg = pending > 0
      ? `⚠️ 確定執行「⬇️ 僅拉取雲端」？\n\n本機目前尚有 ${pending} 筆未上傳異動，執行此操作將「捨棄這 ${pending} 筆待傳資料」並以雲端全量資料覆寫本機！`
      : '確定執行「⬇️ 僅拉取雲端」？\n\n將直接下載雲端 Google 試算表最新全量資料覆寫本機資料庫（適合新手機初次同步）。';
    if (!confirm(msg)) return;
    try {
      toast('⬇️ 正在從雲端抓取全量資料...', 'info');
      const pullParams = { action: 'getBootstrapData', nocache: '1' };
      let res = State.authToken
        ? await C.gasPost(State.gasUrl, { ...pullParams, authToken: State.authToken }, { timeoutMs: 35000 })
        : await C.gasGet(State.gasUrl, pullParams, { timeoutMs: 35000 });
      if (State.authToken && res && !res.ok && /Unknown POST action/i.test(String(res.error || ''))) {
        res = await C.gasGet(State.gasUrl, { ...pullParams, token: State.authToken }, { timeoutMs: 35000 });
      }
      if (!res || !res.ok) throw new Error(res?.error || '拉取失敗');
      State.syncQueue = [];
      await C.TurDB.clear('syncQueue');
      await applyCloudBootstrap(res.data || {}, { silent: false, historySkipped: false, historyVersion: String(res.historyVersion || '') });
      updateNetworkBadge();
      toast(`⬇️ 僅拉取雲端完成！已覆寫載入 ${State.events.length} 場活動、${State.participants.length} 位選手、${State.timingLogs.length} 筆計時紀錄`, 'success');
    } catch (err) {
      toast(`拉取失敗：${err.message}`, 'error');
    }
  }

  // 步驟 4B（進階單向）：📤 強制推送本機設定至雲端（推送全 9 張資料表覆寫雲端）
  async function syncForcePushAllToCloud() {
    if (State.currentUser?.role !== 'super_admin') return toast('⛔ 僅管理員可執行強制推送至雲端', 'error');
    if (!State.gasUrl) return toast('尚未設定 GAS 網址（/exec）', 'warn');
    if (!navigator.onLine) return toast('目前無網路連線，無法推送至雲端', 'warn');
    const pw = prompt(`🔐 二次密碼驗證：\n執行「強制推送本機覆寫雲端」前，請輸入管理員（${State.currentUser.username}）密碼：`);
    if (pw === null) return toast('已取消強制推送', 'info');
    if (String(pw).trim() !== String(State.currentUser.passwordHash || '')) return toast('❌ 二次密碼驗證失敗，已中止操作', 'error');
    const word = prompt(
      `⚠️ 高風險單向覆寫操作（步驟 2/2）！即將把「本機全部 9 張資料表」強制覆寫上傳至雲端 Google 試算表：\n` +
      `• GlobalConfig (${State.globalConfig.length})、Users (${State.users.length})、Members (${(State.members || []).length})\n` +
      `• Events (${State.events.length})、Categories (${State.categories.length})、Stations (${State.stations.length})\n` +
      `• Participants (${State.participants.length})、TimingLogs (${State.timingLogs.length})、HistoryResults (${State.historyResults.length})\n\n` +
      `適用於剛用 JSON 還原備份後要整機覆蓋雲端。確定執行請輸入大寫 PUSH：`
    );
    if (word !== 'PUSH') return toast('輸入不符，已取消強制推送', 'info');

    const pairs = [
      ['GlobalConfig', State.globalConfig],
      ['Users', State.users],
      ['Members', State.members || []],
      ['Announcements', State.announcements || []],
      ['Events', State.events],
      ['Categories', State.categories],
      ['Stations', State.stations],
      ['Participants', State.participants],
      ['TimingLogs', State.timingLogs],
      ['HistoryResults', State.historyResults]
    ];
    let okCnt = 0;
    let totalRows = 0;
    let payuniMissingEvents = [];
    toast(`📤 正在強制推送本機全 ${pairs.length} 張資料表至雲端試算表...`, 'info');
    try {
      for (const [sheetName, rows] of pairs) {
        const res = await C.gasPost(State.gasUrl, {
          action: 'adminBatchUpdateSheet',
          sheetName,
          rows: rows || [],
          mode: 'replace'
        });
        if (!res || !res.ok) throw new Error(`${sheetName} 寫入失敗：${res?.error || '未知錯誤'}`);
        if (sheetName === 'Events' && Array.isArray(res.payuniMissingEvents)) {
          payuniMissingEvents = res.payuniMissingEvents;
        }
        okCnt++;
        totalRows += Number(res.updatedRows || 0);
      }
      if (payuniMissingEvents.length > 0) {
        const missingIds = new Set(payuniMissingEvents.map((m) => String(m.eventId || '').trim()));
        for (const evItem of State.events) {
          if (missingIds.has(String(evItem.eventId || '').trim())) {
            evItem.payuniConfigured = false;
            await C.TurDB.put('events', evItem);
          }
        }
      }
      State.syncQueue = [];
      await C.TurDB.clear('syncQueue');
      updateNetworkBadge();
      renderAll();
      toast(`📤 強制推送完成！已覆寫雲端全部 ${okCnt}/${pairs.length} 張表（共 ${totalRows} 列）`, 'success');
      if (payuniMissingEvents.length > 0) {
        const listTxt = payuniMissingEvents.map((m) => `• ${m.nameZh || m.eventId} (${m.eventId}${m.ownerUsername ? `｜承辦：${m.ownerUsername}` : ''})`).join('\n');
        alert(`⚠️ 雲端金鑰校驗提醒\n\n以下 ${payuniMissingEvents.length} 場統一金流活動在雲端 EventPayuniSecrets 查無有效金鑰，系統已自動將其 payuniConfigured 重置為 false：\n\n${listTxt}\n\n請通知各承辦人前往「專區 1 → 階段 1」重新輸入 HashKey / HashIV 後再開放收款。`);
      }
    } catch (err) {
      toast(`強制推送中斷（已完成 ${okCnt}/${pairs.length} 表）：${err.message}`, 'error');
    }
  }

  function buildConfigJsContent() {
    const safeUrl = JSON.stringify(String(State.gasUrl || '').trim());
    const mode = JSON.stringify(State.syncMode === 'offline' ? 'offline' : 'cloud');
    const m = getMapSettings();
    const safeVer = JSON.stringify(C.APP_VERSION || 'v8.0.23');
    return [
      '/**',
      ' * 跑管家｜TUR 台灣超級跑者 路跑賽事管理系統 雲端連線設定檔 (config.js)',
      ` * 產生時間：${C.formatDateTime()}`,
      ' */',
      'window.TUR_CONFIG = {',
      `  gasUrl: ${safeUrl},`,
      `  defaultSyncMode: ${mode},`,
      `  enableLiveMap: ${m.enableLiveMap ? 'true' : 'false'},`,
      `  mapProvider: "osm",`,
      `  mapPollSeconds: ${Number(m.mapPollSeconds) || 30},`,
      `  version: ${safeVer}`,
      '};',
      ''
    ].join('\n');
  }

  /* --------------------------------------------------------------------------
   * Bib Assignment Engine（方式 A：補缺配號 ＋ 方式 B：全組重整連號 ＋ 最終配號確認鎖定）
   * -------------------------------------------------------------------------- */
  async function autoAssignBibsForEvent(eventId, specificPids = null) {
    const cats = State.categories.filter((c) => c.eventId === eventId);
    const evParts = State.participants.filter((p) => p.eventId === eventId);
    const used = new Set(evParts.map((p) => String(p.bibNumber || '').toUpperCase()).filter(Boolean));
    let count = 0;
    const changedParts = [];

    for (const cat of cats) {
      const prefix = String(cat.bibPrefix || 'R').toUpperCase();
      const startStr = String(cat.bibStartNum || '001');
      const width = Math.max(3, startStr.length);
      const parsedStart = parseInt(startStr, 10);
      let num = isNaN(parsedStart) ? 1 : parsedStart;
      const targets = evParts.filter((p) =>
        p.catId === cat.catId &&
        String(p.payStatus).toUpperCase() === 'PAID' &&
        !p.bibNumber &&
        (!specificPids || specificPids.includes(p.participantId))
      );
      for (const p of targets) {
        let bib = `${prefix}${String(num).padStart(width, '0')}`;
        while (used.has(bib)) { num++; bib = `${prefix}${String(num).padStart(width, '0')}`; }
        used.add(bib);
        p.bibNumber = bib;
        num++; count++;
        changedParts.push(p);
      }
    }
    if (changedParts.length) {
      await C.TurDB.bulkPut('participants', changedParts);
      for (const p of changedParts) {
        await enqueueSync('updateParticipant', { participantId: p.participantId, bibNumber: p.bibNumber }, false);
      }
      if (isCloudSyncEnabled()) syncPushNow(true);
    }
    rebuildIndices(eventId);
    renderAll();
    if (!specificPids) {
      toast(count ? `🏷️ 補缺配號完成！新配發 ${count} 組號碼布（既有號碼維持不變）` : '目前所有已繳費選手皆已配號', count ? 'success' : 'info');
    }
    return count;
  }

  // 方式 B：全組重新連號（已寫晶片 UID 者防呆鎖定原號碼布，其餘已繳費選手連續重排）
  async function reassignAllBibsForEvent(eventId) {
    const ev = State.events.find((e) => e.eventId === eventId);
    if (!ev) return { ok: false };
    const evParts = State.participants.filter((p) => p.eventId === eventId);
    const paidParts = evParts.filter((p) => String(p.payStatus).toUpperCase() === 'PAID');
    if (!paidParts.length) {
      toast('本場尚無已繳費選手可配號', 'warn');
      return { ok: false };
    }
    const hasRealChip = (p) => Boolean(C.normalizeChipUid(p.chipUid)) && Boolean(String(p.bibNumber || '').trim());
    const lockedChipParts = paidParts.filter(hasRealChip);
    const movableParts = paidParts.filter((p) => !hasRealChip(p));
    if (!movableParts.length) {
      toast(`🔒 所有已繳費選手（${lockedChipParts.length} 人）均已寫入晶片 UID，號碼布全部防呆鎖定！`, 'warn');
      return { ok: false, reason: 'all_chip_locked' };
    }
    if (!confirm(
      `⚠️ 確定要執行「🔢 全組重新連號」嗎？\n\n` +
      `• 已繳費總計：${paidParts.length} 人\n` +
      `• 已寫晶片防呆鎖定：${lockedChipParts.length} 人（原號碼布將嚴格保留不變動）\n` +
      `• 將重新連號：${movableParts.length} 人（自動跳過已寫卡號碼布，連續編排不撞號）`
    )) return { ok: false };

    const cats = State.categories.filter((c) => c.eventId === eventId);
    const used = new Set(lockedChipParts.map((p) => String(p.bibNumber).toUpperCase()));
    let count = 0;
    const changedParts = [];

    for (const cat of cats) {
      const prefix = String(cat.bibPrefix || 'R').toUpperCase();
      const startStr = String(cat.bibStartNum || '001');
      const width = Math.max(3, startStr.length);
      const parsedStart = parseInt(startStr, 10);
      let num = isNaN(parsedStart) ? 1 : parsedStart;
      const catMovable = movableParts
        .filter((p) => p.catId === cat.catId)
        .sort((a, b) => {
          const ga = String(a.groupCode || 'ZZZZ');
          const gb = String(b.groupCode || 'ZZZZ');
          if (ga !== gb) return ga.localeCompare(gb);
          return String(a.createdAt || a.participantId).localeCompare(String(b.createdAt || b.participantId));
        });
      for (const p of catMovable) {
        let bib = `${prefix}${String(num).padStart(width, '0')}`;
        while (used.has(bib)) { num++; bib = `${prefix}${String(num).padStart(width, '0')}`; }
        used.add(bib);
        num++;
        if (p.bibNumber !== bib) {
          p.bibNumber = bib;
          changedParts.push(p);
        }
        count++;
      }
    }
    if (changedParts.length) {
      await C.TurDB.bulkPut('participants', changedParts);
      for (const p of changedParts) {
        await enqueueSync('updateParticipant', { participantId: p.participantId, bibNumber: p.bibNumber }, false);
      }
      if (isCloudSyncEnabled()) syncPushNow(true);
    }
    rebuildIndices(eventId);
    renderAll();
    toast(`🔢 全組重新連號完成！已重排 ${count} 位未寫卡選手${lockedChipParts.length ? `（已鎖定保留 ${lockedChipParts.length} 位已寫晶片選手號碼布）` : ''}`, 'success');
    return { ok: true, count, lockedCount: lockedChipParts.length };
  }

  // 最終配號確認與鎖定：自動截止報名 (closed) + bibConfirmed = true → 開放晶片計時與即時賽事
  async function confirmFinalBibsForEvent(eventId) {
    const ev = State.events.find((e) => e.eventId === eventId);
    if (!ev) return;
    if (ev.status === 'finished') return toast('本活動已結案封存', 'info');
    const evParts = State.participants.filter((p) => p.eventId === eventId);
    const paidParts = evParts.filter((p) => String(p.payStatus).toUpperCase() === 'PAID');
    const unpaidParts = evParts.filter((p) => ['UNPAID', 'PENDING_PAY'].includes(String(p.payStatus).toUpperCase()));
    if (!paidParts.length) return toast('⚠️ 本場尚無任何已繳費選手，無法完成最終配號確認', 'error');

    const missingBib = paidParts.filter((p) => !String(p.bibNumber || '').trim()).length;
    const msg = `✅ 確定要「確認完成最終配號」嗎？\n\n` +
      `• 已繳費正式出賽：${paidParts.length} 人${missingBib ? `（將自動補配尚未配號的 ${missingBib} 人）` : '（100% 皆已配號）'}\n` +
      (unpaidParts.length ? `• 尚有未繳費：${unpaidParts.length} 人（將不會出現在即時賽事與晶片名單）\n` : '') +
      `• 確認後系統將：\n` +
      `  1. 自動將活動改為「已截止報名」並鎖定選手改組\n` +
      `  • 正式開放「📡 晶片計時」選取本活動進行寫卡與感應\n` +
      `  • 正式於「🏆 成績查詢 → 即時成績」公開顯示本場正式出賽名單`;
    if (!confirm(msg)) return;

    if (missingBib > 0) {
      await autoAssignBibsForEvent(eventId, paidParts.filter((p) => !p.bibNumber).map((p) => p.participantId));
    }
    const bibSet = new Set();
    for (const p of paidParts) {
      const b = String(p.bibNumber || '').toUpperCase();
      if (!b) return toast(`⚠️ 選手「${p.name}」仍缺少號碼布，無法鎖定`, 'error');
      if (bibSet.has(b)) return toast(`⚠️ 發現重複號碼布「${b}」，請修正後再確認配號！`, 'error');
      bibSet.add(b);
    }

    const sc = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
    sc.bibConfirmed = true;
    sc.bibConfirmedAt = C.formatDateTime();
    sc.bibConfirmedBy = State.currentUser?.displayName || State.currentUser?.username || 'admin';
    ev.formSchemaJson = JSON.stringify(sc);
    ev.status = 'closed';
    await C.TurDB.put('events', ev);
    await enqueueSync('saveEvent', { event: ev });
    rebuildIndices(eventId);
    renderAll();
    toast(`✅ 「${ev.nameZh}」已完成最終配號確認（${paidParts.length} 人）！已截止報名並正式開放「晶片計時」與「即時賽事」！`, 'success');
  }

  async function unlockBibConfirmation(eventId) {
    const ev = State.events.find((e) => e.eventId === eventId);
    if (!ev || ev.status === 'finished') return;
    if (!confirm(`🔓 確定要「臨時解鎖補登」嗎？\n\n解鎖後可進行臨時補繳核帳或補配號（既有已配號碼與已寫入晶片不會變動）；若目前仍在報名截止期限內，前台大廳亦會同步恢復「報名中」狀態。\n補登完成後請記得再按一次「✅ 確認完成最終配號」！`)) return;
    const sc = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
    sc.bibConfirmed = false;
    ev.formSchemaJson = JSON.stringify(sc);
    const todayStr = C.getTodayDateStr();
    const re = C.normalizeExcelDate(ev.regEnd);
    const restoredOpen = !re || todayStr <= re;
    if (restoredOpen) ev.status = 'open';
    await C.TurDB.put('events', ev);
    await enqueueSync('saveEvent', { event: ev });
    renderAll();
    toast(restoredOpen
      ? '🔓 已臨時解鎖配號，且仍在報名期限內，前台大廳已立即恢復「報名中」狀態！'
      : '🔓 已臨時解鎖配號，補登核帳後請再次按「確認完成最終配號」', 'warn');
  }

  function getChipReadyEvents() {
    const now = new Date();
    return State.events
      .map((e) => ({ ev: e, st: C.evaluateChipEventStatus(e, { participants: State.participants, categories: State.categories, now }) }))
      .filter((x) => x.st.eligibleForCheckin)
      .sort((a, b) => {
        if (a.st.raceStarted !== b.st.raceStarted) return a.st.raceStarted ? -1 : 1;
        return String(a.ev.raceStart || '9999').localeCompare(String(b.ev.raceStart || '9999'));
      })
      .map((x) => x.ev);
  }

  /* --------------------------------------------------------------------------
   * Hub-and-Spoke Navigation：首頁四大區塊大廳 → 單區專注作業 → 回首頁
   * -------------------------------------------------------------------------- */
  function getPillarForView(viewId) {
    if (viewId === 'portal-home') return 'portal';
    if (viewId === 'guide') return 'guide';
    if (['public-home', 'public-register', 'reg-confirm', 'public-multi', 'public-lookup', 'public-group-hub', 'host-ops'].includes(viewId)) return 'register';
    if (viewId === 'scores') return 'scores';
    if (viewId === 'runner-zone') return 'runner';
    if (viewId === 'operator-station') return 'timing';
    return 'admin';
  }

  function stopHeroCarousel() {}

  function goPortalHome() {
    if (State.currentUser?.role === 'operator') {
      toast('🔒 目前為作業人員執勤中，請先按右上角「🚪 登出」結束執勤再返回首頁', 'warn');
      return;
    }
    if (location.hash) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
    }
    switchView('portal-home');
  }

  function renderPortalHome() {
    stopHeroCarousel();
    const box = $('#view-portal-home');
    if (!box) return;
    const u = State.currentUser;
    const isAdminOrOrg = u && (u.role === 'super_admin' || u.role === 'organizer');
    const adminTag = u.role === 'super_admin'
      ? `🛡️ 管理員：${u.displayName}`
      : (u.role === 'organizer' ? `👤 承辦人：${u.displayName}` : '');
    const NEWS_PAGE_SIZE = 20;
    const buildPortalNewsBoardInnerHtml = (sortedAll, descNow) => {
      const tPages = Math.max(1, Math.ceil(sortedAll.length / NEWS_PAGE_SIZE));
      if (!State.portalNewsPage || State.portalNewsPage < 1) State.portalNewsPage = 1;
      if (State.portalNewsPage > tPages) State.portalNewsPage = tPages;
      const sIdx = (State.portalNewsPage - 1) * NEWS_PAGE_SIZE;
      const pItems = sortedAll.slice(sIdx, sIdx + NEWS_PAGE_SIZE);
      const pagerHtml = (() => {
        if (sortedAll.length <= NEWS_PAGE_SIZE) return '';
        const cur = State.portalNewsPage;
        const ps = [];
        for (let p = 1; p <= tPages; p++) {
          if (p === 1 || p === tPages || Math.abs(p - cur) <= 2) ps.push(p);
          else if (ps[ps.length - 1] !== '...') ps.push('...');
        }
        const rEnd = Math.min(sIdx + pItems.length, sortedAll.length);
        return `
          <div class="px-3 sm:px-4 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span class="mono text-slate-500">顯示第 ${sIdx + 1}–${rEnd} 則（共 ${sortedAll.length} 則 · 每頁 ${NEWS_PAGE_SIZE} 則）</span>
            <div class="flex flex-wrap items-center gap-1">
              <button type="button" data-news-page="${cur - 1}" ${cur <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold disabled:opacity-40">◀ 上一頁</button>
              ${ps.map((p) => (p === '...'
                ? '<span class="px-1.5 text-slate-400">…</span>'
                : `<button type="button" data-news-page="${p}" class="px-2.5 py-1 rounded-lg mono font-bold border ${p === cur ? 'bg-slate-900 text-amber-300 border-slate-900' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'}">${p}</button>`
              )).join('')}
              <button type="button" data-news-page="${cur + 1}" ${cur >= tPages ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold disabled:opacity-40">下一頁 ▶</button>
            </div>
          </div>`;
      })();

      return `
        <div class="px-3 py-1.5 sm:px-4 sm:py-2.5 bg-gradient-to-r from-slate-900 via-slate-800 to-sky-950 text-white flex flex-wrap items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 sm:gap-2">
            <span class="font-black text-xs sm:text-base tracking-wide">📢 最新公告</span>
            <span class="px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[10px] sm:text-[11px] font-black">${sortedAll.length} 則</span>
          </div>
          <div class="flex items-center gap-1.5 text-[10px] sm:text-[11px]">
            <button type="button" id="btnPortalNewsSort" class="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-sky-100 font-bold transition">
              📅 ${descNow ? '新→舊 ↓' : '舊→新 ↑'}
            </button>
            ${isAdminOrOrg ? '<button type="button" id="btnPortalNewsManage" class="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black transition">✏️ 發布 / 管理</button>' : ''}
          </div>
        </div>
        ${pItems.length ? `
          <div class="divide-y divide-slate-200/80">
            ${pItems.map((item, idx) => {
              const isLastViewed = State.portalNewsExpandedId === item.newsId;
              const isPinned = C.isAnnouncementPinned(item);
              const fullDate = String(item.publishDate || '').slice(0, 10);
              const mdMatch = fullDate.match(/^\d{4}-(\d{2})-(\d{2})$/);
              const shortMd = mdMatch ? `${mdMatch[1]}/${mdMatch[2]}` : fullDate.slice(5, 10).replace('-', '/');
              const rowBg = isLastViewed
                ? 'tur-news-row-viewed'
                : (isPinned
                  ? 'tur-news-row-pinned'
                  : (idx % 2 === 1 ? 'tur-news-row-alt' : 'tur-news-row-base'));
              return `
                <button type="button" data-news-toggle="${C.escapeHtml(item.newsId)}" class="w-full text-left px-3 sm:px-4 py-2.5 flex items-center gap-2 cursor-pointer hover:bg-sky-50/80 active:bg-sky-100/70 transition ${rowBg}">
                  ${isPinned ? '<span class="shrink-0 text-xs leading-none" title="置頂公告">📌</span>' : ''}
                  <span class="mono text-[11px] sm:text-xs font-bold text-slate-500 shrink-0 w-10">${C.escapeHtml(shortMd || '--/--')}</span>
                  <span class="tur-news-single-title flex-1 min-w-0 text-xs sm:text-sm font-bold text-slate-900">${C.escapeHtml(item.title || '')}</span>
                  <span class="shrink-0 text-[11px] font-black px-2 py-0.5 rounded-md ${isLastViewed ? 'bg-sky-600 text-white' : 'bg-slate-100 text-sky-700'}">${isLastViewed ? '剛看過' : '查看 ▸'}</span>
                </button>`;
            }).join('')}
          </div>
          ${pagerHtml}
        ` : '<div class="px-4 py-4 text-center text-xs text-slate-400">目前暫無有效期限內之最新公告</div>'}`;
    };
    const todayStr = C.getTodayDateStr();
    const activeNews = C.getActiveAnnouncements(State.announcements || [], todayStr, State.portalNewsSort || 'desc');
    const isDescSort = (State.portalNewsSort || 'desc') !== 'asc';

    const heroHost = $('#topHeroBannerHost');
    if (heroHost) {
      heroHost.innerHTML = `
        <!-- 風格 A：置頂扁平靜態計時意象橫幅（等高線里程尺，僅首頁顯示） -->
        <div id="portalHeroCarousel" class="tur-hero-banner">
          <img src="assets/hero-banner.jpg" fetchpriority="high" decoding="async" alt="跑管家精準計時與賽道等高線" class="tur-hero-bg" onerror="this.style.display='none'" />
          <div class="tur-hero-scrim" aria-hidden="true"></div>
          <div class="tur-hero-inner">
            <div class="tur-hero-brand">
              <img src="assets/tur-logo-official-sm.png" decoding="async" onerror="this.onerror=null;this.src='assets/tur-logo-official.png'" alt="TUR 台灣超級跑者" class="tur-hero-logo" />
              <div class="tur-hero-titles">
                <div class="tur-hero-title-row">
                  <h1 class="tur-hero-h1">跑管家</h1>
                  <span class="tur-hero-org">TUR 台灣超級跑者</span>
                </div>
                <div class="tur-hero-sub">路跑賽事管理與精準晶片計時系統</div>
              </div>
            </div>
            ${isAdminOrOrg ? `<span class="tur-hero-admin">${C.escapeHtml(adminTag)}</span>` : ''}
          </div>
        </div>`;
    }

    box.innerHTML = `
      <div class="max-w-4xl mx-auto space-y-2 sm:space-y-3.5 py-0.5 sm:py-1">
        <!-- 六宮格深藍 HUD 動感主入口（桌機 3×2 對稱、手機 2×3 零增高，固定像素圖示與內距防止 A+/A++ 截斷） -->
        <div class="grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3">
          <!-- 活動報名 -->
          <button type="button" data-enter-pillar="register" class="portal-card group rounded-xl sm:rounded-2xl px-[10px] py-[10px] md:px-[14px] md:py-[14px] flex items-center justify-center gap-[6px] sm:gap-[10px] text-center cursor-pointer">
            <div class="hud-grid absolute inset-0 opacity-45 pointer-events-none"></div>
            <div class="absolute inset-y-0 left-0 w-1 pointer-events-none" style="background:#f97316;box-shadow:0 0 12px #f97316;"></div>
            <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 360 90" preserveAspectRatio="none">
              <path d="M10 22 L10 6 L56 6" fill="none" stroke="#f97316" stroke-opacity="0.78" stroke-width="1.8"/>
              <path d="M350 68 L350 84 L290 84" fill="none" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.6"/>
            </svg>
            <div class="relative z-10 flex items-center justify-center gap-[8px] md:gap-[12px] min-w-0">
              <svg viewBox="0 0 76 64" class="icon-motion w-[32px] h-[28px] sm:w-[40px] sm:h-[36px] lg:w-[48px] lg:h-[42px] shrink-0">
                <defs>
                  <linearGradient id="portalTkGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#fde047"/>
                    <stop offset="50%" stop-color="#f97316"/>
                    <stop offset="100%" stop-color="#ec4899"/>
                  </linearGradient>
                </defs>
                <g stroke-linecap="round">
                  <line x1="2" y1="22" x2="18" y2="22" stroke="#38bdf8" stroke-width="2.2" opacity="0.85"/>
                  <line x1="6" y1="32" x2="21" y2="32" stroke="#f97316" stroke-width="2.6"/>
                  <line x1="3" y1="42" x2="16" y2="42" stroke="#fbbf24" stroke-width="2" opacity="0.75"/>
                </g>
                <g transform="translate(10,4) skewX(-12) rotate(-8 28 28)">
                  <path d="M8 14 a3 3 0 0 1 3-3 h40 a3 3 0 0 1 3 3 v6 a5 5 0 0 0 0 10 v6 a3 3 0 0 1 -3 3 h-40 a3 3 0 0 1 -3-3 v-6 a5 5 0 0 0 0-10 z" fill="url(#portalTkGrad)"/>
                  <polygon points="10,12 30,12 22,38 10,38" fill="#ffffff" opacity="0.18"/>
                  <line x1="23" y1="13" x2="23" y2="37" stroke="#fff" stroke-opacity="0.6" stroke-width="1.6" stroke-dasharray="3 3"/>
                  <path d="M30 25 l4 4 l10-10" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
                </g>
                <circle cx="59" cy="46" r="9.5" fill="#f97316" stroke="#38bdf8" stroke-width="2"/>
                <path d="M55 46 l2.8 2.8 l5.2-5.8" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
                <polygon points="64,8 66,13 71,15 66,17 64,22 62,17 57,15 62,13" fill="#fbbf24"/>
              </svg>
              <div class="portal-card-title font-black text-white group-hover:text-amber-200 leading-tight tracking-normal sm:tracking-wide transition whitespace-nowrap">活動報名</div>
            </div>
            <span class="hidden sm:inline portal-card-arrow z-10 text-sky-400/75 group-hover:text-amber-300 font-black text-base lg:text-lg transition">›</span>
          </button>

          <!-- 成績查詢 -->
          <button type="button" data-enter-pillar="scores" class="portal-card group rounded-xl sm:rounded-2xl px-[10px] py-[10px] md:px-[14px] md:py-[14px] flex items-center justify-center gap-[6px] sm:gap-[10px] text-center cursor-pointer">
            <div class="hud-grid absolute inset-0 opacity-45 pointer-events-none"></div>
            <div class="absolute inset-y-0 left-0 w-1 pointer-events-none" style="background:#10b981;box-shadow:0 0 12px #10b981;"></div>
            <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 360 90" preserveAspectRatio="none">
              <path d="M10 22 L10 6 L56 6" fill="none" stroke="#10b981" stroke-opacity="0.78" stroke-width="1.8"/>
              <path d="M350 68 L350 84 L290 84" fill="none" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.6"/>
            </svg>
            <div class="relative z-10 flex items-center justify-center gap-[8px] md:gap-[12px] min-w-0">
              <svg viewBox="0 0 76 64" class="icon-motion w-[32px] h-[28px] sm:w-[40px] sm:h-[36px] lg:w-[48px] lg:h-[42px] shrink-0">
                <defs>
                  <linearGradient id="portalCupGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#4ade80"/>
                    <stop offset="55%" stop-color="#10b981"/>
                    <stop offset="100%" stop-color="#06b6d4"/>
                  </linearGradient>
                </defs>
                <line x1="3" y1="20" x2="17" y2="20" stroke="#34d399" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
                <line x1="6" y1="30" x2="16" y2="30" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
                <g transform="translate(8,2) skewX(-8)">
                  <path d="M16 10 h26 v14 c0 8-5.5 14-13 14 s-13-6-13-14 z" fill="url(#portalCupGrad)"/>
                  <polygon points="16,10 29,10 24,36 16,24" fill="#ffffff" opacity="0.22"/>
                  <path d="M16 14 h-6 c0 8 3 12 7 13" fill="none" stroke="#34d399" stroke-width="3" stroke-linecap="round"/>
                  <path d="M42 14 h6 c0 8-3 12-7 13" fill="none" stroke="#06b6d4" stroke-width="3" stroke-linecap="round"/>
                  <rect x="26" y="37" width="6" height="8" fill="#059669"/>
                  <rect x="19" y="45" width="20" height="5" rx="2.2" fill="#065f46"/>
                  <polygon points="29,15 31,20 36,20.4 32,23.5 33.4,28.2 29,25.5 24.6,28.2 26,23.5 22,20.4 27,20" fill="#fef08a"/>
                </g>
                <circle cx="55" cy="41" r="10.5" fill="#0b2545" stroke="#38bdf8" stroke-width="2.6"/>
                <path d="M55 35 v6 l4 2.5" fill="none" stroke="#fbbf24" stroke-width="2.3" stroke-linecap="round"/>
                <line x1="62.5" y1="48.5" x2="70" y2="56" stroke="#38bdf8" stroke-width="3.8" stroke-linecap="round"/>
              </svg>
              <div class="portal-card-title font-black text-white group-hover:text-emerald-200 leading-tight tracking-normal sm:tracking-wide transition whitespace-nowrap">成績查詢</div>
            </div>
            <span class="hidden sm:inline portal-card-arrow z-10 text-sky-400/75 group-hover:text-amber-300 font-black text-base lg:text-lg transition">›</span>
          </button>

          <!-- 🏃 選手專區（獨立入口：自助寫卡報到、查晶片、棄賽回報、申請降組） -->
          <button type="button" data-enter-pillar="runner" class="portal-card group rounded-xl sm:rounded-2xl px-[10px] py-[10px] md:px-[14px] md:py-[14px] flex items-center justify-center gap-[6px] sm:gap-[10px] text-center cursor-pointer">
            <div class="hud-grid absolute inset-0 opacity-45 pointer-events-none"></div>
            <div class="absolute inset-y-0 left-0 w-1 pointer-events-none" style="background:#22c55e;box-shadow:0 0 12px #22c55e;"></div>
            <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 360 90" preserveAspectRatio="none">
              <path d="M10 22 L10 6 L56 6" fill="none" stroke="#22c55e" stroke-opacity="0.78" stroke-width="1.8"/>
              <path d="M350 68 L350 84 L290 84" fill="none" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.6"/>
            </svg>
            <div class="relative z-10 flex items-center justify-center gap-[8px] md:gap-[12px] min-w-0">
              <div class="icon-motion w-[32px] h-[28px] sm:w-[40px] sm:h-[36px] lg:w-[48px] lg:h-[42px] shrink-0 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-[18px] sm:text-[22px] lg:text-[26px] leading-none">🏃</div>
              <div class="portal-card-title font-black text-white group-hover:text-emerald-200 leading-tight tracking-normal sm:tracking-wide transition whitespace-nowrap">選手專區</div>
            </div>
            <span class="hidden sm:inline portal-card-arrow z-10 text-sky-400/75 group-hover:text-amber-300 font-black text-base lg:text-lg transition">›</span>
          </button>

          <!-- 📡 站點執勤 -->
          <button type="button" data-enter-pillar="timing" class="portal-card group rounded-xl sm:rounded-2xl px-[10px] py-[10px] md:px-[14px] md:py-[14px] flex items-center justify-center gap-[6px] sm:gap-[10px] text-center cursor-pointer">
            <div class="hud-grid absolute inset-0 opacity-45 pointer-events-none"></div>
            <div class="absolute inset-y-0 left-0 w-1 pointer-events-none" style="background:#38bdf8;box-shadow:0 0 12px #38bdf8;"></div>
            <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 360 90" preserveAspectRatio="none">
              <path d="M10 22 L10 6 L56 6" fill="none" stroke="#38bdf8" stroke-opacity="0.78" stroke-width="1.8"/>
              <path d="M350 68 L350 84 L290 84" fill="none" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.6"/>
            </svg>
            <div class="relative z-10 flex items-center justify-center gap-[8px] md:gap-[12px] min-w-0">
              <svg viewBox="0 0 76 64" class="icon-motion w-[32px] h-[28px] sm:w-[40px] sm:h-[36px] lg:w-[48px] lg:h-[42px] shrink-0">
                <defs>
                  <linearGradient id="portalWatchGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#38bdf8"/>
                    <stop offset="100%" stop-color="#2563eb"/>
                  </linearGradient>
                </defs>
                <line x1="2" y1="26" x2="14" y2="26" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
                <line x1="5" y1="36" x2="15" y2="36" stroke="#f97316" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M16 18 v-8 h8 M16 48 v8 h8 M54 56 h-8" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                <g transform="skewX(-7) translate(6,0)">
                  <rect x="26" y="7" width="12" height="4.5" rx="2" fill="#f97316"/>
                  <rect x="30" y="11" width="4" height="4" fill="#38bdf8"/>
                  <circle cx="32" cy="34" r="16.5" fill="#081f3b" stroke="url(#portalWatchGrad)" stroke-width="3.2"/>
                  <path d="M32 18 a16 16 0 0 1 16 16 h-16 z" fill="#38bdf8" opacity="0.28"/>
                  <line x1="32" y1="34" x2="32" y2="22" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
                  <line x1="32" y1="34" x2="41" y2="38" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round"/>
                  <circle cx="32" cy="34" r="2.8" fill="#f97316"/>
                </g>
                <path d="M56 17 a10 10 0 0 1 0 16" fill="none" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round"/>
                <path d="M62 12 a16 16 0 0 1 0 26" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M68 8 a22 22 0 0 1 0 34" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" opacity="0.5"/>
              </svg>
              <div class="portal-card-title font-black text-white group-hover:text-sky-200 leading-tight tracking-normal sm:tracking-wide transition whitespace-nowrap">站點執勤</div>
            </div>
            <span class="hidden sm:inline portal-card-arrow z-10 text-sky-400/75 group-hover:text-amber-300 font-black text-base lg:text-lg transition">›</span>
          </button>

          <!-- 賽事管理（與操作須知並排，桌機 3×2、手機 2×3 完美對稱） -->
          <button type="button" data-enter-pillar="admin" class="portal-card group rounded-xl sm:rounded-2xl px-[10px] py-[10px] md:px-[14px] md:py-[14px] flex items-center justify-center gap-[6px] sm:gap-[10px] text-center cursor-pointer">
            <div class="hud-grid absolute inset-0 opacity-45 pointer-events-none"></div>
            <div class="absolute inset-y-0 left-0 w-1 pointer-events-none" style="background:#a855f7;box-shadow:0 0 12px #a855f7;"></div>
            <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 360 90" preserveAspectRatio="none">
              <path d="M10 22 L10 6 L56 6" fill="none" stroke="#a855f7" stroke-opacity="0.8" stroke-width="1.8"/>
              <path d="M350 68 L350 84 L290 84" fill="none" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.6"/>
            </svg>
            <div class="relative z-10 flex items-center justify-center gap-[8px] md:gap-[12px] min-w-0">
              <svg viewBox="0 0 76 64" class="icon-motion w-[32px] h-[28px] sm:w-[40px] sm:h-[36px] lg:w-[48px] lg:h-[42px] shrink-0">
                <defs>
                  <linearGradient id="portalGearGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#fbbf24"/>
                    <stop offset="100%" stop-color="#f97316"/>
                  </linearGradient>
                </defs>
                <g transform="translate(24,36)">
                  <circle r="13.5" fill="url(#portalGearGrad)"/>
                  <g fill="#f97316">
                    <rect x="-3" y="-17.5" width="6" height="6" rx="1.5"/>
                    <rect x="-3" y="11.5" width="6" height="6" rx="1.5"/>
                    <rect x="-17.5" y="-3" width="6" height="6" rx="1.5"/>
                    <rect x="-13" y="-13" width="6" height="6" rx="1.5" transform="rotate(45 -10 -10)"/>
                    <rect x="-13" y="7" width="6" height="6" rx="1.5" transform="rotate(45 -10 10)"/>
                  </g>
                  <circle r="6" fill="#081f3b"/>
                  <circle r="2.5" fill="#38bdf8"/>
                </g>
                <g transform="translate(4,0) skewX(-6)">
                  <rect x="28" y="10" width="32" height="44" rx="4.5" fill="#0b2545" stroke="#38bdf8" stroke-width="2.4"/>
                  <rect x="37" y="6" width="14" height="7" rx="2.5" fill="#38bdf8"/>
                  <g stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3">
                    <path d="M34 22 l2.2 2.2 l4.5-4.5" fill="none" stroke="#fbbf24"/><line x1="43" y1="22" x2="54" y2="22" stroke="#bae6fd"/>
                    <path d="M34 31 l2.2 2.2 l4.5-4.5" fill="none" stroke="#34d399"/><line x1="43" y1="31" x2="54" y2="31" stroke="#bae6fd"/>
                    <path d="M34 40 l2.2 2.2 l4.5-4.5" fill="none" stroke="#f97316"/><line x1="43" y1="40" x2="54" y2="40" stroke="#bae6fd"/>
                    <line x1="34" y1="48" x2="54" y2="48" stroke="#38bdf8" opacity="0.6"/>
                  </g>
                </g>
                <polygon points="67,10 70,13 67,16 64,13" fill="#fbbf24"/>
              </svg>
              <div class="portal-card-title font-black text-white group-hover:text-violet-200 leading-tight tracking-normal sm:tracking-wide transition whitespace-nowrap">賽事管理</div>
            </div>
            <span class="hidden sm:inline portal-card-arrow z-10 text-sky-400/75 group-hover:text-amber-300 font-black text-base lg:text-lg transition">›</span>
          </button>

          <!-- 📖 操作須知（第 6 格：點擊進入三層導覽：系統功能介紹 / 選手與團長指南 / 承辦人作業手冊） -->
          <button type="button" data-enter-pillar="guide" class="portal-card group rounded-xl sm:rounded-2xl px-[10px] py-[10px] md:px-[14px] md:py-[14px] flex items-center justify-center gap-[6px] sm:gap-[10px] text-center cursor-pointer">
            <div class="hud-grid absolute inset-0 opacity-45 pointer-events-none"></div>
            <div class="absolute inset-y-0 left-0 w-1 pointer-events-none" style="background:#f59e0b;box-shadow:0 0 12px #f59e0b;"></div>
            <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 360 90" preserveAspectRatio="none">
              <path d="M10 22 L10 6 L56 6" fill="none" stroke="#f59e0b" stroke-opacity="0.82" stroke-width="1.8"/>
              <path d="M350 68 L350 84 L290 84" fill="none" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.6"/>
            </svg>
            <div class="relative z-10 flex items-center justify-center gap-[8px] md:gap-[12px] min-w-0">
              <div class="icon-motion w-[32px] h-[28px] sm:w-[40px] sm:h-[36px] lg:w-[48px] lg:h-[42px] shrink-0 rounded-xl bg-amber-400/20 border border-amber-400/55 flex items-center justify-center text-[18px] sm:text-[22px] lg:text-[26px] leading-none">📖</div>
              <div class="portal-card-title font-black text-white group-hover:text-amber-200 leading-tight tracking-normal sm:tracking-wide transition whitespace-nowrap">操作須知</div>
            </div>
            <span class="hidden sm:inline portal-card-arrow z-10 text-sky-400/75 group-hover:text-amber-300 font-black text-base lg:text-lg transition">›</span>
          </button>
        </div>

        <!-- 首頁最新公告（點擊彈出獨立閱讀視窗，徹底避免與上下則公告混亂或捲動跳位） -->
        <div id="portalNewsBoard" class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          ${buildPortalNewsBoardInnerHtml(activeNews, isDescSort)}
        </div>

        <!-- 精簡系統版本標記（僅顯示日期與版本） -->
        <div class="pt-0.5 text-center text-[11px] text-slate-400 mono">
          ${C.escapeHtml(String(C.APP_UPDATED_AT || '').slice(0, 10))} · ${C.escapeHtml(C.APP_VERSION || 'v8.0')}
        </div>
      </div>`;

    const openPortalNewsDetailModal = (targetNewsId) => {
      const modal = $('#portalNewsDetailModal');
      const body = $('#portalNewsModalBody');
      const counter = $('#portalNewsModalCounter');
      const prevBtn = $('#btnPortalNewsPrev');
      const nextBtn = $('#btnPortalNewsNext');
      if (!modal || !body) return;

      const sortedAll = C.getActiveAnnouncements(State.announcements || [], C.getTodayDateStr(), State.portalNewsSort || 'desc');
      const idx = sortedAll.findIndex((x) => x && x.newsId === targetNewsId);
      if (idx < 0) return;
      const item = sortedAll[idx];
      const isPinned = C.isAnnouncementPinned(item);
      const safeLink = C.sanitizeSafeUrl(item.linkUrl);
      const hasBody = Boolean(String(item.contentHtml || '').trim() || safeLink);
      const pubName = item.publisherName || item.publisherUsername || '-';
      const fullDate = String(item.publishDate || '').slice(0, 10);

      State.portalNewsExpandedId = item.newsId;
      const targetPage = Math.floor(idx / NEWS_PAGE_SIZE) + 1;
      if (State.portalNewsPage !== targetPage) State.portalNewsPage = targetPage;
      renderPortalNewsOnly();

      if (counter) counter.textContent = `第 ${idx + 1} / ${sortedAll.length} 則`;
      body.innerHTML = `
        <div class="space-y-2">
          <div class="flex flex-wrap items-center gap-1.5">
            ${isPinned ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-black">📌 置頂公告</span>' : ''}
            <span class="mono px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold">📅 ${C.escapeHtml(fullDate || '-')}</span>
            <span class="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-bold">發佈人：${C.escapeHtml(pubName)}</span>
          </div>
          <h3 class="font-black text-base sm:text-lg text-slate-950 leading-snug break-words">${C.escapeHtml(item.title || '')}</h3>
        </div>
        <div class="border-t border-slate-200 pt-3">
          ${String(item.contentHtml || '').trim()
            ? `<div class="brochure-rich text-xs sm:text-sm text-slate-800 leading-relaxed break-words">${C.renderBrochureHtml(item.contentHtml)}</div>`
            : (!hasBody ? '<div class="text-xs text-slate-500 py-2">（本則公告無附加詳細說明）</div>' : '')}
        </div>
        ${safeLink ? `
          <div class="pt-1">
            <a href="${C.escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-black shadow-sm transition">
              🔗 ${C.escapeHtml(item.linkLabel || '前往相關連結')}
            </a>
          </div>` : ''}
        ${item.expireDate ? `
          <div class="pt-2 border-t border-slate-100 text-[11px] text-slate-500 mono">
            公告有效期限至：${C.escapeHtml(String(item.expireDate).slice(0, 10))}
          </div>` : ''}`;
      body.scrollTop = 0;

      if (prevBtn) {
        prevBtn.disabled = idx <= 0;
        prevBtn.onclick = () => { if (idx > 0) openPortalNewsDetailModal(sortedAll[idx - 1].newsId); };
      }
      if (nextBtn) {
        nextBtn.disabled = idx >= sortedAll.length - 1;
        nextBtn.onclick = () => { if (idx < sortedAll.length - 1) openPortalNewsDetailModal(sortedAll[idx + 1].newsId); };
      }

      const closeModal = () => { modal.classList.add('hidden'); };
      if ($('#btnClosePortalNewsModal')) $('#btnClosePortalNewsModal').onclick = closeModal;
      if ($('#btnClosePortalNewsModalFooter')) $('#btnClosePortalNewsModalFooter').onclick = closeModal;
      modal.onclick = (e) => { if (e.target === modal) closeModal(); };
      modal.classList.remove('hidden');
    };

    // 局部重繪最新公告區塊（排序／分頁／更新剛檢視標記時 0ms 原地更新，不重繪頂部橫幅與六宮格）
    const bindPortalNewsEvents = () => {
      if ($('#btnPortalNewsSort')) {
        $('#btnPortalNewsSort').onclick = () => {
          State.portalNewsSort = (State.portalNewsSort === 'asc') ? 'desc' : 'asc';
          State.portalNewsPage = 1;
          renderPortalNewsOnly();
        };
      }
      if ($('#btnPortalNewsManage')) {
        $('#btnPortalNewsManage').onclick = () => switchView('zone-news');
      }
      $$('[data-news-page]').forEach((btn) => {
        btn.onclick = () => {
          const sortedNow = C.getActiveAnnouncements(State.announcements || [], C.getTodayDateStr(), State.portalNewsSort || 'desc');
          const tPages = Math.max(1, Math.ceil(sortedNow.length / NEWS_PAGE_SIZE));
          const nextP = Number(btn.dataset.newsPage || 1);
          if (!nextP || nextP === State.portalNewsPage || nextP < 1 || nextP > tPages) return;
          State.portalNewsPage = nextP;
          renderPortalNewsOnly();
          try { $('#portalNewsBoard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
        };
      });
      $$('[data-news-toggle]').forEach((row) => {
        row.onclick = () => {
          const nid = row.dataset.newsToggle || '';
          if (nid) openPortalNewsDetailModal(nid);
        };
      });
    };
    const renderPortalNewsOnly = () => {
      const board = $('#portalNewsBoard');
      if (!board) return renderPortalHome();
      const sortedAll = C.getActiveAnnouncements(State.announcements || [], C.getTodayDateStr(), State.portalNewsSort || 'desc');
      const descNow = (State.portalNewsSort || 'desc') !== 'asc';
      board.innerHTML = buildPortalNewsBoardInnerHtml(sortedAll, descNow);
      bindPortalNewsEvents();
    };
    bindPortalNewsEvents();

    $$('[data-enter-pillar]').forEach((btn) => {
      btn.onclick = () => {
        const p = btn.dataset.enterPillar;
        if (p === 'register') switchView('public-home');
        else if (p === 'scores') switchView('scores');
        else if (p === 'runner') switchView('runner-zone');
        else if (p === 'timing') switchView('operator-station');
        else if (p === 'guide') {
          State.guideSection = '';
          switchView('guide');
        }
        else if (p === 'admin') {
          if (isAdminOrOrg) {
            State.z1ViewMode = 'lobby';
            State.z2ViewMode = 'lobby';
            switchView('admin-lobby');
          } else {
            openLoginModal('organizer');
          }
        }
      };
    });
  }

  function openVersionChangelogModal() {
    const modal = $('#versionChangelogModal');
    if (!modal) return;
    const sub = $('#verLogModalSub');
    const body = $('#verLogModalBody');
    if (sub) sub.textContent = C.APP_VERSION_LABEL || C.APP_VERSION || '';
    const logs = Array.isArray(C.APP_CHANGELOG) ? C.APP_CHANGELOG : [];
    if (body) {
      body.innerHTML = logs.length
        ? logs.map((entry, idx) => `
            <div class="rounded-xl border ${idx === 0 ? 'border-sky-300 bg-sky-50/70' : 'border-slate-200 bg-white'} p-3.5 space-y-2 shadow-sm">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-1.5">
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-black mono ${idx === 0 ? 'bg-slate-900 text-amber-300' : 'bg-slate-100 text-slate-700'}">${C.escapeHtml(entry.version || '')}</span>
                  ${idx === 0 ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">最新</span>' : ''}
                </div>
                <span class="text-[11px] text-slate-500 mono">${C.escapeHtml(entry.date || '')}</span>
              </div>
              ${entry.title ? `<div class="font-black text-slate-900 text-xs sm:text-sm">${C.escapeHtml(entry.title)}</div>` : ''}
              <ul class="space-y-1 text-slate-700 leading-relaxed">
                ${(entry.highlights || []).map((h) => `<li class="flex items-start gap-1.5"><span class="text-sky-600 font-black shrink-0">•</span><span>${C.escapeHtml(h)}</span></li>`).join('')}
              </ul>
            </div>`).join('')
        : '<div class="text-center text-slate-500 py-4">暫無版本更新紀錄</div>';
    }
    const close = () => modal.classList.add('hidden');
    if ($('#btnCloseVerLogModal')) $('#btnCloseVerLogModal').onclick = close;
    if ($('#btnCloseVerLogModalFooter')) $('#btnCloseVerLogModalFooter').onclick = close;
    modal.onclick = (e) => { if (e.target === modal) close(); };
    if ($('#btnVerLogOpenGuide')) {
      $('#btnVerLogOpenGuide').onclick = () => {
        close();
        State.guideSection = 'system';
        switchView('guide');
      };
    }
    modal.classList.remove('hidden');
  }

  /* --------------------------------------------------------------------------
   * 📖 操作須知（三層導覽：系統功能介紹 / 選手與團長指南 / 承辦人作業手冊）
   * ⚠️ 維護規範：未來每次系統功能更新時，須同步更新這三份操作須知之對應內容，
   *    並同步維護獨立網頁檔（manual-runner.html、manual-organizer.html、manual-admin.html）。
   * -------------------------------------------------------------------------- */
  function renderGuideView() {
    const box = $('#view-guide');
    if (!box) return;
    const sec = State.guideSection || '';

    const changelogItems = (Array.isArray(C.APP_CHANGELOG) ? C.APP_CHANGELOG : []).map((entry) => {
      const head = `${entry.version}（${entry.date}）${entry.title ? `：${entry.title}` : ''}`;
      const detail = Array.isArray(entry.highlights) && entry.highlights.length ? ` — ${entry.highlights.join('；')}` : '';
      return `${head}${detail}`;
    });

    const GUIDE_SECTIONS = {
      system: {
        id: 'system',
        icon: '🧭',
        accent: '#38bdf8',
        badge: '系統概覽',
        title: '系統功能介紹',
        summary: '跑管家定位、五大核心模組、雲端架構與最新特色一覽',
        extHref: '',
        extLabel: '',
        blocks: [
          {
            heading: `🆕 近期版本更新重點（最新 ${C.APP_VERSION || ''}）`,
            items: changelogItems.length ? changelogItems : ['目前為最新版本。']
          },
          {
            heading: '🎯 系統定位與特色',
            items: [
              '專為超馬、距離賽與定時繞圈賽打造的一站式雲端賽事管理平台（免安裝、支援手機 PWA 捷徑與戶外高對比模式）。',
              '整合「線上報名 → 核帳配號 → NFC 感應計時 → 即時戰情地圖 → 完賽證書與 DUV 匯出」全流程。',
              '採本機快取優先架構：登入、進站與感應皆即時回應，背景自動與雲端試算表雙向同步。'
            ]
          },
          {
            heading: '🧩 五大核心入口模組',
            items: [
              '📝 活動報名：切換「🏁 開放報名」與「📦 已結案」；支援個人、單機團報、協作線上團報、多場聯報及報名查詢修改。',
              '🏆 成績查詢：整合「即時成績（分組進度／站點通過／即時地圖／成績排名）」、「歷年成績」、「八百壯士」與「完賽證書」。',
              '🏃 選手專區：提供參賽選手自助寫卡報到、查晶片、棄賽回報（DNF）與自助申請降組。',
              '📡 站點執勤：採「選場次 → 選站點 → 輸入站點密碼」免帳號直入設計，單頁完成 NFC 感應與點擊補登。',
              '⚙️ 賽事管理：供承辦人與管理員設定活動、對帳配號、起跑與站點設定、成績結案、最新消息與活動資料庫管理。'
            ]
          },
          {
            heading: '🛡️ 安全與權限分級',
            items: [
              '民眾與跑者會員：免登入瀏覽成績與證書；登入跑者會員即可一鍵帶入個資報名與留言。',
              '現場站點志工：依單一活動＋單一站點專屬密碼鎖定執勤，無須另建作業員帳號。',
              '活動承辦人：僅管理本人名下活動、最新消息與單場備份／還原／刪除，維持雲端即時連線。',
              '系統管理員：全平台總覽、帳號與會員管理、歷屆成績匯入與全域系統參數設定。'
            ]
          }
        ]
      },
      runner: {
        id: 'runner',
        icon: '🏃',
        accent: '#10b981',
        badge: '跑者 / 團長',
        title: '選手與團長指南',
        summary: '會員註冊登入、個人／團體／聯合報名、選手專區自助報到與領證流程',
        extHref: './manual-runner.html',
        extLabel: '開啟完整選手指南 ↗',
        blocks: [
          {
            heading: '1️⃣ 會員登入、活動分享與線上報名',
            items: [
              '點右上角「👤 會員」註冊或登入（身分證字號＋密碼），進入報名表即自動帶入個資免重複填寫；各組名額即時連動後台設定。',
              '活動報名頁支援單一活動專屬連結（?event=活動代碼）與一鍵「🔗 複製連結／📤 分享活動」；配號確認後自動開放個資遮蔽之「📋 參賽名單與注意事項」。',
              '支援「個人報名」、「團體報名（單機／協作線上開團）」與「🛒 聯合報名」；協作團報同活動每位團長限開一團（重複開團會引導返回原團長管理頁或複製原連結，未結單前可點「🗑️ 取消本次開團」重開），團員亦不可跨團重複加入未結單草稿。'
            ]
          },
          {
            heading: '2️⃣ 選手專區（賽前與賽中自助服務）',
            items: [
              '✍️ 自助寫卡／報到：選場次 → 輸入姓名與身分證 → Android Chrome 開啟 NFC 靠卡秒速完成報到；舊卡會直接覆寫免詢問（iPhone 請至現場櫃檯協助）。',
              '🔍 自助查詢晶片：貼卡即刻核對姓名、組別、號碼布與報到狀態。',
              '🛑 棄賽回報（DNF）＋選填 GPS 定位：支援 NFC 與「🤝 無 NFC 代辦棄賽」，可手動點擊「📍 帶入目前 GPS 定位」（離線可用、8 秒逾時不阻擋；遠端代辦請留空改以文字填寫），送出立即通報承辦人 Email 與全站紅底警示（GPS 座標嚴格僅限授權人員查看）。',
              '⬇️ 雙軌自助降組：依承辦人獨立開關動態顯示「賽前期限內降組（計名次）」與「逾期限／賽中臨時降組（不計名次，核發降組官章鼓勵完成證書）」。'
            ]
          },
          {
            heading: '3️⃣ 成績查詢、智慧歷年歸戶與完賽／鼓勵完成證書',
            items: [
              '📊 即時成績與單獨分享：支援 #live/{活動代碼} 免登入專屬深連結，點「🔗 分享即時成績」自動帶入 LINE 外開參數並呼叫原生分享；頂部統計一律由「✅ 報到｜🏃 進行中｜🏆 完賽｜🛑 棄賽」起算，手機端零橫捲。',
              '📋 極簡名單與個人完整成績視窗：「🏆 成績排名」（4 欄）與「🗺️ 即時地圖」下方名單（3 欄）僅顯示最新進度；點擊任一選手姓名即可彈出完整成績視窗（查看各站通過時間、分段配速與證書入口），地圖上點擊列或 📍 維持平滑定位。',
              '🗺️ 即時動態賽道地圖：已報到選手起跑後未感應首站前以 6:00/km 沿賽道動態推進，且嚴格鎖定於實質站點區間（未感應下一站前絕不超前跨越）；從選手專區進入採單場精簡模式。',
              '📚 歷年成績與完賽證書：查詢時智慧合併舊歷年無身分證之同姓名紀錄；完賽可下載官方／客製化照片證書，棄賽（DNF）與臨時降組亦保留當場紀錄並核發專屬「棄賽官章／降組官章」鼓勵完成證書。'
            ]
          }
        ]
      },
      organizer: {
        id: 'organizer',
        icon: '⚙️',
        accent: '#f59e0b',
        badge: '承辦人 / 志工',
        title: '承辦人作業手冊',
        summary: '活動建置、對帳配號、起跑與站點密碼設定、現場執勤與活動資料庫操作',
        extHref: './manual-organizer.html',
        extLabel: '開啟完整承辦人手冊 ↗',
        blocks: [
          {
            heading: '1️⃣ 建立活動、GPX 抽稀、名單對帳與配號',
            items: [
              '登入「⚙️ 賽事管理」點「+ 建立新活動」，簡章範本會自動帶入承辦人 Email、各組距離限時與管制站點明細；支援獨立開關「賽前降組」與「逾期限／賽中臨時降組」，並提供一鍵複製／分享單一活動專屬連結。',
              '匯入 GPX/KML 軌跡時自動抽稀至 400～800 個關鍵點（嚴控 25,000 字元內）；編輯站點或標示點採本機即時預覽，調整完畢再點「💾 儲存路線與標示設定」一次性上傳。',
              '至「名單（手動匯入／對帳）」核對入帳並完成配號，點「✅ 確認完成最終配號」即解鎖選手專區、即時成績與活動頁個資遮蔽「📋 參賽名單與注意事項」。'
            ]
          },
          {
            heading: '2️⃣ 🏁 起跑與站點密碼、一頁式執勤與上傳穩定防呆',
            items: [
              '🔑 站點密碼管理：站點直接綁定專屬密碼（免建作業員帳號），未設密碼站點顯示「⚠️ 未設密碼」紅標，並提供「🔑 一鍵設定全站密碼」一次寫入並同步雲端；發卡寫入站（WRITER）共用起點報到站（CHECKIN）密碼，遇舊卡直接覆寫免詢問。',
              '📡 一頁式執勤首頁與醒目站名徽章：志工進站首頁收斂為單一一頁式緊湊卡片；進入執勤後頂部以亮黃大字高對比徽章顯示目前站名（手機版自動上下二列防重疊，支援戶外高對比與 A / A+ / A++ 縮放）。',
              '🕒 校時防呆與補登強化：同步自動補償手機時鐘誤差（> 3 秒頂部警示）；硬性攔截早於鳴槍與時間倒流；名單人工補登若遇前站未感應會直接跳出確認視窗（按確定立即放行補登）；終點站（FINISH）自動將已完賽選手歸類至「✅ 已過」並相容純數字前導零號碼布。',
              '☁️ 山區穩定上傳與登出防呆：感應批次上傳超時放寬至 25 秒（兼顧雲端冷啟動與併發鎖），斷網後每 30 秒持續自動巡檢補傳；登出前與誤關分頁皆有未上傳資料防呆提醒，感應橫幅上傳完成即刻轉綠顯示「✅ 已即時同步至雲端」。'
            ]
          },
          {
            heading: '3️⃣ 成績結案、月結瘦身與承辦人活動資料庫',
            items: [
              '成績結案移入「📦 已結案區」後，可設定證書底圖、匯出 Excel／DUV 報表；棄賽與臨時降組自動核發鼓勵完成證書。最高管理員另可於專區 2 執行「🧹 備份並清除本場晶片明細」月結瘦身，或於專區 4 一鍵歸戶無身分證歷年紀錄。',
              '📢 最新消息：承辦人可發布或編輯首頁公告，設定顯示起訖日期並可置頂。',
              '🗄️ 活動資料庫（承辦人專區 5）：全程維持雲端即時連線，可針對本人名下活動執行「📥 單場備份」、「📤 單場還原」與「🗑️ 單場刪除」。'
            ]
          }
        ]
      }
    };

    if (!sec || !GUIDE_SECTIONS[sec]) {
      const cards = [GUIDE_SECTIONS.system, GUIDE_SECTIONS.runner, GUIDE_SECTIONS.organizer];
      box.innerHTML = `
        <div class="max-w-4xl mx-auto space-y-4">
          <div class="hud-banner rounded-2xl p-5 sm:p-6 text-white border border-sky-400/35 shadow-xl relative overflow-hidden">
            <div class="hud-grid absolute inset-0 opacity-30 pointer-events-none"></div>
            <div class="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="text-xs font-black text-amber-300 tracking-wider">TUR 台灣超級跑者 · 跑管家 ${C.escapeHtml(C.APP_VERSION || '')}</div>
                <h1 class="text-xl sm:text-2xl font-black mt-1">📖 操作須知</h1>
                <p class="text-xs sm:text-sm text-sky-100/85 mt-1">請依您的使用身分點選下方對應指南，快速掌握最新操作重點。</p>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            ${cards.map((c, idx) => `
              <button type="button" data-guide-open="${c.id}" class="portal-card group rounded-2xl p-5 text-left flex flex-col justify-between gap-4 cursor-pointer min-h-[168px]">
                <div class="hud-grid absolute inset-0 opacity-35 pointer-events-none"></div>
                <div class="absolute inset-y-0 left-0 w-1.5 pointer-events-none" style="background:${c.accent};box-shadow:0 0 12px ${c.accent};"></div>
                <div class="relative z-10 space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="w-11 h-11 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-2xl icon-motion">${c.icon}</span>
                    <span class="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/20 text-[11px] font-black text-amber-300">${idx + 1}. ${C.escapeHtml(c.badge)}</span>
                  </div>
                  <div class="text-lg font-black text-white group-hover:text-amber-200 transition">${C.escapeHtml(c.title)}</div>
                  <p class="text-xs text-sky-100/80 leading-relaxed">${C.escapeHtml(c.summary)}</p>
                </div>
                <div class="relative z-10 flex items-center justify-between text-xs font-black text-amber-300 pt-2 border-t border-sky-400/20">
                  <span>點擊查看重點</span>
                  <span class="group-hover:translate-x-1 transition">進入 →</span>
                </div>
              </button>
            `).join('')}
          </div>
        </div>`;
      $$('[data-guide-open]').forEach((b) => {
        b.onclick = () => {
          State.guideSection = b.dataset.guideOpen;
          renderGuideView();
        };
      });
      return;
    }

    const active = GUIDE_SECTIONS[sec];
    box.innerHTML = `
      <div class="max-w-4xl mx-auto space-y-4">
        <div class="hud-banner rounded-2xl p-4 sm:p-5 text-white border border-sky-400/35 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="btnGuideBackHub" class="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shrink-0 shadow">← 返回須知總覽</button>
            <div class="min-w-0">
              <div class="text-[11px] text-amber-300 font-bold">${C.escapeHtml(active.badge)}</div>
              <h1 class="text-lg sm:text-xl font-black truncate">${active.icon} ${C.escapeHtml(active.title)}</h1>
            </div>
          </div>
          ${active.extHref ? `<a href="${C.escapeHtml(active.extHref)}" target="_blank" rel="noopener noreferrer" class="btn-tactile px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-sky-300/50 text-sky-100 font-bold text-xs whitespace-nowrap">${C.escapeHtml(active.extLabel)}</a>` : ''}
        </div>

        <div class="flex flex-wrap gap-1.5">
          ${Object.values(GUIDE_SECTIONS).map((g) => `
            <button type="button" data-guide-tab="${g.id}" class="px-3 py-1.5 rounded-xl text-xs font-black border transition ${g.id === sec ? 'bg-slate-900 text-amber-300 border-slate-900 shadow' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'}">${g.icon} ${C.escapeHtml(g.title)}</button>
          `).join('')}
        </div>

        <div class="space-y-3">
          ${active.blocks.map((blk) => `
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-2.5">
              <h2 class="font-black text-sm sm:text-base text-slate-900 border-b border-slate-100 pb-2">${C.escapeHtml(blk.heading)}</h2>
              <ul class="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                ${blk.items.map((it) => `<li class="flex items-start gap-2"><span class="text-sky-600 font-black shrink-0 mt-0.5">•</span><span>${C.escapeHtml(it)}</span></li>`).join('')}
              </ul>
            </div>
          `).join('')}
        </div>
      </div>`;

    if ($('#btnGuideBackHub')) {
      $('#btnGuideBackHub').onclick = () => {
        State.guideSection = '';
        renderGuideView();
      };
    }
    $$('[data-guide-tab]').forEach((b) => {
      b.onclick = () => {
        State.guideSection = b.dataset.guideTab;
        renderGuideView();
      };
    });
  }

  function renderNavAndHeader() {
    const u = State.currentUser;
    const isStaff = u.role !== 'public';
    const isOperator = u.role === 'operator';
    const isOpInDuty = isOperator && State.activeView === 'operator-station';
    const isOpInWarRoom = isOperator && State.activeView === 'scores' && Boolean(State.warRoomLiteMode);
    const isAdminOrOrg = u.role === 'super_admin' || u.role === 'organizer';
    if ($('#btnOpenLogin')) $('#btnOpenLogin').classList.add('hidden');
    if ($('#btnOpTopWarRoom')) $('#btnOpTopWarRoom').classList.toggle('hidden', !isOpInDuty);
    if ($('#btnLogout')) $('#btnLogout').classList.toggle('hidden', !isStaff);
    // 作業員執勤期間隱藏頂部分享鈕，確保手機窄螢幕「本場戰情室」與「登出」緊湊橫排不擠壓
    if ($('#btnShareSystem')) $('#btnShareSystem').classList.toggle('hidden', isOperator);
    if (isOperator && $('#btnPwaInstallTop')) $('#btnPwaInstallTop').classList.add('hidden');
    const memBtn = $('#btnOpenMemberModal');
    if (memBtn) {
      memBtn.classList.toggle('hidden', isStaff);
      const memLabel = State.currentMember ? `👤 ${State.currentMember.name}` : '👤 會員';
      const memSpan = memBtn.querySelector('span');
      if (memSpan) memSpan.textContent = memLabel;
      else memBtn.textContent = memLabel;
      memBtn.title = State.currentMember ? `會員：${State.currentMember.name}（點擊開啟會員中心）` : '會員登入與中心';
    }

    const compactRoleLabels = {
      operator: `📡 ${State.opLockedStation || '作業員'}`,
      organizer: '👤 承辦人',
      super_admin: '🛡️ 管理員'
    };
    const fullRoleLabels = {
      public: State.currentMember ? `👤 會員：${State.currentMember.name}` : '🏃 民眾 / 跑者',
      operator: `📡 作業人員：${u.displayName} [${State.opLockedStation}]`,
      organizer: `👤 承辦人：${u.displayName}`,
      super_admin: `🛡️ 管理員：${u.displayName}`
    };
    const roleBadge = $('#roleStatusBadge');
    const roleTextEl = $('#roleStatusText');
    if (roleBadge) {
      roleBadge.classList.toggle('hidden', !isStaff);
      roleBadge.title = fullRoleLabels[u.role] || '';
      const compactLabel = compactRoleLabels[u.role] || '';
      if (roleTextEl) roleTextEl.textContent = compactLabel;
      else roleBadge.textContent = compactLabel;
    }

    const pillar = getPillarForView(State.activeView);
    State.activePillar = pillar;
    const isHome = pillar === 'portal';
    document.body.classList.toggle('is-home', isHome);
    document.body.classList.toggle('is-subpage', !isHome);

    const logoBtn = $('#btnLogoHome');
    if (logoBtn) {
      logoBtn.title = isHome ? '跑管家首頁' : '返回首頁大廳';
    }

    // 切換頁面時自動收合頂部懸浮選單
    $('#netDetailPopover')?.classList.add('hidden');
    $('#netBadge')?.setAttribute('aria-expanded', 'false');
    $('#mobileDisplayPopover')?.classList.add('hidden');
    $('#btnMobileDisplayToggle')?.setAttribute('aria-expanded', 'false');

    const focusBar = $('#sectionFocusBar');
    const mainNavBar = $('#mainNavBar');
    const pillarTitleEl = $('#activePillarTitle');
    const pillarTitles = {
      register: '📝 活動報名',
      scores: '🏆 成績查詢',
      runner: '🏃 選手專區',
      timing: '📡 站點執勤',
      guide: '📖 操作須知',
      admin: '⚙️ 賽事管理'
    };

    if (isHome) {
      if (focusBar) focusBar.classList.add('hidden');
      if (mainNavBar) mainNavBar.classList.add('hidden');
      updateNetworkBadge();
      return;
    }

    if (focusBar) focusBar.classList.toggle('hidden', isOpInWarRoom);
    const isAdminSubZone = pillar === 'admin' && State.activeView !== 'admin-lobby';
    const backBtnEl = $('#btnBackToPortalHome');
    if (backBtnEl) {
      backBtnEl.classList.toggle('hidden', isOperator);
      if (isAdminSubZone) {
        backBtnEl.textContent = '← 返回賽事管理';
        backBtnEl.onclick = () => {
          if (C.NFC?.isScanning) C.NFC.stopScanning();
          State.z1ViewMode = 'lobby';
          State.z2ViewMode = 'lobby';
          switchView('admin-lobby');
        };
      } else {
        backBtnEl.textContent = '← 回首頁';
        backBtnEl.onclick = goPortalHome;
      }
    }
    const adminZoneTitles = {
      'admin-lobby': '⚙️ 賽事管理',
      zone1: u.role === 'super_admin' ? '🏟️ 活動設定（全站）' : '🏟️ 活動設定',
      zone2: u.role === 'super_admin' ? '📦 結案區（全站）' : '📦 結案區',
      'zone-news': u.role === 'super_admin' ? '📢 最新消息（全站）' : '📢 最新消息',
      zone3: '👥 帳號與會員管理',
      zone4: '📚 歷年成績',
      zone5: u.role === 'super_admin' ? '🗄️ 資料庫控制台' : '🗄️ 資料庫'
    };
    if (pillarTitleEl) {
      pillarTitleEl.textContent = pillar === 'admin'
        ? (adminZoneTitles[State.activeView] || pillarTitles.admin)
        : (pillarTitles[pillar] || '');
    }

    const nav = $('#mainNavInner');
    let pills = [];
    if (pillar === 'register') {
      pills = [
        ['public-home:open', '🏁 場次報名'],
        ['public-multi', '🛒 聯合報名'],
        ['public-home:finished', '📦 已結案'],
        ['public-lookup', '🔍 查詢與修改']
      ];
    } else if (pillar === 'scores') {
      pills = State.warRoomLiteMode
        ? []
        : [
            ['scores:live', '📊 即時成績'],
            ['scores:history', '📚 歷年成績'],
            ['scores:warriors', '🏅 八百壯士'],
            ['scores:cert', '🏆 完賽證書']
          ];
    } else if (pillar === 'timing' || pillar === 'runner' || pillar === 'guide' || pillar === 'admin') {
      pills = []; // 賽事管理改採第 1 層分層大廳 ＋ 頂部返回賽事管理，不再堆疊頂部專區頁籤
    }

    if (mainNavBar) mainNavBar.classList.toggle('hidden', pills.length === 0);

    const activeKey = State.activeView === 'scores'
      ? `scores:${State.scoreSubTab || 'live'}`
      : (State.activeView === 'public-home'
        ? `public-home:${State.publicHomeTab === 'finished' ? 'finished' : 'open'}`
        : ((State.activeView === 'public-register' || State.activeView === 'reg-confirm') ? 'public-home:open' : State.activeView));

    nav.innerHTML = pills.map(([key, label]) => `
      <button type="button" data-nav-view="${key}" class="nav-pill ${activeKey === key ? 'active' : 'hover:bg-slate-100'} px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition">${label}</button>
    `).join('');

    $$('[data-nav-view]').forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.navView;
        if (key.startsWith('scores:')) {
          State.scoreSubTab = key.split(':')[1] || 'live';
          switchView('scores');
          return;
        }
        if (key.startsWith('public-home:')) {
          State.focusedEventId = '';
          State.publicHomeTab = key.split(':')[1] === 'finished' ? 'finished' : 'open';
          switchView('public-home');
          return;
        }
        if (key === 'zone1') State.z1ViewMode = 'lobby';
        if (key === 'zone1' && !isAdminOrOrg) { openLoginModal('organizer'); return; }
        switchView(key);
      };
    });
    updateNetworkBadge();
  }

  function switchView(viewId) {
    const role = State.currentUser?.role || 'public';

    // 作業員採嚴格白名單鎖站：僅允許停留於執勤畫面或本場次精簡戰情室，杜絕逃離至首頁大廳或後台專區
    const allowOpWarRoom = role === 'operator' && viewId === 'scores' && Boolean(State.warRoomLiteMode);
    if (role === 'operator' && viewId !== 'operator-station' && !allowOpWarRoom) {
      toast('⛔ 權限不足：作業人員執勤中僅能切換執勤畫面與本場戰情室，請先登出', 'error');
      viewId = 'operator-station';
    } else if (role === 'public' && ['admin-lobby', 'zone1', 'zone2', 'zone-news', 'zone3', 'zone4', 'zone5'].includes(viewId)) {
      toast('🔒 請先登入管理員或承辦人帳號', 'warn');
      openLoginModal('organizer');
      return;
    } else if (role === 'organizer' && (viewId === 'zone3' || viewId === 'zone4')) {
      toast('⛔ 權限不足：此專區僅限管理員存取', 'error');
      viewId = 'admin-lobby';
    }
    if (allowOpWarRoom) {
      State.scoreSubTab = 'live';
    }

    // 離開含地圖之視圖時主動卸載所有地圖實例與輪詢計時器，防止記憶體與背景流量洩漏
    if (viewId !== 'scores' && viewId !== 'zone1' && global.TurMap?.unmountAll) {
      try { global.TurMap.unmountAll(); } catch (_) {}
    }

    // 會員報名把關：瀏覽免會員，進入個人／團體／聯合報名須先登入跑者會員
    const isEditingExistingCollab = Boolean(viewId === 'public-register' && State.collabCtx && (State.collabCtx.mode === 'edit_self' || State.collabCtx.mode === 'leader_edit' || State.collabCtx.mode === 'leader_add'));
    if ((viewId === 'public-register' && !isEditingExistingCollab) || viewId === 'public-multi') {
      if (!State.currentMember) {
        openMemberGateModal(() => switchView(viewId));
        return;
      }
    }

    if (viewId !== 'portal-home') stopHeroCarousel();
    if (viewId !== 'operator-station' && viewId !== 'runner-zone' && viewId !== 'zone1' && (C.NFC.isScanning || C.NFC.isBusy || State.nfcScanning)) {
      if (allowOpWarRoom && (C.NFC.isScanning || State.nfcScanning)) {
        State.opNfcWasActiveBeforeWarRoom = true;
      }
      C.NFC.stopScanning();
      C.NFC.cancelActiveOperation();
      State.nfcScanning = false;
      const scanBtn = $('#btnToggleNfcScan');
      if (scanBtn) {
        scanBtn.textContent = '👆 啟動感應';
        scanBtn.classList.remove('nfc-btn-active');
      }
    }
    if (viewId !== 'scores') {
      State.warRoomLiteMode = false;
    }
    State.activeView = viewId;
    const isHomeView = viewId === 'portal-home';
    document.body.classList.toggle('is-home', isHomeView);
    document.body.classList.toggle('is-subpage', !isHomeView);
    saveNavState();
    $$('.app-view').forEach((v) => v.classList.add('hidden'));
    const target = $(`#view-${viewId}`);
    if (target) target.classList.remove('hidden');
    renderNavAndHeader();
    renderCurrentView();
    armAutoNfcForCurrentContext({ fromUserGesture: false });
  }

  function renderCurrentView() {
    const v = State.activeView;
    if (v === 'portal-home') renderPortalHome();
    else if (v === 'guide') renderGuideView();
    else if (v === 'public-home') renderPublicHome();
    else if (v === 'public-register') renderPublicRegister();
    else if (v === 'reg-confirm') renderRegConfirmPage();
    else if (v === 'public-group-hub') renderGroupHub();
    else if (v === 'public-multi') renderPublicMultiRegister();
    else if (v === 'host-ops') renderHostOps();
    else if (v === 'scores') {
      const renderScoresReady = () => {
        if (State.activeView !== 'scores') return;
        if (global.TurScores?.renderScoresView) global.TurScores.renderScoresView(AppBridge);
      };
      if (global.TurScores?.renderScoresView) {
        renderScoresReady();
      } else {
        const scBox = $('#view-scores');
        if (scBox) scBox.innerHTML = '<div class="bg-slate-900 text-sky-200 p-8 rounded-2xl text-center text-sm font-bold">⏳ 載入成績查詢模組中…</div>';
        C.ensureAppModule('scores').then((ok) => {
          if (ok) renderScoresReady();
          else if (scBox) scBox.innerHTML = '<div class="bg-rose-50 text-rose-700 p-6 rounded-2xl text-center text-xs font-bold">⚠️ 成績模組載入失敗，請重新整理頁面後再試。</div>';
        });
      }
      if (State.scoreSubTab !== 'live' && State.historyResults.length === 0 && isCloudSyncEnabled() && !State._historyLazyLoading) {
        State._historyLazyLoading = true;
        C.gasGet(State.gasUrl, { action: 'getHistoryData' }, { timeoutMs: 35000 })
          .then((hRes) => {
            if (hRes && hRes.ok && Array.isArray(hRes.historyResults)) {
              State.historyResults = hRes.historyResults;
              if (hRes.historyVersion) {
                State.historyVersion = String(hRes.historyVersion);
                try { localStorage.setItem('TUR_HISTORY_VER', State.historyVersion); } catch (_) {}
              }
              State._dataRev = (State._dataRev || 0) + 1;
              idbPersistChain = idbPersistChain
                .catch(() => {})
                .then(() => C.TurDB.clearAndFill('historyResults', [...State.historyResults]))
                .catch(() => {});
              if (State.activeView === 'scores' && global.TurScores?.renderScoresView) {
                global.TurScores.renderScoresView(AppBridge);
              }
            }
          })
          .catch(() => {})
          .finally(() => { State._historyLazyLoading = false; });
      }
    }
    else if (v === 'runner-zone') renderRunnerZone();
    else if (v === 'operator-station') renderOperatorStation();
    else if (v === 'admin-lobby' || v === 'zone1' || v === 'zone2' || v === 'zone-news' || v === 'zone3' || v === 'zone4' || v === 'zone5') {
      const runZone = (zm) => {
        if (!zm) return;
        try {
          if (v === 'admin-lobby') zm.renderAdminLobby(AppBridge);
          else if (v === 'zone1') zm.renderZone1(AppBridge);
          else if (v === 'zone2') zm.renderZone2(AppBridge);
          else if (v === 'zone-news') zm.renderZoneNews(AppBridge);
          else if (v === 'zone3') zm.renderZone3(AppBridge);
          else if (v === 'zone4') zm.renderZone4(AppBridge);
          else if (v === 'zone5') zm.renderZone5(AppBridge);
        } catch (err) {
          console.error(`[TUR] render ${v} failed:`, err);
          toast(`⚠️ 畫面渲染異常：${err?.message || err}`, 'error');
        }
      };
      if (getZ()) runZone(getZ());
      else ensureZonesLoaded(`#view-${v}`).then((zm) => { if (zm && State.activeView === v) runZone(zm); });
    }
  }

  function renderAll() {
    renderNavAndHeader();
    renderCurrentView();
  }

  /* --------------------------------------------------------------------------
   * View C2：一、報名 →（三）主辦作業（1.建立活動欄位表格 2.核帳明細對帳）
   * -------------------------------------------------------------------------- */
  let hostCreateCats = [
    { name: '100K 八百壯士組', distanceKm: 100, timeLimitHours: 16, fee: 2400, earlyBirdFee: 2100, bibPrefix: 'A', quota: 150, isWarrior800: true },
    { name: '50K 超馬挑戰組', distanceKm: 50, timeLimitHours: 8, fee: 1800, earlyBirdFee: 1500, bibPrefix: 'B', quota: 250, isWarrior800: false }
  ];

  function renderHostOps() {
    const box = $('#view-host-ops');
    if (!box) return;
    const u = State.currentUser;
    const isAdminOrOrg = u && (u.role === 'super_admin' || u.role === 'organizer');

    if (!isAdminOrOrg) {
      box.innerHTML = `
        <div class="max-w-xl mx-auto bg-white rounded-2xl border-2 border-sky-200 p-6 text-center space-y-4 shadow-sm">
          <div class="text-3xl">🛠️</div>
          <h2 class="text-lg font-black text-slate-900">主辦作業（建立活動 ／ 核帳）</h2>
          <p class="text-xs text-slate-600">此區提供承辦人與管理員建立新活動並即時開放報名，以及核對報名匯款明細。</p>
          <div class="flex flex-wrap justify-center gap-2">
            <button type="button" id="btnHostPromptOrgLogin" class="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs shadow">👤 承辦人登入</button>
            <button type="button" id="btnHostPromptSuperLogin" class="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs shadow">🛡️ 管理員登入</button>
          </div>
        </div>`;
      $('#btnHostPromptOrgLogin').onclick = () => openLoginModal('organizer');
      $('#btnHostPromptSuperLogin').onclick = () => openLoginModal('super_admin');
      return;
    }

    const isSuper = u.role === 'super_admin';
    const managed = State.events.filter((e) => e.status !== 'finished' && (isSuper || e.ownerUsername === u.username));
    const sub = State.hostSubTab === 'recon' ? 'recon' : 'create';
    const totalPendingUnpaid = managed.reduce((sum, ev) => {
      return sum + State.participants.filter((p) => p.eventId === ev.eventId && ['UNPAID', 'PENDING_PAY'].includes(String(p.payStatus || '').toUpperCase())).length;
    }, 0);

    box.innerHTML = `
      <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <div>
            <h2 class="font-black text-base text-slate-900">🛠️ 主辦作業</h2>
            <p class="text-[11px] text-slate-500 mt-0.5">登入身分：<b>${C.escapeHtml(u.displayName || u.username)}</b>（${isSuper ? '管理員' : '承辦人'}）｜建立活動即可直接開放報名，並於核帳區一鍵對帳配號</p>
          </div>
          <div class="flex gap-1.5">
            <button type="button" data-host-sub="create" class="px-4 py-2 rounded-xl font-black transition ${sub === 'create' ? 'bg-slate-900 text-amber-300 shadow' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">建立活動（欄位表）</button>
            <button type="button" data-host-sub="recon" class="px-4 py-2 rounded-xl font-black transition flex items-center gap-1.5 ${sub === 'recon' ? 'bg-emerald-600 text-white shadow' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">
              <span>核帳（明細對帳）</span>
              ${totalPendingUnpaid > 0 ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] mono ${sub === 'recon' ? 'bg-white text-rose-700' : 'bg-rose-600 text-white'}">${totalPendingUnpaid}</span>` : ''}
            </button>
          </div>
        </div>
        <div id="hostOpsBody" class="space-y-4"></div>
      </div>`;

    $$('[data-host-sub]').forEach((b) => {
      b.onclick = () => { State.hostSubTab = b.dataset.hostSub; renderHostOps(); };
    });

    if (sub === 'create') renderHostCreateEventTable($('#hostOpsBody'), u);
    else renderHostReconView($('#hostOpsBody'), managed, isSuper);
  }

  function renderHostCreateEventTable(container, u) {
    const payuniOn = Boolean(C.PAYUNi_FEATURE_ENABLED);
    const todayStr = new Date().toISOString().slice(0, 10);
    const defaultRegStart = todayStr;
    const defaultRegEnd = '2026-12-15';
    const defaultStart = '2026-12-20T05:00:00';
    const defaultEbEnd = '2026-12-10';

    container.innerHTML = `
      <form id="hostCreateEventForm" class="space-y-4 text-xs">
        <!-- 表格 1：活動基本欄位表格 -->
        <div class="rounded-xl border overflow-hidden">
          <div class="bg-slate-900 text-white px-3.5 py-2 font-black flex items-center justify-between">
            <span>📋 活動基本資料欄位表</span>
            <span class="text-[11px] text-amber-300 font-bold">含時間鏈與早鳥防呆驗證</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <tbody class="divide-y">
                <tr>
                  <th class="p-2.5 bg-slate-50 w-36 font-bold">活動名稱 *</th>
                  <td class="p-2" colspan="3"><input id="hcNameZh" required placeholder="例：2026 TUR 冬季 100K 超馬挑戰賽" class="w-full px-3 py-2 border rounded-lg font-bold" /></td>
                </tr>
                <tr>
                  <th class="p-2.5 bg-slate-50 w-36 font-bold">英文名稱（DUV 用）</th>
                  <td class="p-2" colspan="3">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <input id="hcNameEn" placeholder="輸入中文自動翻譯，或點右側按鈕雲端精準翻譯" class="flex-1 min-w-[200px] px-3 py-1.5 border rounded-lg" />
                      <button type="button" id="btnHcLocalEn" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] shrink-0">✨ 辭典</button>
                      <button type="button" id="btnHcCloudEn" class="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] shrink-0">🌐 雲端精準翻譯</button>
                    </div>
                    <div id="hcNameEnHint" class="text-[10px] text-slate-500 mt-0.5"></div>
                  </td>
                </tr>
                <tr>
                  <th class="p-2.5 bg-slate-50 font-bold">主辦單位</th>
                  <td class="p-2"><input id="hcOrganizer" value="${C.escapeHtml(u.displayName || 'TUR 台灣超級跑者')}" class="w-full px-2.5 py-1.5 border rounded-lg" /></td>
                  <th class="p-2.5 bg-slate-50 w-32 font-bold">活動地點</th>
                  <td class="p-2"><input id="hcLocation" placeholder="例：新北市淡水河濱公園" class="w-full px-2.5 py-1.5 border rounded-lg" /></td>
                </tr>
                <tr>
                  <th class="p-2.5 bg-slate-50 font-bold">🎖️ 賽事總監</th>
                  <td class="p-2" colspan="3"><input id="hcDirector" value="" placeholder="選填（預設空白；留空則完賽證書不顯示賽事總監）" class="w-full px-2.5 py-1.5 border rounded-lg" /></td>
                </tr>
                <tr>
                  <th class="p-2.5 bg-slate-50 font-bold">報名開始時間 *</th>
                  <td class="p-2"><input id="hcRegStart" type="date" required value="${defaultRegStart}" class="w-full px-2.5 py-1.5 border rounded-lg mono font-bold" /></td>
                  <th class="p-2.5 bg-slate-50 font-bold">報名截止時間 *</th>
                  <td class="p-2"><input id="hcRegEnd" type="date" required value="${defaultRegEnd}" class="w-full px-2.5 py-1.5 border rounded-lg mono font-bold" /></td>
                </tr>
                <tr>
                  <th class="p-2.5 bg-slate-50 font-bold">比賽日期與起跑 (24H) *</th>
                  <td class="p-2 space-y-1.5">
                    ${C.renderDateTime24Html({ id: 'hcRaceStart', value: defaultStart, required: true, borderClass: 'border-amber-400' })}
                    <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-900 cursor-pointer">
                      <input id="hcStaggeredStart" type="checkbox" class="accent-indigo-600" />
                      <span>🔀 各組起跑時間不同／跨兩天舉辦（於下方各組分別律定起跑時間，關門自動推算）</span>
                    </label>
                  </td>
                  <th class="p-2.5 bg-slate-50 font-bold">賽制類型 *</th>
                  <td class="p-2">
                    <select id="hcRaceType" class="w-full px-2.5 py-1.5 border rounded-lg font-bold bg-white">
                      <option value="distance">🏃 一般距離賽（支援小數點後三位）</option>
                      <option value="lap_timed">🔁 繞圈計時賽（距離免填，以小時計算）</option>
                    </select>
                  </td>
                </tr>
                <tr>
                  <th class="p-2.5 bg-slate-50 font-bold">收款方式</th>
                  <td class="p-2">
                    <select id="hcPayMode" class="w-full px-2.5 py-1.5 border rounded-lg font-bold bg-white">
                      <option value="MANUAL_ATM">🏦 銀行轉帳（匯款尾五碼必填）</option>
                      <option value="ONLINE_PAYUNi" ${payuniOn ? '' : 'disabled'}>💳 線上金流（${payuniOn ? 'PAYUNi' : '未開放'}）</option>
                    </select>
                  </td>
                  <th class="p-2.5 bg-slate-50 font-bold">開放狀態</th>
                  <td class="p-2">
                    <select id="hcStatus" class="w-full px-2.5 py-1.5 border border-emerald-400 bg-emerald-50 rounded-lg font-black text-emerald-900">
                      <option value="open" selected>🟢 立即開放報名（依起訖日管制）</option>
                      <option value="draft">📝 草稿籌備（暫不公開）</option>
                    </select>
                  </td>
                </tr>
                <tr id="hcBankRow">
                  <th class="p-2.5 bg-amber-50 font-bold text-amber-950">🏦 指定匯款帳號 *</th>
                  <td class="p-2" colspan="3">
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input id="hcBankCode" value="${C.escapeHtml(getConfigVal('bankCode', '004'))}" placeholder="銀行代碼" class="px-2 py-1.5 border rounded-lg mono" />
                      <input id="hcBankName" value="${C.escapeHtml(getConfigVal('bankName', '台灣銀行'))}" placeholder="銀行名稱" class="px-2 py-1.5 border rounded-lg" />
                      <input id="hcBankAccount" required value="${C.escapeHtml(getConfigVal('bankAccount', ''))}" placeholder="必填：指定匯款帳號" class="px-2 py-1.5 border border-amber-400 bg-amber-50/40 rounded-lg mono font-bold" />
                      <input id="hcBankAccountName" value="${C.escapeHtml(getConfigVal('bankAccountName', ''))}" placeholder="收款戶名" class="px-2 py-1.5 border rounded-lg" />
                    </div>
                  </td>
                </tr>
                <tr id="hcPayuniRow" class="hidden">
                  <th class="p-2.5 bg-emerald-50 font-bold text-emerald-950">💳 統一金流設定 *</th>
                  <td class="p-2 bg-emerald-50/40" colspan="3">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input id="hcPayuniMerId" autocomplete="off" placeholder="必填：商店代號 (MerID，例 U01234567)" class="px-2 py-1.5 border border-emerald-400 bg-white rounded-lg mono font-bold" />
                      <select id="hcPayuniMode" class="px-2 py-1.5 border border-emerald-400 bg-white rounded-lg font-bold">
                        <option value="sandbox" selected>🧪 測試環境（Sandbox）</option>
                        <option value="production">🚀 正式收款環境（Production）</option>
                      </select>
                      <input id="hcPayuniHashKey" type="password" autocomplete="new-password" maxlength="32" placeholder="必填：Hash Key（32 碼，直傳雲端隔離儲存）" class="px-2 py-1.5 border border-emerald-400 bg-white rounded-lg mono" />
                      <input id="hcPayuniHashIv" type="password" autocomplete="new-password" maxlength="16" placeholder="必填：Hash IV（16 碼，直傳雲端隔離儲存）" class="px-2 py-1.5 border border-emerald-400 bg-white rounded-lg mono" />
                    </div>
                  </td>
                </tr>
                <tr>
                  <th class="p-2.5 bg-slate-50 font-bold">總名額上限</th>
                  <td class="p-2"><input id="hcMaxQuota" type="number" min="10" value="500" class="w-full px-2.5 py-1.5 border rounded-lg mono" /></td>
                  <th class="p-2.5 bg-slate-50 font-bold">早鳥價設定</th>
                  <td class="p-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <label class="inline-flex items-center gap-1 font-bold text-emerald-900 cursor-pointer">
                        <input id="hcEarlyBird" type="checkbox" class="accent-emerald-600" /><span>🐤 啟用早鳥價</span>
                      </label>
                      <input id="hcEarlyBirdEnd" type="date" disabled value="${defaultEbEnd}" class="hidden flex-1 min-w-[150px] px-2 py-1 border border-emerald-400 rounded-lg mono" />
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 表格 2：組別與報名費用表 -->
        <div class="rounded-xl border overflow-hidden">
          <div class="bg-sky-900 text-white px-3.5 py-2 font-black flex items-center justify-between">
            <span>🏷️ 賽事組別與費用明細表</span>
            <button type="button" id="btnHcAddCat" class="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px]">+ 新增組別列</button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead class="bg-slate-100 text-[11px]">
                <tr>
                  <th class="p-2">組別名稱 *</th>
                  <th class="p-2 w-24 hc-dist-col">距離(km, 3位小數)</th>
                  <th class="p-2 min-w-[235px] hc-stagger-col hidden">分組起跑日期時間 (24H) *</th>
                  <th class="p-2 w-24">限時(小時)</th>
                  <th class="p-2 w-40 hc-stagger-col hidden">🔒 關門時間（自動推算）</th>
                  <th class="p-2 w-24">一般費(NT$)</th>
                  <th class="p-2 w-24 hc-eb-col hidden">早鳥費(NT$)*</th>
                  <th class="p-2 w-16">字首</th>
                  <th class="p-2 w-20">名額</th>
                  <th class="p-2 w-24 text-center">🏅 八百壯士</th>
                  <th class="p-2 w-12 text-center">刪</th>
                </tr>
              </thead>
              <tbody id="hcCatRows" class="divide-y"></tbody>
            </table>
          </div>
        </div>

        <!-- 表格 3：加購項目設定表 -->
        <div class="rounded-xl border overflow-hidden">
          <div class="bg-indigo-900 text-white px-3.5 py-2 font-black flex items-center justify-between">
            <span>🛍️ 加購項目設定表（選填）</span>
            <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-200 cursor-pointer">
              <input id="hcAddonNote" type="checkbox" class="accent-amber-400" />
              <span>📝 附「加購項目補充說明／備註」欄</span>
            </label>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead class="bg-slate-100 text-[11px]">
                <tr>
                  <th class="p-2 w-16 text-center">啟用</th>
                  <th class="p-2">加購項目名稱</th>
                  <th class="p-2 w-36">加購金額 (NT$)</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                <tr>
                  <td class="p-2 text-center"><input id="hcAddonChip" type="checkbox" class="accent-indigo-600" /></td>
                  <td class="p-2 font-bold">晶片採購</td>
                  <td class="p-2"><input id="hcAddonChipPrice" type="number" min="0" value="300" class="w-full px-2 py-1 border rounded mono" /></td>
                </tr>
                <tr>
                  <td class="p-2 text-center"><input id="hcAddonLodging" type="checkbox" class="accent-indigo-600" /></td>
                  <td class="p-2 font-bold">住宿預訂價（勾選加購時前台自動顯示住宿房型備註）</td>
                  <td class="p-2"><input id="hcAddonLodgingPrice" type="number" min="0" value="1500" class="w-full px-2 py-1 border rounded mono" /></td>
                </tr>
                <tr>
                  <td class="p-2 text-center"><input id="hcAddonGear" type="checkbox" class="accent-indigo-600" /></td>
                  <td class="p-2 font-bold">運動／體育用品加購價（勾選加購時前台自動顯示金額與品項備註）</td>
                  <td class="p-2"><input id="hcAddonGearPrice" type="number" min="0" value="680" class="w-full px-2 py-1 border rounded mono" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t">
          <button type="submit" class="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow">✅ 建立活動並儲存</button>
        </div>
      </form>`;

    const drawCatRows = () => {
      const tb = $('#hcCatRows');
      if (!tb) return;
      const isLap = $('#hcRaceType')?.value === 'lap_timed';
      const ebOn = Boolean($('#hcEarlyBird')?.checked);
      const stagOn = Boolean($('#hcStaggeredStart')?.checked);
      const baseStart = String($('#hcRaceStart')?.value || '').trim();
      $$('.hc-dist-col').forEach((el) => el.classList.toggle('hidden', isLap));
      $$('.hc-eb-col').forEach((el) => el.classList.toggle('hidden', !ebOn));
      $$('.hc-stagger-col').forEach((el) => el.classList.toggle('hidden', !stagOn));
      tb.innerHTML = hostCreateCats.map((c, idx) => {
        const effStart = (stagOn && c.customRaceStart) ? c.customRaceStart : baseStart;
        const cutoffStr = C.calcCutoffFromStartAndHours(effStart, c.timeLimitHours);
        const isCrossDayCut = Boolean(effStart && cutoffStr && effStart.slice(0, 10) !== cutoffStr.slice(0, 10));
        const cutoffDisplay = cutoffStr ? `${cutoffStr.slice(0, 16)}${isCrossDayCut ? ' (跨日)' : ''}` : '依限時自動推算';
        return `
        <tr>
          <td class="p-1.5"><input data-hc-cat="${idx}" data-hc-f="name" value="${C.escapeHtml(c.name)}" required class="w-full px-2 py-1 border rounded font-bold" /></td>
          <td class="p-1.5 ${isLap ? 'hidden' : ''}"><input data-hc-cat="${idx}" data-hc-f="distanceKm" type="number" step="0.001" min="0.001" value="${c.distanceKm}" class="w-full px-2 py-1 border rounded mono" /></td>
          <td class="p-1.5 ${stagOn ? '' : 'hidden'}">${stagOn ? C.renderDateTime24Html({ value: effStart, dataAttr: `data-hc-dt24="${idx}"`, compact: true, borderClass: 'border-indigo-300' }) : ''}</td>
          <td class="p-1.5">
            <input data-hc-cat="${idx}" data-hc-f="timeLimitHours" type="number" step="0.5" min="0.5" value="${c.timeLimitHours}" class="w-full px-2 py-1 border rounded mono" />
            ${(!stagOn && cutoffStr) ? `<div class="text-[10px] text-amber-800 mono mt-0.5">🔒 關門 ${C.escapeHtml(cutoffStr.slice(5, 16))}${isCrossDayCut ? '(跨日)' : ''}</div>` : ''}
          </td>
          <td class="p-1.5 ${stagOn ? '' : 'hidden'}">
            <input type="text" readonly tabindex="-1" value="${C.escapeHtml(cutoffDisplay)}" title="系統依「起跑時間＋限時」自動推算，防止手動誤填" class="w-full px-2 py-1 border border-slate-200 rounded bg-slate-100 text-amber-900 font-bold mono text-[11px] cursor-not-allowed select-all" />
          </td>
          <td class="p-1.5"><input data-hc-cat="${idx}" data-hc-f="fee" type="number" min="0" value="${c.fee}" class="w-full px-2 py-1 border rounded mono" /></td>
          <td class="p-1.5 ${ebOn ? '' : 'hidden'}"><input data-hc-cat="${idx}" data-hc-f="earlyBirdFee" type="number" min="1" ${ebOn ? '' : 'disabled'} value="${ebOn ? (c.earlyBirdFee || '') : ''}" placeholder="必填" class="w-full px-2 py-1 border border-emerald-400 rounded mono" /></td>
          <td class="p-1.5"><input data-hc-cat="${idx}" data-hc-f="bibPrefix" value="${C.escapeHtml(c.bibPrefix)}" maxlength="3" class="w-full px-2 py-1 border rounded mono uppercase" /></td>
          <td class="p-1.5"><input data-hc-cat="${idx}" data-hc-f="quota" type="number" min="1" value="${c.quota}" class="w-full px-2 py-1 border rounded mono" /></td>
          <td class="p-1.5 text-center"><input data-hc-cat="${idx}" data-hc-f="isWarrior800" type="checkbox" ${c.isWarrior800 ? 'checked' : ''} class="accent-rose-600" /></td>
          <td class="p-1.5 text-center">${hostCreateCats.length > 1 ? `<button type="button" data-hc-del-cat="${idx}" class="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">✕</button>` : '-'}</td>
        </tr>`;
      }).join('');
      $$('[data-hc-dt24]').forEach((wrap) => {
        const i = Number(wrap.dataset.hcDt24);
        C.bindDateTime24(wrap, (nextVal) => {
          if (!hostCreateCats[i]) return;
          const baseNow = String($('#hcRaceStart')?.value || '').trim();
          hostCreateCats[i].customRaceStart = (nextVal && baseNow && nextVal.slice(0, 16) === baseNow.slice(0, 16)) ? '' : nextVal;
          drawCatRows();
        });
      });
      $$('[data-hc-cat]').forEach((inp) => {
        inp.onchange = () => {
          const i = Number(inp.dataset.hcCat);
          const f = inp.dataset.hcF;
          if (!hostCreateCats[i]) return;
          if (f === 'isWarrior800') hostCreateCats[i][f] = inp.checked;
          else if (f === 'timeLimitHours') {
            hostCreateCats[i][f] = Number(inp.value || 0);
            drawCatRows();
          } else if (['distanceKm', 'fee', 'earlyBirdFee', 'quota'].includes(f)) hostCreateCats[i][f] = Number(inp.value || 0);
          else hostCreateCats[i][f] = inp.value.trim();
        };
      });
      $$('[data-hc-del-cat]').forEach((btn) => {
        btn.onclick = () => { hostCreateCats.splice(Number(btn.dataset.hcDelCat), 1); drawCatRows(); };
      });
    };
    $('#hcEarlyBird').onchange = (e) => {
      const on = e.target.checked;
      $('#hcEarlyBirdEnd').classList.toggle('hidden', !on);
      $('#hcEarlyBirdEnd').disabled = !on;
      drawCatRows();
    };
    if ($('#hcStaggeredStart')) {
      $('#hcStaggeredStart').onchange = () => {
        drawCatRows();
      };
    }
    C.bindDateTime24($('#hcRaceStart'), drawCatRows);
    $('#hcRaceType').onchange = drawCatRows;
    drawCatRows();

    C.attachSmartEventNameTranslator($('#hcNameZh'), $('#hcNameEn'), {
      statusEl: $('#hcNameEnHint'),
      localBtn: $('#btnHcLocalEn'),
      cloudBtn: $('#btnHcCloudEn'),
      getCloudCfg: () => ({ gasUrl: State.gasUrl, syncMode: State.syncMode })
    });

    $('#btnHcAddCat').onclick = () => {
      const nextLetter = String.fromCharCode(65 + (hostCreateCats.length % 26));
      hostCreateCats.push({ name: '42.195K 全馬組', distanceKm: 42.195, timeLimitHours: 6, fee: 1200, earlyBirdFee: 1000, bibPrefix: nextLetter, quota: 200, isWarrior800: false });
      drawCatRows();
    };

    const syncHcPayModeUI = () => {
      const isPu = Boolean(C.PAYUNi_FEATURE_ENABLED && $('#hcPayMode')?.value === 'ONLINE_PAYUNi');
      if ($('#hcBankRow')) $('#hcBankRow').classList.toggle('hidden', isPu);
      if ($('#hcPayuniRow')) $('#hcPayuniRow').classList.toggle('hidden', !isPu);
      if ($('#hcBankAccount')) $('#hcBankAccount').required = !isPu;
    };
    if ($('#hcPayMode')) $('#hcPayMode').onchange = syncHcPayModeUI;
    syncHcPayModeUI();

    $('#hostCreateEventForm').onsubmit = async (e) => {
      e.preventDefault();
      const nameZh = $('#hcNameZh').value.trim();
      if (!nameZh) return toast('請輸入活動名稱', 'warn');
      const rawStart = ($('#hcRaceStart').value || '').trim();
      const rawRegStart = ($('#hcRegStart').value || '').trim();
      const rawRegEnd = ($('#hcRegEnd').value || '').trim();
      const ebOn = Boolean($('#hcEarlyBird').checked);
      const rawEbEnd = ebOn ? ($('#hcEarlyBirdEnd').value || '').trim() : '';
      const chain = C.validateEventDateChain({
        regStart: rawRegStart, regEnd: rawRegEnd, raceStart: rawStart,
        earlyBirdEnabled: ebOn, earlyBirdEnd: rawEbEnd
      });
      if (!chain.ok) return toast(`🔒 時間鏈防呆：${chain.reason}`, 'error');

      const payMode = (C.PAYUNi_FEATURE_ENABLED && $('#hcPayMode').value === 'ONLINE_PAYUNi') ? 'ONLINE_PAYUNi' : 'MANUAL_ATM';
      const bankAccount = ($('#hcBankAccount')?.value || '').trim();
      const payuniMerId = ($('#hcPayuniMerId')?.value || '').trim();
      const payuniMode = ($('#hcPayuniMode')?.value || 'sandbox').trim() === 'production' ? 'production' : 'sandbox';
      const payuniHashKey = ($('#hcPayuniHashKey')?.value || '').trim();
      const payuniHashIv = ($('#hcPayuniHashIv')?.value || '').trim();
      if (payMode === 'MANUAL_ATM' && !bankAccount) {
        return toast('🏦 銀行轉帳模式必填「指定匯款帳號」', 'error');
      }
      if (payMode === 'ONLINE_PAYUNi') {
        if (!payuniMerId) { $('#hcPayuniMerId')?.focus(); return toast('💳 統一金流模式必填「商店代號 (MerID)」', 'error'); }
        if (payuniHashKey.length !== 32) { $('#hcPayuniHashKey')?.focus(); return toast('💳 統一金流模式必填 32 碼「Hash Key」', 'error'); }
        if (payuniHashIv.length !== 16) { $('#hcPayuniHashIv')?.focus(); return toast('💳 統一金流模式必填 16 碼「Hash IV」', 'error'); }
      }

      if (ebOn) {
        for (const c of hostCreateCats) {
          const bf = Number(c.fee || 0);
          const ef = Number(c.earlyBirdFee || 0);
          if (!ef || ef <= 0 || ef >= bf) {
            return toast(`🐤 勾選早鳥價時，組別「${c.name}」早鳥金額為必填且須小於原價 NT$${bf}`, 'error');
          }
        }
      }

      const stagOn = Boolean($('#hcStaggeredStart')?.checked);
      let raceStartNorm = rawStart.replace('T', ' ') + (rawStart.length === 16 ? ':00' : '');
      if (stagOn) {
        const validStarts = [];
        for (const c of hostCreateCats) {
          const cs = String(c.customRaceStart || '').trim() || raceStartNorm;
          const cChain = C.validateEventDateChain({
            regStart: rawRegStart, regEnd: rawRegEnd, raceStart: cs,
            earlyBirdEnabled: ebOn, earlyBirdEnd: rawEbEnd
          });
          if (!cChain.ok) {
            return toast(`🔒 組別「${c.name}」起跑時間防呆：${cChain.reason}`, 'error');
          }
          validStarts.push(cs);
        }
        if (validStarts.length) {
          validStarts.sort((a, b) => (C.parseDateTime(a)?.getTime() || 0) - (C.parseDateTime(b)?.getTime() || 0));
          raceStartNorm = validStarts[0];
        }
      }
      const raceType = $('#hcRaceType').value === 'lap_timed' ? 'lap_timed' : 'distance';
      const isLap = raceType === 'lap_timed';
      const status = $('#hcStatus').value === 'draft' ? 'draft' : 'open';
      const ebEndNorm = ebOn ? C.normalizeEarlyBirdEnd(rawEbEnd) : '';

      const newSchema = C.defaultFormSchema(payMode);
      newSchema.earlyBirdEnabled = ebOn;
      newSchema.earlyBirdEnd = ebEndNorm;
      newSchema.bankInfo = {
        bankCode: ($('#hcBankCode')?.value || '').trim(),
        bankName: ($('#hcBankName')?.value || '').trim(),
        bankAccount,
        bankAccountName: ($('#hcBankAccountName')?.value || '').trim()
      };
      newSchema.addons = [
        { code: 'chip_buy', name: '晶片採購', price: Math.max(0, Number($('#hcAddonChipPrice').value || 0)), enabled: Boolean($('#hcAddonChip').checked) },
        { code: 'lodging', name: '住宿預訂價', price: Math.max(0, Number($('#hcAddonLodgingPrice').value || 0)), enabled: Boolean($('#hcAddonLodging').checked) },
        { code: 'sport_gear', name: '運動用品加購價', price: Math.max(0, Number($('#hcAddonGearPrice').value || 0)), enabled: Boolean($('#hcAddonGear').checked) }
      ];
      newSchema.customFields = $('#hcAddonNote').checked ? [{ ...C.DEFAULT_ADDONS_NOTE_FIELD }] : [];

      const evId = `TUR-${Date.now().toString().slice(-6)}`;
      const lapDist = isLap ? 1.0 : 0;
      const ev = {
        eventId: evId,
        ownerUsername: u.username,
        nameZh,
        nameEn: ($('#hcNameEn')?.value || '').trim() || C.zhToEnEventName(nameZh),
        organizerZh: $('#hcOrganizer').value.trim() || u.displayName || 'TUR 台灣超級跑者',
        organizerEn: 'TUR',
        location: $('#hcLocation').value.trim(),
        raceType,
        lapDistanceKm: lapDist,
        debounceSeconds: 15,
        status,
        regStart: `${chain.regStart} 00:00:00`,
        regEnd: `${chain.regEnd} 23:59:59`,
        raceStart: raceStartNorm,
        maxQuota: (() => {
          const catSum = hostCreateCats.reduce((s, c) => s + Math.max(0, Number(c.quota || 0)), 0);
          return catSum > 0 ? catSum : Math.max(10, Number($('#hcMaxQuota').value || 500));
        })(),
        bannerUrl: isLap ? 'photo-stadium' : 'photo-road',
        brochureText: '',
        formSchemaJson: JSON.stringify(newSchema),
        certConfigJson: JSON.stringify({ ...C.defaultCertConfig(), raceDirectorName: ($('#hcDirector')?.value || '').trim() }),
        payuniMerId: payMode === 'ONLINE_PAYUNi' ? payuniMerId : '',
        payuniMode: payMode === 'ONLINE_PAYUNi' ? payuniMode : 'sandbox',
        payuniConfigured: false
      };

      const cats = hostCreateCats.map((c, idx) => {
        const baseFee = Math.max(0, Number(c.fee || 0));
        const rawEb = ebOn ? Math.max(0, Number(c.earlyBirdFee || 0)) : 0;
        const validEb = (rawEb > 0 && rawEb < baseFee) ? rawEb : 0;
        return {
          catId: `CAT-${evId}-${idx + 1}`,
          eventId: evId,
          name: c.name || `組別 ${idx + 1}`,
          distanceKm: isLap ? 0 : Math.max(0.001, Number(Number(c.distanceKm || 42.195).toFixed(3))),
          timeLimitHours: Math.max(0.5, Number(c.timeLimitHours || 8)),
          fee: baseFee,
          earlyBirdFee: validEb,
          bibPrefix: String(c.bibPrefix || String.fromCharCode(65 + idx)).toUpperCase(),
          bibStartNum: '001',
          quota: Math.max(1, Number(c.quota || 200)),
          customRaceStart: stagOn ? (String(c.customRaceStart || '').trim() || raceStartNorm) : '',
          isWarrior800: Boolean(c.isWarrior800 || C.isEventNameWarrior800(nameZh))
        };
      });

      const maxDist = Math.max(1, ...cats.map((c) => Number(c.distanceKm || 0)));
      const sts = C.buildDefaultEventStations({
        eventId: evId,
        raceType,
        maxDistKm: maxDist,
        lapDistKm: lapDist,
        defaultPasscode: '1234'
      });

      const autoOps = [];
      for (const st of sts) {
        const op = C.buildAutoStationOperatorUser({
          event: ev,
          station: st,
          users: State.users,
          fallbackOwner: State.currentUser?.username || '',
          defaultPassword: '1234'
        });
        if (op) {
          State.users.push(op);
          autoOps.push(op);
        }
      }
      const saveRes = await saveEventSecurely(ev, payMode === 'ONLINE_PAYUNi' ? { hashKey: payuniHashKey, hashIv: payuniHashIv } : {});
      if (!saveRes || !saveRes.ok) {
        return toast(saveRes?.error || '儲存活動失敗', 'error');
      }
      if ($('#hcPayuniHashKey')) $('#hcPayuniHashKey').value = '';
      if ($('#hcPayuniHashIv')) $('#hcPayuniHashIv').value = '';
      State.events.push(ev);
      State.categories.push(...cats);
      State.stations.push(...sts);
      await C.TurDB.bulkPut('categories', cats);
      await C.TurDB.bulkPut('stations', sts);
      if (autoOps.length) await C.TurDB.bulkPut('users', autoOps);
      for (const cat of cats) await enqueueSync('saveCategory', { category: cat }, false);
      for (const st of sts) await enqueueSync('saveStation', { station: st }, false);
      for (const op of autoOps) await enqueueSync('saveUser', { user: op }, false);
      if (isCloudSyncEnabled()) syncPushNow(true);

      State.hostReconEventId = evId;
      State.z1EventId = evId;
      toast(`✅ 已建立活動「${nameZh}」（${cats.length} 組・${sts.length} 站已自動配帳，預設密碼 1234）${status === 'open' ? '並立即開放報名！' : '（草稿）'}`, 'success');
      if (status === 'open') {
        switchView('public-home');
      } else {
        State.hostSubTab = 'recon';
        renderHostOps();
      }
    };
  }

  function renderHostReconView(container, managed, isSuper) {
    if (!managed.length) {
      container.innerHTML = '<div class="p-8 text-center text-slate-400 border border-dashed rounded-xl">目前尚無進行中活動，請先切換至「建立活動」新增賽事。</div>';
      return;
    }
    if (!managed.some((e) => e.eventId === State.hostReconEventId)) {
      State.hostReconEventId = managed[0].eventId;
    }
    const activeEv = managed.find((e) => e.eventId === State.hostReconEventId);

    container.innerHTML = `
      <div class="space-y-3">
        <div class="font-black text-slate-800">點選要核帳對帳的活動（${managed.length} 場）</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${managed.map((ev) => {
            const parts = State.participants.filter((p) => p.eventId === ev.eventId && String(p.payStatus).toUpperCase() !== 'CANCELLED');
            const unpaid = parts.filter((p) => ['UNPAID', 'PENDING_PAY'].includes(String(p.payStatus || '').toUpperCase())).length;
            const paid = parts.filter((p) => String(p.payStatus || '').toUpperCase() === 'PAID').length;
            const isSel = ev.eventId === State.hostReconEventId;
            return `
              <button type="button" data-host-pick-ev="${ev.eventId}" class="text-left p-3 rounded-xl border-2 transition ${isSel ? 'border-emerald-600 bg-emerald-50 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-400'}">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-black text-slate-900 truncate">${C.escapeHtml(ev.nameZh)}</span>
                  ${unpaid > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black shrink-0">待核 ${unpaid}</span>` : '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">已核清</span>'}
                </div>
                <div class="text-[11px] text-slate-500 mono mt-1 flex flex-wrap items-center justify-between gap-1">
                  <span>報名 ${parts.length} ｜ 已繳 ${paid}${isSuper ? ` ｜ 承辦 ${C.escapeHtml(ev.ownerUsername || '-')}` : ''}</span>
                  ${C.isEventBibConfirmed(ev) ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">✅ 已定案配號</span>' : '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">⏳ 未確認配號</span>'}
                </div>
              </button>`;
          }).join('')}
        </div>
        <div id="hostReconDetail" class="pt-2 border-t space-y-4"></div>
      </div>`;

    $$('[data-host-pick-ev]').forEach((b) => {
      b.onclick = () => {
        State.hostReconEventId = b.dataset.hostPickEv;
        renderHostReconView(container, managed, isSuper);
      };
    });

    if (activeEv) {
      const zNow = getZ();
      if (zNow && zNow.renderZ1Recon) {
        zNow.renderZ1Recon(AppBridge, activeEv, '#hostReconDetail');
      } else {
        const hostEl = $('#hostReconDetail');
        if (hostEl) hostEl.innerHTML = '<div class="p-4 text-center text-xs text-slate-500">⏳ 載入對帳模組中…</div>';
        ensureZonesLoaded().then((zMod) => {
          if (zMod && zMod.renderZ1Recon && $('#hostReconDetail')) {
            zMod.renderZ1Recon(AppBridge, activeEv, '#hostReconDetail');
          }
        }).catch(() => {});
      }
    }
  }

  /* --------------------------------------------------------------------------
   * View A & B: Public Frontstage (YYYY年 MM月 Grouping + Dual-Track Checkout)
   * -------------------------------------------------------------------------- */
  function openMemberGateModal(onSuccessAction) {
    State.pendingMemberAction = typeof onSuccessAction === 'function' ? onSuccessAction : null;
    const m = $('#memberGateModal');
    if (m) m.classList.remove('hidden');
    else openMemberModal('login');
  }

  function requireMemberForRegistration(actionFn) {
    if (State.currentMember) {
      if (typeof actionFn === 'function') actionFn();
      return true;
    }
    openMemberGateModal(actionFn);
    return false;
  }

  function resumePendingMemberAction() {
    const fn = State.pendingMemberAction;
    State.pendingMemberAction = null;
    if (typeof fn === 'function') fn();
  }

  async function refreshEventComments(evId = '', includeHidden = false) {
    if (!isCloudSyncEnabled()) {
      return (State.eventComments || []).filter((c) => (!evId || c.eventId === evId) && (includeHidden || String(c.status || 'VISIBLE').toUpperCase() === 'VISIBLE'));
    }
    try {
      const params = { action: 'getEventComments' };
      if (evId) params.eventId = evId;
      if (includeHidden) params.includeHidden = '1';
      const res = await C.gasGet(State.gasUrl, params, { timeoutMs: 15000 });
      if (res && res.ok && Array.isArray(res.comments)) {
        if (evId) {
          State.eventComments = [
            ...(State.eventComments || []).filter((c) => c.eventId !== evId),
            ...res.comments
          ];
        } else {
          State.eventComments = res.comments;
        }
        await C.TurDB.clearAndFill('eventComments', State.eventComments);
        return res.comments;
      }
    } catch (_) {}
    return (State.eventComments || []).filter((c) => (!evId || c.eventId === evId) && (includeHidden || String(c.status || 'VISIBLE').toUpperCase() === 'VISIBLE'));
  }

  function openEventScoresAndCert(evId) {
    if (!evId) return;
    const ev = (State.events || []).find((e) => e.eventId === evId);
    const go = () => {
      if (ev && String(ev.status || '').toLowerCase() === 'finished') {
        if (global.TurScores?.openHistoryForEvent) {
          global.TurScores.openHistoryForEvent(AppBridge, ev);
        } else {
          State.scoreSubTab = 'history';
          switchView('scores');
        }
        return;
      }
      if (global.TurScores?.openLiveForEvent) {
        global.TurScores.openLiveForEvent(AppBridge, evId, 'ranking', { fromTimingWarRoom: false });
      } else {
        State.scoreSubTab = 'live';
        switchView('scores');
      }
    };
    if (global.TurScores) go();
    else C.ensureAppModule('scores').then(() => go());
  }

  function getVisibleCommentsForEvent(evId) {
    return (State.eventComments || [])
      .filter((c) => c && c.eventId === evId && String(c.status || 'VISIBLE').toUpperCase() === 'VISIBLE')
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  function renderEventCommentBoard(evId) {
    const host = document.getElementById(`eventCommentPanel_${evId}`);
    if (!host) return;
    const isOpen = State.openCommentEventIds.has(evId);
    host.classList.toggle('hidden', !isOpen);
    if (!isOpen) return;

    const list = getVisibleCommentsForEvent(evId);
    const cntBadge = document.querySelector(`[data-cmt-count="${evId}"]`);
    if (cntBadge) cntBadge.textContent = String(list.length);

    const isCloud = isCloudSyncEnabled();
    const mem = State.currentMember;
    const badgeHtml = (b) => {
      if (b === '本場完賽') return '<span class="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-black">🏆 本場完賽</span>';
      if (b === '本場參賽') return '<span class="px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-900 border border-sky-300 text-[10px] font-black">🏅 本場參賽</span>';
      return '<span class="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 text-[10px] font-bold">👤 會員</span>';
    };

    const composerHtml = !isCloud
      ? '<div class="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-[11px] font-bold">📴 目前為單機離線模式，請切換至🌐雲端連線模式即可發表留言。</div>'
      : (mem
        ? `
          <div class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
            <div class="flex items-center justify-between text-[11px]">
              <span class="font-black text-slate-800">✍️ 會員留言：<b>${C.escapeHtml(mem.name)}</b></span>
              <span data-cmt-char="${C.escapeHtml(evId)}" class="mono text-slate-400">0 / 500</span>
            </div>
            <textarea data-cmt-input="${C.escapeHtml(evId)}" rows="2" maxlength="500" placeholder="輸入給承辦單位或跑友的提問、賽道心得（上限 500 字）…" class="w-full px-2.5 py-1.5 border rounded-lg text-xs bg-slate-50 focus:bg-white focus:border-sky-500 focus:outline-none"></textarea>
            <div class="flex items-center justify-between gap-2">
              <span class="text-[10px] text-slate-400">純文字安全防護・連續留言冷卻 30 秒</span>
              <button type="button" data-cmt-submit="${C.escapeHtml(evId)}" class="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black text-xs shadow-sm">📨 送出留言</button>
            </div>
          </div>`
        : `
          <div class="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2">
            <span class="text-[11px] font-bold text-indigo-950">🔐 登入跑者會員即可於本活動留言提問或分享完賽心得</span>
            <button type="button" data-cmt-login="${C.escapeHtml(evId)}" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-sm">🔐 請先登入會員即可留言</button>
          </div>`);

    const itemsHtml = list.length
      ? list.map((cm) => {
          const isMine = Boolean(mem && mem.memberId && String(cm.memberId || '') === String(mem.memberId));
          const hasReply = Boolean(String(cm.replyContent || '').trim());
          const canEditDel = isMine && !hasReply && isCloud;
          return `
            <div class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="font-black text-slate-900">${C.escapeHtml(cm.authorName || '跑者')}</span>
                  ${badgeHtml(cm.authorBadge || '會員')}
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="mono text-[10px] text-slate-400">${C.escapeHtml(String(cm.createdAt || '').slice(0, 16))}</span>
                  ${canEditDel ? `
                    <button type="button" data-cmt-edit="${C.escapeHtml(cm.commentId)}" data-cmt-ev="${C.escapeHtml(evId)}" class="px-1.5 py-0.5 rounded bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold text-[10px] border border-sky-200">✏️ 編輯</button>
                    <button type="button" data-cmt-del="${C.escapeHtml(cm.commentId)}" data-cmt-ev="${C.escapeHtml(evId)}" class="px-1.5 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[10px] border border-rose-200">🗑️ 刪除</button>
                  ` : ''}
                </div>
              </div>
              <div class="text-xs text-slate-800 whitespace-pre-wrap break-words leading-relaxed">${C.escapeHtml(cm.content || '')}</div>
              ${hasReply ? `
                <div class="p-2 rounded-lg bg-sky-50 border-l-4 border-sky-500 space-y-0.5">
                  <div class="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                    <span class="font-black text-sky-900">🏟️ 承辦人回覆${cm.replyBy ? `（${C.escapeHtml(cm.replyBy)}）` : ''}</span>
                    <span class="mono text-sky-700">${C.escapeHtml(String(cm.repliedAt || '').slice(0, 16))}</span>
                  </div>
                  <div class="text-xs text-slate-800 whitespace-pre-wrap break-words leading-relaxed">${C.escapeHtml(cm.replyContent || '')}</div>
                </div>` : ''}
            </div>`;
        }).join('')
      : '<div class="py-4 text-center text-slate-400 text-xs">目前尚無留言，歡迎成為第一位留言的跑友！</div>';

    host.innerHTML = `
      <div class="mt-2 pt-2.5 border-t border-slate-200 bg-slate-50/90 rounded-xl p-2.5 space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="font-black text-xs text-slate-800">💬 活動專屬留言板（${list.length} 則）</span>
          <button type="button" data-cmt-refresh="${C.escapeHtml(evId)}" class="px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 text-[10px] font-bold text-slate-600">🔄 刷新</button>
        </div>
        ${composerHtml}
        <div class="space-y-2 max-h-72 overflow-y-auto pr-0.5">${itemsHtml}</div>
      </div>`;

    const ta = host.querySelector(`[data-cmt-input="${evId}"]`);
    const ch = host.querySelector(`[data-cmt-char="${evId}"]`);
    if (ta && ch) {
      ta.oninput = () => { ch.textContent = `${ta.value.length} / 500`; };
    }
    const loginBtn = host.querySelector(`[data-cmt-login="${evId}"]`);
    if (loginBtn) {
      loginBtn.onclick = () => {
        State.pendingMemberAction = () => {
          State.openCommentEventIds.add(evId);
          renderPublicHome();
        };
        openMemberModal('login');
      };
    }
    const refBtn = host.querySelector(`[data-cmt-refresh="${evId}"]`);
    if (refBtn) {
      refBtn.onclick = async () => {
        refBtn.disabled = true;
        await refreshEventComments(evId, false);
        renderEventCommentBoard(evId);
      };
    }
    const subBtn = host.querySelector(`[data-cmt-submit="${evId}"]`);
    if (subBtn && ta) {
      subBtn.onclick = async () => {
        if (!isCloudSyncEnabled()) return toast('📴 離線模式不支援送出留言，請切換至🌐雲端連線', 'error');
        if (!State.currentMember) return openMemberModal('login');
        const clean = C.sanitizeCommentText(ta.value, 500);
        if (!clean) return toast('請輸入留言內容', 'warn');
        const lastTs = State.lastCommentAtByMember[State.currentMember.memberId] || 0;
        const diffSec = Math.floor((Date.now() - lastTs) / 1000);
        if (lastTs && diffSec < 30) {
          return toast(`⏳ 連續留言防洗版保護：請於 ${30 - diffSec} 秒後再送出`, 'warn');
        }
        subBtn.disabled = true;
        subBtn.textContent = '⏳ 送出中…';
        try {
          const res = await C.gasPost(State.gasUrl, {
            action: 'addEventComment',
            eventId: evId,
            memberId: State.currentMember.memberId,
            memberToken: State.memberToken || '',
            idCard: State.currentMember.idCard || '',
            content: clean
          }, { timeoutMs: 20000 });
          if (!res || !res.ok) throw new Error(res?.error || '留言送出失敗');
          State.lastCommentAtByMember[State.currentMember.memberId] = Date.now();
          if (res.comment) {
            State.eventComments = [res.comment, ...(State.eventComments || []).filter((x) => x.commentId !== res.comment.commentId)];
            await C.TurDB.put('eventComments', res.comment);
          }
          renderEventCommentBoard(evId);
          toast('✅ 留言已送出！', 'success');
        } catch (err) {
          toast(`留言失敗：${err.message}`, 'error');
          subBtn.disabled = false;
          subBtn.textContent = '📨 送出留言';
        }
      };
    }
    host.querySelectorAll('[data-cmt-edit]').forEach((eb) => {
      eb.onclick = async () => {
        const cid = eb.dataset.cmtEdit;
        const cm = (State.eventComments || []).find((x) => x.commentId === cid);
        if (!cm || !State.currentMember) return;
        const nextTxt = prompt('✏️ 編輯您的留言（上限 500 字）：', cm.content || '');
        if (nextTxt === null) return;
        const clean = C.sanitizeCommentText(nextTxt, 500);
        if (!clean) return toast('留言內容不可為空白', 'warn');
        try {
          const res = await C.gasPost(State.gasUrl, {
            action: 'updateOrDeleteComment',
            commentId: cid,
            memberId: State.currentMember.memberId,
            memberToken: State.memberToken || '',
            idCard: State.currentMember.idCard || '',
            op: 'update',
            content: clean
          }, { timeoutMs: 18000 });
          if (!res || !res.ok) throw new Error(res?.error || '更新失敗');
          cm.content = clean;
          await C.TurDB.put('eventComments', cm);
          renderEventCommentBoard(evId);
          toast('✅ 已更新留言內容', 'success');
        } catch (err) {
          toast(`更新失敗：${err.message}`, 'error');
        }
      };
    });
    host.querySelectorAll('[data-cmt-del]').forEach((db) => {
      db.onclick = async () => {
        const cid = db.dataset.cmtDel;
        if (!State.currentMember) return;
        if (!confirm('確定刪除此則留言嗎？刪除後無法復原。')) return;
        try {
          const res = await C.gasPost(State.gasUrl, {
            action: 'updateOrDeleteComment',
            commentId: cid,
            memberId: State.currentMember.memberId,
            memberToken: State.memberToken || '',
            idCard: State.currentMember.idCard || '',
            op: 'delete'
          }, { timeoutMs: 18000 });
          if (!res || !res.ok) throw new Error(res?.error || '刪除失敗');
          State.eventComments = (State.eventComments || []).filter((x) => x.commentId !== cid);
          await C.TurDB.remove('eventComments', cid);
          renderEventCommentBoard(evId);
          toast('🗑️ 已刪除留言', 'info');
        } catch (err) {
          toast(`刪除失敗：${err.message}`, 'error');
        }
      };
    });
  }

  function compareEventByRaceDate(a, b, desc = false) {
    const norm = (ev) => {
      const s = String(ev?.raceStart || '').trim();
      return /^\d{4}-\d{2}-\d{2}/.test(s) ? s : '';
    };
    const da = norm(a);
    const db = norm(b);
    if (da !== db) {
      if (!da) return 1;
      if (!db) return -1;
      return desc ? db.localeCompare(da) : da.localeCompare(db);
    }
    const ra = String(a?.regStart || '').trim();
    const rb = String(b?.regStart || '').trim();
    return desc ? rb.localeCompare(ra) : ra.localeCompare(rb);
  }

  function formatRaceDateDisplay(rawStr) {
    const s = String(rawStr || '').trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/);
    if (!m) {
      return {
        hasDate: false,
        datePart: '',
        weekday: '',
        timePart: '',
        monthKey: '活動日期待定',
        shortBadge: '活動日期待定',
        fullLabel: '待公告'
      };
    }
    const [, y, mo, d, hm] = m;
    const dt = new Date(Number(y), Number(mo) - 1, Number(d));
    const wd = ['日', '一', '二', '三', '四', '五', '六'][dt.getDay()] || '';
    const datePart = `${y}-${mo}-${d}`;
    const shortBadge = wd ? `${datePart} (${wd})` : datePart;
    const fullLabel = hm ? `${shortBadge} ${hm}` : shortBadge;
    return {
      hasDate: true,
      datePart,
      weekday: wd,
      timePart: hm || '',
      monthKey: `${y}年 ${mo}月`,
      shortBadge,
      fullLabel
    };
  }

  function renderBanner2x1VisualHtml(bannerUrl, altText = '') {
    const asset = C.resolveBannerAsset ? C.resolveBannerAsset(bannerUrl) : { kind: 'gradient', css: 'linear-gradient(135deg,#0f172a,#1e3a8a)' };
    if (asset.kind === 'custom' || asset.kind === 'photo') {
      const safeSrc = C.escapeHtml(asset.img);
      const safeAlt = C.escapeHtml(altText || '活動橫幅');
      const pos = asset.kind === 'photo' && asset.pos ? C.escapeHtml(asset.pos) : 'center center';
      return `
        <img src="${safeSrc}" alt="${safeAlt}" class="tur-banner-img absolute inset-0 pointer-events-none select-none" style="width:100%;height:100%;object-fit:cover;display:block;object-position:${pos};" />
        <div class="absolute inset-0 bg-gradient-to-b from-slate-950/30 via-slate-950/15 to-slate-950/70 pointer-events-none"></div>`;
    }
    return `<div class="absolute inset-0 pointer-events-none" style="background:${asset.css};"></div>`;
  }

  function renderPublicHome() {
    const tab = State.publicHomeTab === 'finished' ? 'finished' : 'open';
    State.publicHomeTab = tab;
    const isFinishedTab = tab === 'finished';

    const openEvents = State.events
      .filter((e) => e.status !== 'finished' && e.status !== 'draft')
      .sort((a, b) => compareEventByRaceDate(a, b, false));
    const finishedEvents = State.events
      .filter((e) => e.status === 'finished')
      .sort((a, b) => compareEventByRaceDate(a, b, true));

    const focusedEvId = String(State.focusedEventId || '').trim();
    const focusedEv = focusedEvId ? State.events.find((e) => e.eventId === focusedEvId) : null;
    if (focusedEv) {
      State.publicHomeTab = focusedEv.status === 'finished' ? 'finished' : 'open';
    }
    const effectiveFinishedTab = focusedEv ? (focusedEv.status === 'finished') : isFinishedTab;

    if ($('#publicHomeTitle')) {
      $('#publicHomeTitle').textContent = focusedEv
        ? `🎯 ${focusedEv.nameZh}`
        : (effectiveFinishedTab ? '📦 已結案' : '🏁 開放報名賽事');
    }
    if ($('#btnPubTabOpen')) {
      $('#btnPubTabOpen').textContent = `🏁 開放報名 (${openEvents.length})`;
      $('#btnPubTabOpen').className = `px-3 py-1 rounded-lg transition ${!effectiveFinishedTab && !focusedEv ? 'bg-amber-400 text-slate-950 font-black shadow' : 'text-sky-100 hover:bg-white/10 font-bold'}`;
      $('#btnPubTabOpen').onclick = () => { State.focusedEventId = ''; State.publicHomeTab = 'open'; renderPublicHome(); };
    }
    if ($('#btnPubTabFinished')) {
      $('#btnPubTabFinished').textContent = `📦 已結案 (${finishedEvents.length})`;
      $('#btnPubTabFinished').className = `px-3 py-1 rounded-lg transition ${effectiveFinishedTab && !focusedEv ? 'bg-amber-400 text-slate-950 font-black shadow' : 'text-sky-100 hover:bg-white/10 font-bold'}`;
      $('#btnPubTabFinished').onclick = () => { State.focusedEventId = ''; State.publicHomeTab = 'finished'; renderPublicHome(); };
    }

    const container = $('#publicEventGroups');
    const targetEvents = focusedEv ? [focusedEv] : (effectiveFinishedTab ? finishedEvents : openEvents);
    if (!targetEvents.length) {
      container.innerHTML = focusedEvId
        ? `<div class="bg-white p-8 rounded-2xl border text-center space-y-3"><div class="text-slate-600 font-bold">查無指定活動（${C.escapeHtml(focusedEvId)}），可能正在同步雲端資料或活動已下架。</div><button type="button" id="btnPubShowAllEvents" class="px-4 py-2 rounded-xl bg-slate-900 text-amber-300 font-black text-xs">← 瀏覽全部活動</button></div>`
        : `<div class="bg-white p-10 rounded-2xl border text-center text-slate-400">${effectiveFinishedTab ? '目前尚無已結案的活動可供回顧。' : '目前暫無開放報名的賽事。'}</div>`;
      if ($('#btnPubShowAllEvents')) $('#btnPubShowAllEvents').onclick = () => { State.focusedEventId = ''; renderPublicHome(); };
      return;
    }

    const grouped = new Map();
    targetEvents.forEach((ev) => {
      const label = formatRaceDateDisplay(ev.raceStart).monthKey;
      if (!grouped.has(label)) grouped.set(label, []);
      grouped.get(label).push(ev);
    });

    const focusBannerHtml = focusedEv ? `
      <div class="bg-slate-900 text-white px-4 py-2.5 rounded-2xl border border-sky-500/40 flex flex-wrap items-center justify-between gap-2 text-xs shadow">
        <div class="font-bold text-sky-200">🎯 單一活動專屬連結直達頁 · <span class="text-amber-300 font-black">${C.escapeHtml(focusedEv.nameZh)}</span></div>
        <button type="button" id="btnPubShowAllEvents" class="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-black">← 瀏覽全部活動</button>
      </div>` : '';

    container.innerHTML = focusBannerHtml + [...grouped.entries()].map(([monthLabel, evs]) => `
      <div class="space-y-3">
        <h2 class="font-black text-base text-slate-800 flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full ${effectiveFinishedTab ? 'bg-indigo-500' : 'bg-amber-500'}"></span>${C.escapeHtml(monthLabel)}
        </h2>
        <div class="grid grid-cols-1 ${focusedEv ? 'max-w-xl mx-auto' : 'md:grid-cols-2 lg:grid-cols-3'} gap-4">
          ${evs.map((ev) => {
            const evActiveParts = State.participants.filter((p) => p.eventId === ev.eventId && String(p.payStatus).toUpperCase() !== 'CANCELLED');
            const regCnt = evActiveParts.length;
            const paidCnt = evActiveParts.filter((p) => String(p.payStatus).toUpperCase() === 'PAID').length;
            const cats = State.categories.filter((c) => c.eventId === ev.eventId);
            const effQuota = C.getEffectiveEventQuota ? C.getEffectiveEventQuota(ev, cats).totalQuota : Number(ev.maxQuota || 0);
            const remainTotal = effQuota > 0 ? Math.max(0, effQuota - regCnt) : null;
            const quotaTxt = effQuota > 0 ? `${regCnt} / ${effQuota} 人（剩 ${remainTotal}）` : `${regCnt} 人（不限額）`;
            const isBibReady = C.isEventBibConfirmed(ev);
            const evIsFin = ev.status === 'finished';
            const evPayMode = C.getEventPaymentMode(ev);
            const payBadge = evPayMode === 'ONLINE_PAYUNi'
              ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">💳 線上金流</span>'
              : '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">🏦 銀行轉帳</span>';
            const winSt = C.getEventRegistrationWindowStatus(ev);
            const winBadge = isFinishedTab
              ? '<span class="px-2 py-0.5 rounded-full bg-slate-900/85 border border-amber-400/70 text-amber-300 font-black">📦 已圓滿結案</span>'
              : (winSt.open
                ? '<span class="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-black">報名中</span>'
                : `<span class="px-2 py-0.5 rounded-full bg-rose-500 text-white font-black">${C.escapeHtml(winSt.code === 'not_started' ? '尚未開放' : '🔒 報名已截止')}</span>`);
            const raceDateInfo = formatRaceDateDisplay(ev.raceStart);
            const evSched = C.getEventScheduleSummary(ev, State.categories);
            const cardDateLabel = evSched.isMultiDay
              ? `${evSched.dateRangeText}（跨日）`
              : raceDateInfo.fullLabel;
            const staggeredPill = (!evSched.isMultiDay && evSched.isStaggered)
              ? '<span class="ml-1 px-1.5 py-0.5 rounded bg-indigo-200/80 text-indigo-950 font-bold text-[10px] whitespace-nowrap">分時起跑</span>'
              : '';
            const cardShortBadge = evSched.isMultiDay ? evSched.dateRangeText : raceDateInfo.shortBadge;
            const regPeriodTxt = (winSt.regStart || winSt.regEnd) ? `${winSt.regStart || '-'} ~ ${winSt.regEnd || '-'}` : '依公告';
            const album = C.getEventPhotoAlbum(ev);
            const cmtCnt = getVisibleCommentsForEvent(ev.eventId).length;
            const cmtOpen = State.openCommentEventIds.has(ev.eventId);

            return `
              <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition">
                <div class="tur-banner-2x1 bg-slate-900 p-3.5 sm:p-4 flex flex-col justify-between text-white">
                  ${renderBanner2x1VisualHtml(ev.bannerUrl, ev.nameZh)}
                  <div class="relative z-10 flex justify-between items-start text-[11px]">
                    <div class="flex flex-wrap gap-1">
                      <span class="px-2 py-0.5 rounded-full bg-black/50 font-bold backdrop-blur-xs">${ev.raceType === 'lap_timed' ? '🔁 繞圈計時賽' : '🏃 距離賽'}</span>
                    </div>
                    ${winBadge}
                  </div>
                  <div class="relative z-10 space-y-1">
                    <div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/75 border border-amber-300/60 text-amber-300 font-black text-[11px] mono shadow-sm">
                      <span>🏁</span><span>${C.escapeHtml(cardShortBadge)}</span>
                    </div>
                    <div class="font-black text-base leading-snug drop-shadow">${C.escapeHtml(ev.nameZh)}</div>
                    <div class="text-[11px] opacity-95 drop-shadow">${C.escapeHtml(ev.location || '')}</div>
                  </div>
                </div>
                <div class="p-4 flex-1 flex flex-col justify-between space-y-3 text-xs">
                  <div class="space-y-1.5">
                    ${isFinishedTab ? `
                      <div class="flex justify-between items-center gap-2 px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-950">
                        <span class="font-bold shrink-0 whitespace-nowrap">🏁 活動日期</span>
                        <b class="mono font-black text-indigo-900 text-right leading-snug">${C.escapeHtml(raceDateInfo.hasDate ? cardDateLabel : '已結案')}${raceDateInfo.hasDate ? staggeredPill : ''}</b>
                      </div>
                      <div class="flex justify-between gap-2 text-slate-600"><span class="shrink-0">🏢 主辦單位</span><b class="text-slate-800 text-right">${C.escapeHtml(ev.organizerZh || 'TUR 台灣超級跑者')}</b></div>
                      <div class="flex justify-between gap-2 text-slate-600"><span class="shrink-0">👥 參賽人數</span><b class="mono text-slate-900">${paidCnt} 人</b></div>
                      ${album.url && album.label ? `<div class="p-1.5 rounded-lg bg-pink-50 border border-pink-200 text-pink-900 font-bold text-[11px]">📸 ${C.escapeHtml(album.label)}</div>` : ''}
                    ` : `
                      <div class="flex justify-between items-center gap-2 px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-950">
                        <span class="font-bold shrink-0 whitespace-nowrap">🏁 活動日期</span>
                        <b class="mono font-black text-indigo-900 text-right leading-snug">${C.escapeHtml(cardDateLabel)}${staggeredPill}</b>
                      </div>
                      <div class="flex justify-between gap-2 text-slate-500 text-[11px]"><span class="shrink-0">📅 報名期間</span><span class="mono font-semibold text-slate-600 text-right">${C.escapeHtml(regPeriodTxt)}</span></div>
                      <div class="flex justify-between items-center gap-2 text-slate-600"><span class="shrink-0">繳費方式</span>${payBadge}</div>
                      <div class="flex justify-between gap-2 text-slate-600"><span class="shrink-0">名額</span><b class="mono text-slate-900">${quotaTxt}</b></div>
                    `}
                    <div class="flex flex-wrap gap-1 pt-1">
                      ${!isFinishedTab && C.isEarlyBirdActive(ev) ? `<span class="w-full px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 font-black text-[11px]">🐤 早鳥優惠至 ${C.getEventEarlyBirdConfig(ev).endTime.slice(0, 10)}</span>` : ''}
                      ${cats.map((c) => {
                        const pr = C.getEffectiveCategoryPrice(ev, c);
                        const specTxt = ev.raceType === 'lap_timed' ? `${c.timeLimitHours || 12}H` : `${C.formatDistanceKm(c.distanceKm)}km`;
                        const qMax = Math.max(0, Number(c.quota || 0));
                        if (evIsFin) {
                          return `<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">${C.escapeHtml(c.name)}(${specTxt})</span>`;
                        }
                        if (pr.isEarlyBird) {
                          const qPart = qMax > 0 ? `｜名額 ${qMax}` : '';
                          return `<span class="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold">${C.escapeHtml(c.name)}${qPart}｜早鳥 <b>NT$ ${Number(pr.fee || 0).toLocaleString()}</b></span>`;
                        }
                        const usedC = evActiveParts.filter((p) => p.catId === c.catId).length;
                        const qTag = qMax > 0 ? ` · 剩${Math.max(0, qMax - usedC)}/${qMax}` : '';
                        return `<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">${C.escapeHtml(c.name)}(${specTxt}${qTag}) NT$${Number(pr.fee || 0).toLocaleString()}</span>`;
                      }).join('')}
                    </div>
                  </div>
                  <div class="space-y-2">
                    <div class="grid ${isBibReady ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5">
                      ${isBibReady ? `<button type="button" data-open-roster-notice="${ev.eventId}" class="py-1.5 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-400 text-amber-950 font-black text-xs flex items-center justify-center gap-1 shadow-xs transition">📋 參賽名單</button>` : ''}
                      <button type="button" data-share-ev-link="${ev.eventId}" class="py-1.5 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-bold text-xs flex items-center justify-center gap-1 transition">🔗 分享活動</button>
                    </div>
                    ${evIsFin ? `
                      ${album.url ? `<a href="${C.escapeHtml(album.url)}" target="_blank" rel="noopener noreferrer" class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow transition">📸 活動剪影 ↗</a>` : ''}
                      <button type="button" data-open-ev-scores="${ev.eventId}" class="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition">🏆 成績與證書</button>
                      <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" data-open-brochure="${ev.eventId}" class="py-2 px-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 font-bold text-xs flex items-center justify-center gap-1 transition">📖 回顧簡章</button>
                        <button type="button" data-toggle-cmt="${ev.eventId}" class="py-2 px-2.5 rounded-xl ${cmtOpen ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-900'} border font-bold text-xs flex items-center justify-center gap-1 transition">💬 活動留言 (<span data-cmt-count="${ev.eventId}">${cmtCnt}</span>)</button>
                      </div>
                    ` : `
                      <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" data-open-brochure="${ev.eventId}" class="py-2 px-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 font-bold text-xs flex items-center justify-center gap-1 transition">📖 查看簡章</button>
                        <button type="button" data-toggle-cmt="${ev.eventId}" class="py-2 px-2.5 rounded-xl ${cmtOpen ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-900'} border font-bold text-xs flex items-center justify-center gap-1 transition">💬 活動留言 (<span data-cmt-count="${ev.eventId}">${cmtCnt}</span>)</button>
                      </div>
                      ${winSt.open ? (() => {
                        const myEvReg = State.currentMember
                          ? findActiveDuplicateParticipant(ev.eventId, { idCard: State.currentMember.idCard, memberId: State.currentMember.memberId })
                          : null;
                        const myEvCat = myEvReg ? cats.find((c) => c.catId === myEvReg.catId) : null;
                        const myPaid = myEvReg && String(myEvReg.payStatus || '').toUpperCase() === 'PAID';
                        return `
                          ${myEvReg ? `
                            <div class="px-2.5 py-1.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 font-black text-[11px] flex items-center justify-between gap-1.5">
                              <span>✅ 您已報名此場次${myEvCat ? `（${C.escapeHtml(myEvCat.name)}）` : ''}</span>
                              <span class="px-1.5 py-0.5 rounded-full text-[10px] ${myPaid ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-slate-950'}">${myPaid ? '已繳費' : '待對帳'}</span>
                            </div>` : ''}
                          <div class="grid grid-cols-2 gap-2">
                            <button data-open-reg="${ev.eventId}" data-reg-mode="solo" class="py-2.5 rounded-xl ${myEvReg ? 'bg-emerald-700 hover:bg-emerald-600 text-white' : 'bg-slate-900 hover:bg-slate-800 text-white'} font-black">${myEvReg ? '📋 查看我的報名' : '🏃 個人報名'}</button>
                            <button data-open-reg="${ev.eventId}" data-reg-mode="group" class="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black">👥 團體報名</button>
                          </div>`;
                      })() : `
                      <div class="p-2.5 rounded-xl bg-slate-100 text-slate-500 font-bold text-center">🔒 ${C.escapeHtml(winSt.label)}</div>`}
                    `}
                    <div id="eventCommentPanel_${ev.eventId}" class="${cmtOpen ? '' : 'hidden'}"></div>
                  </div>
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`).join('');

    const openBrochureModal = (evId) => {
      const ev = State.events.find((e) => e.eventId === evId);
      const modal = $('#brochureViewModal');
      if (!ev || !modal) return;
      $('#brochureModalTitle').textContent = ev.nameZh || '活動簡章';
      const winSt = C.getEventRegistrationWindowStatus(ev);
      const bSched = C.getEventScheduleSummary(ev, State.categories);
      const bStartTxt = bSched.isMultiDay
        ? `${bSched.dateRangeText}（跨日分組開跑）`
        : (bSched.isStaggered ? `${bSched.earliestStartStr} 起（分組開跑）` : (ev.raceStart || '待公告'));
      $('#brochureModalMeta').innerHTML = `
        <span>🏁 起跑：<b>${C.escapeHtml(bStartTxt)}</b></span>
        <span>📍 地點：<b>${C.escapeHtml(ev.location || '依簡章公告')}</b></span>
        <span>🏢 主辦：<b>${C.escapeHtml(ev.organizerZh || 'TUR')}</b></span>`;
      const bBanner = $('#brochureModalBanner');
      if (bBanner) {
        bBanner.innerHTML = renderBanner2x1VisualHtml(ev.bannerUrl, ev.nameZh);
        bBanner.classList.remove('hidden');
      }
      const html = C.renderBrochureHtml(ev.brochureText);
      const evCats = State.categories.filter((c) => c.eventId === ev.eventId);
      const schedTableHtml = evCats.length ? `
        <div class="mt-4 pt-3.5 border-t border-slate-200 space-y-2">
          <div class="font-black text-slate-900 text-sm flex items-center gap-1.5"><span>⏱️</span><span>各組別起跑與關門時間表</span></div>
          <div class="overflow-x-auto border rounded-xl">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-100 text-slate-700">
                <tr><th class="p-2">組別</th><th class="p-2">起跑時間</th><th class="p-2">限時</th><th class="p-2">關門時間</th></tr>
              </thead>
              <tbody class="divide-y bg-white">
                ${evCats.map((c) => {
                  const cs = C.getCategorySchedule(ev, c);
                  return `<tr>
                    <td class="p-2 font-bold text-slate-900">${C.escapeHtml(c.name)}</td>
                    <td class="p-2 mono font-semibold text-indigo-800">${C.escapeHtml(cs.startStr ? cs.startStr.slice(0, 16) : '待公告')}</td>
                    <td class="p-2 mono">${cs.timeLimitHours ? `${cs.timeLimitHours} 小時` : '-'}</td>
                    <td class="p-2 mono font-semibold text-amber-800">${C.escapeHtml(cs.cutoffStr ? cs.cutoffStr.slice(0, 16) : '-')}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>` : '';
      const routeCats = evCats.filter((c) => String(c.routeDesc || '').trim() || C.sanitizeSafeUrl(c.routeUrl));
      const routeSectionHtml = routeCats.length ? `
        <div class="mt-4 pt-3.5 border-t border-slate-200 space-y-2">
          <div class="font-black text-slate-900 text-sm flex items-center gap-1.5"><span>🗺️</span><span>各組別活動路線與軌跡圖</span></div>
          <div class="space-y-2">
            ${routeCats.map((c) => {
              const safeUrl = C.sanitizeSafeUrl(c.routeUrl);
              return `
                <div class="p-2.5 rounded-xl bg-sky-50/80 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div class="min-w-0 space-y-0.5">
                    <div class="font-black text-sky-950">${C.escapeHtml(c.name)}</div>
                    ${c.routeDesc ? `<div class="text-slate-700 leading-snug">${C.escapeHtml(c.routeDesc)}</div>` : ''}
                  </div>
                  ${safeUrl ? `<a href="${C.escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black shrink-0 shadow-sm">🗺️ 開啟軌跡圖</a>` : ''}
                </div>`;
            }).join('')}
          </div>
        </div>` : '';
      const evStationsForBrochure = C.sortEventStationsDefault(State.stations, ev.eventId)
        .filter((s) => {
          const cd = String(s.stationCode || '').trim().toUpperCase();
          return cd && cd !== 'WRITER' && String(s.stationType || '').toLowerCase() !== 'writer';
        });
      const ownerU = ev.ownerUsername
        ? (State.users || []).find((u) => u && String(u.username || '').trim().toLowerCase() === String(ev.ownerUsername || '').trim().toLowerCase())
        : null;
      const ownerEmailStr = String(ownerU?.email || '').trim();
      const stationSectionHtml = evStationsForBrochure.length ? `
        <div class="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
          <div class="font-black text-slate-900">📍 各管制站點明細（站名／里程／關門時間）</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            ${evStationsForBrochure.map((s) => {
              const cd = String(s.stationCode || '').toUpperCase();
              const kmTxt = Number(s.distanceKm || 0) > 0 ? `${C.formatDistanceKm(s.distanceKm)} km` : (cd === 'CHECKIN' ? '起點報到' : '主會場');
              const cutTxt = String(s.cutoffTime || '').trim() ? ` ｜ 關門 <b>${C.escapeHtml(s.cutoffTime)}</b>` : '';
              return `<div class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2"><span class="font-bold text-slate-900">${C.escapeHtml(cd)} ${C.escapeHtml(s.name || cd)}</span><span class="mono text-slate-600 text-[11px]">${kmTxt}${cutTxt}</span></div>`;
            }).join('')}
          </div>
          ${ownerEmailStr ? `<div class="pt-1 text-[11px] text-slate-600">📧 承辦聯絡信箱：<a href="mailto:${C.escapeHtml(ownerEmailStr)}" class="text-sky-700 font-bold underline">${C.escapeHtml(ownerEmailStr)}</a></div>` : ''}
        </div>` : (ownerEmailStr ? `<div class="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">📧 承辦聯絡信箱：<a href="mailto:${C.escapeHtml(ownerEmailStr)}" class="text-sky-700 font-bold underline">${C.escapeHtml(ownerEmailStr)}</a></div>` : '');

      const dgCfg = C.getEventDowngradeConfig(ev);
      const dgNoticeHtml = dgCfg.allowDowngradeAfterPaid ? `
        <div class="mt-4 p-3 rounded-xl bg-purple-50 border border-purple-300 text-purple-950 text-xs space-y-1">
          <div class="font-black text-sm">⬇️ 本活動開放「已繳費後自助申請降組」</div>
          ${dgCfg.allowPreRaceDowngrade ? `<div>• <b>🟢 賽前降組（活動日前 ${dgCfg.downgradeDeadlineDays} 天含以上）</b>：改至較短組別，列入目標組別總名次與分組名次計算。</div>` : ''}
          ${dgCfg.allowLateDowngrade ? `<div>• <b>🟡 規定時間後／賽中臨時降組（活動日前 ${dgCfg.downgradeDeadlineDays} 天內至賽前結案前）</b>：改至較短組別，仍紀錄成績並核發降組鼓勵完成證書，但不列入名次排名。</div>` : ''}
          <div class="text-[11px] text-purple-800">• 降組一律不退報名費差額、保留原號碼布、不可自行升回原組；請由首頁進入「<b>🏃 選手專區 → ⬇️ 申請降組</b>」辦理。</div>
        </div>` : '';
      const brochureBodyContent = html || C.buildStandardBrochureTemplate(ev, State.categories, { stations: State.stations, users: State.users });
      $('#brochureModalBody').innerHTML = brochureBodyContent + schedTableHtml + stationSectionHtml + routeSectionHtml + dgNoticeHtml;
      const goBtn = $('#btnBrochureGoReg');
      const goGrpBtn = $('#btnBrochureGoGroup');
      const openFromBrochure = (mode) => {
        modal.classList.add('hidden');
        requireMemberForRegistration(() => {
          State.regEventId = ev.eventId;
          State.regMode = mode;
          State.groupSubMode = 'local';
          State.collabCtx = null;
          State.groupCart = [];
          rebuildIndices(State.regEventId);
          switchView('public-register');
        });
      };
      if (goBtn) {
        goBtn.classList.toggle('hidden', !winSt.open);
        goBtn.onclick = () => openFromBrochure('solo');
      }
      if (goGrpBtn) {
        goGrpBtn.classList.toggle('hidden', !winSt.open);
        goGrpBtn.onclick = () => openFromBrochure('group');
      }
      modal.classList.remove('hidden');
    };

    const openEventRosterNoticeModal = (evId) => {
      const ev = State.events.find((e) => e.eventId === evId);
      if (!ev) return;
      const existing = document.getElementById('eventRosterNoticeModal');
      if (existing) existing.remove();

      const evCats = State.categories
        .filter((c) => c.eventId === ev.eventId)
        .sort((a, b) => Number(b.distanceKm || 0) - Number(a.distanceKm || 0) || Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0));
      const confirmedRunners = State.participants
        .filter((p) => p.eventId === ev.eventId && String(p.payStatus || '').toUpperCase() === 'PAID' && Boolean(String(p.bibNumber || '').trim()))
        .sort((a, b) => String(a.bibNumber || '').localeCompare(String(b.bibNumber || ''), undefined, { numeric: true }));

      const byCatHtml = evCats.map((cat) => {
        const list = confirmedRunners.filter((p) => p.catId === cat.catId);
        const sched = C.getCategorySchedule(ev, cat);
        const specTxt = ev.raceType === 'lap_timed' ? `${cat.timeLimitHours || 12}H` : `${C.formatDistanceKm(cat.distanceKm)} km`;
        return `
          <div class="rounded-xl border border-slate-200 overflow-hidden">
            <div class="px-3 py-2 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
              <div class="font-black text-xs sm:text-sm text-amber-300">🏷️ ${C.escapeHtml(cat.name)}（${specTxt}）</div>
              <div class="text-[11px] text-slate-300 mono">共 ${list.length} 人${sched.startStr ? ` ｜ 起跑 ${C.escapeHtml(sched.startStr.slice(0, 16))}` : ''}</div>
            </div>
            <div class="p-2.5 bg-white grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 text-xs">
              ${list.map((p) => `
                <div class="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-1.5">
                  <span class="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 mono font-black text-[11px]">${C.escapeHtml(p.bibNumber)}</span>
                  <span class="font-bold text-slate-900 truncate">${C.escapeHtml(C.maskRunnerNameCircle(p.name))}</span>
                </div>`).join('') || '<div class="col-span-full text-center text-slate-400 py-3">本組尚無已配號選手</div>'}
            </div>
          </div>`;
      }).join('');

      const DEFAULT_PRE_RACE_NOTICE = [
        '1.開跑前30分鐘完成報到（Android自助寫卡，iPhone至櫃檯）。',
        '2.響應環保，請自備環保杯。',
        '3.注意賽道安全，若棄賽請於選手專區回報或通知志工。'
      ].join('\n');
      const evSchemaForNotice = C.parseJsonSafe(ev.formSchemaJson, {});
      const preRaceRaw = C.sanitizeBrochureText(evSchemaForNotice.preRaceNotice || '');
      const notesHtml = C.renderBrochureHtml(preRaceRaw || DEFAULT_PRE_RACE_NOTICE);

      const modal = document.createElement('div');
      modal.id = 'eventRosterNoticeModal';
      modal.className = 'fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3 sm:p-4';
      modal.innerHTML = `
        <div class="bg-white rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-xs">
          <div class="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2 border-b border-sky-500/40">
            <div class="min-w-0">
              <div class="font-black text-sm sm:text-base text-amber-300 truncate">📋 ${C.escapeHtml(ev.nameZh)} — 參賽名單與注意事項</div>
              <div class="text-[11px] text-slate-300">已配號定案共 ${confirmedRunners.length} 人 · 依個資法姓名中間字以「○」遮蔽</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" id="btnRosterCopyLink" class="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 font-bold">🔗 複製名單連結</button>
              <button type="button" data-roster-close="1" class="px-2 py-1 rounded-lg hover:bg-white/10 text-base font-bold">✕</button>
            </div>
          </div>
          <div class="p-4 overflow-y-auto space-y-4">
            <div class="space-y-3">${byCatHtml || '<div class="text-center text-slate-400 py-6">尚無已配號名單</div>'}</div>
            <div class="rounded-xl border-2 border-amber-300 bg-amber-50/70 p-3.5 space-y-2">
              <div class="font-black text-sm text-amber-950">⚠️ 活動注意事項與報到須知</div>
              <div class="brochure-rich text-slate-800 leading-relaxed text-xs">${notesHtml}</div>
            </div>
          </div>
          <div class="px-4 py-2.5 border-t bg-slate-50 flex justify-end">
            <button type="button" data-roster-close="1" class="px-4 py-1.5 rounded-xl bg-slate-900 text-white font-black">關閉</button>
          </div>
        </div>`;
      document.body.appendChild(modal);
      modal.querySelectorAll('[data-roster-close]').forEach((btn) => { btn.onclick = () => modal.remove(); });
      modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
      const cpBtn = modal.querySelector('#btnRosterCopyLink');
      if (cpBtn) {
        cpBtn.onclick = () => C.copyOrShareEventLink(ev, {
          mode: 'copy',
          baseUrl: getPublicSiteUrl(),
          extraParams: { roster: '1' },
          onFeedback: (m, t) => toast(m, t)
        });
      }
    };

    if ($('#btnPubShowAllEvents')) {
      $('#btnPubShowAllEvents').onclick = () => { State.focusedEventId = ''; renderPublicHome(); };
    }
    $$('[data-open-roster-notice]').forEach((b) => {
      b.onclick = () => openEventRosterNoticeModal(b.dataset.openRosterNotice);
    });
    $$('[data-copy-ev-link]').forEach((b) => {
      b.onclick = () => {
        const targetEv = State.events.find((e) => e.eventId === b.dataset.copyEvLink);
        if (targetEv) C.copyOrShareEventLink(targetEv, { mode: 'copy', baseUrl: getPublicSiteUrl(), onFeedback: (m, t) => toast(m, t) });
      };
    });
    $$('[data-share-ev-link]').forEach((b) => {
      b.onclick = () => {
        const targetEv = State.events.find((e) => e.eventId === b.dataset.shareEvLink);
        if (targetEv) C.copyOrShareEventLink(targetEv, { mode: 'share', baseUrl: getPublicSiteUrl(), onFeedback: (m, t) => toast(m, t) });
      };
    });
    if (State._autoOpenRosterEventId && State.events.some((e) => e.eventId === State._autoOpenRosterEventId)) {
      const rEvId = State._autoOpenRosterEventId;
      State._autoOpenRosterEventId = '';
      setTimeout(() => openEventRosterNoticeModal(rEvId), 60);
    }

    $$('[data-open-brochure]').forEach((b) => {
      b.onclick = () => openBrochureModal(b.dataset.openBrochure);
    });

    $$('[data-open-ev-scores]').forEach((b) => {
      b.onclick = () => openEventScoresAndCert(b.dataset.openEvScores);
    });

    $$('[data-toggle-cmt]').forEach((b) => {
      b.onclick = async () => {
        const evId = b.dataset.toggleCmt;
        if (State.openCommentEventIds.has(evId)) {
          State.openCommentEventIds.delete(evId);
          b.className = 'py-2 px-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-900 border font-bold text-xs flex items-center justify-center gap-1 transition';
          renderEventCommentBoard(evId);
        } else {
          State.openCommentEventIds.add(evId);
          b.className = 'py-2 px-2.5 rounded-xl bg-indigo-600 text-white border-indigo-600 border font-bold text-xs flex items-center justify-center gap-1 transition';
          renderEventCommentBoard(evId);
          if (isCloudSyncEnabled()) {
            await refreshEventComments(evId, false);
            renderEventCommentBoard(evId);
          }
        }
      };
    });

    // 恢復先前已展開之留言板面板
    State.openCommentEventIds.forEach((evId) => {
      if (document.getElementById(`eventCommentPanel_${evId}`)) {
        renderEventCommentBoard(evId);
      }
    });

    $$('[data-open-reg]').forEach((b) => {
      b.onclick = () => {
        const targetEvId = b.dataset.openReg;
        const targetMode = b.dataset.regMode === 'group' ? 'group' : 'solo';
        const targetGroupSub = b.dataset.groupSub === 'collab' ? 'collab' : 'local';
        requireMemberForRegistration(() => {
          State.regEventId = targetEvId;
          State.regMode = targetMode;
          State.groupSubMode = targetGroupSub;
          State.collabCtx = null;
          State.groupCart = [];
          rebuildIndices(State.regEventId);
          switchView('public-register');
          // 連網雲端模式下進入報名表自動靜默同步最新名單，確保管理者於他機刪除後立即釋出唯一鍵
          if (isCloudSyncEnabled() && State.syncQueue.length === 0) {
            syncBidirectional(true);
          }
        });
      };
    });
  }

  function isCollabFormActive() {
    return Boolean(State.collabCtx || (State.regMode === 'group' && State.groupSubMode === 'collab'));
  }

  function setGroupSubMode(sub) {
    State.groupSubMode = sub === 'collab' ? 'collab' : 'local';
    if (State.regMode === 'group') setRegMode('group');
  }

  function updateRegModeBadge() {
    const badge = $('#regModeBadge');
    if (!badge) return;
    const isGroup = State.regMode === 'group';
    const isCollab = isCollabFormActive();
    const ctx = State.collabCtx;
    if (!isGroup) {
      badge.className = 'inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-xs shadow border border-white/40 whitespace-nowrap';
      badge.textContent = '🏃 個人報名';
      return;
    }
    if (ctx) {
      const lblMap = {
        join: '👥 協作團報 · 團員加入',
        edit_self: '✏️ 協作團報 · 修改資料',
        leader_add: '👑 協作團報 · 團長代填',
        leader_edit: '👑 協作團報 · 編輯成員'
      };
      badge.className = 'inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-400 text-slate-950 font-black text-xs shadow border border-white/40 whitespace-nowrap';
      badge.textContent = lblMap[ctx.mode] || '👥 協作團報';
      return;
    }
    if (isCollab) {
      badge.className = 'inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-400 text-slate-950 font-black text-xs shadow border border-white/40 whitespace-nowrap';
      badge.textContent = '👥 團體報名 · 線上開團';
      return;
    }
    const nextIdx = State.groupCart.length + 1;
    badge.className = 'inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-xs shadow border border-white/40 whitespace-nowrap';
    badge.textContent = nextIdx === 1
      ? '👥 團體報名 · 第 1 位（團長）'
      : `👥 團體報名 · 第 ${nextIdx} 位（已加 ${State.groupCart.length} 人）`;
  }

  function setRegMode(mode) {
    if (State.collabCtx) State.regMode = 'group';
    else State.regMode = mode === 'group' ? 'group' : 'solo';
    const isGroup = State.regMode === 'group';
    const isCollab = isCollabFormActive();
    const isLocalGroup = isGroup && !isCollab;
    const ctx = State.collabCtx;

    if ($('#groupSubModeBar')) $('#groupSubModeBar').classList.toggle('hidden', Boolean(ctx));

    if ($('#btnGroupSubLocal') && $('#btnGroupSubCollab')) {
      $('#btnGroupSubLocal').className = !isCollab
        ? 'px-2.5 py-2 rounded-lg border-2 border-amber-600 bg-amber-500 text-slate-950 text-left transition shadow-sm'
        : 'px-2.5 py-2 rounded-lg border-2 border-amber-200 bg-white hover:border-amber-400 text-slate-800 text-left transition';
      $('#btnGroupSubCollab').className = isCollab
        ? 'px-2.5 py-2 rounded-lg border-2 border-indigo-600 bg-indigo-600 text-white text-left transition shadow-sm'
        : 'px-2.5 py-2 rounded-lg border-2 border-amber-200 bg-white hover:border-indigo-400 text-slate-800 text-left transition';
      const collabSubDesc = $('#btnGroupSubCollab').querySelector('div:last-child');
      if (collabSubDesc) collabSubDesc.className = `text-[11px] leading-tight mt-0.5 ${isCollab ? 'text-indigo-100' : 'text-slate-500'}`;
    }

    const collabBanner = $('#collabGroupBanner');
    if (collabBanner) {
      if (ctx) {
        collabBanner.classList.remove('hidden');
        const modeTitleMap = {
          join: `👥 加入協作團報：${C.escapeHtml(ctx.groupName || '')} <span class="mono">(${C.escapeHtml(ctx.groupCode)})</span>`,
          edit_self: `✏️ 修改團報資料：${C.escapeHtml(ctx.groupName || '')} <span class="mono">(${C.escapeHtml(ctx.groupCode)})</span>`,
          leader_add: `👑 團長代填新增團員：${C.escapeHtml(ctx.groupName || '')} <span class="mono">(${C.escapeHtml(ctx.groupCode)})</span>`,
          leader_edit: `👑 團長編輯成員：${C.escapeHtml(ctx.groupName || '')} <span class="mono">(${C.escapeHtml(ctx.groupCode)})</span>`
        };
        const modeDescMap = {
          join: '填完後按「加入本團名單」，費用由團長統一匯款（免填末 5 碼）。',
          edit_self: '團長送單前皆可修改個人報名資料。',
          leader_add: '填完後立即同步至本團名單。',
          leader_edit: '修改後立即同步。'
        };
        collabBanner.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-black text-indigo-950">${modeTitleMap[ctx.mode] || '🌐 協作團報'}</span>
              <span class="text-indigo-900/85 ml-2">${modeDescMap[ctx.mode] || ''}</span>
            </div>
            <button type="button" id="btnCancelCollabBack" class="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 border border-indigo-300 text-indigo-900 font-black">← 返回團報中心</button>
          </div>`;
        const backBtn = document.getElementById('btnCancelCollabBack');
        if (backBtn) {
          backBtn.onclick = () => {
            const backCode = ctx.groupCode;
            State.collabCtx = null;
            State.groupHub.code = backCode;
            switchView('public-group-hub');
          };
        }
      } else {
        collabBanner.classList.add('hidden');
        collabBanner.innerHTML = '';
      }
    }

    $('#groupSettingsPanel').classList.toggle('hidden', !isGroup);
    $('#btnAddToGroup').classList.toggle('hidden', !isLocalGroup);
    $('#btnSubmitSingle').classList.toggle('hidden', isGroup);
    if ($('#btnSubmitCollabForm')) {
      $('#btnSubmitCollabForm').classList.toggle('hidden', !isCollab);
      const submitLabels = {
        join: '✅ 加入本團名單',
        edit_self: '💾 儲存修改',
        leader_add: '➕ 新增至本團',
        leader_edit: '💾 儲存修改'
      };
      $('#btnSubmitCollabForm').textContent = ctx
        ? (submitLabels[ctx.mode] || '✅ 儲存至本團')
        : '🚀 建立線上團報表';
    }
    $('#regRightCol').classList.toggle('hidden', !isLocalGroup);
    $('#groupCartCard').classList.toggle('hidden', !isLocalGroup);
    $('#regFormCard').classList.toggle('lg:col-span-3', !isLocalGroup);
    $('#regFormCard').classList.toggle('lg:col-span-2', isLocalGroup);

    const grpNameInp = $('#regGroupName');
    if (grpNameInp) {
      if (ctx) {
        grpNameInp.value = ctx.groupName || '';
        grpNameInp.readOnly = true;
        grpNameInp.classList.add('bg-slate-100', 'text-slate-600');
      } else {
        grpNameInp.readOnly = false;
        grpNameInp.classList.remove('bg-slate-100', 'text-slate-600');
      }
    }

    const idInp = $('#regIdCard');
    if (idInp) {
      const lockId = Boolean(ctx && (ctx.mode === 'edit_self' || (ctx.mode === 'leader_edit' && ctx.prefillMember?.groupRole === 'leader')));
      idInp.readOnly = lockId;
      idInp.classList.toggle('bg-slate-100', lockId);
    }

    if (!isGroup) {
      if ($('#regGroupName')) $('#regGroupName').value = '';
      if ($('#regEmail') && $('#regEmail').dataset.memberLocked !== '1') {
        $('#regEmail').readOnly = false;
        $('#regEmail').classList.remove('bg-amber-50', 'text-slate-600');
      }
      if ($('#regEmailHint')) $('#regEmailHint').textContent = '';
    }
    updateRegModeBadge();
    updatePayMethodUI();
    renderGroupCart();
    syncMemberAutoFillForRegForm();
  }

  function syncGroupRoleUI() {
    const isGroup = State.regMode === 'group';
    const isCollab = isCollabFormActive();
    const ctx = State.collabCtx;
    const banner = $('#groupRoleBanner');
    const emailEl = $('#regEmail');
    const emailHint = $('#regEmailHint');
    const addBtn = $('#btnAddToGroup');
    const isMemLockedEmail = Boolean(emailEl && emailEl.dataset.memberLocked === '1');
    updateRegModeBadge();
    if (!isGroup) {
      if (emailEl && !isMemLockedEmail) {
        emailEl.readOnly = false;
        emailEl.classList.remove('bg-amber-50', 'text-slate-600');
      }
      if (emailHint) emailHint.textContent = '';
      return;
    }
    if (isCollab) {
      const isEditingLeaderSelf = Boolean(ctx && ctx.mode === 'leader_edit' && ctx.prefillMember?.groupRole === 'leader');
      if (!ctx) {
        if (banner) {
          banner.className = 'sm:col-span-7 px-2.5 py-1.5 rounded-lg bg-indigo-100 border border-indigo-300 text-xs font-black text-indigo-950 truncate';
          banner.textContent = '👑 團長開團 — 填完後產出連結供團員自填';
        }
        if (emailEl && !isMemLockedEmail) {
          emailEl.readOnly = false;
          emailEl.classList.remove('bg-amber-50', 'text-slate-600');
        }
        if (emailHint) emailHint.textContent = '（團長信箱）';
      } else if (isEditingLeaderSelf) {
        if (banner) {
          banner.className = 'sm:col-span-7 px-2.5 py-1.5 rounded-lg bg-amber-200/80 border border-amber-400 text-xs font-black text-amber-950 truncate';
          banner.textContent = '👑 編輯團長（修改 Email 同步全團）';
        }
        if (emailEl) {
          emailEl.readOnly = false;
          emailEl.classList.remove('bg-amber-50', 'text-slate-600');
        }
        if (emailHint) emailHint.textContent = '（團長信箱）';
      } else {
        const displayLeaderEmail = (ctx.leaderEmail && ctx.leaderEmail !== 'group@tur.local') ? ctx.leaderEmail : '';
        if (banner) {
          banner.className = 'sm:col-span-7 px-2.5 py-1.5 rounded-lg bg-sky-100 border border-sky-300 text-xs font-black text-sky-950 truncate';
          banner.textContent = displayLeaderEmail
            ? `👥 協作團員 — 沿用團長信箱 (${displayLeaderEmail})`
            : '👥 協作團員 — 自動沿用團長信箱';
        }
        if (emailEl) {
          emailEl.value = displayLeaderEmail;
          emailEl.placeholder = '自動沿用團長信箱';
          emailEl.readOnly = true;
          emailEl.classList.add('bg-amber-50', 'text-slate-600');
        }
        if (emailHint) emailHint.textContent = '（沿用團長）';
      }
      return;
    }
    const leader = State.groupCart[0] || null;
    if (!leader) {
      if (banner) {
        banner.className = 'sm:col-span-7 px-2.5 py-1.5 rounded-lg bg-amber-200/80 border border-amber-400 text-xs font-black text-amber-950 truncate';
        banner.textContent = '👑 第 1 位（團長）— 統一收信與匯款';
      }
      if (emailEl && !isMemLockedEmail) {
        emailEl.readOnly = false;
        emailEl.classList.remove('bg-amber-50', 'text-slate-600');
      }
      if (emailHint) emailHint.textContent = '（團長信箱）';
      if (addBtn) addBtn.textContent = '👑 加入團長';
    } else {
      const nextIdx = State.groupCart.length + 1;
      if (banner) {
        banner.className = 'sm:col-span-7 px-2.5 py-1.5 rounded-lg bg-sky-100 border border-sky-300 text-xs font-black text-sky-950 truncate';
        banner.textContent = `👥 第 ${nextIdx} 位（組員）— 沿用團長信箱`;
      }
      if (emailEl) {
        emailEl.value = leader.email || '';
        emailEl.readOnly = true;
        emailEl.classList.add('bg-amber-50', 'text-slate-600');
      }
      if (emailHint) emailHint.textContent = '（沿用團長）';
      if (addBtn) addBtn.textContent = `➕ 加入組員 (#${nextIdx})`;
    }
  }

  function renderPublicRegister() {
    const ev = State.events.find((e) => e.eventId === State.regEventId) || State.events[0];
    if (!ev) return;
    $('#regEventTitle').textContent = ev.nameZh;
    const regSched = C.getEventScheduleSummary(ev, State.categories);
    const regStartLabel = regSched.isMultiDay
      ? `🏁 ${regSched.dateRangeText}（跨日分組開跑）`
      : (regSched.isStaggered ? `🏁 ${regSched.earliestStartStr.slice(0, 16)} 起（分組開跑）` : `🏁 ${ev.raceStart ? ev.raceStart.slice(0, 16) : '待公告'}`);
    $('#regEventMeta').textContent = [regStartLabel, ev.organizerZh || 'TUR'].filter(Boolean).join(' · ');
    const brochureHtml = C.renderBrochureHtml(ev.brochureText);
    if ($('#regBrochureBox')) $('#regBrochureBox').classList.toggle('hidden', !brochureHtml);
    $('#regBrochureContent').innerHTML = brochureHtml;

    // 賽制與早鳥整合為標頭迷你標籤（不再獨立佔用整條橫幅高度）
    const wf = C.getRaceTypeWorkflow(ev, State.stations, State.categories);
    const isLap = ev.raceType === 'lap_timed';
    const ebActive = C.isEarlyBirdActive(ev);
    const ebCfg = C.getEventEarlyBirdConfig(ev);
    const hdrTags = $('#regHeaderTags');
    if (hdrTags) {
      hdrTags.innerHTML = `
        <span class="px-2 py-0.5 rounded-md font-bold text-[11px] ${isLap ? 'bg-indigo-600/90 text-white' : 'bg-sky-600/90 text-white'}">${wf.badge}</span>
        ${ebActive ? `<span class="px-2 py-0.5 rounded-md font-black text-[11px] bg-emerald-500 text-slate-950" title="早鳥截止：${C.escapeHtml(ebCfg.endTime)}">🐤 早鳥至 ${C.escapeHtml(String(ebCfg.endTime || '').slice(5, 10))}</span>` : ''}`;
    }

    const cats = State.categories.filter((c) => c.eventId === ev.eventId);
    const prevCat = $('#regCatId').value;
    $('#regCatId').innerHTML = cats.map((c) => {
      const used = State.participants.filter((p) => p.eventId === ev.eventId && p.catId === c.catId && String(p.payStatus).toUpperCase() !== 'CANCELLED').length;
      const pr = C.getEffectiveCategoryPrice(ev, c);
      const cs = C.getCategorySchedule(ev, c);
      const timeNote = regSched.isStaggered && cs.startStr
        ? ` · ${regSched.isMultiDay ? cs.startStr.slice(5, 16) : cs.startStr.slice(11, 16)}起跑`
        : '';
      const priceTxt = pr.isEarlyBird ? `🐤 早鳥 NT$${pr.fee}（原$${pr.regularFee}）` : `NT$${pr.fee}`;
      return `<option value="${c.catId}">${C.escapeHtml(c.name)}${timeNote} — ${priceTxt} (剩 ${Math.max(0, Number(c.quota) - used)}/${c.quota})</option>`;
    }).join('');
    if (cats.some((c) => c.catId === prevCat)) $('#regCatId').value = prevCat;
    renderSelectedCatRoute();

    const schema = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
    const customFields = Array.isArray(schema.customFields) ? schema.customFields : [];
    const cfSec = $('#regCustomFieldsSection');
    const cfBox = $('#regCustomFieldsContainer');
    const grid = $('#regBasicFieldsGrid');
    if (cfSec) cfSec.classList.add('hidden');
    if (cfBox) cfBox.innerHTML = '';

    if (grid) {
      // 清除前次渲染之行內自訂欄位節點，保留原始預設欄位節點及其事件監聽
      grid.querySelectorAll('.reg-inline-cf-item').forEach((el) => el.remove());

      // 建立自訂欄位節點（緊湊版，無下方紅字列）
      const cfNodes = new Map();
      customFields.forEach((f) => {
        const reqMark = f.required ? ' <span class="text-rose-600 font-black">*</span>' : ' <span class="text-[10px] text-slate-400">選填</span>';
        const ph = C.escapeHtml(f.placeholder || '');
        const kAttr = C.escapeHtml(f.key);
        let ctrl = '';
        if (f.type === 'textarea') {
          ctrl = `<textarea data-cf-key="${kAttr}" data-cf-type="textarea" rows="2" placeholder="${ph}" class="reg-cf-input w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white"></textarea>`;
        } else if (f.type === 'select') {
          ctrl = `<select data-cf-key="${kAttr}" data-cf-type="select" class="reg-cf-input w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white">
            <option value="">${ph || '請選擇'}</option>
            ${(f.options || []).map((opt) => `<option value="${C.escapeHtml(opt)}">${C.escapeHtml(opt)}</option>`).join('')}
          </select>`;
        } else if (f.type === 'radio') {
          ctrl = `<div class="flex flex-wrap gap-1.5 pt-0.5 text-xs">
            ${(f.options || []).map((opt) => `
              <label class="flex items-center gap-1 px-2 py-1 rounded-lg bg-white border cursor-pointer hover:border-indigo-400">
                <input type="radio" name="cf_radio_${kAttr}" value="${C.escapeHtml(opt)}" data-cf-key="${kAttr}" data-cf-type="radio" class="reg-cf-input" />
                <span>${C.escapeHtml(opt)}</span>
              </label>`).join('')}
          </div>`;
        } else if (f.type === 'checkbox') {
          ctrl = `<div class="flex flex-wrap gap-1.5 pt-0.5 text-xs">
            ${(f.options || []).map((opt) => `
              <label class="flex items-center gap-1 px-2 py-1 rounded-lg bg-white border cursor-pointer hover:border-indigo-400">
                <input type="checkbox" value="${C.escapeHtml(opt)}" data-cf-key="${kAttr}" data-cf-type="checkbox" class="reg-cf-input" />
                <span>${C.escapeHtml(opt)}</span>
              </label>`).join('')}
          </div>`;
        } else {
          const htmlType = ['number', 'date', 'url'].includes(f.type) ? f.type : 'text';
          ctrl = `<input type="${htmlType}" data-cf-key="${kAttr}" data-cf-type="${f.type}" placeholder="${ph}" autocomplete="off" class="reg-cf-input w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white" />`;
        }
        const wrap = document.createElement('div');
        const spanClass = (f.type === 'textarea' || f.type === 'radio' || f.type === 'checkbox') ? 'sm:col-span-2 lg:col-span-3' : '';
        wrap.className = `reg-inline-cf-item ${spanClass}`.trim();
        wrap.dataset.regField = `cf:${f.key}`;
        wrap.innerHTML = `
          <label class="block text-xs font-semibold text-indigo-950 mb-0.5"><span class="reg-field-num"></span>${C.escapeHtml(f.label)}${reqMark}</label>
          ${ctrl}`;
        cfNodes.set(`cf:${f.key}`, wrap);
      });

      // 嚴格依承辦人設定之 fieldOrder 排序預設欄位與自訂欄位
      const ordered = C.getEffectiveRegFieldOrder(schema);
      ordered.forEach((item) => {
        const node = item.isCustom
          ? cfNodes.get(item.id)
          : grid.querySelector(`:scope > [data-reg-field="${item.id}"]`);
        if (node) {
          const numEl = node.querySelector('.reg-field-num');
          if (numEl) numEl.textContent = '';
          grid.appendChild(node);
        }
      });

      grid.querySelectorAll('.reg-cf-input').forEach((el) => {
        el.addEventListener('input', validateRegForm);
        el.addEventListener('change', validateRegForm);
      });
    }

    const enabledAddons = (schema.addons || []).filter((a) => a && a.enabled !== false);
    const isLodgAddon = (a) => Boolean(a && (a.code === 'lodging' || /住宿/.test(String(a.name || ''))));
    const isGearAddon = (a) => Boolean(a && (a.code === 'sport_gear' || /運動用品|體育用品/.test(String(a.name || ''))));
    if ($('#regAddonsWrap')) $('#regAddonsWrap').classList.toggle('hidden', enabledAddons.length === 0);
    $('#regAddonsContainer').innerHTML = enabledAddons.map((a) => {
      const isLodg = isLodgAddon(a);
      const isGear = isGearAddon(a);
      const badgeHtml = isLodg
        ? `<b class="text-amber-700">${Number(a.price) > 0 ? `(預設$${a.price})` : '(自填)'}</b>`
        : (isGear
          ? `<b class="text-sky-700">${Number(a.price) > 0 ? `(預設$${a.price})` : '(自填)'}</b>`
          : `<b>+$${a.price}</b>`);
      return `
        <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border rounded-lg cursor-pointer hover:border-amber-400">
          <input type="checkbox" class="reg-addon" data-code="${C.escapeHtml(a.code || '')}" data-name="${C.escapeHtml(a.name)}" data-price="${a.price}" />
          <span>${C.escapeHtml(a.name)} ${badgeHtml}</span>
        </label>`;
    }).join('');
    if ($('#regLodgingNoteWrap')) $('#regLodgingNoteWrap').classList.add('hidden');
    if ($('#regLodgingAmount')) $('#regLodgingAmount').value = '';
    if ($('#regLodgingNote')) $('#regLodgingNote').value = '';
    if ($('#regGearNoteWrap')) $('#regGearNoteWrap').classList.add('hidden');
    if ($('#regGearAmount')) $('#regGearAmount').value = '';
    if ($('#regGearNote')) $('#regGearNote').value = '';

    const bank = C.getEventBankInfo(ev, State.globalConfig);
    $('#bankAccountPreview').innerHTML = `🏦 (${C.escapeHtml(bank.bankCode || '004')}) ${C.escapeHtml(bank.bankName || '台灣銀行')} · 帳號 <b>${C.escapeHtml(bank.bankAccount || '請洽主辦')}</b> · 戶名 ${C.escapeHtml(bank.bankAccountName || 'TUR 台灣超級跑者')}`;

    State._regMemberUnlockedManual = false;
    State._regShowFormDespiteDup = '';
    setRegMode(State.regMode);
    if (State.collabCtx?.prefillMember) {
      setMemberLockState('reg', false);
      prefillRegFormFromDraftMember(State.collabCtx.prefillMember);
      syncGroupRoleUI();
      renderMemberRegBars();
      validateRegForm();
    } else if (State.collabCtx && State.collabCtx.mode === 'leader_add') {
      setMemberLockState('reg', false);
      clearRegFormInputsForNextMember();
      syncGroupRoleUI();
      renderMemberRegBars();
      validateRegForm();
    } else {
      syncMemberAutoFillForRegForm(true);
    }

    // 手機公開同步可能未帶入明文 idCard 或金額細節：背景以登入會員本人憑證安全補查完整紀錄並即時刷新一頁式總覽
    if (State.currentMember && !isCollabFormActive()) {
      const targetEvIdNow = ev.eventId;
      ensureMemberRegistrationsFromCloud({ eventId: targetEvIdNow }).then((updated) => {
        if (updated && State.activeView === 'public-register' && State.regEventId === targetEvIdNow) {
          validateRegForm();
        }
      }).catch(() => {});
    }
  }

  function renderAlreadyRegisteredOnePageCard(ev, dupRec) {
    const cardBox = $('#regAlreadyRegisteredCard');
    const formCard = $('#regFormCard');
    const memberBar = $('#regMemberBar');
    if (!cardBox) return;
    const shouldShowOnePage = Boolean(
      ev &&
      dupRec &&
      State.regMode === 'solo' &&
      !isCollabFormActive()
    );
    if (!shouldShowOnePage) {
      cardBox.classList.add('hidden');
      cardBox.innerHTML = '';
      if (formCard) formCard.classList.remove('hidden');
      if (memberBar && State.currentMember) memberBar.classList.remove('hidden');
      return;
    }

    const cat = State.categories.find((c) => c.catId === dupRec.catId);
    const cs = cat ? C.getCategorySchedule(ev, cat) : null;
    const isPaid = String(dupRec.payStatus || '').toUpperCase() === 'PAID';
    const isGroupRec = Boolean(dupRec.groupCode);
    const isGroupLeader = isGroupRec && String(dupRec.groupRole || '').toLowerCase() === 'leader';
    const payMode = C.getEventPaymentMode(ev);
    const isManual = payMode === 'MANUAL_ATM';
    const bank = C.getEventBankInfo(ev, State.globalConfig);
    const addonsRaw = dupRec.addonsDetail !== undefined ? dupRec.addonsDetail : dupRec.addonsJson;
    const addonsArr = Array.isArray(addonsRaw) ? addonsRaw : C.parseJsonSafe(addonsRaw, []);
    const addonsTxt = Array.isArray(addonsArr) && addonsArr.length
      ? addonsArr.map((a) => (typeof a === 'string' ? a : `${a.name || ''}${Number(a.price) > 0 ? ` ($${a.price})` : ''}`)).filter(Boolean).join('、')
      : '無';
    const mem = State.currentMember || {};
    const dispName = dupRec.name || mem.name || '-';
    const dispId = C.maskIdCard(dupRec.idCard || mem.idCard || '');
    const dispPhone = dupRec.phone || mem.phone || '-';
    const dispEmail = dupRec.email || mem.email || '-';
    const dispDiet = dupRec.diet || mem.diet || '-';
    const dispEmerg = (dupRec.emergencyName || mem.emergencyName)
      ? `${dupRec.emergencyName || mem.emergencyName} (${dupRec.emergencyPhone || mem.emergencyPhone || '-'})`
      : '-';
    const rawAmt = dupRec.totalAmount !== undefined && dupRec.totalAmount !== null && dupRec.totalAmount !== ''
      ? dupRec.totalAmount
      : dupRec.amount;
    const hasAmount = rawAmt !== undefined && rawAmt !== null && rawAmt !== '';
    const amountTxt = hasAmount
      ? `NT$ ${Number(rawAmt || 0).toLocaleString()}`
      : (cat ? `約 NT$ ${Number(C.getEffectiveCategoryPrice(ev, cat).fee || 0).toLocaleString()}（同步明細中…）` : '同步明細中…');
    const groupMembers = isGroupLeader
      ? State.participants.filter((x) => x.eventId === ev.eventId && x.groupCode === dupRec.groupCode && String(x.payStatus || '').toUpperCase() !== 'CANCELLED')
      : [];
    const formExpanded = State._regShowFormDespiteDup === ev.eventId;

    cardBox.classList.remove('hidden');
    cardBox.innerHTML = `
      <div class="bg-white rounded-2xl border-2 border-amber-400 shadow-lg overflow-hidden">
        <!-- 高顯著度頂部警語列 -->
        <div class="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 text-white px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-start sm:items-center gap-2.5 min-w-0">
            <span class="text-2xl sm:text-3xl leading-none shrink-0">⚠️</span>
            <div class="min-w-0">
              <div class="font-black text-base sm:text-lg leading-tight drop-shadow-sm">您已完成本場次報名，無須重複報名！</div>
              <div class="text-[11px] sm:text-xs text-amber-50 font-semibold mt-0.5">以下為您本場次的一頁式報名資料總覽；如需異動聯絡資料或補填匯款末五碼，請點下方「修改報名資料」。</div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <span class="px-2.5 py-1 rounded-full text-xs font-black shadow ${isPaid ? 'bg-emerald-400 text-slate-950' : 'bg-white text-amber-900'}">${isPaid ? '✅ 已繳費（PAID）' : '⏳ 待對帳（UNPAID）'}</span>
            ${isGroupRec ? `<span class="px-2.5 py-1 rounded-full text-xs font-black bg-slate-950/75 text-amber-300">👥 ${isGroupLeader ? '團長' : '團員'} · ${C.escapeHtml(dupRec.groupCode)}</span>` : '<span class="px-2.5 py-1 rounded-full text-xs font-black bg-slate-950/65 text-white">🏃 個人報名</span>'}
          </div>
        </div>

        <!-- 一頁式核心報名總覽 -->
        <div class="p-4 sm:p-5 space-y-3.5 text-xs sm:text-sm">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div><span class="text-slate-500 block text-[11px]">報名序號</span><b class="mono text-indigo-800 text-sm sm:text-base">${C.escapeHtml(dupRec.participantId || '-')}</b></div>
            <div>
              <span class="text-slate-500 block text-[11px]">報名組別</span>
              <b class="text-slate-900">${C.escapeHtml(cat ? cat.name : (dupRec.catId || '-'))}</b>
              ${cs && cs.startStr ? `<div class="text-[11px] text-indigo-700 mono mt-0.5">🏁 ${C.escapeHtml(cs.startStr.slice(0, 16))}${cs.cutoffStr ? ` ～ ${C.escapeHtml(cs.cutoffStr.slice(11, 16))}` : ''}</div>` : ''}
            </div>
            <div>
              <span class="text-slate-500 block text-[11px]">號碼布</span>
              ${dupRec.bibNumber
                ? `<span class="inline-block px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 font-black mono text-sm">${C.escapeHtml(dupRec.bibNumber)}</span>`
                : '<span class="text-slate-500 font-bold">入帳核對後配號</span>'}
            </div>
            <div><span class="text-slate-500 block text-[11px]">${isPaid ? '實收金額' : '應繳金額'}</span><b class="mono text-amber-700 text-base">${C.escapeHtml(amountTxt)}</b></div>
            <div>
              <span class="text-slate-500 block text-[11px]">繳費方式／末五碼</span>
              <b>${isManual ? '🏦 銀行轉帳' : '💳 線上金流'}</b>
              ${dupRec.remittanceLast5 ? `<span class="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 mono font-bold text-xs">末五碼 ${C.escapeHtml(dupRec.remittanceLast5)}</span>` : (!isPaid && isManual ? '<span class="ml-1.5 text-rose-600 font-bold text-[11px]">（尚未補填末五碼）</span>' : '')}
            </div>
            <div><span class="text-slate-500 block text-[11px]">加購項目</span><b class="text-slate-800">${C.escapeHtml(addonsTxt)}</b></div>
            ${!isPaid && isManual && bank.bankAccount ? `
              <div class="sm:col-span-2 lg:col-span-3 p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 mono text-xs">
                🏦 匯款帳號：(${C.escapeHtml(bank.bankCode || '')}) ${C.escapeHtml(bank.bankName || '')} <b>${C.escapeHtml(bank.bankAccount)}</b>｜戶名：${C.escapeHtml(bank.bankAccountName || 'TUR 台灣超級跑者')}
              </div>` : ''}
          </div>

          <!-- 選手資料明細 -->
          <div class="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
            <div class="font-black text-emerald-950 text-xs sm:text-sm">👤 已登錄選手資料</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1.5 text-xs">
              <div><span class="text-slate-500">姓名：</span><b class="text-slate-900">${C.escapeHtml(dispName)}</b></div>
              <div><span class="text-slate-500">身分證：</span><b class="mono text-slate-900">${C.escapeHtml(dispId || '-')}</b></div>
              <div><span class="text-slate-500">聯絡手機：</span><b class="mono text-slate-900">${C.escapeHtml(dispPhone)}</b></div>
              <div class="sm:col-span-2"><span class="text-slate-500">Email：</span><b class="mono text-slate-900 break-all">${C.escapeHtml(dispEmail)}</b></div>
              <div><span class="text-slate-500">飲食習慣：</span><b class="text-slate-900">${C.escapeHtml(dispDiet)}</b></div>
              <div class="sm:col-span-2 lg:col-span-3"><span class="text-slate-500">緊急聯絡人：</span><b class="text-slate-900">${C.escapeHtml(dispEmerg)}</b></div>
            </div>
          </div>

          ${groupMembers.length > 1 ? `
            <div class="space-y-1.5">
              <div class="font-black text-slate-900 text-xs sm:text-sm">👥 您所屬團報名單（${C.escapeHtml(dupRec.groupName || dupRec.groupCode)}・共 ${groupMembers.length} 人）</div>
              <div class="overflow-x-auto border rounded-xl">
                <table class="min-w-[440px] w-full text-xs text-left">
                  <thead class="bg-slate-900 text-white">
                    <tr><th class="p-2">#</th><th class="p-2">姓名</th><th class="p-2">組別</th><th class="p-2">序號</th><th class="p-2">狀態</th></tr>
                  </thead>
                  <tbody class="divide-y bg-white">
                    ${groupMembers.map((gm, idx) => {
                      const gCat = State.categories.find((c) => c.catId === gm.catId);
                      const gPaid = String(gm.payStatus || '').toUpperCase() === 'PAID';
                      return `<tr>
                        <td class="p-2 mono text-slate-400">${idx + 1}</td>
                        <td class="p-2 font-bold">${C.escapeHtml(gm.name)}${String(gm.groupRole || '').toLowerCase() === 'leader' ? ' <span class="text-[10px] px-1 rounded bg-amber-100 text-amber-900">團長</span>' : ''}</td>
                        <td class="p-2">${C.escapeHtml(gCat ? gCat.name : '-')}</td>
                        <td class="p-2 mono">${C.escapeHtml(gm.participantId)}</td>
                        <td class="p-2 font-bold ${gPaid ? 'text-emerald-700' : 'text-amber-700'}">${gPaid ? '已繳費' : '待對帳'}</td>
                      </tr>`;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>` : ''}

          <!-- 快捷操作按鈕（手機滿寬好點、電腦並排） -->
          <div class="pt-2 border-t flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-2">
            <div class="flex flex-col sm:flex-row flex-wrap gap-2">
              <button type="button" id="btnDupGoLookupEdit" class="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs sm:text-sm shadow text-center">✏️ 修改報名資料 / 補填末五碼</button>
              <button type="button" id="btnDupSwitchGroup" class="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow text-center">👥 幫親友／跑友團體報名</button>
            </div>
            <div class="flex flex-col sm:flex-row flex-wrap gap-2">
              <button type="button" id="btnDupToggleForm" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs text-center">${formExpanded ? '🙈 收合下方報名表單' : '👁️ 檢視原報名表單（參考）'}</button>
              <button type="button" id="btnDupBackHome" class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs text-center">← 返回活動大廳</button>
            </div>
          </div>
        </div>
      </div>`;

    if (formCard) formCard.classList.toggle('hidden', !formExpanded);
    if (memberBar) memberBar.classList.toggle('hidden', !formExpanded);

    if ($('#btnDupGoLookupEdit')) {
      $('#btnDupGoLookupEdit').onclick = () => {
        const lkId = String(dupRec.idCard || mem.idCard || '').trim().toUpperCase();
        const lkCred = String(dupRec.participantId || dupRec.groupCode || dupRec.email || mem.email || '').trim();
        if ($('#lookupIdCard') && lkId) $('#lookupIdCard').value = lkId;
        if ($('#lookupCred') && lkCred) $('#lookupCred').value = lkCred;
        switchView('public-lookup');
        if (lkId && lkCred && $('#btnLookupVerify')) {
          setTimeout(() => { $('#btnLookupVerify')?.click(); }, 60);
        }
      };
    }
    if ($('#btnDupSwitchGroup')) {
      $('#btnDupSwitchGroup').onclick = () => {
        State._regShowFormDespiteDup = '';
        State.regMode = 'group';
        State.groupSubMode = 'local';
        State.collabCtx = null;
        State.groupCart = [];
        setRegMode('group');
        setMemberLockState('reg', false);
        clearRegFormInputsForNextMember();
        validateRegForm();
        toast('👥 已切換為團體報名模式，可輸入親友／跑友資料（本人不可重複加入）', 'info');
      };
    }
    if ($('#btnDupToggleForm')) {
      $('#btnDupToggleForm').onclick = () => {
        State._regShowFormDespiteDup = formExpanded ? '' : ev.eventId;
        renderAlreadyRegisteredOnePageCard(ev, dupRec);
      };
    }
    if ($('#btnDupBackHome')) {
      $('#btnDupBackHome').onclick = () => switchView('public-home');
    }
  }

  function renderSelectedCatRoute() {
    const box = $('#regSelectedCatRoute');
    if (!box) return;
    const ev = State.events.find((e) => e.eventId === State.regEventId);
    const catId = $('#regCatId')?.value;
    const cat = State.categories.find((c) => c.catId === catId);
    const desc = String(cat?.routeDesc || '').trim();
    const url = C.sanitizeSafeUrl(cat?.routeUrl);
    const cs = (ev && cat) ? C.getCategorySchedule(ev, cat) : null;
    const hasSched = Boolean(cs && (cs.startStr || cs.cutoffStr));
    if (!desc && !url && !hasSched) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="min-w-0 space-y-0.5">
        ${hasSched ? `<div class="text-[11px] font-bold text-indigo-900 mono">🏁 本組起跑：${C.escapeHtml(cs.startStr ? cs.startStr.slice(0, 16) : '待公告')}${cs.cutoffStr ? ` ｜ ⏰ 關門：${C.escapeHtml(cs.cutoffStr.slice(0, 16))}（限時 ${cs.timeLimitHours}H）` : ''}</div>` : ''}
        ${(desc || url) ? `<div><span class="font-black text-sky-900">🗺️ 本組活動路線：</span><span>${C.escapeHtml(desc || '請點擊右側按鈕開啟軌跡圖')}</span></div>` : ''}
      </div>
      ${url ? `<a href="${C.escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black shrink-0">🔗 開啟軌跡圖</a>` : ''}`;
  }

  function getSelectedPayMethod() {
    const ev = State.events.find((e) => e.eventId === State.regEventId);
    if (ev) return C.getEventPaymentMode(ev);
    return document.querySelector('input[name="payMethod"]:checked')?.value || 'MANUAL_ATM';
  }

  function updatePayMethodUI() {
    const method = getSelectedPayMethod();
    const isManual = method === 'MANUAL_ATM';
    const rManual = document.querySelector('input[name="payMethod"][value="MANUAL_ATM"]');
    const rPayuni = document.querySelector('input[name="payMethod"][value="ONLINE_PAYUNi"]');
    if (rManual) rManual.checked = isManual;
    if (rPayuni) rPayuni.checked = !isManual;

    const isGroup = State.regMode === 'group';
    const isCollab = isCollabFormActive();
    $('#payCardManual').classList.toggle('hidden', !isManual);
    $('#payCardPayuni').classList.toggle('hidden', isManual);
    // 統一金流模式強制隱藏並停用「匯款帳號末五碼」欄位（防呆不可填寫亦不列入檢核）
    if ($('#regLast5Wrap')) $('#regLast5Wrap').classList.toggle('hidden', !isManual || isGroup);
    if ($('#regLast5')) {
      $('#regLast5').disabled = !isManual || isGroup;
      if (!isManual) $('#regLast5').value = '';
    }
    if ($('#regLast5GroupNote')) $('#regLast5GroupNote').classList.toggle('hidden', !(isManual && isGroup && !isCollab));
    if ($('#regLast5CollabNote')) $('#regLast5CollabNote').classList.toggle('hidden', !(isManual && isCollab));
    if ($('#groupUnifiedLast5Wrap')) $('#groupUnifiedLast5Wrap').classList.toggle('hidden', !isManual || isCollab);
    if ($('#groupUnifiedLast5')) {
      $('#groupUnifiedLast5').disabled = !isManual || isCollab;
      if (!isManual) $('#groupUnifiedLast5').value = '';
    }
    if ($('#payuniTypeSelect')) $('#payuniTypeSelect').disabled = isManual;
    $('#btnSubmitSingle').textContent = isManual ? '✅ 送出報名' : '💳 送出並線上付款';
  }

  function validateRegForm() {
    const evId = State.regEventId;
    const catId = $('#regCatId').value;
    const cat = State.categories.find((c) => c.catId === catId);
    const nat = $('#regNationality').value === 'OTHER' ? $('#regNationalityCustom').value.trim().toUpperCase() : $('#regNationality').value;
    const name = $('#regName').value.trim();
    const idCard = $('#regIdCard').value.trim().toUpperCase();
    const gender = $('#regGender').value;
    const birthday = $('#regBirthday').value;
    const age = C.calcAge(birthday);
    const phone = $('#regPhone').value.trim();
    const isGroupMode = State.regMode === 'group';
    const isCollab = isCollabFormActive();
    const leaderInCart = (isGroupMode && !isCollab) ? (State.groupCart[0] || null) : null;
    const isCollabUseLeaderEmail = Boolean(State.collabCtx && !(State.collabCtx.mode === 'leader_edit' && State.collabCtx.prefillMember?.groupRole === 'leader'));
    const email = isCollabUseLeaderEmail
      ? String(State.collabCtx.leaderEmail || $('#regEmail').value || '').trim()
      : (leaderInCart ? String(leaderInCart.email || '').trim() : $('#regEmail').value.trim());
    const diet = $('#regDiet').value;
    const emergName = $('#regEmergName').value.trim();
    const emergPhone = $('#regEmergPhone').value.trim();
    const last5 = isGroupMode ? String($('#groupUnifiedLast5')?.value || '').trim() : $('#regLast5').value.trim();
    const payMethod = getSelectedPayMethod();
    const consent = $('#regConsent').checked;

    const checks = {};
    const used = State.participants.filter((p) => p.eventId === evId && p.catId === catId && String(p.payStatus).toUpperCase() !== 'CANCELLED').length + (isCollab ? 0 : State.groupCart.filter((g) => g.catId === catId).length);
    checks.cat = !cat ? '請選擇組別' : (used >= Number(cat.quota || 9999) ? '名額已滿' : '');
    checks.nat = /^[A-Z]{3}$/.test(nat) ? '' : '須為三碼國際國籍';
    checks.name = C.isValidRunnerName(name) ? '' : '姓名 2~40 字且不可含數字';

    let idErr = '';
    const dupRecord = idCard ? findActiveDuplicateParticipant(evId, { idCard }) : null;
    const isDupActive = Boolean(dupRecord);
    const isMemberAlreadyReg = Boolean(
      isDupActive &&
      State.currentMember && (
        String(State.currentMember.idCard || '').trim().toUpperCase() === idCard ||
        (State.currentMember.memberId && String(dupRecord.memberId || '').trim() === String(State.currentMember.memberId).trim())
      )
    );
    if (!idCard) idErr = '請輸入身分證字號（10 碼）';
    else if (!C.isValidIdCard10(idCard)) idErr = '強制限制 10 碼大寫英數字';
    else if (nat === 'TWN' && /^[A-Z][1289]\d{8}$/.test(idCard) && !C.verifyTaiwanIdChecksum(idCard)) idErr = '台灣身分證檢核碼錯誤';
    if (!idErr && isDupActive) idErr = isMemberAlreadyReg ? '✅ 本會員已完成此場次報名（請至「查詢與修改」檢視）' : '本場已重複報名';
    if (!idErr && !isCollab && State.groupCart.some((g) => g.idCard === idCard)) idErr = '已在團報清單內';
    checks.idCard = idErr;

    let gErr = !gender ? '請選性別' : '';
    if (!gErr && nat === 'TWN' && /^[A-Z][1289]/.test(idCard)) {
      const exp = C.inferGenderFromId(idCard);
      if (gender !== exp) gErr = `與身分證第2碼不符，應為 ${exp}`;
    }
    checks.gender = gErr;

    $('#regAgeDisplay').textContent = age !== null ? `${age} 歲` : '-- 歲';
    checks.birthday = age === null ? '請以年/月/日下拉選取生日' : (age < 10 || age > 80 ? `年齡 ${age} 歲，須 10~80 歲` : '');
    checks.phone = /^09\d{8}$/.test(phone) ? '' : '須為 09 開頭 10 碼';
    checks.email = isCollabUseLeaderEmail ? '' : (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? '' : 'Email 格式錯誤');
    checks.diet = diet ? '' : '請選擇飲食習慣（必填）';
    checks.emergName = !emergName ? '請填緊急聯絡人' : (emergName === name ? '不可與本人同名' : '');
    checks.emergPhone = !/^0\d{8,9}$/.test(emergPhone) ? '電話格式錯誤' : (emergPhone === phone ? '不可同本人手機' : '');
    checks.last5 = (payMethod === 'ONLINE_PAYUNi' || isGroupMode) ? '' : (/^\d{5}$/.test(last5) ? '' : '銀行轉帳必填 5 位數字匯款尾五碼');
    checks.consent = !consent ? '須勾選同意切結書' : (!isCollab && State.groupCart.length >= 50 ? '團報上限 50 人' : '');

    // 團體模式額外檢核：團體名稱必填；個人報名免填跑團名稱
    const grpName = $('#regGroupName').value.trim();
    const grpErr = isGroupMode && grpName.length < 2 ? '團體報名請填寫團體名稱（至少 2 字）' : '';
    if ($('#regGroupName')) {
      $('#regGroupName').classList.remove('input-valid', 'input-invalid');
      if (isGroupMode) $('#regGroupName').classList.add(grpErr ? 'input-invalid' : 'input-valid');
    }

    const map = [
      ['#regCatId', 'cat'], ['#regNationality', 'nat'],
      ['#regName', 'name'], ['#regIdCard', 'idCard'],
      ['#regGender', 'gender'], ['#regBirthYear', 'birthday'],
      ['#regPhone', 'phone'], ['#regEmail', 'email'],
      ['#regDiet', 'diet'],
      ['#regEmergName', 'emergName'], ['#regEmergPhone', 'emergPhone'],
      ['#regLast5', 'last5']
    ];
    map.forEach(([iSel, k]) => {
      const el = $(iSel);
      if (el) {
        el.classList.remove('input-valid', 'input-invalid');
        el.classList.add(checks[k] && !(k === 'idCard' && isMemberAlreadyReg) ? 'input-invalid' : 'input-valid');
      }
    });

    // 只要偵測為重複報名：個人模式呈顯「醒目一頁式已報名總覽卡」，團報或他人重複顯示高對比醒目警示條，並硬鎖定送出與加入團報鈕
    const dupInCart = !isCollab && Boolean(idCard) && State.groupCart.some((g) => g.idCard === idCard);
    const dupBlocked = isDupActive || dupInCart;
    const evObjForDup = State.events.find((e) => e.eventId === evId);
    const useOnePageDupCard = Boolean(isMemberAlreadyReg && State.regMode === 'solo' && !isCollab && dupRecord);
    renderAlreadyRegisteredOnePageCard(evObjForDup, useOnePageDupCard ? dupRecord : null);

    const dupAlert = $('#regDupAlert');
    if (dupAlert) {
      if (dupBlocked && !useOnePageDupCard) {
        const dupCat = dupRecord ? State.categories.find((c) => c.catId === dupRecord.catId) : null;
        dupAlert.classList.remove('hidden');
        dupAlert.className = isMemberAlreadyReg
          ? 'rounded-xl border-2 border-amber-400 bg-amber-50 px-3.5 py-2.5 text-xs sm:text-sm font-black text-amber-950 shadow-sm'
          : 'rounded-xl border-2 border-rose-500 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm font-black text-rose-800 shadow-sm';
        dupAlert.textContent = isMemberAlreadyReg
          ? `⚠️ 您已完成本場次報名${dupCat ? `（${dupCat.name}）` : ''}，本人不可重複加入團報；若要幫親友報名請改輸入親友資料。`
          : (dupInCart
            ? '🚫 此身分證字號已在團報名單內，請勿重複加入！'
            : `🚫 重複報名攔截：${dupRecord?.name ? `「${dupRecord.name}」` : '此身分證字號'}已完成本場次報名${dupCat ? `（${dupCat.name}）` : ''}，不可重複送出！`);
      } else {
        dupAlert.classList.add('hidden');
        dupAlert.textContent = '';
      }
    }
    const btnSingle = $('#btnSubmitSingle');
    if (btnSingle) {
      btnSingle.disabled = dupBlocked;
      btnSingle.classList.toggle('opacity-50', dupBlocked);
      btnSingle.classList.toggle('cursor-not-allowed', dupBlocked);
    }
    const btnAddGrp = $('#btnAddToGroup');
    if (btnAddGrp) {
      btnAddGrp.disabled = dupBlocked;
      btnAddGrp.classList.toggle('opacity-50', dupBlocked);
      btnAddGrp.classList.toggle('cursor-not-allowed', dupBlocked);
    }
    const btnCollab = $('#btnSubmitCollabForm');
    if (btnCollab) {
      btnCollab.disabled = dupBlocked;
      btnCollab.classList.toggle('opacity-50', dupBlocked);
      btnCollab.classList.toggle('cursor-not-allowed', dupBlocked);
    }

    const evObj = State.events.find((e) => e.eventId === evId);
    const priceInfo = C.getEffectiveCategoryPrice(evObj, cat);
    const isLodgAddon = (a) => Boolean(a && (a.code === 'lodging' || /住宿/.test(String(a.name || ''))));
    const isGearAddon = (a) => Boolean(a && (a.code === 'sport_gear' || /運動用品|體育用品/.test(String(a.name || ''))));
    const rawAddons = $$('.reg-addon:checked').map((cb) => ({ code: cb.dataset.code || '', name: cb.dataset.name, price: Number(cb.dataset.price || 0) }));
    const lodgingAddon = rawAddons.find(isLodgAddon);
    const hasLodging = Boolean(lodgingAddon);
    const lodgWrap = $('#regLodgingNoteWrap');
    const lodgAmtInp = $('#regLodgingAmount');
    if (lodgWrap) {
      const wasHidden = lodgWrap.classList.contains('hidden');
      lodgWrap.classList.toggle('hidden', !hasLodging);
      if (hasLodging && wasHidden && lodgAmtInp && lodgAmtInp.value === '' && lodgingAddon.price > 0) {
        lodgAmtInp.value = String(lodgingAddon.price);
      }
    }
    const lodgingAmount = hasLodging ? Math.max(0, Math.round(Number(lodgAmtInp?.value || 0))) : 0;
    const lodgingNote = hasLodging ? String($('#regLodgingNote')?.value || '').trim() : '';
    if (lodgAmtInp) {
      lodgAmtInp.classList.remove('input-valid', 'input-invalid');
      if (hasLodging) lodgAmtInp.classList.add(lodgingAmount > 0 ? 'input-valid' : 'input-invalid');
    }
    checks.lodgingAmt = (hasLodging && lodgingAmount <= 0) ? '已勾選住宿加購，請輸入大於 0 的住宿總金額' : '';

    const gearAddon = rawAddons.find(isGearAddon);
    const hasGear = Boolean(gearAddon);
    const gearWrap = $('#regGearNoteWrap');
    const gearAmtInp = $('#regGearAmount');
    if (gearWrap) {
      const wasHidden = gearWrap.classList.contains('hidden');
      gearWrap.classList.toggle('hidden', !hasGear);
      if (hasGear && wasHidden && gearAmtInp && gearAmtInp.value === '' && gearAddon.price > 0) {
        gearAmtInp.value = String(gearAddon.price);
      }
    }
    const gearAmount = hasGear ? Math.max(0, Math.round(Number(gearAmtInp?.value || 0))) : 0;
    const gearNote = hasGear ? String($('#regGearNote')?.value || '').trim() : '';
    if (gearAmtInp) {
      gearAmtInp.classList.remove('input-valid', 'input-invalid');
      if (hasGear) gearAmtInp.classList.add(gearAmount > 0 ? 'input-valid' : 'input-invalid');
    }
    checks.gearAmt = (hasGear && gearAmount <= 0) ? '已勾選用品加購，請輸入大於 0 的用品總金額' : '';

    const addons = rawAddons.map((a) => {
      if (isLodgAddon(a)) return { ...a, price: lodgingAmount };
      if (isGearAddon(a)) return { ...a, price: gearAmount };
      return a;
    });
    const totalAmount = priceInfo.fee + addons.reduce((s, a) => s + a.price, 0);
    $('#regSingleTotal').textContent = priceInfo.isEarlyBird
      ? `NT$ ${totalAmount.toLocaleString()} (🐤 早鳥省 $${(priceInfo.regularFee - priceInfo.fee).toLocaleString()})`
      : `NT$ ${totalAmount.toLocaleString()}`;

    // 承辦人自訂擴充欄位取值與即時防呆檢核
    const evSchema = C.parseJsonSafe(evObj?.formSchemaJson, C.defaultFormSchema());
    const customFieldDefs = Array.isArray(evSchema.customFields) ? evSchema.customFields : [];
    const customValues = {};
    if (hasLodging) {
      customValues.lodging_amount = lodgingAmount;
      if (lodgingNote) customValues.lodging_note = lodgingNote;
    }
    if (hasGear) {
      customValues.gear_amount = gearAmount;
      if (gearNote) customValues.gear_note = gearNote;
    }
    if (priceInfo.isEarlyBird) customValues.isEarlyBird = true;
    let cfFirstErr = '';
    let cfFirstSel = '';
    customFieldDefs.forEach((f) => {
      let val = '';
      if (f.type === 'radio') {
        const checked = document.querySelector(`input[name="cf_radio_${f.key}"]:checked`);
        val = checked ? checked.value : '';
      } else if (f.type === 'checkbox') {
        val = Array.from(document.querySelectorAll(`.reg-cf-input[data-cf-key="${f.key}"]:checked`)).map((x) => x.value);
      } else {
        const inp = document.querySelector(`.reg-cf-input[data-cf-key="${f.key}"]`);
        val = inp ? inp.value.trim() : '';
      }
      customValues[f.key] = val;
      let err = '';
      if (f.required) {
        if (Array.isArray(val) ? val.length === 0 : !String(val).trim()) err = `請填寫「${f.label}」`;
      }
      if (!err && f.type === 'url' && val && !/^https?:\/\/.+/i.test(val)) {
        err = `「${f.label}」須為有效網址`;
      }
      const cfInp = document.querySelector(`.reg-cf-input[data-cf-key="${f.key}"]:not([type="radio"]):not([type="checkbox"])`);
      if (cfInp) {
        cfInp.classList.remove('input-valid', 'input-invalid');
        if (f.required || err) cfInp.classList.add(err ? 'input-invalid' : 'input-valid');
      }
      if (err && !cfFirstErr) {
        cfFirstErr = err;
        cfFirstSel = `.reg-cf-input[data-cf-key="${f.key}"]`;
      }
    });
    checks.customFields = cfFirstErr;

    const split = C.splitFullName(name);
    const rawRemark = $('#regRemark').value.trim();
    const lodgingTag = hasLodging ? `[住宿 NT$${lodgingAmount}${lodgingNote ? `：${lodgingNote}` : ''}]` : '';
    const gearTag = hasGear ? `[用品加購 NT$${gearAmount}${gearNote ? `：${gearNote}` : ''}]` : '';
    const finalRemark = [priceInfo.isEarlyBird ? '[早鳥價]' : '', lodgingTag, gearTag, rawRemark].filter(Boolean).join(' ');
    const isValid = Object.values(checks).every((e) => e === '') && !grpErr;

    // 依表單順序取得第一個缺漏/錯誤欄位與提示文字，供送出 Toast＋自動聚焦使用
    const orderedErrChecks = [
      [grpErr, '#regGroupName'],
      [checks.cat, '#regCatId'],
      [checks.nat, '#regNationality'],
      [checks.name, '#regName'],
      [checks.idCard, '#regIdCard'],
      [checks.gender, '#regGender'],
      [checks.birthday, '#regBirthYear'],
      [checks.phone, '#regPhone'],
      [checks.email, '#regEmail'],
      [checks.diet, '#regDiet'],
      [checks.emergName, '#regEmergName'],
      [checks.emergPhone, '#regEmergPhone'],
      [checks.customFields, cfFirstSel],
      [checks.lodgingAmt, '#regLodgingAmount'],
      [checks.gearAmt, '#regGearAmount'],
      [checks.last5, '#regLast5'],
      [checks.consent, '#regConsent']
    ];
    const firstHit = orderedErrChecks.find(([msg]) => Boolean(msg));
    const firstErr = firstHit ? firstHit[0] : '';
    const firstInvalidSel = firstHit ? firstHit[1] : '';

    const addonsSummaryList = addons.map((a) => {
      if (isLodgAddon(a)) {
        return `${a.name} NT$${lodgingAmount}${lodgingNote ? `（${lodgingNote}）` : ''}`;
      }
      if (isGearAddon(a)) {
        return `${a.name} NT$${gearAmount}${gearNote ? `（${gearNote}）` : ''}`;
      }
      return a.name;
    });
    return {
      isValid,
      firstErr,
      firstInvalidSel,
      runner: {
        participantId: `TUR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(10000 + Math.random() * 90000)}`,
        eventId: evId, catId, bibNumber: '', groupCode: '', groupName: isGroupMode ? grpName : '',
        groupRole: isGroupMode ? (State.groupCart.length === 0 ? 'leader' : 'member') : '',
        name, lastName: split.lastName, firstName: split.firstName, idCard, gender, birthday, age, nationality: nat,
        phone, email, city: String(customValues.address || '').trim(), emergencyName: emergName, emergencyPhone: emergPhone, diet, remark: finalRemark,
        totalAmount, addonsDetail: JSON.stringify(addonsSummaryList),
        customFieldsJson: JSON.stringify(customValues),
        memberId: (State.currentMember && (!isGroupMode || State.groupCart.length === 0)) ? State.currentMember.memberId : '',
        payMethod, remittanceLast5: payMethod === 'MANUAL_ATM' ? last5 : '',
        merTradeNo: payMethod === 'ONLINE_PAYUNi' ? `PU${Date.now()}` : '',
        payStatus: 'UNPAID',
        paymentType: payMethod === 'ONLINE_PAYUNi' ? ($('#payuniTypeSelect')?.value || 'CREDIT') : 'MANUAL',
        tradeNo: '',
        payInfo: payMethod === 'ONLINE_PAYUNi' ? '等待統一金流（PAYUNi）付款授權' : '',
        paidAt: '',
        chipUid: '', checkinStatus: 'pending', raceStatus: 'dns', penaltySeconds: 0, createdAt: C.formatDateTime()
      }
    };
  }

  function renderGroupCart() {
    $('#groupCountBadge').textContent = `${State.groupCart.length} / 50`;
    const box = $('#groupCartList');
    if (!State.groupCart.length) {
      box.innerHTML = '<p class="text-slate-400 italic py-3 text-center">尚無成員（第 1 位為團長，上限 50 人）</p>';
      $('#groupGrandTotal').textContent = 'NT$ 0';
      $('#btnSubmitGroup').textContent = '✅ 送出團報（至少 2 人）';
      $('#btnSubmitGroup').disabled = true;
      syncGroupRoleUI();
      return;
    }
    const leaderEmail = State.groupCart[0].email || '';
    State.groupCart.forEach((r, idx) => {
      r.groupRole = idx === 0 ? 'leader' : 'member';
      if (leaderEmail) r.email = leaderEmail;
    });
    box.innerHTML = State.groupCart.map((r, i) => `
      <div class="flex items-center justify-between p-2 rounded-lg border ${i === 0 ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'}">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1">
            <span class="px-1.5 py-0.5 rounded text-[10px] font-black ${i === 0 ? 'bg-amber-500 text-slate-950' : 'bg-slate-200 text-slate-700'}">${i === 0 ? '👑 團長' : `組員 #${i}`}</span>
            <b>${C.escapeHtml(r.name)}</b> <span class="text-slate-500">[${r.nationality}]</span> · <span class="mono font-bold">NT$${Number(r.totalAmount).toLocaleString()}</span>
          </div>
          ${i === 0 ? `<div class="text-[10px] text-amber-900 mt-0.5 truncate">✉️ 統一收信：${C.escapeHtml(r.email)}</div>` : ''}
        </div>
        <button data-rm-cart="${i}" class="text-rose-600 font-bold px-1.5 shrink-0" title="移除此成員">✕</button>
      </div>`).join('');
    const grandTotal = State.groupCart.reduce((s, r) => s + Number(r.totalAmount), 0);
    $('#groupGrandTotal').textContent = `NT$ ${grandTotal.toLocaleString()}`;
    const enough = State.groupCart.length >= 2;
    $('#btnSubmitGroup').textContent = enough
      ? `✅ 送出團報 (${State.groupCart.length} 人)`
      : '➕ 再加 1 位組員 (1/2)';
    $('#btnSubmitGroup').disabled = !enough;
    syncGroupRoleUI();
  }

  /* --------------------------------------------------------------------------
   * View C1B：協作式團體報名（團長先開團 → 各地團員自助加入 → 團長彙整統一報名匯款）
   * -------------------------------------------------------------------------- */
  const LOCAL_GROUP_DRAFTS_KEY = 'TUR_LOCAL_GROUP_DRAFTS_V1';
  const RECENT_GROUP_DRAFTS_KEY = 'TUR_RECENT_GROUP_DRAFTS_V1';

  function getRecentGroupCodes() {
    try {
      const arr = JSON.parse(localStorage.getItem(RECENT_GROUP_DRAFTS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveRecentGroupCode({ groupCode, groupName = '', eventId = '', role = 'member' }) {
    const gc = String(groupCode || '').trim().toUpperCase();
    if (!gc) return;
    try {
      const list = getRecentGroupCodes().filter((x) => String(x.groupCode || '').toUpperCase() !== gc);
      list.unshift({
        groupCode: gc,
        groupName: String(groupName || '').trim(),
        eventId: String(eventId || '').trim(),
        role: role === 'leader' ? 'leader' : 'member',
        updatedAt: C.formatDateTime()
      });
      localStorage.setItem(RECENT_GROUP_DRAFTS_KEY, JSON.stringify(list.slice(0, 8)));
    } catch (_) {}
  }

  async function copyTextWithToast(text, successMsg = '已複製到剪貼簿') {
    const str = String(text || '');
    if (!str) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(str);
        toast(successMsg, 'success');
        return;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast(successMsg, 'success');
    } catch (_) {
      toast('瀏覽器不支援自動複製，請手動選取複製', 'warn');
    }
  }

  function readLocalGroupDraftStore() {
    try {
      const obj = JSON.parse(localStorage.getItem(LOCAL_GROUP_DRAFTS_KEY) || '{}');
      return {
        drafts: Array.isArray(obj.drafts) ? obj.drafts : [],
        members: Array.isArray(obj.members) ? obj.members : []
      };
    } catch (_) {
      return { drafts: [], members: [] };
    }
  }

  function writeLocalGroupDraftStore(store) {
    try {
      localStorage.setItem(LOCAL_GROUP_DRAFTS_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  function buildPublicDraftSummaryLocal(draft, members) {
    const ev = State.events.find((e) => e.eventId === draft.eventId) || null;
    const catMap = new Map(State.categories.filter((c) => c.eventId === draft.eventId).map((c) => [c.catId, c]));
    const ordered = [...members].sort((a, b) => {
      const al = a.groupRole === 'leader' ? 0 : 1;
      const bl = b.groupRole === 'leader' ? 0 : 1;
      return al - bl || String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
    const safeMembers = ordered.map((m) => {
      const cat = catMap.get(m.catId) || null;
      const eff = (ev && cat && String(draft.status || 'OPEN').toUpperCase() === 'OPEN')
        ? C.recalcDraftMemberAmount(ev, cat, m)
        : { totalAmount: Number(m.totalAmount || 0) };
      return {
        draftMemberId: m.draftMemberId,
        groupRole: m.groupRole || 'member',
        name: m.name || '',
        catId: m.catId || '',
        catName: cat?.name || m.catId || '',
        totalAmount: eff.totalAmount,
        savedAmount: Number(m.totalAmount || 0),
        addonsDetail: m.addonsDetail || '[]',
        createdAt: m.createdAt || ''
      };
    });
    return {
      groupCode: draft.groupCode,
      eventId: draft.eventId,
      groupName: draft.groupName,
      leaderName: draft.leaderName,
      status: String(draft.status || 'OPEN').toUpperCase(),
      payMethod: draft.payMethod || 'MANUAL_ATM',
      createdAt: draft.createdAt || '',
      updatedAt: draft.updatedAt || '',
      submittedAt: draft.submittedAt || '',
      memberCount: safeMembers.length,
      totalAmount: safeMembers.reduce((s, x) => s + Number(x.totalAmount || 0), 0),
      members: safeMembers
    };
  }

  async function localGroupDraftStoreApi(action, params = {}) {
    const store = readLocalGroupDraftStore();
    const now = C.formatDateTime();

    if (action === 'getGroupDraft') {
      const gc = String(params.groupCode || '').trim().toUpperCase();
      const draft = store.drafts.find((d) => String(d.groupCode).toUpperCase() === gc);
      if (!draft) return { ok: false, error: `查無此團報代碼：${gc}` };
      const members = store.members.filter((m) => String(m.groupCode).toUpperCase() === gc);
      return { ok: true, draft: buildPublicDraftSummaryLocal(draft, members), localFallback: true };
    }

    if (action === 'createGroupDraft') {
      const isActiveDraftSt = (st) => {
        const s = String(st || 'OPEN').trim().toUpperCase();
        return s !== 'SUBMITTED' && s !== 'CANCELLED';
      };
      const ev = State.events.find((e) => e.eventId === params.eventId);
      const win = C.getEventRegistrationWindowStatus(ev);
      if (!win.open) return { ok: false, error: `目前無法開團：${win.label}` };
      const leader = params.leader || {};
      const leaderId = String(leader.idCard || '').trim().toUpperCase();

      // 1. 檢查未結單草稿（同活動、同團長限開一團）
      const activeEventDrafts = store.drafts.filter((d) => String(d.eventId || '').trim() === String(params.eventId || '').trim() && isActiveDraftSt(d.status));
      const dupLeaderDraft = activeEventDrafts.find((d) => String(d.leaderIdCard || '').trim().toUpperCase() === leaderId);
      if (dupLeaderDraft) {
        const dupCode = String(dupLeaderDraft.groupCode || '').trim().toUpperCase();
        const memberCount = store.members.filter((m) => String(m.groupCode || '').trim().toUpperCase() === dupCode).length;
        return {
          ok: false,
          errorCode: 'DUPLICATE_LEADER_DRAFT',
          error: '您在本場活動已建立過協作團報，同活動限開一團。',
          existingDraft: {
            groupCode: dupCode,
            groupName: String(dupLeaderDraft.groupName || '').trim(),
            eventId: params.eventId,
            memberCount,
            status: String(dupLeaderDraft.status || 'OPEN').trim().toUpperCase()
          },
          localFallback: true
        };
      }
      // 1B. 連帶防呆：檢查團長是否已加入本場其他未結單團報
      const activeDraftByCode = new Map(activeEventDrafts.map((d) => [String(d.groupCode || '').trim().toUpperCase(), d]));
      const joinedOther = store.members.find((m) => activeDraftByCode.has(String(m.groupCode || '').trim().toUpperCase()) && String(m.idCard || '').trim().toUpperCase() === leaderId);
      if (joinedOther) {
        const otherDraft = activeDraftByCode.get(String(joinedOther.groupCode || '').trim().toUpperCase());
        return {
          ok: false,
          errorCode: 'DUPLICATE_MEMBER_OTHER_DRAFT',
          error: `您已加入本場另一未結單團報「${otherDraft.groupName}」（代碼：${otherDraft.groupCode}），請先退出原團草稿才可另行開團`,
          localFallback: true
        };
      }
      // 2. 檢查已正式報名
      if (isActiveDuplicateIdCard(params.eventId, leaderId)) {
        return { ok: false, errorCode: 'ALREADY_REGISTERED', error: `您已報名本場活動，無法重複開團（身分證 ${C.maskIdCard(leaderId)}）` };
      }
      const yy = String(new Date().getFullYear()).slice(-2);
      const used = new Set([
        ...store.drafts.map((d) => String(d.groupCode).toUpperCase()),
        ...State.participants.map((p) => String(p.groupCode || '').toUpperCase())
      ]);
      let gc = `GRP${yy}-${Math.floor(1000 + Math.random() * 9000)}`;
      while (used.has(gc)) gc = `GRP${yy}-${Math.floor(1000 + Math.random() * 9000)}`;
      const draftRow = {
        groupCode: gc,
        eventId: params.eventId,
        groupName: String(params.groupName || '').trim(),
        leaderName: String(leader.name || '').trim(),
        leaderIdCard: leaderId,
        leaderEmail: String(leader.email || '').trim(),
        leaderPhone: String(leader.phone || '').trim(),
        status: 'OPEN',
        payMethod: C.getEventPaymentMode(ev),
        remittanceLast5: '',
        createdAt: now,
        updatedAt: now,
        submittedAt: ''
      };
      const leaderMember = {
        ...leader,
        draftMemberId: `GDM-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        groupCode: gc,
        eventId: params.eventId,
        groupRole: 'leader',
        idCard: leaderId,
        createdAt: now,
        updatedAt: now
      };
      store.drafts.push(draftRow);
      store.members.push(leaderMember);
      writeLocalGroupDraftStore(store);
      return {
        ok: true,
        groupCode: gc,
        draft: buildPublicDraftSummaryLocal(draftRow, [leaderMember]),
        leaderView: { draft: draftRow, members: [leaderMember] },
        localFallback: true
      };
    }

    if (action === 'upsertGroupDraftMember') {
      const gc = String(params.groupCode || '').trim().toUpperCase();
      const draft = store.drafts.find((d) => String(d.groupCode).toUpperCase() === gc);
      if (!draft) return { ok: false, error: `查無此團報代碼：${gc}` };
      if (String(draft.status).toUpperCase() !== 'OPEN') return { ok: false, error: '本團已送出或已取消，不可再異動' };
      const member = params.member || {};
      const authId = String(params.authIdCard || '').trim().toUpperCase();
      const targetId = String(member.idCard || '').trim().toUpperCase();
      const groupMembers = store.members.filter((m) => String(m.groupCode).toUpperCase() === gc);
      const existing = member.draftMemberId ? groupMembers.find((m) => m.draftMemberId === member.draftMemberId) : null;
      if (existing) {
        const isLdr = authId && authId === String(draft.leaderIdCard).toUpperCase();
        const isSelf = authId && authId === String(existing.idCard).toUpperCase();
        if (!isLdr && !isSelf) return { ok: false, error: '身分驗證失敗，無權修改此筆資料' };
      } else if (groupMembers.length >= 50) {
        return { ok: false, error: '本團已達 50 人上限' };
      }
      if (groupMembers.some((m) => String(m.idCard).toUpperCase() === targetId && (!existing || m.draftMemberId !== existing.draftMemberId))) {
        return { ok: false, error: `身分證 ${C.maskIdCard(targetId)} 已在本團名單內，不可重複加入` };
      }
      const otherActiveDraftMap = new Map(
        store.drafts
          .filter((d) => {
            const st = String(d.status || 'OPEN').trim().toUpperCase();
            return String(d.groupCode || '').trim().toUpperCase() !== gc &&
              String(d.eventId || '').trim() === String(draft.eventId || '').trim() &&
              st !== 'SUBMITTED' && st !== 'CANCELLED';
          })
          .map((d) => [String(d.groupCode || '').trim().toUpperCase(), d])
      );
      const dupOtherMember = store.members.find((m) =>
        otherActiveDraftMap.has(String(m.groupCode || '').trim().toUpperCase()) &&
        String(m.idCard || '').trim().toUpperCase() === targetId
      );
      if (dupOtherMember) {
        const otherDraft = otherActiveDraftMap.get(String(dupOtherMember.groupCode || '').trim().toUpperCase());
        return {
          ok: false,
          errorCode: 'DUPLICATE_MEMBER_OTHER_DRAFT',
          error: `身分證 ${C.maskIdCard(targetId)} 已加入本場另一未結單團報「${otherDraft.groupName}」（代碼：${otherDraft.groupCode}），請先退出原團草稿才可加入新團`,
          localFallback: true
        };
      }
      if (isActiveDuplicateIdCard(draft.eventId, targetId)) {
        return { ok: false, error: `身分證 ${C.maskIdCard(targetId)} 已於本場正式報名` };
      }
      const isEditingLeader = Boolean(existing && existing.groupRole === 'leader');
      const finalEmail = isEditingLeader ? String(member.email || draft.leaderEmail).trim() : draft.leaderEmail;
      const row = {
        ...member,
        draftMemberId: existing ? existing.draftMemberId : `GDM-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        groupCode: gc,
        eventId: draft.eventId,
        groupRole: isEditingLeader ? 'leader' : 'member',
        idCard: isEditingLeader ? existing.idCard : targetId,
        email: finalEmail,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now
      };
      if (existing) {
        const idx = store.members.findIndex((m) => m.draftMemberId === existing.draftMemberId);
        store.members[idx] = row;
      } else {
        store.members.push(row);
      }
      if (isEditingLeader) {
        draft.leaderName = row.name;
        draft.leaderPhone = row.phone;
        draft.leaderEmail = finalEmail;
        store.members.forEach((m) => { if (String(m.groupCode).toUpperCase() === gc) m.email = finalEmail; });
      }
      draft.updatedAt = now;
      writeLocalGroupDraftStore(store);
      const nextMembers = store.members.filter((m) => String(m.groupCode).toUpperCase() === gc);
      return { ok: true, updated: Boolean(existing), draftMemberId: row.draftMemberId, draft: buildPublicDraftSummaryLocal(draft, nextMembers), localFallback: true };
    }

    if (action === 'getGroupDraftMemberSelf') {
      const gc = String(params.groupCode || '').trim().toUpperCase();
      const idCard = String(params.idCard || '').trim().toUpperCase();
      const draft = store.drafts.find((d) => String(d.groupCode).toUpperCase() === gc);
      if (!draft) return { ok: false, error: `查無此團報代碼：${gc}` };
      const matched = store.members.find((m) => String(m.groupCode).toUpperCase() === gc && String(m.idCard).toUpperCase() === idCard);
      if (!matched) return { ok: false, error: '本團名單查無此身分證字號' };
      return { ok: true, status: draft.status, isLeader: matched.groupRole === 'leader', member: matched, localFallback: true };
    }

    if (action === 'getGroupDraftLeaderView') {
      const gc = String(params.groupCode || '').trim().toUpperCase();
      const leaderId = String(params.leaderIdCard || '').trim().toUpperCase();
      const draft = store.drafts.find((d) => String(d.groupCode).toUpperCase() === gc);
      if (!draft) return { ok: false, error: `查無此團報代碼：${gc}` };
      if (String(draft.leaderIdCard).toUpperCase() !== leaderId) return { ok: false, error: '團長身分證驗證失敗' };
      const ev = State.events.find((e) => e.eventId === draft.eventId) || null;
      const catMap = new Map(State.categories.filter((c) => c.eventId === draft.eventId).map((c) => [c.catId, c]));
      const members = store.members
        .filter((m) => String(m.groupCode).toUpperCase() === gc)
        .sort((a, b) => (a.groupRole === 'leader' ? 0 : 1) - (b.groupRole === 'leader' ? 0 : 1) || String(a.createdAt).localeCompare(String(b.createdAt)))
        .map((m) => {
          const cat = catMap.get(m.catId) || null;
          const eff = (ev && cat && String(draft.status).toUpperCase() === 'OPEN')
            ? C.recalcDraftMemberAmount(ev, cat, m)
            : { totalAmount: Number(m.totalAmount || 0), isEarlyBird: false };
          return { ...m, effectiveTotalAmount: eff.totalAmount, effectiveIsEarlyBird: eff.isEarlyBird, catName: cat?.name || m.catId };
        });
      return {
        ok: true,
        draft,
        members,
        totalAmount: members.reduce((s, m) => s + Number(m.effectiveTotalAmount || 0), 0),
        localFallback: true
      };
    }

    if (action === 'removeGroupDraftMember') {
      const gc = String(params.groupCode || '').trim().toUpperCase();
      const dmId = String(params.draftMemberId || '').trim();
      const authId = String(params.authIdCard || '').trim().toUpperCase();
      const draft = store.drafts.find((d) => String(d.groupCode).toUpperCase() === gc);
      if (!draft) return { ok: false, error: `查無此團報代碼：${gc}` };
      if (String(draft.status).toUpperCase() !== 'OPEN') return { ok: false, error: '本團已送出或已取消' };
      const idx = store.members.findIndex((m) => m.draftMemberId === dmId && String(m.groupCode).toUpperCase() === gc);
      if (idx < 0) return { ok: false, error: '查無此成員' };
      const target = store.members[idx];
      if (target.groupRole === 'leader') return { ok: false, error: '團長不可單獨移除，請改用「取消整團草稿」' };
      if (authId !== String(draft.leaderIdCard).toUpperCase() && authId !== String(target.idCard).toUpperCase()) {
        return { ok: false, error: '身分驗證失敗' };
      }
      store.members.splice(idx, 1);
      draft.updatedAt = now;
      writeLocalGroupDraftStore(store);
      return { ok: true, removedId: dmId, localFallback: true };
    }

    if (action === 'cancelGroupDraft') {
      const gc = String(params.groupCode || '').trim().toUpperCase();
      const leaderId = String(params.leaderIdCard || '').trim().toUpperCase();
      const draft = store.drafts.find((d) => String(d.groupCode).toUpperCase() === gc);
      if (!draft) return { ok: false, error: `查無此團報代碼：${gc}` };
      if (String(draft.leaderIdCard).toUpperCase() !== leaderId) return { ok: false, error: '僅限團長可取消草稿' };
      draft.status = 'CANCELLED';
      draft.updatedAt = now;
      writeLocalGroupDraftStore(store);
      return { ok: true, groupCode: gc, status: 'CANCELLED', localFallback: true };
    }

    if (action === 'submitGroupDraft') {
      const gc = String(params.groupCode || '').trim().toUpperCase();
      const leaderId = String(params.leaderIdCard || '').trim().toUpperCase();
      const last5 = String(params.remittanceLast5 || '').trim();
      const draft = store.drafts.find((d) => String(d.groupCode).toUpperCase() === gc);
      if (!draft) return { ok: false, error: `查無此團報代碼：${gc}` };
      if (String(draft.leaderIdCard).toUpperCase() !== leaderId) return { ok: false, error: '團長身分證驗證失敗' };
      if (String(draft.status).toUpperCase() !== 'OPEN') return { ok: false, error: '本團已送出或已取消' };
      const ev = State.events.find((e) => e.eventId === draft.eventId);
      const win = C.getEventRegistrationWindowStatus(ev);
      if (!win.open) return { ok: false, error: win.label };
      const members = store.members
        .filter((m) => String(m.groupCode).toUpperCase() === gc)
        .sort((a, b) => (a.groupRole === 'leader' ? 0 : 1) - (b.groupRole === 'leader' ? 0 : 1));
      if (members.length < 2) return { ok: false, error: '團體報名至少須 2 位成員' };
      const payMethod = C.getEventPaymentMode(ev);
      if (payMethod === 'MANUAL_ATM' && !/^\d{5}$/.test(last5)) return { ok: false, error: '銀行轉帳必填 5 位純數字末五碼' };
      const activeParts = State.participants.filter((p) => p.eventId === draft.eventId && String(p.payStatus).toUpperCase() !== 'CANCELLED');
      const effEvQuota = C.getEffectiveEventQuota ? C.getEffectiveEventQuota(ev, State.categories).totalQuota : Number(ev.maxQuota || 0);
      if (effEvQuota > 0 && activeParts.length + members.length > effEvQuota) {
        return { ok: false, error: `活動總名額不足（上限 ${effEvQuota} 人）` };
      }
      const catMap = new Map(State.categories.filter((c) => c.eventId === draft.eventId).map((c) => [c.catId, c]));
      const catCnts = {};
      members.forEach((m) => { catCnts[m.catId] = (catCnts[m.catId] || 0) + 1; });
      for (const [cid, addCnt] of Object.entries(catCnts)) {
        const cObj = catMap.get(cid);
        if (!cObj) return { ok: false, error: `無效組別：${cid}` };
        const usedC = activeParts.filter((p) => p.catId === cid).length;
        if (Number(cObj.quota || 0) > 0 && usedC + addCnt > Number(cObj.quota)) {
          return { ok: false, error: `分組「${cObj.name}」名額不足` };
        }
      }
      for (const m of members) {
        if (isActiveDuplicateIdCard(draft.eventId, m.idCard)) {
          return { ok: false, error: `成員「${m.name}」已於本場正式報名，請先移除再送單` };
        }
      }
      const dateCompact = now.slice(0, 10).replace(/-/g, '');
      const sharedLocalTradeNo = payMethod === 'ONLINE_PAYUNi' ? `PU${Date.now()}` : '';
      const createdRunners = members.map((m, idx) => {
        const cat = catMap.get(m.catId);
        const eff = C.recalcDraftMemberAmount(ev, cat, m);
        return {
          participantId: `TUR-${dateCompact}-${Math.floor(10000 + Math.random() * 90000)}`,
          eventId: draft.eventId,
          catId: m.catId,
          bibNumber: '',
          groupCode: gc,
          groupName: draft.groupName,
          groupRole: idx === 0 ? 'leader' : 'member',
          name: m.name,
          lastName: m.lastName || '',
          firstName: m.firstName || '',
          idCard: String(m.idCard || '').toUpperCase(),
          gender: m.gender || '',
          birthday: m.birthday || '',
          age: Number(m.age || 0),
          nationality: m.nationality || 'TWN',
          phone: m.phone || '',
          email: draft.leaderEmail,
          city: m.city || '',
          emergencyName: m.emergencyName || '',
          emergencyPhone: m.emergencyPhone || '',
          diet: m.diet || '',
          remark: m.remark || '',
          totalAmount: eff.totalAmount,
          addonsDetail: m.addonsDetail || '[]',
          customFieldsJson: m.customFieldsJson || '{}',
          memberId: m.memberId || '',
          payMethod,
          remittanceLast5: payMethod === 'MANUAL_ATM' ? last5 : '',
          merTradeNo: sharedLocalTradeNo,
          payStatus: 'UNPAID',
          paymentType: payMethod === 'ONLINE_PAYUNi' ? (params.paymentType || 'CREDIT') : 'MANUAL',
          tradeNo: '',
          payInfo: payMethod === 'ONLINE_PAYUNi' ? '等待統一金流（PAYUNi）付款授權' : '',
          paidAt: '',
          chipUid: '',
          checkinStatus: 'pending',
          raceStatus: 'dns',
          penaltySeconds: 0,
          createdAt: now
        };
      });
      draft.status = 'SUBMITTED';
      draft.remittanceLast5 = payMethod === 'MANUAL_ATM' ? last5 : '';
      draft.submittedAt = now;
      draft.updatedAt = now;
      writeLocalGroupDraftStore(store);
      return {
        ok: true,
        groupCode: gc,
        merTradeNo: sharedLocalTradeNo,
        count: createdRunners.length,
        totalAmount: createdRunners.reduce((s, r) => s + Number(r.totalAmount || 0), 0),
        payStatus: 'UNPAID',
        runners: createdRunners,
        submittedAt: now,
        localFallback: true
      };
    }

    return { ok: false, error: `不支援的動作：${action}` };
  }

  async function callGroupDraftApi(action, params = {}, method = 'POST') {
    if (State.syncMode === 'offline' && State.gasUrl) {
      return { ok: false, error: '目前為 📴 單機離線模式，線上協作團報須切回 🌐 雲端連線才能跨地區同步。' };
    }
    if (isCloudSyncEnabled()) {
      try {
        if (method === 'GET') {
          return await C.gasGet(State.gasUrl, { action, ...params });
        }
        return await C.gasPost(State.gasUrl, { action, ...params, siteUrl: getPublicSiteUrl() });
      } catch (err) {
        return { ok: false, error: `雲端連線失敗：${err.message || err}` };
      }
    }
    return await localGroupDraftStoreApi(action, params);
  }

  function clearRegFormInputsForNextMember() {
    if ($('#regNationality')) $('#regNationality').value = 'TWN';
    if ($('#regNationalityCustom')) { $('#regNationalityCustom').value = ''; $('#regNationalityCustom').classList.add('hidden'); }
    if ($('#regName')) $('#regName').value = '';
    if ($('#regIdCard')) $('#regIdCard').value = '';
    if ($('#regGender')) $('#regGender').value = '';
    setDobDropdowns('reg', '');
    if ($('#regPhone')) $('#regPhone').value = '';
    if ($('#regDiet')) $('#regDiet').value = '';
    if ($('#regEmergName')) $('#regEmergName').value = '';
    if ($('#regEmergPhone')) $('#regEmergPhone').value = '';
    if ($('#regRemark')) $('#regRemark').value = '';
    $$('.reg-addon').forEach((cb) => { cb.checked = false; });
    $$('.reg-cf-input').forEach((el) => {
      if (el.type === 'radio' || el.type === 'checkbox') el.checked = false;
      else el.value = '';
    });
    if ($('#regLodgingNoteWrap')) $('#regLodgingNoteWrap').classList.add('hidden');
    if ($('#regLodgingAmount')) $('#regLodgingAmount').value = '';
    if ($('#regLodgingNote')) $('#regLodgingNote').value = '';
    if ($('#regGearNoteWrap')) $('#regGearNoteWrap').classList.add('hidden');
    if ($('#regGearAmount')) $('#regGearAmount').value = '';
    if ($('#regGearNote')) $('#regGearNote').value = '';
    if ($('#regConsent')) $('#regConsent').checked = false;
  }

  function prefillRegFormFromDraftMember(m) {
    if (!m) return;
    if ($('#regCatId') && m.catId) $('#regCatId').value = m.catId;
    const nat = String(m.nationality || 'TWN').toUpperCase();
    const natEl = $('#regNationality');
    const natCustom = $('#regNationalityCustom');
    if (natEl) {
      const hasOpt = Array.from(natEl.options).some((o) => o.value === nat);
      if (hasOpt) {
        natEl.value = nat;
        if (natCustom) { natCustom.classList.add('hidden'); natCustom.value = ''; }
      } else {
        natEl.value = 'OTHER';
        if (natCustom) { natCustom.classList.remove('hidden'); natCustom.value = nat; }
      }
    }
    if ($('#regName')) $('#regName').value = m.name || '';
    if ($('#regIdCard')) $('#regIdCard').value = String(m.idCard || '').toUpperCase();
    if ($('#regGender')) $('#regGender').value = m.gender || '';
    setDobDropdowns('reg', m.birthday || '');
    if ($('#regPhone')) $('#regPhone').value = m.phone || '';
    if ($('#regEmail')) $('#regEmail').value = m.email || '';
    if ($('#regDiet')) $('#regDiet').value = C.normalizeDietValue(m.diet || '') || m.diet || '';
    if ($('#regEmergName')) $('#regEmergName').value = m.emergencyName || '';
    if ($('#regEmergPhone')) $('#regEmergPhone').value = m.emergencyPhone || '';
    const strippedRem = String(m.remark || '')
      .replace(/\[早鳥價\]\s*/g, '')
      .replace(/\[住宿[^\]]*\]\s*/g, '')
      .replace(/\[用品加購[^\]]*\]\s*/g, '')
      .trim();
    if ($('#regRemark')) $('#regRemark').value = strippedRem;

    const cf = C.parseJsonSafe(m.customFieldsJson, {});
    $$('.reg-cf-input').forEach((el) => {
      const k = el.dataset.cfKey;
      const t = el.dataset.cfType;
      if (!k) return;
      const val = cf[k];
      if (t === 'radio') el.checked = String(el.value) === String(val ?? '');
      else if (t === 'checkbox') el.checked = Array.isArray(val) ? val.includes(el.value) : false;
      else el.value = val !== undefined && val !== null ? String(val) : '';
    });

    const chosenAddons = C.parseJsonSafe(m.addonsDetail, []);
    $$('.reg-addon').forEach((cb) => {
      const name = cb.dataset.name || '';
      cb.checked = Array.isArray(chosenAddons) && chosenAddons.some((x) => x === name || String(x).startsWith(name));
    });
    if ($('#regLodgingAmount') && cf.lodging_amount !== undefined) $('#regLodgingAmount').value = String(cf.lodging_amount);
    if ($('#regLodgingNote') && cf.lodging_note !== undefined) $('#regLodgingNote').value = String(cf.lodging_note);
    if ($('#regGearAmount') && cf.gear_amount !== undefined) $('#regGearAmount').value = String(cf.gear_amount);
    if ($('#regGearNote') && cf.gear_note !== undefined) $('#regGearNote').value = String(cf.gear_note);
    if ($('#regConsent')) $('#regConsent').checked = true;
  }

  function openDupLeaderDraftModal(existingDraft, leaderIdCard) {
    const modal = $('#dupLeaderDraftModal');
    const gc = String(existingDraft?.groupCode || '').trim().toUpperCase();
    const gName = String(existingDraft?.groupName || '').trim() || gc;
    const evId = String(existingDraft?.eventId || State.regEventId || '').trim();
    const memberCount = Number(existingDraft?.memberCount || 0);
    const normLeaderId = String(leaderIdCard || '').trim().toUpperCase();
    const shareUrl = `${location.origin}${location.pathname}#group/${encodeURIComponent(gc)}`;

    if (gc) {
      saveRecentGroupCode({ groupCode: gc, groupName: gName, eventId: evId, role: 'leader' });
    }
    if (!modal) {
      toast(`⚠️ 您在本場活動已建立過協作團報「${gName}」（${gc}），同活動限開一團。`, 'warn');
      return;
    }

    const nameEl = $('#dupDraftGroupName');
    const codeEl = $('#dupDraftGroupCode');
    const cntEl = $('#dupDraftMemberCount');
    if (nameEl) nameEl.textContent = gName;
    if (codeEl) codeEl.textContent = gc || '-';
    if (cntEl) cntEl.textContent = memberCount > 0 ? `${memberCount} 人` : '進行中（未結單）';

    const closeModal = () => modal.classList.add('hidden');
    const closeBtn1 = $('#btnCloseDupLeaderDraft');
    const closeBtn2 = $('#btnCloseDupLeaderDraftFooter');
    if (closeBtn1) closeBtn1.onclick = closeModal;
    if (closeBtn2) closeBtn2.onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    const goLeaderBtn = $('#btnDupDraftGoLeader');
    if (goLeaderBtn) {
      goLeaderBtn.onclick = async () => {
        closeModal();
        if (!gc) return;
        State.collabCtx = null;
        try { history.replaceState(null, '', `${location.pathname}${location.search}#group/${encodeURIComponent(gc)}`); } catch (_) {}
        switchView('public-group-hub');
        if (normLeaderId) {
          await loadGroupDraftLeader(gc, normLeaderId);
        } else {
          await loadGroupDraftPublic(gc);
        }
      };
    }

    const copyBtn = $('#btnDupDraftCopyLink');
    if (copyBtn) {
      copyBtn.onclick = () => copyTextWithToast(shareUrl, `📋 已複製原團報邀請連結（${gc}）！可直接貼到 LINE 群組`);
    }

    modal.classList.remove('hidden');
  }

  async function submitCollabForm() {
    const res = validateRegForm();
    if (!res.isValid) {
      if (res.firstInvalidSel) {
        const el = document.querySelector(res.firstInvalidSel);
        if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      }
      return toast(res.firstErr || '尚有必填欄位未完成', 'error');
    }

    const btn = $('#btnSubmitCollabForm');
    const prevTxt = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ 同步中…'; }

    try {
      const ctx = State.collabCtx;
      if (!ctx) {
        // 團長建立新的線上協作團報表
        const evId = State.regEventId;
        const grpName = $('#regGroupName').value.trim();
        const apiRes = await callGroupDraftApi('createGroupDraft', {
          eventId: evId,
          groupName: grpName,
          leader: res.runner
        }, 'POST');
        if (!apiRes?.ok) {
          if (apiRes?.errorCode === 'DUPLICATE_LEADER_DRAFT' && apiRes?.existingDraft) {
            openDupLeaderDraftModal(apiRes.existingDraft, res.runner.idCard);
            return;
          }
          toast(`❌ 開團失敗：${apiRes?.error || '未知錯誤'}`, 'error');
          return;
        }
        const gc = apiRes.groupCode;
        saveRecentGroupCode({ groupCode: gc, groupName: grpName, eventId: evId, role: 'leader' });
        State.groupHub = {
          code: gc,
          draft: apiRes.draft,
          leaderView: {
            draft: apiRes.leaderView?.draft || apiRes.draft,
            members: (apiRes.leaderView?.members || []).map((m) => {
              const cat = State.categories.find((c) => c.catId === m.catId);
              return { ...m, effectiveTotalAmount: Number(m.totalAmount || 0), catName: cat?.name || m.catId };
            }),
            totalAmount: Number(apiRes.draft?.totalAmount || res.runner.totalAmount || 0)
          },
          leaderIdCard: String(res.runner.idCard || '').toUpperCase(),
          loading: false,
          lastSubmitReceipt: null
        };
        try { history.replaceState(null, '', `${location.pathname}${location.search}#group/${encodeURIComponent(gc)}`); } catch (_) {}
        toast(`🚀 線上團報建立成功！團報碼 ${gc}，請複製連結分享給各地團員填報！`, 'success');
        switchView('public-group-hub');
        return;
      }

      // 團員自助加入 / 團員修改 / 團長代填 / 團長編輯
      const memberPayload = { ...res.runner };
      if (ctx.draftMemberId) memberPayload.draftMemberId = ctx.draftMemberId;
      const authId = ctx.authIdCard || String(res.runner.idCard || '').toUpperCase();
      const apiRes = await callGroupDraftApi('upsertGroupDraftMember', {
        groupCode: ctx.groupCode,
        member: memberPayload,
        authIdCard: authId
      }, 'POST');
      if (!apiRes?.ok) {
        toast(`❌ 儲存失敗：${apiRes?.error || '未知錯誤'}`, 'error');
        return;
      }

      const backCode = ctx.groupCode;
      const wasLeaderAction = ctx.mode === 'leader_add' || ctx.mode === 'leader_edit';
      const leaderId = State.groupHub.leaderIdCard || (wasLeaderAction ? authId : '');
      saveRecentGroupCode({
        groupCode: backCode,
        groupName: ctx.groupName,
        eventId: ctx.eventId,
        role: wasLeaderAction ? 'leader' : 'member'
      });
      State.collabCtx = null;
      State.groupHub.code = backCode;
      State.groupHub.draft = apiRes.draft || State.groupHub.draft;
      toast(
        apiRes.updated
          ? `✅ 已更新「${res.runner.name}」的團報草稿資料！`
          : `✅ 「${res.runner.name}」已成功加入團報 ${backCode}（目前共 ${apiRes.draft?.memberCount || '?'} 人）！`,
        'success'
      );
      switchView('public-group-hub');
      if (wasLeaderAction && leaderId) {
        await loadGroupDraftLeader(backCode, leaderId, true);
      } else {
        await loadGroupDraftPublic(backCode, true);
      }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
    }
  }

  async function loadGroupDraftPublic(code, silent = false) {
    const gc = String(code || '').trim().toUpperCase();
    if (!gc) { if (!silent) toast('請輸入團報代碼', 'warn'); return false; }
    State.groupHub.code = gc;
    State.groupHub.loading = true;
    State.groupHub.leaderView = null;
    State.groupHub.lastSubmitReceipt = null;
    renderGroupHub();

    const res = await callGroupDraftApi('getGroupDraft', { groupCode: gc }, 'GET');
    State.groupHub.loading = false;
    if (!res?.ok) {
      State.groupHub.draft = null;
      renderGroupHub();
      if (!silent) toast(res?.error || '查無此團報資料', 'error');
      return false;
    }
    State.groupHub.draft = res.draft;
    saveRecentGroupCode({ groupCode: gc, groupName: res.draft.groupName, eventId: res.draft.eventId, role: 'member' });
    try { history.replaceState(null, '', `${location.pathname}${location.search}#group/${encodeURIComponent(gc)}`); } catch (_) {}
    renderGroupHub();
    return true;
  }

  async function loadGroupDraftLeader(code, leaderIdCard, silent = false) {
    const gc = String(code || '').trim().toUpperCase();
    const idCard = String(leaderIdCard || '').trim().toUpperCase();
    if (!gc || !idCard) { if (!silent) toast('請輸入團報代碼與團長身分證字號', 'warn'); return false; }
    State.groupHub.code = gc;
    State.groupHub.loading = true;
    renderGroupHub();

    const res = await callGroupDraftApi('getGroupDraftLeaderView', { groupCode: gc, leaderIdCard: idCard }, 'POST');
    State.groupHub.loading = false;
    if (!res?.ok) {
      State.groupHub.leaderView = null;
      renderGroupHub();
      if (!silent) toast(res?.error || '團長驗證失敗', 'error');
      return false;
    }
    State.groupHub.leaderIdCard = idCard;
    State.groupHub.leaderView = {
      draft: res.draft,
      members: res.members || [],
      totalAmount: Number(res.totalAmount || 0)
    };
    State.groupHub.draft = {
      groupCode: res.draft.groupCode,
      eventId: res.draft.eventId,
      groupName: res.draft.groupName,
      leaderName: res.draft.leaderName,
      status: String(res.draft.status || 'OPEN').toUpperCase(),
      payMethod: res.draft.payMethod || 'MANUAL_ATM',
      createdAt: res.draft.createdAt,
      updatedAt: res.draft.updatedAt,
      submittedAt: res.draft.submittedAt,
      memberCount: (res.members || []).length,
      totalAmount: Number(res.totalAmount || 0),
      members: (res.members || []).map((m) => ({
        draftMemberId: m.draftMemberId,
        groupRole: m.groupRole,
        name: m.name,
        catId: m.catId,
        catName: m.catName,
        totalAmount: m.effectiveTotalAmount,
        savedAmount: m.totalAmount,
        addonsDetail: m.addonsDetail,
        createdAt: m.createdAt
      }))
    };
    saveRecentGroupCode({ groupCode: gc, groupName: res.draft.groupName, eventId: res.draft.eventId, role: 'leader' });
    try { history.replaceState(null, '', `${location.pathname}${location.search}#group/${encodeURIComponent(gc)}`); } catch (_) {}
    renderGroupHub();
    return true;
  }

  function renderGroupHub() {
    const codeInp = $('#groupHubCodeInput');
    const idInp = $('#groupHubLeaderIdInput');
    if (codeInp && State.groupHub.code && !codeInp.value) codeInp.value = State.groupHub.code;
    if (idInp && State.groupHub.leaderIdCard && !idInp.value) idInp.value = State.groupHub.leaderIdCard;

    // 渲染本機近期團報捷徑
    const recentBox = $('#groupHubRecentBox');
    const recents = getRecentGroupCodes();
    if (recentBox) {
      if (recents.length) {
        recentBox.classList.remove('hidden');
        recentBox.innerHTML = `<span class="text-[11px] font-bold text-slate-500">🕒 近期團報：</span>` + recents.map((r) => `
          <button type="button" data-recent-group="${C.escapeHtml(r.groupCode)}" class="px-2.5 py-1 rounded-lg border border-slate-200 hover:border-indigo-400 bg-slate-50 hover:bg-indigo-50 text-[11px] font-bold text-slate-700 transition">
            ${r.role === 'leader' ? '👑' : '👥'} ${C.escapeHtml(r.groupName || r.groupCode)} <span class="mono text-indigo-700">(${C.escapeHtml(r.groupCode)})</span>
          </button>`).join('');
        recentBox.querySelectorAll('[data-recent-group]').forEach((b) => {
          b.onclick = () => {
            if (codeInp) codeInp.value = b.dataset.recentGroup;
            loadGroupDraftPublic(b.dataset.recentGroup);
          };
        });
      } else {
        recentBox.classList.add('hidden');
      }
    }

    const box = $('#groupHubDetailBox');
    if (!box) return;

    if (State.groupHub.loading) {
      box.innerHTML = `<div class="bg-white rounded-2xl border p-8 text-center text-sm font-bold text-slate-500">⏳ 正在同步團報最新名單…</div>`;
      return;
    }

    // 若剛完成正式送單，顯示醒目完成收據卡
    if (State.groupHub.lastSubmitReceipt) {
      const rec = State.groupHub.lastSubmitReceipt;
      const ev = State.events.find((e) => e.eventId === rec.eventId);
      const catMap = new Map(State.categories.filter((c) => c.eventId === rec.eventId).map((c) => [c.catId, c.name]));
      const isPaid = rec.payStatus === 'PAID';
      box.innerHTML = `
        <div class="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-5 shadow-md space-y-4 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-3">
            <div>
              <div class="text-lg font-black text-emerald-950">🎉 團報正式完成！已寫入正式報名名單</div>
              <div class="text-emerald-900 mt-0.5">
                團名：<b>${C.escapeHtml(rec.groupName)}</b> ｜ 團報碼：<span class="mono font-black px-1.5 py-0.5 rounded bg-emerald-200">${C.escapeHtml(rec.groupCode)}</span> ｜ 賽事：<b>${C.escapeHtml(ev?.nameZh || rec.eventId)}</b>
              </div>
            </div>
            <span class="px-3 py-1 rounded-full font-black ${isPaid ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-slate-950'}">
              ${isPaid ? '✅ 已付款並配號' : '⏳ 待大會對帳入帳'}
            </span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div class="bg-white p-3 rounded-xl border border-emerald-200"><div class="text-slate-500">正式團報人數</div><div class="text-xl font-black mono text-slate-900">${rec.count} 人</div></div>
            <div class="bg-white p-3 rounded-xl border border-emerald-200"><div class="text-slate-500">統一匯款總額</div><div class="text-xl font-black mono text-amber-700">NT$ ${Number(rec.totalAmount || 0).toLocaleString()}</div></div>
            <div class="bg-white p-3 rounded-xl border border-emerald-200"><div class="text-slate-500">${isPaid ? '繳費方式' : '已填匯款末五碼'}</div><div class="text-xl font-black mono text-emerald-700">${isPaid ? 'PAYUNi 線上付款' : C.escapeHtml(rec.remittanceLast5 || '-')}</div></div>
          </div>
          <div class="bg-white rounded-xl border border-emerald-200 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-900 text-white">
                <tr><th class="p-2">#</th><th class="p-2">姓名</th><th class="p-2">組別</th><th class="p-2">正式報名序號</th><th class="p-2">號碼布</th><th class="p-2 text-right">金額</th></tr>
              </thead>
              <tbody class="divide-y">
                ${(rec.runners || []).map((r, i) => `
                  <tr>
                    <td class="p-2 mono">${i === 0 ? '👑' : i + 1}</td>
                    <td class="p-2 font-bold">${C.escapeHtml(r.name)}</td>
                    <td class="p-2">${C.escapeHtml(catMap.get(r.catId) || r.catId)}</td>
                    <td class="p-2 mono font-bold text-slate-700">${C.escapeHtml(r.participantId)}</td>
                    <td class="p-2 mono font-bold text-emerald-700">${C.escapeHtml(r.bibNumber || '入帳後配號')}</td>
                    <td class="p-2 text-right mono font-bold">NT$ ${Number(r.totalAmount || 0).toLocaleString()}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div class="text-emerald-900 font-bold">✉️ 系統已自動寄發完整團報確認信至團長信箱；本草稿團已鎖定無法再增減成員。</div>
            <button type="button" id="btnReceiptGoLookup" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black shadow">🔍 前往查詢與修改</button>
          </div>
        </div>`;
      const goLk = document.getElementById('btnReceiptGoLookup');
      if (goLk) {
        goLk.onclick = () => {
          if ($('#lookupIdCard')) $('#lookupIdCard').value = State.groupHub.leaderIdCard || '';
          if ($('#lookupCred')) $('#lookupCred').value = rec.groupCode;
          switchView('public-lookup');
        };
      }
      return;
    }

    const pubDraft = State.groupHub.draft;
    const ldrView = State.groupHub.leaderView;

    if (!pubDraft && !ldrView) {
      box.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs">
          <div class="font-black text-base text-slate-900">💡 協作式團報怎麼運作？（簡單 3 步驟）</div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div class="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
              <div class="font-black text-sm text-amber-950">① 團長先建立團報表</div>
              <p class="text-slate-700 leading-relaxed">點「🚀 選賽事開新團」→ 選擇場次並切換「團體報名 → 🌐 線上開團」，填完團長資料即可取得專屬 <b>團報碼</b> 與 <b>分享連結</b>。</p>
            </div>
            <div class="p-4 rounded-xl bg-indigo-50 border border-indigo-200 space-y-1">
              <div class="font-black text-sm text-indigo-950">② 各地團員自行填報</div>
              <p class="text-slate-700 leading-relaxed">將連結貼到 LINE 群組，各地團員點開就能自行選擇組別、加購並加入本團（免填匯款末五碼），送單前皆可自改或退出。</p>
            </div>
            <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
              <div class="font-black text-sm text-emerald-950">③ 團長彙整統一報名匯款</div>
              <p class="text-slate-700 leading-relaxed">名單收齊後，團長輸入「團報碼＋身分證」核對總人數與總金額、辦理統一匯款並填入末五碼，一鍵完成全團正式報名！</p>
            </div>
          </div>
        </div>`;
      return;
    }

    const draftMeta = ldrView ? ldrView.draft : pubDraft;
    const ev = State.events.find((e) => e.eventId === draftMeta.eventId) || null;
    const evWin = C.getEventRegistrationWindowStatus(ev);
    const evCats = State.categories.filter((c) => c.eventId === draftMeta.eventId);
    const status = String(draftMeta.status || 'OPEN').toUpperCase();
    const isOpen = status === 'OPEN';
    const isSubmitted = status === 'SUBMITTED';
    const isCancelled = status === 'CANCELLED';
    const shareUrl = C.buildGroupShareUrl(draftMeta.groupCode);
    const statusBadge = isOpen
      ? '<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black">🟢 募集中（開放團員加入）</span>'
      : (isSubmitted
        ? '<span class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 font-black">✅ 已由團長完成正式報名</span>'
        : '<span class="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 font-black">⚪ 已取消草稿</span>');

    // 各組目前剩餘名額即時提示（單次 O(N) 掃描取代多層 filter）
    const activeEvParts = State.participants.filter((p) => p.eventId === draftMeta.eventId && String(p.payStatus).toUpperCase() !== 'CANCELLED');
    const usedByCatMap = new Map();
    activeEvParts.forEach((p) => usedByCatMap.set(p.catId, (usedByCatMap.get(p.catId) || 0) + 1));
    const quotaChips = evCats.map((c) => {
      const used = usedByCatMap.get(c.catId) || 0;
      const rem = Number(c.quota) > 0 ? Math.max(0, Number(c.quota) - used) : 9999;
      return `<span class="px-2 py-0.5 rounded-full border ${rem <= 5 ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-700'} font-bold">${C.escapeHtml(c.name)}：剩 ${Number(c.quota) > 0 ? `${rem}/${c.quota}` : '不限'}</span>`;
    }).join('');

    // ===================== A. 團長管理與統一送單匯款視角 =====================
    if (ldrView) {
      const members = ldrView.members || [];
      const grandTotal = members.reduce((s, m) => s + Number(m.effectiveTotalAmount ?? m.totalAmount ?? 0), 0);
      const bank = C.getEventBankInfo(ev, State.globalConfig);
      const payMode = C.getEventPaymentMode(ev);
      const isManual = payMode === 'MANUAL_ATM';
      const canSubmit = isOpen && evWin.open && members.length >= 2 && members.length <= 50;

      // 檢查各組是否超過目前剩餘名額（複用 O(N) 預計算 Map）
      const quotaWarnings = [];
      if (isOpen && ev) {
        const activeEvCnt = activeEvParts.length;
        if (Number(ev.maxQuota || 0) > 0 && activeEvCnt + members.length > Number(ev.maxQuota)) {
          quotaWarnings.push(`活動總名額不足（剩 ${Math.max(0, Number(ev.maxQuota) - activeEvCnt)} 人，本團 ${members.length} 人）`);
        }
        const needByCat = {};
        members.forEach((m) => { needByCat[m.catId] = (needByCat[m.catId] || 0) + 1; });
        Object.entries(needByCat).forEach(([cid, need]) => {
          const cObj = evCats.find((c) => c.catId === cid);
          if (cObj && Number(cObj.quota || 0) > 0) {
            const usedC = usedByCatMap.get(cid) || 0;
            const rem = Math.max(0, Number(cObj.quota) - usedC);
            if (need > rem) quotaWarnings.push(`「${cObj.name}」剩餘名額 ${rem} 人，但本團選填 ${need} 人`);
          }
        });
      }

      box.innerHTML = `
        <div class="bg-white rounded-2xl border-2 border-amber-400 shadow-sm p-4 sm:p-5 space-y-4 text-xs">
          <div class="flex flex-wrap items-start justify-between gap-3 border-b border-amber-200 pb-3">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 font-black mono text-sm">${C.escapeHtml(draftMeta.groupCode)}</span>
                <h2 class="text-lg font-black text-slate-900">👑 團長管理：${C.escapeHtml(draftMeta.groupName)}</h2>
                ${statusBadge}
              </div>
              <div class="text-slate-600">
                賽事：<b>${C.escapeHtml(ev?.nameZh || draftMeta.eventId)}</b> ｜ 團長：<b>${C.escapeHtml(draftMeta.leaderName)}</b>（${C.escapeHtml(draftMeta.leaderEmail)}）
              </div>
              ${quotaChips ? `<div class="flex flex-wrap gap-1.5 pt-1"><span class="text-[11px] text-slate-500 font-bold">目前剩餘名額：</span>${quotaChips}</div>` : ''}
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" id="btnHubRefreshLeader" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold">🔄 重新整理名單</button>
              <button type="button" id="btnHubSwitchPublic" class="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold border border-indigo-200">👀 檢視團員視角</button>
            </div>
          </div>

          ${isOpen ? `
            <!-- 分享連結工具箱 -->
            <div class="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 space-y-2">
              <div class="font-black text-indigo-950">🔗 分享給各地團員自行填寫資料（貼到 LINE 群組即可）</div>
              <div class="flex flex-wrap items-center gap-2">
                <input type="text" readonly value="${C.escapeHtml(shareUrl)}" class="flex-1 min-w-[220px] px-3 py-2 border border-indigo-300 rounded-lg bg-white mono text-xs text-slate-700" />
                <button type="button" id="btnHubCopyLink" class="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black shadow">📋 複製連結</button>
                <button type="button" id="btnHubCopyLine" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow">💬 複製 LINE 揪團文案</button>
              </div>
            </div>` : ''}

          <!-- 成員彙整表 -->
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-black text-sm text-slate-900">📋 團員彙整名單（共 ${members.length} / 50 人）</div>
              ${isOpen && evWin.open && members.length < 50 ? `
                <button type="button" id="btnHubLeaderAddMember" class="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow">➕ 團長代填新增團員</button>` : ''}
            </div>
            <div class="overflow-x-auto border rounded-xl">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-900 text-white">
                  <tr>
                    <th class="p-2.5">#</th>
                    <th class="p-2.5">姓名 / 身分證</th>
                    <th class="p-2.5">組別 / 加購</th>
                    <th class="p-2.5">手機 / 飲食</th>
                    <th class="p-2.5 text-right">有效金額</th>
                    ${isOpen ? '<th class="p-2.5 text-center">操作</th>' : ''}
                  </tr>
                </thead>
                <tbody class="divide-y bg-white">
                  ${members.map((m, idx) => {
                    const isLdr = m.groupRole === 'leader';
                    const effAmt = Number(m.effectiveTotalAmount ?? m.totalAmount ?? 0);
                    const savedAmt = Number(m.totalAmount ?? effAmt);
                    const priceChanged = isOpen && effAmt !== savedAmt;
                    const addons = C.parseJsonSafe(m.addonsDetail, []);
                    return `
                      <tr class="${isLdr ? 'bg-amber-50/50' : ''}">
                        <td class="p-2.5 mono font-bold whitespace-nowrap">${isLdr ? '👑 團長' : `#${idx + 1}`}</td>
                        <td class="p-2.5 whitespace-nowrap">
                          <div class="font-black text-slate-900">${C.escapeHtml(m.name)}</div>
                          <div class="text-[11px] mono text-slate-500">${C.escapeHtml(C.maskIdCard(m.idCard))}</div>
                        </td>
                        <td class="p-2.5">
                          <div class="font-bold text-slate-800">${C.escapeHtml(m.catName || m.catId)}</div>
                          ${Array.isArray(addons) && addons.length ? `<div class="text-[11px] text-slate-500">${C.escapeHtml(addons.join('、'))}</div>` : ''}
                        </td>
                        <td class="p-2.5 whitespace-nowrap">
                          <div class="mono">${C.escapeHtml(m.phone || '-')}</div>
                          <div class="text-[11px] text-slate-500">${C.escapeHtml(m.diet || '-')}</div>
                        </td>
                        <td class="p-2.5 text-right mono whitespace-nowrap">
                          <div class="font-black text-amber-700">NT$ ${effAmt.toLocaleString()}</div>
                          ${priceChanged ? `<div class="text-[10px] text-rose-600 font-bold">原填 $${savedAmt}（費率已更新）</div>` : ''}
                        </td>
                        ${isOpen ? `
                          <td class="p-2.5 text-center whitespace-nowrap">
                            <div class="inline-flex gap-1">
                              <button type="button" data-hub-edit="${C.escapeHtml(m.draftMemberId)}" class="px-2 py-1 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold">✏️ 編輯</button>
                              ${!isLdr ? `<button type="button" data-hub-rm="${C.escapeHtml(m.draftMemberId)}" data-hub-rm-name="${C.escapeHtml(m.name)}" class="px-2 py-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold">🗑️ 移除</button>` : ''}
                            </div>
                          </td>` : ''}
                      </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          ${isOpen ? `
            <!-- 團長統一完成報名與匯款結帳區 -->
            <div class="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
                <div class="font-black text-sm text-emerald-950">🏦 步驟 3：團長統一完成報名並辦理匯款</div>
                <div class="text-right">
                  <span class="text-slate-600">全團 ${members.length} 人應繳總額：</span>
                  <span class="text-xl font-black mono text-rose-700">NT$ ${grandTotal.toLocaleString()}</span>
                </div>
              </div>
              ${!evWin.open ? `<div class="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 font-bold">⛔ 本活動目前不可送單：${C.escapeHtml(evWin.label)}</div>` : ''}
              ${members.length < 2 ? `<div class="p-2.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 font-bold">⏳ 團體報名至少須 2 人（目前 ${members.length} 人），請分享連結邀請團員或點上方「➕ 團長代填新增團員」。</div>` : ''}
              ${quotaWarnings.length ? `<div class="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 font-bold">⚠️ 名額提醒：${C.escapeHtml(quotaWarnings.join('；'))}</div>` : ''}

              ${isManual ? `
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                  <div class="p-3 rounded-xl bg-white border border-emerald-200 text-[11px] leading-relaxed mono">
                    <div class="font-black text-slate-900 mb-1">🏦 指定匯款帳號（請一次匯入整團總額 NT$ ${grandTotal.toLocaleString()}）</div>
                    <div>銀行：(${C.escapeHtml(bank.bankCode || '004')}) ${C.escapeHtml(bank.bankName || '台灣銀行')}</div>
                    <div>帳號：<b>${C.escapeHtml(bank.bankAccount || '請洽主辦單位')}</b></div>
                    <div>戶名：${C.escapeHtml(bank.bankAccountName || 'TUR 台灣超級跑者')}</div>
                  </div>
                  <div class="space-y-1.5">
                    <label class="block font-black text-emerald-950">🏦 整團匯款帳號末 5 碼 <span class="text-rose-600">*</span></label>
                    <input id="hubSubmitLast5" type="text" maxlength="5" placeholder="匯款完成後請輸入 5 位純數字" class="w-full px-3 py-2.5 border-2 border-emerald-400 rounded-xl mono text-sm bg-white" />
                  </div>
                </div>` : `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div class="text-emerald-900 font-bold">💳 本活動採 PAYUNi 線上金流，送出後將一次完成整團付款與自動配號。</div>
                  <div>
                    <label class="block font-black text-emerald-950 mb-1">線上付款方式</label>
                    <select id="hubSubmitPayuniType" class="w-full px-3 py-2 border border-emerald-400 rounded-xl bg-white text-xs font-bold">
                      <option value="CREDIT">信用卡</option>
                      <option value="ATM">虛擬 ATM</option>
                      <option value="CVS">超商代碼</option>
                    </select>
                  </div>
                </div>`}

              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200">
                <button type="button" id="btnHubCancelDraft" class="px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-300 text-rose-700 font-bold">🗑️ 取消本次開團</button>
                <button type="button" id="btnHubSubmitOfficial" ${!canSubmit || quotaWarnings.length ? 'disabled' : ''} class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 disabled:text-slate-500 text-white font-black text-sm shadow">
                  ✅ 確認彙整並正式送出團報（共 ${members.length} 人・NT$ ${grandTotal.toLocaleString()}）
                </button>
              </div>
            </div>` : `
            <div class="p-3.5 rounded-xl ${isSubmitted ? 'bg-sky-50 border border-sky-300 text-sky-950' : 'bg-slate-100 border border-slate-300 text-slate-700'} flex flex-wrap items-center justify-between gap-2">
              <div class="font-bold">
                ${isSubmitted
                  ? `✅ 本團已於 ${C.escapeHtml(draftMeta.submittedAt || draftMeta.updatedAt || '')} 完成正式團報送單！如需修改聯絡資料或補改末五碼，請至「🔍 報名查詢與修改」。`
                  : '⚪ 本團草稿已取消。'}
              </div>
              ${isSubmitted ? `<button type="button" id="btnHubGoLookupSubmitted" class="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-black">🔍 前往查詢與修改</button>` : ''}
            </div>`}
        </div>`;

      // 綁定團長管理事件
      document.getElementById('btnHubRefreshLeader').onclick = () => loadGroupDraftLeader(draftMeta.groupCode, State.groupHub.leaderIdCard);
      document.getElementById('btnHubSwitchPublic').onclick = () => loadGroupDraftPublic(draftMeta.groupCode);
      const copyLinkBtn = document.getElementById('btnHubCopyLink');
      if (copyLinkBtn) copyLinkBtn.onclick = () => copyTextWithToast(shareUrl, '📋 已複製專屬團報連結！可直接貼到 LINE 群組');
      const copyLineBtn = document.getElementById('btnHubCopyLine');
      if (copyLineBtn) {
        copyLineBtn.onclick = () => copyTextWithToast(C.buildGroupLineInviteText({
          eventName: ev?.nameZh || draftMeta.eventId,
          groupName: draftMeta.groupName,
          groupCode: draftMeta.groupCode,
          leaderName: draftMeta.leaderName,
          shareUrl
        }), '💬 已複製 LINE 揪團文案！');
      }
      const addMemBtn = document.getElementById('btnHubLeaderAddMember');
      if (addMemBtn) {
        addMemBtn.onclick = () => {
          State.regEventId = draftMeta.eventId;
          State.regMode = 'group';
          State.groupSubMode = 'collab';
          State.collabCtx = {
            mode: 'leader_add',
            groupCode: draftMeta.groupCode,
            eventId: draftMeta.eventId,
            groupName: draftMeta.groupName,
            leaderEmail: draftMeta.leaderEmail,
            draftMemberId: '',
            authIdCard: State.groupHub.leaderIdCard,
            prefillMember: null
          };
          switchView('public-register');
        };
      }
      box.querySelectorAll('[data-hub-edit]').forEach((b) => {
        b.onclick = () => {
          const target = members.find((x) => x.draftMemberId === b.dataset.hubEdit);
          if (!target) return;
          State.regEventId = draftMeta.eventId;
          State.regMode = 'group';
          State.groupSubMode = 'collab';
          State.collabCtx = {
            mode: 'leader_edit',
            groupCode: draftMeta.groupCode,
            eventId: draftMeta.eventId,
            groupName: draftMeta.groupName,
            leaderEmail: draftMeta.leaderEmail,
            draftMemberId: target.draftMemberId,
            authIdCard: State.groupHub.leaderIdCard,
            prefillMember: target
          };
          switchView('public-register');
        };
      });
      box.querySelectorAll('[data-hub-rm]').forEach((b) => {
        b.onclick = async () => {
          const name = b.dataset.hubRmName || '此團員';
          if (!confirm(`確定要將「${name}」從本團草稿名單移除嗎？`)) return;
          const r = await callGroupDraftApi('removeGroupDraftMember', {
            groupCode: draftMeta.groupCode,
            draftMemberId: b.dataset.hubRm,
            authIdCard: State.groupHub.leaderIdCard
          }, 'POST');
          if (!r?.ok) return toast(r?.error || '移除失敗', 'error');
          toast(`🗑️ 已移除團員「${name}」`, 'success');
          await loadGroupDraftLeader(draftMeta.groupCode, State.groupHub.leaderIdCard, true);
        };
      });
      const cancelBtn = document.getElementById('btnHubCancelDraft');
      if (cancelBtn) {
        cancelBtn.onclick = async () => {
          const otherCount = Math.max(0, members.length - 1);
          const memberWarn = otherCount > 0
            ? `\n\n⚠️ 特別提醒：目前已有 ${otherCount} 位團員完成草稿填報！取消後原團員資料將作廢，須另行報名或加入其他團報。`
            : '';
          const msg = `確定要取消本次開團「${draftMeta.groupName} (${draftMeta.groupCode})」嗎？${memberWarn}\n\n取消後本團狀態將改為「已取消」，您即可於本場活動重新開團。`;
          if (!confirm(msg)) return;
          const r = await callGroupDraftApi('cancelGroupDraft', {
            groupCode: draftMeta.groupCode,
            leaderIdCard: State.groupHub.leaderIdCard
          }, 'POST');
          if (!r?.ok) return toast(r?.error || '取消失敗', 'error');
          toast('🗑️ 已取消本次開團，您可隨時重新建立團報', 'info');
          await loadGroupDraftLeader(draftMeta.groupCode, State.groupHub.leaderIdCard, true);
        };
      }
      const submitBtn = document.getElementById('btnHubSubmitOfficial');
      if (submitBtn) {
        submitBtn.onclick = async () => {
          const l5 = String(document.getElementById('hubSubmitLast5')?.value || '').trim();
          const pt = String(document.getElementById('hubSubmitPayuniType')?.value || 'CREDIT');
          if (isManual && !/^\d{5}$/.test(l5)) {
            return toast('🏦 銀行轉帳請填入 5 位純數字「整團匯款末五碼」', 'error');
          }
          const okConfirm = confirm(
            `確定要正式送出團報嗎？\n\n` +
            `• 團體名稱：${draftMeta.groupName} (${draftMeta.groupCode})\n` +
            `• 正式人數：${members.length} 人\n` +
            `• 應繳總額：NT$ ${grandTotal.toLocaleString()}\n` +
            (isManual ? `• 整團末五碼：${l5}\n` : `• 付款方式：PAYUNi 線上金流\n`) +
            `\n送出後將鎖定草稿並寫入正式報名名單！`
          );
          if (!okConfirm) return;
          submitBtn.disabled = true;
          submitBtn.textContent = '⏳ 正在寫入正式名單並寄送確認信…';
          const r = await callGroupDraftApi('submitGroupDraft', {
            groupCode: draftMeta.groupCode,
            leaderIdCard: State.groupHub.leaderIdCard,
            remittanceLast5: l5,
            paymentType: pt
          }, 'POST');
          if (!r?.ok) {
            submitBtn.disabled = false;
            submitBtn.textContent = `✅ 確認彙整並正式送出團報（共 ${members.length} 人・NT$ ${grandTotal.toLocaleString()}）`;
            return toast(`❌ 送單失敗：${r?.error || '未知錯誤'}`, 'error');
          }
          // 同步將正式成立之團員一次寫入本機 State.participants 與 IndexedDB
          const created = Array.isArray(r.runners) ? r.runners : [];
          if (created.length) {
            for (const nr of created) {
              const idx = State.participants.findIndex((x) => x.participantId === nr.participantId);
              if (idx >= 0) State.participants[idx] = nr;
              else State.participants.push(nr);
            }
            await C.TurDB.bulkPut('participants', created);
          }
          rebuildIndices(draftMeta.eventId);
          State.groupHub.lastSubmitReceipt = {
            groupCode: draftMeta.groupCode,
            groupName: draftMeta.groupName,
            eventId: draftMeta.eventId,
            count: r.count || created.length,
            totalAmount: r.totalAmount || grandTotal,
            payStatus: r.payStatus || (isManual ? 'UNPAID' : 'PAID'),
            remittanceLast5: l5,
            runners: created
          };
          State.groupHub.leaderView.draft.status = 'SUBMITTED';
          State.groupHub.leaderView.draft.submittedAt = r.submittedAt || C.formatDateTime();
          if (State.groupHub.draft) State.groupHub.draft.status = 'SUBMITTED';

          const payuniOrderNo = String(r.merTradeNo || created[0]?.merTradeNo || '').trim();
          const finalTotalAmt = r.totalAmount || grandTotal;
          const bankObj = C.getEventBankInfo(ev, State.globalConfig);
          const leaderEmail = String(r.emailTo || draftMeta.leaderEmail || created[0]?.email || '').trim();
          let payuniCheckoutError = '';
          if (!isManual && payuniOrderNo) {
            submitBtn.textContent = '💳 正在前往統一金流（PAYUNi）付款頁…';
            const coRes = await launchPayuniCheckout({
              eventId: draftMeta.eventId,
              orderId: payuniOrderNo,
              amount: finalTotalAmt,
              prodDesc: `${ev?.nameZh || draftMeta.eventId} 團體報名`,
              paymentType: pt
            });
            if (coRes.ok && coRes.redirected) return;
            payuniCheckoutError = coRes.error || '無法自動導向統一金流付款頁，請點擊下方按鈕重試';
            toast(`⚠️ ${payuniCheckoutError}`, 'warn');
          }
          State.lastRegConfirm = {
            modeLabel: '協作式團體報名',
            eventId: draftMeta.eventId,
            eventName: ev?.nameZh || draftMeta.eventId,
            groupCode: draftMeta.groupCode,
            groupName: draftMeta.groupName,
            bundleCode: '',
            orderCode: draftMeta.groupCode,
            payuniOrderId: payuniOrderNo,
            payuniPaymentType: pt,
            payuniCheckoutError,
            lookupIdCard: State.groupHub.leaderIdCard || created[0]?.idCard || '',
            lookupCred: draftMeta.groupCode,
            payMethod: isManual ? 'MANUAL_ATM' : 'ONLINE_PAYUNi',
            payStatus: r.payStatus || 'UNPAID',
            remittanceLast5: isManual ? l5 : '',
            bankInfo: bankObj,
            grandTotal: finalTotalAmt,
            emailTo: leaderEmail,
            emailStatus: r.emailSent
              ? `✅ 已自動寄發團報確認信至團長信箱：${leaderEmail}`
              : (leaderEmail ? `✉️ 已送出至雲端並處理寄發確認信至：${leaderEmail}（若未收到請檢查垃圾信件匣）` : '（未填寫 Email）'),
            cloudStatus: '☁️ 已即時寫入雲端試算表',
            items: created.map((x, idx) => ({
              name: `${idx === 0 || x.groupRole === 'leader' ? '👑 ' : ''}${x.name}`,
              eventName: ev?.nameZh || draftMeta.eventId,
              catName: (State.categories.find((c) => c.catId === x.catId) || {}).name || x.catId,
              participantId: x.participantId,
              bibNumber: x.bibNumber || '',
              amount: Number(x.totalAmount || 0)
            }))
          };
          switchView('reg-confirm');
        };
      }
      const goLkSub = document.getElementById('btnHubGoLookupSubmitted');
      if (goLkSub) {
        goLkSub.onclick = () => {
          if ($('#lookupIdCard')) $('#lookupIdCard').value = State.groupHub.leaderIdCard || '';
          if ($('#lookupCred')) $('#lookupCred').value = draftMeta.groupCode;
          switchView('public-lookup');
        };
      }
      return;
    }

    // ===================== B. 公開／各地團員自助填報視角 =====================
    const pubMembers = pubDraft.members || [];
    box.innerHTML = `
      <div class="bg-white rounded-2xl border-2 border-indigo-300 shadow-sm p-4 sm:p-5 space-y-4 text-xs">
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white font-black mono text-sm">${C.escapeHtml(pubDraft.groupCode)}</span>
              <h2 class="text-lg font-black text-slate-900">👥 ${C.escapeHtml(pubDraft.groupName)}</h2>
              ${statusBadge}
            </div>
            <div class="text-slate-600">
              賽事：<b>${C.escapeHtml(ev?.nameZh || pubDraft.eventId)}</b> ｜ 團長：<b>${C.escapeHtml(pubDraft.leaderName)}</b> ｜ 目前人數：<b>${pubMembers.length} / 50 人</b> ｜ 累計總額：<b class="mono text-amber-700">NT$ ${Number(pubDraft.totalAmount || 0).toLocaleString()}</b>
            </div>
            ${quotaChips ? `<div class="flex flex-wrap gap-1.5 pt-1"><span class="text-[11px] text-slate-500 font-bold">各組剩餘名額：</span>${quotaChips}</div>` : ''}
          </div>
          <button type="button" id="btnHubRefreshPublic" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold">🔄 重新整理</button>
        </div>

        ${isOpen ? `
          <div class="flex flex-wrap gap-2">
            ${evWin.open && pubMembers.length < 50
              ? `<button type="button" id="btnHubJoinSelf" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow">➕ 加入本團</button>`
              : `<span class="px-3 py-2 rounded-xl bg-rose-100 text-rose-800 font-bold">${!evWin.open ? `⛔ ${C.escapeHtml(evWin.label)}` : '⛔ 本團已滿 50 人'}</span>`}
            <button type="button" id="btnHubToggleSelfEdit" class="px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-black">✏️ 修改／退出</button>
            <button type="button" id="btnHubPromptLeader" class="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950 font-black">👑 團長管理</button>
          </div>
          <div id="hubSelfEditBox" class="hidden p-3.5 rounded-xl bg-sky-50 border border-sky-300 space-y-2">
            <div class="font-black text-sky-950">🔐 團員自助修改或退出（輸入您加入時填寫的身分證字號驗證）</div>
            <div class="flex flex-wrap items-center gap-2">
              <input id="hubSelfIdCard" type="text" maxlength="10" placeholder="請輸入您的 10 碼身分證字號" class="px-3 py-2 border border-sky-400 rounded-lg mono uppercase bg-white w-56" />
              <button type="button" id="btnHubSelfEditGo" class="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black">✏️ 修改我的資料</button>
              <button type="button" id="btnHubSelfWithdraw" class="px-3.5 py-2 rounded-lg bg-rose-100 hover:bg-rose-200 border border-rose-300 text-rose-800 font-black">🚪 退出本團</button>
            </div>
          </div>` : `
          <div class="p-3.5 rounded-xl ${isSubmitted ? 'bg-emerald-50 border border-emerald-300 text-emerald-950' : 'bg-slate-100 border border-slate-300 text-slate-700'} flex flex-wrap items-center justify-between gap-2">
            <div class="font-bold">
              ${isSubmitted
                ? `✅ 本團已於 ${C.escapeHtml(pubDraft.submittedAt || '')} 由團長「${C.escapeHtml(pubDraft.leaderName)}」統一完成正式報名！如需檢視報名資料，請前往「🔍 報名查詢與修改」。`
                : '⚪ 此團報草稿已由團長取消，無法再加入。'}
            </div>
            ${isSubmitted ? `<button type="button" id="btnHubPubGoLookup" class="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-black">🔍 前往查詢</button>` : ''}
          </div>`}

        <div class="space-y-2">
          <div class="font-black text-sm text-slate-900">👥 已加入本團成員（去個資摘要，共 ${pubMembers.length} 人）</div>
          <div class="overflow-x-auto border rounded-xl">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-100 text-slate-700 border-b">
                <tr><th class="p-2.5">#</th><th class="p-2.5">姓名</th><th class="p-2.5">組別</th><th class="p-2.5">加購摘要</th><th class="p-2.5 text-right">小計</th></tr>
              </thead>
              <tbody class="divide-y bg-white">
                ${pubMembers.map((m, i) => {
                  const addons = C.parseJsonSafe(m.addonsDetail, []);
                  return `
                    <tr class="${m.groupRole === 'leader' ? 'bg-amber-50/40' : ''}">
                      <td class="p-2.5 mono font-bold">${m.groupRole === 'leader' ? '👑 團長' : `#${i + 1}`}</td>
                      <td class="p-2.5 font-bold text-slate-900">${C.escapeHtml(m.name)}</td>
                      <td class="p-2.5">${C.escapeHtml(m.catName || m.catId)}</td>
                      <td class="p-2.5 text-slate-500">${Array.isArray(addons) && addons.length ? C.escapeHtml(addons.join('、')) : '-'}</td>
                      <td class="p-2.5 text-right mono font-bold text-amber-700">NT$ ${Number(m.totalAmount || 0).toLocaleString()}</td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div class="text-[11px] text-slate-500">🔒 為保護個資，公開名單僅顯示姓名與組別，身分證／手機／住址等個資不對外曝光。</div>
        </div>
      </div>`;

    document.getElementById('btnHubRefreshPublic').onclick = () => loadGroupDraftPublic(pubDraft.groupCode);
    const joinBtn = document.getElementById('btnHubJoinSelf');
    if (joinBtn) {
      joinBtn.onclick = () => {
        requireMemberForRegistration(() => {
          State.regEventId = pubDraft.eventId;
          State.regMode = 'group';
          State.groupSubMode = 'collab';
          State.collabCtx = {
            mode: 'join',
            groupCode: pubDraft.groupCode,
            eventId: pubDraft.eventId,
            groupName: pubDraft.groupName,
            leaderEmail: 'group@tur.local',
            draftMemberId: '',
            authIdCard: '',
            prefillMember: null
          };
          // 清空上一筆表單殘留個資再進入
          clearRegFormInputsForNextMember();
          switchView('public-register');
        });
      };
    }
    const toggleSelf = document.getElementById('btnHubToggleSelfEdit');
    if (toggleSelf) {
      toggleSelf.onclick = () => {
        const sBox = document.getElementById('hubSelfEditBox');
        if (sBox) {
          sBox.classList.toggle('hidden');
          if (!sBox.classList.contains('hidden')) document.getElementById('hubSelfIdCard')?.focus();
        }
      };
    }
    const selfGoBtn = document.getElementById('btnHubSelfEditGo');
    if (selfGoBtn) {
      selfGoBtn.onclick = async () => {
        const sid = String(document.getElementById('hubSelfIdCard')?.value || '').trim().toUpperCase();
        if (!sid) return toast('請輸入您的身分證字號', 'warn');
        const r = await callGroupDraftApi('getGroupDraftMemberSelf', { groupCode: pubDraft.groupCode, idCard: sid }, 'POST');
        if (!r?.ok) return toast(r?.error || '查無您的團報資料', 'error');
        if (r.isLeader) {
          toast('您為本團團長，已自動為您切換至團長管理視角！', 'info');
          if (idInp) idInp.value = sid;
          await loadGroupDraftLeader(pubDraft.groupCode, sid);
          return;
        }
        State.regEventId = pubDraft.eventId;
        State.regMode = 'group';
        State.groupSubMode = 'collab';
        State.collabCtx = {
          mode: 'edit_self',
          groupCode: pubDraft.groupCode,
          eventId: pubDraft.eventId,
          groupName: pubDraft.groupName,
          leaderEmail: r.member.email || 'group@tur.local',
          draftMemberId: r.member.draftMemberId,
          authIdCard: sid,
          prefillMember: r.member
        };
        switchView('public-register');
      };
    }
    const selfWdBtn = document.getElementById('btnHubSelfWithdraw');
    if (selfWdBtn) {
      selfWdBtn.onclick = async () => {
        const sid = String(document.getElementById('hubSelfIdCard')?.value || '').trim().toUpperCase();
        if (!sid) return toast('請輸入您的身分證字號', 'warn');
        const r = await callGroupDraftApi('getGroupDraftMemberSelf', { groupCode: pubDraft.groupCode, idCard: sid }, 'POST');
        if (!r?.ok) return toast(r?.error || '查無您的團報資料', 'error');
        if (r.isLeader) return toast('團長不可單獨退出，請使用團長身分證登入管理並取消整團草稿', 'warn');
        if (!confirm(`確定要將「${r.member.name}」退出團報 ${pubDraft.groupCode} 嗎？`)) return;
        const rm = await callGroupDraftApi('removeGroupDraftMember', {
          groupCode: pubDraft.groupCode,
          draftMemberId: r.member.draftMemberId,
          authIdCard: sid
        }, 'POST');
        if (!rm?.ok) return toast(rm?.error || '退出失敗', 'error');
        toast(`✅ 「${r.member.name}」已退出本團`, 'success');
        await loadGroupDraftPublic(pubDraft.groupCode, true);
      };
    }
    const promptLdr = document.getElementById('btnHubPromptLeader');
    if (promptLdr) {
      promptLdr.onclick = () => {
        if (codeInp) codeInp.value = pubDraft.groupCode;
        if (idInp) {
          idInp.focus();
          idInp.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        toast('請於上方輸入「團長身分證字號」後點「👑 團長管理 / 送單」', 'info');
      };
    }
    const pubGoLk = document.getElementById('btnHubPubGoLookup');
    if (pubGoLk) {
      pubGoLk.onclick = () => {
        if ($('#lookupCred')) $('#lookupCred').value = pubDraft.groupCode;
        switchView('public-lookup');
      };
    }
  }

  /* --------------------------------------------------------------------------
   * View B2: 多場活動聯合報名（先選同一承辦人 → 再選其名下同金流場次 → 合併繳費）
   * -------------------------------------------------------------------------- */
  function getEventOwnerKey(ev) {
    return String(ev?.ownerUsername || ev?.organizerZh || 'TUR').trim();
  }

  function getOpenMultiOrganizers() {
    const openEvs = State.events
      .filter((e) => C.getEventRegistrationWindowStatus(e).open)
      .sort((a, b) => compareEventByRaceDate(a, b, false));
    const map = new Map();
    openEvs.forEach((ev) => {
      const key = getEventOwnerKey(ev);
      if (!map.has(key)) {
        const u = State.users.find((x) => x.username === key);
        map.set(key, {
          ownerKey: key,
          displayName: u?.displayName || ev.organizerZh || key,
          organizerZh: ev.organizerZh || u?.displayName || key,
          events: []
        });
      }
      map.get(key).events.push(ev);
    });
    return [...map.values()].sort((a, b) => b.events.length - a.events.length);
  }

  function getOpenEventsByOwnerAndPayMode(ownerKey) {
    const openEvs = State.events
      .filter((e) => C.getEventRegistrationWindowStatus(e).open && getEventOwnerKey(e) === String(ownerKey || ''))
      .sort((a, b) => compareEventByRaceDate(a, b, false));
    return {
      MANUAL_ATM: openEvs.filter((e) => C.getEventPaymentMode(e) === 'MANUAL_ATM'),
      ONLINE_PAYUNi: openEvs.filter((e) => C.getEventPaymentMode(e) === 'ONLINE_PAYUNi')
    };
  }

  function renderPublicMultiRegister() {
    renderMemberRegBars();
    if (State.currentMember) applyMemberToRegForm(State.currentMember, 'm');
    else setMemberLockState('m', false);
    const organizers = getOpenMultiOrganizers();
    if (!organizers.length) {
      $('#multiPayModeBar').innerHTML = '<div class="text-sm text-slate-500 text-center py-4">目前暫無開放報名的賽事。</div>';
      $('#multiEventsList').innerHTML = '';
      renderMultiSummaryAndValidate();
      return;
    }

    if (!State.multiOwner || !organizers.some((o) => o.ownerKey === State.multiOwner)) {
      State.multiOwner = organizers[0].ownerKey;
    }
    const activeOrg = organizers.find((o) => o.ownerKey === State.multiOwner) || organizers[0];
    const byMode = getOpenEventsByOwnerAndPayMode(State.multiOwner);
    if (!C.PAYUNi_FEATURE_ENABLED) {
      State.multiPayMode = 'MANUAL_ATM';
    } else if (!State.multiPayMode || !(byMode[State.multiPayMode] || []).length) {
      State.multiPayMode = byMode.MANUAL_ATM.length >= byMode.ONLINE_PAYUNi.length ? 'MANUAL_ATM' : 'ONLINE_PAYUNi';
    }
    const mode = State.multiPayMode;
    const evs = byMode[mode] || [];
    const isPayuni = mode === 'ONLINE_PAYUNi';

    $('#multiPayModeBar').innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-black text-slate-800 whitespace-nowrap">👤 承辦人：</span>
          ${organizers.map((o) => {
            const act = o.ownerKey === State.multiOwner;
            return `
              <button type="button" data-multi-owner="${C.escapeHtml(o.ownerKey)}" class="px-2.5 py-1 rounded-lg border font-bold transition ${act ? 'border-slate-900 bg-slate-900 text-white shadow-sm' : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400'}">
                ${C.escapeHtml(o.displayName)} <span class="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] ${act ? 'bg-amber-400 text-slate-950' : 'bg-white border text-slate-600'}">${o.events.length}場</span>
              </button>`;
          }).join('')}
        </div>
        ${C.PAYUNi_FEATURE_ENABLED ? `
          <div class="flex items-center gap-1.5">
            <button type="button" data-multi-mode="MANUAL_ATM" class="px-2.5 py-1 rounded-lg border font-black transition ${!isPayuni ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-slate-200 bg-slate-50 text-slate-700'}">🏦 轉帳(${byMode.MANUAL_ATM.length})</button>
            <button type="button" data-multi-mode="ONLINE_PAYUNi" class="px-2.5 py-1 rounded-lg border font-black transition ${isPayuni ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-slate-50 text-slate-700'}">💳 線上(${byMode.ONLINE_PAYUNi.length})</button>
          </div>` : `<span class="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 font-bold">🏦 銀行轉帳合併繳費</span>`}
      </div>`;
    $$('[data-multi-owner]').forEach((b) => {
      b.onclick = () => {
        State.multiOwner = b.dataset.multiOwner;
        const nextByMode = getOpenEventsByOwnerAndPayMode(State.multiOwner);
        State.multiPayMode = !C.PAYUNi_FEATURE_ENABLED
          ? 'MANUAL_ATM'
          : (nextByMode.MANUAL_ATM.length >= nextByMode.ONLINE_PAYUNi.length ? 'MANUAL_ATM' : 'ONLINE_PAYUNi');
        renderPublicMultiRegister();
      };
    });
    $$('[data-multi-mode]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.multiMode === 'ONLINE_PAYUNi' && !C.PAYUNi_FEATURE_ENABLED) return;
        State.multiPayMode = b.dataset.multiMode;
        renderPublicMultiRegister();
      };
    });

    // 付款區塊顯示切換（統一金流模式強制隱藏並停用末五碼）
    $('#mLast5Wrap').classList.toggle('hidden', isPayuni);
    if ($('#mLast5')) {
      $('#mLast5').disabled = isPayuni;
      if (isPayuni) $('#mLast5').value = '';
    }
    $('#mPayuniWrap').classList.toggle('hidden', !isPayuni);

    // 銀行匯款資訊卡（精簡 2 行）
    const bankInfo = C.getEventBankInfo(evs[0] || null, State.globalConfig);
    const bankCode = bankInfo.bankCode || '004';
    const bankName = bankInfo.bankName || '台灣銀行';
    const bankAcc = bankInfo.bankAccount || '123-456-789012';
    const bankHolder = bankInfo.bankAccountName || 'TUR 台灣超級跑者';
    $('#multiBankInfoBox').innerHTML = isPayuni
      ? `<div class="font-bold text-emerald-800">💳 ${C.escapeHtml(activeOrg.displayName)} · 統一金流（PAYUNi）線上一次結帳</div><div class="text-[11px] text-emerald-900/80">※ 多場聯合報名須屬同一收款商店代號（MerID）；若不同商店請分開報名結帳</div>`
      : `<div class="font-bold text-slate-900">🏦 (${C.escapeHtml(bankCode)}) ${C.escapeHtml(bankName)} · <b class="mono">${C.escapeHtml(bankAcc)}</b></div><div class="text-slate-600">戶名：${C.escapeHtml(bankHolder)}（請合併匯入總額）</div>`;

    // 渲染可勾選之活動與組別清單（精簡緊湊版）
    const listBox = $('#multiEventsList');
    if (!evs.length) {
      listBox.innerHTML = `<div class="p-6 text-center text-slate-400 text-xs">目前無開放中活動</div>`;
    } else {
      listBox.innerHTML = evs.map((ev) => {
        const cats = State.categories.filter((c) => c.eventId === ev.eventId);
        const schema = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
        const addons = (Array.isArray(schema.addons) ? schema.addons : []).filter((a) => a && a.enabled !== false);
        const customFields = Array.isArray(schema.customFields) ? schema.customFields : [];
        if (!State.multiSelected[ev.eventId]) {
          State.multiSelected[ev.eventId] = {
            selected: false,
            catId: cats[0]?.catId || '',
            addons: [],
            lodgingAmount: '',
            lodgingNote: '',
            gearAmount: '',
            gearNote: '',
            customFields: {}
          };
        }
        const st = State.multiSelected[ev.eventId];
        if (!cats.some((c) => c.catId === st.catId) && cats[0]) st.catId = cats[0].catId;
        const pickedCat = cats.find((c) => c.catId === st.catId) || cats[0];
        const pickedPr = C.getEffectiveCategoryPrice(ev, pickedCat);
        const evAddonSum = (st.addons || []).reduce((s, nm) => {
          const def = addons.find((a) => a.name === nm);
          if (!def) return s;
          const isLodg = def.code === 'lodging' || /住宿/.test(String(def.name || ''));
          if (isLodg) {
            const customAmt = st.lodgingAmount !== '' && st.lodgingAmount !== undefined ? Number(st.lodgingAmount) : Number(def.price || 0);
            return s + Math.max(0, Math.round(isFinite(customAmt) ? customAmt : 0));
          }
          const isGear = def.code === 'sport_gear' || /運動用品|體育用品/.test(String(def.name || ''));
          if (isGear) {
            const customAmt = st.gearAmount !== '' && st.gearAmount !== undefined ? Number(st.gearAmount) : Number(def.price || 0);
            return s + Math.max(0, Math.round(isFinite(customAmt) ? customAmt : 0));
          }
          return s + Number(def.price || 0);
        }, 0);
        const evSub = pickedPr.fee + evAddonSum;
        const regCnt = State.participants.filter((p) => p.eventId === ev.eventId && String(p.payStatus).toUpperCase() !== 'CANCELLED').length;
        const evFull = Number(ev.maxQuota) > 0 && regCnt >= Number(ev.maxQuota);

        return `
          <div class="rounded-xl border-2 transition overflow-hidden ${st.selected ? 'border-emerald-500 bg-emerald-50/35 shadow-sm' : 'border-slate-200 bg-white'}">
            <div class="p-2.5 flex flex-wrap items-center justify-between gap-2">
              <label class="flex items-center gap-2 cursor-pointer flex-1 min-w-[200px]">
                <input type="checkbox" data-m-ev-toggle="${ev.eventId}" ${st.selected ? 'checked' : ''} ${evFull ? 'disabled' : ''} class="w-4 h-4 accent-emerald-600 shrink-0" />
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-black text-sm text-slate-900">${C.escapeHtml(ev.nameZh)}</span>
                    <span class="text-[11px] text-slate-500 mono">${ev.raceStart ? ev.raceStart.slice(0, 10) : ''}</span>
                    ${isPayuni ? (() => {
                      const pu = C.getEventPayuniConfig(ev);
                      return pu.merId
                        ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold mono">MerID: ${C.escapeHtml(pu.merId)}</span>`
                        : `<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">尚未綁定金流</span>`;
                    })() : ''}
                    ${evFull ? '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">額滿</span>' : ''}
                  </div>
                </div>
              </label>
              <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                <select data-m-cat="${ev.eventId}" class="flex-1 sm:w-64 px-2 py-1 border rounded-lg bg-white text-xs font-semibold">
                  ${cats.map((c) => {
                    const used = State.participants.filter((p) => p.eventId === ev.eventId && p.catId === c.catId && String(p.payStatus).toUpperCase() !== 'CANCELLED').length;
                    const rem = Math.max(0, Number(c.quota) - used);
                    const wTag = C.isCategoryWarrior800(c) ? '🏅' : '';
                    const cPr = C.getEffectiveCategoryPrice(ev, c);
                    const cPriceTxt = cPr.isEarlyBird ? `🐤$${cPr.fee}` : `$${cPr.fee}`;
                    return `<option value="${c.catId}" ${c.catId === st.catId ? 'selected' : ''}>${wTag}${C.escapeHtml(c.name)} ${cPriceTxt} (剩${rem})</option>`;
                  }).join('')}
                </select>
                <div data-m-sub="${ev.eventId}" class="font-black text-sm mono shrink-0 ${st.selected ? 'text-emerald-700' : 'text-slate-400'}">NT$${evSub.toLocaleString()}</div>
              </div>
            </div>

            ${st.selected && (addons.length || customFields.length) ? `
            <div class="px-2.5 pb-2.5 pt-2 border-t border-emerald-200/80 bg-white/80 space-y-2 text-xs">
              ${addons.length ? (() => {
                const isLodg = (a) => a.code === 'lodging' || /住宿/.test(String(a.name || ''));
                const isGear = (a) => a.code === 'sport_gear' || /運動用品|體育用品/.test(String(a.name || ''));
                const pickedLodgDef = addons.find((a) => isLodg(a) && (st.addons || []).includes(a.name));
                const lodgAmtVal = st.lodgingAmount !== '' && st.lodgingAmount !== undefined ? st.lodgingAmount : (pickedLodgDef ? pickedLodgDef.price : '');
                const pickedGearDef = addons.find((a) => isGear(a) && (st.addons || []).includes(a.name));
                const gearAmtVal = st.gearAmount !== '' && st.gearAmount !== undefined ? st.gearAmount : (pickedGearDef ? pickedGearDef.price : '');
                return `
                  <div class="space-y-1.5">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="font-bold text-slate-600 text-[11px]">加購：</span>
                      ${addons.map((a) => {
                        const chk = (st.addons || []).includes(a.name);
                        const lodgFlag = isLodg(a);
                        const gearFlag = isGear(a);
                        const badge = lodgFlag
                          ? `<b class="text-amber-700">(自填)</b>`
                          : (gearFlag ? `<b class="text-sky-700">(自填)</b>` : `<b>+$${a.price}</b>`);
                        return `
                          <label class="inline-flex items-center gap-1 px-2 py-1 rounded-lg border bg-white cursor-pointer hover:border-amber-400 text-[11px]">
                            <input type="checkbox" data-m-addon-ev="${ev.eventId}" data-m-addon-name="${C.escapeHtml(a.name)}" ${chk ? 'checked' : ''} class="accent-amber-500" />
                            <span>${C.escapeHtml(a.name)} ${badge}</span>
                          </label>`;
                      }).join('')}
                    </div>
                    ${pickedLodgDef ? `
                      <div class="p-2 rounded-lg bg-amber-50 border border-amber-300 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        <div>
                          <label class="block text-[11px] font-bold text-amber-950 mb-0.5">🏨 住宿總額(NT$)</label>
                          <input type="number" min="0" step="1" data-m-lodg-amt="${ev.eventId}" value="${C.escapeHtml(String(lodgAmtVal ?? ''))}" placeholder="輸入金額" class="w-full px-2 py-1 border border-amber-400 rounded-lg bg-white mono font-bold" />
                        </div>
                        <div class="sm:col-span-2">
                          <label class="block text-[11px] font-bold text-amber-950 mb-0.5">房型明細備註</label>
                          <input type="text" data-m-lodg-note="${ev.eventId}" value="${C.escapeHtml(st.lodgingNote || '')}" placeholder="例：單人房 1 間、雙人房 1 間" class="w-full px-2 py-1 border border-amber-300 rounded-lg bg-white" />
                        </div>
                      </div>` : ''}
                    ${pickedGearDef ? `
                      <div class="p-2 rounded-lg bg-sky-50 border border-sky-300 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        <div>
                          <label class="block text-[11px] font-bold text-sky-950 mb-0.5">🏃 用品總額(NT$)</label>
                          <input type="number" min="0" step="1" data-m-gear-amt="${ev.eventId}" value="${C.escapeHtml(String(gearAmtVal ?? ''))}" placeholder="輸入金額" class="w-full px-2 py-1 border border-sky-400 rounded-lg bg-white mono font-bold" />
                        </div>
                        <div class="sm:col-span-2">
                          <label class="block text-[11px] font-bold text-sky-950 mb-0.5">品項明細備註</label>
                          <input type="text" data-m-gear-note="${ev.eventId}" value="${C.escapeHtml(st.gearNote || '')}" placeholder="例：排汗衣 L 號 1 件" class="w-full px-2 py-1 border border-sky-300 rounded-lg bg-white" />
                        </div>
                      </div>` : ''}
                  </div>`;
              })() : ''}

              ${customFields.length ? `
                <div class="p-2 rounded-lg bg-indigo-50/70 border border-indigo-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  ${customFields.map((f) => {
                    const curVal = st.customFields?.[f.key] ?? '';
                    const reqMark = f.required ? ' <span class="text-rose-600 font-black">*</span>' : '';
                    if (f.type === 'select') {
                      return `<div><label class="font-bold text-[11px] block mb-0.5">${C.escapeHtml(f.label)}${reqMark}</label><select data-m-cf-ev="${ev.eventId}" data-m-cf-key="${C.escapeHtml(f.key)}" class="w-full px-2 py-1 border rounded-lg bg-white"><option value="">請選擇</option>${(f.options || []).map((o) => `<option value="${C.escapeHtml(o)}" ${curVal === o ? 'selected' : ''}>${C.escapeHtml(o)}</option>`).join('')}</select></div>`;
                    }
                    if (f.type === 'radio') {
                      return `<div><label class="font-bold text-[11px] block mb-0.5">${C.escapeHtml(f.label)}${reqMark}</label><div class="flex flex-wrap gap-1.5">${(f.options || []).map((o) => `<label class="inline-flex items-center gap-1"><input type="radio" name="mcf_${ev.eventId}_${f.key}" data-m-cf-ev="${ev.eventId}" data-m-cf-key="${C.escapeHtml(f.key)}" value="${C.escapeHtml(o)}" ${curVal === o ? 'checked' : ''} /><span>${C.escapeHtml(o)}</span></label>`).join('')}</div></div>`;
                    }
                    if (f.type === 'checkbox') {
                      const arrVal = Array.isArray(curVal) ? curVal : [];
                      return `<div><label class="font-bold text-[11px] block mb-0.5">${C.escapeHtml(f.label)}${reqMark}</label><div class="flex flex-wrap gap-1.5">${(f.options || []).map((o) => `<label class="inline-flex items-center gap-1"><input type="checkbox" data-m-cf-ev="${ev.eventId}" data-m-cf-key="${C.escapeHtml(f.key)}" data-m-cf-multi="1" value="${C.escapeHtml(o)}" ${arrVal.includes(o) ? 'checked' : ''} /><span>${C.escapeHtml(o)}</span></label>`).join('')}</div></div>`;
                    }
                    const inpType = f.type === 'number' ? 'number' : (f.type === 'date' ? 'date' : (f.type === 'url' ? 'url' : 'text'));
                    return `<div><label class="font-bold text-[11px] block mb-0.5">${C.escapeHtml(f.label)}${reqMark}</label><input type="${inpType}" data-m-cf-ev="${ev.eventId}" data-m-cf-key="${C.escapeHtml(f.key)}" value="${C.escapeHtml(String(curVal || ''))}" placeholder="${C.escapeHtml(f.placeholder || '')}" autocomplete="off" class="w-full px-2 py-1 border rounded-lg bg-white" /></div>`;
                  }).join('')}
                </div>` : ''}
            </div>` : ''}
          </div>`;
      }).join('');
    }

    // 綁定卡片互動
    $$('[data-m-ev-toggle]').forEach((cb) => {
      cb.onchange = () => {
        const eid = cb.dataset.mEvToggle;
        if (State.multiSelected[eid]) State.multiSelected[eid].selected = cb.checked;
        renderPublicMultiRegister();
      };
    });
    $$('[data-m-cat]').forEach((sel) => {
      sel.onchange = () => {
        const eid = sel.dataset.mCat;
        if (State.multiSelected[eid]) {
          State.multiSelected[eid].catId = sel.value;
          State.multiSelected[eid].selected = true;
        }
        renderPublicMultiRegister();
      };
    });
    $$('[data-m-addon-ev]').forEach((cb) => {
      cb.onchange = () => {
        const eid = cb.dataset.mAddonEv;
        const nm = cb.dataset.mAddonName;
        const st = State.multiSelected[eid];
        if (!st) return;
        st.addons = Array.isArray(st.addons) ? st.addons : [];
        if (cb.checked && !st.addons.includes(nm)) st.addons.push(nm);
        else if (!cb.checked) st.addons = st.addons.filter((x) => x !== nm);
        renderPublicMultiRegister();
      };
    });
    $$('[data-m-lodg-amt]').forEach((inp) => {
      inp.oninput = () => {
        const eid = inp.dataset.mLodgAmt;
        if (State.multiSelected[eid]) State.multiSelected[eid].lodgingAmount = inp.value;
        renderMultiSummaryAndValidate();
      };
    });
    $$('[data-m-lodg-note]').forEach((inp) => {
      inp.oninput = () => {
        const eid = inp.dataset.mLodgNote;
        if (State.multiSelected[eid]) State.multiSelected[eid].lodgingNote = inp.value;
        renderMultiSummaryAndValidate();
      };
    });
    $$('[data-m-gear-amt]').forEach((inp) => {
      inp.oninput = () => {
        const eid = inp.dataset.mGearAmt;
        if (State.multiSelected[eid]) State.multiSelected[eid].gearAmount = inp.value;
        renderMultiSummaryAndValidate();
      };
    });
    $$('[data-m-gear-note]').forEach((inp) => {
      inp.oninput = () => {
        const eid = inp.dataset.mGearNote;
        if (State.multiSelected[eid]) State.multiSelected[eid].gearNote = inp.value;
        renderMultiSummaryAndValidate();
      };
    });
    $$('[data-m-cf-ev]').forEach((inp) => {
      const syncCf = () => {
        const eid = inp.dataset.mCfEv;
        const k = inp.dataset.mCfKey;
        const st = State.multiSelected[eid];
        if (!st) return;
        st.customFields = st.customFields || {};
        if (inp.dataset.mCfMulti === '1') {
          st.customFields[k] = $$(`[data-m-cf-ev="${eid}"][data-m-cf-key="${k}"]:checked`).map((x) => x.value);
        } else {
          st.customFields[k] = inp.value;
        }
        renderMultiSummaryAndValidate();
      };
      inp.oninput = syncCf;
      inp.onchange = syncCf;
    });

    // 顯示最近一次合併報名收據（若有）
    const recBox = $('#multiReceiptBox');
    if (State.multiLastReceipt) {
      const rc = State.multiLastReceipt;
      recBox.classList.remove('hidden');
      recBox.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-300 pb-2">
          <div>
            <div class="font-black text-base text-emerald-950">🎉 多場活動聯合報名完成！</div>
            <div class="text-xs text-emerald-800 mt-0.5">
              ${rc.bundleCode ? `合併結帳單號：<b class="mono px-2 py-0.5 rounded bg-emerald-200 text-emerald-950">${rc.bundleCode}</b>` : `單場報名序號：<b class="mono">${rc.items[0]?.participantId || '-'}</b>`}
              ｜ 共 <b>${rc.items.length}</b> 場 ｜ 合併應繳總金額：<b class="mono text-base text-rose-700">NT$ ${rc.grandTotal.toLocaleString()}</b>
            </div>
          </div>
          <button type="button" id="btnCloseMultiReceipt" class="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-xs font-bold text-emerald-900">收合收據</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          ${rc.items.map((it, i) => `
            <div class="p-2.5 rounded-xl bg-white border border-emerald-200 flex items-center justify-between gap-2">
              <div>
                <div class="font-bold text-slate-900">${i + 1}. ${C.escapeHtml(it.eventName)}</div>
                <div class="text-[11px] text-slate-500 mono">${C.escapeHtml(it.catName)} · 序號 ${it.participantId}${it.bibNumber ? ` · 號碼布 ${it.bibNumber}` : ''}</div>
              </div>
              <div class="text-right shrink-0">
                <div class="mono font-black text-emerald-700">NT$ ${it.amount.toLocaleString()}</div>
                <div class="text-[10px] font-bold ${it.payStatus === 'PAID' ? 'text-emerald-600' : 'text-amber-700'}">${it.payStatus}</div>
              </div>
            </div>`).join('')}
        </div>
        <div class="text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2 pt-1">
          <span>💡 請記下合併單號 <b class="mono">${rc.bundleCode || rc.items[0]?.participantId}</b>；匯款完成後可至「報名查詢與修改」一次補填全部場次的末五碼！</span>
          <button type="button" id="btnMultiGoLookup" class="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-bold">🔍 前往查改／補填末五碼</button>
        </div>`;
      const clsBtn = document.getElementById('btnCloseMultiReceipt');
      if (clsBtn) clsBtn.onclick = () => { State.multiLastReceipt = null; recBox.classList.add('hidden'); };
      const goLk = document.getElementById('btnMultiGoLookup');
      if (goLk) goLk.onclick = () => {
        $('#lookupIdCard').value = rc.idCard || '';
        $('#lookupCred').value = rc.bundleCode || rc.items[0]?.participantId || '';
        switchView('public-lookup');
        $('#btnLookupVerify').click();
      };
    } else {
      recBox.classList.add('hidden');
    }

    renderMultiSummaryAndValidate();
  }

  function renderMultiSummaryAndValidate() {
    const byMode = getOpenEventsByOwnerAndPayMode(State.multiOwner);
    const mode = State.multiPayMode || 'MANUAL_ATM';
    const evs = byMode[mode] || [];
    const isPayuni = mode === 'ONLINE_PAYUNi';

    const picked = [];
    evs.forEach((ev) => {
      const st = State.multiSelected[ev.eventId];
      if (!st || !st.selected) return;
      const cats = State.categories.filter((c) => c.eventId === ev.eventId);
      const cat = cats.find((c) => c.catId === st.catId) || cats[0];
      if (!cat) return;
      const schema = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
      const addonDefs = (Array.isArray(schema.addons) ? schema.addons : []).filter((a) => a && a.enabled !== false);
      const cfDefs = Array.isArray(schema.customFields) ? schema.customFields : [];
      const addonObjs = (st.addons || []).map((nm) => {
        const def = addonDefs.find((a) => a.name === nm);
        if (!def) return null;
        const isLodg = def.code === 'lodging' || /住宿/.test(String(def.name || ''));
        if (isLodg) {
          const customAmt = st.lodgingAmount !== '' && st.lodgingAmount !== undefined ? Number(st.lodgingAmount) : Number(def.price || 0);
          const amt = Math.max(0, Math.round(isFinite(customAmt) ? customAmt : 0));
          const note = String(st.lodgingNote || '').trim();
          return { ...def, price: amt, lodgingNote: note, displayName: `${def.name} NT$${amt}${note ? `（${note}）` : ''}` };
        }
        const isGear = def.code === 'sport_gear' || /運動用品|體育用品/.test(String(def.name || ''));
        if (isGear) {
          const customAmt = st.gearAmount !== '' && st.gearAmount !== undefined ? Number(st.gearAmount) : Number(def.price || 0);
          const amt = Math.max(0, Math.round(isFinite(customAmt) ? customAmt : 0));
          const note = String(st.gearNote || '').trim();
          return { ...def, price: amt, gearNote: note, displayName: `${def.name} NT$${amt}${note ? `（${note}）` : ''}` };
        }
        return { ...def, displayName: def.name };
      }).filter(Boolean);
      const pr = C.getEffectiveCategoryPrice(ev, cat);
      const subtotal = pr.fee + addonObjs.reduce((s, a) => s + Number(a.price || 0), 0);
      const mergedCf = { ...(st.customFields || {}) };
      const lodgItem = addonObjs.find((a) => a.code === 'lodging' || /住宿/.test(String(a.name || '')));
      if (lodgItem) {
        mergedCf.lodging_amount = lodgItem.price;
        if (lodgItem.lodgingNote) mergedCf.lodging_note = lodgItem.lodgingNote;
      }
      const gearItem = addonObjs.find((a) => a.code === 'sport_gear' || /運動用品|體育用品/.test(String(a.name || '')));
      if (gearItem) {
        mergedCf.gear_amount = gearItem.price;
        if (gearItem.gearNote) mergedCf.gear_note = gearItem.gearNote;
      }
      picked.push({ ev, cat, priceInfo: pr, addonObjs, cfDefs, customFields: mergedCf, subtotal });
      const subEl = document.querySelector(`[data-m-sub="${ev.eventId}"]`);
      if (subEl) subEl.textContent = `NT$ ${subtotal.toLocaleString()}`;
    });

    const grandTotal = picked.reduce((s, x) => s + x.subtotal, 0);
    $('#multiGrandTotal').textContent = `NT$ ${grandTotal.toLocaleString()}`;

    const summaryEl = $('#multiCartSummary');
    if (!picked.length) {
      summaryEl.innerHTML = '<div class="p-3 rounded-lg bg-slate-50 border border-dashed text-center text-slate-400">請於左側勾選 1 場以上活動</div>';
    } else {
      summaryEl.innerHTML = picked.map((it, i) => `
        <div class="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200 flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="font-bold text-slate-900 truncate">${i + 1}. ${C.escapeHtml(it.ev.nameZh)}</div>
            <div class="text-[11px] text-slate-600">${C.escapeHtml(it.cat.name)}${C.isCategoryWarrior800(it.cat) ? ' 🏅' : ''}</div>
            ${it.addonObjs.length ? `<div class="text-[10px] text-amber-800">+ ${it.addonObjs.map((a) => C.escapeHtml(a.displayName || a.name)).join('、')}</div>` : ''}
          </div>
          <div class="mono font-black text-emerald-700 shrink-0">NT$ ${it.subtotal.toLocaleString()}</div>
        </div>`).join('') +
        (picked.length >= 2
          ? `<div class="px-2 py-1 rounded-lg bg-amber-100 text-amber-950 font-bold text-[11px]">📦 已選 ${picked.length} 場：合併為 1 筆匯款</div>`
          : '');
    }

    // 驗證選手基本欄位與跨場防重複
    const natSel = $('#mNationality').value;
    const nat = natSel === 'OTHER' ? $('#mNationalityCustom').value.trim().toUpperCase() : natSel;
    const name = $('#mName').value.trim();
    const idCard = $('#mIdCard').value.trim().toUpperCase();
    const gender = $('#mGender').value;
    const birthday = $('#mBirthday').value;
    const age = C.calcAge(birthday);
    $('#mAgeDisplay').textContent = age !== null ? `${age}歲` : '--歲';
    const phone = $('#mPhone').value.trim();
    const email = $('#mEmail').value.trim();
    const city = '';
    const diet = $('#mDiet').value;
    const emergName = $('#mEmergName').value.trim();
    const emergPhone = $('#mEmergPhone').value.trim();
    const last5 = $('#mLast5').value.trim();
    const consent = $('#mConsent').checked;

    const checks = {};
    checks.nat = /^[A-Z]{3}$/.test(nat) ? '' : '須為三碼國際國籍';
    checks.name = C.isValidRunnerName(name) ? '' : '姓名 2~40 字且不可含數字';

    let idErr = '';
    if (!idCard) idErr = '請輸入身分證字號（10 碼）';
    else if (!C.isValidIdCard10(idCard)) idErr = '強制限制 10 碼大寫英數字';
    else if (nat === 'TWN' && /^[A-Z][1289]\d{8}$/.test(idCard) && !C.verifyTaiwanIdChecksum(idCard)) idErr = '台灣身分證檢核碼錯誤';

    let gErr = !gender ? '請選擇性別' : '';
    if (!gErr && nat === 'TWN' && /^[A-Z][1289]/.test(idCard)) {
      const exp = C.inferGenderFromId(idCard);
      if (gender !== exp) gErr = `與身分證第2碼不符，應為 ${exp}`;
    }
    checks.gender = gErr;

    checks.birthday = age === null ? '請選取出生年月日' : (age < 10 || age > 80 ? `年齡 ${age} 歲，須 10~80 歲` : '');
    checks.phone = /^09\d{8}$/.test(phone) ? '' : '手機須為 09 開頭 10 碼';
    checks.email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? '' : 'Email 格式錯誤';
    checks.diet = diet ? '' : '請選擇飲食習慣';
    checks.emergName = !emergName ? '請填緊急聯絡人' : (emergName === name ? '緊急聯絡人不可同本人' : '');
    checks.emergPhone = !/^0\d{8,9}$/.test(emergPhone) ? '緊急聯絡電話格式錯誤' : (emergPhone === phone ? '緊急聯絡電話不可同本人' : '');
    checks.last5 = isPayuni ? '' : (/^\d{5}$/.test(last5) ? '' : '請填 5 位數字匯款末 5 碼');
    checks.consent = consent ? '' : '請勾選同意活動簡章與切結';

    const errs = [];
    const blockingErrs = [];
    let firstInvalidSel = '';
    if (!picked.length) errs.push('請先勾選至少 1 場活動');

    // 跨場逐一檢查同一承辦人、重複報名、活動總名額、分組名額與自訂必填欄
    const pickedOwners = new Set(picked.map((x) => getEventOwnerKey(x.ev)));
    if (pickedOwners.size > 1) {
      const msg = '僅限合併同一位承辦人舉辦之活動';
      errs.push(msg);
      blockingErrs.push(msg);
    }
    // 多商戶統一金流防混單檢核：確認所選活動之 payuniMerId 完全一致，避免帳務混單
    if (isPayuni && picked.length >= 1) {
      const merChk = C.checkMultiEventPayuniMerIdConsistency(picked.map((x) => x.ev));
      if (!merChk.ok) {
        errs.push(merChk.reason);
        blockingErrs.push(merChk.reason);
      }
    }
    const dupEvNames = [];
    // O(P) 單次預集計數 Map，消除每次輸入反覆掃描全體選手
    const evUsedMap = new Map();
    const catUsedMap = new Map();
    for (const p of State.participants) {
      if (String(p.payStatus).toUpperCase() === 'CANCELLED') continue;
      evUsedMap.set(p.eventId, (evUsedMap.get(p.eventId) || 0) + 1);
      const ck = `${p.eventId}::${p.catId}`;
      catUsedMap.set(ck, (catUsedMap.get(ck) || 0) + 1);
    }
    const escAttr = (s) => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(String(s || '')) : String(s || '').replace(/[\x22\\]/g, '\\$&'));
    picked.forEach((it) => {
      const dup = Boolean(idCard && isActiveDuplicateIdCard(it.ev.eventId, idCard));
      if (dup) {
        dupEvNames.push(it.ev.nameZh);
        const msg = `已重複報名「${it.ev.nameZh}」，請取消勾選該場`;
        errs.push(msg);
        blockingErrs.push(msg);
      }
      const usedEv = evUsedMap.get(it.ev.eventId) || 0;
      if (Number(it.ev.maxQuota) > 0 && usedEv >= Number(it.ev.maxQuota)) {
        const msg = `「${it.ev.nameZh}」活動總名額已滿`;
        errs.push(msg);
        blockingErrs.push(msg);
      }
      const usedCat = catUsedMap.get(`${it.ev.eventId}::${it.cat.catId}`) || 0;
      if (Number(it.cat.quota) > 0 && usedCat >= Number(it.cat.quota)) {
        const msg = `「${it.ev.nameZh} - ${it.cat.name}」名額已滿`;
        errs.push(msg);
        blockingErrs.push(msg);
      }
      // 補齊住宿／用品自填金額 > 0 檢核（與單場報名一致）
      if (it.wantLodging && !(Number(it.lodgingAmount || 0) > 0)) {
        errs.push(`「${it.ev.nameZh}」已勾選住宿加購，請填寫大於 0 之金額`);
      }
      if (it.wantGear && !(Number(it.gearAmount || 0) > 0)) {
        errs.push(`「${it.ev.nameZh}」已勾選用品加購，請填寫大於 0 之金額`);
      }
      it.cfDefs.forEach((f) => {
        const v = it.customFields[f.key];
        let cfErr = '';
        if (f.required && (Array.isArray(v) ? v.length === 0 : !String(v || '').trim())) {
          cfErr = `請填寫「${f.label}」`;
        }
        if (!cfErr && f.type === 'url' && v && !/^https?:\/\/.+/i.test(String(v).trim())) {
          cfErr = `「${f.label}」須為有效網址`;
        }
        const cfSel = `[data-m-cf-ev="${escAttr(it.ev.eventId)}"][data-m-cf-key="${escAttr(f.key)}"]`;
        const cfInp = document.querySelector(`${cfSel}:not([type="radio"]):not([type="checkbox"])`);
        if (cfInp) {
          cfInp.classList.remove('input-valid', 'input-invalid');
          if (f.required || cfErr) cfInp.classList.add(cfErr ? 'input-invalid' : 'input-valid');
        }
        if (cfErr) {
          errs.push(`「${it.ev.nameZh}」${cfErr}`);
          if (!firstInvalidSel) firstInvalidSel = cfSel;
        }
      });
    });

    if (!idErr && dupEvNames.length) idErr = `已重複報名：${dupEvNames.join('、')}`;
    checks.idCard = idErr;

    const mFieldMap = [
      ['#mNationality', 'nat'], ['#mName', 'name'],
      ['#mIdCard', 'idCard'], ['#mGender', 'gender'],
      ['#mBirthYear', 'birthday'], ['#mPhone', 'phone'],
      ['#mEmail', 'email'], ['#mDiet', 'diet'],
      ['#mEmergName', 'emergName'], ['#mEmergPhone', 'emergPhone'],
      ['#mLast5', 'last5']
    ];
    mFieldMap.forEach(([iSel, k]) => {
      const el = $(iSel);
      if (el) {
        el.classList.remove('input-valid', 'input-invalid');
        el.classList.add(checks[k] ? 'input-invalid' : 'input-valid');
      }
      if (checks[k]) {
        if (!firstInvalidSel && picked.length) firstInvalidSel = iSel;
        if (k !== 'idCard' || !dupEvNames.length) errs.push(checks[k]);
      }
    });
    if (checks.consent) {
      if (!firstInvalidSel && picked.length) firstInvalidSel = '#mConsent';
      errs.push(checks.consent);
    }

    const blkAlert = $('#multiBlockingAlert');
    if (blkAlert) {
      if (blockingErrs.length) {
        blkAlert.classList.remove('hidden');
        blkAlert.textContent = `⚠️ ${blockingErrs[0]}`;
      } else {
        blkAlert.classList.add('hidden');
        blkAlert.textContent = '';
      }
    }

    const btn = $('#btnSubmitMulti');
    if (btn) {
      btn.disabled = blockingErrs.length > 0;
      btn.classList.toggle('opacity-50', blockingErrs.length > 0);
      btn.textContent = picked.length >= 2
        ? (isPayuni ? `💳 合併付款（${picked.length}場・NT$${grandTotal.toLocaleString()}）` : `✅ 送出聯合報名（${picked.length}場・NT$${grandTotal.toLocaleString()}）`)
        : (isPayuni ? `💳 線上付款（NT$${grandTotal.toLocaleString()}）` : `✅ 送出報名（NT$${grandTotal.toLocaleString()}）`);
    }

    return {
      isValid: errs.length === 0,
      errs,
      firstInvalidSel,
      picked,
      grandTotal,
      payMethod: mode,
      profile: { nat, name, idCard, gender, birthday, age, phone, email, city, diet, emergName, emergPhone, remark: $('#mRemark').value.trim(), last5 }
    };
  }

  let multiSubmitting = false;
  async function commitMultiBundle() {
    if (multiSubmitting) return;
    const res = renderMultiSummaryAndValidate();
    if (!res.isValid) {
      if (res.firstInvalidSel) {
        const el = document.querySelector(res.firstInvalidSel);
        if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      }
      toast(res.errs[0] || '尚有必填欄位未完成', 'error');
      return;
    }
    multiSubmitting = true;
    const btnMulti = $('#btnSubmitMulti');
    const origMultiTxt = btnMulti ? btnMulti.textContent : '';
    if (btnMulti) { btnMulti.disabled = true; btnMulti.textContent = '⏳ 報名存檔與寄信中…'; }
    try {
      await _commitMultiBundleInner(res);
    } finally {
      multiSubmitting = false;
      if (btnMulti) { btnMulti.disabled = false; btnMulti.textContent = origMultiTxt || '✅ 送出聯合報名'; }
    }
  }

  async function _commitMultiBundleInner(res) {
    const { picked, grandTotal, payMethod, profile } = res;
    const isPayuni = payMethod === 'ONLINE_PAYUNi';
    if (isPayuni) {
      const merChk = C.checkMultiEventPayuniMerIdConsistency(picked.map((x) => x.ev));
      if (!merChk.ok) {
        toast(`🔒 ${merChk.reason}`, 'error');
        return;
      }
    }
    const isBundle = picked.length >= 2;
    const bundleCode = isBundle ? C.generateBundleOrderCode() : (isPayuni ? `PU${Date.now()}` : '');
    const nowStr = C.formatDateTime();
    const split = C.splitFullName(profile.name);
    const created = [];
    const receiptItems = [];
    const selectedPayuniType = isPayuni ? ($('#mPayuniType')?.value || 'CREDIT') : 'MANUAL';

    for (let i = 0; i < picked.length; i++) {
      const it = picked[i];
      const bibNumber = '';

      const bundleTag = isBundle ? `[合併單 ${bundleCode}｜共${picked.length}場 總額NT$${grandTotal}]` : '';
      const ebTag = it.priceInfo?.isEarlyBird ? '[早鳥價]' : '';
      const lodgObj = (it.addonObjs || []).find((a) => a.code === 'lodging' || /住宿/.test(String(a.name || '')));
      const lodgTag = lodgObj ? `[住宿 NT$${lodgObj.price}${lodgObj.lodgingNote ? `：${lodgObj.lodgingNote}` : ''}]` : '';
      const gearObj = (it.addonObjs || []).find((a) => a.code === 'sport_gear' || /運動用品|體育用品/.test(String(a.name || '')));
      const gearTag = gearObj ? `[用品加購 NT$${gearObj.price}${gearObj.gearNote ? `：${gearObj.gearNote}` : ''}]` : '';
      const finalRemark = [bundleTag, ebTag, lodgTag, gearTag, profile.remark].filter(Boolean).join(' ');
      const pid = `TUR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(10000 + Math.random() * 90000)}`;
      const rec = {
        participantId: pid,
        eventId: it.ev.eventId,
        catId: it.cat.catId,
        bibNumber,
        groupCode: '',
        groupName: '',
        name: profile.name,
        lastName: split.lastName,
        firstName: split.firstName,
        idCard: profile.idCard,
        gender: profile.gender,
        birthday: profile.birthday,
        age: profile.age,
        nationality: profile.nat,
        phone: profile.phone,
        email: profile.email,
        city: profile.city,
        emergencyName: profile.emergName,
        emergencyPhone: profile.emergPhone,
        diet: profile.diet,
        remark: finalRemark,
        totalAmount: it.subtotal,
        addonsDetail: JSON.stringify(it.addonObjs.map((a) => a.displayName || a.name)),
        customFieldsJson: JSON.stringify(it.customFields || {}),
        memberId: State.currentMember ? State.currentMember.memberId : '',
        payMethod,
        remittanceLast5: isPayuni ? '' : profile.last5,
        merTradeNo: bundleCode,
        payStatus: 'UNPAID',
        paymentType: selectedPayuniType,
        tradeNo: '',
        payInfo: isPayuni ? '等待統一金流（PAYUNi）付款授權' : '',
        paidAt: '',
        chipUid: '',
        checkinStatus: 'pending',
        raceStatus: 'dns',
        penaltySeconds: 0,
        createdAt: nowStr
      };
      State.participants.push(rec);
      created.push(rec);
      receiptItems.push({
        name: profile.name,
        participantId: pid,
        eventName: it.ev.nameZh,
        catName: it.cat.name,
        amount: it.subtotal,
        payStatus: rec.payStatus,
        bibNumber
      });
    }
    await C.TurDB.bulkPut('participants', created);

    // 效能優化：採精準單筆 registerRunner API 直寫，避免觸發全表佇列阻塞
    let cloudStatus = '📴 單機離線：已暫存本機待同步佇列';
    let emailStatus = profile.email ? `⏳ 離線暫存，連網同步後將寄發確認信至 ${profile.email}` : '（未填寫 Email）';
    let cloudSavedOk = false;
    if (isCloudSyncEnabled()) {
      try {
        const directRes = await C.gasPost(State.gasUrl, {
          action: 'registerRunner',
          siteUrl: getPublicSiteUrl(),
          runners: created
        }, { timeoutMs: 25000 });
        if (directRes && directRes.ok) {
          cloudSavedOk = true;
          cloudStatus = '☁️ 已即時寫入雲端試算表';
          emailStatus = directRes.emailSent
            ? `✅ 已自動寄發確認信至：${directRes.emailTo || profile.email}`
            : (profile.email ? `✉️ 已送出並處理確認信至：${profile.email}（若未收到請檢查垃圾信件匣）` : '（未填寫 Email）');
        } else if (directRes && /重複報名/.test(String(directRes.error || ''))) {
          const newIds = new Set(created.map((x) => x.participantId));
          State.participants = State.participants.filter((p) => !newIds.has(p.participantId));
          await C.TurDB.bulkRemove('participants', [...newIds]);
          rebuildIndices();
          renderPublicMultiRegister();
          toast(`🔒 ${directRes.error}`, 'error');
          return;
        } else {
          await enqueueSync('registerRunner', { runners: created }, false);
          cloudStatus = `⚠️ 雲端暫時忙碌（已安全暫存佇列自動補傳）`;
        }
      } catch (_) {
        await enqueueSync('registerRunner', { runners: created }, false);
        cloudStatus = '⚠️ 網路暫時中斷（已安全暫存本機佇列，復網後自動補傳）';
      }
    } else {
      await enqueueSync('registerRunner', { runners: created }, false);
    }

    State.multiLastReceipt = {
      bundleCode: isBundle ? bundleCode : '',
      idCard: profile.idCard,
      grandTotal,
      items: receiptItems
    };
    Object.values(State.multiSelected).forEach((s) => { s.selected = false; });
    $('#mConsent').checked = false;
    rebuildIndices();

    const firstEvId = picked[0]?.ev?.eventId || '';
    const prodDesc = isBundle
      ? `${picked[0]?.ev?.nameZh || ''} 等 ${picked.length} 場聯合報名`
      : (picked[0]?.ev?.nameZh || 'TUR 路跑賽事報名費');
    let payuniCheckoutError = '';
    if (isPayuni && bundleCode) {
      if (cloudSavedOk) {
        const btnMultiEl = $('#btnSubmitMulti');
        if (btnMultiEl) btnMultiEl.textContent = '💳 正在前往統一金流（PAYUNi）付款頁…';
        const coRes = await launchPayuniCheckout({
          eventId: firstEvId,
          orderId: bundleCode,
          amount: grandTotal,
          prodDesc,
          paymentType: selectedPayuniType
        });
        if (coRes.ok && coRes.redirected) return;
        payuniCheckoutError = coRes.error || '無法自動導向統一金流付款頁，請點擊下方按鈕重試';
        toast(`⚠️ ${payuniCheckoutError}`, 'warn');
      } else {
        payuniCheckoutError = '訂單尚未即時寫入雲端，請待網路恢復同步後再點擊下方按鈕前往統一金流付款';
      }
    }

    const bankObj = C.getEventBankInfo(picked[0]?.ev || null, State.globalConfig);
    State.lastRegConfirm = {
      modeLabel: isBundle ? '多場聯合報名' : '個人報名',
      eventId: firstEvId,
      eventName: isBundle ? `${picked[0]?.ev?.nameZh || ''} 等 ${picked.length} 場賽事` : (picked[0]?.ev?.nameZh || ''),
      groupCode: '',
      groupName: '',
      bundleCode: isBundle ? bundleCode : '',
      orderCode: isBundle ? bundleCode : (created[0]?.participantId || ''),
      payuniOrderId: isPayuni ? bundleCode : '',
      payuniPaymentType: selectedPayuniType,
      payuniCheckoutError,
      lookupIdCard: profile.idCard,
      lookupCred: isBundle ? bundleCode : (created[0]?.participantId || ''),
      payMethod,
      payStatus: 'UNPAID',
      remittanceLast5: isPayuni ? '' : profile.last5,
      bankInfo: bankObj,
      grandTotal,
      emailTo: profile.email,
      emailStatus,
      cloudStatus,
      items: receiptItems
    };
    switchView('reg-confirm');
  }

  let singleSubmitting = false;
  async function commitRunners(runners) {
    if (singleSubmitting) return false;
    singleSubmitting = true;
    const btnS = $('#btnSubmitSingle');
    const btnG = $('#btnSubmitGroup');
    const origS = btnS ? btnS.textContent : '';
    const origG = btnG ? btnG.textContent : '';
    if (btnS) { btnS.disabled = true; btnS.textContent = '⏳ 報名存檔中…'; }
    if (btnG) { btnG.disabled = true; btnG.textContent = '⏳ 團報存檔中…'; }
    try {
      return await _commitRunnersInner(runners);
    } finally {
      singleSubmitting = false;
      if (btnS) { btnS.disabled = false; btnS.textContent = origS || '✅ 送出報名'; }
      if (btnG) { btnG.disabled = false; btnG.textContent = origG || '✅ 送出團報'; }
    }
  }

  async function _commitRunnersInner(runners) {
    const evId = runners[0].eventId;
    const evObj = State.events.find((e) => e.eventId === evId);
    const winSt = C.getEventRegistrationWindowStatus(evObj);
    if (!evObj || !winSt.open) {
      toast(`🔒 階段 1 報名管制：${winSt.label || '本活動目前未開放報名'}`, 'error');
      return false;
    }
    for (const r of runners) {
      if (isActiveDuplicateIdCard(evId, r.idCard)) {
        toast(`🔒 重複報名防呆：身分證 ${C.maskIdCard(r.idCard)} 已於本活動有效報名，不可重複送出`, 'error');
        return false;
      }
    }
    const curActiveCnt = State.participants.filter((p) => p.eventId === evId && String(p.payStatus).toUpperCase() !== 'CANCELLED').length;
    if (Number(evObj.maxQuota) > 0 && curActiveCnt + runners.length > Number(evObj.maxQuota)) {
      toast(`🔒 階段 1 名額管制：本場總限額 ${evObj.maxQuota} 人，目前剩餘名額不足！`, 'error');
      return false;
    }
    const batchByCat = new Map();
    for (const r of runners) {
      batchByCat.set(r.catId, (batchByCat.get(r.catId) || 0) + 1);
    }
    for (const [cid, addCnt] of batchByCat.entries()) {
      const catObj = State.categories.find((c) => c.catId === cid);
      const catQ = Number(catObj?.quota || 0);
      if (catQ > 0) {
        const usedCat = State.participants.filter((p) => p.eventId === evId && p.catId === cid && String(p.payStatus).toUpperCase() !== 'CANCELLED').length;
        if (usedCat + addCnt > catQ) {
          toast(`🔒 階段 1 分組名額管制：「${catObj?.name || cid}」限額 ${catQ} 人，剩餘名額不足！`, 'error');
          return false;
        }
      }
    }

    const isGroup = State.regMode === 'group' || runners.length > 1;
    const grpCode = isGroup ? `GRP26-${Math.floor(1000 + Math.random() * 8999)}` : '';
    const isPayuniOrder = runners[0].payMethod === 'ONLINE_PAYUNi';
    const sharedPayuniOrderId = isPayuniOrder ? (String(runners[0].merTradeNo || '').trim() || `PU${Date.now()}`) : '';
    const selectedPayuniType = isPayuniOrder ? (String(runners[0].paymentType || $('#payuniTypeSelect')?.value || 'CREDIT').trim()) : 'MANUAL';
    const unifiedLast5 = isGroup
      ? String($('#groupUnifiedLast5')?.value || runners[0].remittanceLast5 || '').trim()
      : String(runners[0].remittanceLast5 || '').trim();
    const leaderEmail = String(runners[0].email || '').trim();

    runners.forEach((r, idx) => {
      if (grpCode) {
        r.groupCode = grpCode;
        r.groupRole = idx === 0 ? 'leader' : 'member';
        if (leaderEmail) r.email = leaderEmail;
        if (r.payMethod === 'MANUAL_ATM') r.remittanceLast5 = unifiedLast5;
      } else {
        r.groupRole = '';
      }
      if (isPayuniOrder) {
        r.merTradeNo = sharedPayuniOrderId;
        r.payStatus = 'UNPAID';
        r.bibNumber = '';
        r.tradeNo = '';
        r.paidAt = '';
        r.paymentType = selectedPayuniType;
        r.payInfo = '等待統一金流（PAYUNi）付款授權';
      }
      State.participants.push(r);
    });
    await C.TurDB.bulkPut('participants', runners);
    rebuildIndices(evId);

    // 效能優化：連網時直接精準呼叫單次 registerRunner API 存檔，不觸發全表同步阻塞
    let cloudStatus = '📴 單機離線：已暫存本機待同步佇列';
    let emailStatus = leaderEmail ? `⏳ 離線暫存，連網同步後將寄發確認信至 ${leaderEmail}` : '（未填寫 Email）';
    let cloudSavedOk = false;
    if (isCloudSyncEnabled()) {
      try {
        const directRes = await C.gasPost(State.gasUrl, {
          action: 'registerRunner',
          siteUrl: getPublicSiteUrl(),
          runners
        }, { timeoutMs: 25000 });
        if (directRes && directRes.ok) {
          cloudSavedOk = true;
          cloudStatus = '☁️ 已即時寫入 Google 試算表';
          emailStatus = directRes.emailSent
            ? `✅ 已自動寄發確認信至${grpCode ? '團長信箱' : ''}：${directRes.emailTo || leaderEmail}`
            : (leaderEmail ? `✉️ 已送出並處理確認信至${grpCode ? '團長信箱' : ''}：${leaderEmail}（若未收到請檢查垃圾信件匣）` : '（未填寫 Email）');
        } else if (directRes && /重複報名/.test(String(directRes.error || ''))) {
          const newIds = new Set(runners.map((x) => x.participantId));
          State.participants = State.participants.filter((p) => !newIds.has(p.participantId));
          await C.TurDB.bulkRemove('participants', [...newIds]);
          rebuildIndices(evId);
          renderPublicRegister();
          toast(`🔒 ${directRes.error}`, 'error');
          return false;
        } else {
          await enqueueSync('registerRunner', { runners }, false);
          cloudStatus = `⚠️ 雲端暫時忙碌（已安全暫存待補傳）：${directRes?.error || ''}`;
        }
      } catch (err) {
        await enqueueSync('registerRunner', { runners }, false);
        cloudStatus = `⚠️ 網路暫時不穩（已安全暫存本機佇列，復網後自動寫入）`;
      }
    } else {
      await enqueueSync('registerRunner', { runners }, false);
    }

    if ($('#regConsent')) $('#regConsent').checked = false;
    if (isGroup) State.groupCart = [];

    const grpGrandTotal = runners.reduce((s, r) => s + Number(r.totalAmount || 0), 0);
    let payuniCheckoutError = '';
    if (isPayuniOrder && sharedPayuniOrderId) {
      if (cloudSavedOk) {
        const btnS = $('#btnSubmitSingle');
        const btnG = $('#btnSubmitGroup');
        if (btnS) btnS.textContent = '💳 正在前往統一金流（PAYUNi）付款頁…';
        if (btnG) btnG.textContent = '💳 正在前往統一金流（PAYUNi）付款頁…';
        const coRes = await launchPayuniCheckout({
          eventId: evId,
          orderId: sharedPayuniOrderId,
          amount: grpGrandTotal,
          prodDesc: grpCode ? `${evObj.nameZh} 團體報名` : evObj.nameZh,
          paymentType: selectedPayuniType
        });
        if (coRes.ok && coRes.redirected) return true;
        payuniCheckoutError = coRes.error || '無法自動導向統一金流付款頁，請點擊下方按鈕重試';
        toast(`⚠️ ${payuniCheckoutError}`, 'warn');
      } else {
        payuniCheckoutError = '訂單尚未即時寫入雲端，請待網路恢復同步後再點擊下方按鈕前往統一金流付款';
      }
    }

    const bankObj = C.getEventBankInfo(evObj, State.globalConfig);
    State.lastRegConfirm = {
      modeLabel: grpCode ? '團體報名' : '個人報名',
      eventId: evId,
      eventName: evObj.nameZh,
      groupCode: grpCode,
      groupName: runners[0].groupName || '',
      bundleCode: '',
      orderCode: grpCode || runners[0].participantId,
      payuniOrderId: sharedPayuniOrderId,
      payuniPaymentType: selectedPayuniType,
      payuniCheckoutError,
      lookupIdCard: runners[0].idCard || '',
      lookupCred: grpCode || runners[0].participantId,
      payMethod: runners[0].payMethod || 'MANUAL_ATM',
      payStatus: runners[0].payStatus || 'UNPAID',
      remittanceLast5: runners[0].payMethod === 'MANUAL_ATM' ? unifiedLast5 : '',
      bankInfo: bankObj,
      grandTotal: grpGrandTotal,
      emailTo: leaderEmail,
      emailStatus,
      cloudStatus,
      items: runners.map((r, idx) => ({
        name: `${grpCode && idx === 0 ? '👑 ' : ''}${r.name}`,
        eventName: evObj.nameZh,
        catName: (State.categories.find((c) => c.catId === r.catId) || {}).name || r.catId,
        participantId: r.participantId,
        bibNumber: r.bibNumber || '',
        amount: Number(r.totalAmount || 0)
      }))
    };
    switchView('reg-confirm');
    return true;
  }

  function renderRegConfirmPage() {
    const box = $('#view-reg-confirm');
    if (!box) return;
    const data = State.lastRegConfirm;
    if (!data) {
      switchView('public-home');
      return;
    }
    const isManual = data.payMethod === 'MANUAL_ATM';
    const isPaid = String(data.payStatus || '').toUpperCase() === 'PAID';
    const bi = data.bankInfo || {};
    box.innerHTML = `
      <div class="max-w-3xl mx-auto space-y-4">
        <div class="bg-white rounded-2xl border-2 border-emerald-400 shadow-lg overflow-hidden">
          <div class="bg-gradient-to-r from-emerald-700 via-teal-700 to-slate-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-xs text-emerald-200 font-bold">跑管家｜TUR 台灣超級跑者 報名確認回執</div>
              <h2 class="text-xl sm:text-2xl font-black mt-0.5">✅ 報名完成確認（唯讀總覽）</h2>
            </div>
            <span class="px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs">${C.escapeHtml(data.modeLabel)}</span>
          </div>

          <div class="p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
            <!-- 訂單核心摘要（方便跑者截圖留存） -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div><span class="text-slate-500">活動名稱：</span><b class="text-slate-900">${C.escapeHtml(data.eventName)}</b></div>
              <div>
                <span class="text-slate-500">${data.groupCode ? '團報代碼：' : (data.bundleCode ? '合併單號：' : '報名序號：')}</span>
                <b class="mono text-indigo-800 text-sm sm:text-base">${C.escapeHtml(data.orderCode)}</b>
                ${data.groupName ? `<span class="ml-1 text-slate-600">(${C.escapeHtml(data.groupName)})</span>` : ''}
              </div>
              <div>
                <span class="text-slate-500">繳費狀態：</span>
                <b class="${isPaid ? 'text-emerald-700' : 'text-amber-700'}">${isPaid ? '✅ 已付款（PAID）' : (isManual ? '⏳ 待對帳（UNPAID）' : '💳 待線上付款（PAYUNi）')}</b>
              </div>
              <div>
                <span class="text-slate-500">${isPaid ? '實收總額：' : '應繳總額：'}</span>
                <b class="mono text-amber-700 text-base">NT$ ${Number(data.grandTotal || 0).toLocaleString()}</b>
              </div>
              <div class="sm:col-span-2">
                <span class="text-slate-500">繳費方式：</span>
                <b>${isManual ? '🏦 銀行轉帳' : '💳 統一金流（PAYUNi）'}</b>
                ${isManual && data.remittanceLast5 ? `<span class="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-950 mono font-bold">已填末五碼：${C.escapeHtml(data.remittanceLast5)}</span>` : ''}
                ${!isManual && data.payuniOrderId ? `<span class="ml-2 px-2 py-0.5 rounded bg-emerald-100 text-emerald-950 mono font-bold">金流單號：${C.escapeHtml(data.payuniOrderId)}</span>` : ''}
              </div>
              ${isManual && bi.bankAccount ? `
                <div class="sm:col-span-2 p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 mono text-xs">
                  🏦 匯款帳號：(${C.escapeHtml(bi.bankCode || '')}) ${C.escapeHtml(bi.bankName || '')} <b>${C.escapeHtml(bi.bankAccount)}</b>｜戶名：${C.escapeHtml(bi.bankAccountName || 'TUR 台灣超級跑者')}
                </div>` : ''}
              ${!isManual && !isPaid && data.payuniOrderId ? `
                <div class="sm:col-span-2 p-3 rounded-xl bg-emerald-50 border-2 border-emerald-400 space-y-2">
                  <div class="font-black text-emerald-950">💳 尚須完成統一金流（PAYUNi）線上付款，入帳後系統將秒級自動配發號碼布</div>
                  ${data.payuniCheckoutError ? `<div class="text-[11px] text-rose-700 font-bold">⚠️ ${C.escapeHtml(data.payuniCheckoutError)}</div>` : ''}
                  <button type="button" id="btnRegConfirmRetryPayuni" class="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs shadow">💳 立即前往統一金流（PAYUNi）付款（NT$ ${Number(data.grandTotal || 0).toLocaleString()}）</button>
                </div>` : ''}
              <div class="sm:col-span-2 text-[11px] text-slate-500">${C.escapeHtml(data.cloudStatus || '')}</div>
            </div>

            <!-- Email 確認信狀態 -->
            <div class="p-3.5 rounded-xl bg-sky-50 border-2 border-sky-300 space-y-1">
              <div class="font-black text-sky-950">✉️ Email 確認信寄送狀態</div>
              <div class="text-sky-900 font-bold">${C.escapeHtml(data.emailStatus)}</div>
              ${data.emailTo ? `<div class="text-[11px] text-sky-800">收件信箱：<b class="mono">${C.escapeHtml(data.emailTo)}</b>（日後若於「查詢與修改」變更資料，系統亦會自動重寄乙份最新確認信）</div>` : ''}
            </div>

            <!-- 選手明細表（唯讀） -->
            <div class="space-y-1.5">
              <div class="font-black text-slate-900">📋 報名選手明細（共 ${data.items.length} 筆）</div>
              <div class="overflow-x-auto border rounded-xl">
                <table class="min-w-[520px] w-full text-xs text-left">
                  <thead class="bg-slate-900 text-white">
                    <tr>
                      <th class="p-2 whitespace-nowrap">#</th>
                      <th class="p-2 whitespace-nowrap">選手姓名</th>
                      <th class="p-2 whitespace-nowrap">活動／組別</th>
                      <th class="p-2 whitespace-nowrap">報名序號</th>
                      <th class="p-2 whitespace-nowrap">號碼布</th>
                      <th class="p-2 text-right whitespace-nowrap">金額</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y bg-white">
                    ${data.items.map((it, i) => `
                      <tr>
                        <td class="p-2 mono text-slate-400">${i + 1}</td>
                        <td class="p-2 font-black text-slate-900 whitespace-nowrap">${C.escapeHtml(it.name)}</td>
                        <td class="p-2">
                          <div class="font-bold text-slate-800">${C.escapeHtml(it.catName)}</div>
                          <div class="text-[10px] text-slate-500">${C.escapeHtml(it.eventName)}</div>
                        </td>
                        <td class="p-2 mono text-slate-700 whitespace-nowrap">${C.escapeHtml(it.participantId)}</td>
                        <td class="p-2 mono font-bold whitespace-nowrap">${it.bibNumber ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">${C.escapeHtml(it.bibNumber)}</span>` : '<span class="text-slate-400">入帳後配號</span>'}</td>
                        <td class="p-2 mono font-bold text-right whitespace-nowrap">NT$ ${Number(it.amount || 0).toLocaleString()}</td>
                      </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- 賽前／當日自助指南（首頁「🏃 選手專區」） -->
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div class="font-black text-slate-900">📡 賽前／當日自助報到與賽道作業指南</div>
              <ol class="list-decimal pl-5 space-y-1 text-slate-700 leading-relaxed">
                <li><b>✍️ 自助寫卡與報到</b>：請於首頁進入「<b>🏃 選手專區</b>」→ 選擇本場次 →「自助寫卡/報到」，Android Chrome 開啟 NFC 貼靠空白晶片卡即可秒速完成（iPhone 請至現場櫃檯協助）。</li>
                <li><b>🔍 自助查詢晶片</b>：於首頁「<b>🏃 選手專區</b>」貼卡即可核對姓名、組別與報到狀態。</li>
                <li><b>⚡ 賽道戰情室與完賽證書</b>：於首頁「<b>🏃 選手專區</b>」或「成績查詢」即時追蹤名次與各站進度，結案後直接下載完賽證書。</li>
                <li><b>🛑 賽道棄賽回報（DNF）</b>：賽途中若須退賽，請至首頁「<b>🏃 選手專區 → 🛑 棄賽回報</b>」感應晶片或請志工代辦，確保安全接駁。</li>
              </ol>
            </div>

            <!-- 底部操作按鈕 -->
            <div class="pt-2 border-t flex flex-wrap items-center justify-end gap-2">
              <button type="button" id="btnRegConfirmGoLookup" class="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs sm:text-sm shadow">✏️ 前往報名查詢與修改</button>
              <button type="button" id="btnRegConfirmBackHome" class="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs sm:text-sm shadow">✅ 確認並返回活動大廳</button>
            </div>
          </div>
        </div>
      </div>`;

    if ($('#btnRegConfirmRetryPayuni')) {
      $('#btnRegConfirmRetryPayuni').onclick = async () => {
        const btn = $('#btnRegConfirmRetryPayuni');
        btn.disabled = true;
        btn.textContent = '⏳ 正在建立統一金流加密付款頁…';
        const coRes = await launchPayuniCheckout({
          eventId: data.eventId,
          orderId: data.payuniOrderId,
          amount: data.grandTotal,
          prodDesc: data.eventName,
          paymentType: data.payuniPaymentType || 'CREDIT'
        });
        if (!coRes.ok) {
          btn.disabled = false;
          btn.textContent = `💳 立即前往統一金流（PAYUNi）付款（NT$ ${Number(data.grandTotal || 0).toLocaleString()}）`;
          toast(`❌ ${coRes.error || '無法開啟付款頁'}`, 'error');
        }
      };
    }
    if ($('#btnRegConfirmBackHome')) {
      $('#btnRegConfirmBackHome').onclick = () => switchView('public-home');
    }
    if ($('#btnRegConfirmGoLookup')) {
      $('#btnRegConfirmGoLookup').onclick = () => {
        if ($('#lookupIdCard') && data.lookupIdCard) $('#lookupIdCard').value = data.lookupIdCard;
        if ($('#lookupCred') && data.lookupCred) $('#lookupCred').value = data.lookupCred;
        switchView('public-lookup');
      };
    }
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) {}
  }

  /* --------------------------------------------------------------------------
   * 出生年月日下拉選單元件（年/月/日，禁止自由文字輸入）
   * -------------------------------------------------------------------------- */
  function initDobDropdowns(ySel, mSel, dSel, hiddenSel, onChange) {
    const yEl = $(ySel), mEl = $(mSel), dEl = $(dSel), hEl = $(hiddenSel);
    if (!yEl || !mEl || !dEl || !hEl) return;
    const curYear = new Date().getFullYear();
    yEl.innerHTML = '<option value="">年</option>' + Array.from({ length: curYear - 1930 + 1 }, (_, i) => {
      const y = curYear - i;
      return `<option value="${y}">${y} 年</option>`;
    }).join('');
    mEl.innerHTML = '<option value="">月</option>' + Array.from({ length: 12 }, (_, i) => {
      const m = C.pad2(i + 1);
      return `<option value="${m}">${i + 1} 月</option>`;
    }).join('');

    const rebuildDays = () => {
      const y = Number(yEl.value || 2000);
      const m = Number(mEl.value || 1);
      const maxDay = new Date(y, m, 0).getDate();
      const prevD = dEl.value;
      dEl.innerHTML = '<option value="">日</option>' + Array.from({ length: maxDay }, (_, i) => {
        const d = C.pad2(i + 1);
        return `<option value="${d}">${i + 1} 日</option>`;
      }).join('');
      if (prevD && Number(prevD) <= maxDay) dEl.value = prevD;
    };
    const syncVal = () => {
      hEl.value = (yEl.value && mEl.value && dEl.value) ? `${yEl.value}-${mEl.value}-${dEl.value}` : '';
      if (typeof onChange === 'function') onChange(hEl.value);
    };
    rebuildDays();
    yEl.onchange = () => { rebuildDays(); syncVal(); };
    mEl.onchange = () => { rebuildDays(); syncVal(); };
    dEl.onchange = () => { syncVal(); };
  }

  function setDobDropdowns(prefix, dateStr) {
    const yEl = $(`#${prefix}BirthYear`), mEl = $(`#${prefix}BirthMonth`), dEl = $(`#${prefix}BirthDay`), hEl = $(`#${prefix}Birthday`);
    if (!yEl || !mEl || !dEl || !hEl) return;
    const norm = C.normalizeExcelDate(dateStr);
    const m = String(norm || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) {
      yEl.value = ''; mEl.value = ''; dEl.value = ''; hEl.value = '';
      return;
    }
    yEl.value = m[1];
    mEl.value = m[2];
    const maxDay = new Date(Number(m[1]), Number(m[2]), 0).getDate();
    dEl.innerHTML = '<option value="">日</option>' + Array.from({ length: maxDay }, (_, i) => {
      const d = C.pad2(i + 1);
      return `<option value="${d}">${i + 1} 日</option>`;
    }).join('');
    dEl.value = m[3];
    hEl.value = `${m[1]}-${m[2]}-${m[3]}`;
  }

  /* --------------------------------------------------------------------------
   * 模組二：會員管理與一鍵帶入（雙軌報名 ＋ 參賽資料快照原則）
   * -------------------------------------------------------------------------- */
  function setMemberLockState(prefix, locked) {
    const textIds = [`#${prefix}Name`, `#${prefix}IdCard`, `#${prefix}Phone`, `#${prefix}Email`, `#${prefix}EmergName`, `#${prefix}EmergPhone`, `#${prefix}NationalityCustom`];
    const selIds = [`#${prefix}Nationality`, `#${prefix}Gender`, `#${prefix}BirthYear`, `#${prefix}BirthMonth`, `#${prefix}BirthDay`];
    textIds.forEach((s) => {
      const el = $(s);
      if (!el) return;
      el.readOnly = locked;
      el.dataset.memberLocked = locked ? '1' : '';
      el.classList.toggle('bg-emerald-50/70', locked);
      el.classList.toggle('text-slate-700', locked);
      if (locked) el.classList.remove('bg-amber-50', 'text-slate-600');
    });
    selIds.forEach((s) => {
      const el = $(s);
      if (!el) return;
      el.disabled = locked;
      el.dataset.memberLocked = locked ? '1' : '';
      el.classList.toggle('bg-emerald-50/70', locked);
    });
  }

  function shouldAutoFillMemberOnRegForm() {
    if (!State.currentMember) return false;
    if (State.collabCtx?.prefillMember) return false;
    if (State.regMode === 'solo') return true;
    if (State.regMode === 'group') {
      const isCollab = isCollabFormActive();
      if (!isCollab && State.groupCart.length === 0) return true; // 單機團報第 1 位團長
      if (isCollab && !State.collabCtx) return true;              // 線上開團第 1 位團長
      if (State.collabCtx?.mode === 'join') return true;          // 協作團報團員自助加入
    }
    return false;
  }

  function isGroupLeaderSlotActive() {
    if (State.regMode !== 'group') return false;
    const isCollab = isCollabFormActive();
    return (!isCollab && State.groupCart.length === 0) || (isCollab && !State.collabCtx);
  }

  function isGroupMemberSlotActive() {
    if (State.regMode !== 'group') return false;
    const isCollab = isCollabFormActive();
    return (!isCollab && State.groupCart.length > 0) || Boolean(State.collabCtx && State.collabCtx.mode === 'leader_add');
  }

  function applyMemberToRegForm(mem, prefix = 'reg') {
    if (!mem) {
      setMemberLockState(prefix, false);
      return;
    }
    const setV = (id, val) => { const el = $(`#${prefix}${id}`); if (el) el.value = val || ''; };
    const nat = String(mem.nationality || 'TWN').trim().toUpperCase() || 'TWN';
    const natSel = $(`#${prefix}Nationality`);
    const natCustom = $(`#${prefix}NationalityCustom`);
    if (natSel) {
      const hasOpt = Array.from(natSel.options).some((o) => o.value === nat);
      if (hasOpt) {
        natSel.value = nat;
        if (natCustom) { natCustom.classList.add('hidden'); natCustom.value = ''; }
      } else {
        natSel.value = 'OTHER';
        if (natCustom) { natCustom.classList.remove('hidden'); natCustom.value = nat; }
      }
    }
    setV('Name', mem.name);
    setV('IdCard', String(mem.idCard || '').toUpperCase());
    setV('Gender', mem.gender);
    setDobDropdowns(prefix, mem.birthday);
    setV('Phone', mem.phone);
    setV('Email', mem.email);
    setV('Diet', C.normalizeDietValue(mem.diet) || '葷');
    setV('EmergName', mem.emergencyName);
    setV('EmergPhone', mem.emergencyPhone);
    setMemberLockState(prefix, true);
    if (prefix === 'reg') {
      State._regMemberUnlockedManual = false;
      syncGroupRoleUI();
      validateRegForm();
    } else {
      renderMultiSummaryAndValidate();
    }
  }

  function syncMemberAutoFillForRegForm(force = false) {
    if (State.collabCtx?.prefillMember) return;
    if (shouldAutoFillMemberOnRegForm()) {
      if (force || !State._regMemberUnlockedManual) {
        applyMemberToRegForm(State.currentMember, 'reg');
      } else {
        syncGroupRoleUI();
        validateRegForm();
      }
    } else {
      setMemberLockState('reg', false);
      syncGroupRoleUI();
      validateRegForm();
    }
    renderMemberRegBars();
  }

  function renderMemberRegBars() {
    const mem = State.currentMember;
    const isLeaderSlot = isGroupLeaderSlotActive();
    const isMemberSlot = isGroupMemberSlotActive();
    const nextMemberIdx = State.groupCart.length + 1;

    const buildBarHtml = (isMulti) => {
      if (!mem) {
        return `
          <div class="text-slate-700 font-semibold">
            <b class="text-emerald-900">🔐 報名須先登入跑者會員</b>（登入後自動帶入個資）
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-mem-action="login" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black">🔐 會員登入</button>
            <button type="button" data-mem-action="register" class="px-2.5 py-1 rounded-lg bg-white border border-emerald-400 text-emerald-900 font-bold">✨ 註冊</button>
          </div>`;
      }
      if (!isMulti && isMemberSlot) {
        return `
          <div class="flex flex-wrap items-center gap-1.5 text-sky-950">
            <span class="px-2 py-0.5 rounded-full bg-sky-600 text-white font-black">👥 第 ${nextMemberIdx} 位組員</span>
            <span class="font-bold">登入：${C.escapeHtml(mem.name)}（已解鎖填寫組員）</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-mem-action="profile" class="px-2.5 py-1 rounded-lg bg-white border border-emerald-400 text-emerald-900 font-bold">會員中心</button>
            <button type="button" data-mem-action="logout" class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 font-bold">登出</button>
          </div>`;
      }
      const roleDesc = !isMulti && isLeaderSlot
        ? (State._regMemberUnlockedManual ? '（改填他人為團長）' : '（👑 已自動帶入團長）')
        : '（已自動帶入）';
      return `
        <div class="flex flex-wrap items-center gap-1.5 text-emerald-950">
          <span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black">✅ 會員</span>
          <span class="font-black">${C.escapeHtml(mem.name)}</span>
          <span class="text-emerald-800">${roleDesc}</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" data-mem-action="autofill" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black">${!isMulti && isLeaderSlot ? '⚡ 帶入團長' : '⚡ 重新帶入'}</button>
          ${!isMulti && isLeaderSlot && !State._regMemberUnlockedManual
            ? '<button type="button" data-mem-action="unlock_other" class="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold">🔓 改填他人</button>'
            : ''}
          <button type="button" data-mem-action="profile" class="px-2.5 py-1 rounded-lg bg-white border border-emerald-400 text-emerald-900 font-bold">會員中心</button>
          <button type="button" data-mem-action="logout" class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 font-bold">登出</button>
        </div>`;
    };

    ['#regMemberBar', '#multiMemberBar'].forEach((sel) => {
      const box = $(sel);
      if (!box) return;
      const isMulti = sel === '#multiMemberBar';
      box.innerHTML = buildBarHtml(isMulti);
      box.querySelectorAll('[data-mem-action]').forEach((btn) => {
        btn.onclick = () => {
          const act = btn.dataset.memAction;
          if (act === 'login') openMemberModal('login');
          else if (act === 'register') openMemberModal('register');
          else if (act === 'profile') openMemberModal('profile');
          else if (act === 'autofill') {
            if (!isMulti) State._regMemberUnlockedManual = false;
            applyMemberToRegForm(State.currentMember, isMulti ? 'm' : 'reg');
            if (!isMulti) renderMemberRegBars();
            toast('⚡ 已一鍵帶入會員個資並鎖定唯讀', 'success');
          } else if (act === 'unlock_other') {
            State._regMemberUnlockedManual = true;
            setMemberLockState('reg', false);
            clearRegFormInputsForNextMember();
            if ($('#regEmail')) $('#regEmail').value = '';
            syncGroupRoleUI();
            renderMemberRegBars();
            validateRegForm();
            toast('🔓 已解鎖表單，請手動輸入團長資料（亦可隨時按「⚡ 帶入團長資料」還原）', 'info');
          } else if (act === 'logout') {
            logoutMember();
          }
        };
      });
    });
  }

  function markMemProfileFieldTouched(key) {
    if (!State._memFormTouched) State._memFormTouched = new Set();
    if (key) State._memFormTouched.add(key);
  }

  function validateMemberProfileForm({ showAllErrors = false } = {}) {
    const isEdit = Boolean(State.currentMember);
    const natSel = $('#memNationality')?.value || 'TWN';
    const nat = natSel === 'OTHER'
      ? ($('#memNationalityCustom')?.value || '').trim().toUpperCase()
      : natSel;
    const name = ($('#memName')?.value || '').trim();
    const idCard = ($('#memIdCard')?.value || '').trim().toUpperCase();
    const gender = ($('#memGender')?.value || '').trim();
    const birthday = ($('#memBirthday')?.value || '').trim();
    const phone = ($('#memPhone')?.value || '').trim();
    const email = ($('#memEmail')?.value || '').trim();
    const diet = ($('#memDiet')?.value || '').trim();
    const emergName = ($('#memEmergName')?.value || '').trim();
    const emergPhone = ($('#memEmergPhone')?.value || '').trim();
    const rawPw = ($('#memPass')?.value || '').trim();

    const baseRes = C.validateRunnerBaseFields({
      nationality: nat, name, idCard, gender, birthday, phone, email, diet,
      emergName, emergPhone, password: rawPw
    }, {
      checkPassword: true,
      requirePassword: !isEdit
    });

    const checks = { ...baseRes.checks };
    // 僅在離線／本機模式才查本機 State.members，避免雲端已刪除之本機殘留快取誤報重複；雲端模式由後端即時查核最新 Members 表為準
    if (!checks.idCard && !isEdit && !isCloudSyncEnabled() && State.members.some((m) => String(m.idCard || '').trim().toUpperCase() === idCard)) {
      checks.idCard = '此身分證字號已註冊過會員，請直接切換至「會員登入」';
    }

    const ageEl = $('#memAgeDisplay');
    if (ageEl) {
      ageEl.textContent = baseRes.age !== null ? `${baseRes.age} 歲` : '-- 歲';
      const ageBad = baseRes.age !== null && (baseRes.age < 10 || baseRes.age > 80);
      ageEl.className = ageBad
        ? 'px-2 py-2 rounded-lg bg-rose-100 text-rose-700 text-xs font-black min-w-[52px] text-center shrink-0'
        : 'px-2 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold min-w-[52px] text-center shrink-0';
    }

    const touched = State._memFormTouched || new Set();
    const fieldMap = [
      { key: 'nat', sels: natSel === 'OTHER' ? ['#memNationality', '#memNationalityCustom'] : ['#memNationality'], focusSel: natSel === 'OTHER' ? '#memNationalityCustom' : '#memNationality', hasVal: Boolean(nat) },
      { key: 'name', sels: ['#memName'], focusSel: '#memName', hasVal: Boolean(name) },
      { key: 'idCard', sels: ['#memIdCard'], focusSel: '#memIdCard', hasVal: Boolean(idCard) },
      { key: 'gender', sels: ['#memGender'], focusSel: '#memGender', hasVal: Boolean(gender) },
      { key: 'birthday', sels: ['#memBirthYear', '#memBirthMonth', '#memBirthDay'], focusSel: '#memBirthYear', hasVal: Boolean($('#memBirthYear')?.value || $('#memBirthMonth')?.value || $('#memBirthDay')?.value) },
      { key: 'phone', sels: ['#memPhone'], focusSel: '#memPhone', hasVal: Boolean(phone) },
      { key: 'email', sels: ['#memEmail'], focusSel: '#memEmail', hasVal: Boolean(email) },
      { key: 'diet', sels: ['#memDiet'], focusSel: '#memDiet', hasVal: Boolean(diet) },
      { key: 'emergName', sels: ['#memEmergName'], focusSel: '#memEmergName', hasVal: Boolean(emergName) },
      { key: 'emergPhone', sels: ['#memEmergPhone'], focusSel: '#memEmergPhone', hasVal: Boolean(emergPhone) },
      { key: 'password', sels: ['#memPass'], focusSel: '#memPass', hasVal: Boolean(rawPw) }
    ];

    if ($('#memNationalityCustom') && natSel !== 'OTHER') {
      $('#memNationalityCustom').classList.remove('input-valid', 'input-invalid');
    }

    fieldMap.forEach(({ key, sels, hasVal }) => {
      const err = checks[key] || '';
      const isOptionalBlankPw = (key === 'password' && isEdit && !rawPw);
      const shouldShow = !isOptionalBlankPw && (showAllErrors || hasVal || touched.has(key));
      sels.forEach((sel) => {
        const el = $(sel);
        if (!el) return;
        el.classList.remove('input-valid', 'input-invalid');
        if (shouldShow) el.classList.add(err ? 'input-invalid' : 'input-valid');
      });
      const errEl = document.querySelector(`#memberProfileForm [data-mem-err="${key}"]`);
      if (errEl) {
        if (shouldShow && err) {
          errEl.textContent = err;
          errEl.classList.remove('hidden');
        } else {
          errEl.textContent = '';
          errEl.classList.add('hidden');
        }
      }
    });

    const firstHit = fieldMap.find((f) => Boolean(checks[f.key]));
    const errList = fieldMap.map((f) => checks[f.key]).filter(Boolean);
    const isValid = errList.length === 0;
    const summaryEl = $('#memProfileErrSummary');
    if (summaryEl) {
      if (showAllErrors && !isValid) {
        summaryEl.textContent = `⚠️ 尚有 ${errList.length} 個欄位未通過檢核：${firstHit ? checks[firstHit.key] : errList[0]}`;
        summaryEl.classList.remove('hidden');
      } else {
        summaryEl.textContent = '';
        summaryEl.classList.add('hidden');
      }
    }

    return {
      isValid,
      checks,
      age: baseRes.age,
      normalized: baseRes.normalized,
      rawPw,
      isEdit,
      firstKey: firstHit ? firstHit.key : '',
      firstErr: firstHit ? checks[firstHit.key] : '',
      firstInvalidSel: firstHit ? firstHit.focusSel : ''
    };
  }

  function openMemberModal(mode = 'login') {
    const modal = $('#memberModal');
    if (!modal) return;
    const mem = State.currentMember;
    const isProfile = mode === 'profile' || Boolean(mem);
    const isReg = !isProfile && mode === 'register';
    $('#memberModalTabs').classList.toggle('hidden', isProfile);
    $('#memberLoginForm').classList.toggle('hidden', isProfile || isReg);
    $('#memberProfileForm').classList.toggle('hidden', !isProfile && !isReg);
    $('#memberSnapshotNotice').classList.toggle('hidden', !isProfile);
    $('#btnMemberLogout').classList.toggle('hidden', !isProfile);

    // 每次開窗預設恢復密碼遮蔽狀態
    [
      ['#memLoginPass', '#btnToggleMemLoginPass'],
      ['#memPass', '#btnToggleMemPass']
    ].forEach(([inpSel, btnSel]) => {
      const inp = $(inpSel);
      const btn = $(btnSel);
      if (inp) inp.classList.add('masked-pin-input');
      if (btn) btn.textContent = '👁️ 顯示';
    });

    if (!isProfile) {
      $('#btnMemberTabLogin').className = `py-2 rounded-xl font-black ${!isReg ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`;
      $('#btnMemberTabRegister').className = `py-2 rounded-xl font-black ${isReg ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`;
    }

    State._memFormTouched = new Set();
    const setMemNat = (rawNat) => {
      const nat = String(rawNat || 'TWN').trim().toUpperCase() || 'TWN';
      const natSel = $('#memNationality');
      const natCustom = $('#memNationalityCustom');
      if (!natSel) return;
      const hasOpt = Array.from(natSel.options).some((o) => o.value === nat);
      if (hasOpt) {
        natSel.value = nat;
        if (natCustom) { natCustom.classList.add('hidden'); natCustom.value = ''; }
      } else {
        natSel.value = 'OTHER';
        if (natCustom) { natCustom.classList.remove('hidden'); natCustom.value = nat; }
      }
    };

    if (isProfile && mem) {
      setMemNat(mem.nationality || 'TWN');
      $('#memName').value = mem.name || '';
      $('#memIdCard').value = String(mem.idCard || '').toUpperCase();
      $('#memIdCard').readOnly = true;
      $('#memGender').value = mem.gender || '';
      setDobDropdowns('mem', mem.birthday || '');
      $('#memPhone').value = mem.phone || '';
      $('#memEmail').value = mem.email || '';
      if ($('#memDiet')) $('#memDiet').value = C.normalizeDietValue(mem.diet) || '';
      $('#memEmergName').value = mem.emergencyName || '';
      $('#memEmergPhone').value = mem.emergencyPhone || '';
      $('#memPass').value = '';
      $('#memPassLabel').textContent = '修改密碼（留空維持原密碼）';
      $('#btnMemberSave').textContent = '💾 儲存會員資料（不影響已報賽事）';
      validateMemberProfileForm({ showAllErrors: true });
    } else if (isReg) {
      $('#memberProfileForm').reset();
      setMemNat('TWN');
      if ($('#memDiet')) $('#memDiet').value = '';
      $('#memIdCard').readOnly = false;
      setDobDropdowns('mem', '');
      $('#memPassLabel').textContent = '設定會員密碼 *';
      $('#btnMemberSave').textContent = '💾 完成註冊並登入';
      validateMemberProfileForm({ showAllErrors: false });
    } else {
      $('#memLoginId').value = '';
      $('#memLoginPass').value = '';
    }
    modal.classList.remove('hidden');
  }

  function logoutMember() {
    State.currentMember = null;
    if (State._verifiedMemberMap) State._verifiedMemberMap.clear();
    if (State._memberCloudSyncedKeys) State._memberCloudSyncedKeys.clear();
    State._regShowFormDespiteDup = '';
    try { sessionStorage.removeItem('TUR_MEMBER_SESSION'); } catch (_) {}
    setMemberLockState('reg', false);
    setMemberLockState('m', false);
    if ($('#memberModal')) $('#memberModal').classList.add('hidden');
    renderNavAndHeader();
    renderMemberRegBars();
    toast('🚪 已登出會員帳號，表單已恢復手動填寫模式', 'info');
  }

  /* --------------------------------------------------------------------------
   * View C4: 🏃 選手專區（自助寫卡報到 / 查詢晶片 / 棄賽回報 DNF / 申請降組）
   * -------------------------------------------------------------------------- */
  function setTimingEntryMode(mode) {
    State.timingEntryMode = 'staff';
    if ($('#opInlineLoginCard')) $('#opInlineLoginCard').classList.remove('hidden');
    saveNavState();
  }

  function setSelfServiceTab(tab) {
    State.selfServiceTab = ['write', 'query', 'dnf', 'downgrade', 'rawchip'].includes(tab) ? tab : 'write';
    // 單行 5 格精簡頁籤按鈕
    $$('[data-self-tab]').forEach((b) => {
      const act = b.dataset.selfTab === State.selfServiceTab;
      const actCls = b.dataset.selfTab === 'downgrade'
        ? 'bg-purple-700 text-white shadow'
        : (b.dataset.selfTab === 'dnf'
          ? 'bg-rose-600 text-white shadow'
          : (b.dataset.selfTab === 'rawchip' ? 'bg-sky-600 text-white shadow' : 'bg-emerald-600 text-white shadow'));
      b.className = `py-1.5 px-1 rounded-xl font-black text-[11px] sm:text-sm transition whitespace-nowrap ${act ? actCls : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`;
    });
    if ($('#selfTabWrite')) $('#selfTabWrite').classList.toggle('hidden', State.selfServiceTab !== 'write');
    if ($('#selfTabQuery')) $('#selfTabQuery').classList.toggle('hidden', State.selfServiceTab !== 'query');
    if ($('#selfTabDnf')) $('#selfTabDnf').classList.toggle('hidden', State.selfServiceTab !== 'dnf');
    if ($('#selfTabDowngrade')) $('#selfTabDowngrade').classList.toggle('hidden', State.selfServiceTab !== 'downgrade');
    if ($('#selfTabRawChip')) $('#selfTabRawChip').classList.toggle('hidden', State.selfServiceTab !== 'rawchip');
    if ($('#runnerChipEventWrap')) $('#runnerChipEventWrap').classList.toggle('hidden', State.selfServiceTab === 'downgrade' || State.selfServiceTab === 'rawchip');
    if (State.selfServiceTab === 'downgrade') renderSelfDowngradeTab();
    if (State.selfServiceTab === 'rawchip' && $('#btnSelfRawFillMember')) {
      $('#btnSelfRawFillMember').classList.toggle('hidden', !State.currentMember);
    }
    saveNavState();
    if (State.activeView === 'runner-zone') {
      armAutoNfcForCurrentContext({ fromUserGesture: true });
    }
  }

  /* ---- 純晶片讀寫工具（僅讀寫卡片內姓名＋身分證字號；不報到、不寫入任何資料庫或雲端） ---- */
  async function runSelfRawChipWrite(sim = false) {
    const name = ($('#selfRawChipName')?.value || '').trim();
    const idCard = ($('#selfRawChipId')?.value || '').trim().toUpperCase();
    const box = $('#selfRawChipResult');
    if (!name || !idCard) return toast('請輸入姓名與身分證字號', 'warn');
    if (!C.isValidIdCard10(idCard)) return toast('身分證字號須為 10 碼大寫英數字', 'error');

    let uidVal = '';
    try {
      if (sim) {
        const res = await C.NFC.mockWriteChip({ name, idNumber: idCard, bib: '' });
        uidVal = C.normalizeChipUid(res?.nfcUid || '');
        State._lastSimRawChip = { name, idNumber: idCard, nfcUid: uidVal };
      } else {
        if (!('NDEFReader' in window)) {
          return toast('此裝置不支援 Web NFC，請使用 Android Chrome 或點「🧪 模擬寫入」測試', 'warn');
        }
        setNfcBtnSensing('#btnSelfRawWrite', true, '📡 請感應晶片');
        showSelfSenseBanner(box, {
          mode: 'waiting',
          sub: `純寫入模式（不報到）｜${name}（${idCard}）請將晶片緊貼手機背面感應區`,
          allowCancel: true
        });
        const res = await C.NFC.writeChip({ name, idNumber: idCard, bib: '' });
        uidVal = C.normalizeChipUid(res?.nfcUid || '');
      }
      Feedback.success();
      if (box) {
        box.className = 'p-3.5 rounded-xl border-2 border-emerald-500 bg-emerald-50 text-emerald-950 space-y-1';
        box.innerHTML = `
          <div class="font-black text-sm text-emerald-800">✅ 晶片寫入完成！（未辦理報到）</div>
          <div class="text-xs">寫入姓名：<b>${C.escapeHtml(name)}</b></div>
          <div class="text-xs">寫入身分證：<b class="mono">${C.escapeHtml(idCard)}</b></div>
          ${uidVal ? `<div class="text-[11px] text-slate-600 mono">晶片 UID：${C.escapeHtml(uidVal)}</div>` : ''}
          <div class="text-[11px] text-emerald-700 font-bold">ℹ️ 僅寫入卡片本身，未異動任何活動報到與資料庫紀錄。</div>`;
        box.classList.remove('hidden');
      }
      toast(`✅ 已寫入晶片（${name}｜不報到）`, 'success');
    } catch (err) {
      const isCancelled = /取消|abort/i.test(String(err?.message || ''));
      if (isCancelled) {
        if (box) box.classList.add('hidden');
        return toast('已取消晶片寫入', 'info');
      }
      Feedback.error();
      if (box) {
        box.className = 'p-3.5 rounded-xl border-2 border-rose-500 bg-rose-50 text-rose-900 font-black text-center text-xs';
        box.textContent = `❌ NFC 寫入失敗：${err.message}`;
        box.classList.remove('hidden');
      }
      toast(`NFC 寫入失敗：${err.message}`, 'error');
    } finally {
      setNfcBtnSensing('#btnSelfRawWrite', false);
    }
  }

  async function runSelfRawChipRead(sim = false) {
    const box = $('#selfRawChipResult');
    let parsedName = '';
    let parsedId = '';
    let rawUid = '';
    let rawText = '';
    try {
      if (sim) {
        const last = State._lastSimRawChip || { name: State.currentMember?.name || '示範跑者', idNumber: State.currentMember?.idCard || 'A123456789', nfcUid: '04:A1:B2:88' };
        parsedName = last.name;
        parsedId = last.idNumber;
        rawUid = last.nfcUid;
        rawText = `${last.name}|${last.idNumber}`;
      } else {
        if (!('NDEFReader' in window)) {
          return toast('此裝置不支援 Web NFC，請使用 Android Chrome 或點「🧪 模擬讀取」測試', 'warn');
        }
        setNfcBtnSensing('#btnSelfRawRead', true, '📡 請感應晶片');
        showSelfSenseBanner(box, {
          mode: 'waiting',
          sub: '純讀取模式｜請將晶片緊貼手機背面感應區檢視卡內資料',
          allowCancel: true
        });
        toast('📡 請將晶片緊貼手機背面感應區…', 'info');
        const tag = await C.NFC.readSingleTag();
        rawUid = C.normalizeChipUid(tag?.nfcUid || '');
        parsedName = String(tag?.parsed?.name || '').trim();
        parsedId = String(tag?.parsed?.idNumber || '').trim().toUpperCase();
        rawText = String(tag?.raw || '').trim();
      }
      Feedback.success();
      if (box) {
        const hasInfo = Boolean(parsedName || parsedId);
        box.className = `p-3.5 rounded-xl border-2 ${hasInfo ? 'border-sky-500 bg-sky-50 text-sky-950' : 'border-amber-400 bg-amber-50 text-amber-950'} space-y-1`;
        box.innerHTML = hasInfo
          ? `
            <div class="font-black text-sm text-sky-900">🔍 晶片讀取成功！（純檢視・未報到）</div>
            <div class="text-xs">卡內姓名：<b class="text-sm text-slate-900">${C.escapeHtml(parsedName || '（未寫入）')}</b></div>
            <div class="text-xs">卡內身分證：<b class="mono text-sm text-slate-900">${C.escapeHtml(parsedId || '（未寫入）')}</b></div>
            <div class="text-[11px] text-slate-600 mono">硬體 UID：${C.escapeHtml(rawUid || '（未回傳）')}</div>`
          : `
            <div class="font-black text-sm text-amber-900">ℹ️ 感應到晶片，但卡內尚無姓名／身分證資料</div>
            <div class="text-[11px] text-slate-700 mono">硬體 UID：${C.escapeHtml(rawUid || '（未回傳）')}</div>
            ${rawText ? `<div class="text-[11px] text-slate-600 break-all">原始內容：${C.escapeHtml(rawText)}</div>` : '<div class="text-[11px] text-slate-600">此卡目前為空白卡片，可直接使用上方寫入功能寫入資料。</div>'}`;
        box.classList.remove('hidden');
      }
      toast(parsedName || parsedId ? `🔍 讀取成功：${parsedName || ''} ${parsedId || ''}` : 'ℹ️ 已感應卡片（卡內尚無個人資料）', 'info');
    } catch (err) {
      const isCancelled = /取消|abort/i.test(String(err?.message || ''));
      if (isCancelled) {
        if (box) box.classList.add('hidden');
        return toast('已取消晶片讀取', 'info');
      }
      Feedback.error();
      if (box) {
        box.className = 'p-3.5 rounded-xl border-2 border-rose-500 bg-rose-50 text-rose-900 font-black text-center text-xs';
        box.textContent = `❌ NFC 讀取失敗：${err.message}`;
        box.classList.remove('hidden');
      }
      toast(`NFC 讀取失敗：${err.message}`, 'error');
    } finally {
      setNfcBtnSensing('#btnSelfRawRead', false);
    }
  }

  function getRunnerZoneEventId() {
    return $('#runnerZoneEventSelect')?.value || State.opEventId || '';
  }

  function renderRunnerZone() {
    updateNetworkBadge();
    const chipEvs = getChipReadyEvents();
    const sel = $('#runnerZoneEventSelect');
    if (sel) {
      const prev = sel.value || State.opEventId;
      sel.innerHTML = chipEvs.map((e) => `<option value="${e.eventId}">${C.escapeHtml(C.formatChipEventOptionLabel(e))}</option>`).join('')
        || '<option value="">目前無已配號可作業場次</option>';
      if (prev && chipEvs.some((e) => e.eventId === prev)) sel.value = prev;
      State.opEventId = sel.value || '';
    }
    const warBtn = $('#btnRunnerWarRoom');
    if (warBtn) warBtn.disabled = false;
    setSelfServiceTab(State.selfServiceTab || 'write');
  }

  function renderSelfDowngradeTab() {
    const sel = $('#selfDgEventSelect');
    const ruleBox = $('#selfDgRuleBanner');
    const offlineWarn = $('#selfDgOfflineWarn');
    const verifyBox = $('#selfDgVerifyBox');
    const runnerCard = $('#selfDgRunnerCard');
    const resBox = $('#selfDgResult');
    if (!sel || !ruleBox) return;

    const isCloud = isCloudSyncEnabled();
    if (offlineWarn) offlineWarn.classList.toggle('hidden', isCloud);

    // 依雙軌開關與當前時間動態篩選目前「實際開放」自助降組之活動（未開放者自動隱藏）
    const openDgEvents = State.events
      .filter((e) => {
        if (!e || String(e.status || '').toLowerCase() === 'finished') return false;
        const evalNow = C.evaluateDowngradeType(e);
        return Boolean(evalNow.isAllowedNow);
      })
      .sort((a, b) => String(a.raceStart || '9999').localeCompare(String(b.raceStart || '9999')));

    const prevEvId = sel.value || State.selfDgEventId;
    if (!openDgEvents.length) {
      sel.innerHTML = '<option value="">目前無符合當前時段開放自助降組之賽事</option>';
      State.selfDgEventId = '';
      State.selfDgVerified = null;
      ruleBox.className = 'p-3 rounded-xl border bg-slate-50 border-slate-200 text-xs';
      ruleBox.innerHTML = '<div class="font-bold text-slate-600">目前沒有於此時段開放線上自助申請降組的活動（可能未開放或已逾賽前降組期限）。如需協助請聯繫該賽事承辦單位。</div>';
      if (verifyBox) verifyBox.classList.add('hidden');
      if (runnerCard) runnerCard.classList.add('hidden');
      return;
    }

    sel.innerHTML = openDgEvents.map((e) => {
      const dl = C.evaluateDowngradeType(e);
      const tag = dl.downgradeType === 'pre_race' ? '🟢 賽前計名次' : '🟡 賽中／逾期不計名次';
      return `<option value="${e.eventId}">${C.escapeHtml(e.nameZh)}（${C.escapeHtml(String(e.raceStart || '').slice(0, 10) || '日期待定')}｜${tag}）</option>`;
    }).join('');
    if (prevEvId && openDgEvents.some((e) => e.eventId === prevEvId)) sel.value = prevEvId;
    State.selfDgEventId = sel.value;

    const ev = openDgEvents.find((e) => e.eventId === State.selfDgEventId) || openDgEvents[0];
    const evalInfo = C.evaluateDowngradeType(ev);
    const isPre = evalInfo.downgradeType === 'pre_race';
    const deadlineHint = evalInfo.allowPreRaceDowngrade && evalInfo.deadlineDateStr
      ? `（賽前計名次截止：${evalInfo.deadlineDateStr}）`
      : '';
    ruleBox.className = `px-2.5 py-1.5 rounded-lg border text-[11px] font-bold ${isPre ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-amber-50 border-amber-300 text-amber-950'}`;
    ruleBox.innerHTML = `${C.escapeHtml(evalInfo.badgeText)}${C.escapeHtml(deadlineHint)} · 姓名＋身分證認證即可辦理（免感應晶片）`;
    if (verifyBox) verifyBox.classList.remove('hidden');

    if (!State.selfDgVerified || State.selfDgVerified.event?.eventId !== ev.eventId) {
      State.selfDgVerified = null;
      if (runnerCard) runnerCard.classList.add('hidden');
    }
    if (resBox && !State.selfDgVerified) resBox.classList.add('hidden');
  }

  async function verifySelfDowngradeRunner() {
    const evId = $('#selfDgEventSelect')?.value || State.selfDgEventId;
    const ev = State.events.find((e) => e.eventId === evId);
    const name = ($('#selfDgName')?.value || '').trim();
    const idCard = ($('#selfDgId')?.value || '').trim().toUpperCase();
    const runnerCard = $('#selfDgRunnerCard');
    const summaryEl = $('#selfDgRunnerSummary');
    const targetSel = $('#selfDgTargetCatSelect');
    const resBox = $('#selfDgResult');
    if (resBox) resBox.classList.add('hidden');
    if (runnerCard) runnerCard.classList.add('hidden');
    State.selfDgVerified = null;

    if (!ev) return toast('請先選擇開放降組之活動', 'warn');
    if (!name || !idCard) return toast('請輸入姓名與身分證字號', 'warn');
    if (!C.isValidIdCard10(idCard)) return toast('身分證字號須為 10 碼大寫英數字', 'error');

    let target = State.participants.find((p) =>
      p.eventId === ev.eventId &&
      String(p.payStatus || '').toUpperCase() !== 'CANCELLED' &&
      String(p.idCard || '').trim().toUpperCase() === idCard &&
      String(p.name || '').trim() === name
    );
    if (!target && isCloudSyncEnabled()) {
      try {
        const res = await C.gasPost(State.gasUrl, { action: 'verifySelfRunner', eventId: ev.eventId, idCard, name, requireName: true }, { timeoutMs: 18000 });
        if (res && res.ok && res.participant) {
          if (res.selfToken) State.selfToken = String(res.selfToken);
          mergeVerifiedParticipants([res.participant]);
          target = State.participants.find((p) => p.participantId === res.participant.participantId);
        }
      } catch (_) {}
    }
    if (!target) {
      Feedback.error();
      if (resBox) {
        resBox.className = 'p-3.5 rounded-xl border-2 border-rose-400 bg-rose-50 text-rose-900 font-bold text-xs';
        resBox.innerHTML = '❌ 查無符合「姓名 ＋ 身分證字號」之本場報名資料，請核對後再試。';
        resBox.classList.remove('hidden');
      }
      return;
    }

    if (String(target.payStatus || '').toUpperCase() !== 'PAID') {
      Feedback.warn();
      if (resBox) {
        resBox.className = 'p-3.5 rounded-xl border-2 border-amber-400 bg-amber-50 text-amber-950 text-xs space-y-2';
        resBox.innerHTML = `
          <div class="font-black text-sm">💡 您尚未完成繳費入帳（目前狀態：${C.escapeHtml(target.payStatus || '待繳費')}）</div>
          <div>尚未繳費鎖定前，請直接前往「報名查詢與修改」自行修改報名組別，無須使用降組申請！</div>
          <button type="button" id="btnSelfDgGoLookup" class="px-3.5 py-1.5 rounded-lg bg-slate-900 text-amber-300 font-black">🔍 查詢與修改</button>`;
        resBox.classList.remove('hidden');
        if ($('#btnSelfDgGoLookup')) $('#btnSelfDgGoLookup').onclick = () => switchView('public-lookup');
      }
      return;
    }

    const curCat = State.categories.find((c) => String(c.catId || '').trim() === String(target.catId || '').trim());
    if (!curCat) return toast('查無目前組別設定，請洽主辦單位', 'error');
    const targetCats = C.getDowngradeTargetCategories(ev, curCat, State.categories);
    const evalInfo = C.evaluateDowngradeType(ev);
    const prevDg = C.getParticipantDowngrade(target);
    const isLap = String(ev.raceType || '').toLowerCase() === 'lap_timed';
    const curEffDist = C.getEffectiveCategoryDistanceKm(curCat);

    if (!targetCats.length) {
      Feedback.warn();
      if (resBox) {
        if (!isLap && curEffDist <= 0) {
          resBox.className = 'p-3.5 rounded-xl border-2 border-rose-400 bg-rose-50 text-rose-950 text-xs space-y-1';
          resBox.innerHTML = `
            <div class="font-black text-sm">⚠️ 組別距離設定異常（${C.escapeHtml(curCat.name)} 目前距離為 0 km）</div>
            <div>系統無法比對可降組之較短組別，請聯繫活動承辦單位修正組別距離設定。</div>`;
        } else {
          resBox.className = 'p-3.5 rounded-xl border-2 border-amber-400 bg-amber-50 text-amber-950 text-xs space-y-1';
          resBox.innerHTML = `
            <div class="font-black text-sm">ℹ️ 您目前已在最短距離／最短時數組別（${C.escapeHtml(curCat.name)}）</div>
            <div>本活動無更短組別可供降組；系統禁止升組或換回原組。如有特殊需求請聯繫承辦單位。</div>`;
        }
        resBox.classList.remove('hidden');
      }
      return;
    }

    State.selfDgVerified = { participant: target, event: ev, currentCat: curCat, targetCats, evalInfo };
    const curSpec = isLap ? `${curCat.timeLimitHours || 0}H 限時` : `${C.formatDistanceKm(curEffDist)} km`;
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-1.5">
          <span class="font-black text-xs sm:text-sm text-slate-900">✅ ${C.escapeHtml(target.name)} <span class="text-slate-600 font-bold">(${C.escapeHtml(curCat.name)} · ${curSpec})</span></span>
          <span class="px-2 py-0.5 rounded bg-slate-900 text-amber-300 mono font-black text-xs">${C.escapeHtml(target.bibNumber || '待配號')}</span>
        </div>
        ${prevDg.isDowngraded ? `<div class="text-[11px] text-purple-800 font-bold">原「${C.escapeHtml(prevDg.originalCategory)}」→「${C.escapeHtml(curCat.name)}」</div>` : ''}`;
    }
    if (targetSel) {
      targetSel.innerHTML = targetCats.map((c) => {
        const spec = isLap ? `${c.timeLimitHours || 0}H 限時` : `${C.formatDistanceKm(C.getEffectiveCategoryDistanceKm(c))} km（限時 ${c.timeLimitHours || '-'}H）`;
        return `<option value="${c.catId}">⬇️ ${C.escapeHtml(c.name)} — ${spec}</option>`;
      }).join('');
    }
    if ($('#selfDgNotes')) $('#selfDgNotes').value = '';
    if (runnerCard) {
      runnerCard.classList.remove('hidden');
      try { runnerCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
    }
  }

  function openSelfDowngradeConfirmModal() {
    if (!isCloudSyncEnabled()) {
      return toast('📴 單機離線模式無法自助降組，請切換至雲端連線模式後再申請', 'error');
    }
    const ctx = State.selfDgVerified;
    if (!ctx) return toast('請先驗證身分', 'warn');
    const targetCatId = $('#selfDgTargetCatSelect')?.value || '';
    const nextCat = ctx.targetCats.find((c) => c.catId === targetCatId);
    if (!nextCat) return toast('請選擇目標降組組別', 'error');
    const notes = ($('#selfDgNotes')?.value || '').trim();
    const isPre = ctx.evalInfo.downgradeType === 'pre_race';
    const isLap = String(ctx.event?.raceType || '').toLowerCase() === 'lap_timed';
    const nextRouteText = (!isLap && C.formatCategoryCpRouteText)
      ? C.formatCategoryCpRouteText(nextCat, State.stations, { includeCheckin: false })
      : '';
    $('#selfDgConfirmBody').innerHTML = `
      <div>活動名稱：<b>${C.escapeHtml(ctx.event.nameZh)}</b></div>
      <div>選手姓名：<b>${C.escapeHtml(ctx.participant.name)}</b>（號碼布 <b class="mono">${C.escapeHtml(ctx.participant.bibNumber || '待配號')}</b>）</div>
      <div>組別變更：<span class="line-through text-slate-500">${C.escapeHtml(ctx.currentCat.name)}</span> → <b class="text-purple-800 text-sm">${C.escapeHtml(nextCat.name)}</b></div>
      ${nextRouteText ? `<div class="p-2 rounded-lg bg-sky-50 border border-sky-200 text-sky-950 text-[11px]"><div class="font-black text-sky-900">📍 降組後 CP 管制路線（一律按「${C.escapeHtml(nextCat.name)}」管制）：</div><div class="mono font-bold mt-0.5">${C.escapeHtml(nextRouteText)}</div></div>` : ''}
      <div class="p-2 rounded-lg font-bold ${isPre ? 'bg-emerald-50 text-emerald-900 border border-emerald-300' : 'bg-amber-50 text-amber-950 border border-amber-300'}">${C.escapeHtml(ctx.evalInfo.badgeText)}</div>
      ${notes ? `<div>備註說明：${C.escapeHtml(notes)}</div>` : ''}`;
    $('#selfDgConfirmModal')?.classList.remove('hidden');
  }

  async function submitSelfDowngrade() {
    if (!isCloudSyncEnabled()) {
      $('#selfDgConfirmModal')?.classList.add('hidden');
      return toast('📴 自助申請降組須連線雲端模式，請確認網路與 GAS 設定', 'error');
    }
    const ctx = State.selfDgVerified;
    if (!ctx) return;
    const targetCatId = $('#selfDgTargetCatSelect')?.value || '';
    const nextCat = ctx.targetCats.find((c) => c.catId === targetCatId);
    if (!nextCat) return toast('請選擇目標降組組別', 'error');
    const notes = ($('#selfDgNotes')?.value || '').trim();
    const btn = $('#btnSubmitSelfDgConfirm');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ 送出處理中…'; }
    try {
      const res = await C.gasPost(State.gasUrl, {
        action: 'applySelfDowngrade',
        eventId: ctx.event.eventId,
        idCard: ctx.participant.idCard,
        name: ctx.participant.name,
        targetCatId: nextCat.catId,
        notes
      }, { timeoutMs: 25000 });
      if (!res || !res.ok) throw new Error(res?.error || '雲端降組處理失敗');
      const updated = res.participant;
      if (updated && updated.participantId) {
        const localP = State.participants.find((x) => x.participantId === updated.participantId);
        if (localP) {
          localP.catId = updated.catId;
          localP.remark = updated.remark;
          localP.customFieldsJson = updated.customFieldsJson;
          await C.TurDB.put('participants', localP);
        }
      }
      const recLogs = Array.isArray(res.reconciledLogs?.updatedLogs) ? res.reconciledLogs.updatedLogs : [];
      for (const rl of recLogs) {
        const idx = State.timingLogs.findIndex((x) => x && x.logId === rl.logId);
        if (idx >= 0) State.timingLogs[idx] = { ...State.timingLogs[idx], ...rl };
        else State.timingLogs.push(rl);
        try { await C.TurDB.put('timingLogs', idx >= 0 ? State.timingLogs[idx] : rl); } catch (_) {}
      }
      rebuildIndices(ctx.event.eventId);
      $('#selfDgConfirmModal')?.classList.add('hidden');
      $('#selfDgRunnerCard')?.classList.add('hidden');
      State.selfDgVerified = null;
      const dg = res.downgrade || {};
      const isPre = dg.downgradeType === 'pre_race';
      const routeDisp = res.newCatRouteText || (String(ctx.event?.raceType || '').toLowerCase() !== 'lap_timed' && C.formatCategoryCpRouteText ? C.formatCategoryCpRouteText(nextCat, State.stations, { includeCheckin: false }) : '');
      const recSummary = (res.reconciledLogs && (res.reconciledLogs.restoredCount > 0 || res.reconciledLogs.archivedCount > 0))
        ? `<div class="text-[11px] text-purple-900 font-bold">🔄 已依降組組別重算既有 CP 紀錄（恢復有效 ${res.reconciledLogs.restoredCount || 0} 筆／封存原組站點 ${res.reconciledLogs.archivedCount || 0} 筆）</div>`
        : '';
      const resBox = $('#selfDgResult');
      if (resBox) {
        resBox.className = 'p-4 rounded-xl border-2 border-emerald-500 bg-emerald-50 text-emerald-950 space-y-1.5 text-xs';
        resBox.innerHTML = `
          <div class="font-black text-base text-emerald-800">✅ 已完成自助降組申請！</div>
          <div>選手：<b>${C.escapeHtml(ctx.participant.name)}</b>（保留原號碼布 <b class="mono">${C.escapeHtml(ctx.participant.bibNumber || '待配號')}</b>）</div>
          <div>組別變更：<b>${C.escapeHtml(ctx.currentCat.name)}</b> → <b class="text-purple-800">${C.escapeHtml(nextCat.name)}</b></div>
          ${routeDisp ? `<div>CP 管制路線：<b class="mono text-sky-900">${C.escapeHtml(routeDisp)}</b>（一律按降組組別管制）</div>` : ''}
          <div>名次判定：<b>${isPre ? '🟢 賽前降組（列入目標組別總名次與分組名次計算）' : '🟡 逾期／賽中降組（不計名次，仍按降組組別管制 CP 並核發鼓勵完成證書）'}</b></div>
          ${recSummary}
          <div class="text-[11px] text-emerald-800">${res.emailSent ? '📧 已自動寄發降組通知信給本場活動承辦人。' : '📋 資料庫已即時更新，承辦人可於後台檢視。'}</div>`;
        resBox.classList.remove('hidden');
      }
      Feedback.success();
      toast(`✅ 已完成降組：${ctx.currentCat.name} → ${nextCat.name}`, 'success');
    } catch (err) {
      Feedback.error();
      toast(`降組申請失敗：${err.message}`, 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ 確認送出降組申請'; }
    }
  }

  function setNfcBtnSensing(btnSel, active, activeHtml = '') {
    const el = typeof btnSel === 'string' ? $(btnSel) : btnSel;
    if (!el) return;
    if (active) {
      if (!el.dataset.idleHtml) el.dataset.idleHtml = el.innerHTML;
      el.classList.add('nfc-btn-active');
      if (activeHtml) el.innerHTML = activeHtml;
    } else {
      el.classList.remove('nfc-btn-active');
      if (el.dataset.idleHtml) el.innerHTML = el.dataset.idleHtml;
    }
  }

  function showSelfSenseBanner(boxEl, { mode = 'waiting', sub = '', allowCancel = false } = {}) {
    if (!boxEl) return;
    boxEl.classList.remove('hidden');
    if (mode === 'verifying') {
      boxEl.className = 'p-4 rounded-xl bg-amber-50 border-2 border-amber-400 text-center text-amber-950 space-y-1 shadow-sm';
      boxEl.innerHTML = `
        <div class="text-lg sm:text-xl font-black">⏳ 正在驗證報名資料…</div>
        ${sub ? `<div class="text-xs font-bold text-amber-800">${C.escapeHtml(sub)}</div>` : ''}`;
      return;
    }
    // 比照站點執勤 #senseResultBanner：綠底粗框黑大字「📡 請感應晶片」
    boxEl.className = 'p-4 sm:p-5 rounded-xl bg-emerald-200 border-4 border-emerald-600 text-center text-black shadow-lg space-y-1.5';
    boxEl.innerHTML = `
      <div class="text-2xl sm:text-3xl font-black text-black">📡 請感應晶片</div>
      ${sub ? `<div class="text-xs sm:text-sm font-black text-emerald-950">${C.escapeHtml(sub)}</div>` : ''}
      ${allowCancel ? '<div class="pt-1"><button type="button" data-cancel-self-nfc="1" class="px-3 py-1 rounded-lg bg-slate-900/85 hover:bg-slate-900 text-white text-xs font-black">✕ 取消感應</button></div>' : ''}`;
    const cancelBtn = boxEl.querySelector('[data-cancel-self-nfc]');
    if (cancelBtn) {
      cancelBtn.onclick = () => {
        if (C.NFC?.cancelActiveOperation) C.NFC.cancelActiveOperation();
      };
    }
  }

  function resetSelfWriteVerified() {
    State.selfWriteVerified = null;
    if ($('#selfWriteVerifiedBox')) $('#selfWriteVerifiedBox').classList.add('hidden');
  }

  async function verifySelfWriteRunner() {
    const evId = getRunnerZoneEventId();
    const box = $('#selfWriteResult');
    const vBox = $('#selfWriteVerifiedBox');
    const vInfo = $('#selfWriteVerifiedInfo');
    if (!evId) return toast('請先選擇場次', 'warn');
    const name = ($('#selfWriteName')?.value || '').trim();
    const idCard = ($('#selfWriteId')?.value || '').trim().toUpperCase();
    if (!name || !idCard) return toast('請輸入姓名與身分證字號', 'warn');
    if (!C.isValidIdCard10(idCard)) return toast('身分證字號須為 10 碼大寫英數字', 'error');

    const vBtn = $('#btnSelfWriteVerify');
    const origTxt = vBtn ? vBtn.textContent : '🔍 驗證報名資料';
    resetSelfWriteVerified();

    // 極速路徑：若本機已有該選手完整資料（已繳費），0ms 秒開靠卡按鈕，背景靜默換發 selfToken！
    const localTarget = State.participants.find((p) =>
      p.eventId === evId &&
      String(p.payStatus || '').toUpperCase() === 'PAID' &&
      String(p.idCard || '').trim().toUpperCase() === idCard &&
      String(p.name || '').trim() === name
    );

    const presentVerified = (target, runnerSelfToken = '', tokenPromise = null) => {
      State.selfWriteVerified = { eventId: evId, participant: target, selfToken: runnerSelfToken, tokenPromise };
      if (box) box.classList.add('hidden');
      const cat = State.categories.find((c) => c.catId === target.catId);
      const isAlreadyChk = String(target.checkinStatus || '').toLowerCase() === 'checked_in';
      if (vInfo) {
        vInfo.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <span class="font-black text-xs sm:text-sm text-emerald-950">✅ ${C.escapeHtml(target.name)} <span class="text-slate-600 font-bold">(${C.escapeHtml(cat?.name || '-')})</span></span>
            <span class="flex items-center gap-1.5">
              <span class="px-2 py-0.5 rounded bg-slate-900 text-amber-300 mono font-black text-xs">${C.escapeHtml(target.bibNumber || '待配號')}</span>
              <span class="text-[11px] font-bold ${isAlreadyChk ? 'text-emerald-700' : 'text-amber-700'}">${isAlreadyChk ? '✅已報到' : '⏳未報到'}</span>
            </span>
          </div>`;
      }
      if (vBox) {
        vBox.classList.remove('hidden');
        try { vBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
      }
    };

    if (localTarget) {
      let tokenPromise = null;
      if (isCloudSyncEnabled()) {
        tokenPromise = C.gasPost(State.gasUrl, { action: 'verifySelfRunner', eventId: evId, idCard, name, requireName: true }, { timeoutMs: 18000 })
          .then((res) => {
            if (res && res.ok && res.selfToken) {
              const tk = String(res.selfToken);
              State.selfToken = tk;
              if (State.selfWriteVerified && State.selfWriteVerified.participant?.participantId === localTarget.participantId) {
                State.selfWriteVerified.selfToken = tk;
              }
              return tk;
            }
            return '';
          })
          .catch(() => '');
      }
      presentVerified(localTarget, '', tokenPromise);
      return;
    }

    if (vBtn) { vBtn.disabled = true; vBtn.textContent = '⏳ 驗證中…'; }
    if (isCloudSyncEnabled()) {
      showSelfSenseBanner(box, { mode: 'verifying', sub: `${name} · 正在核對報名與繳費狀態` });
    }

    try {
      let target = null;
      let runnerSelfToken = '';
      if (isCloudSyncEnabled()) {
        try {
          const res = await C.gasPost(State.gasUrl, { action: 'verifySelfRunner', eventId: evId, idCard, name, requireName: true }, { timeoutMs: 18000 });
          if (res && res.ok && res.participant) {
            if (res.selfToken) {
              runnerSelfToken = String(res.selfToken);
              State.selfToken = runnerSelfToken;
            }
            mergeVerifiedParticipants([res.participant]);
            target = State.participants.find((p) => p.participantId === res.participant.participantId);
          }
        } catch (_) {}
      }
      if (!target) {
        Feedback.error();
        if (box) {
          box.className = 'p-3.5 rounded-xl border-2 border-rose-500 bg-rose-50 text-rose-900 font-black text-center';
          box.textContent = '❌ 資料不符或尚未繳費入帳，請核對後再試或洽承辦單位。';
          box.classList.remove('hidden');
        }
        return toast('資料不符，請洽承辦單位', 'error');
      }
      presentVerified(target, runnerSelfToken, null);
    } finally {
      if (vBtn) { vBtn.disabled = false; vBtn.textContent = origTxt; }
    }
  }

  async function runSelfWriteAndCheckin(sim = false) {
    const evId = getRunnerZoneEventId();
    const box = $('#selfWriteResult');
    if (!evId) return toast('請先選擇場次', 'warn');

    const ctx = State.selfWriteVerified;
    if (!ctx || ctx.eventId !== evId || !ctx.participant) {
      await verifySelfWriteRunner();
      return;
    }
    const target = State.participants.find((p) => p.participantId === ctx.participant.participantId) || ctx.participant;
    const runnerSelfToken = ctx.selfToken || State.selfToken || '';

    let uidVal = target.chipUid || '';
    try {
      if (sim) {
        const res = await C.NFC.mockWriteChip({ name: target.name, idNumber: target.idCard, bib: target.bibNumber });
        uidVal = C.normalizeChipUid(uidVal || res.nfcUid);
      } else {
        if (!('NDEFReader' in window)) {
          return toast('此裝置不支援 Web NFC，請使用 Android Chrome 或點擊模擬感應測試', 'warn');
        }
        // 0ms 零網路等待：在同一點擊手勢內立刻啟動單次寫卡（writeChip），免除 15 秒二次回讀卡頓
        setNfcBtnSensing('#btnSelfNfcWrite', true, '📡 請感應晶片');
        showSelfSenseBanner(box, {
          mode: 'waiting',
          sub: `${target.name}（號碼布 ${target.bibNumber || '待配號'}）｜請將晶片緊貼手機背面感應區`,
          allowCancel: true
        });
        await C.NFC.writeChip({ name: target.name, idNumber: target.idCard, bib: target.bibNumber });
        uidVal = C.normalizeChipUid(uidVal);
      }
    } catch (err) {
      const isCancelled = /取消|abort/i.test(String(err?.message || ''));
      if (isCancelled) {
        if (box) box.classList.add('hidden');
        return toast('已取消晶片感應', 'info');
      }
      Feedback.error();
      if (box) {
        box.className = 'p-4 rounded-xl border-2 border-rose-500 bg-rose-50 text-rose-900 font-black text-center text-sm';
        box.textContent = `❌ NFC 寫入失敗：${err.message}`;
        box.classList.remove('hidden');
      }
      return toast(`NFC 寫入失敗：${err.message}`, 'error');
    } finally {
      setNfcBtnSensing('#btnSelfNfcWrite', false);
    }

    // 晶片寫入完成瞬間：0ms 立即更新本機狀態與顯示完成卡片（不讓跑者乾等雲端網路）
    target.chipUid = uidVal;
    target.checkinStatus = 'checked_in';
    await C.TurDB.put('participants', target);
    const targetBibU = String(target.bibNumber || '').trim().toUpperCase();
    const hasChk = State.timingLogs.some((l) => l.eventId === evId && String(l.bibNumber || '').trim().toUpperCase() === targetBibU && l.stationCode === 'CHECKIN' && l.isValid !== false);
    let chkLog = null;
    if (!hasChk && target.bibNumber) {
      chkLog = {
        logId: `LOG-${C.getSyncedNow()}-${target.bibNumber}-SELFCHK`, eventId: evId, stationCode: 'CHECKIN',
        bibNumber: target.bibNumber, idCardHash: await C.sha256Hex(target.idCard || ''),
        sensedTime: C.formatDateTime(C.getSyncedDate()), lapCount: 0, operator: 'self_service',
        source: sim ? 'self_sim' : 'self_nfc', isValid: true, note: '選手自助寫卡報到'
      };
      State.timingLogs.push(chkLog);
      await C.TurDB.put('timingLogs', chkLog);
    }
    rebuildIndices(evId);
    Feedback.success();

    const cat = State.categories.find((c) => c.catId === target.catId);
    const renderDoneCard = (syncState, warnMsg = '') => {
      if (!box) return;
      const isWarn = syncState === 'warn';
      box.className = `p-4 rounded-xl border-2 ${isWarn ? 'border-amber-500 bg-amber-50 text-amber-950' : 'border-emerald-500 bg-emerald-50 text-emerald-950'} space-y-1`;
      const statusLine = syncState === 'syncing'
        ? '<div class="text-xs font-bold text-sky-700">⏳ 正在即時同步雲端資料庫與戰情室…</div>'
        : (syncState === 'ok'
          ? '<div class="text-xs font-bold text-emerald-700">☁️ 雲端資料庫與戰情室已同步更新！</div>'
          : (syncState === 'offline'
            ? '<div class="text-xs font-bold text-emerald-700">📴 單機模式已完成寫卡與報到</div>'
            : `<div class="text-xs font-bold text-amber-800">⚠️ 本機已報到，雲端同步暫時失敗（${C.escapeHtml(warnMsg || '請檢查網路')}）</div>`));
      box.innerHTML = `
        <div class="font-black text-base ${isWarn ? 'text-amber-900' : 'text-emerald-800'}">✅ 晶片寫入完成，已辦理報到！</div>
        <div class="text-xs">選手姓名：<b>${C.escapeHtml(target.name)}</b></div>
        <div class="text-xs">參賽組別：<b>${C.escapeHtml(cat?.name || '-')}</b></div>
        <div class="text-xs mono">號碼布編號：<b class="text-lg text-indigo-700">${C.escapeHtml(target.bibNumber || '待配號')}</b></div>
        ${statusLine}`;
      box.classList.remove('hidden');
    };

    renderDoneCard(isCloudSyncEnabled() ? 'syncing' : 'offline');
    toast(`✅ 晶片寫入成功！已完成報到（${target.bibNumber || ''} ${target.name}）`, 'success');

    // 背景平行上傳（Promise.all）減少一半等待時間，完成後原地更新卡片底部狀態
    if (!isCloudSyncEnabled()) {
      await enqueueSync('updateParticipant', { participantId: target.participantId, chipUid: target.chipUid, checkinStatus: 'checked_in' }, !chkLog);
      if (chkLog) await enqueueSync('addTimingLog', chkLog, true);
      return;
    }

    const partUpdates = [{ participantId: target.participantId, chipUid: target.chipUid, checkinStatus: 'checked_in' }];
    // 若背景正在換發該選手專屬 selfToken，於背景等待其完成後再送雲端（完全不阻塞前方成功畫面）
    const runBgCloudUpload = async () => {
      let effectiveSelfToken = ctx.selfToken || runnerSelfToken || '';
      if (!effectiveSelfToken && ctx.tokenPromise) {
        try { effectiveSelfToken = (await ctx.tokenPromise) || ''; } catch (_) {}
      }
      if (!effectiveSelfToken) effectiveSelfToken = State.selfToken || '';
      if (!(effectiveSelfToken || (State.authToken && !State.authExpiredPaused))) {
        await enqueueSync('updateParticipant', partUpdates[0], !chkLog);
        if (chkLog) await enqueueSync('addTimingLog', chkLog, true);
        renderDoneCard('warn', '缺少本人驗證憑證，請重新驗證');
        return;
      }

      const reqs = [
        C.gasPost(State.gasUrl, {
          action: 'batchUpdateParticipants',
          updates: partUpdates,
          sendMail: false,
          siteUrl: getPublicSiteUrl(),
          ...(effectiveSelfToken ? { selfToken: effectiveSelfToken } : {})
        }, { timeoutMs: 20000 })
      ];
      if (chkLog) {
        reqs.push(C.gasPost(State.gasUrl, {
          action: 'batchUploadLogs',
          timingLogs: [chkLog],
          ...(effectiveSelfToken ? { selfToken: effectiveSelfToken } : {})
        }, { timeoutMs: 20000 }));
      }
      try {
        const results = await Promise.all(reqs);
        const upRes = results[0];
        const logRes = results[1];
        const upOk = Boolean(upRes && upRes.ok);
        const logOk = !chkLog || Boolean(logRes && logRes.ok);
        if (upOk && logOk) {
          renderDoneCard('ok');
        } else {
          if (!upOk) await enqueueSync('updateParticipant', partUpdates[0], false);
          if (chkLog && !logOk) await enqueueSync('addTimingLog', chkLog, false);
          const errTxt = (!upOk && upRes?.error) || (!logOk && logRes?.error) || '同步回應異常';
          renderDoneCard('warn', errTxt);
        }
      } catch (err) {
        await enqueueSync('updateParticipant', partUpdates[0], false);
        if (chkLog) await enqueueSync('addTimingLog', chkLog, false);
        renderDoneCard('warn', err?.message || '網路連線逾時');
      }
    };
    runBgCloudUpload();
  }

  async function runSelfQueryChip(sim = false) {
    const evId = getRunnerZoneEventId();
    const box = $('#selfQueryResult');
    if (!evId) return toast('請先選擇場次', 'warn');
    let matched = null;
    let rawUid = '';
    if (sim) {
      matched = State.participants.find((p) => p.eventId === evId && String(p.payStatus).toUpperCase() === 'PAID' && p.chipUid)
        || State.participants.find((p) => p.eventId === evId && String(p.payStatus).toUpperCase() === 'PAID');
      rawUid = matched?.chipUid || 'SIM-NFC-QUERY';
    } else {
      if (!('NDEFReader' in window)) return toast('此裝置不支援 Web NFC，請使用 Android Chrome 或點擊模擬讀卡查詢', 'warn');
      try {
        setNfcBtnSensing('#btnSelfNfcQuery', true, '📡 請感應晶片');
        showSelfSenseBanner(box, {
          mode: 'waiting',
          sub: '請將晶片緊貼手機背面感應區進行查詢',
          allowCancel: true
        });
        toast('📡 請將晶片緊貼手機背面感應區…', 'info');
        const tag = await C.NFC.readSingleTag();
        rawUid = tag.nfcUid || '';
        const idPart = String(tag.parsed?.idNumber || '').trim().toUpperCase();
        matched = State.participants.find((p) =>
          p.eventId === evId && String(p.payStatus).toUpperCase() === 'PAID' &&
          ((idPart && String(p.idCard || '').toUpperCase() === idPart) || (rawUid && String(p.chipUid || '').toUpperCase() === rawUid))
        );
        if (!matched && isCloudSyncEnabled() && (idPart || rawUid)) {
          try {
            const res = await C.gasPost(State.gasUrl, { action: 'verifySelfRunner', eventId: evId, idCard: idPart, chipUid: rawUid, requireName: false }, { timeoutMs: 15000 });
            if (res && res.ok && res.participant) {
              mergeVerifiedParticipants([res.participant]);
              matched = State.participants.find((p) => p.participantId === res.participant.participantId);
            }
          } catch (_) {}
        }
      } catch (err) {
        const isCancelled = /取消|abort/i.test(String(err?.message || ''));
        if (isCancelled) {
          if (box) box.classList.add('hidden');
          return toast('已取消晶片感應', 'info');
        }
        Feedback.error();
        if (box) {
          box.className = 'p-4 rounded-xl border-2 border-rose-500 bg-rose-50 text-rose-900 font-black text-center text-sm';
          box.textContent = `❌ 讀取晶片失敗：${err.message}`;
          box.classList.remove('hidden');
        }
        return toast(`讀取晶片失敗：${err.message}`, 'error');
      } finally {
        setNfcBtnSensing('#btnSelfNfcQuery', false);
      }
    }
    if (!box) return;
    if (!matched) {
      Feedback.error();
      box.className = 'p-4 rounded-xl border-2 border-rose-500 bg-rose-50 text-rose-900 font-black text-center';
      box.textContent = '❌ 查無本場次對應晶片資料，請確認卡片或洽承辦單位。';
    } else {
      Feedback.success();
      const cat = State.categories.find((c) => c.catId === matched.catId);
      const chkTxt = matched.checkinStatus === 'checked_in' ? '✅ 已報到' : '⏳ 未報到';
      const raceTxt = matched.raceStatus === 'dnf' ? '🛑 已棄賽 (DNF)' : (matched.raceStatus === 'finished' ? '🏁 已完賽' : '🏃 正常');
      box.className = 'p-4 rounded-xl border-2 border-sky-500 bg-sky-50 text-sky-950 space-y-1';
      box.innerHTML = `
        <div class="font-black text-base text-sky-900">✅ 晶片驗證成功：本人參賽卡片</div>
        <div class="text-xs">姓名：<b>${C.escapeHtml(matched.name)}</b>（身分證：${C.escapeHtml(matched.idCardMasked || C.maskIdCard(matched.idCard))}）</div>
        <div class="text-xs">組別：<b>${C.escapeHtml(cat?.name || '-')}</b> ｜ 號碼布：<b class="mono text-indigo-700">${C.escapeHtml(matched.bibNumber || '-')}</b></div>
        <div class="text-xs">目前狀態：<b>${chkTxt}</b> ｜ 賽道狀態：<b>${raceTxt}</b></div>`;
    }
    box.classList.remove('hidden');
  }

  function renderSelfDnfGpsStatus(state = null) {
    const box = $('#selfDnfGpsStatus');
    const btn = $('#btnSelfDnfGps');
    if (!box) return;
    if (!state) {
      box.classList.add('hidden');
      box.innerHTML = '';
      if (btn) { btn.disabled = false; btn.textContent = '📍 帶入目前 GPS 定位'; }
      return;
    }
    if (state.loading) {
      if (btn) { btn.disabled = true; btn.textContent = '📡 定位中…'; }
      box.className = 'mt-1.5 px-2.5 py-1.5 rounded-lg border bg-sky-50 border-sky-300 text-sky-900 text-[11px] font-bold flex items-center gap-1.5';
      box.textContent = '📡 正在取得衛星定位...（最多等待 8 秒）';
      return;
    }
    if (btn) { btn.disabled = false; btn.textContent = '📍 重新取得定位'; }
    if (state.error) {
      box.className = 'mt-1.5 px-2.5 py-1.5 rounded-lg border bg-amber-50 border-amber-300 text-amber-950 text-[11px] font-bold';
      box.textContent = `⚠️ ${state.error}`;
      return;
    }
    if (state.valid) {
      const accTxt = state.accuracy ? `（誤差約 ${state.accuracy} 公尺）` : '';
      const modeTxt = state.fallback ? '·基地台定位' : '';
      box.className = 'mt-1.5 px-2.5 py-1.5 rounded-lg border bg-emerald-50 border-emerald-400 text-emerald-950 text-[11px] font-bold flex flex-wrap items-center justify-between gap-1.5';
      box.innerHTML = `
        <span>✅ 已帶入定位${accTxt}${modeTxt} <span class="mono text-[10px] text-emerald-800">${C.escapeHtml(state.latLng)}</span></span>
        <span class="inline-flex items-center gap-1">
          <a href="${C.escapeHtml(state.navUrl || state.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-black text-[10px]">🗺️ 導航預覽</a>
          <button type="button" id="btnClearSelfDnfGps" class="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-black text-[10px]">✕ 清除</button>
        </span>`;
      const clrBtn = $('#btnClearSelfDnfGps');
      if (clrBtn) {
        clrBtn.onclick = () => {
          State.selfDnfGps = null;
          renderSelfDnfGpsStatus(null);
        };
      }
    }
  }

  function requestSelfDnfGps() {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      State.selfDnfGps = null;
      renderSelfDnfGpsStatus({ error: '瀏覽器限制非 HTTPS 網址無法使用 GPS，請改用 HTTPS 網址開啟，或直接手動填寫目前位置／座標' });
      return Promise.resolve(null);
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      State.selfDnfGps = null;
      renderSelfDnfGpsStatus({ error: '此裝置不支援 GPS 定位，請直接手動填寫目前位置或里程（不影響送出棄賽）' });
      return Promise.resolve(null);
    }
    renderSelfDnfGpsStatus({ loading: true });

    const getPosOnce = (opts) => new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, opts);
    });

    const p = (async () => {
      let pos = null;
      let usedFallback = false;
      try {
        pos = await getPosOnce({ enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 });
      } catch (err1) {
        if (err1 && err1.code === 1) {
          throw err1;
        }
        // 第一階段高精度逾時或室內無法鎖定衛星 → 自動降級改用基地台／Wi-Fi 網路定位
        const box = $('#selfDnfGpsStatus');
        if (box) box.textContent = '📡 衛星訊號較弱，改用網路定位中…（最多 6 秒）';
        usedFallback = true;
        pos = await getPosOnce({ enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 });
      }
      const parsed = C.parseDnfCoords({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy
      });
      if (!parsed.valid) {
        State.selfDnfGps = null;
        renderSelfDnfGpsStatus({ error: '無法取得有效 GPS 座標，請直接手動填寫目前位置或里程' });
        return null;
      }
      parsed.fallback = usedFallback;
      State.selfDnfGps = parsed;
      renderSelfDnfGpsStatus(parsed);
      toast(`✅ 已帶入 GPS 定位${parsed.accuracy ? `（誤差約 ${parsed.accuracy} 公尺）` : ''}`, 'success');
      return parsed;
    })().catch((err) => {
      State.selfDnfGps = null;
      const msg = err && err.code === 1
        ? '未授權 GPS 定位權限，請至瀏覽器設定允許位置權限，或直接手動填寫目前位置（不影響送出棄賽）'
        : (err && err.code === 3
          ? 'GPS 與網路定位皆逾時，請移動至空曠處再試，或直接手動填寫目前位置（不影響送出棄賽）'
          : '無法取得 GPS 定位，請直接手動填寫目前位置或里程（不影響送出棄賽）');
      renderSelfDnfGpsStatus({ error: msg });
      return null;
    }).finally(() => {
      if (State._selfDnfGpsPromise === p) State._selfDnfGpsPromise = null;
    });

    State._selfDnfGpsPromise = p;
    return p;
  }

  async function runSelfDnf() {
    const evId = getRunnerZoneEventId();
    const box = $('#selfDnfResult');
    if (!evId) return toast('請先選擇場次', 'warn');
    const name = ($('#selfDnfName')?.value || '').trim();
    const idCard = ($('#selfDnfId')?.value || '').trim().toUpperCase();
    const note = ($('#selfDnfNote')?.value || '').trim();
    if (!name || !idCard) return toast('請輸入選手姓名與身分證字號', 'warn');
    if (!C.isValidIdCard10(idCard)) return toast('請輸入正確 10 碼身分證字號', 'error');

    const submitBtn = $('#btnSelfSubmitDnf');
    const origBtnTxt = submitBtn ? submitBtn.textContent : '🛑 驗證身分並送出棄賽回報（DNF）';
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = '⏳ 驗證身分中…'; }

    let target = State.participants.find((p) =>
      p.eventId === evId &&
      String(p.payStatus || '').toUpperCase() === 'PAID' &&
      String(p.idCard || '').trim().toUpperCase() === idCard &&
      String(p.name || '').trim() === name
    );
    try {
      if (!target && isCloudSyncEnabled()) {
        try {
          const res = await C.gasPost(State.gasUrl, { action: 'verifySelfRunner', eventId: evId, idCard, name, requireName: true }, { timeoutMs: 18000 });
          if (res && res.ok && res.participant) {
            if (res.selfToken) State.selfToken = String(res.selfToken);
            mergeVerifiedParticipants([res.participant]);
            target = State.participants.find((p) => p.participantId === res.participant.participantId);
          }
        } catch (_) {}
      }
      if (!target) {
        Feedback.error();
        if (box) {
          box.className = 'p-4 rounded-xl border-2 border-rose-500 bg-rose-50 text-rose-900 font-black text-center';
          box.textContent = '❌ 查無符合「姓名 ＋ 身分證字號」之本場次參賽紀錄，請核對後再試。';
          box.classList.remove('hidden');
        }
        return toast('姓名或身分證字號與報名紀錄不符', 'error');
      }
      const evObjDnf = State.events.find((e) => e.eventId === evId);
      const dnfGuard = C.evaluateStationTimeGuard(evObjDnf, 'DNF', { participant: target, categories: State.categories });
      if (!dnfGuard.allowed) {
        Feedback.error();
        if (box) {
          box.className = 'p-4 rounded-xl border-2 border-amber-500 bg-amber-50 text-amber-950 font-black text-center';
          box.textContent = `🔒 開賽前防呆攔截：${dnfGuard.reason}`;
          box.classList.remove('hidden');
        }
        return toast(`🔒 ${dnfGuard.reason}`, 'error');
      }

      if (String(target.raceStatus || '').toLowerCase() === 'finished') {
        Feedback.error();
        return toast('🏁 您已完成比賽並有正式完賽紀錄，無法透過自助功能覆寫為棄賽（DNF）', 'warn');
      }

      // 若正在背景取得 GPS 定位中，先等待其完成再組裝座標
      if (State._selfDnfGpsPromise) {
        if (submitBtn) submitBtn.textContent = '📡 等待 GPS 定位完成…';
        try { await State._selfDnfGpsPromise; } catch (_) {}
      }
      // 優先使用 GPS 定位，若未取得但備註欄有手動貼上座標（如 25.033,121.565），自動解析帶入
      const gpsObj = State.selfDnfGps?.valid
        ? State.selfDnfGps
        : (note ? C.parseDnfCoords(note) : { valid: false });
      const dnfCoordsVal = gpsObj?.valid ? gpsObj.formatted : '';
      const confirmLines = [
        '🛑 確認送出棄賽回報（DNF）？',
        '',
        `選手姓名：${target.name}`,
        `號碼布：${target.bibNumber || '-'}`,
        note ? `位置／原因：${note}` : '',
        dnfCoordsVal ? `GPS 定位：${dnfCoordsVal}` : 'GPS 定位：（未附帶）',
        '',
        '送出後將即時標示為 DNF 並通報承辦人與各管制站志工。'
      ].filter((x) => x !== '');
      if (!confirm(confirmLines.join('\n'))) return;

      if (submitBtn) submitBtn.textContent = '⏳ 送出棄賽通報中…';
      const dnfAt = C.formatDateTime(C.getSyncedDate());
      const dnfPayload = {
        participantId: target.participantId,
        eventId: evId,
        idCard: String(target.idCard || idCard || '').trim().toUpperCase(),
        name: String(target.name || name || '').trim(),
        dnfAt,
        dnfNote: note,
        dnfCoords: dnfCoordsVal,
        source: 'self_manual'
      };

      let cloudSynced = false;
      let queuedOffline = false;
      let emailNotified = false;
      let verifiedCoords = dnfCoordsVal;
      let verifiedNavUrl = gpsObj?.valid ? (gpsObj.navUrl || gpsObj.mapsUrl) : '';

      if (isCloudSyncEnabled()) {
        try {
          const res = await C.gasPost(State.gasUrl, { action: 'reportRunnerDnf', ...dnfPayload }, { timeoutMs: 20000 });
          if (res && res.ok) {
            cloudSynced = true;
            emailNotified = Boolean(res.emailSent);
            if (res.dnfCoords) verifiedCoords = String(res.dnfCoords);
            if (res.navUrl || res.mapsUrl) verifiedNavUrl = String(res.navUrl || res.mapsUrl);
            target.raceStatus = 'dnf';
            if (verifiedCoords) target.dnfCoords = verifiedCoords;
            if (res.customFieldsJson) target.customFieldsJson = res.customFieldsJson;
            if (res.remark) target.remark = res.remark;
          } else if (res && res.ok === false && res.error) {
            // 明確遭伺服器拒絕（如身分驗證失敗、活動結案鎖定等）：中斷並清楚顯示錯誤，絕不假裝成功
            Feedback.error();
            if (box) {
              box.className = 'p-4 rounded-xl border-2 border-rose-500 bg-rose-50 text-rose-950 space-y-1';
              box.innerHTML = `
                <div class="font-black text-base text-rose-700">❌ 棄賽回報未成功（伺服器拒絕）</div>
                <div class="text-xs font-bold">${C.escapeHtml(res.error)}</div>
                <div class="text-[11px] text-rose-800">請核對姓名與身分證字號後重試，或直接聯繫現場站點志工／承辦單位。</div>`;
              box.classList.remove('hidden');
            }
            return toast(`❌ 棄賽回報失敗：${res.error}`, 'error', 6000);
          } else {
            queuedOffline = true;
          }
        } catch (_) {
          queuedOffline = true;
        }
      } else {
        queuedOffline = true;
      }

      if (!cloudSynced) {
        const cf = C.parseJsonSafe(target.customFieldsJson, {});
        cf.dnf = { dnfAt, dnfNote: note, source: 'self_manual', ...(dnfCoordsVal ? { dnfCoords: dnfCoordsVal } : {}) };
        target.raceStatus = 'dnf';
        if (dnfCoordsVal) target.dnfCoords = dnfCoordsVal;
        target.customFieldsJson = JSON.stringify(cf);
        const cleanRem = String(target.remark || '').replace(/\s*\[棄賽回報 DNF[^\]]*\]/g, '').trim();
        const dnfRemark = `[棄賽回報 DNF ${dnfAt.slice(11)}${note ? '：' + note : ''}]`;
        target.remark = cleanRem ? `${cleanRem} ${dnfRemark}` : dnfRemark;
        await enqueueSync('reportRunnerDnf', dnfPayload);
      }
      await C.TurDB.put('participants', target);

      State.selfDnfGps = null;
      renderSelfDnfGpsStatus(null);
      rebuildIndices(evId);
      Feedback.warn();
      if (box) {
        box.className = cloudSynced
          ? 'p-4 rounded-xl border-2 border-emerald-500 bg-emerald-50 text-emerald-950 space-y-1.5'
          : 'p-4 rounded-xl border-2 border-amber-500 bg-amber-50 text-amber-950 space-y-1.5';
        const syncLine = cloudSynced
          ? `<div class="text-xs font-bold text-emerald-800">☁️ 雲端通報已送達${emailNotified ? '，並已寄發通知信給活動承辦人' : ''}。</div>`
          : `<div class="text-xs font-bold text-amber-900">📦 目前離線或網路異常：已暫存本機待同步佇列（尚未送達雲端），恢復網路後將自動補傳通報。</div>`;
        const gpsVerifyLine = verifiedCoords
          ? `<div class="text-xs text-sky-900 font-bold flex flex-wrap items-center gap-1.5"><span>📍 已附帶救援定位：<span class="mono">${C.escapeHtml(verifiedCoords)}</span></span>${verifiedNavUrl ? `<a href="${C.escapeHtml(verifiedNavUrl)}" target="_blank" rel="noopener noreferrer" class="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-black text-[10px]">🗺️ 驗證導航連結</a>` : ''}</div>`
          : `<div class="text-xs text-slate-600">📍 未附帶 GPS 定位（僅文字回報）</div>`;
        box.innerHTML = `
          <div class="font-black text-base ${cloudSynced ? 'text-rose-700' : 'text-amber-900'}">${cloudSynced ? '🛑 已完成棄賽回報（DNF）' : '⏳ 棄賽回報已暫存本機（待連網補傳）'}</div>
          <div class="text-xs">選手：<b>${C.escapeHtml(target.name)}</b>（號碼布 <b class="mono">${C.escapeHtml(target.bibNumber || '-')}</b>）｜時間：<span class="mono">${C.escapeHtml(dnfAt.slice(11))}</span></div>
          ${note ? `<div class="text-xs">位置／原因：<b>${C.escapeHtml(note)}</b></div>` : ''}
          ${gpsVerifyLine}
          ${syncLine}
          <div class="text-[11px] text-slate-700">請安全返回會場或於最近補給站等候接駁（GPS 座標僅供承辦人與站點志工救援導航，不公開顯示）。</div>`;
        box.classList.remove('hidden');
      }
      toast(
        cloudSynced
          ? `🛑 ${target.bibNumber || ''} ${target.name} 棄賽回報已送達雲端${verifiedCoords ? '（含 GPS 定位）' : ''}`
          : `📦 網路異常，${target.bibNumber || ''} ${target.name} 棄賽回報已暫存本機待補傳`,
        cloudSynced ? 'warn' : 'error',
        5000
      );
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origBtnTxt; }
    }
  }

  function renderOpInlineStationGrid() {
    const evSel = $('#opInlineEventSelect');
    const grid = $('#opInlineStationGrid');
    if (!evSel || !grid) return;
    const evId = evSel.value;
    const evStations = State.stations
      .filter((s) => s.eventId === evId)
      .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));

    // 以本活動站點清單直接建立執勤卡片（含發卡寫入站 WRITER，免另設作業員帳號）
    const hasExplicitWriter = evStations.some((s) => String(s.stationCode || '').toUpperCase() === 'WRITER');
    const checkinSt = evStations.find((s) => String(s.stationCode || '').toUpperCase() === 'CHECKIN') || null;
    const checkinHasPass = Boolean(checkinSt && (String(checkinSt.passcode || '').trim() || checkinSt.hasPasscode));
    const cardList = [
      ...(!hasExplicitWriter && evId
        ? [{ stationId: `WRITER::${evId}`, eventId: evId, stationCode: 'WRITER', name: '發卡寫入站', stationType: 'writer', distanceKm: 0, passcode: '', hasPasscode: checkinHasPass, _virtualWriter: true }]
        : []),
      ...evStations
    ];

    if (State.pickedStation && !cardList.some((x) => x.stationId === State.pickedStation.stationId)) {
      State.pickedStation = null;
      if ($('#opInlinePickedHint')) $('#opInlinePickedHint').textContent = '請點選站點';
    }
    if (!evId || !cardList.length) {
      grid.innerHTML = '<div class="col-span-full p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold text-center">本活動尚未設定執勤站點</div>';
      return;
    }
    grid.innerHTML = cardList.map((st) => {
      const stCode = String(st.stationCode || '').toUpperCase();
      const stationTitle = st.name || (stCode === 'WRITER' ? '發卡寫入站' : stCode);
      const showSubCode = Boolean(stationTitle && stCode && stationTitle.toUpperCase() !== stCode);
      const picked = State.pickedStation?.stationId === st.stationId;
      const hasPass = Boolean(String(st.passcode || '').trim() || st.hasPasscode);
      return `
        <button type="button" data-inline-pick-st="${C.escapeHtml(st.stationId)}" class="min-w-0 w-full overflow-hidden px-2 py-1.5 rounded-lg border-2 text-center transition cursor-pointer ${picked ? 'border-emerald-600 bg-emerald-50 shadow-sm ring-2 ring-emerald-300' : 'border-slate-200 hover:border-indigo-400 bg-white'}">
          <div class="font-black text-xs sm:text-sm text-slate-900 leading-tight truncate">${C.escapeHtml(stationTitle)}</div>
          ${showSubCode || !hasPass ? `<div class="text-[10px] font-bold mono leading-tight mt-0.5 truncate ${!hasPass ? 'text-rose-600' : 'text-slate-500'}">${showSubCode ? `${C.escapeHtml(stCode)}${Number(st.distanceKm || 0) > 0 ? ` · ${Number(st.distanceKm)}km` : ''}` : ''}${!hasPass ? `${showSubCode ? ' · ' : ''}⚠️未設密碼` : ''}</div>` : ''}
        </button>`;
    }).join('');
    $$('[data-inline-pick-st]').forEach((b) => {
      b.onclick = () => {
        State.pickedStation = cardList.find((x) => x.stationId === b.dataset.inlinePickSt) || null;
        if (State.pickedStation) {
          const stCode = String(State.pickedStation.stationCode || '').toUpperCase();
          const label = State.pickedStation.name || stCode;
          const hintText = State.pickedStation._virtualWriter
            ? `已選：${label}（輸入報到站密碼）`
            : `已選：${label}`;
          if ($('#opInlinePickedHint')) $('#opInlinePickedHint').textContent = hintText;
          if ($('#opInlinePass')) $('#opInlinePass').focus();
        }
        renderOpInlineStationGrid();
      };
    });
  }

  function updateTimingWarRoomCard() {
    const btn = $('#btnTimingWarRoom');
    if (btn) btn.disabled = false;
  }

  function getOperatorLockedStationLabel() {
    const stCode = String(State.opLockedStation || State.currentUser?.allowedStation || '').trim().toUpperCase();
    if (!stCode) return '目前站點';
    if (stCode === 'WRITER') return '發卡寫入站';
    const ev = State.events.find((e) => e.eventId === (State.opEventId || State.currentUser?.allowedEventId)) || null;
    const sop = ev && C.getStationSopInfo ? C.getStationSopInfo(ev, stCode, State.stations) : null;
    const stName = String(sop?.stationName || State.currentUser?.displayName || '').trim();
    if (!stName || stName.toUpperCase() === stCode) return stCode;
    return stName.toUpperCase().includes(stCode) ? stName : `${stCode} ${stName}`;
  }

  function returnFromOperatorWarRoom({ fromUserGesture = false } = {}) {
    const shouldResumeNfc = Boolean(State.opNfcWasActiveBeforeWarRoom);
    State.opNfcWasActiveBeforeWarRoom = false;
    State.warRoomLiteMode = false;
    switchView('operator-station');
    WakeLockMgr.sync();

    // 切回執勤頁後背景立即極速增量同步一次，即時拉取同站他機或後台之「已過／未過／棄賽」最新狀態
    if (State.currentUser?.role === 'operator' && isCloudSyncEnabled() && !document.hidden) {
      setTimeout(async () => {
        if (State.activeView === 'operator-station' && State.currentUser?.role === 'operator' && isCloudSyncEnabled()) {
          const dRes = await syncOpTimingDelta();
          if (dRes && dRes.fallback) {
            syncBidirectional(true, { liteMode: true, pullEvenIfAuthPaused: true });
          }
        }
      }, 100);
    }

    if (State.currentUser?.role !== 'operator') return;
    const stCode = String(State.opLockedStation || '').trim().toUpperCase();
    if (!stCode || stCode === 'WRITER' || !('NDEFReader' in window) || document.hidden || C.NFC?.isBusy) return;
    if (State.nfcScanning || C.NFC?.isScanning) return;

    if (shouldResumeNfc || fromUserGesture) {
      startOperatorNfcScanning({ silent: true }).then((ok) => {
        if (!ok && shouldResumeNfc) {
          const dutyEl = $('#opDutyWorkspace');
          if (dutyEl) {
            dutyEl.addEventListener('pointerdown', () => {
              if (State.activeView === 'operator-station' && State.currentUser?.role === 'operator' && !State.nfcScanning && !C.NFC?.isScanning) {
                startOperatorNfcScanning({ silent: true });
              }
            }, { once: true });
          }
        }
      });
    }
  }

  function openWarRoomFrom(sourceView, preferredEventId) {
    const isOperator = State.currentUser?.role === 'operator';
    const evId = isOperator
      ? String(State.opEventId || State.currentUser?.allowedEventId || preferredEventId || '').trim()
      : String(preferredEventId || '').trim();
    const returnView = (isOperator || sourceView === 'operator-station') ? 'operator-station' : 'runner-zone';
    if (isOperator) {
      if (State.nfcScanning || C.NFC?.isScanning) {
        State.opNfcWasActiveBeforeWarRoom = true;
      }
      State.warRoomLiteMode = true;
      try {
        if (history.state?.turOpView !== 'warroom') {
          history.pushState({ turOpView: 'warroom' }, '', location.pathname + location.search + location.hash);
        }
      } catch (_) {}
    }
    const launch = () => {
      if (global.TurScores?.openLiveForEvent) {
        global.TurScores.openLiveForEvent(AppBridge, evId, 'ranking', { fromTimingWarRoom: true, returnView });
      } else {
        State.scoreSubTab = 'live';
        State.warRoomLiteMode = Boolean(State.currentUser?.role !== 'super_admin' && State.currentUser?.role !== 'organizer');
        switchView('scores');
      }
      // 進入本場戰情室後背景立即極速同步一次，免空等即可看到各站最新通過與名次
      if (isCloudSyncEnabled() && !document.hidden) {
        setTimeout(async () => {
          if (State.activeView === 'scores' && State.scoreSubTab === 'live' && isCloudSyncEnabled()) {
            if (isOperator) {
              const dRes = await syncOpTimingDelta();
              if (dRes && dRes.fallback) syncBidirectional(true, { liteMode: true, pullEvenIfAuthPaused: true });
            } else {
              syncBidirectional(true, { liteMode: true, pullEvenIfAuthPaused: true });
            }
          }
        }, 100);
      }
    };
    if (global.TurScores?.openLiveForEvent) {
      launch();
      return;
    }
    toast('⏳ 載入賽道戰情室中…', 'info');
    C.ensureAppModule('scores').then((ok) => {
      if (ok && global.TurScores?.openLiveForEvent) launch();
      else {
        if (isOperator) State.warRoomLiteMode = false;
        toast('⚠️ 戰情室模組載入失敗，請檢查網路後重試', 'error');
      }
    });
  }

  let opDnfAlertTimer = null;
  function showOpDnfAlertBanner(msg) {
    const bar = $('#opDnfAlertBanner');
    const txt = $('#opDnfAlertText');
    if (!bar || !txt) return;
    txt.textContent = msg;
    bar.classList.remove('hidden');
    if (opDnfAlertTimer) clearTimeout(opDnfAlertTimer);
    opDnfAlertTimer = setTimeout(() => {
      bar.classList.add('hidden');
      opDnfAlertTimer = null;
    }, 6000);
  }

  function getEventDnfRunnersSorted(evId) {
    const catMap = new Map(State.categories.filter((c) => c.eventId === evId).map((c) => [c.catId, c.name]));
    return State.participants
      .filter((p) => p.eventId === evId && String(p.payStatus || '').toUpperCase() === 'PAID' && String(p.raceStatus || '').toLowerCase() === 'dnf')
      .map((p) => {
        const info = C.getParticipantDnfInfo(p);
        return { p, catName: catMap.get(p.catId) || '-', dnfAt: info.dnfAt || '', dnfNote: info.dnfNote || '', dnfCoords: info.dnfCoords || '', gps: info.gps };
      })
      .sort((a, b) => String(b.dnfAt || '').localeCompare(String(a.dnfAt || '')) || String(a.p.bibNumber || '').localeCompare(String(b.p.bibNumber || '')));
  }

  // 單次掃描 O(N + M) 建立站點快照：依分組應經站點 (stationRoute) 精準算出未過／已過／棄賽／圈數／補登名單（千人場次 < 10ms）
  function buildOpStationSnapshot(ev, stCode) {
    if (!ev) {
      return {
        catMap: new Map(), evCats: [], expectedCats: [], expectedCatNames: [], isAllCategories: true,
        paid: [], pending: [], passed: [], dnf: [], manualEligible: [],
        passedBibSet: new Set(), lapCountMap: new Map(), latestTimeMap: new Map(), finishBibSet: new Set(),
        stLogsDesc: [], nameByBib: new Map(), checkedInCount: 0, totalTrackable: 0, passedCount: 0, pct: 0
      };
    }
    const evId = ev.eventId;
    const stCodeU = String(stCode || '').trim().toUpperCase();
    const evCats = State.categories.filter((c) => c.eventId === evId);
    const evStations = State.stations.filter((s) => s.eventId === evId);
    const curStObj = evStations.find((s) => String(s.stationCode || '').trim().toUpperCase() === stCodeU) || null;
    const isFinishStation = stCodeU === 'FINISH' || String(curStObj?.stationType || '').toLowerCase() === 'finish';
    const normBibNum = (raw) => {
      const s = String(raw || '').trim().toUpperCase();
      return /^\d+$/.test(s) ? String(Number(s)) : s;
    };
    const expInfo = C.getExpectedCategoriesForStation
      ? C.getExpectedCategoriesForStation(stCodeU, evCats, evStations)
      : { expectedCats: evCats, isAllCategories: true };
    const expectedCatIds = new Set(expInfo.expectedCats.map((c) => c.catId));
    const catMap = new Map(evCats.map((c) => [c.catId, c.name]));
    const paid = [];
    const nameByBib = new Map();
    const catByBib = new Map();
    let checkedInCount = 0;

    for (let i = 0; i < State.participants.length; i++) {
      const p = State.participants[i];
      if (!p || p.eventId !== evId) continue;
      if (String(p.payStatus || '').toUpperCase() !== 'PAID' || !p.bibNumber) continue;
      paid.push(p);
      const bibU = String(p.bibNumber).trim().toUpperCase();
      const bibN = normBibNum(bibU);
      nameByBib.set(bibU, p.name || '');
      catByBib.set(bibU, catMap.get(p.catId) || '');
      if (bibN && bibN !== bibU) {
        if (!nameByBib.has(bibN)) nameByBib.set(bibN, p.name || '');
        if (!catByBib.has(bibN)) catByBib.set(bibN, catMap.get(p.catId) || '');
      }
      if (String(p.checkinStatus || '').toLowerCase() === 'checked_in') checkedInCount++;
    }

    const lapCountMap = new Map();
    const latestTimeMap = new Map();
    const passedBibSet = new Set();
    const finishBibSet = new Set();
    const stLogs = [];

    for (let i = 0; i < State.timingLogs.length; i++) {
      const l = State.timingLogs[i];
      if (!l || l.eventId !== evId) continue;
      const bibU = String(l.bibNumber || '').trim().toUpperCase();
      const bibN = normBibNum(bibU);
      const lCode = String(l.stationCode || '').trim().toUpperCase();
      if (l.isValid !== false && lCode === 'FINISH' && bibU) {
        finishBibSet.add(bibU);
        if (bibN) finishBibSet.add(bibN);
      }
      if (lCode !== stCodeU) continue;
      stLogs.push(l);
      if (l.isValid === false || !bibU) continue;
      passedBibSet.add(bibU);
      if (bibN) passedBibSet.add(bibN);
      lapCountMap.set(bibU, (lapCountMap.get(bibU) || 0) + 1);
      const tStr = String(l.sensedTime || '');
      if (!latestTimeMap.has(bibU) || tStr >= latestTimeMap.get(bibU)) {
        latestTimeMap.set(bibU, tStr);
      }
    }

    const pending = [];
    const passed = [];
    const dnf = [];
    const manualEligible = [];
    const useCatScope = !expInfo.isAllCategories && ev.raceType !== 'lap_timed' && stCodeU !== 'WRITER';
    for (let i = 0; i < paid.length; i++) {
      const p = paid[i];
      const bibU = String(p.bibNumber).trim().toUpperCase();
      const bibN = normBibNum(bibU);
      const isExpectedCat = !useCatScope || expectedCatIds.has(p.catId);
      const isDnf = String(p.raceStatus || '').toLowerCase() === 'dnf';
      if (isDnf) {
        if (isExpectedCat) {
          const info = C.getParticipantDnfInfo(p);
          dnf.push({ p, catName: catMap.get(p.catId) || '-', dnfAt: info.dnfAt || '', dnfNote: info.dnfNote || '', dnfCoords: info.dnfCoords || '', gps: info.gps });
        }
        continue;
      }
      const isFinishedRunner = String(p.raceStatus || '').toLowerCase() === 'finished' || finishBibSet.has(bibU) || (bibN && finishBibSet.has(bibN));
      const isFinishedLap = stCodeU === 'LAP' && isFinishedRunner;
      const hasStationLog = passedBibSet.has(bibU) || (bibN && passedBibSet.has(bibN));
      const isPassed = stCodeU === 'CHECKIN'
        ? String(p.checkinStatus || '').toLowerCase() === 'checked_in'
        : (stCodeU === 'WRITER'
          ? Boolean(p.chipUid)
          : (hasStationLog || (isFinishStation && isFinishedRunner)));

      if (!isExpectedCat) {
        // 非本站應經組別：絕不灌水「未過本站」與「補登下拉」；但若實際已誤刷過站仍可於紀錄頁查閱
        continue;
      }
      if (isPassed) passed.push(p);
      else pending.push(p);

      if (stCodeU === 'LAP') {
        if (!isFinishedLap) manualEligible.push(p);
      } else if (!isPassed) {
        manualEligible.push(p);
      }
    }

    // 未過名單排序：已報到在途者優先，再依號碼布排序（方便志工收尾判別誰真正在賽道上）
    pending.sort((a, b) => {
      const ca = String(a.checkinStatus || '').toLowerCase() === 'checked_in' ? 0 : 1;
      const cb = String(b.checkinStatus || '').toLowerCase() === 'checked_in' ? 0 : 1;
      if (ca !== cb) return ca - cb;
      return String(a.bibNumber || '').localeCompare(String(b.bibNumber || ''), undefined, { numeric: true });
    });
    manualEligible.sort((a, b) => String(a.bibNumber || '').localeCompare(String(b.bibNumber || ''), undefined, { numeric: true }));
    dnf.sort((a, b) => String(b.dnfAt || '').localeCompare(String(a.dnfAt || '')) || String(a.p.bibNumber || '').localeCompare(String(b.p.bibNumber || ''), undefined, { numeric: true }));

    const stLogsDesc = stLogs.slice().reverse();
    const totalTrackable = pending.length + passed.length;
    const passedCount = passed.length;
    const pct = totalTrackable ? Math.round((passedCount / totalTrackable) * 100) : 0;

    return {
      catMap, catByBib, evCats: useCatScope ? expInfo.expectedCats : evCats,
      expectedCats: expInfo.expectedCats,
      expectedCatNames: expInfo.expectedCats.map((c) => c.name),
      isAllCategories: expInfo.isAllCategories,
      paid, pending, passed, dnf, manualEligible,
      passedBibSet, lapCountMap, latestTimeMap, finishBibSet, stLogsDesc, nameByBib,
      checkedInCount, totalTrackable, passedCount, pct
    };
  }

  function renderOpClockDriftBanner() {
    const bar = $('#opClockDriftBanner');
    const txt = $('#opClockDriftText');
    if (!bar || !txt || !C.getClockDriftStatus) return;
    const st = C.getClockDriftStatus();
    if (!st.shouldWarn) {
      bar.classList.add('hidden');
      txt.textContent = '';
      return;
    }
    const toneCls = st.severity === 'red'
      ? 'bg-rose-600 text-white border-amber-300'
      : 'bg-amber-500 text-slate-950 border-amber-300';
    bar.className = `px-3 py-1.5 rounded-xl border text-[11px] font-black flex items-center justify-between gap-2 shadow-sm ${toneCls}`;
    txt.textContent = st.message;
  }

  function renderOpLiveStatusBar(ev, snapInput = null) {
    if (!ev) return;
    const stCode = State.opLockedStation;
    const snap = snapInput || buildOpStationSnapshot(ev, stCode);
    const allDnf = getEventDnfRunnersSorted(ev.eventId);
    const dnfBtn = $('#btnOpOpenDnfModal');
    if (dnfBtn) {
      dnfBtn.classList.toggle('hidden', allDnf.length === 0);
      dnfBtn.textContent = `🛑 棄賽 ${allDnf.length}`;
    }
    renderOpClockDriftBanner();
    // 初次進入本場執勤時建立既有 DNF 快照，避免舊資料誤跳警示
    if (State.opSeenDnfEventId !== ev.eventId) {
      State.opSeenDnfEventId = ev.eventId;
      State.opSeenDnfIds = new Set(allDnf.map((x) => x.p.participantId));
    }
  }

  function checkAndNotifyNewDnfForOperator(ev) {
    if (!ev) return;
    const dnfList = getEventDnfRunnersSorted(ev.eventId);
    if (State.opSeenDnfEventId !== ev.eventId) {
      State.opSeenDnfEventId = ev.eventId;
      State.opSeenDnfIds = new Set(dnfList.map((x) => x.p.participantId));
      return;
    }
    const newlyAdded = dnfList.filter((x) => !State.opSeenDnfIds.has(x.p.participantId));
    if (!newlyAdded.length) return;
    newlyAdded.forEach((x) => State.opSeenDnfIds.add(x.p.participantId));
    const latest = newlyAdded[0];
    const extra = newlyAdded.length > 1 ? `（共新增 ${newlyAdded.length} 筆）` : '';
    const notePart = latest.dnfNote ? `（${latest.dnfNote}）` : '';
    const gpsTag = latest.gps?.valid ? ' 📍 含定位' : '';
    showOpDnfAlertBanner(`🛑 新棄賽通報：${latest.p.bibNumber || '未配號'} ${latest.p.name}${notePart}${extra}${gpsTag}`);
    Feedback.warn();
  }

  function openOpDnfListModal() {
    const ev = State.events.find((e) => e.eventId === State.opEventId);
    if (!ev) return;
    const list = getEventDnfRunnersSorted(ev.eventId);
    if ($('#opDnfModalSub')) $('#opDnfModalSub').textContent = `${ev.nameZh}｜目前共 ${list.length} 位棄賽（依最新時間排序）`;
    const body = $('#opDnfModalList');
    if (body) {
      body.innerHTML = list.length
        ? list.map((x) => `
            <div class="py-2 flex items-start justify-between gap-2">
              <div class="min-w-0 space-y-0.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 mono font-black">${C.escapeHtml(x.p.bibNumber || '未配號')}</span>
                  <span class="font-black text-slate-900 text-sm">${C.escapeHtml(x.p.name)}</span>
                  <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">${C.escapeHtml(x.catName)}</span>
                </div>
                <div class="text-[11px] text-rose-800 font-bold flex flex-wrap items-center gap-1.5">
                  <span>📍 ${C.escapeHtml(x.dnfNote || '（未填寫位置／原因）')}</span>
                  ${x.gps?.valid ? `<a href="${C.escapeHtml(x.gps.navUrl || x.gps.mapsUrl)}" target="_blank" rel="noopener noreferrer" title="一鍵路線導航：${C.escapeHtml(x.dnfCoords || '')}" class="px-2 py-0.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-black text-[10px] whitespace-nowrap shadow-xs">📍 地圖導航</a>` : ''}
                </div>
              </div>
              <span class="mono text-[11px] text-slate-500 shrink-0">${C.escapeHtml(x.dnfAt ? x.dnfAt.slice(11) : '已標記')}</span>
            </div>`).join('')
        : '<div class="py-8 text-center text-slate-400 font-bold">✅ 目前尚無選手通報棄賽（DNF）</div>';
    }
    $('#opDnfListModal')?.classList.remove('hidden');
  }

  function renderOperatorStation() {
    const isOp = State.currentUser?.role === 'operator';
    const gateway = $('#timingEntryGateway');
    const dutyBox = $('#opDutyWorkspace');
    if (gateway) gateway.classList.toggle('hidden', isOp);
    if (dutyBox) dutyBox.classList.toggle('hidden', !isOp);
    updateNetworkBadge();

    if (!isOp) {
      const chipEvs = getChipReadyEvents();
      const sel = $('#opInlineEventSelect');
      if (sel) {
        const prev = sel.value || State.opEventId;
        sel.innerHTML = chipEvs.map((e) => `<option value="${e.eventId}">${C.escapeHtml(C.formatChipEventOptionLabel(e))}</option>`).join('')
          || '<option value="">目前無可作業場次</option>';
        if (prev && chipEvs.some((e) => e.eventId === prev)) sel.value = prev;
        State.opEventId = sel.value || '';
      }
      renderOpInlineStationGrid();
      updateTimingWarRoomCard();
      return;
    }

    const ev = State.events.find((e) => e.eventId === State.opEventId) || State.events[0];
    if (!ev) return;
    const stCode = State.opLockedStation;
    const sop = C.getStationSopInfo(ev, stCode, State.stations);
    const snap = buildOpStationSnapshot(ev, stCode);
    const paid = snap.paid;
    const passedCount = snap.passedCount;
    const pct = snap.pct;
    const stationTimeGuard = C.evaluateStationTimeGuard(ev, stCode, { categories: State.categories });
    const needsGun = stCode !== 'WRITER' && stCode !== 'CHECKIN' && !stationTimeGuard.allowed;

    const scopeNote = (!snap.isAllCategories && snap.expectedCatNames.length && ev.raceType !== 'lap_timed' && stCode !== 'WRITER')
      ? ` · 本站組別：${snap.expectedCatNames.join('、')}`
      : '';
    const stIcon = stCode === 'WRITER' ? '📡' : (stCode === 'FINISH' ? '🏁' : (stCode === 'CHECKIN' ? '✅' : '📍'));
    const stCleanName = sop.stationName && String(sop.stationName).trim().toUpperCase() !== String(stCode).trim().toUpperCase()
      ? `${stCode} ${sop.stationName}`
      : stCode;
    $('#opStationTitle').textContent = stCode === 'WRITER' ? '📡 發卡寫入站 (WRITER)' : `${stIcon} ${stCleanName}`;
    $('#opEventSubtitle').textContent = `${ev.nameZh}${scopeNote}`;
    renderOpLiveStatusBar(ev, snap);

    // 僅於「未達開賽」或「已結案鎖定」時顯示精簡警示條，平時隱藏讓執勤畫面一頁免捲動
    const sopBox = $('#opStationSopBanner');
    if (sopBox) {
      if (ev.status === 'finished') {
        sopBox.className = 'rounded-xl border px-3 py-1.5 text-[11px] font-black bg-rose-50 border-rose-400 text-rose-900';
        sopBox.textContent = '🔒 本活動已結案鎖定，禁止寫入站點感應';
      } else if (needsGun) {
        sopBox.className = 'rounded-xl border px-3 py-1.5 text-[11px] font-black bg-amber-50 border-amber-400 text-amber-950';
        sopBox.textContent = `🔒 未達開賽時間：${stationTimeGuard.reason}`;
      } else {
        sopBox.className = 'hidden';
        sopBox.innerHTML = '';
      }
    }

    const isWriter = stCode === 'WRITER';
    $('#opWriterPanel').classList.toggle('hidden', !isWriter);
    $('#opTimingPanel').classList.toggle('hidden', isWriter);
    if ($('#opLapFinishStrip')) {
      $('#opLapFinishStrip').classList.toggle('hidden', !(ev.raceType === 'lap_timed' && stCode === 'LAP'));
    }

    if (isWriter) {
      $('#nfcSupportBadge').textContent = 'NDEFReader' in window ? '🟢 支援 Web NFC' : '🟡 模擬演練模式';
      const u = State.currentUser;
      const chipEvs = getChipReadyEvents();
      const availEvs = chipEvs.filter((e) => u.allowedEventId === 'ALL' || !u.allowedEventId || e.eventId === u.allowedEventId || e.eventId === State.opEventId);
      const listEvs = availEvs.length ? availEvs : chipEvs;
      const selEv = $('#writerEventSelect');
      if (selEv) {
        selEv.innerHTML = listEvs.map((e) => {
          const stInfo = C.evaluateChipEventStatus(e, { participants: State.participants, categories: State.categories });
          return `<option value="${e.eventId}" ${e.eventId === ev.eventId ? 'selected' : ''}>${C.escapeHtml(C.formatChipEventOptionLabel(e, stInfo))}</option>`;
        }).join('');
      }
      if ($('#writerRaceStartBadge')) {
        const wSched = C.getEventScheduleSummary(ev, State.categories);
        $('#writerRaceStartBadge').textContent = wSched.isStaggered
          ? `🏁 起跑：${wSched.earliestStartStr || '尚未設定'} 起（分組開跑）`
          : `🏁 起跑：${ev.raceStart || '尚未設定'}`;
      }
      const checkedCnt = paid.filter((p) => p.checkinStatus === 'checked_in').length;
      const uncheckedCnt = Math.max(0, paid.length - checkedCnt);
      const chkPct = paid.length ? Math.round((checkedCnt / paid.length) * 100) : 0;
      if ($('#writerStatsBar')) {
        $('#writerStatsBar').innerHTML = `
          <span class="px-2 py-1 rounded bg-slate-100 text-slate-800">總人數 ${paid.length}</span>
          <span class="px-2 py-1 rounded bg-amber-100 text-amber-900">⏳ 未報到 ${uncheckedCnt}</span>
          <span class="px-2 py-1 rounded bg-emerald-100 text-emerald-900">✅ 已報到 ${checkedCnt} (${chkPct}%)</span>`;
      }
      renderWriterList();
      renderWriterSelected();
    } else {
      $('#lockedStationCodeBadge').textContent = stCode;
      $('#opCooldownSec').value = ev.debounceSeconds || 15;
      // 延遲渲染（Lazy Render）：收合區塊僅更新摘要字，展開時才建立大筆 DOM，確保進站秒開
      updateOpFallbackStatsOnly(ev, stCode, snap);
      if ($('#opManualFallbackBox')?.open) renderOpFallbackPicker(ev, stCode, snap);
      if ($('#opSimTestBox')?.open) renderOpSimQuickButtons(ev, stCode, snap);
      renderOpLogs(snap);
    }
  }

  function updateOpFallbackStatsOnly(ev, stCode, snap) {
    const statsEl = $('#opFallbackStats');
    if (!statsEl || !snap) return;
    if (stCode === 'LAP') {
      statsEl.textContent = `可計圈 ${snap.manualEligible.length} 人｜已排除完賽/棄賽 ${snap.paid.length - snap.manualEligible.length} 人`;
    } else {
      statsEl.textContent = `未過本站 ${snap.pending.length} 人（已排除已過 ${snap.passed.length} 人${snap.dnf.length ? `・棄賽 ${snap.dnf.length} 人` : ''}）`;
    }
  }

  function renderOpSimQuickButtons(ev, stCode, snapInput = null) {
    const box = $('#quickRunnerButtons');
    if (!box || !ev) return;
    const snap = snapInput || buildOpStationSnapshot(ev, stCode);
    const showList = snap.manualEligible.length ? snap.manualEligible : snap.paid;
    const capped = showList.slice(0, 40);
    box.innerHTML = capped.map((p) => {
      const bibU = String(p.bibNumber).toUpperCase();
      const done = stCode === 'CHECKIN' ? p.checkinStatus === 'checked_in' : snap.passedBibSet.has(bibU);
      return `
        <button data-op-scan="${C.escapeHtml(p.bibNumber)}" class="px-2.5 py-1 rounded-lg border text-xs font-bold mono transition ${done ? 'bg-emerald-50 border-emerald-400 text-emerald-900 hover:bg-emerald-600 hover:text-white' : 'bg-white border-amber-300 hover:bg-slate-900 hover:text-white'}">
          ${done ? '✓ ' : ''}${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}
        </button>`;
    }).join('') + (showList.length > 40 ? `<span class="text-[10px] text-amber-800 self-center">（僅顯示前 40 位未過選手，其餘可直接輸入號碼布測試）</span>` : '')
      || '<span class="text-xs text-amber-800">本場尚無可模擬之未過站選手</span>';
  }

  function renderOpFallbackPicker(ev, stCode, snapInput = null) {
    const sel = $('#opManualRunnerSelect');
    const searchEl = $('#opManualPickerSearch');
    if (!sel || !ev) return;
    const snap = snapInput || buildOpStationSnapshot(ev, stCode);
    const catMap = snap.catMap;
    const q = (searchEl?.value || '').trim().toUpperCase();
    // 嚴格僅列「尚未過本站且未 DNF」選手（LAP 站則列尚未 FINISH/DNF 之在場選手）
    const basePool = snap.manualEligible;
    const filtered = q
      ? basePool.filter((p) => `${p.bibNumber} ${p.name} ${catMap.get(p.catId) || ''}`.toUpperCase().includes(q))
      : basePool;
    const statsEl = $('#opFallbackStats');
    if (statsEl) {
      if (q) {
        statsEl.textContent = `符合 ${filtered.length} / 未過 ${basePool.length} 人（已排除已過 ${snap.passed.length} 人）`;
      } else {
        updateOpFallbackStatsOnly(ev, stCode, snap);
      }
    }

    const prevVal = sel.value;
    const capped = filtered.slice(0, 200);
    sel.innerHTML = capped.map((p) => {
      const bibU = String(p.bibNumber).toUpperCase();
      const chkTag = String(p.checkinStatus || '').toLowerCase() === 'checked_in' ? '🟢在途' : '⚪未報到';
      const statusTxt = stCode === 'LAP'
        ? `(目前 ${snap.lapCountMap.get(bibU) || 0} 圈)`
        : (stCode === 'CHECKIN' ? '[未報到]' : `[${chkTag}]`);
      const dgInfo = C.getParticipantDowngrade ? C.getParticipantDowngrade(p) : null;
      const dgTxt = dgInfo?.isDowngraded ? ` [⬇️原${dgInfo.fromCatName || dgInfo.originalCategory}]` : '';
      return `<option value="${C.escapeHtml(p.bibNumber)}">${p.bibNumber}｜${C.escapeHtml(p.name)}｜${C.escapeHtml(catMap.get(p.catId) || '')}${C.escapeHtml(dgTxt)} ${statusTxt}</option>`;
    }).join('') + (filtered.length > 200 ? `<option value="" disabled>… 尚有 ${filtered.length - 200} 位，請輸入號碼布或姓名縮小範圍</option>` : '')
      || `<option value="">${q ? '（查無符合之未過站選手）' : (stCode === 'LAP' ? '（本場無可計圈選手）' : '🎉 全數選手均已通過本站！')}</option>`;
    if (capped.some((p) => p.bibNumber === prevVal)) sel.value = prevVal;
  }

  function renderWriterList() {
    const q = ($('#writerSearch').value || '').trim().toUpperCase();
    const flt = $('#writerFilter')?.value || 'all';
    const catMap = new Map(State.categories.map((c) => [c.catId, c.name]));
    const list = State.participants.filter((p) => {
      if (p.eventId !== State.opEventId) return false;
      if (String(p.payStatus).toUpperCase() !== 'PAID') return false;
      if (flt === 'unchecked' && p.checkinStatus === 'checked_in') return false;
      if (flt === 'checked' && p.checkinStatus !== 'checked_in') return false;
      if (!q) return true;
      return `${p.name} ${p.idCard} ${p.bibNumber} ${catMap.get(p.catId) || ''}`.toUpperCase().includes(q);
    }).sort((a, b) => {
      // 未報到優先排在最前面，再依號碼布排序
      const ca = a.checkinStatus === 'checked_in' ? 1 : 0;
      const cb = b.checkinStatus === 'checked_in' ? 1 : 0;
      if (ca !== cb) return ca - cb;
      return String(a.bibNumber || '').localeCompare(String(b.bibNumber || ''), undefined, { numeric: true });
    });
    $('#writerSearchList').innerHTML = list.map((p) => {
      const isPicked = p.participantId === State.selectedWriterPid;
      const isChecked = p.checkinStatus === 'checked_in';
      return `
      <div class="py-2 px-1.5 flex items-center justify-between gap-2 ${isPicked ? 'bg-indigo-50 rounded-lg' : ''}">
        <div class="min-w-0">
          <div class="font-bold flex flex-wrap items-center gap-1">
            <span class="mono">${p.bibNumber || '未配號'}</span>
            <span>${C.escapeHtml(p.name)}</span>
            <span class="px-1 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">${C.escapeHtml(catMap.get(p.catId) || '')}</span>
          </div>
          <div class="text-[10px] mt-0.5">
            <span class="px-1.5 py-0.5 rounded font-bold ${isChecked ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${isChecked ? '✅ 已報到' : '⏳ 未報到'}</span>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button data-pick-writer="${p.participantId}" class="px-2.5 py-1.5 rounded-lg ${isChecked ? 'bg-sky-600 hover:bg-sky-500' : 'bg-emerald-600 hover:bg-emerald-500'} text-white font-black text-[11px] shadow-xs whitespace-nowrap">${isChecked ? '🔄 重寫晶片' : '📡 寫卡＋報到'}</button>
          <button data-writer-toggle-chk="${p.participantId}" class="px-2 py-1.5 rounded-lg font-bold text-[11px] whitespace-nowrap ${isChecked ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-slate-800 text-white'}">${isChecked ? '取消報到' : '報到'}</button>
        </div>
      </div>`;
    }).join('') || '<p class="text-slate-400 text-center py-6">此場次無符合條件之選手</p>';
  }

  function renderWriterSelected() {
    const p = State.idxById.get(State.selectedWriterPid);
    const box = $('#writerSelectedCard');
    if (!p || p.eventId !== State.opEventId) {
      box.className = 'p-3.5 rounded-xl bg-slate-50 border border-dashed text-sm text-slate-500';
      box.textContent = '請從左側場次名單點選選手「帶入寫卡」或直接按「✅ 報到」。';
      return;
    }
    const cat = State.categories.find((c) => c.catId === p.catId);
    const isChecked = p.checkinStatus === 'checked_in';
    const cleanUid = C.normalizeChipUid(p.chipUid);
    const previewPayload = C.NFC.encodeChipPayload({ name: p.name, idNumber: p.idCard, bib: p.bibNumber });
    box.className = 'p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-sm space-y-1';
    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="font-black text-slate-900">${p.bibNumber || '未配號'} · ${C.escapeHtml(p.name)} <span class="text-xs font-bold text-slate-600">(${C.escapeHtml(cat?.name || '')})</span></div>
        <span class="px-2 py-0.5 rounded-full text-xs font-black ${isChecked ? 'bg-emerald-600 text-white' : 'bg-amber-200 text-amber-950'}">${isChecked ? '✅ 已完成現場報到' : '⏳ 尚未報到'}</span>
      </div>
      <div class="text-xs mono text-slate-700">NDEF 字串：<b>${C.escapeHtml(C.maskNdefPayload(previewPayload))}</b> ｜ 真實 UID：<b>${cleanUid ? C.escapeHtml(cleanUid) : (p.chipWrittenAt ? '📝 NDEF已寫(尚未綁定UID)' : '尚未綁定')}</b></div>`;
  }

  async function setWriterRunnerCheckin(p, checked) {
    if (!p) return toast('請先從左側名單選取一位選手', 'warn');
    if (String(p.payStatus).toUpperCase() !== 'PAID') return toast('未繳費選手禁止辦理現場報到！', 'error');
    p.checkinStatus = checked ? 'checked_in' : 'pending';
    await C.TurDB.put('participants', p);
    await enqueueSync('updateParticipant', { participantId: p.participantId, checkinStatus: p.checkinStatus });
    // 取消報到時同步作廢本機 CHECKIN 感應紀錄（後端 handleBatchUpdateParticipants 已會自動聯動作廢雲端 CHECKIN，作業員不須多送僅限管理員之 adjustTimingLog）
    if (!checked && p.bibNumber) {
      const bibU = String(p.bibNumber || '').trim().toUpperCase();
      const isAdminOrOrg = State.currentUser?.role === 'super_admin' || State.currentUser?.role === 'organizer';
      for (const l of State.timingLogs) {
        if (l && l.eventId === p.eventId && String(l.bibNumber || '').trim().toUpperCase() === bibU && String(l.stationCode || '').trim().toUpperCase() === 'CHECKIN' && l.isValid !== false) {
          l.isValid = false;
          await C.TurDB.put('timingLogs', l);
          if (isAdminOrOrg) {
            await enqueueSync('adjustTimingLog', { log: l });
          }
        }
      }
      setWriterSenseBanner('done', {
        title: `↩️ 已取消報到：${p.bibNumber} ${p.name}`,
        sub: '已同步更新為未報到狀態'
      });
    }
    appendWriterLog(`${checked ? '✅ [報到管制] 已標記報到' : '↩️ [報到管制] 已改為未報到'}：${p.bibNumber} ${p.name}`);
    renderOperatorStation();
    toast(`${checked ? '✅ 已完成現場報到' : '↩️ 已取消報到'}：${p.bibNumber} ${p.name}`, checked ? 'success' : 'info');
  }

  function showChipInspectResult(p, rawUid, rawPayload, opts = {}) {
    const card = $('#writerInspectCard');
    if (!card) return;
    card.classList.remove('hidden');
    if (!p) {
      card.className = 'p-3.5 rounded-xl bg-rose-50 border-2 border-rose-400 text-xs space-y-1';
      card.innerHTML = `<div class="font-black text-rose-800">🔴 讀取結果：查無本場次對應選手（非本場晶片）</div><div class="mono text-rose-700">UID：${C.escapeHtml(rawUid || '-')} ｜ NDEF：${C.escapeHtml(C.maskNdefPayload(rawPayload) || '空')}</div>`;
      return;
    }
    const cat = State.categories.find((c) => c.catId === p.catId);
    const logs = State.timingLogs.filter((l) => l.eventId === State.opEventId && l.bibNumber === p.bibNumber && l.isValid !== false);
    const passedTxt = logs.length ? logs.map((l) => `${l.stationCode}(${String(l.sensedTime).slice(11)})`).join(' → ') : '尚無賽道感應紀錄';
    card.className = 'p-3.5 rounded-xl bg-sky-50 border-2 border-sky-400 text-xs space-y-1';
    card.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="font-black text-sky-950 text-sm">🔍 晶片讀取檢視：${p.bibNumber || '未配號'} ${C.escapeHtml(p.name)} (${C.escapeHtml(cat?.name || '-')})</span>
        <span class="px-2 py-0.5 rounded-full font-bold ${p.checkinStatus === 'checked_in' ? 'bg-emerald-600 text-white' : 'bg-amber-200 text-amber-950'}">${p.checkinStatus === 'checked_in' ? '✅ 已報到' : '⏳ 未報到'}</span>
      </div>
      <div class="mono text-slate-700">UID：<b>${C.escapeHtml(rawUid || p.chipUid || '-')}</b> ｜ NDEF：<b>${C.escapeHtml(C.maskNdefPayload(rawPayload || `${p.name}|${p.idCard}`))}</b> ｜ 繳費：<b>${p.payStatus}</b></div>
      <div class="text-slate-600">賽道紀錄：<span class="mono">${C.escapeHtml(passedTxt)}</span></div>
      ${opts.overridden ? '<div class="text-[11px] font-bold text-emerald-700">✅ 已覆寫並完成報到／寫卡</div>' : ''}`;
  }

  function appendWriterLog(msg) {
    const d = document.createElement('div');
    d.textContent = `[${C.formatDateTime().slice(11)}] ${msg}`;
    $('#writerLogBox').prepend(d);
  }

  function setActiveWriterBtn(mode) {
    const btnMap = {
      write: { sel: '#btnNfcWriteNtag', html: '📡 請感應晶片<div class="text-[10px] font-bold mt-0.5">寫入 NTAG 中</div>' },
      verify: { sel: '#btnNfcVerifyWrite', html: '📡 請感應晶片<div class="text-[10px] font-bold mt-0.5">回讀驗證中</div>' },
      uid: { sel: '#btnNfcBindUid', html: '📡 請感應晶片<div class="text-[10px] font-bold mt-0.5">讀取 UID 中</div>' }
    };
    $$('.nfc-action-btn').forEach((b) => setNfcBtnSensing(b, false));
    const cfg = btnMap[mode];
    if (cfg) setNfcBtnSensing(cfg.sel, true, cfg.html);
  }

  let opStationRefreshTimer = null;
  function scheduleOpStationRefresh() {
    if (opStationRefreshTimer) clearTimeout(opStationRefreshTimer);
    opStationRefreshTimer = setTimeout(() => {
      opStationRefreshTimer = null;
      if (State.activeView === 'operator-station') renderOperatorStation();
    }, 1200);
  }

  function setWriterSenseBanner(state = 'hide', { title = '', sub = '', allowCancel = false } = {}) {
    const bn = $('#writerSenseBanner');
    if (!bn) return;
    if (state === 'hide') {
      bn.classList.add('hidden');
      bn.innerHTML = '';
      return;
    }
    bn.classList.remove('hidden');
    if (state === 'waiting') {
      bn.className = 'p-3.5 rounded-xl bg-emerald-200 border-4 border-emerald-600 text-center text-black shadow-lg space-y-1';
      bn.innerHTML = `
        <div class="text-xl sm:text-2xl font-black text-black">${C.escapeHtml(title || '📡 請感應晶片')}</div>
        ${sub ? `<div class="text-xs sm:text-sm font-black text-emerald-950">${C.escapeHtml(sub)}</div>` : ''}
        ${allowCancel ? '<div class="pt-0.5"><button type="button" data-cancel-writer-nfc="1" class="px-3 py-1 rounded-lg bg-slate-900/85 hover:bg-slate-900 text-white text-xs font-black">✕ 取消</button></div>' : ''}`;
      const cBtn = bn.querySelector('[data-cancel-writer-nfc]');
      if (cBtn) cBtn.onclick = () => { if (C.NFC?.cancelActiveOperation) C.NFC.cancelActiveOperation(); };
    } else if (state === 'done') {
      bn.className = 'p-2.5 rounded-xl bg-emerald-50 border-2 border-emerald-500 text-center text-emerald-950 space-y-0.5';
      bn.innerHTML = `
        <div class="text-sm sm:text-base font-black text-emerald-800">${C.escapeHtml(title || '✅ 寫入完成')}</div>
        ${sub ? `<div class="text-xs font-bold text-emerald-900">${C.escapeHtml(sub)}</div>` : ''}`;
    } else if (state === 'error') {
      bn.className = 'p-2.5 rounded-xl bg-rose-50 border-2 border-rose-500 text-center text-rose-900 space-y-0.5';
      bn.innerHTML = `
        <div class="text-sm font-black">${C.escapeHtml(title || '❌ 寫入失敗')}</div>
        ${sub ? `<div class="text-xs font-bold">${C.escapeHtml(sub)}</div>` : ''}`;
    }
  }

  async function runChipWrite(mode, sim = false) {
    if (C.NFC.isBusy && !sim) {
      // 支援直接切換下一位選手寫卡：先自動取消前一次等待再無縫啟動本次操作
      C.NFC.cancelActiveOperation();
    }
    setActiveWriterBtn(mode);
    const ev = State.events.find((e) => e.eventId === State.opEventId);
    if (ev && ev.status === 'finished') {
      Feedback.error();
      setActiveWriterBtn('');
      return toast('🔒 階段 5 結案鎖定：本活動已結案，禁止寫入或異動晶片！', 'error');
    }
    const p = State.idxById.get(State.selectedWriterPid);
    const autoChk = Boolean($('#writerAutoCheckin')?.checked);
    if (!p) { setActiveWriterBtn(''); return toast('請先從名單點選一位選手', 'warn'); }
    if (String(p.payStatus).toUpperCase() !== 'PAID' || !p.bibNumber) {
      Feedback.error();
      setActiveWriterBtn('');
      appendWriterLog(`🔴 [階段 2 繳費防呆攔截] ${p.name} 尚未繳費(PAID)或未配發號碼布，禁止發卡寫入晶片！`);
      return toast('🔒 階段 2 防呆管制：未繳費或未配號選手禁止寫入晶片！', 'error');
    }
    if (!sim && !('NDEFReader' in window)) { setActiveWriterBtn(''); return toast('請使用 Android Chrome 或點擊下方模擬按鈕', 'warn'); }

    if (!sim) {
      const modeTitle = mode === 'verify' ? '📡 請感應晶片（回讀驗證）' : (mode === 'uid' ? '📡 請感應晶片（綁定 UID）' : '📡 請感應晶片');
      setWriterSenseBanner('waiting', {
        title: modeTitle,
        sub: `${p.bibNumber || ''} ${p.name}｜請將晶片緊貼手機背面感應區`,
        allowCancel: true
      });
    }

    const applyPostWrite = async (target, rawUidVal, { markWritten = false } = {}) => {
      const cleanUid = C.normalizeChipUid(rawUidVal);
      let overriddenOwner = null;
      if (cleanUid) {
        // 免詢問覆寫：若此 UID 原綁定於他人，直接解除原綁定並覆寫為新選手
        const owner = C.findChipUidOwner(State.participants, State.opEventId, cleanUid, target.participantId);
        if (owner) {
          owner.chipUid = '';
          await C.TurDB.put('participants', owner);
          await enqueueSync('updateParticipant', { participantId: owner.participantId, chipUid: '' }, false);
          overriddenOwner = owner;
          appendWriterLog(`🔓 已解除原持卡人 ${owner.bibNumber || ''} ${owner.name} 之 UID 綁定（✅ 已覆寫並完成報到／寫卡）`);
        }
        target.chipUid = cleanUid;
      } else if (C.isPlaceholderChipUid(target.chipUid)) {
        // 清理歷史殘留假字串（例如 NDEF-WRITTEN）
        target.chipUid = '';
      }
      if (markWritten) target.chipWrittenAt = C.formatDateTime(C.getSyncedDate());
      if (autoChk && target.checkinStatus !== 'checked_in') {
        target.checkinStatus = 'checked_in';
        const hasChkLog = State.timingLogs.some((l) => l.eventId === State.opEventId && l.bibNumber === target.bibNumber && l.stationCode === 'CHECKIN' && l.isValid !== false);
        if (!hasChkLog && target.bibNumber) {
          const chkLog = {
            logId: `LOG-${C.getSyncedNow()}-${target.bibNumber}-CHECKIN`, eventId: State.opEventId, stationCode: 'CHECKIN',
            bibNumber: target.bibNumber, idCardHash: await C.sha256Hex(target.idCard || ''),
            sensedTime: C.formatDateTime(C.getSyncedDate()), lapCount: 0, operator: State.currentUser?.username || 'writer',
            source: 'write_auto', isValid: true, note: overriddenOwner ? '發卡寫入同步報到（已覆寫舊卡）' : '發卡寫入同步報到'
          };
          State.timingLogs.push(chkLog);
          await C.TurDB.put('timingLogs', chkLog);
          await enqueueSync('addTimingLog', chkLog, false);
        }
      }
      await C.TurDB.put('participants', target);
      rebuildIndices(State.opEventId);
      await enqueueSync('updateParticipant', { participantId: target.participantId, chipUid: target.chipUid, checkinStatus: target.checkinStatus }, true);
      renderOperatorStation();
      return { saved: true, cleanUid: target.chipUid, overriddenOwner };
    };

    try {
      if (mode === 'verify') {
        appendWriterLog(`✅ [回讀驗證] 請將剛寫入的晶片貼近背面（核對 ${p.name}）…`);
        const tag = await C.NFC.readSingleTag((step) => appendWriterLog(step));
        const rId = String(tag.parsed?.idNumber || '').trim().toUpperCase();
        const rBib = String(tag.parsed?.bib || '').trim().toUpperCase();
        const expId = String(p.idCard || '').trim().toUpperCase();
        const expBib = String(p.bibNumber || '').trim().toUpperCase();
        const matched = (expId && rId === expId) || (!expId && expBib && rBib === expBib);
        if (!matched) {
          throw new Error(`回讀不符！卡片內容「${C.maskNdefPayload(tag.raw) || '空'}」與 ${p.bibNumber} ${p.name} 不一致`);
        }
        const saveRes = await applyPostWrite(p, tag.nfcUid || p.chipUid, { markWritten: true });
        if (saveRes.cancelled) return;
        const ovSuffix = saveRes.overriddenOwner ? ' · ✅ 已覆寫並完成報到／寫卡' : '';
        C.NFC.sound.beepWriteVerified();
        showChipInspectResult(p, tag.nfcUid || C.normalizeChipUid(p.chipUid), tag.raw, { overridden: Boolean(saveRes.overriddenOwner) });
        appendWriterLog(`🟢 回讀驗證 100% 一致！真實 UID=${tag.nfcUid || '（此卡未回傳 UID，已核對 NDEF）'}${ovSuffix}`);
        toast(`✅ 回讀驗證通過！${tag.nfcUid ? `UID=${tag.nfcUid}` : 'NDEF 一致'}${ovSuffix}`, 'success');
        return;
      }

      if (mode === 'write') {
        const payload = C.NFC.encodeChipPayload({ name: p.name, idNumber: p.idCard, bib: p.bibNumber });
        if (sim) {
          const res = await C.NFC.mockWriteChip({ name: p.name, idNumber: p.idCard, bib: p.bibNumber });
          const saveRes = await applyPostWrite(p, C.normalizeChipUid(p.chipUid) || res.nfcUid, { markWritten: true });
          if (saveRes.cancelled) return;
          const ovSuffix = saveRes.overriddenOwner ? ' · ✅ 已覆寫並完成報到／寫卡' : '';
          appendWriterLog(`✅ [模擬寫入+回讀驗證通過] NDEF="${C.maskNdefPayload(payload)}" UID=${p.chipUid}${autoChk ? '｜已同步報到' : ''}${ovSuffix}`);
          showChipInspectResult(p, p.chipUid, payload, { overridden: Boolean(saveRes.overriddenOwner) });
          return;
        }
        // 單次靠卡極速寫入（0.3 秒完成，免除 15 秒二次回讀卡頓；如需補綁 UID 可按「✅ 回讀」或「🔗 綁UID」）
        const res = await C.NFC.writeChip(
          { name: p.name, idNumber: p.idCard, bib: p.bibNumber },
          { onStep: (step) => appendWriterLog(step) }
        );
        const saveRes = await applyPostWrite(p, C.normalizeChipUid(p.chipUid), { markWritten: true });
        if (saveRes.cancelled) return;
        const ovSuffix = saveRes.overriddenOwner ? ' · ✅ 已覆寫舊卡' : '';
        showChipInspectResult(p, C.normalizeChipUid(p.chipUid), res.raw, { overridden: Boolean(saveRes.overriddenOwner) });
        setWriterSenseBanner('done', {
          title: `✅ 寫卡＋報到完成：${p.bibNumber || ''} ${p.name}`,
          sub: '可直接點選下一位選手「📡 寫卡＋報到」'
        });
        appendWriterLog(`🟢 晶片寫入完成！${p.bibNumber || ''} ${p.name}${autoChk ? '｜已同步報到' : ''}${ovSuffix}`);
        toast(`✅ 寫卡完成：${p.bibNumber || ''} ${p.name}${autoChk ? '（已報到）' : ''}`, 'success');
      } else if (mode === 'uid') {
        if (sim) {
          const newUid = `MF:${Math.random().toString(16).slice(2, 4).toUpperCase()}:AA:11`;
          const saveRes = await applyPostWrite(p, newUid);
          if (saveRes.cancelled) return;
          const ovSuffix = saveRes.overriddenOwner ? ' · ✅ 已覆寫並完成報到／寫卡' : '';
          C.NFC.sound.beepWriteVerified();
          appendWriterLog(`🔗 [模擬 UID 綁定] ${p.name} -> ${p.chipUid}${autoChk ? '｜已同步報到' : ''}${ovSuffix}`);
          showChipInspectResult(p, p.chipUid, `${p.name}|${p.idCard}`, { overridden: Boolean(saveRes.overriddenOwner) });
        } else {
          appendWriterLog('🔗 請貼近唯讀晶片讀取硬體 UID…');
          const tag = await C.NFC.readSingleTag((step) => appendWriterLog(step));
          if (!tag.nfcUid) throw new Error('此晶片未回傳硬體 UID');
          const saveRes = await applyPostWrite(p, tag.nfcUid);
          if (saveRes.cancelled) return;
          const ovSuffix = saveRes.overriddenOwner ? ' · ✅ 已覆寫並完成報到／寫卡' : '';
          C.NFC.sound.beepWriteVerified();
          appendWriterLog(`🔗 UID 綁定成功：${tag.nfcUid}${autoChk ? '｜已同步報到' : ''}${ovSuffix}`);
          showChipInspectResult(p, tag.nfcUid, `${p.name}|${p.idCard}`, { overridden: Boolean(saveRes.overriddenOwner) });
          toast(`🔗 UID 綁定成功：${tag.nfcUid}${ovSuffix}`, 'success');
        }
      }
    } catch (err) {
      const isCancelled = /取消|abort/i.test(String(err?.message || ''));
      if (isCancelled) {
        setWriterSenseBanner('hide');
        return;
      }
      C.NFC.sound.beepError();
      setWriterSenseBanner('error', { title: '❌ 寫卡／讀取失敗', sub: err.message });
      appendWriterLog(`🔴 ${mode === 'verify' ? '回讀驗證' : (mode === 'uid' ? 'UID 綁定' : '寫入')}失敗：${err.message}`);
      toast(err.message, 'error');
    } finally {
      setActiveWriterBtn('');
    }
  }

  function renderOpLogs(snapInput = null) {
    const ev = State.events.find((e) => e.eventId === State.opEventId);
    const listBox = $('#recentLogsList');
    if (!ev || !listBox) return;
    const stCode = State.opLockedStation;
    const snap = snapInput || buildOpStationSnapshot(ev, stCode);
    const tab = ['pending', 'passed', 'dnf'].includes(State.opRosterTab) ? State.opRosterTab : 'pending';

    if ($('#opTabCntPending')) $('#opTabCntPending').textContent = String(snap.pending.length);
    if ($('#opTabCntPassed')) $('#opTabCntPassed').textContent = String(snap.passed.length);
    if ($('#opTabCntDnf')) $('#opTabCntDnf').textContent = String(snap.dnf.length);

    $$('[data-op-roster-tab]').forEach((btn) => {
      const k = btn.dataset.opRosterTab;
      const active = k === tab;
      if (active) {
        btn.className = k === 'pending'
          ? 'py-1.5 px-1 rounded-md bg-amber-400 text-slate-950 shadow-xs transition'
          : (k === 'passed'
            ? 'py-1.5 px-1 rounded-md bg-emerald-500 text-white shadow-xs transition'
            : 'py-1.5 px-1 rounded-md bg-rose-600 text-white shadow-xs transition');
      } else {
        btn.className = 'py-1.5 px-1 rounded-md text-slate-600 hover:bg-white transition';
      }
    });

    const catSel = $('#opRosterCatFilter');
    if (catSel) {
      catSel.classList.toggle('hidden', snap.evCats.length <= 1);
      if (catSel.dataset.evId !== ev.eventId) {
        catSel.dataset.evId = ev.eventId;
        catSel.innerHTML = `<option value="all">全部組別</option>` + snap.evCats.map((c) => `<option value="${C.escapeHtml(c.catId)}">${C.escapeHtml(c.name)}</option>`).join('');
        if (State.opRosterCat !== 'all' && !snap.evCats.some((c) => c.catId === State.opRosterCat)) State.opRosterCat = 'all';
        catSel.value = State.opRosterCat;
      }
    }

    const q = ($('#opRosterSearch')?.value || '').trim().toUpperCase();
    const catFlt = State.opRosterCat || 'all';
    const limit = Math.max(60, Number(State.opRosterLimit || 60));

    if (tab === 'pending') {
      const pool = snap.pending.filter((p) => {
        if (catFlt !== 'all' && p.catId !== catFlt) return false;
        if (!q) return true;
        return `${p.bibNumber} ${p.name} ${snap.catMap.get(p.catId) || ''}`.toUpperCase().includes(q);
      });
      if ($('#stationLogCount')) $('#stationLogCount').textContent = `未過 ${pool.length} 人`;
      const slice = pool.slice(0, limit);
      const sig = `P|${ev.eventId}|${stCode}|${catFlt}|${q}|${pool.length}|${slice.map((p) => `${p.participantId}:${p.bibNumber}:${p.checkinStatus}`).join(',')}`;
      if (listBox.dataset.renderSig === sig) return;
      listBox.dataset.renderSig = sig;
      const html = slice.map((p) => {
        const isChk = String(p.checkinStatus || '').toLowerCase() === 'checked_in';
        const cName = snap.catMap.get(p.catId) || '';
        const dgInfo = C.getParticipantDowngrade ? C.getParticipantDowngrade(p) : null;
        return `
          <button type="button" data-op-quick-pass="${C.escapeHtml(p.bibNumber)}" data-op-quick-pid="${C.escapeHtml(p.participantId)}" data-op-quick-name="${C.escapeHtml(p.name)}" class="w-full text-left py-2 px-2 rounded-lg hover:bg-sky-50 active:bg-sky-100 flex items-center justify-between gap-1.5 transition cursor-pointer">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1">
                <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 font-black mono">${C.escapeHtml(p.bibNumber)}</span>
                <span class="font-bold text-slate-900 truncate">${C.escapeHtml(p.name)}</span>
                ${cName ? `<span class="px-1 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">${C.escapeHtml(cName)}</span>` : ''}
                ${dgInfo?.isDowngraded ? `<span class="px-1 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200 text-[10px] font-bold">⬇️原${C.escapeHtml(dgInfo.fromCatName || dgInfo.originalCategory)}</span>` : ''}
              </div>
              <div class="text-[10px] mt-0.5">
                ${stCode === 'CHECKIN'
                  ? '<span class="text-amber-700 font-bold">⏳ 尚未報到</span>'
                  : (isChk
                    ? '<span class="text-emerald-700 font-bold">🟢 已報到（在途）</span>'
                    : '<span class="text-slate-400 font-semibold">⚪ 尚未報到</span>')}
              </div>
            </div>
            <span class="px-2 py-1 rounded-lg bg-sky-600 text-white font-black text-[11px] shrink-0 shadow-xs">點選補登</span>
          </button>`;
      }).join('');
      const moreBtn = pool.length > slice.length
        ? `<div class="pt-2 text-center"><button type="button" id="btnOpRosterMore" class="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px]">顯示更多（尚餘 ${pool.length - slice.length} 人）</button></div>`
        : '';
      listBox.innerHTML = (html || `<p class="text-emerald-700 font-bold text-center py-6">${q || catFlt !== 'all' ? '查無符合條件之未過站選手' : '🎉 全數在途選手皆已通過本站！'}</p>`) + moreBtn;
      return;
    }

    if (tab === 'passed') {
      const catByBib = snap.catByBib;
      const catIdByBib = new Map();
      snap.paid.forEach((p) => {
        const bu = String(p.bibNumber || '').trim().toUpperCase();
        const bn = /^\d+$/.test(bu) ? String(Number(bu)) : bu;
        catIdByBib.set(bu, p.catId);
        if (bn && bn !== bu && !catIdByBib.has(bn)) catIdByBib.set(bn, p.catId);
      });
      const loggedBibs = new Set();
      snap.stLogsDesc.forEach((l) => {
        const bu = String(l.bibNumber || '').trim().toUpperCase();
        const bn = /^\d+$/.test(bu) ? String(Number(bu)) : bu;
        if (bu) loggedBibs.add(bu);
        if (bn) loggedBibs.add(bn);
      });
      // 若選手已判定完賽／已過（例如 raceStatus === 'finished'）但無本站獨立 log，補齊列示以確保計數與清單一致
      const extraPassedRows = (snap.passed || [])
        .filter((p) => {
          const bu = String(p.bibNumber || '').trim().toUpperCase();
          const bn = /^\d+$/.test(bu) ? String(Number(bu)) : bu;
          return !loggedBibs.has(bu) && (!bn || !loggedBibs.has(bn));
        })
        .map((p) => ({
          logId: `STATUS-${p.participantId}`,
          bibNumber: p.bibNumber,
          sensedTime: '',
          source: 'status_finished',
          isValid: true,
          note: '🏁 已完賽（依選手完賽狀態歸類）',
          _runner: p
        }));
      const combinedLogs = [...snap.stLogsDesc, ...extraPassedRows];
      const logs = combinedLogs.filter((l) => {
        const bibU = String(l.bibNumber || '').trim().toUpperCase();
        const bibN = /^\d+$/.test(bibU) ? String(Number(bibU)) : bibU;
        const cid = l._runner?.catId || catIdByBib.get(bibU) || catIdByBib.get(bibN) || '';
        if (catFlt !== 'all' && cid !== catFlt) return false;
        if (!q) return true;
        const nm = l._runner?.name || snap.nameByBib.get(bibU) || snap.nameByBib.get(bibN) || State.idxByBib.get(bibU)?.name || '';
        return `${bibU} ${nm} ${catByBib.get(bibU) || catByBib.get(bibN) || ''}`.toUpperCase().includes(q);
      });
      if ($('#stationLogCount')) $('#stationLogCount').textContent = `${logs.length} 筆紀錄`;
      const slice = logs.slice(0, limit);
      const sig = `OK|${ev.eventId}|${stCode}|${catFlt}|${q}|${logs.length}|${slice.map((l) => `${l.logId}:${l.sensedTime}:${l.isValid !== false ? 1 : 0}`).join(',')}`;
      if (listBox.dataset.renderSig === sig) return;
      listBox.dataset.renderSig = sig;
      const html = slice.map((l, idx) => {
        const bibKey = String(l.bibNumber || '').trim().toUpperCase();
        const bibN = /^\d+$/.test(bibKey) ? String(Number(bibKey)) : bibKey;
        const runnerObj = l._runner || State.idxByBib.get(bibKey) || null;
        const runnerName = runnerObj?.name || snap.nameByBib.get(bibKey) || snap.nameByBib.get(bibN) || '';
        const cName = catByBib.get(bibKey) || catByBib.get(bibN) || '';
        const dgInfo = runnerObj && C.getParticipantDowngrade ? C.getParticipantDowngrade(runnerObj) : null;
        return `
          <div class="py-1.5 px-1 flex items-start justify-between gap-2 ${idx === 0 && !q ? 'bg-emerald-50/70 rounded-lg' : ''}">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1">
                <b class="mono text-emerald-900 bg-emerald-100 px-1.5 py-0.5 rounded">${C.escapeHtml(l.bibNumber)}</b>
                ${runnerName ? `<span class="font-bold text-slate-900">${C.escapeHtml(runnerName)}</span>` : ''}
                ${cName ? `<span class="px-1 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">${C.escapeHtml(cName)}</span>` : ''}
                ${dgInfo?.isDowngraded ? `<span class="px-1 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200 text-[10px] font-bold">⬇️原${C.escapeHtml(dgInfo.fromCatName || dgInfo.originalCategory)}</span>` : ''}
                ${l.lapCount ? `<span class="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[10px] font-bold">第${l.lapCount}圈</span>` : ''}
                ${l.source === 'manual_fallback' ? '<span class="px-1 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">🛠️補登</span>' : ''}
                ${l.source === 'status_finished' ? '<span class="px-1 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">🏁已完賽</span>' : ''}
                ${l.isValid === false ? '<span class="text-rose-600 font-bold">(無效)</span>' : ''}
              </div>
              ${l.note && l.source === 'manual_fallback' ? `<div class="text-[10px] text-slate-500 truncate">${C.escapeHtml(l.note)}</div>` : ''}
            </div>
            <span class="mono font-bold text-emerald-800 shrink-0">${l.sensedTime ? String(l.sensedTime).slice(11) : '已完賽'}</span>
          </div>`;
      }).join('');
      const moreBtn = logs.length > slice.length
        ? `<div class="pt-2 text-center"><button type="button" id="btnOpRosterMore" class="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px]">顯示更多（尚餘 ${logs.length - slice.length} 筆）</button></div>`
        : '';
      listBox.innerHTML = (html || '<p class="text-slate-400 text-center py-6">尚無本站通過紀錄</p>') + moreBtn;
      return;
    }

    // tab === 'dnf'
    const dnfPool = snap.dnf.filter((x) => {
      if (catFlt !== 'all' && x.p.catId !== catFlt) return false;
      if (!q) return true;
      return `${x.p.bibNumber} ${x.p.name} ${x.catName} ${x.dnfNote}`.toUpperCase().includes(q);
    });
    if ($('#stationLogCount')) $('#stationLogCount').textContent = `棄賽 ${dnfPool.length} 人`;
    const dnfSlice = dnfPool.slice(0, limit);
    const dnfSig = `DNF|${ev.eventId}|${stCode}|${catFlt}|${q}|${dnfPool.length}|${dnfSlice.map((x) => `${x.p.participantId}:${x.dnfAt}:${x.dnfNote}`).join(',')}`;
    if (listBox.dataset.renderSig === dnfSig) return;
    listBox.dataset.renderSig = dnfSig;
    listBox.innerHTML = dnfSlice.map((x) => `
      <div class="py-1.5 flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1">
            <span class="px-1.5 py-0.5 rounded bg-rose-600 text-white mono font-black">${C.escapeHtml(x.p.bibNumber || '-')}</span>
            <span class="font-bold text-slate-900">${C.escapeHtml(x.p.name)}</span>
            <span class="px-1 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">${C.escapeHtml(x.catName)}</span>
          </div>
          <div class="text-[10px] text-rose-800 font-bold mt-0.5 flex flex-wrap items-center gap-1.5">
            <span>📍 ${C.escapeHtml(x.dnfNote || '已棄賽（不須等候通過）')}</span>
            ${x.gps?.valid ? `<a href="${C.escapeHtml(x.gps.navUrl || x.gps.mapsUrl)}" target="_blank" rel="noopener noreferrer" title="一鍵路線導航：${C.escapeHtml(x.dnfCoords || '')}" class="px-1.5 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-black text-[10px] whitespace-nowrap">📍 地圖導航</a>` : ''}
          </div>
        </div>
        <span class="mono text-[10px] text-slate-500 shrink-0">${C.escapeHtml(x.dnfAt ? x.dnfAt.slice(11) : 'DNF')}</span>
      </div>`).join('') || '<p class="text-slate-400 text-center py-6">✅ 目前無選手棄賽通報</p>';
  }

  function resolveParticipantFromScanInput(rawOrTag, scopeEventId = '', preferredPid = '') {
    let displayToken = '';
    let candId = '';
    let candUid = '';
    let candBib = '';
    let rawStr = '';
    const evId = String(scopeEventId || State.opEventId || '').trim();
    if (rawOrTag && typeof rawOrTag === 'object') {
      candId = String(rawOrTag.idNumber || '').trim().toUpperCase();
      candUid = C.normalizeChipUid(rawOrTag.nfcUid);
      candBib = String(rawOrTag.bib || '').trim().toUpperCase();
      rawStr = String(rawOrTag.raw || '').trim().toUpperCase();
      displayToken = candBib || candUid || (rawOrTag.name ? `${rawOrTag.name}|${C.maskIdCard(candId)}` : candId) || rawStr;
    } else {
      rawStr = String(rawOrTag || '').trim().toUpperCase();
      displayToken = rawStr;
      if (rawStr.includes('|')) {
        const parts = rawStr.split('|').map((s) => s.trim());
        const second = parts[1] || '';
        if (second.startsWith('BIB:')) candBib = second.slice(4).trim();
        else if (parts.length >= 3) { candBib = parts[0]; candId = parts[2]; }
        else candId = second;
      } else if (rawStr.startsWith('BIB:')) {
        candBib = rawStr.slice(4).trim();
      } else {
        candBib = rawStr;
        candUid = C.normalizeChipUid(rawStr);
        candId = rawStr;
      }
    }
    const isInScope = (x) => Boolean(x && (!evId || String(x.eventId || '').trim() === evId) && String(x.payStatus || '').toUpperCase() !== 'CANCELLED');
    // 優先依明確傳入之 participantId 鎖定本場選手
    let p = null;
    if (preferredPid) {
      const byPid = State.idxById.get(preferredPid) || State.participants.find((x) => x.participantId === preferredPid) || null;
      if (isInScope(byPid)) p = byPid;
    }
    // 三段級聯比對：① 身分證字號 → ② 實體晶片 UID（忽略假字串）→ ③ 號碼布（皆嚴格驗證屬於本場）
    if (!p && candId) { const x = State.idxByIdCard.get(candId); if (isInScope(x)) p = x; }
    if (!p && candUid) { const x = State.idxByUid.get(candUid); if (isInScope(x)) p = x; }
    if (!p && candBib) { const x = State.idxByBib.get(candBib); if (isInScope(x)) p = x; }
    if (!p && rawStr) {
      const x = State.idxByBib.get(rawStr) || State.idxByUid.get(C.normalizeChipUid(rawStr)) || State.idxByIdCard.get(rawStr) || null;
      if (isInScope(x)) p = x;
    }
    // 索引過期或曾切換場次時，直接回退掃描本場 State.participants
    if (!p && evId) {
      const evParts = State.participants.filter(isInScope);
      if (candId) p = evParts.find((x) => String(x.idCard || '').trim().toUpperCase() === candId) || null;
      if (!p && candUid) p = evParts.find((x) => C.normalizeChipUid(x.chipUid) === candUid) || null;
      if (!p && candBib) p = evParts.find((x) => String(x.bibNumber || '').trim().toUpperCase() === candBib) || null;
      if (!p && rawStr) {
        p = evParts.find((x) => String(x.bibNumber || '').trim().toUpperCase() === rawStr || String(x.idCard || '').trim().toUpperCase() === rawStr) || null;
      }
    }
    return { p, displayToken };
  }

  async function handleOperatorSense(raw, source = 'manual', opts = {}) {
    const t0 = performance.now();
    const stCode = State.opLockedStation;
    const ev = State.events.find((e) => e.eventId === State.opEventId);
    if (!raw || !ev) return;

    const { p, displayToken: token } = resolveParticipantFromScanInput(raw, ev.eventId, opts.participantId || '');
    if (!token && !p) return;

    const banner = $('#senseResultBanner');
    const scrollToSenseBanner = () => {
      try { if (banner && banner.scrollIntoView) banner.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
    };
    // 階段 5 防呆：已結案活動禁止任何感應寫入
    if (ev.status === 'finished') {
      Feedback.error();
      banner.className = 'p-5 rounded-xl bg-rose-100 border-2 border-rose-500 text-center';
      banner.innerHTML = `<div class="text-xs font-bold text-rose-700">🔒 階段 5 結案鎖定攔截</div><div class="text-xl font-black text-rose-900 mt-1">本活動已結案鎖定，禁止寫入站點感應！</div>`;
      toast('🔒 本活動已結案鎖定，禁止寫入站點感應！', 'error');
      scrollToSenseBanner();
      return;
    }
    // 階段 3/4 時間防呆：CHECKIN 可於報名前／開賽前提前報到；其餘管制站須達活動／組別設定之開始日期與時間方可感應
    const preSenseMs = (() => {
      if (opts.customTime) {
        const parsed = C.parseDateTime(String(opts.customTime).trim());
        if (parsed) return parsed.getTime();
      }
      return C.getSyncedNow();
    })();
    const preTimeGuard = C.evaluateStationTimeGuard(ev, stCode, {
      participant: p,
      categories: State.categories,
      senseMs: preSenseMs,
      isCustomTime: Boolean(opts.customTime)
    });
    if (!preTimeGuard.allowed) {
      Feedback.error();
      banner.className = 'p-5 rounded-xl bg-amber-100 border-2 border-amber-500 text-center';
      banner.innerHTML = `<div class="text-xs font-bold text-amber-800">🔒 開賽時間防呆攔截 (${C.escapeHtml(stCode)})</div><div class="text-lg sm:text-xl font-black text-amber-950 mt-1">${C.escapeHtml(preTimeGuard.reason)}</div>`;
      toast(`🔒 ${preTimeGuard.reason}`, 'error');
      scrollToSenseBanner();
      return;
    }
    if (!p || String(p.payStatus).toUpperCase() !== 'PAID' || !p.bibNumber) {
      Feedback.error();
      banner.className = 'p-5 rounded-xl bg-rose-100 border-2 border-rose-500 text-center';
      banner.innerHTML = `<div class="text-xs font-bold text-rose-700">🔴 階段 2 攔截：非本場選手、未繳費或尚未配號</div><div class="text-2xl font-black text-rose-900 mono mt-1">${C.escapeHtml(token || '-')}</div>`;
      toast(`🔴 攔截：找不到本場已繳費配號選手（${token || '-'}）`, 'error');
      scrollToSenseBanner();
      $('#lastSenseLatency').textContent = `${(performance.now() - t0).toFixed(1)} ms`;
      return;
    }

    const cooldownMs = Math.max(1, Number($('#opCooldownSec').value || 15)) * 1000;
    const key = `${stCode}::${p.bibNumber}`;
    const nowMs = C.getSyncedNow();
    if (stCode === 'CHECKIN' && p.checkinStatus === 'checked_in') {
      Feedback.warn();
      banner.className = 'p-5 rounded-xl bg-amber-100 border-2 border-amber-500 text-center';
      banner.innerHTML = `<div class="text-xs font-bold text-amber-800">🟡 重複報到：此選手已完成檢錄</div><div class="text-2xl font-black mono mt-1">${p.bibNumber} ${C.escapeHtml(p.name)}</div>`;
      return;
    }
    const pCat = State.categories.find((c) => c.catId === p.catId);
    const evStationsForCheck = State.stations.filter((s) => s.eventId === ev.eventId);
    const curStationObj = evStationsForCheck.find((s) => String(s.stationCode || '').trim().toUpperCase() === stCode) || null;
    const runnerLogsForCheck = State.timingLogs.filter((l) =>
      l && l.eventId === ev.eventId && l.isValid !== false &&
      String(l.bibNumber || '').trim().toUpperCase() === String(p.bibNumber || '').trim().toUpperCase()
    );
    const seqCheck = (ev.raceType !== 'lap_timed' && pCat && C.checkCategoryStationSequence)
      ? C.checkCategoryStationSequence(pCat, curStationObj || stCode, evStationsForCheck, runnerLogsForCheck)
      : { isExpected: true, isFinishStation: stCode === 'FINISH', skippedStations: [] };
    const isOffRouteStation = Boolean(ev.raceType !== 'lap_timed' && pCat && !seqCheck.isExpected);
    const isEffectiveFinishStation = Boolean(ev.raceType !== 'lap_timed' && !isOffRouteStation && (stCode === 'FINISH' || seqCheck.isFinishStation));

    if (isEffectiveFinishStation && p.raceStatus === 'finished') {
      Feedback.warn();
      banner.className = 'p-5 rounded-xl bg-amber-100 border-2 border-amber-500 text-center';
      banner.innerHTML = `<div class="text-xs font-bold text-amber-800">🟡 階段 4 防重覆衝線：此選手已完賽，保留首次衝線成績</div><div class="text-2xl font-black mono mt-1">${p.bibNumber} ${C.escapeHtml(p.name)}</div>`;
      toast(`🟡 ${p.bibNumber} ${p.name} 已完賽，保留首次衝線紀錄`, 'warn');
      scrollToSenseBanner();
      return;
    }
    if (String(p.raceStatus || '').toLowerCase() === 'dnf') {
      const dnfInfo = C.getParticipantDnfInfo(p);
      Feedback.error();
      banner.className = 'p-3.5 rounded-xl bg-rose-100 border-4 border-amber-500 text-center shadow';
      banner.innerHTML = `
        <div class="text-xs sm:text-sm font-black text-rose-800">⚠️ 注意：此選手已通報棄賽（DNF），請現場確認選手安全狀況！</div>
        <div class="text-2xl sm:text-3xl font-black text-rose-950 mono mt-0.5">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div>
        ${dnfInfo.dnfNote || dnfInfo.dnfAt ? `<div class="text-xs font-bold text-amber-950 mt-0.5">通報時間：${C.escapeHtml(dnfInfo.dnfAt ? dnfInfo.dnfAt.slice(11) : '已標記')}${dnfInfo.dnfNote ? ` ｜ ${C.escapeHtml(dnfInfo.dnfNote)}` : ''}</div>` : ''}`;
      toast(`⚠️ 注意：${p.bibNumber} ${p.name} 已通報棄賽（DNF），請確認安全狀況！`, 'error');
      scrollToSenseBanner();
      return;
    }
    // 計圈賽完賽／限時鎖定防呆：選手已標記 FINISH 或比賽限時已到，嚴禁再新增圈數
    if (stCode === 'LAP' && ev.raceType === 'lap_timed') {
      const lapCat = State.categories.find((c) => c.catId === p.catId);
      const lapLock = C.isLapRaceLockedForRunner(ev, p, lapCat, State.timingLogs, preSenseMs, State.categories);
      if (lapLock.locked) {
        Feedback.error();
        banner.className = 'p-3.5 rounded-xl bg-rose-100 border-2 border-rose-500 text-center';
        banner.innerHTML = `
          <div class="text-xs font-black text-rose-800">🔒 計圈鎖定攔截（禁止再新增圈數）</div>
          <div class="text-2xl font-black text-rose-950 mono mt-0.5">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div>
          <div class="text-xs font-bold text-rose-700 mt-0.5">${C.escapeHtml(lapLock.reason)}</div>`;
        toast(`🔒 ${lapLock.reason}`, 'error');
        return;
      }
    }
    if (!opts.customTime && nowMs - (State.lastScanMap.get(key) || 0) < cooldownMs) {
      Feedback.warn();
      banner.className = 'p-5 rounded-xl bg-amber-100 border-2 border-amber-500 text-center';
      banner.innerHTML = `<div class="text-xs font-bold text-amber-800">🟡 防連點冷卻保護中</div><div class="text-2xl font-black mono mt-1">${p.bibNumber} ${C.escapeHtml(p.name)}</div>`;
      return;
    }

    let senseMs = nowMs;
    const effectiveRaceStart = C.getEffectiveParticipantRaceStart(ev, p, State.categories);
    if (opts.customTime) {
      const ct = String(opts.customTime).trim();
      if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(ct)) {
        return toast('補登時間格式須為 YYYY-MM-DD HH:mm:ss（留空則自動帶入現在時間）', 'error');
      }
      const parsedCt = C.parseDateTime(ct);
      if (!parsedCt) return toast('無效的補登時間', 'error');
      senseMs = parsedCt.getTime();
    }
    const nowStr = C.formatDateTime(new Date(senseMs));

    // 共用順序邏輯提示與嚴格時間防呆檢核（早於鳴槍／時間倒流 → 🔴 硬性攔截；未報到／跑錯站／漏刷前站 → 🟡 軟性提示）
    const seqValidation = C.validateTimingSequence({
      event: ev,
      participant: p,
      category: pCat,
      categories: State.categories,
      stations: State.stations,
      timingLogs: State.timingLogs,
      stationCode: stCode,
      sensedTime: nowStr
    });
    if (!seqValidation.ok) {
      Feedback.error();
      banner.className = 'p-4 rounded-xl bg-rose-100 border-4 border-rose-600 text-center shadow';
      banner.innerHTML = `
        <div class="text-xs sm:text-sm font-black text-rose-800">🔴 嚴格時間防呆攔截（禁止寫入）</div>
        <div class="text-2xl font-black text-rose-950 mono mt-0.5">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div>
        <div class="text-xs sm:text-sm font-bold text-rose-900 mt-1">${C.escapeHtml(seqValidation.blockReason)}</div>`;
      toast(`🔴 ${seqValidation.blockReason}`, 'error', 5500);
      scrollToSenseBanner();
      $('#lastSenseLatency').textContent = `${(performance.now() - t0).toFixed(1)} ms`;
      return;
    }

    // 前站未感應防呆攔截：人工補登直接跳出二次確認視窗，避免手機版按鈕落在畫面最上方造成「看似無效」
    if (seqValidation.needsSkippedConfirm && !opts.allowSkippedOverride) {
      const skipTxt = seqValidation.skippedSummary || (seqValidation.skippedStations || []).map((s) => s.displayLabel || s.name || s.stationCode).join('、');
      if (source === 'manual_fallback') {
        const okOverride = confirm(
          `🛑 前站未感應提醒（尚未寫入）\n\n` +
          `選手：${p.bibNumber} ${p.name}\n` +
          `未感應前站：${skipTxt}\n\n` +
          `請確認為「前站漏登」（非走錯路或抄近路）？\n` +
          `按「確定」立即放行補登本站（${stCode} · ${nowStr.slice(11)}）；按「取消」不寫入。`
        );
        if (okOverride) {
          return handleOperatorSense(p.bibNumber, source, {
            ...opts,
            participantId: p.participantId,
            customTime: nowStr,
            allowSkippedOverride: true,
            reason: opts.reason || '志工確認前站漏登放行'
          });
        }
        toast(`🚫 已取消補登 ${p.bibNumber} ${p.name}（未寫入）`, 'info');
        return;
      }
      Feedback.error();
      const dgInfo = C.getParticipantDowngrade ? C.getParticipantDowngrade(p) : null;
      const catLabel = pCat?.name
        ? `${pCat.name}${dgInfo?.isDowngraded ? `（⬇️原 ${dgInfo.fromCatName || dgInfo.originalCategory} 降組）` : ''}`
        : '';
      banner.className = 'p-4 rounded-xl bg-rose-50 border-4 border-amber-500 text-center shadow-md space-y-2';
      banner.innerHTML = `
        <div class="text-xs sm:text-sm font-black text-rose-800">🛑 前站未感應攔截（尚未寫入・防順序錯亂／違規）</div>
        <div class="text-2xl sm:text-3xl font-black text-slate-950 mono">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div>
        ${catLabel ? `<div class="text-xs font-bold text-slate-700">組別：${C.escapeHtml(catLabel)} ｜ 鎖定感應時間：<span class="mono text-rose-800">${C.escapeHtml(nowStr.slice(11))}</span></div>` : ''}
        <div class="p-2.5 rounded-lg bg-amber-100 border-2 border-amber-400 text-amber-950 text-xs sm:text-sm font-black">
          ⚠️ 未感應前站：${C.escapeHtml(skipTxt)}
        </div>
        <div class="text-[11px] text-slate-700 font-bold leading-relaxed">
          請志工人工確認是否走錯路或超前違規；<b>僅於確認為「前站漏登」時才點選放行寫入</b>（事後再補登前站時間）。
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button type="button" id="btnOpAllowSkippedPass" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow">✅ 確認為前站漏登・放行寫入（保留 ${C.escapeHtml(nowStr.slice(11))}）</button>
          <button type="button" id="btnOpCancelSkippedPass" class="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-black text-xs">✕ 攔截取消（不寫入）</button>
        </div>`;
      const allowBtn = $('#btnOpAllowSkippedPass');
      if (allowBtn) {
        allowBtn.onclick = () => {
          handleOperatorSense(p.bibNumber, source, {
            ...opts,
            participantId: p.participantId,
            customTime: nowStr,
            allowSkippedOverride: true,
            reason: opts.reason || '志工確認前站漏登放行'
          });
        };
      }
      const cancelBtn = $('#btnOpCancelSkippedPass');
      if (cancelBtn) {
        cancelBtn.onclick = () => {
          banner.className = 'p-4 rounded-xl bg-slate-100 border border-slate-300 text-center';
          banner.innerHTML = `<div class="text-xs font-bold text-slate-600">🚫 已取消寫入 ${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}（未留存紀錄），可繼續感應下一位跑者。</div>`;
          toast(`🚫 已攔截取消 ${p.bibNumber} ${p.name}（未寫入）`, 'info');
        };
      }
      toast(`🛑 攔截 ${p.bibNumber} ${p.name}：${skipTxt} 未感應（請志工人工確認）`, 'error', 5500);
      scrollToSenseBanner();
      $('#lastSenseLatency').textContent = `${(performance.now() - t0).toFixed(1)} ms`;
      return;
    }

    State.lastScanMap.set(key, nowMs);
    let lapCount = 0, isValid = true, note = '';
    const reasonPrefix = opts.reason ? `[${opts.allowSkippedOverride ? opts.reason : `手動補登：${opts.reason}`}] ` : '';

    const skippedNames = (!isOffRouteStation && Array.isArray(seqCheck.skippedStations) && seqCheck.skippedStations.length)
      ? seqCheck.skippedStations.map((s) => s.displayLabel || s.name || s.stationCode).join('、')
      : '';

    let participantPatch = null;
    if (isOffRouteStation) {
      // 跑錯站：照常留存安全行蹤紀錄（不污染正常進度，加註 [非本組站點]）
      isValid = false;
      note = reasonPrefix + `🟡 非本站應經組別（此選手為 ${pCat.name}）`;
    } else if (stCode === 'CHECKIN') {
      p.checkinStatus = 'checked_in';
      participantPatch = { participantId: p.participantId, checkinStatus: 'checked_in' };
      note = reasonPrefix + '報到檢錄完成（不計入成績與圈數）';
    } else if (stCode === 'LAP') {
      const cat = pCat;
      // 再次檢核（防手動指定時間超時）：計圈賽逾限時鎖定禁止新增圈數
      const lapLockFinal = C.isLapRaceLockedForRunner(ev, p, cat, State.timingLogs, senseMs, State.categories);
      if (lapLockFinal.locked) {
        Feedback.error();
        banner.className = 'p-3.5 rounded-xl bg-rose-100 border-2 border-rose-500 text-center';
        banner.innerHTML = `<div class="text-xs font-black text-rose-800">🔒 計圈鎖定攔截</div><div class="text-2xl font-black mono mt-0.5">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div><div class="text-xs font-bold text-rose-700 mt-0.5">${C.escapeHtml(lapLockFinal.reason)}</div>`;
        return toast(`🔒 ${lapLockFinal.reason}`, 'error');
      }
      const pBibU = String(p.bibNumber || '').trim().toUpperCase();
      lapCount = State.timingLogs.filter((l) => l.eventId === ev.eventId && String(l.bibNumber || '').trim().toUpperCase() === pBibU && l.stationCode === 'LAP' && l.isValid !== false).length + 1;
      note = reasonPrefix + `第 ${lapCount} 圈有效｜累計 ${(lapCount * Number(ev.lapDistanceKm || cat?.distanceKm || 1)).toFixed(1)} km`;
      // 計圈賽限時內計圈一律維持進行中 (on_track)，絕不提前跳為 finished
      if (p.raceStatus !== 'on_track') {
        p.raceStatus = 'on_track';
        participantPatch = { participantId: p.participantId, raceStatus: 'on_track' };
      }
    } else if (isEffectiveFinishStation) {
      p.raceStatus = 'finished';
      participantPatch = { participantId: p.participantId, raceStatus: 'finished' };
      const startDt = C.parseDateTime(effectiveRaceStart);
      const sec = startDt ? Math.round((senseMs - startDt.getTime()) / 1000) + Number(p.penaltySeconds || 0) : null;
      note = reasonPrefix + `🏁 衝線完賽！整數秒成績 ${C.formatDuration(sec)}`;
    } else {
      if (p.raceStatus === 'dns') {
        p.raceStatus = 'on_track';
        participantPatch = { participantId: p.participantId, raceStatus: 'on_track' };
      }
      note = reasonPrefix + `通過 ${stCode} 檢查站`;
    }
    if (seqValidation.noteTags && seqValidation.noteTags.length) {
      note = C.appendTimingNoteTags(note, seqValidation.noteTags);
    }

    const log = {
      logId: `LOG-${nowMs}-${Math.floor(100 + Math.random() * 900)}-${p.bibNumber}-${stCode}`, eventId: ev.eventId, stationCode: stCode,
      bibNumber: p.bibNumber, idCardHash: await getCachedIdCardHash(p.idCard || ''), sensedTime: nowStr,
      lapCount, operator: State.currentUser?.username || 'operator', source, isValid, note
    };
    State.timingLogs.push(log);
    lastOperatorSenseAt = Date.now();
    State._dataRev = (State._dataRev || 0) + 1;
    if (getZ()?.invalidateZ1Cache) getZ().invalidateZ1Cache();
    // NFC 刷卡一律走 150ms 微批次通道（即使含 participantPatch），避免連刷多人拆成多筆 POST 搶鎖；手動補登則立即送出
    const shouldImmediateSync = source !== 'nfc';

    // 0ms 樂觀更新（Optimistic UI）：先立刻刷新「未過 → 已過」與狀態膠囊，再於背景非同步落盤 IndexedDB 與推送雲端，手機點補登／刷卡完全不卡鎖
    const postSnap = buildOpStationSnapshot(ev, stCode);
    renderOpLiveStatusBar(ev, postSnap);
    renderOpLogs(postSnap);
    updateOpFallbackStatsOnly(ev, stCode, postSnap);
    if ($('#opManualFallbackBox')?.open) renderOpFallbackPicker(ev, stCode, postSnap);
    if ($('#opSimTestBox')?.open) renderOpSimQuickButtons(ev, stCode, postSnap);
    updateNetworkBadge();
    $('#lastSenseLatency').textContent = `${(performance.now() - t0).toFixed(1)} ms`;

    (async () => {
      try {
        if (participantPatch) {
          await C.TurDB.put('participants', p);
          await enqueueSync('updateParticipant', participantPatch, false);
        }
        await C.TurDB.put('timingLogs', log);
        await enqueueSync('addTimingLog', log, shouldImmediateSync);
      } catch (dbErr) {
        console.error('[TUR OperatorSense DB write error]', dbErr);
        toast('⚠️ 本機儲存空間異常（已保留記憶體紀錄），請盡快執行同步或清理快取', 'warn');
      }
    })();
    const syncTagHtml = `<div id="senseBannerSyncTag" class="mt-1 text-[11px] font-black text-sky-800">${isCloudSyncEnabled() ? '⏳ 已存本機，同步雲端中…' : `📦 已安全暫存本機（目前待傳 ${State.syncQueue.length} 筆）`}</div>`;
    const dgSense = C.getParticipantDowngrade ? C.getParticipantDowngrade(p) : null;
    const dgBannerTagHtml = dgSense?.isDowngraded
      ? `<div class="mt-1 inline-block px-2.5 py-0.5 rounded-full bg-purple-100 border border-purple-300 text-purple-900 text-[11px] font-black">⬇️ 已降組（原 ${C.escapeHtml(dgSense.fromCatName || dgSense.originalCategory)} → 現 ${C.escapeHtml(pCat?.name || '-')} · 依降組組別管制 CP${dgSense.excludeFromRank ? ' · 不計名次' : ''}）</div>`
      : '';
    const hasSoftWarn = Boolean(seqValidation.warnings && seqValidation.warnings.length > 0);
    if (isOffRouteStation) {
      Feedback.warn();
      const offTitle = dgSense?.isDowngraded
        ? `🟡 非降組組別應經 CP（原 ${C.escapeHtml(dgSense.fromCatName || dgSense.originalCategory)} → 現 ${C.escapeHtml(pCat.name)}）`
        : `🟡 非本站應經組別（此選手為 ${C.escapeHtml(pCat.name)}）`;
      banner.className = 'p-3.5 rounded-xl bg-amber-100 border-4 border-amber-500 text-center shadow';
      banner.innerHTML = `<div class="text-xs sm:text-sm font-black text-amber-950">${offTitle}</div><div class="text-2xl sm:text-3xl font-black text-slate-950 mono mt-0.5">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div><div class="text-xs font-bold text-amber-900 mt-0.5">${C.escapeHtml(seqValidation.warningText)}（已保留安全紀錄）</div>${syncTagHtml}`;
      toast(`🟡 ${seqValidation.warningText}`, 'warn');
    } else if (isValid && hasSoftWarn) {
      Feedback.warn();
      banner.className = 'p-3.5 rounded-xl bg-amber-100 border-4 border-amber-500 text-center shadow';
      banner.innerHTML = `
        <div class="text-xs sm:text-sm font-black text-amber-950">${C.escapeHtml(seqValidation.warningText)}</div>
        <div class="text-2xl sm:text-3xl font-black text-slate-950 mono mt-0.5">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div>
        ${dgBannerTagHtml}
        <div class="text-xs font-bold text-amber-900 mt-0.5">✅ 已照常寫入 ${C.escapeHtml(stCode)}（${nowStr.slice(11)}）· ${C.escapeHtml(note)}</div>${syncTagHtml}`;
      toast(`${seqValidation.warningText}（已照常寫入）`, 'warn');
    } else if (isValid) {
      Feedback.success();
      banner.className = 'p-3.5 rounded-xl bg-emerald-100 border-2 border-emerald-500 text-center';
      banner.innerHTML = `<div class="text-xs font-bold text-emerald-800">🟢 ${source === 'manual_fallback' ? '手動補登成功' : '感應成功'} (${C.escapeHtml(stCode)}) · ${nowStr.slice(11)}</div><div class="text-2xl sm:text-3xl font-black text-emerald-950 mono mt-0.5">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div>${dgBannerTagHtml}<div class="text-xs sm:text-sm font-bold text-emerald-800 mt-0.5">${C.escapeHtml(note)}</div>${syncTagHtml}`;
    } else {
      Feedback.warn();
      banner.className = 'p-3.5 rounded-xl bg-amber-100 border-2 border-amber-500 text-center';
      banner.innerHTML = `<div class="text-xs font-bold text-amber-800">🟡 超時無效圈已留存</div><div class="text-2xl font-black mono mt-0.5">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div><div class="text-xs sm:text-sm font-bold text-rose-700 mt-0.5">${C.escapeHtml(note)}</div>${syncTagHtml}`;
    }
    updateOpSyncStatusBar();
    scheduleOpStationRefresh();
  }

  async function markLapRunnerEarlyFinish(rawToken) {
    const ev = State.events.find((e) => e.eventId === State.opEventId);
    if (!ev || ev.raceType !== 'lap_timed') return;
    if (ev.status === 'finished') return toast('🔒 本活動已結案鎖定', 'error');
    const { p } = resolveParticipantFromScanInput(rawToken);
    if (!p || String(p.payStatus || '').toUpperCase() !== 'PAID' || !p.bibNumber) {
      return toast('查無本場已繳費配號選手，請確認號碼布', 'error');
    }
    if (String(p.raceStatus || '').toLowerCase() === 'finished') {
      return toast(`ℹ️ ${p.bibNumber} ${p.name} 已標記 FINISH 完賽`, 'info');
    }
    if (String(p.raceStatus || '').toLowerCase() === 'dnf') {
      return toast(`⚠️ ${p.bibNumber} ${p.name} 已通報棄賽（DNF）`, 'warn');
    }
    const validLaps = State.timingLogs.filter((l) => l.eventId === ev.eventId && String(l.bibNumber).toUpperCase() === String(p.bibNumber).toUpperCase() && l.stationCode === 'LAP' && l.isValid !== false).length;
    if (!confirm(`🏁 確認將計圈選手提前標記 FINISH 完賽？\n\n選手：${p.bibNumber} ${p.name}\n目前已計有效圈數：${validLaps} 圈\n\n標記後將轉為「已完賽」，並鎖定禁止再為此選手新增圈數。`)) return;

    const nowStr = C.formatDateTime(C.getSyncedDate());
    p.raceStatus = 'finished';
    await C.TurDB.put('participants', p);
    await enqueueSync('updateParticipant', { participantId: p.participantId, raceStatus: 'finished' }, false);
    const finLog = {
      logId: `LOG-${C.getSyncedNow()}-${p.bibNumber}-FINISH`,
      eventId: ev.eventId,
      stationCode: 'FINISH',
      bibNumber: p.bibNumber,
      idCardHash: await C.sha256Hex(p.idCard || ''),
      sensedTime: nowStr,
      lapCount: validLaps,
      operator: State.currentUser?.username || 'operator',
      source: 'manual',
      isValid: true,
      note: `計圈賽提前結束 FINISH（累計 ${validLaps} 圈）`
    };
    State.timingLogs.push(finLog);
    State._dataRev = (State._dataRev || 0) + 1;
    await C.TurDB.put('timingLogs', finLog);
    await enqueueSync('addTimingLog', finLog, true);
    const banner = $('#senseResultBanner');
    if (banner) {
      banner.className = 'p-3.5 rounded-xl bg-indigo-100 border-2 border-indigo-500 text-center';
      banner.innerHTML = `<div class="text-xs font-black text-indigo-800">🏁 已標記 FINISH 提前完賽（已鎖定禁止再計圈）</div><div class="text-2xl sm:text-3xl font-black text-indigo-950 mono mt-0.5">${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}</div><div class="text-xs font-bold text-indigo-800 mt-0.5">累計有效 ${validLaps} 圈 · ${nowStr.slice(11)}</div>`;
    }
    Feedback.success();
    toast(`🏁 ${p.bibNumber} ${p.name} 已標記 FINISH 完賽並鎖定計圈`, 'success');
    scheduleOpStationRefresh();
  }

  /* --------------------------------------------------------------------------
   * Zero-Trace Login Modal（管理員 / 承辦人；作業人員統一於晶片計時登入）
   * -------------------------------------------------------------------------- */
  function openLoginModal(defaultTab = 'super_admin') {
    if (defaultTab === 'operator') {
      State.timingEntryMode = 'staff';
      switchView('operator-station');
      setTimingEntryMode('staff');
      return;
    }
    // 預載後台模組（tur-zones.js），使用者輸入帳密期間即完成載入，登入後 0ms 秒進賽事管理
    if (!getZ()) { ensureZonesLoaded().catch(() => {}); }
    // 強制清空所有帳密欄位（零紀錄安全防護）
    if ($('#loginUser')) $('#loginUser').value = '';
    if ($('#loginPass')) $('#loginPass').value = '';
    if (defaultTab === 'organizer') $('#loginModeOrg')?.click();
    else $('#loginModeSuper')?.click();
    $('#loginModal').classList.remove('hidden');
  }

  const AUTH_SESSION_KEY = 'TUR_V3_SESSION';
  const AUTH_BACKUP_KEY = 'TUR_V3_SESSION_BACKUP';

  function parseAuthTokenExp(token) {
    try {
      const raw = String(token || '').trim();
      if (!raw || raw.indexOf('.') === -1) return 0;
      const body = raw.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
      const pad = body.length % 4 === 0 ? '' : '='.repeat(4 - (body.length % 4));
      const jsonStr = atob(body + pad);
      const obj = JSON.parse(jsonStr);
      return Number(obj && obj.exp) || 0;
    } catch (_) {
      return 0;
    }
  }

  function saveAuthSessionStorage(user, opEventId = '', authToken = '', authTokenExp = 0) {
    if (!user || !user.username) return;
    const tok = String(authToken || '').trim();
    const exp = Number(authTokenExp || 0) || (tok ? parseAuthTokenExp(tok) : 0);
    const payload = {
      username: user.username,
      opEventId: opEventId || '',
      authToken: tok,
      authTokenExp: exp,
      user: {
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        parentOrganizer: user.parentOrganizer || '',
        allowedEventId: user.allowedEventId || 'ALL',
        allowedStation: user.allowedStation || 'ALL',
        enabled: 1,
        email: user.email || ''
      }
    };
    const serialized = JSON.stringify(payload);
    try { sessionStorage.setItem(AUTH_SESSION_KEY, serialized); } catch (_) {}
    // 方案 A：手機 PWA 切換 App／鎖屏易回收 sessionStorage，對已簽章有效 Token 提供具過期時間之 localStorage 備援（不存密碼）
    try {
      if (tok && (!exp || exp > Date.now())) {
        localStorage.setItem(AUTH_BACKUP_KEY, serialized);
      } else {
        localStorage.removeItem(AUTH_BACKUP_KEY);
      }
    } catch (_) {}
  }

  function clearStoredAuthTokenOnly() {
    State.authToken = '';
    State.authTokenExp = 0;
    try {
      const ss = JSON.parse(sessionStorage.getItem(AUTH_SESSION_KEY) || 'null');
      if (ss && typeof ss === 'object') {
        ss.authToken = '';
        ss.authTokenExp = 0;
        sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(ss));
      }
    } catch (_) {}
    try { localStorage.removeItem(AUTH_BACKUP_KEY); } catch (_) {}
  }

  function clearAuthSessionStorage() {
    try { sessionStorage.removeItem(AUTH_SESSION_KEY); } catch (_) {}
    try { localStorage.removeItem(AUTH_BACKUP_KEY); } catch (_) {}
  }

  function loadAuthSessionStorage() {
    let saved = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(AUTH_SESSION_KEY) || 'null');
    } catch (_) {}
    if (!saved || !saved.username) {
      try {
        const backup = JSON.parse(localStorage.getItem(AUTH_BACKUP_KEY) || 'null');
        if (backup && backup.username && backup.authToken) {
          const exp = Number(backup.authTokenExp || 0) || parseAuthTokenExp(backup.authToken);
          if (!exp || exp > Date.now()) {
            saved = { ...backup, authTokenExp: exp };
            try { sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(saved)); } catch (_) {}
          } else {
            localStorage.removeItem(AUTH_BACKUP_KEY);
          }
        }
      } catch (_) {}
    } else if (saved.authToken) {
      const exp = Number(saved.authTokenExp || 0) || parseAuthTokenExp(saved.authToken);
      if (exp && exp <= Date.now()) {
        // 已明確過期之舊 Token 不再帶入記憶體，避免啟動立刻撞牆
        saved.authToken = '';
        saved.authTokenExp = 0;
        try { sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(saved)); } catch (_) {}
        try { localStorage.removeItem(AUTH_BACKUP_KEY); } catch (_) {}
      } else {
        saved.authTokenExp = exp;
      }
    }
    return saved;
  }

  async function maybeRefreshAuthToken() {
    if (State._authRefreshInFlight || State.authExpiredPaused) return;
    if (!State.authToken || !isCloudSyncEnabled()) return;
    const exp = Number(State.authTokenExp || 0) || parseAuthTokenExp(State.authToken);
    if (!exp) return;
    const leftMs = exp - Date.now();
    // 僅在尚未過期且剩餘不足 6 小時時背景無感續期
    if (leftMs <= 0 || leftMs > 6 * 3600 * 1000) return;
    State._authRefreshInFlight = true;
    try {
      const res = await C.gasPost(State.gasUrl, { action: 'refreshAuthToken', authToken: State.authToken }, { timeoutMs: 15000 });
      if (res && res.ok && res.token) {
        State.authToken = String(res.token);
        State.authTokenExp = Number(res.exp || 0) || parseAuthTokenExp(State.authToken);
        State.authExpiredPaused = false;
        saveAuthSessionStorage(State.currentUser, State.opEventId, State.authToken, State.authTokenExp);
      }
    } catch (_) {
    } finally {
      State._authRefreshInFlight = false;
    }
  }

  function applySessionLogin(user, opEventId = '', authToken = '', authTokenExp = 0) {
    State.currentUser = user;
    if (authToken) {
      State.authToken = String(authToken);
      State.authTokenExp = Number(authTokenExp || 0) || parseAuthTokenExp(State.authToken);
      State.authExpiredPaused = false;
      State._lastAuthExpiredToastAt = 0;
    }
    // 承辦人端移除單機／離線模式，一律維持雲端連線
    if (user.role === 'organizer' && State.syncMode === 'offline') {
      State.syncMode = 'cloud';
      try { localStorage.setItem('TUR_SYNC_MODE', 'cloud'); } catch (_) {}
    }
    saveAuthSessionStorage(user, opEventId, State.authToken, State.authTokenExp);
    updateNetworkBadge();
    $('#loginModal').classList.add('hidden');
    if (user.role === 'operator') {
      State.opEventId = opEventId || user.allowedEventId;
      State.opLockedStation = user.allowedStation;
      rebuildIndices(State.opEventId);
      switchView('operator-station');
      // 利用進站點擊手勢自動啟動 NFC 前景接管與螢幕常亮
      armAutoNfcForCurrentContext({ fromUserGesture: true });
    } else if (user.role === 'organizer' || user.role === 'super_admin') {
      State.z1ViewMode = 'lobby';
      State.z2ViewMode = 'lobby';
      State.z1LobbyOwnerFilter = 'all';
      switchView('admin-lobby');
    }
    toast(`✅ 歡迎登入：${user.displayName}`, 'success');
    if (authToken && isCloudSyncEnabled()) {
      setTimeout(() => { syncBidirectional(true); }, 150);
    }
  }

  async function safeLogoutWithQueueCheck() {
    const pushablePending = State.syncQueue.filter((q) => canPushSyncActionNow(q.action, q)).length;
    if (pushablePending > 0) {
      if (isCloudSyncEnabled()) {
        toast(`☁️ 登出前先自動上傳本機 ${pushablePending} 筆待同步資料…`, 'info');
        const res = await syncPushNow(false);
        const remain = State.syncQueue.filter((q) => canPushSyncActionNow(q.action, q)).length;
        if (!res?.ok || remain > 0) {
          const forceOut = confirm(
            `⚠️ 本機仍有 ${remain || pushablePending} 筆資料尚未上傳雲端！\n\n` +
            `若現在登出，憑證將被清除，這些資料須待下次重新登入本站才能上傳。\n\n` +
            `按「取消」留在執勤畫面繼續同步；按「確定」仍要強制登出。`
          );
          if (!forceOut) return;
        }
      } else {
        const forceOut = confirm(
          `⚠️ 目前離線或未連線，本機尚有 ${pushablePending} 筆待上傳資料！\n\n` +
          `建議待恢復網路並同步完成後再登出。\n確定要強制登出嗎？`
        );
        if (!forceOut) return;
      }
    }
    logoutZeroTrace();
  }

  function logoutZeroTrace() {
    if (C.NFC?.isScanning) C.NFC.stopScanning();
    if (C.NFC?.cancelActiveOperation) C.NFC.cancelActiveOperation();
    WakeLockMgr.release();
    clearAuthSessionStorage();
    State.authToken = '';
    State.authTokenExp = 0;
    State.authExpiredPaused = false;
    State._lastAuthExpiredToastAt = 0;
    State._authExchangePromise = null;
    pendingStationAuthRetry = null;
    resetSyncPushRetry();
    State.currentUser = { username: 'public', displayName: '民眾 / 跑者', role: 'public', allowedStation: '' };
    State.opEventId = '';
    State.opLockedStation = '';
    State.nfcScanning = false;
    State.opNfcWasActiveBeforeWarRoom = false;
    State.warRoomLiteMode = false;
    updateNetworkBadge();
    switchView('portal-home');
    toast('🚪 已安全登出並返回首頁', 'info');
  }

  /* --------------------------------------------------------------------------
   * Event Listeners Binding
   * -------------------------------------------------------------------------- */
  function bindEvents() {
    if (C.setClockOffsetListener) {
      C.setClockOffsetListener(() => {
        if (State.activeView === 'operator-station' && State.currentUser?.role === 'operator') {
          renderOpClockDriftBanner();
        }
      });
    }
    // 頂部懸浮選單（雲端連線詳情 & 手機顯示設定 Aa）統一開關與點擊外部關閉
    const closeTopPopovers = () => {
      $('#netDetailPopover')?.classList.add('hidden');
      $('#netBadge')?.setAttribute('aria-expanded', 'false');
      $('#mobileDisplayPopover')?.classList.add('hidden');
      $('#btnMobileDisplayToggle')?.setAttribute('aria-expanded', 'false');
    };
    const updateMobileDisplayTriggerTone = () => {
      const btn = $('#btnMobileDisplayToggle');
      if (!btn) return;
      const isOutdoor = document.body.classList.contains('outdoor-mode');
      const isScaled = C.getSavedFontScale() !== 'normal';
      btn.className = isOutdoor
        ? 'tur-util-btn tur-util-icon-btn bg-amber-400 hover:bg-amber-300 text-slate-950 border border-white font-black transition'
        : (isScaled
          ? 'tur-util-btn tur-util-icon-btn bg-sky-900 hover:bg-sky-800 text-amber-300 border border-amber-400/70 font-black transition'
          : 'tur-util-btn tur-util-icon-btn bg-slate-800 hover:bg-slate-700 text-sky-200 border border-slate-600/80 font-black transition');
    };
    if ($('#netBadge')) {
      $('#netBadge').onclick = (e) => {
        e.stopPropagation();
        const pop = $('#netDetailPopover');
        if (!pop) return;
        const willOpen = pop.classList.contains('hidden');
        closeTopPopovers();
        if (willOpen) {
          pop.classList.remove('hidden');
          $('#netBadge').setAttribute('aria-expanded', 'true');
        }
      };
    }
    if ($('#btnCloseNetPopover')) $('#btnCloseNetPopover').onclick = closeTopPopovers;
    if ($('#btnNetPopoverSyncNow')) {
      $('#btnNetPopoverSyncNow').onclick = () => {
        closeTopPopovers();
        syncBidirectional(false);
      };
    }
    if ($('#btnNetPopoverQueue')) {
      $('#btnNetPopoverQueue').onclick = () => {
        closeTopPopovers();
        openSyncQueueModal();
      };
    }
    if ($('#btnMobileDisplayToggle')) {
      $('#btnMobileDisplayToggle').onclick = (e) => {
        e.stopPropagation();
        const pop = $('#mobileDisplayPopover');
        if (!pop) return;
        const willOpen = pop.classList.contains('hidden');
        closeTopPopovers();
        if (willOpen) {
          pop.classList.remove('hidden');
          $('#btnMobileDisplayToggle').setAttribute('aria-expanded', 'true');
        }
      };
    }
    if ($('#btnCloseMobileDisplay')) $('#btnCloseMobileDisplay').onclick = closeTopPopovers;
    document.addEventListener('click', (e) => {
      const target = e.target;
      if (!target) return;
      if (!$('#netBadgeWrap')?.contains(target) && !$('#mobileDisplayMenuWrap')?.contains(target)) {
        closeTopPopovers();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeTopPopovers();
    });

    // 全站字體大小調整器（同步桌機列與手機懸浮選單）
    const syncFontBtns = (mode) => {
      $$('[data-font-scale]').forEach((b) => {
        const act = b.dataset.fontScale === mode;
        b.className = `px-2 py-1 rounded text-[11px] font-bold transition ${act ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-300 hover:bg-slate-700'}`;
      });
      updateMobileDisplayTriggerTone();
    };
    syncFontBtns(C.applyFontScale(C.getSavedFontScale()));
    $$('[data-font-scale]').forEach((b) => {
      b.onclick = () => {
        const next = C.applyFontScale(b.dataset.fontScale);
        syncFontBtns(next);
        const label = (C.FONT_SCALE_MODES.find((m) => m.id === next) || {}).label || next;
        toast(`🔤 已切換畫面字體為「${label}」`, 'info');
      };
    });

    if ($('#btnOpenLogin')) $('#btnOpenLogin').onclick = () => openLoginModal('super_admin');
    $('#btnCloseLogin').onclick = () => $('#loginModal').classList.add('hidden');
    $('#btnLogout').onclick = safeLogoutWithQueueCheck;
    // 防呆：工作人員執勤或後台作業時若尚有待上傳資料，誤關分頁／重整時給予系統提醒
    window.addEventListener('beforeunload', (evUnload) => {
      if (State.currentUser?.role && State.currentUser.role !== 'public' && State.syncQueue.length > 0) {
        evUnload.preventDefault();
        evUnload.returnValue = '';
      }
    });
    if ($('#btnSyncModeOffline')) $('#btnSyncModeOffline').onclick = () => setSyncMode('offline');
    if ($('#btnSyncModeCloud')) $('#btnSyncModeCloud').onclick = () => setSyncMode('cloud');
    if ($('#btnSyncBidirectional')) $('#btnSyncBidirectional').onclick = () => syncBidirectional(false);
    if ($('#btnSyncUpload')) $('#btnSyncUpload').onclick = () => syncPushNow(false);
    if ($('#btnSyncPull')) $('#btnSyncPull').onclick = () => syncBidirectional(false);
    if ($('#opDutySyncBadge')) {
      $('#opDutySyncBadge').style.cursor = 'pointer';
      $('#opDutySyncBadge').title = '點此檢視本機待同步佇列';
      $('#opDutySyncBadge').onclick = () => {
        if (State.syncQueue.length > 0) openSyncQueueModal();
        else syncBidirectional(false);
      };
    }
    if ($('#btnOpSyncStatusAction')) {
      $('#btnOpSyncStatusAction').onclick = async () => {
        if (State.syncMode === 'offline') {
          setSyncMode('cloud', true);
        }
        const needReauth = Boolean(State.currentUser?.role && State.currentUser.role !== 'public' && (State.authExpiredPaused || !State.authToken));
        if (needReauth) {
          await reauthCurrentStationAndPush();
          return;
        }
        resetSyncPushRetry();
        if (State.syncQueue.length > 0) {
          const pushRes = await syncPushNow(false);
          if (State.syncQueue.length > 0 && (!pushRes || !pushRes.ok)) {
            openSyncQueueModal();
          }
        } else {
          await syncBidirectional(false);
        }
      };
    }
    if ($('#btnOpSyncQueueOpen')) {
      $('#btnOpSyncQueueOpen').onclick = () => openSyncQueueModal();
    }
    const closeSyncQueueModal = () => $('#syncQueueModal')?.classList.add('hidden');
    if ($('#btnCloseSyncQueueModal')) $('#btnCloseSyncQueueModal').onclick = closeSyncQueueModal;
    if ($('#btnCloseSyncQueueFooter')) $('#btnCloseSyncQueueFooter').onclick = closeSyncQueueModal;
    if ($('#btnSyncQueueRetry')) {
      $('#btnSyncQueueRetry').onclick = async () => {
        closeSyncQueueModal();
        const needReauth = Boolean(State.currentUser?.role && State.currentUser.role !== 'public' && (State.authExpiredPaused || !State.authToken));
        if (needReauth && isCloudSyncEnabled()) {
          await reauthCurrentStationAndPush();
          return;
        }
        await syncBidirectional(false);
      };
    }
    if ($('#btnSyncQueueClearPull')) {
      $('#btnSyncQueueClearPull').onclick = async () => {
        const cnt = State.syncQueue.length;
        if (!cnt) { closeSyncQueueModal(); return; }
        if (!confirm(`確定要清除手機本機這 ${cnt} 筆卡住的舊待傳紀錄，並立即以雲端試算表為準重新同步嗎？\n\n（只會清除本機未送出的暫存，絕不影響雲端既有資料）`)) return;
        await clearSyncQueueLocal();
        closeSyncQueueModal();
        if (isCloudSyncEnabled()) {
          await syncBidirectional(false, { forceNoCache: true, pullEvenIfAuthPaused: true });
        }
      };
    }

    if ($('#btnLogoHome')) $('#btnLogoHome').onclick = goPortalHome;
    if ($('#btnBackToPortalHome')) $('#btnBackToPortalHome').onclick = goPortalHome;

    // 全站高對比（戶外強光模式）同步切換與持久化
    const syncOutdoorModeUI = (enabled) => {
      document.body.classList.toggle('outdoor-mode', Boolean(enabled));
      try { localStorage.setItem('TUR_OUTDOOR_MODE', enabled ? '1' : '0'); } catch (_) {}
      const topBtn = $('#btnOutdoorToggleTop');
      if (topBtn) {
        topBtn.className = enabled
          ? 'hidden tur-sm-inline-flex tur-util-btn bg-amber-400 hover:bg-amber-300 text-slate-950 border border-white font-black shadow transition'
          : 'hidden tur-sm-inline-flex tur-util-btn bg-slate-900 hover:bg-amber-400/20 text-amber-300 border border-amber-400/50 font-bold transition';
        topBtn.innerHTML = enabled
          ? '<span>☀️</span><span class="hidden lg:inline">高對比：開</span>'
          : '<span>☀️</span><span class="hidden lg:inline">高對比</span>';
      }
      const mobBtn = $('#btnOutdoorToggleMobile');
      if (mobBtn) {
        mobBtn.className = enabled
          ? 'w-full px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 border border-white font-black flex items-center justify-center gap-1.5 shadow transition'
          : 'w-full px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-400/20 text-amber-300 border border-amber-400/50 font-bold flex items-center justify-center gap-1.5 transition';
        mobBtn.textContent = enabled ? '☀️ 戶外高對比：開' : '☀️ 戶外高對比：關';
      }
      const opBtn = $('#btnOutdoorToggle');
      if (opBtn) {
        opBtn.textContent = enabled ? '☀️ 高對比：開' : '☀️ 高對比';
      }
      updateMobileDisplayTriggerTone();
    };
    const savedOutdoor = (() => {
      try { return localStorage.getItem('TUR_OUTDOOR_MODE') === '1'; } catch (_) { return false; }
    })();
    syncOutdoorModeUI(savedOutdoor);
    const toggleOutdoorMode = () => {
      const next = !document.body.classList.contains('outdoor-mode');
      syncOutdoorModeUI(next);
      toast(next ? '☀️ 已開啟全站高對比（戶外強光模式）' : '🌙 已切回標準深海藍介面', 'info');
    };
    if ($('#btnOutdoorToggleTop')) $('#btnOutdoorToggleTop').onclick = toggleOutdoorMode;
    if ($('#btnOutdoorToggleMobile')) $('#btnOutdoorToggleMobile').onclick = toggleOutdoorMode;

    // 系統快速分享（優先呼叫原生 navigator.share，失敗或電腦版自動複製剪貼簿，環境不支援則開啟手動複製視窗）
    const copyShareTextToClipboard = async (text) => {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch (_) {}
      }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) return true;
      } catch (_) {}
      return false;
    };
    const openShareFallbackModal = (fullText) => {
      if ($('#shareFallbackTextarea')) $('#shareFallbackTextarea').value = fullText;
      $('#shareFallbackModal')?.classList.remove('hidden');
      try { $('#shareFallbackTextarea')?.focus(); $('#shareFallbackTextarea')?.select(); } catch (_) {}
    };
    const triggerSystemShare = async () => {
      const shareUrl = window.location.origin + window.location.pathname;
      const shareTitle = '跑管家｜TUR 台灣超級跑者 路跑賽事管理系統';
      const shareText = '推薦「跑管家」路跑賽事系統！支援個人／協作團報、即時成績地圖與完賽證書下載：';
      const fullCopy = `${shareText}${shareUrl}`;
      if (navigator.share && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
          return;
        } catch (_) {
          // 使用者取消或瀏覽器拒絕原生分享時，依規格自動改複製至剪貼簿
        }
      }
      const copied = await copyShareTextToClipboard(fullCopy);
      if (copied) {
        toast('✅ 已複製系統分享連結，可直接貼到 LINE 傳給朋友！', 'success');
      } else {
        openShareFallbackModal(fullCopy);
      }
    };
    if ($('#btnShareSystem')) $('#btnShareSystem').onclick = triggerSystemShare;

    // 手動分享視窗關閉綁定
    const closeShareFallback = () => $('#shareFallbackModal')?.classList.add('hidden');
    if ($('#btnCloseShareFallback')) $('#btnCloseShareFallback').onclick = closeShareFallback;
    if ($('#btnCloseShareFallbackFooter')) $('#btnCloseShareFallbackFooter').onclick = closeShareFallback;
    if ($('#shareFallbackModal')) $('#shareFallbackModal').onclick = (e) => { if (e.target === $('#shareFallbackModal')) closeShareFallback(); };
    if ($('#btnShareFallbackSelect')) {
      $('#btnShareFallbackSelect').onclick = async () => {
        const ta = $('#shareFallbackTextarea');
        if (!ta) return;
        ta.focus();
        ta.select();
        const ok = await copyShareTextToClipboard(ta.value);
        if (ok) {
          toast('✅ 已複製系統分享連結，可直接貼到 LINE 傳給朋友！', 'success');
          closeShareFallback();
        } else {
          toast('已全選文字，請按 Ctrl+C（或長按複製）', 'info');
        }
      };
    }

    if ($('#btnCloseBrochureModal')) $('#btnCloseBrochureModal').onclick = () => $('#brochureViewModal').classList.add('hidden');
    if ($('#btnCloseBrochureModalFooter')) $('#btnCloseBrochureModalFooter').onclick = () => $('#brochureViewModal').classList.add('hidden');
    if ($('#brochureViewModal')) $('#brochureViewModal').onclick = (e) => {
      if (e.target === $('#brochureViewModal')) $('#brochureViewModal').classList.add('hidden');
    };

    // 會員登入 / 註冊 / 會員中心 Modal 綁定
    initDobDropdowns('#regBirthYear', '#regBirthMonth', '#regBirthDay', '#regBirthday', validateRegForm);
    initDobDropdowns('#mBirthYear', '#mBirthMonth', '#mBirthDay', '#mBirthday', renderMultiSummaryAndValidate);
    initDobDropdowns('#memBirthYear', '#memBirthMonth', '#memBirthDay', '#memBirthday', () => {
      markMemProfileFieldTouched('birthday');
      validateMemberProfileForm();
    });

    if ($('#memNationality')) {
      $('#memNationality').onchange = () => {
        if ($('#memNationalityCustom')) {
          $('#memNationalityCustom').classList.toggle('hidden', $('#memNationality').value !== 'OTHER');
        }
        markMemProfileFieldTouched('nat');
        validateMemberProfileForm();
      };
    }
    if ($('#memIdCard')) {
      $('#memIdCard').addEventListener('input', () => {
        const id = ($('#memIdCard').value || '').trim().toUpperCase();
        if (($('#memNationality')?.value || 'TWN') === 'TWN' && !$('#memGender')?.value) {
          const g = C.inferGenderFromId(id);
          if (g && $('#memGender')) {
            $('#memGender').value = g;
            markMemProfileFieldTouched('gender');
          }
        }
        markMemProfileFieldTouched('idCard');
        validateMemberProfileForm();
      });
    }
    if ($('#memberProfileForm')) {
      const memFieldKeyById = {
        memNationality: 'nat',
        memNationalityCustom: 'nat',
        memName: 'name',
        memIdCard: 'idCard',
        memGender: 'gender',
        memBirthYear: 'birthday',
        memBirthMonth: 'birthday',
        memBirthDay: 'birthday',
        memPhone: 'phone',
        memEmail: 'email',
        memDiet: 'diet',
        memEmergName: 'emergName',
        memEmergPhone: 'emergPhone',
        memPass: 'password'
      };
      const onMemInput = (ev) => {
        const key = memFieldKeyById[ev.target?.id || ''];
        if (key) markMemProfileFieldTouched(key);
        validateMemberProfileForm();
      };
      $('#memberProfileForm').addEventListener('input', onMemInput);
      $('#memberProfileForm').addEventListener('change', onMemInput);
    }

    if ($('#btnOpenMemberModal')) $('#btnOpenMemberModal').onclick = () => openMemberModal(State.currentMember ? 'profile' : 'login');
    if ($('#btnCloseMemberModal')) $('#btnCloseMemberModal').onclick = () => $('#memberModal').classList.add('hidden');
    if ($('#btnMemberTabLogin')) $('#btnMemberTabLogin').onclick = () => openMemberModal('login');
    if ($('#btnMemberTabRegister')) $('#btnMemberTabRegister').onclick = () => openMemberModal('register');
    if ($('#btnMemberLogout')) $('#btnMemberLogout').onclick = logoutMember;

    // 會員報名把關引導 Modal 綁定
    const closeMemberGate = () => $('#memberGateModal')?.classList.add('hidden');
    if ($('#btnCloseMemberGate')) $('#btnCloseMemberGate').onclick = () => { State.pendingMemberAction = null; closeMemberGate(); };
    if ($('#btnMemberGateCancel')) $('#btnMemberGateCancel').onclick = () => { State.pendingMemberAction = null; closeMemberGate(); };
    if ($('#memberGateModal')) $('#memberGateModal').onclick = (e) => { if (e.target === $('#memberGateModal')) { State.pendingMemberAction = null; closeMemberGate(); } };
    if ($('#btnMemberGateLogin')) $('#btnMemberGateLogin').onclick = () => { closeMemberGate(); openMemberModal('login'); };
    if ($('#btnMemberGateRegister')) $('#btnMemberGateRegister').onclick = () => { closeMemberGate(); openMemberModal('register'); };

    if ($('#memberLoginForm')) {
      $('#memberLoginForm').onsubmit = async (e) => {
        e.preventDefault();
        const idCard = ($('#memLoginId')?.value || '').trim().toUpperCase();
        const pw = ($('#memLoginPass')?.value || '').trim();
        if (!C.isValidIdCard10(idCard)) return toast('身分證字號須為 10 碼大寫英數字', 'error');
        if (!pw) return toast('請輸入會員密碼', 'warn');

        const submitBtn = $('#btnMemberLoginSubmit') || $('#memberLoginForm button[type="submit"]');
        const origHtml = submitBtn ? submitBtn.innerHTML : '✅ 登入會員';
        const setBusy = (busy) => {
          if (!submitBtn) return;
          submitBtn.disabled = busy;
          submitBtn.innerHTML = busy ? '<span class="tur-spin">🔄</span> 登入中，請稍候...' : origHtml;
        };

        const finishMemberLogin = (memberObj, { alreadyHasCloudParts = false, runBgCloudVerify = false } = {}) => {
          State.currentMember = memberObj;
          if (State._memberCloudSyncedKeys) State._memberCloudSyncedKeys.clear();
          try { sessionStorage.setItem('TUR_MEMBER_SESSION', JSON.stringify({ memberId: memberObj.memberId, member: memberObj })); } catch (_) {}
          $('#memberModal').classList.add('hidden');
          renderNavAndHeader();
          renderMemberRegBars();
          if (State.pendingMemberAction) {
            resumePendingMemberAction();
          } else if (State.activeView === 'public-register') syncMemberAutoFillForRegForm(true);
          else if (State.activeView === 'public-multi') applyMemberToRegForm(memberObj, 'm');
          else if (State.activeView === 'public-home') renderPublicHome();
          toast(`✅ 歡迎回來，${memberObj.name}！已自動帶入會員基本資料`, 'success');

          if (runBgCloudVerify && isCloudSyncEnabled()) {
            C.gasPost(State.gasUrl, { action: 'memberLogin', idCard, password: pw }, { timeoutMs: 18000 })
              .then((res) => {
                if (res && res.ok && res.member) {
                  State.currentMember = res.member;
                  const mIdx = State.members.findIndex((m) => m.memberId === res.member.memberId);
                  if (mIdx >= 0) State.members[mIdx] = res.member;
                  else State.members.push(res.member);
                  C.TurDB.put('members', res.member).catch(() => {});
                  try { sessionStorage.setItem('TUR_MEMBER_SESSION', JSON.stringify({ memberId: res.member.memberId, member: res.member })); } catch (_) {}
                  if (Array.isArray(res.myParticipants) && res.myParticipants.length) {
                    mergeVerifiedParticipants(res.myParticipants, true);
                    if (State.activeView === 'public-register') validateRegForm();
                    else if (State.activeView === 'public-home') renderPublicHome();
                    else if (State.activeView === 'public-multi') renderMultiSummaryAndValidate();
                  }
                } else if (res && res.error && !/Unknown POST action/i.test(res.error)) {
                  toast(`🔒 雲端驗證異常：${res.error}`, 'error');
                  logoutMember();
                }
              })
              .catch(() => {});
          } else if (!alreadyHasCloudParts) {
            ensureMemberRegistrationsFromCloud().then((updated) => {
              if (!updated) return;
              if (State.activeView === 'public-register') validateRegForm();
              else if (State.activeView === 'public-home') renderPublicHome();
              else if (State.activeView === 'public-multi') renderMultiSummaryAndValidate();
            }).catch(() => {});
          }
        };

        setBusy(true);
        try {
          // 雲端連線模式優先走後端加鹽雜湊驗證並領取簽章 memberToken（絕不將雜湊降級為明文）
          if (isCloudSyncEnabled()) {
            try {
              const res = await C.gasPost(State.gasUrl, { action: 'memberLogin', idCard, password: pw }, { timeoutMs: 18000 });
              if (res && res.ok && res.member) {
                const found = { ...res.member, passwordHash: '' };
                if (res.memberToken) State.memberToken = String(res.memberToken);
                const mIdx = State.members.findIndex((m) => m.memberId === found.memberId);
                if (mIdx >= 0) State.members[mIdx] = found;
                else State.members.push(found);
                C.TurDB.put('members', found).catch(() => {});
                try {
                  sessionStorage.setItem('TUR_MEMBER_SESSION', JSON.stringify({
                    memberId: found.memberId,
                    memberToken: State.memberToken || '',
                    member: found
                  }));
                } catch (_) {}
                const gotParts = Array.isArray(res.myParticipants) && res.myParticipants.length > 0;
                if (gotParts) mergeVerifiedParticipants(res.myParticipants, true);
                finishMemberLogin(found, { alreadyHasCloudParts: gotParts, runBgCloudVerify: false });
                return;
              }
              if (res && res.error && !/Unknown POST action/i.test(res.error)) {
                const msg = /尚未.*設定站點密碼|站點密碼錯誤/.test(res.error)
                  ? `${res.error}（請承辦人至「賽事管理 → 活動設定 → 晶片起跑 → 站點設定」按「🔑 一鍵設定全站密碼」並完成雲端同步）`
                  : res.error;
                return toast(msg, 'error', 5500);
              }
            } catch (_) {}
          }

          // 離線或雲端不可用時，改比對本機快取會員（絕不降級覆寫雜湊回明文）
          const cachedMember = (State.members || []).find((m) => String(m.idCard || '').trim().toUpperCase() === idCard);
          if (cachedMember) {
            const stored = String(cachedMember.passwordHash || '').trim();
            const pwHash = stored && stored !== pw ? await C.sha256Hex(pw) : '';
            if (stored && (stored === pw || stored.toLowerCase() === pwHash.toLowerCase())) {
              finishMemberLogin({ ...cachedMember, passwordHash: '' }, { alreadyHasCloudParts: false, runBgCloudVerify: true });
              return;
            }
          }

          toast('身分證字號或會員密碼錯誤', 'error');
        } finally {
          setBusy(false);
        }
      };
    }

    // 前台會員登入／註冊／修改密碼欄位：眼睛按鈕切換顯示／隱藏
    [
      ['#memLoginPass', '#btnToggleMemLoginPass'],
      ['#memPass', '#btnToggleMemPass']
    ].forEach(([inpSel, btnSel]) => {
      const btn = $(btnSel);
      if (!btn) return;
      btn.onclick = () => {
        const inp = $(inpSel);
        if (!inp) return;
        const isMasked = inp.classList.toggle('masked-pin-input');
        btn.textContent = isMasked ? '👁️ 顯示' : '🙈 隱藏';
        inp.focus();
      };
    });

    if ($('#btnToggleMemberForgot')) {
      $('#btnToggleMemberForgot').onclick = () => {
        const box = $('#memberForgotBox');
        if (box) box.classList.toggle('hidden');
        const loginId = ($('#memLoginId')?.value || '').trim().toUpperCase();
        if (loginId && $('#memForgotId') && !$('#memForgotId').value) $('#memForgotId').value = loginId;
      };
    }
    if ($('#btnSubmitMemberForgot')) {
      $('#btnSubmitMemberForgot').onclick = async () => {
        const idCard = ($('#memForgotId')?.value || '').trim().toUpperCase();
        const email = ($('#memForgotEmail')?.value || '').trim();
        if (!C.isValidIdCard10(idCard)) return toast('請輸入正確 10 碼身分證字號', 'error');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return toast('請輸入註冊時填寫之 Email 信箱', 'error');
        if (!isCloudSyncEnabled()) return toast('📴 忘記密碼寄信須於 🌐 雲端連線模式下使用', 'warn');
        const btn = $('#btnSubmitMemberForgot');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ 驗證並寄信中…'; }
        try {
          const res = await C.gasPost(State.gasUrl, {
            action: 'memberForgotPassword',
            idCard,
            email,
            siteUrl: getPublicSiteUrl()
          }, { timeoutMs: 22000 });
          if (res && res.ok) {
            toast(res.message || '✅ 已寄發會員密碼通知信至您的註冊信箱！', 'success');
            if ($('#memberForgotBox')) $('#memberForgotBox').classList.add('hidden');
          } else {
            toast(res?.error || '無法寄發密碼通知信，請核對身分證與 Email', 'error');
          }
        } catch (err) {
          toast(`連線失敗：${err.message || '請稍後再試'}`, 'error');
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = '📧 寄送密碼至註冊信箱'; }
        }
      };
    }

    if ($('#memberProfileForm')) {
      let memFormSubmitting = false;
      $('#memberProfileForm').onsubmit = async (e) => {
        e.preventDefault();
        if (memFormSubmitting) return;
        const v = validateMemberProfileForm({ showAllErrors: true });
        if (!v.isValid) {
          if (v.firstInvalidSel) {
            const el = document.querySelector(v.firstInvalidSel);
            if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
          }
          return toast(v.firstErr || '請先修正標紅欄位後再送出', 'error');
        }
        const {
          nationality, name, idCard, gender, birthday, phone, email, diet,
          emergencyName: emergName, emergencyPhone: emergPhone
        } = v.normalized;
        const rawPw = v.rawPw;
        const isEdit = v.isEdit;
        const nowStr = C.formatDateTime();
        const pwHash = rawPw ? rawPw : State.currentMember.passwordHash;
        const memberRec = isEdit
          ? {
            ...State.currentMember,
            nationality, name, gender, birthday, phone, email, diet, emergencyName: emergName, emergencyPhone: emergPhone,
            passwordHash: pwHash, updatedAt: nowStr
          }
          : {
            memberId: `MEM-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
            name, idCard, gender, birthday, phone, email, nationality, diet,
            emergencyName: emergName, emergencyPhone: emergPhone,
            passwordHash: pwHash, createdAt: nowStr, updatedAt: nowStr
          };

        const syncPayload = {
          member: { ...memberRec, passwordHash: '' },
          isNew: !isEdit,
          memberToken: State.memberToken || '',
          sendWelcomeEmail: !isEdit,
          plainPassword: rawPw || '',
          siteUrl: getPublicSiteUrl()
        };

        const saveBtn = $('#btnMemberSave');
        const origBtnText = saveBtn ? saveBtn.textContent : '';
        memFormSubmitting = true;
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = isEdit ? '⏳ 儲存中…' : '⏳ 註冊處理中…';
        }

        try {
          let mailStatusMsg = '';
          if (State.syncMode === 'cloud' && C.isValidGasUrl(State.gasUrl) && navigator.onLine) {
            try {
              const res = await C.gasPost(State.gasUrl, { action: 'saveMember', ...syncPayload });
              if (res?.ok) {
                if (res.memberToken) State.memberToken = String(res.memberToken);
                mailStatusMsg = res.emailSent
                  ? `，已寄發會員登入資訊通知信至 ${memberRec.email}`
                  : '（已同步雲端，目前未開啟自動寄信或略過寄信）';
              } else {
                const errTxt = String(res?.error || '').trim();
                if (errTxt && (/已註冊|重複|權限|密碼|缺少|格式|驗證/.test(errTxt) || res?.code === 'MEMBER_AUTH_REQUIRED')) {
                  return toast(errTxt, 'warn');
                }
                await enqueueSync('saveMember', syncPayload);
                mailStatusMsg = '（已排入雲端同步，連線後將自動寄發通知信）';
              }
            } catch (_) {
              await enqueueSync('saveMember', syncPayload);
              mailStatusMsg = '（已排入雲端同步，連線後將自動寄發通知信）';
            }
          } else {
            await enqueueSync('saveMember', syncPayload);
            if (!isEdit) mailStatusMsg = '（本機離線模式，連線雲端同步後將寄發通知信）';
          }

          // 雲端確認成功（或離線排隊）後再寫入本機，並清理同身分證之舊幽靈快取紀錄
          const staleIds = State.members
            .filter((m) => m && m.memberId !== memberRec.memberId && String(m.idCard || '').trim().toUpperCase() === idCard)
            .map((m) => m.memberId);
          if (staleIds.length) {
            State.members = State.members.filter((m) => !staleIds.includes(m.memberId));
            await C.TurDB.bulkRemove('members', staleIds).catch(() => {});
          }
          const idx = State.members.findIndex((m) => m.memberId === memberRec.memberId);
          if (idx >= 0) State.members[idx] = memberRec;
          else State.members.push(memberRec);
          await C.TurDB.put('members', memberRec);

          const safeSessionMem = { ...memberRec, passwordHash: '' };
          State.currentMember = safeSessionMem;
          try {
            sessionStorage.setItem('TUR_MEMBER_SESSION', JSON.stringify({
              memberId: safeSessionMem.memberId,
              memberToken: State.memberToken || '',
              member: safeSessionMem
            }));
          } catch (_) {}
          $('#memberModal').classList.add('hidden');
          renderNavAndHeader();
          renderMemberRegBars();
          if (State.pendingMemberAction) {
            resumePendingMemberAction();
          } else if (State.activeView === 'public-register') syncMemberAutoFillForRegForm(true);
          else if (State.activeView === 'public-multi') applyMemberToRegForm(memberRec, 'm');
          toast(isEdit ? '✅ 已更新會員中心個資（已報名歷史賽事快照不受影響）' : `🎉 歡迎加入會員，${memberRec.name}！${mailStatusMsg}`, 'success');
        } finally {
          memFormSubmitting = false;
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = origBtnText || (isEdit ? '💾 儲存修改' : '✅ 立即註冊並登入');
          }
        }
      };
    }

    // 選手專區 ＋ 站點執勤（作業員）事件綁定
    $$('[data-self-tab]').forEach((b) => { b.onclick = () => setSelfServiceTab(b.dataset.selfTab); });
    if ($('#runnerZoneEventSelect')) $('#runnerZoneEventSelect').onchange = () => {
      State.opEventId = $('#runnerZoneEventSelect').value || '';
      saveNavState();
    };
    if ($('#btnRunnerWarRoom')) $('#btnRunnerWarRoom').onclick = () => {
      openWarRoomFrom('runner-zone', getRunnerZoneEventId());
    };
    if ($('#selfDgEventSelect')) $('#selfDgEventSelect').onchange = () => {
      State.selfDgEventId = $('#selfDgEventSelect').value || '';
      State.selfDgVerified = null;
      renderSelfDowngradeTab();
    };
    if ($('#btnSelfDgVerify')) $('#btnSelfDgVerify').onclick = verifySelfDowngradeRunner;
    if ($('#btnSelfDgOpenConfirm')) $('#btnSelfDgOpenConfirm').onclick = openSelfDowngradeConfirmModal;
    if ($('#btnCloseSelfDgConfirm')) $('#btnCloseSelfDgConfirm').onclick = () => $('#selfDgConfirmModal')?.classList.add('hidden');
    if ($('#btnCancelSelfDgConfirm')) $('#btnCancelSelfDgConfirm').onclick = () => $('#selfDgConfirmModal')?.classList.add('hidden');
    if ($('#btnSubmitSelfDgConfirm')) $('#btnSubmitSelfDgConfirm').onclick = submitSelfDowngrade;

    if ($('#btnSelfWriteVerify')) $('#btnSelfWriteVerify').onclick = () => verifySelfWriteRunner();
    if ($('#selfWriteName')) $('#selfWriteName').oninput = resetSelfWriteVerified;
    if ($('#selfWriteId')) $('#selfWriteId').oninput = resetSelfWriteVerified;
    if ($('#runnerZoneEventSelect')) $('#runnerZoneEventSelect').addEventListener('change', resetSelfWriteVerified);
    if ($('#btnSelfNfcWrite')) $('#btnSelfNfcWrite').onclick = () => runSelfWriteAndCheckin(false);
    if ($('#btnSelfSimWrite')) $('#btnSelfSimWrite').onclick = () => runSelfWriteAndCheckin(true);
    if ($('#btnSelfNfcQuery')) $('#btnSelfNfcQuery').onclick = () => runSelfQueryChip(false);
    if ($('#btnSelfSimQuery')) $('#btnSelfSimQuery').onclick = () => runSelfQueryChip(true);
    if ($('#btnSelfRawFillMember')) {
      $('#btnSelfRawFillMember').onclick = () => {
        if (!State.currentMember) return toast('請先登入會員', 'warn');
        if ($('#selfRawChipName')) $('#selfRawChipName').value = State.currentMember.name || '';
        if ($('#selfRawChipId')) $('#selfRawChipId').value = String(State.currentMember.idCard || '').toUpperCase();
        toast(`👤 已帶入會員「${State.currentMember.name}」資料`, 'info');
      };
    }
    if ($('#btnSelfRawWrite')) $('#btnSelfRawWrite').onclick = () => runSelfRawChipWrite(false);
    if ($('#btnSelfRawSimWrite')) $('#btnSelfRawSimWrite').onclick = () => runSelfRawChipWrite(true);
    if ($('#btnSelfRawRead')) $('#btnSelfRawRead').onclick = () => runSelfRawChipRead(false);
    if ($('#btnSelfRawSimRead')) $('#btnSelfRawSimRead').onclick = () => runSelfRawChipRead(true);
    if ($('#btnSelfDnfGps')) $('#btnSelfDnfGps').onclick = requestSelfDnfGps;
    if ($('#btnSelfSubmitDnf')) $('#btnSelfSubmitDnf').onclick = () => runSelfDnf();
    if ($('#btnOpOpenDnfModal')) $('#btnOpOpenDnfModal').onclick = openOpDnfListModal;
    if ($('#btnCloseOpDnfModal')) $('#btnCloseOpDnfModal').onclick = () => $('#opDnfListModal')?.classList.add('hidden');
    if ($('#btnCloseOpDnfModalFooter')) $('#btnCloseOpDnfModalFooter').onclick = () => $('#opDnfListModal')?.classList.add('hidden');
    if ($('#btnDismissOpDnfAlert')) $('#btnDismissOpDnfAlert').onclick = () => {
      $('#opDnfAlertBanner')?.classList.add('hidden');
      if (opDnfAlertTimer) { clearTimeout(opDnfAlertTimer); opDnfAlertTimer = null; }
    };
    if ($('#btnOpLapEarlyFinish')) $('#btnOpLapEarlyFinish').onclick = async () => {
      const inp = $('#opLapFinishInput');
      const val = (inp?.value || '').trim();
      if (!val) return toast('請輸入要標記提前完賽 FINISH 的號碼布', 'warn');
      await markLapRunnerEarlyFinish(val);
      if (inp) inp.value = '';
    };
    if ($('#opInlineEventSelect')) $('#opInlineEventSelect').onchange = () => {
      State.opEventId = $('#opInlineEventSelect').value || '';
      saveNavState();
      renderOpInlineStationGrid();
      updateTimingWarRoomCard();
    };
    if ($('#btnTimingWarRoom')) $('#btnTimingWarRoom').onclick = () => {
      const evId = $('#opInlineEventSelect')?.value || State.opEventId || '';
      openWarRoomFrom('operator-station', evId);
    };
    const openOpDutyWarRoom = () => {
      const evId = State.opEventId || State.currentUser?.allowedEventId || State.currentUser?.eventId || $('#opInlineEventSelect')?.value || '';
      openWarRoomFrom('operator-station', evId);
    };
    if ($('#btnOpDutyWarRoom')) $('#btnOpDutyWarRoom').onclick = openOpDutyWarRoom;
    if ($('#btnOpTopWarRoom')) $('#btnOpTopWarRoom').onclick = openOpDutyWarRoom;
    if ($('#opInlineLoginForm')) {
      $('#opInlineLoginForm').onsubmit = async (e) => {
        e.preventDefault();
        const selEvId = $('#opInlineEventSelect')?.value || '';
        if (!selEvId) return toast('請先選擇執勤活動', 'warn');
        const pickedSt = State.pickedStation;
        if (!pickedSt) return toast('請先點選執勤站點卡片', 'warn');
        const pw = ($('#opInlinePass')?.value || '').trim();
        if (!pw) return toast('請輸入站點密碼', 'warn');

        const stCode = String(pickedSt.stationCode || '').trim().toUpperCase();
        const stName = pickedSt.name || (stCode === 'WRITER' ? '發卡寫入站' : stCode);
        const submitBtn = $('#btnOpInlineSubmit') || $('#opInlineLoginForm button[type="submit"]');
        const origBtnHtml = submitBtn ? submitBtn.innerHTML : '📡 進入站點執勤';
        const setBusy = (busy) => {
          if (!submitBtn) return;
          submitBtn.disabled = busy;
          submitBtn.innerHTML = busy ? '<span class="tur-spin">🔄</span> 登入中，請稍候...' : origBtnHtml;
        };

        const buildVirtualOpUser = () => ({
          username: `ST-${stCode}`,
          displayName: stName,
          role: 'operator',
          parentOrganizer: '',
          allowedEventId: selEvId,
          allowedStation: stCode,
          enabled: 1
        });

        // 加速路徑 1：若本機站點快取已有明確 passcode 且吻合，0ms 秒進站點，背景換發雲端 Token
        const localPass = String(pickedSt.passcode || '').trim();
        if (localPass && localPass === pw) {
          $('#opInlinePass').value = '';
          const opUser = buildVirtualOpUser();
          applySessionLogin(opUser, selEvId);
          if (isCloudSyncEnabled()) {
            const runStationExchange = () => {
              const exchangeP = C.gasPost(State.gasUrl, { action: 'stationLogin', eventId: selEvId, stationId: pickedSt.stationId, stationCode: stCode, passcode: pw }, { timeoutMs: 18000 })
                .then((res) => {
                  if (res && res.ok && res.token) {
                    pendingStationAuthRetry = null;
                    State.authToken = String(res.token);
                    State.authTokenExp = Number(res.exp || 0) || parseAuthTokenExp(State.authToken);
                    State.authExpiredPaused = false;
                    State._lastAuthExpiredToastAt = 0;
                    saveAuthSessionStorage(State.currentUser || opUser, selEvId, State.authToken, State.authTokenExp);
                    updateNetworkBadge();
                    setTimeout(() => syncBidirectional(true), 120);
                  } else if (res && res.error && !/Unknown POST action/i.test(res.error)) {
                    pendingStationAuthRetry = null;
                    toast(`🔒 雲端站點驗證異常：${res.error}`, 'error');
                    logoutZeroTrace();
                  }
                })
                .catch(() => {
                  State.authExpiredPaused = true;
                  pendingStationAuthRetry = runStationExchange;
                  updateNetworkBadge();
                  toast('⚠️ 已先以本機快取進入站點，雲端憑證換發逾時；網路恢復或點同步狀態條將自動重試', 'warn');
                })
                .finally(() => {
                  if (State._authExchangePromise === exchangeP) State._authExchangePromise = null;
                });
              State._authExchangePromise = exchangeP;
              return exchangeP;
            };
            runStationExchange();
          }
          return;
        }

        setBusy(true);
        try {
          if (isCloudSyncEnabled()) {
            try {
              const res = await C.gasPost(State.gasUrl, {
                action: 'stationLogin',
                eventId: selEvId,
                stationId: pickedSt.stationId,
                stationCode: stCode,
                passcode: pw
              }, { timeoutMs: 18000 });
              if (res && res.ok && res.user) {
                $('#opInlinePass').value = '';
                applySessionLogin(res.user, selEvId, res.token || '', res.exp || 0);
                return;
              }
              if (res && res.error && !/Unknown POST action/i.test(res.error)) {
                const msg = /尚未.*設定站點密碼|站點密碼錯誤/.test(res.error)
                  ? `${res.error}（請承辦人至「賽事管理 → 活動設定 → 晶片起跑 → 站點設定」按「🔑 一鍵設定全站密碼」並完成雲端同步）`
                  : res.error;
                return toast(msg, 'error', 5500);
              }
            } catch (netErr) {
              return toast(`⚠️ 雲端站點驗證連線失敗（${netErr?.message || '請檢查網路'}），請重試或切至單機離線模式`, 'error');
            }
          }

          // 離線模式：僅比對本機已設定之站點密碼或所屬作業員密碼（全面移除 1234 萬用後門）
          if (localPass && localPass === pw) {
            $('#opInlinePass').value = '';
            applySessionLogin(buildVirtualOpUser(), selEvId);
            return;
          }
          const legacyOp = (State.users || []).find((x) => {
            if (String(x.role || '').toLowerCase() !== 'operator' || !C.isUserEnabled(x)) return false;
            const evOk = x.allowedEventId === 'ALL' || x.allowedEventId === selEvId;
            const stOk = String(x.allowedStation || '').toUpperCase() === stCode || String(x.allowedStation || '').toUpperCase() === 'ALL';
            return evOk && stOk;
          });
          if (legacyOp) {
            const sp = String(legacyOp.passwordHash || '').trim();
            const pwHash = sp && sp !== pw ? await C.sha256Hex(pw) : '';
            if (sp && (sp === pw || sp.toLowerCase() === pwHash.toLowerCase())) {
              $('#opInlinePass').value = '';
              applySessionLogin(buildVirtualOpUser(), selEvId);
              return;
            }
          }
          return toast('站點密碼錯誤或本機尚無此站設定密碼，請洽主辦單位確認', 'error');
        } finally {
          setBusy(false);
        }
      };
    }

    const setLoginTab = (mode) => {
      const isSuper = mode !== 'organizer';
      const isOrg = !isSuper;
      State.loginAdminTab = isSuper ? 'super_admin' : 'organizer';
      $('#loginModeSuper').className = `py-2 px-2 rounded-xl font-black transition ${isSuper ? 'bg-slate-900 text-amber-300 shadow' : 'bg-slate-100 text-slate-700 font-bold hover:bg-slate-200'}`;
      $('#loginModeOrg').className = `py-2 px-2 rounded-xl font-black transition ${isOrg ? 'bg-sky-600 text-white shadow' : 'bg-slate-100 text-slate-700 font-bold hover:bg-slate-200'}`;
      const hint = $('#adminLoginRoleHint');
      const submitBtn = $('#btnAdminLoginSubmit');
      if (hint && submitBtn) {
        if (isSuper) {
          hint.className = 'p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold';
          hint.textContent = '🛡️ 管理員：管理全平台活動與帳號權限';
          submitBtn.className = 'w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-sm';
          submitBtn.textContent = '🛡️ 登入管理員後台';
        } else {
          hint.className = 'p-2.5 rounded-xl bg-sky-50 border border-sky-300 text-sky-950 font-bold';
          hint.textContent = '👤 承辦人：管理名下活動、站點密碼與活動資料庫';
          submitBtn.className = 'w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-sm';
          submitBtn.textContent = '👤 登入承辦人活動專區';
        }
      }
    };
    $('#loginModeSuper').onclick = () => setLoginTab('super_admin');
    $('#loginModeOrg').onclick = () => setLoginTab('organizer');
    setLoginTab('super_admin');

    $('#adminLoginForm').onsubmit = async (e) => {
      e.preventDefault();
      const un = $('#loginUser').value.trim();
      const pw = $('#loginPass').value.trim();
      if (!un || !pw) return toast('請輸入帳號與密碼', 'warn');

      const submitBtn = $('#btnAdminLoginSubmit');
      const origHtml = submitBtn ? submitBtn.innerHTML : '🛡️ 登入後台';
      const setBusy = (busy) => {
        if (!submitBtn) return;
        submitBtn.disabled = busy;
        submitBtn.innerHTML = busy ? '<span class="tur-spin">🔄</span> 登入中，請稍候...' : origHtml;
      };

      setBusy(true);
      try {
        // 加速路徑 1：若本機已有該後台帳號快取且密碼吻合，0ms 秒進後台，背景換發雲端 Token
        const unLower = un.toLowerCase();
        const localMatched = State.users.find((x) => String(x.username || '').trim().toLowerCase() === unLower);
        if (localMatched && C.isUserEnabled(localMatched)) {
          const r = String(localMatched.role || '').trim().toLowerCase();
          if (r === 'super_admin' || r === 'organizer') {
            const storedPw = String(localMatched.passwordHash ?? '').trim();
            const pwHash = storedPw && storedPw !== pw ? await C.sha256Hex(pw) : '';
            if (storedPw && (storedPw === pw || storedPw.toLowerCase() === pwHash.toLowerCase())) {
              if (r !== State.loginAdminTab) setLoginTab(r);
              applySessionLogin(localMatched);
              if (r === 'super_admin' && (pw === '1234' || pw === 'Tur@2026')) {
                setTimeout(() => toast('⚠️ 提醒：您目前仍使用預設密碼，建議儘速至「專區 3：帳號管理」修改強密碼！', 'warn'), 1200);
              }
              if (isCloudSyncEnabled()) {
                const exchangeP = C.gasPost(State.gasUrl, { action: 'authLogin', username: un, password: pw }, { timeoutMs: 18000 })
                  .then((res) => {
                    if (res && res.ok && res.token) {
                      State.authToken = String(res.token);
                      State.authTokenExp = Number(res.exp || 0) || parseAuthTokenExp(State.authToken);
                      State.authExpiredPaused = false;
                      State._lastAuthExpiredToastAt = 0;
                      saveAuthSessionStorage(State.currentUser || localMatched, '', State.authToken, State.authTokenExp);
                      updateNetworkBadge();
                      setTimeout(() => syncBidirectional(true), 120);
                    } else if (res && res.error && !/Unknown POST action/i.test(res.error)) {
                      toast(`🔒 雲端驗證異常：${res.error}`, 'error');
                      logoutZeroTrace();
                    }
                  })
                  .catch(() => {
                    State.authExpiredPaused = true;
                    updateNetworkBadge();
                    toast('⚠️ 已先以本機快取進入後台，但雲端憑證換發逾時；待網路恢復請重新登入以同步雲端', 'warn');
                  })
                  .finally(() => {
                    if (State._authExchangePromise === exchangeP) State._authExchangePromise = null;
                  });
                State._authExchangePromise = exchangeP;
              }
              return;
            }
          }
        }

        // 加速路徑 2：雲端輕量驗證（全程顯示「🔄 登入中，請稍候...」）
        if (isCloudSyncEnabled()) {
          try {
            const res = await C.gasPost(State.gasUrl, { action: 'authLogin', username: un, password: pw }, { timeoutMs: 18000 });
            if (res && res.ok && res.user) {
              const r = String(res.user.role || '').trim().toLowerCase();
              if (r === 'operator') return toast('此帳號為「📡 站點執勤」作業員，請由首頁「站點執勤」登入', 'warn');
              if (r !== 'super_admin' && r !== 'organizer') return toast('此帳號無後台登入權限', 'error');
              if (r !== State.loginAdminTab) setLoginTab(r);
              applySessionLogin(res.user, '', res.token || '', res.exp || 0);
              if (res.isDefaultWeakPassword && r === 'super_admin') {
                setTimeout(() => toast('⚠️ 提醒：您目前仍使用預設密碼，建議儘速至「專區 3：帳號管理」修改強密碼！', 'warn'), 1200);
              }
              return;
            }
            if (res && res.error && !/Unknown POST action/i.test(res.error)) {
              return toast(res.error, 'error');
            }
          } catch (_) {}
        }

        if (!localMatched) return toast('查無此帳號，請確認帳號拼字是否正確', 'error');
        const role = String(localMatched.role || '').trim().toLowerCase();
        if (role === 'operator') {
          return toast('此帳號為「📡 站點執勤」作業員，請由首頁「站點執勤」登入', 'warn');
        }
        if (role !== 'super_admin' && role !== 'organizer') {
          return toast('此帳號無後台登入權限', 'error');
        }
        if (!C.isUserEnabled(localMatched)) {
          return toast('🔒 此帳號目前已停用，請洽管理員於「帳號管理」重新啟用', 'error');
        }
        return toast('密碼錯誤，請重新輸入', 'error');
      } finally {
        setBusy(false);
      }
    };

    // Public Navigation & Form
    $('#btnBackFromMulti').onclick = () => switchView('public-home');
    $('#mNationality').onchange = () => { $('#mNationalityCustom').classList.toggle('hidden', $('#mNationality').value !== 'OTHER'); renderMultiSummaryAndValidate(); };
    $('#mIdCard').addEventListener('input', () => {
      const id = $('#mIdCard').value.trim().toUpperCase();
      if ($('#mNationality').value === 'TWN' && !$('#mGender').value) {
        const g = C.inferGenderFromId(id); if (g) $('#mGender').value = g;
      }
      renderMultiSummaryAndValidate();
    });
    $('#multiRegForm').addEventListener('input', renderMultiSummaryAndValidate);
    $('#multiRegForm').addEventListener('change', renderMultiSummaryAndValidate);
    $('#btnSubmitMulti').onclick = () => commitMultiBundle();
    if ($('#btnGoLookupFromHome')) $('#btnGoLookupFromHome').onclick = () => switchView('public-lookup');
    $('#btnBackToHome').onclick = () => {
      if (State.collabCtx?.groupCode) {
        const backCode = State.collabCtx.groupCode;
        State.collabCtx = null;
        State.groupHub.code = backCode;
        switchView('public-group-hub');
        return;
      }
      switchView('public-home');
    };
    if ($('#btnGroupSubLocal')) $('#btnGroupSubLocal').onclick = () => setGroupSubMode('local');
    if ($('#btnGroupSubCollab')) $('#btnGroupSubCollab').onclick = () => setGroupSubMode('collab');
    if ($('#btnOpenGroupHubFromGroup')) {
      $('#btnOpenGroupHubFromGroup').onclick = () => {
        State._groupHubReturnView = 'public-register';
        switchView('public-group-hub');
      };
    }
    if ($('#btnBackFromGroupHub')) {
      $('#btnBackFromGroupHub').onclick = () => {
        const ret = State._groupHubReturnView;
        State._groupHubReturnView = '';
        if (ret === 'public-register' && State.regEventId) {
          State.regMode = 'group';
          switchView('public-register');
        } else {
          switchView('public-home');
        }
      };
    }
    if ($('#btnSubmitCollabForm')) $('#btnSubmitCollabForm').onclick = () => submitCollabForm();
    if ($('#btnGroupHubStartNew')) {
      $('#btnGroupHubStartNew').onclick = () => {
        switchView('public-home');
        toast('請點選欲開團之活動「👥 團體報名」→ 選擇「🌐 線上協作開團」即可建立！', 'info');
      };
    }
    if ($('#btnGroupHubOpenPublic')) {
      $('#btnGroupHubOpenPublic').onclick = () => loadGroupDraftPublic($('#groupHubCodeInput')?.value || '');
    }
    if ($('#btnGroupHubOpenLeader')) {
      $('#btnGroupHubOpenLeader').onclick = () => loadGroupDraftLeader(
        $('#groupHubCodeInput')?.value || '',
        $('#groupHubLeaderIdInput')?.value || ''
      );
    }
    $$('input[name="payMethod"]').forEach((r) => { r.onchange = () => { updatePayMethodUI(); validateRegForm(); }; });
    if ($('#regCatId')) $('#regCatId').addEventListener('change', renderSelectedCatRoute);
    $('#regNationality').onchange = () => { $('#regNationalityCustom').classList.toggle('hidden', $('#regNationality').value !== 'OTHER'); validateRegForm(); };
    $('#regIdCard').addEventListener('input', () => {
      const id = $('#regIdCard').value.trim().toUpperCase();
      if ($('#regNationality').value === 'TWN' && !$('#regGender').value) {
        const g = C.inferGenderFromId(id); if (g) $('#regGender').value = g;
      }
      validateRegForm();
    });
    $('#regForm').addEventListener('input', validateRegForm);
    $('#regForm').addEventListener('change', validateRegForm);

    $('#btnAddToGroup').onclick = () => {
      const res = validateRegForm();
      if (!res.isValid) {
        let lockedHint = '';
        if (res.firstInvalidSel) {
          const el = document.querySelector(res.firstInvalidSel);
          if (el) {
            if (el.dataset?.memberLocked === '1') {
              lockedHint = '（此欄位由會員資料帶入，請點上方「會員中心」修正）';
            }
            el.focus();
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
        return toast((res.firstErr || '尚有必填欄位未完成') + lockedHint, 'error');
      }
      if (State.groupCart.length >= 50) return toast('團體報名上限 50 人', 'error');
      const isLeader = State.groupCart.length === 0;
      res.runner.groupRole = isLeader ? 'leader' : 'member';
      if (!isLeader && State.groupCart[0]?.email) res.runner.email = State.groupCart[0].email;
      State.groupCart.push(res.runner);
      setMemberLockState('reg', false);
      clearRegFormInputsForNextMember();
      renderGroupCart();
      renderMemberRegBars();
      validateRegForm();
      toast(isLeader
        ? `👑 已加入團長「${res.runner.name}」（第 1 位），請繼續填寫組員資料`
        : `👥 已加入組員「${res.runner.name}」（目前共 ${State.groupCart.length}/50 人）`, 'success');
    };
    $('#groupCartList').onclick = (e) => {
      if (e.target.dataset.rmCart !== undefined) {
        State.groupCart.splice(Number(e.target.dataset.rmCart), 1);
        renderGroupCart();
        if (State.groupCart.length === 0) {
          State._regMemberUnlockedManual = false;
          syncMemberAutoFillForRegForm(true);
        } else {
          renderMemberRegBars();
          validateRegForm();
        }
      }
    };
    $('#regForm').onsubmit = async (e) => {
      e.preventDefault();
      if (isCollabFormActive()) {
        await submitCollabForm();
        return;
      }
      if (State.regMode === 'group') {
        $('#btnAddToGroup').click();
        return;
      }
      const res = validateRegForm();
      if (!res.isValid) {
        let lockedHint = '';
        if (res.firstInvalidSel) {
          const el = document.querySelector(res.firstInvalidSel);
          if (el) {
            if (el.dataset?.memberLocked === '1') {
              lockedHint = '（此欄位由會員資料帶入，請點上方「會員中心」修正）';
            }
            el.focus();
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
        return toast((res.firstErr || '尚有必填欄位未完成') + lockedHint, 'error');
      }
      const ok = await commitRunners([res.runner]);
      if (ok && !State.currentMember) {
        $('#regName').value = '';
        $('#regIdCard').value = '';
        if ($('#regLast5')) $('#regLast5').value = '';
        $('#regConsent').checked = false;
        validateRegForm();
      }
    };
    $('#btnSubmitGroup').onclick = async () => {
      if (State.groupCart.length < 2) return toast('團體報名至少須 2 位成員（第 1 位團長 ＋ 至少 1 位組員），單人請改用個人報名', 'warn');
      const payMethod = getSelectedPayMethod();
      const uLast5 = String($('#groupUnifiedLast5')?.value || '').trim();
      if (payMethod === 'MANUAL_ATM' && !/^\d{5}$/.test(uLast5)) {
        return toast('🏦 銀行轉帳必填「整團匯款末五碼」（5 位純數字）', 'error');
      }
      const ok = await commitRunners([...State.groupCart]);
      if (!ok) return;
      State.groupCart = [];
      if ($('#groupUnifiedLast5')) $('#groupUnifiedLast5').value = '';
      renderGroupCart();
      validateRegForm();
    };

    // 雙因子反向查改 (/lookup) — 支援多場聯合報名＋團長整團統一管理（組員唯讀不可修改）＋已繳費嚴格鎖定費用項目
    const renderLookupEditor = (allMatches, activePid, authIdCard = '') => {
      const p = allMatches.find((x) => x.participantId === activePid) || allMatches[0];
      if (!p) return;
      const verifiedId = String(authIdCard || p.idCard || '').trim().toUpperCase();
      State.lookupSession = { pid: p.participantId, authIdCard: verifiedId, exp: Date.now() + 45 * 60 * 1000 };
      const ev = State.events.find((e) => e.eventId === p.eventId);
      const cats = State.categories.filter((c) => c.eventId === p.eventId);
      const schema = C.parseJsonSafe(ev?.formSchemaJson, C.defaultFormSchema());
      const curAddons = C.parseJsonSafe(p.addonsDetail, []);
      const addonDefs = (Array.isArray(schema.addons) ? schema.addons : []).filter((a) => a && (a.enabled !== false || (Array.isArray(curAddons) && curAddons.some((x) => x === a.name || String(x).startsWith(a.name)))));
      const cfDefs = Array.isArray(schema.customFields) ? schema.customFields : [];
      const curCf = C.parseJsonSafe(p.customFieldsJson, {});
      const paySt = String(p.payStatus || 'UNPAID').toUpperCase();
      const isPaid = paySt === 'PAID';
      const isCancelled = paySt === 'CANCELLED';
      const isEventClosed = String(ev?.status || '').toLowerCase() === 'closed';
      const isClosedLock = isCancelled || String(ev?.status || '').toLowerCase() === 'finished' || p.raceStatus === 'finished';

      // 團體報名團長／組員權限判定：僅團長可修改整團資料與統一匯款，組員僅可唯讀檢視！
      const hasGroup = Boolean(String(p.groupCode || '').trim());
      const groupMembers = hasGroup ? C.getGroupMembers(State.participants, p.groupCode, p.eventId) : [];
      const groupLeader = hasGroup ? C.getGroupLeader(State.participants, p.groupCode, p.eventId) : null;
      const isGroupLeaderLogin = Boolean(hasGroup && groupLeader && String(groupLeader.idCard || '').toUpperCase() === verifiedId);
      const isGroupMemberReadOnly = Boolean(hasGroup && !isGroupLeaderLogin);
      const isEditingOtherMember = Boolean(isGroupLeaderLogin && groupLeader && p.participantId !== groupLeader.participantId);
      const groupUnpaid = groupMembers.filter((m) => ['UNPAID', 'PENDING_PAY'].includes(String(m.payStatus || '').toUpperCase()));
      const groupGrandTotal = groupMembers.reduce((s, m) => s + Number(m.totalAmount || 0), 0);

      const editLocked = isClosedLock || isGroupMemberReadOnly;
      const feeLocked = isPaid || isClosedLock || isEventClosed || isGroupMemberReadOnly;
      const evPayMode = C.getEventPaymentMode(ev);
      const isPayuniEv = evPayMode === 'ONLINE_PAYUNi';

      // 若本筆屬多場合併單 (TURM-...)，整理同合併單之所有場次
      const bundleCode = C.isBundleOrderCode(p.merTradeNo) ? String(p.merTradeNo).toUpperCase() : '';
      const bundleSiblings = bundleCode
        ? allMatches.filter((x) => String(x.merTradeNo || '').toUpperCase() === bundleCode)
        : [];
      const bundleUnpaid = bundleSiblings.filter((x) => {
        const s = String(x.payStatus || '').toUpperCase();
        return s !== 'PAID' && s !== 'CANCELLED';
      });
      const bundleGrandTotal = bundleSiblings.reduce((s, x) => s + Number(x.totalAmount || 0), 0);

      // 自己名下報名場次（不含其他組員）
      const ownMatches = allMatches.filter((m) => String(m.idCard || '').toUpperCase() === verifiedId);

      $('#lookupTimerBadge').classList.remove('hidden');
      $('#lookupEditBox').classList.remove('hidden');
      $('#lookupEditBox').innerHTML = `
        ${ownMatches.length > 1 ? `
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div class="font-black text-slate-800">📋 您名下共有 ${ownMatches.length} 場報名紀錄（點選切換查看或修改）：</div>
            <div class="flex flex-wrap gap-1.5">
              ${ownMatches.map((m) => {
                const mev = State.events.find((e) => e.eventId === m.eventId);
                const mst = String(m.payStatus || 'UNPAID').toUpperCase();
                const act = m.eventId === p.eventId && (m.participantId === p.participantId || (m.groupCode && m.groupCode === p.groupCode));
                return `<button type="button" data-lk-switch="${m.participantId}" class="px-3 py-1.5 rounded-lg border text-left transition ${act ? 'bg-slate-900 border-slate-900 text-white font-black' : 'bg-white border-slate-300 text-slate-700 hover:border-amber-400 font-bold'}">
                  ${C.escapeHtml(mev?.nameZh || m.eventId)} <span class="mono opacity-80">(${mst}${m.bibNumber ? `・${m.bibNumber}` : ''})</span>
                </button>`;
              }).join('')}
            </div>
          </div>` : ''}

        ${isGroupLeaderLogin ? `
          <div class="p-3.5 rounded-xl bg-amber-50 border-2 border-amber-400 space-y-2.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-2">
              <div>
                <div class="font-black text-sm text-amber-950">👑 團長管理：${C.escapeHtml(p.groupName || '團報')} <span class="mono">(${C.escapeHtml(p.groupCode)})</span></div>
                <div class="text-[11px] text-amber-900 mt-0.5">共 <b>${groupMembers.length}</b> 人 ｜ 總額 <b class="mono text-rose-700">NT$ ${groupGrandTotal.toLocaleString()}</b></div>
              </div>
              <span class="px-2.5 py-1 rounded-full font-black ${groupUnpaid.length ? 'bg-rose-100 text-rose-800' : 'bg-emerald-600 text-white'}">${groupUnpaid.length ? `待對帳 (${groupUnpaid.length}/${groupMembers.length})` : '✅ 全團已繳'}</span>
            </div>
            ${groupUnpaid.length >= 1 && !isPayuniEv && !isEventClosed && !isClosedLock ? `
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-bold text-amber-950">🏦 整團末 5 碼：</span>
                <input id="lkGroupLast5" type="text" maxlength="5" value="${C.escapeHtml(groupLeader?.remittanceLast5 || '')}" placeholder="5 碼數字" class="px-3 py-1.5 border border-amber-400 rounded-lg mono bg-white w-40" />
                <button type="button" id="btnSaveGroupLast5" class="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow">💾 套用全團</button>
              </div>` : ''}
            <div class="flex flex-wrap gap-1.5">
              ${groupMembers.map((m, idx) => {
                const isLdr = groupLeader && m.participantId === groupLeader.participantId;
                const active = m.participantId === p.participantId;
                return `<button type="button" data-lk-switch="${m.participantId}" class="px-2.5 py-1.5 rounded-lg border transition ${active ? 'bg-slate-900 border-slate-900 text-white font-black' : 'bg-white border-amber-300 text-slate-800 hover:border-amber-500 font-bold'}">
                  ${isLdr ? '👑' : `#${idx}`} ${C.escapeHtml(m.name)} <span class="mono opacity-80">(${m.bibNumber || m.payStatus})</span>
                </button>`;
              }).join('')}
            </div>
          </div>` : ''}

        ${isGroupMemberReadOnly ? `
          <div class="p-3.5 rounded-xl bg-rose-50 border-2 border-rose-400 text-xs text-rose-950 space-y-1">
            <div class="font-black text-sm">🔒 組員唯讀（不可修改）</div>
            <div>如需異動資料或補填末 5 碼，請洽團長「<b>${C.escapeHtml(groupLeader?.name || '團長')}</b>」登入修改。</div>
          </div>` : ''}

        ${bundleSiblings.length >= 2 ? `
          <div class="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 space-y-2 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-black text-emerald-950">📦 合併單 <span class="mono">${bundleCode}</span>（${bundleSiblings.length} 場・NT$ ${bundleGrandTotal.toLocaleString()}）</div>
              <span class="px-2 py-0.5 rounded-full font-bold ${bundleUnpaid.length ? 'bg-amber-200 text-amber-950' : 'bg-emerald-600 text-white'}">${bundleUnpaid.length ? `待對帳 ${bundleUnpaid.length} 場` : '✅ 已全數入帳'}</span>
            </div>
            ${bundleUnpaid.length >= 1 && !isPayuniEv ? `
              <div class="flex flex-wrap items-center gap-2 pt-1">
                <input id="lkBundleLast5" type="text" maxlength="5" value="${C.escapeHtml(p.remittanceLast5 || '')}" placeholder="5 碼末五碼" class="px-3 py-1.5 border border-emerald-400 rounded-lg mono bg-white w-40" />
                <button type="button" id="btnSaveBundleLast5" class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black">💾 套用全單</button>
              </div>` : ''}
          </div>` : ''}

        ${!isGroupMemberReadOnly ? `
          <div class="p-3 rounded-xl text-xs font-bold ${isClosedLock ? 'bg-slate-200 border border-slate-400 text-slate-800' : (isPaid ? 'bg-amber-50 border-2 border-amber-400 text-amber-950' : 'bg-sky-50 border-2 border-sky-300 text-sky-950')}">
            ${isClosedLock
              ? `🔒 已${isCancelled ? '取消' : (ev?.status === 'finished' ? '結案鎖定' : '完賽')}，僅供查閱。`
              : (isPaid
                ? `🔒 已繳費：費用項目已鎖定，聯絡資料仍可修改。`
                : `✏️ 未繳費：可修改組別、加購與聯絡資料。`)}
          </div>` : ''}

        <!-- 區塊 1：費用項目 -->
        <div class="p-3.5 rounded-xl border ${feeLocked ? 'bg-slate-100/90 border-slate-300' : 'bg-amber-50/40 border-amber-200'} space-y-2.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-black text-slate-900">💰 費用項目（${C.escapeHtml(ev?.nameZh || p.eventId)}） ${feeLocked ? '<span class="ml-1 px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px]">🔒 已鎖定</span>' : '<span class="ml-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">✏️ 可修改</span>'}</span>
            <span class="mono font-black text-base text-amber-700" id="lkTotalDisplay">${hasGroup ? `小計 NT$ ${Number(p.totalAmount || 0).toLocaleString()}（全團 NT$ ${groupGrandTotal.toLocaleString()}）` : `NT$ ${Number(p.totalAmount || 0).toLocaleString()}`}</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div><label class="font-bold">序號 / 號碼布 / 狀態</label><input disabled value="${p.participantId}｜${p.bibNumber || '待配號'}｜${paySt}" class="w-full px-2.5 py-2 border rounded-lg bg-slate-200/70 mono mt-0.5" /></div>
            <div><label class="font-bold">報名組別 ${feeLocked ? '🔒' : ''}</label>
              <select id="lkCat" ${feeLocked ? 'disabled' : ''} class="w-full px-2.5 py-2 border rounded-lg mt-0.5 ${feeLocked ? 'bg-slate-200/70 cursor-not-allowed' : 'bg-white'}">
                ${cats.map((c) => {
                  const usedC = State.participants.filter((x) => x.eventId === p.eventId && x.catId === c.catId && x.participantId !== p.participantId && String(x.payStatus).toUpperCase() !== 'CANCELLED').length;
                  const cFull = Number(c.quota) > 0 && usedC >= Number(c.quota);
                  const pr = C.getEffectiveCategoryPrice(ev, c);
                  const pTxt = pr.isEarlyBird ? `🐤早鳥 NT$${pr.fee} / 原$${pr.regularFee}` : `NT$${pr.fee}`;
                  return `<option value="${c.catId}" data-fee="${pr.fee}" ${c.catId === p.catId ? 'selected' : ''}>${C.escapeHtml(c.name)} (${pTxt}${cFull && c.catId !== p.catId ? '・已額滿' : ''})</option>`;
                }).join('')}
              </select>
            </div>
            <div><label class="font-bold">${isPayuniEv ? '金流單號 / 付款別 🔒' : (hasGroup ? '整團統一匯款末五碼 🔒' : `匯款末五碼 ${feeLocked ? '🔒' : ''}`)}</label>
              ${isPayuniEv
                ? `<input id="lkLast5" disabled value="${C.escapeHtml(p.merTradeNo || p.paymentType || 'PAYUNi 線上金流')}" class="w-full px-2.5 py-2 border rounded-lg mono mt-0.5 bg-slate-200/70 cursor-not-allowed" />`
                : (hasGroup
                  ? `<input id="lkLast5" disabled value="${C.escapeHtml(p.remittanceLast5 || '尚未填報（由團長統一填寫）')}" class="w-full px-2.5 py-2 border rounded-lg mono mt-0.5 bg-slate-200/70 cursor-not-allowed" />`
                  : `<input id="lkLast5" ${feeLocked ? 'disabled' : ''} value="${C.escapeHtml(p.remittanceLast5 || '')}" maxlength="5" placeholder="5 碼純數字" class="w-full px-2.5 py-2 border rounded-lg mono mt-0.5 ${feeLocked ? 'bg-slate-200/70 cursor-not-allowed' : 'bg-white'}" />`)}
            </div>
          </div>
          ${addonDefs.length ? (() => {
            const isLodg = (a) => a.code === 'lodging' || /住宿/.test(String(a.name || ''));
            const isGear = (a) => a.code === 'sport_gear' || /運動用品|體育用品/.test(String(a.name || ''));
            const lodgDef = addonDefs.find(isLodg);
            const hasLodgSaved = Boolean(lodgDef && Array.isArray(curAddons) && curAddons.some((x) => x === lodgDef.name || String(x).startsWith(lodgDef.name)));
            const savedLodgAmt = curCf.lodging_amount !== undefined ? curCf.lodging_amount : (lodgDef ? lodgDef.price : 0);
            const savedLodgNote = curCf.lodging_note || '';
            const gearDef = addonDefs.find(isGear);
            const hasGearSaved = Boolean(gearDef && Array.isArray(curAddons) && curAddons.some((x) => x === gearDef.name || String(x).startsWith(gearDef.name)));
            const savedGearAmt = curCf.gear_amount !== undefined ? curCf.gear_amount : (gearDef ? gearDef.price : 0);
            const savedGearNote = curCf.gear_note || '';
            return `
              <div class="space-y-2">
                <label class="font-bold block">加購服務 ${feeLocked ? '🔒（已鎖定）' : '（勾選即重算應繳金額）'}</label>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  ${addonDefs.map((a) => {
                    const lodgFlag = isLodg(a);
                    const gearFlag = isGear(a);
                    const chk = Array.isArray(curAddons) && curAddons.some((x) => x === a.name || String(x).startsWith(a.name));
                    const badge = lodgFlag
                      ? `<b class="text-amber-700">(自填金額)</b>`
                      : (gearFlag ? `<b class="text-sky-700">(自填金額)</b>` : `<b>+$${a.price}</b>`);
                    return `
                      <label class="flex items-center gap-2 p-2 rounded-lg border ${feeLocked ? 'bg-slate-200/60 opacity-75 cursor-not-allowed' : 'bg-white cursor-pointer hover:border-amber-400'}">
                        <input type="checkbox" class="lk-addon" data-code="${C.escapeHtml(a.code || '')}" data-name="${C.escapeHtml(a.name)}" data-price="${a.price}" ${chk ? 'checked' : ''} ${feeLocked ? 'disabled' : ''} />
                        <span>${C.escapeHtml(a.name)} ${badge}</span>
                      </label>`;
                  }).join('')}
                </div>
                ${lodgDef ? `
                  <div id="lkLodgingWrap" class="${hasLodgSaved ? '' : 'hidden'} p-2.5 rounded-xl bg-amber-50 border border-amber-300 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label class="block text-[11px] font-bold text-amber-950 mb-0.5">🏨 住宿總金額 (NT$)</label>
                      <input id="lkLodgingAmount" type="number" min="0" step="1" ${feeLocked ? 'disabled' : ''} value="${C.escapeHtml(String(savedLodgAmt ?? ''))}" class="w-full px-2 py-1.5 border border-amber-400 rounded-lg mono font-bold ${feeLocked ? 'bg-slate-200/70' : 'bg-white'}" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[11px] font-bold text-amber-950 mb-0.5">房型明細備註</label>
                      <input id="lkLodgingNote" type="text" ${feeLocked ? 'disabled' : ''} value="${C.escapeHtml(savedLodgNote)}" placeholder="例：單人房 1 間、雙人房 1 間" class="w-full px-2 py-1.5 border border-amber-300 rounded-lg ${feeLocked ? 'bg-slate-200/70' : 'bg-white'}" />
                    </div>
                  </div>` : ''}
                ${gearDef ? `
                  <div id="lkGearWrap" class="${hasGearSaved ? '' : 'hidden'} p-2.5 rounded-xl bg-sky-50 border border-sky-300 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label class="block text-[11px] font-bold text-sky-950 mb-0.5">🏃 用品加購總金額 (NT$)</label>
                      <input id="lkGearAmount" type="number" min="0" step="1" ${feeLocked ? 'disabled' : ''} value="${C.escapeHtml(String(savedGearAmt ?? ''))}" class="w-full px-2 py-1.5 border border-sky-400 rounded-lg mono font-bold ${feeLocked ? 'bg-slate-200/70' : 'bg-white'}" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[11px] font-bold text-sky-950 mb-0.5">品項明細備註</label>
                      <input id="lkGearNote" type="text" ${feeLocked ? 'disabled' : ''} value="${C.escapeHtml(savedGearNote)}" placeholder="例：排汗衣 L 號 1 件、機能襪 2 雙" class="w-full px-2 py-1.5 border border-sky-300 rounded-lg ${feeLocked ? 'bg-slate-200/70' : 'bg-white'}" />
                    </div>
                  </div>` : ''}
              </div>`;
          })() : ''}
        </div>

        <!-- 聯絡資料 -->
        <div class="p-3.5 rounded-xl border bg-white space-y-2.5 text-xs">
          <div class="font-black text-slate-900">✏️ 聯絡資料（${C.escapeHtml(p.name)}）</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div><label class="font-bold">手機</label><input id="lkPhone" ${editLocked ? 'disabled' : ''} value="${C.escapeHtml(p.phone || '')}" maxlength="10" class="w-full px-2.5 py-2 border rounded-lg mono mt-0.5 ${editLocked ? 'bg-slate-100' : ''}" /></div>
            <div><label class="font-bold">Email ${isEditingOtherMember ? '🔒' : ''}</label><input id="lkEmail" ${editLocked || isEditingOtherMember ? 'disabled' : ''} type="email" value="${C.escapeHtml(p.email || '')}" class="w-full px-2.5 py-2 border rounded-lg mt-0.5 ${editLocked || isEditingOtherMember ? 'bg-slate-100' : ''}" /></div>
            <div><label class="font-bold">住址</label><input id="lkCity" ${editLocked ? 'disabled' : ''} value="${C.escapeHtml(p.city || '')}" autocomplete="off" class="w-full px-2.5 py-2 border rounded-lg mt-0.5 ${editLocked ? 'bg-slate-100' : ''}" /></div>
            <div><label class="font-bold">緊急聯絡人</label><input id="lkEmergName" ${editLocked ? 'disabled' : ''} value="${C.escapeHtml(p.emergencyName || '')}" class="w-full px-2.5 py-2 border rounded-lg mt-0.5 ${editLocked ? 'bg-slate-100' : ''}" /></div>
            <div><label class="font-bold">緊急聯絡電話</label><input id="lkEmergPhone" ${editLocked ? 'disabled' : ''} value="${C.escapeHtml(p.emergencyPhone || '')}" maxlength="10" class="w-full px-2.5 py-2 border rounded-lg mono mt-0.5 ${editLocked ? 'bg-slate-100' : ''}" /></div>
            <div><label class="font-bold">飲食習慣</label>
              <select id="lkDiet" ${editLocked ? 'disabled' : ''} class="w-full px-2.5 py-2 border rounded-lg mt-0.5 ${editLocked ? 'bg-slate-100' : ''}">
                ${(C.DIET_OPTIONS || ['葷', '素']).map((d) => `<option value="${d}" ${C.normalizeDietValue(p.diet) === d ? 'selected' : ''}>${d}</option>`).join('')}
              </select>
            </div>
            <div class="sm:col-span-3"><label class="font-bold">備註</label><input id="lkRemark" ${editLocked ? 'disabled' : ''} value="${C.escapeHtml(p.remark || '')}" class="w-full px-2.5 py-2 border rounded-lg mt-0.5 ${editLocked ? 'bg-slate-100' : ''}" /></div>
          </div>
          ${cfDefs.length ? `
            <div class="pt-2 border-t space-y-2">
              <div class="font-bold text-indigo-900">📝 其他欄位</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${cfDefs.map((f) => {
                  const v = curCf[f.key];
                  const strV = Array.isArray(v) ? v.join(', ') : String(v ?? '');
                  if (f.type === 'select') {
                    return `<div><label class="font-bold">${C.escapeHtml(f.label)}</label><select data-lk-cf="${C.escapeHtml(f.key)}" data-lk-cftype="select" ${editLocked ? 'disabled' : ''} class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5 ${editLocked ? 'bg-slate-100' : ''}"><option value="">請選擇</option>${(f.options || []).map((o) => `<option value="${C.escapeHtml(o)}" ${strV === o ? 'selected' : ''}>${C.escapeHtml(o)}</option>`).join('')}</select></div>`;
                  }
                  return `<div><label class="font-bold">${C.escapeHtml(f.label)}</label><input data-lk-cf="${C.escapeHtml(f.key)}" data-lk-cftype="${f.type}" ${editLocked ? 'disabled' : ''} value="${C.escapeHtml(strV)}" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5 ${editLocked ? 'bg-slate-100' : ''}" /></div>`;
                }).join('')}
              </div>
            </div>` : ''}
        </div>

        ${editLocked ? '' : `<button id="btnSaveLookup" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow">💾 儲存修改</button>`}`;

      $$('[data-lk-switch]').forEach((b) => {
        b.onclick = () => renderLookupEditor(allMatches, b.dataset.lkSwitch, verifiedId);
      });

      const grpLast5Btn = document.getElementById('btnSaveGroupLast5');
      if (grpLast5Btn) {
        grpLast5Btn.onclick = async () => {
          const inp = document.getElementById('lkGroupLast5');
          const l5 = String(inp?.value || '').trim();
          if (!/^\d{5}$/.test(l5)) return toast('整團統一匯款末五碼限 5 位純數字', 'error');
          for (const item of groupUnpaid) {
            item.remittanceLast5 = l5;
            await C.TurDB.put('participants', item);
          }
          await enqueueSync('updateGroupLast5', { idCard: verifiedId, eventId: p.eventId, groupCode: p.groupCode, remittanceLast5: l5 });
          renderLookupEditor(allMatches, p.participantId, verifiedId);
          toast(`✅ 已由團長一次更新整團 ${p.groupCode}（共 ${groupUnpaid.length} 人）之統一匯款末五碼（${l5}）！`, 'success');
        };
      }

      const bundleBtn = document.getElementById('btnSaveBundleLast5');
      if (bundleBtn) {
        bundleBtn.onclick = async () => {
          const inp = document.getElementById('lkBundleLast5');
          const l5 = String(inp?.value || '').trim();
          if (!/^\d{5}$/.test(l5)) return toast('匯款末五碼限 5 位純數字', 'error');
          for (const item of bundleUnpaid) {
            item.remittanceLast5 = l5;
            await C.TurDB.put('participants', item);
          }
          await enqueueSync('updateBundleLast5', { idCard: verifiedId, bundleCode, remittanceLast5: l5 });
          renderLookupEditor(allMatches, p.participantId, verifiedId);
          toast(`✅ 已一次更新合併單 ${bundleCode} 全部 ${bundleUnpaid.length} 場之末五碼（${l5}）！`, 'success');
        };
      }

      const isLkLodg = (cb) => cb.dataset.code === 'lodging' || /住宿/.test(cb.dataset.name || '');
      const isLkGear = (cb) => cb.dataset.code === 'sport_gear' || /運動用品|體育用品/.test(cb.dataset.name || '');
      const recalcLookupTotal = () => {
        if (feeLocked) return Number(p.totalAmount || 0);
        const selCatId = document.getElementById('lkCat').value;
        const nc = cats.find((c) => c.catId === selCatId);
        const checkedAddons = $$('.lk-addon:checked');
        const hasLodg = checkedAddons.some(isLkLodg);
        const lkLodgWrap = document.getElementById('lkLodgingWrap');
        if (lkLodgWrap) lkLodgWrap.classList.toggle('hidden', !hasLodg);
        const lodgAmtVal = hasLodg ? Math.max(0, Math.round(Number(document.getElementById('lkLodgingAmount')?.value || 0))) : 0;
        const hasGear = checkedAddons.some(isLkGear);
        const lkGearWrap = document.getElementById('lkGearWrap');
        if (lkGearWrap) lkGearWrap.classList.toggle('hidden', !hasGear);
        const gearAmtVal = hasGear ? Math.max(0, Math.round(Number(document.getElementById('lkGearAmount')?.value || 0))) : 0;
        const addonSum = checkedAddons.reduce((s, cb) => {
          if (isLkLodg(cb)) return s + lodgAmtVal;
          if (isLkGear(cb)) return s + gearAmtVal;
          return s + Number(cb.dataset.price || 0);
        }, 0);
        const pr = C.getEffectiveCategoryPrice(ev, nc);
        const total = pr.fee + addonSum;
        document.getElementById('lkTotalDisplay').textContent = hasGroup
          ? `本員小計：NT$ ${total.toLocaleString()}${pr.isEarlyBird ? ' (🐤 早鳥價)' : ''}`
          : `本場應繳：NT$ ${total.toLocaleString()}${pr.isEarlyBird ? ' (🐤 早鳥價)' : ''}`;
        return total;
      };
      if (!feeLocked) {
        document.getElementById('lkCat').onchange = recalcLookupTotal;
        $$('.lk-addon').forEach((cb) => { cb.onchange = recalcLookupTotal; });
        const lkLodgAmtInp = document.getElementById('lkLodgingAmount');
        if (lkLodgAmtInp) lkLodgAmtInp.oninput = recalcLookupTotal;
        const lkGearAmtInp = document.getElementById('lkGearAmount');
        if (lkGearAmtInp) lkGearAmtInp.oninput = recalcLookupTotal;
      }

      const saveBtn = document.getElementById('btnSaveLookup');
      if (saveBtn) {
        saveBtn.onclick = async () => {
          if (isGroupMemberReadOnly) return toast('團體報名僅限團長登入修改資料', 'error');
          if (!State.lookupSession || Date.now() > State.lookupSession.exp) return toast('查改已逾 45 分鐘效期，請重新驗證', 'error');
          const phone = document.getElementById('lkPhone').value.trim();
          const email = isEditingOtherMember ? (groupLeader?.email || p.email) : document.getElementById('lkEmail').value.trim();
          const emergName = document.getElementById('lkEmergName').value.trim();
          const emergPhone = document.getElementById('lkEmergPhone').value.trim();
          if (!/^09\d{8}$/.test(phone)) return toast('手機號碼須為 09 開頭 10 碼', 'error');
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return toast('Email 格式錯誤', 'error');
          if (emergName && emergName === p.name) return toast('緊急聯絡人不可與本人同名', 'error');
          if (emergPhone && emergPhone === phone) return toast('緊急聯絡電話不可與本人手機相同', 'error');

          const patch = {
            phone,
            email,
            city: document.getElementById('lkCity').value.trim(),
            emergencyName: emergName,
            emergencyPhone: emergPhone,
            diet: document.getElementById('lkDiet').value,
            remark: document.getElementById('lkRemark').value.trim()
          };
          if (cfDefs.length) {
            const nextCf = { ...curCf };
            $$('[data-lk-cf]').forEach((inp) => {
              const k = inp.dataset.lkCf;
              const t = inp.dataset.lkCftype;
              nextCf[k] = t === 'checkbox'
                ? inp.value.split(/[,，、]/).map((s) => s.trim()).filter(Boolean)
                : inp.value.trim();
            });
            patch.customFieldsJson = JSON.stringify(nextCf);
          }

          if (!feeLocked) {
            if (!hasGroup && String(p.payMethod || 'MANUAL_ATM') === 'MANUAL_ATM') {
              const l5 = document.getElementById('lkLast5').value.trim();
              if (!l5 && String(p.remittanceLast5 || '').trim()) {
                return toast('已填寫之匯款末五碼不可清空，請輸入 5 位純數字', 'error');
              }
              if (l5 && !/^\d{5}$/.test(l5)) return toast('匯款末五碼限 5 位純數字', 'error');
              patch.remittanceLast5 = l5;
            }
            const nextCatId = document.getElementById('lkCat').value;
            if (nextCatId !== p.catId) {
              const targetCat = cats.find((c) => c.catId === nextCatId);
              const tq = Number(targetCat?.quota || 0);
              const usedTarget = State.participants.filter((x) => x.eventId === p.eventId && x.catId === nextCatId && x.participantId !== p.participantId && String(x.payStatus).toUpperCase() !== 'CANCELLED').length;
              if (tq > 0 && usedTarget >= tq) return toast(`分組「${targetCat?.name || nextCatId}」名額已滿 (${tq} 人)，無法更換！`, 'error');
              const nextPr = C.getEffectiveCategoryPrice(ev, targetCat);
              const cleanedRem = String(patch.remark || '').replace(/\[早鳥價\]\s*/g, '').trim();
              patch.remark = nextPr.isEarlyBird ? ['[早鳥價]', cleanedRem].filter(Boolean).join(' ') : cleanedRem;
            }
            const lkLodgAmt = Math.max(0, Math.round(Number(document.getElementById('lkLodgingAmount')?.value || 0)));
            const lkLodgNote = String(document.getElementById('lkLodgingNote')?.value || '').trim();
            const lkGearAmt = Math.max(0, Math.round(Number(document.getElementById('lkGearAmount')?.value || 0)));
            const lkGearNote = String(document.getElementById('lkGearNote')?.value || '').trim();
            const hasLkLodg = $$('.lk-addon:checked').some(isLkLodg);
            const hasLkGear = $$('.lk-addon:checked').some(isLkGear);
            if (hasLkLodg && lkLodgAmt <= 0) return toast('已勾選住宿加購，請輸入大於 0 的住宿總金額', 'error');
            if (hasLkGear && lkGearAmt <= 0) return toast('已勾選用品加購，請輸入大於 0 的用品總金額', 'error');
            const addons = $$('.lk-addon:checked').map((cb) => {
              if (isLkLodg(cb)) return `${cb.dataset.name} NT$${lkLodgAmt}${lkLodgNote ? `（${lkLodgNote}）` : ''}`;
              if (isLkGear(cb)) return `${cb.dataset.name} NT$${lkGearAmt}${lkGearNote ? `（${lkGearNote}）` : ''}`;
              return cb.dataset.name;
            });
            const nextCfMerged = C.parseJsonSafe(patch.customFieldsJson || p.customFieldsJson, { ...curCf });
            if (hasLkLodg) {
              nextCfMerged.lodging_amount = lkLodgAmt;
              nextCfMerged.lodging_note = lkLodgNote;
            } else {
              delete nextCfMerged.lodging_amount;
              delete nextCfMerged.lodging_note;
            }
            if (hasLkGear) {
              nextCfMerged.gear_amount = lkGearAmt;
              nextCfMerged.gear_note = lkGearNote;
            } else {
              delete nextCfMerged.gear_amount;
              delete nextCfMerged.gear_note;
            }
            // 同步更新備註內的住宿與用品標籤，避免殘留修改前之舊金額
            const strippedRem = String(patch.remark || '')
              .replace(/\[住宿[^\]]*\]\s*/g, '')
              .replace(/\[用品加購[^\]]*\]\s*/g, '')
              .trim();
            const newLodgTag = hasLkLodg ? `[住宿 NT$${lkLodgAmt}${lkLodgNote ? `：${lkLodgNote}` : ''}]` : '';
            const newGearTag = hasLkGear ? `[用品加購 NT$${lkGearAmt}${lkGearNote ? `：${lkGearNote}` : ''}]` : '';
            patch.remark = [newLodgTag, newGearTag, strippedRem].filter(Boolean).join(' ');
            patch.customFieldsJson = JSON.stringify(nextCfMerged);
            patch.catId = nextCatId;
            patch.addonsDetail = JSON.stringify(addons);
            patch.totalAmount = recalcLookupTotal();
          }

          Object.assign(p, patch);
          await C.TurDB.put('participants', p);
          // 若團長修改了團長自己的 Email，同步更新全團成員之聯絡 Email
          if (isGroupLeaderLogin && !isEditingOtherMember && patch.email) {
            for (const m of groupMembers) {
              if (m.participantId !== p.participantId) {
                m.email = patch.email;
                await C.TurDB.put('participants', m);
              }
            }
          }
          await enqueueSync('updateSelfRegistration', { participantId: p.participantId, idCard: verifiedId, patch });
          renderLookupEditor(allMatches, p.participantId, verifiedId);
          toast(isPaid
            ? `✅ 已更新「${p.name}」聯絡資料（費用維持鎖定）｜✉️ 已寄出通知信${hasGroup ? '給團長' : ''}！`
            : `✅ 已更新「${p.name}」報名資料與金額｜✉️ 已寄出通知信${hasGroup ? '給團長' : ''}！`, 'success');
        };
      }
    };

    $('#btnLookupVerify').onclick = async () => {
      const idCard = $('#lookupIdCard').value.trim().toUpperCase();
      const cred = $('#lookupCred').value.trim().toUpperCase();
      if (!idCard || !cred) return toast('請同時輸入身分證／護照與序號（或團報碼／合併單號／Email）', 'warn');
      let matched = State.participants.find((x) => String(x.idCard || '').toUpperCase() === idCard && (
        String(x.participantId || '').toUpperCase() === cred ||
        String(x.email || '').toUpperCase() === cred ||
        String(x.merTradeNo || '').toUpperCase() === cred ||
        String(x.groupCode || '').toUpperCase() === cred
      ));
      if (!matched && isCloudSyncEnabled()) {
        try {
          const res = await C.gasPost(State.gasUrl, { action: 'verifyLookupRunner', idCard, cred }, { timeoutMs: 18000 });
          if (res && res.ok && Array.isArray(res.participants) && res.participants.length) {
            mergeVerifiedParticipants(res.participants);
            matched = res.participants.find((x) => String(x.idCard || '').toUpperCase() === idCard) || res.participants[0];
          }
        } catch (_) {}
      }
      if (!matched) return toast('查無報名資料，請確認身分證與序號／團報碼／合併單號／Email', 'error');
      const ownMatches = State.participants.filter((x) => String(x.idCard || '').toUpperCase() === idCard && String(x.payStatus || '').toUpperCase() !== 'CANCELLED');
      const allMap = new Map();
      (ownMatches.length ? ownMatches : [matched]).forEach((m) => {
        allMap.set(m.participantId, m);
        // 若驗證者為某團團長，一併載入該團全體組員供團長統一管理
        if (m.groupCode && C.getParticipantGroupRole(m, State.participants) === 'leader') {
          C.getGroupMembers(State.participants, m.groupCode, m.eventId).forEach((gm) => allMap.set(gm.participantId, gm));
        }
      });
      renderLookupEditor([...allMap.values()], matched.participantId, idCard);
    };

    // Zone 1 Controls
    $('#btnZ1BackToLobby').onclick = () => {
      if (C.NFC?.isScanning) C.NFC.stopScanning();
      State.z1ViewMode = 'lobby';
      saveNavState();
      if (getZ()) getZ().renderZone1(AppBridge);
    };
    $('#z1EventSelect').onchange = (e) => { State.z1EventId = e.target.value; State.z1ViewMode = 'detail'; saveNavState(); if (getZ()) getZ().renderZone1(AppBridge); };
    $$('[data-z1tab]').forEach((b) => {
      b.onclick = () => {
        State.z1ActiveTab = b.dataset.z1tab;
        if (b.dataset.z1tab === 'chip' && !State.z1ChipSub) State.z1ChipSub = 'start';
        saveNavState();
        $$('[data-z1tab]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        $$('.z1-panel').forEach((p) => p.classList.add('hidden'));
        $(`#z1-${b.dataset.z1tab}`).classList.remove('hidden');
        if (getZ()?.renderZone1Tab) getZ().renderZone1Tab(AppBridge, b.dataset.z1tab);
      };
    });
    // 建立新活動 Modal（先分組設定含一般價格，再連動各組早鳥價 ＋ 距離賽/繞圈賽 ＋ 轉帳/金流）
    let newEvCatSeq = 0;
    let newEvDraftCats = [];
    const getDefaultNewEvPrefix = (idx, isLap) => {
      if (isLap) return idx === 0 ? 'L' : `L${idx + 1}`;
      return idx < 26 ? String.fromCharCode(65 + idx) : `G${idx + 1}`;
    };
    const createEmptyNewEvCat = (idx, isLap) => ({
      uid: ++newEvCatSeq,
      name: '',
      distanceKm: '',
      timeLimitHours: '',
      fee: '',
      earlyBirdFee: '',
      bibPrefix: getDefaultNewEvPrefix(idx, isLap),
      bibPrefixManual: false,
      bibStartNum: '001',
      quota: '300',
      isWarrior800: false,
      customRaceStart: '',
      routeDesc: '',
      routeUrl: ''
    });
    const updateNewEvEarlyBirdRowSummary = (cat) => {
      const row = document.getElementById(`newEvEbRow-${cat.uid}`);
      if (!row) return;
      const idx = newEvDraftCats.findIndex((x) => x.uid === cat.uid);
      const titleEl = row.querySelector('[data-eb-title]');
      const feeHintEl = row.querySelector('[data-eb-fee-hint]');
      const inp = row.querySelector('input[data-eb-uid]');
      const ebOn = Boolean($('#newEvEarlyBird')?.checked);
      const feeTrim = String(cat.fee ?? '').trim();
      const feeNum = feeTrim === '' ? NaN : Number(feeTrim);
      const isFree = !isNaN(feeNum) && feeNum === 0;
      if (titleEl) titleEl.textContent = `第 ${idx + 1} 組：${cat.name.trim() || '未命名分組'}`;
      if (feeHintEl) {
        if (feeTrim === '' || isNaN(feeNum) || feeNum < 0) {
          feeHintEl.textContent = '請先於上方輸入一般價格';
          feeHintEl.className = 'text-[11px] text-amber-700 font-bold';
        } else if (isFree) {
          feeHintEl.textContent = '一般 NT$0（免費組，免填早鳥）';
          feeHintEl.className = 'text-[11px] text-slate-500';
        } else {
          feeHintEl.textContent = `一般 NT$${feeNum.toLocaleString()}（早鳥須小於此金額）`;
          feeHintEl.className = 'text-[11px] text-emerald-800 font-bold';
        }
      }
      if (inp) {
        inp.disabled = !ebOn || isFree;
        if (isFree) {
          inp.value = '';
          cat.earlyBirdFee = '';
          inp.placeholder = '免費組免填';
        } else {
          inp.placeholder = (!isNaN(feeNum) && feeNum > 1) ? `須小於 ${feeNum}` : '請輸入早鳥金額';
        }
      }
    };
    const renderNewEvEarlyBirdRows = () => {
      const box = $('#newEvEarlyBirdCatList');
      if (!box) return;
      const ebOn = Boolean($('#newEvEarlyBird')?.checked);
      box.innerHTML = newEvDraftCats.map((cat, idx) => {
        const feeTrim = String(cat.fee ?? '').trim();
        const feeNum = feeTrim === '' ? NaN : Number(feeTrim);
        const isFree = !isNaN(feeNum) && feeNum === 0;
        const placeholder = isFree
          ? '免費組免填'
          : ((!isNaN(feeNum) && feeNum > 1) ? `須小於 ${feeNum}` : '請輸入早鳥金額');
        return `
          <div id="newEvEbRow-${cat.uid}" class="p-2.5 rounded-lg bg-white border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="min-w-0">
              <div data-eb-title class="font-bold text-slate-900 truncate">第 ${idx + 1} 組：${C.escapeHtml(cat.name.trim() || '未命名分組')}</div>
              <div data-eb-fee-hint class="text-[11px] ${isFree ? 'text-slate-500' : (isNaN(feeNum) ? 'text-amber-700 font-bold' : 'text-emerald-800 font-bold')}">
                ${feeTrim === '' || isNaN(feeNum) || feeNum < 0
                  ? '請先於上方輸入一般價格'
                  : (isFree ? '一般 NT$0（免費組，免填早鳥）' : `一般 NT$${feeNum.toLocaleString()}（早鳥須小於此金額）`)}
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="text-[11px] font-bold text-emerald-900">早鳥 NT$</span>
              <input type="number" min="1" step="1" data-eb-uid="${cat.uid}" value="${C.escapeHtml(isFree ? '' : String(cat.earlyBirdFee ?? ''))}" ${(!ebOn || isFree) ? 'disabled' : ''} placeholder="${C.escapeHtml(placeholder)}" class="w-36 px-2.5 py-1.5 border border-emerald-400 rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-400 mono font-bold" />
            </div>
          </div>`;
      }).join('');
      box.querySelectorAll('input[data-eb-uid]').forEach((inp) => {
        inp.oninput = () => {
          const uid = Number(inp.dataset.ebUid);
          const target = newEvDraftCats.find((c) => c.uid === uid);
          if (target) target.earlyBirdFee = inp.value.trim();
        };
      });
    };
    const renderNewEvCategories = () => {
      const box = $('#newEvCatList');
      if (!box) return;
      const isLap = $('#newEvRaceType').value === 'lap_timed';
      const stagOn = Boolean($('#newEvStaggeredStart')?.checked);
      const baseStartRaw = ($('#newEvRaceStart')?.value || '').trim();
      const baseStartNorm = baseStartRaw ? (baseStartRaw.replace('T', ' ') + (baseStartRaw.length === 16 ? ':00' : '')) : '';
      if ($('#newEvStaggeredHint')) $('#newEvStaggeredHint').classList.toggle('hidden', !stagOn);
      const sec = $('#newEvCategoriesSection');
      if (sec) {
        sec.className = isLap
          ? 'p-3.5 rounded-xl bg-indigo-50/70 border-2 border-indigo-300 space-y-2.5'
          : 'p-3.5 rounded-xl bg-sky-50/70 border-2 border-sky-300 space-y-2.5';
      }
      if ($('#newEvCatModeHint')) {
        $('#newEvCatModeHint').textContent = isLap
          ? '繞圈賽：距離免填，每組必填名稱、比賽時長 (小時)、一般價格與配號前綴'
          : '距離賽：每組必填名稱、距離 (km，至小數 3 位)、限時 (小時)、一般價格與配號前綴';
      }
      box.innerHTML = newEvDraftCats.map((cat, idx) => {
        const effStart = (stagOn && cat.customRaceStart) ? cat.customRaceStart : baseStartNorm;
        const cutoffStr = C.calcCutoffFromStartAndHours(effStart, cat.timeLimitHours);
        const effStartInp = effStart ? effStart.replace(' ', 'T').slice(0, 19) : '';
        const isCrossDayCut = Boolean(effStart && cutoffStr && effStart.slice(0, 10) !== cutoffStr.slice(0, 10));
        const cutoffDisp = cutoffStr ? `${cutoffStr.slice(0, 16)}${isCrossDayCut ? '（跨日）' : ''}` : '請先設定起跑時間與限時';
        return `
        <div data-new-cat-uid="${cat.uid}" class="p-3 rounded-xl bg-white border ${isLap ? 'border-indigo-200' : 'border-sky-200'} space-y-2 shadow-xs">
          <div class="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <span class="font-black text-slate-800">分組 #${idx + 1}<span data-cat-cutoff-badge="${cat.uid}" class="${(!stagOn && cutoffStr) ? '' : 'hidden'} text-[11px] font-bold text-amber-700 mono"> · 🔒 關門 ${C.escapeHtml(cutoffStr ? cutoffStr.slice(5, 16) : '')}${isCrossDayCut ? '(跨日)' : ''}</span></span>
            <div class="flex items-center gap-2">
              <label class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-950 cursor-pointer">
                <input type="checkbox" data-cat-field="isWarrior800" data-uid="${cat.uid}" ${cat.isWarrior800 ? 'checked' : ''} class="accent-amber-600" />
                <span>🏅 八百壯士組</span>
              </label>
              ${newEvDraftCats.length > 1
                ? `<button type="button" data-del-new-cat="${cat.uid}" class="px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[11px]">🗑 移除</button>`
                : ''}
            </div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <div class="col-span-2 sm:col-span-3">
              <label class="font-bold text-[11px] text-slate-700">組別名稱 <span class="text-rose-600">*</span></label>
              <input type="text" data-cat-field="name" data-uid="${cat.uid}" value="${C.escapeHtml(cat.name)}" placeholder="${isLap ? '例：12H 繞圈計時組' : '例：42.195K 全馬組'}" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
            </div>
            ${!isLap ? `
              <div class="col-span-1 sm:col-span-2">
                <label class="font-bold text-[11px] text-slate-700">距離 (km) <span class="text-rose-600">*</span></label>
                <input type="number" step="0.001" min="0.001" data-cat-field="distanceKm" data-uid="${cat.uid}" value="${C.escapeHtml(cat.distanceKm)}" placeholder="例：42.195" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
              </div>` : ''}
            <div class="${isLap ? 'col-span-2 sm:col-span-3' : 'col-span-1 sm:col-span-1'}">
              <label class="font-bold text-[11px] text-slate-700">${isLap ? '比賽時長 (小時)' : '限時 (時)'} <span class="text-rose-600">*</span></label>
              <input type="number" step="0.5" min="0.5" data-cat-field="timeLimitHours" data-uid="${cat.uid}" value="${C.escapeHtml(cat.timeLimitHours)}" placeholder="${isLap ? '例：12' : '例：8'}" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
            </div>
            ${stagOn ? `
              <div class="col-span-2 sm:col-span-3 p-2 rounded-lg bg-indigo-50/70 border border-indigo-200">
                <label class="font-bold text-[11px] text-indigo-950 block mb-0.5">🏁 本組起跑日期時間（24小時制・可選跨日）*</label>
                ${C.renderDateTime24Html({ value: effStart, dataAttr: `data-new-cat-dt24="${cat.uid}"`, compact: true, borderClass: 'border-indigo-300' })}
              </div>
              <div class="col-span-2 sm:col-span-3 p-2 rounded-lg bg-slate-100 border border-slate-300">
                <label class="font-bold text-[11px] text-slate-700">🔒 本組關門時間（依限時自動推算・防打錯）</label>
                <input type="text" readonly tabindex="-1" data-cat-cutoff-display="${cat.uid}" value="${C.escapeHtml(cutoffDisp)}" class="w-full px-2 py-1 border border-slate-200 rounded-lg bg-slate-50 text-amber-900 font-bold mt-0.5 mono text-xs cursor-not-allowed select-all" />
              </div>` : ''}
            <div class="col-span-2 sm:col-span-2">
              <label class="font-bold text-[11px] text-slate-900">一般價格 (NT$) <span class="text-rose-600">*</span></label>
              <input type="number" min="0" step="1" data-cat-field="fee" data-uid="${cat.uid}" value="${C.escapeHtml(cat.fee)}" placeholder="請輸入一般報名費" class="w-full px-2.5 py-1.5 border border-sky-400 rounded-lg bg-white mt-0.5 mono font-bold" />
            </div>
            <div class="col-span-1 sm:col-span-2">
              <label class="font-bold text-[11px] text-slate-700">配號前綴 <span class="text-rose-600">*</span></label>
              <input type="text" maxlength="4" data-cat-field="bibPrefix" data-uid="${cat.uid}" value="${C.escapeHtml(cat.bibPrefix)}" placeholder="${isLap ? 'L' : 'A'}" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono uppercase" />
            </div>
            <div class="col-span-1 sm:col-span-1">
              <label class="font-bold text-[11px] text-slate-700">起始號</label>
              <input type="text" maxlength="5" data-cat-field="bibStartNum" data-uid="${cat.uid}" value="${C.escapeHtml(cat.bibStartNum)}" placeholder="001" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
            </div>
            <div class="col-span-2 sm:col-span-1">
              <label class="font-bold text-[11px] text-slate-700">限額</label>
              <input type="number" min="1" step="1" data-cat-field="quota" data-uid="${cat.uid}" value="${C.escapeHtml(cat.quota)}" placeholder="300" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
            </div>
            <div class="col-span-2 sm:col-span-3">
              <label class="font-bold text-[11px] text-sky-900">🗺️ 活動路線說明（選填）</label>
              <input type="text" data-cat-field="routeDesc" data-uid="${cat.uid}" value="${C.escapeHtml(cat.routeDesc || '')}" placeholder="例：會場起跑 → 河濱車道 → 折返點" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
            </div>
            <div class="col-span-2 sm:col-span-3">
              <label class="font-bold text-[11px] text-sky-900">🔗 軌跡圖連結 URL（選填）</label>
              <input type="url" data-cat-field="routeUrl" data-uid="${cat.uid}" value="${C.escapeHtml(cat.routeUrl || '')}" placeholder="https://..." class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
            </div>
          </div>
        </div>`;
      }).join('');

      box.querySelectorAll('[data-new-cat-dt24]').forEach((wrap) => {
        const uid = Number(wrap.dataset.newCatDt24);
        C.bindDateTime24(wrap, (nextVal) => {
          const target = newEvDraftCats.find((c) => c.uid === uid);
          if (!target) return;
          const baseNow = String($('#newEvRaceStart')?.value || '').trim();
          target.customRaceStart = (nextVal && baseNow && nextVal.slice(0, 16) === baseNow.slice(0, 16)) ? '' : nextVal;
          renderNewEvCategories();
        });
      });
      box.querySelectorAll('[data-cat-field]').forEach((el) => {
        const uid = Number(el.dataset.uid);
        const field = el.dataset.catField;
        const handler = () => {
          const target = newEvDraftCats.find((c) => c.uid === uid);
          if (!target) return;
          if (field === 'isWarrior800') {
            target.isWarrior800 = Boolean(el.checked);
            return;
          }
          if (field === 'bibPrefix') {
            target.bibPrefix = el.value.toUpperCase();
            target.bibPrefixManual = true;
            return;
          }
          target[field] = el.value;
          if (field === 'timeLimitHours') {
            const baseNorm = String($('#newEvRaceStart')?.value || '').trim();
            const stagNow = Boolean($('#newEvStaggeredStart')?.checked);
            const effS = (stagNow && target.customRaceStart) ? target.customRaceStart : baseNorm;
            const nextCut = C.calcCutoffFromStartAndHours(effS, target.timeLimitHours);
            const crossDay = Boolean(effS && nextCut && effS.slice(0, 10) !== nextCut.slice(0, 10));
            const cutDispEl = document.querySelector(`[data-cat-cutoff-display="${uid}"]`);
            if (cutDispEl) {
              cutDispEl.value = nextCut ? `${nextCut.slice(0, 16)}${crossDay ? '（跨日）' : ''}` : '請先設定起跑時間與限時';
            }
            const cutBadgeEl = document.querySelector(`[data-cat-cutoff-badge="${uid}"]`);
            if (cutBadgeEl) {
              if (!stagNow && nextCut) {
                cutBadgeEl.textContent = ` · 🔒 關門 ${nextCut.slice(5, 16)}${crossDay ? '(跨日)' : ''}`;
                cutBadgeEl.classList.remove('hidden');
              } else {
                cutBadgeEl.classList.add('hidden');
              }
            }
          }
          if (field === 'name' || field === 'fee') {
            updateNewEvEarlyBirdRowSummary(target);
          }
        };
        if (el.type === 'checkbox') el.onchange = handler;
        else el.oninput = handler;
      });
      box.querySelectorAll('[data-del-new-cat]').forEach((btn) => {
        btn.onclick = () => {
          if (newEvDraftCats.length <= 1) return toast('活動至少須保留 1 個分組', 'warn');
          const uid = Number(btn.dataset.delNewCat);
          newEvDraftCats = newEvDraftCats.filter((c) => c.uid !== uid);
          renderNewEvCategories();
          renderNewEvEarlyBirdRows();
        };
      });
    };

    const setNewEventRaceType = (rt) => {
      const isLap = rt === 'lap_timed';
      $('#newEvRaceType').value = isLap ? 'lap_timed' : 'distance';
      $('#btnNewEvDistance').className = `p-3 rounded-xl border-2 text-left transition ${!isLap ? 'border-sky-600 bg-sky-50' : 'border-slate-200 bg-white hover:border-sky-400'}`;
      $('#btnNewEvLap').className = `p-3 rounded-xl border-2 text-left transition ${isLap ? 'border-indigo-600 bg-indigo-50' : 'border-slate-200 bg-white hover:border-indigo-400'}`;
      newEvDraftCats.forEach((c, idx) => {
        if (!c.bibPrefixManual) c.bibPrefix = getDefaultNewEvPrefix(idx, isLap);
      });
      renderNewEvCategories();
      renderNewEvEarlyBirdRows();
    };
    const setNewEventPayMode = (pm) => {
      const isPayuni = Boolean(C.PAYUNi_FEATURE_ENABLED && pm === 'ONLINE_PAYUNi');
      $('#newEvPayMode').value = isPayuni ? 'ONLINE_PAYUNi' : 'MANUAL_ATM';
      $('#btnNewEvPayManual').className = `p-3 rounded-xl border-2 text-left transition ${!isPayuni ? 'border-amber-500 bg-amber-50' : 'border-slate-200 bg-white hover:border-amber-400'}`;
      if ($('#newEvBankFields')) $('#newEvBankFields').classList.toggle('hidden', isPayuni);
      if ($('#newEvPayuniFields')) $('#newEvPayuniFields').classList.toggle('hidden', !isPayuni);
      if ($('#newEvPayuniNotifyUrlText')) {
        $('#newEvPayuniNotifyUrlText').textContent = C.getPayuniNotifyUrl(getPublicSiteUrl());
      }
      if (!C.PAYUNi_FEATURE_ENABLED) {
        $('#btnNewEvPayPayuni').disabled = true;
        $('#btnNewEvPayPayuni').className = 'p-3 rounded-xl border-2 border-slate-200 bg-slate-100 text-slate-400 text-left opacity-60 cursor-not-allowed';
      } else {
        $('#btnNewEvPayPayuni').disabled = false;
        $('#btnNewEvPayPayuni').className = `p-3 rounded-xl border-2 text-left transition ${isPayuni ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white hover:border-emerald-400'}`;
      }
    };
    const bindNewEvSecretToggle = (btnSel, inpSel) => {
      const btn = $(btnSel);
      const inp = $(inpSel);
      if (!btn || !inp) return;
      btn.onclick = () => {
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.textContent = show ? '🙈 隱藏' : '👁️ 顯示';
      };
    };
    bindNewEvSecretToggle('#btnNewEvTogglePayuniKey', '#newEvPayuniHashKey');
    bindNewEvSecretToggle('#btnNewEvTogglePayuniIv', '#newEvPayuniHashIv');
    if ($('#btnNewEvCopyNotifyUrl')) {
      $('#btnNewEvCopyNotifyUrl').onclick = () => {
        const notifyUrl = C.getPayuniNotifyUrl(getPublicSiteUrl());
        copyTextWithToast(notifyUrl, `📋 已複製 Notify URL：${notifyUrl}`);
      };
    }
    const syncNewEvEarlyBirdUI = (checked) => {
      $('#newEvEarlyBirdFields').classList.toggle('hidden', !checked);
      if ($('#newEvEarlyBirdEnd')) $('#newEvEarlyBirdEnd').disabled = !checked;
      renderNewEvEarlyBirdRows();
    };
    $('#btnNewEvDistance').onclick = () => setNewEventRaceType('distance');
    $('#btnNewEvLap').onclick = () => setNewEventRaceType('lap_timed');
    if ($('#btnNewEvAddCat')) {
      $('#btnNewEvAddCat').onclick = () => {
        const isLap = $('#newEvRaceType').value === 'lap_timed';
        const nextCat = createEmptyNewEvCat(newEvDraftCats.length, isLap);
        newEvDraftCats.push(nextCat);
        renderNewEvCategories();
        renderNewEvEarlyBirdRows();
        const nameInp = document.querySelector(`[data-new-cat-uid="${nextCat.uid}"] input[data-cat-field="name"]`);
        if (nameInp) nameInp.focus();
      };
    }
    $('#btnNewEvPayManual').onclick = () => setNewEventPayMode('MANUAL_ATM');
    $('#btnNewEvPayPayuni').onclick = () => {
      if (!C.PAYUNi_FEATURE_ENABLED) return toast('🔒 線上金流尚未開放，預設使用銀行轉帳', 'warn');
      setNewEventPayMode('ONLINE_PAYUNi');
    };
    const initNewEvRaceStart24 = (valStr = '') => {
      const host = $('#newEvRaceStartHost');
      if (!host) return;
      const initVal = valStr || host.dataset.defaultVal || '2026-12-20 05:00:00';
      host.innerHTML = C.renderDateTime24Html({ id: 'newEvRaceStart', value: initVal, required: true, borderClass: 'border-amber-400' });
      C.bindDateTime24($('#newEvRaceStart'), () => renderNewEvCategories());
    };
    initNewEvRaceStart24();
    $('#newEvEarlyBird').onchange = (e) => syncNewEvEarlyBirdUI(e.target.checked);
    if ($('#newEvStaggeredStart')) {
      $('#newEvStaggeredStart').onchange = () => {
        renderNewEvCategories();
      };
    }
    $('#btnCloseNewEvent').onclick = () => $('#newEventModal').classList.add('hidden');
    $('#btnCancelNewEvent').onclick = () => $('#newEventModal').classList.add('hidden');
    $('#btnZ1NewEvent').onclick = () => {
      $('#newEvNameZh').value = '';
      $('#newEvEarlyBird').checked = false;
      if ($('#newEvStaggeredStart')) $('#newEvStaggeredStart').checked = false;
      initNewEvRaceStart24();
      newEvCatSeq = 0;
      newEvDraftCats = [createEmptyNewEvCat(0, false)];
      // 承辦人銀行收款四欄與統一金流欄位預設皆為空白（絕不預填假資料以免誤填）
      if ($('#newEvBankCode')) $('#newEvBankCode').value = '';
      if ($('#newEvBankName')) $('#newEvBankName').value = '';
      if ($('#newEvBankAccount')) $('#newEvBankAccount').value = '';
      if ($('#newEvBankAccountName')) $('#newEvBankAccountName').value = '';
      if ($('#newEvPayuniMerId')) $('#newEvPayuniMerId').value = '';
      if ($('#newEvPayuniMode')) $('#newEvPayuniMode').value = 'sandbox';
      if ($('#newEvPayuniHashKey')) { $('#newEvPayuniHashKey').value = ''; $('#newEvPayuniHashKey').type = 'password'; }
      if ($('#newEvPayuniHashIv')) { $('#newEvPayuniHashIv').value = ''; $('#newEvPayuniHashIv').type = 'password'; }
      if ($('#btnNewEvTogglePayuniKey')) $('#btnNewEvTogglePayuniKey').textContent = '👁️ 顯示';
      if ($('#btnNewEvTogglePayuniIv')) $('#btnNewEvTogglePayuniIv').textContent = '👁️ 顯示';
      $('#newEvAddonChip').checked = false;
      $('#newEvAddonChipPrice').value = '';
      $('#newEvAddonLodging').checked = false;
      $('#newEvAddonLodgingPrice').value = '';
      $('#newEvAddonGear').checked = false;
      $('#newEvAddonGearPrice').value = '';
      $('#newEvAddonNote').checked = false;
      if ($('#newEvNameEn')) { $('#newEvNameEn').value = ''; $('#newEvNameEn').dataset.manualEn = ''; }
      if ($('#newEvNameEnHint')) $('#newEvNameEnHint').textContent = '';
      setNewEventRaceType('distance');
      syncNewEvEarlyBirdUI(false);
      setNewEventPayMode('MANUAL_ATM');
      $('#newEventModal').classList.remove('hidden');
      $('#newEvNameZh').focus();
    };
    if ($('#newEvNameZh') && $('#newEvNameEn')) {
      C.attachSmartEventNameTranslator($('#newEvNameZh'), $('#newEvNameEn'), {
        statusEl: $('#newEvNameEnHint'),
        localBtn: $('#btnNewEvLocalEn'),
        cloudBtn: $('#btnNewEvCloudEn'),
        getCloudCfg: () => ({ gasUrl: State.gasUrl, syncMode: State.syncMode })
      });
    }
    $('#newEventForm').onsubmit = async (e) => {
      e.preventDefault();
      const nameZh = $('#newEvNameZh').value.trim();
      if (!nameZh) return toast('請輸入中文活動名稱', 'warn');
      const raceType = $('#newEvRaceType').value === 'lap_timed' ? 'lap_timed' : 'distance';
      const payMode = (C.PAYUNi_FEATURE_ENABLED && $('#newEvPayMode').value === 'ONLINE_PAYUNi') ? 'ONLINE_PAYUNi' : 'MANUAL_ATM';
      const rawStart = ($('#newEvRaceStart')?.value || '').trim();
      const rawRegStart = ($('#newEvRegStart')?.value || '').trim();
      const rawRegEnd = ($('#newEvRegEnd')?.value || '').trim();
      const ebOn = Boolean($('#newEvEarlyBird')?.checked);
      const rawEbEnd = ebOn ? ($('#newEvEarlyBirdEnd')?.value || '').trim() : '';

      const chain = C.validateEventDateChain({
        regStart: rawRegStart, regEnd: rawRegEnd, raceStart: rawStart,
        earlyBirdEnabled: ebOn, earlyBirdEnd: rawEbEnd
      });
      if (!chain.ok) return toast(`🔒 時間鏈防呆：${chain.reason}`, 'error');

      const bankCode = ($('#newEvBankCode')?.value || '').trim();
      const bankName = ($('#newEvBankName')?.value || '').trim();
      const bankAccount = ($('#newEvBankAccount')?.value || '').trim();
      const bankAccountName = ($('#newEvBankAccountName')?.value || '').trim();
      const payuniMerId = ($('#newEvPayuniMerId')?.value || '').trim();
      const payuniMode = ($('#newEvPayuniMode')?.value || 'sandbox').trim() === 'production' ? 'production' : 'sandbox';
      const payuniHashKey = ($('#newEvPayuniHashKey')?.value || '').trim();
      const payuniHashIv = ($('#newEvPayuniHashIv')?.value || '').trim();
      if (payMode === 'MANUAL_ATM') {
        if (!bankCode) { $('#newEvBankCode')?.focus(); return toast('🏦 銀行轉帳模式必填「銀行代碼」', 'error'); }
        if (!bankName) { $('#newEvBankName')?.focus(); return toast('🏦 銀行轉帳模式必填「銀行名稱」', 'error'); }
        if (!bankAccount) { $('#newEvBankAccount')?.focus(); return toast('🏦 銀行轉帳模式必填「匯款帳號」', 'error'); }
        if (!bankAccountName) { $('#newEvBankAccountName')?.focus(); return toast('🏦 銀行轉帳模式必填「收款戶名」', 'error'); }
      } else {
        if (!payuniMerId) { $('#newEvPayuniMerId')?.focus(); return toast('💳 統一金流模式必填「商店代號 (MerID)」', 'error'); }
        if (!payuniHashKey || payuniHashKey.length !== 32) {
          $('#newEvPayuniHashKey')?.focus();
          return toast(`💳 統一金流模式必填 32 碼「Hash Key」（目前 ${payuniHashKey.length} 碼）`, 'error');
        }
        if (!payuniHashIv || payuniHashIv.length !== 16) {
          $('#newEvPayuniHashIv')?.focus();
          return toast(`💳 統一金流模式必填 16 碼「Hash IV」（目前 ${payuniHashIv.length} 碼）`, 'error');
        }
      }

      const isLap = raceType === 'lap_timed';
      const stagOn = Boolean($('#newEvStaggeredStart')?.checked);
      const baseRaceStartNorm = rawStart.replace('T', ' ') + (rawStart.length === 16 ? ':00' : '');
      if (!newEvDraftCats.length) return toast('請至少設定 1 個活動分組', 'error');

      // 逐組驗證分組設定與一般價格，再檢核早鳥價
      const validatedCats = [];
      let hasPaidCat = false;
      for (let i = 0; i < newEvDraftCats.length; i++) {
        const draft = newEvDraftCats[i];
        const label = `分組 #${i + 1}`;
        const catName = String(draft.name || '').trim();
        const distRaw = String(draft.distanceKm ?? '').trim();
        const hrsRaw = String(draft.timeLimitHours ?? '').trim();
        const feeRaw = String(draft.fee ?? '').trim();
        const prefix = String(draft.bibPrefix || '').trim().toUpperCase();
        const startNum = String(draft.bibStartNum || '').trim() || '001';
        const quotaRaw = String(draft.quota ?? '').trim();
        const focusField = (field) => {
          const el = document.querySelector(`[data-new-cat-uid="${draft.uid}"] [data-cat-field="${field}"]`);
          if (el) el.focus();
        };

        if (!catName) { focusField('name'); return toast(`🏷️ 請輸入「${label}」的組別名稱`, 'error'); }
        if (!isLap && (!distRaw || isNaN(Number(distRaw)) || Number(distRaw) <= 0)) {
          focusField('distanceKm');
          return toast(`🏷️ 請輸入「${catName}」正確的距離 (km，須大於 0)`, 'error');
        }
        if (!hrsRaw || isNaN(Number(hrsRaw)) || Number(hrsRaw) <= 0) {
          focusField('timeLimitHours');
          return toast(`🏷️ 請輸入「${catName}」正確的${isLap ? '比賽時長' : '限時'} (小時)`, 'error');
        }
        if (feeRaw === '' || isNaN(Number(feeRaw)) || Number(feeRaw) < 0) {
          focusField('fee');
          return toast(`💰 請輸入「${catName}」的一般價格 (NT$，必填且不可小於 0)`, 'error');
        }
        if (!prefix) {
          focusField('bibPrefix');
          return toast(`🏷️ 請輸入「${catName}」的配號前綴（例：A、B）`, 'error');
        }

        const feeNum = Math.round(Number(feeRaw));
        if (feeNum > 0) hasPaidCat = true;
        let ebFeeNum = 0;
        if (ebOn && feeNum > 0) {
          const ebRaw = String(draft.earlyBirdFee ?? '').trim();
          ebFeeNum = ebRaw === '' ? 0 : Math.round(Number(ebRaw));
          if (!ebFeeNum || isNaN(ebFeeNum) || ebFeeNum <= 0 || ebFeeNum >= feeNum) {
            const ebInp = document.querySelector(`input[data-eb-uid="${draft.uid}"]`);
            if (ebInp) ebInp.focus();
            return toast(`🐤 啟用早鳥價時，「${catName}」早鳥金額為必填，且須大於 0 並小於一般價格 NT$${feeNum.toLocaleString()}`, 'error');
          }
        }
        const quotaNum = quotaRaw === '' ? 300 : Math.max(1, Math.round(Number(quotaRaw) || 300));
        const rawRouteUrl = String(draft.routeUrl || '').trim();
        const safeRouteUrl = rawRouteUrl ? C.sanitizeSafeUrl(rawRouteUrl) : '';
        if (rawRouteUrl && !safeRouteUrl) {
          focusField('routeUrl');
          return toast(`🔗 「${catName}」軌跡圖連結須為 https:// 或 http:// 開頭之有效網址`, 'error');
        }
        const catCustomStart = stagOn ? (String(draft.customRaceStart || '').trim() || baseRaceStartNorm) : '';
        if (stagOn) {
          const cChain = C.validateEventDateChain({
            regStart: rawRegStart, regEnd: rawRegEnd, raceStart: catCustomStart,
            earlyBirdEnabled: ebOn, earlyBirdEnd: rawEbEnd
          });
          if (!cChain.ok) {
            focusField('customRaceStart');
            return toast(`🔒 分組「${catName}」起跑時間防呆：${cChain.reason}`, 'error');
          }
        }
        validatedCats.push({
          name: catName,
          distanceKm: isLap ? 0 : Number(Number(distRaw).toFixed(3)),
          timeLimitHours: Number(hrsRaw),
          fee: feeNum,
          earlyBirdFee: ebFeeNum,
          bibPrefix: prefix,
          bibStartNum: startNum,
          quota: quotaNum,
          customRaceStart: catCustomStart,
          isWarrior800: Boolean(draft.isWarrior800 || C.isEventNameWarrior800(nameZh)),
          routeDesc: String(draft.routeDesc || '').trim(),
          routeUrl: safeRouteUrl
        });
      }
      if (ebOn && !hasPaidCat) {
        return toast('🐤 目前所有分組一般價格皆為 NT$0，無須啟用早鳥價', 'warn');
      }

      let raceStartNorm = baseRaceStartNorm;
      if (stagOn && validatedCats.length) {
        const sortedStarts = validatedCats
          .map((c) => c.customRaceStart)
          .filter(Boolean)
          .sort((a, b) => (C.parseDateTime(a)?.getTime() || 0) - (C.parseDateTime(b)?.getTime() || 0));
        if (sortedStarts.length) raceStartNorm = sortedStarts[0];
      }
      const ebEndNorm = ebOn ? C.normalizeEarlyBirdEnd(rawEbEnd) : '';
      const newSchema = C.defaultFormSchema(payMode);
      newSchema.earlyBirdEnabled = ebOn;
      newSchema.earlyBirdEnd = ebEndNorm;
      newSchema.bankInfo = {
        bankCode,
        bankName,
        bankAccount,
        bankAccountName
      };
      newSchema.addons = [
        { code: 'chip_buy', name: '晶片採購', price: Math.max(0, Number($('#newEvAddonChipPrice')?.value || 0)), enabled: Boolean($('#newEvAddonChip')?.checked) },
        { code: 'lodging', name: '住宿預訂價', price: Math.max(0, Number($('#newEvAddonLodgingPrice')?.value || 0)), enabled: Boolean($('#newEvAddonLodging')?.checked) },
        { code: 'sport_gear', name: '運動用品加購價', price: Math.max(0, Number($('#newEvAddonGearPrice')?.value || 0)), enabled: Boolean($('#newEvAddonGear')?.checked) }
      ];
      newSchema.customFields = $('#newEvAddonNote')?.checked ? [{ ...C.DEFAULT_ADDONS_NOTE_FIELD }] : [];
      const evId = `TUR-${Date.now().toString().slice(-6)}`;
      const lapDist = isLap ? 1.0 : 0;
      const ev = {
        eventId: evId, ownerUsername: State.currentUser.username, nameZh, nameEn: ($('#newEvNameEn')?.value || '').trim() || C.zhToEnEventName(nameZh),
        organizerZh: $('#newEvOrganizer').value.trim() || 'TUR 台灣超級跑者', organizerEn: 'TUR',
        location: '', raceType,
        lapDistanceKm: lapDist, debounceSeconds: 15, status: 'open',
        regStart: `${chain.regStart} 00:00:00`, regEnd: `${chain.regEnd} 23:59:59`, raceStart: raceStartNorm, maxQuota: 500,
        bannerUrl: isLap ? 'photo-stadium' : 'photo-road',
        brochureText: '',
        formSchemaJson: JSON.stringify(newSchema), certConfigJson: JSON.stringify({ ...C.defaultCertConfig(), raceDirectorName: ($('#newEvDirector')?.value || '').trim() }),
        payuniMerId: payMode === 'ONLINE_PAYUNi' ? payuniMerId : '',
        payuniMode: payMode === 'ONLINE_PAYUNi' ? payuniMode : 'sandbox',
        payuniConfigured: false
      };
      const cats = validatedCats.map((c, idx) => ({
        catId: `CAT-${evId}-${idx + 1}`,
        eventId: evId,
        name: c.name,
        distanceKm: c.distanceKm,
        timeLimitHours: c.timeLimitHours,
        fee: c.fee,
        earlyBirdFee: c.earlyBirdFee,
        bibPrefix: c.bibPrefix,
        bibStartNum: c.bibStartNum,
        quota: c.quota,
        customRaceStart: c.customRaceStart || '',
        isWarrior800: c.isWarrior800,
        routeDesc: c.routeDesc || '',
        routeUrl: c.routeUrl || ''
      }));
      const maxDistKm = Math.max(...cats.map((c) => Number(c.distanceKm || 0)), 42.195);
      const sts = C.buildDefaultEventStations({
        eventId: evId,
        raceType,
        maxDistKm,
        lapDistKm: lapDist,
        defaultPasscode: '1234'
      });
      const saveRes = await saveEventSecurely(ev, payMode === 'ONLINE_PAYUNi' ? { hashKey: payuniHashKey, hashIv: payuniHashIv } : {});
      if (!saveRes || !saveRes.ok) {
        return toast(saveRes?.error || '儲存活動與金鑰設定失敗', 'error');
      }
      if ($('#newEvPayuniHashKey')) $('#newEvPayuniHashKey').value = '';
      if ($('#newEvPayuniHashIv')) $('#newEvPayuniHashIv').value = '';
      State.events.push(ev); State.categories.push(...cats); State.stations.push(...sts);
      await C.TurDB.bulkPut('categories', cats); await C.TurDB.bulkPut('stations', sts);
      for (const c of cats) await enqueueSync('saveCategory', { category: c }, false);
      for (const st of sts) await enqueueSync('saveStation', { station: st }, false);
      if (isCloudSyncEnabled()) syncPushNow(true);
      State.z1EventId = evId;
      State.z1ViewMode = 'detail';
      $('#newEventModal').classList.add('hidden');
      renderAll();
      toast(`✅ 已建立【${isLap ? '計時繞圈賽' : '一般距離賽'}】「${nameZh}」（${cats.length} 組・${sts.length} 站已設預設密碼 1234）！`, 'success');
    };

    // Operator Workspace Controls
    if ($('#btnOutdoorToggle')) $('#btnOutdoorToggle').onclick = toggleOutdoorMode;
    if ($('#writerEventSelect')) {
      $('#writerEventSelect').onchange = (e) => {
        State.opEventId = e.target.value;
        State.selectedWriterPid = null;
        if ($('#writerInspectCard')) $('#writerInspectCard').classList.add('hidden');
        rebuildIndices(State.opEventId);
        renderOperatorStation();
      };
    }
    C.bindFastInput($('#writerSearch'), renderWriterList, 120);
    if ($('#writerFilter')) $('#writerFilter').onchange = renderWriterList;
    $('#writerSearchList').onclick = (e) => {
      const pickBtn = e.target.closest ? e.target.closest('[data-pick-writer]') : (e.target.dataset.pickWriter ? e.target : null);
      const chkBtn = e.target.closest ? e.target.closest('[data-writer-toggle-chk]') : (e.target.dataset.writerToggleChk ? e.target : null);
      if (pickBtn && pickBtn.dataset.pickWriter) {
        State.selectedWriterPid = pickBtn.dataset.pickWriter;
        renderWriterSelected();
        renderWriterList();
        // 支援 Web NFC 時，點選名單「📡 寫卡」即於同一點擊手勢直接啟動寫入，免再多按一次按鈕
        if ('NDEFReader' in window) {
          runChipWrite('write', false);
        }
      } else if (chkBtn && chkBtn.dataset.writerToggleChk) {
        const target = State.idxById.get(chkBtn.dataset.writerToggleChk);
        if (target) setWriterRunnerCheckin(target, target.checkinStatus !== 'checked_in');
      }
    };
    $('#btnWriterCheckin').onclick = () => setWriterRunnerCheckin(State.idxById.get(State.selectedWriterPid), true);
    $('#btnWriterUncheckin').onclick = () => setWriterRunnerCheckin(State.idxById.get(State.selectedWriterPid), false);
    $('#btnNfcWriteNtag').onclick = () => runChipWrite('write', false);
    if ($('#btnNfcVerifyWrite')) $('#btnNfcVerifyWrite').onclick = () => runChipWrite('verify', false);
    $('#btnNfcBindUid').onclick = () => runChipWrite('uid', false);
    if ($('#btnSimWriteNtag')) $('#btnSimWriteNtag').onclick = () => runChipWrite('write', true);
    if ($('#btnSimBindUid')) $('#btnSimBindUid').onclick = () => runChipWrite('uid', true);
    if ($('#btnSimInvalidCard')) $('#btnSimInvalidCard').onclick = () => { Feedback.error(); showChipInspectResult(null, 'INVALID-CARD', 'UNKNOWN'); appendWriterLog('🔴 [模擬異常卡] 非本場晶片已攔截！'); };

    if ($('#manualScanForm')) {
      $('#manualScanForm').onsubmit = async (e) => {
        e.preventDefault();
        const inp = $('#manualScanInput');
        if (inp && inp.value.trim()) { await handleOperatorSense(inp.value.trim(), 'manual'); inp.value = ''; inp.focus(); }
      };
    }
    if ($('#opManualPickerSearch')) {
      C.bindFastInput($('#opManualPickerSearch'), () => {
        const ev = State.events.find((e) => e.eventId === State.opEventId);
        if (!ev) return;
        renderOpFallbackPicker(ev, State.opLockedStation);
      }, 100);
    }
    if ($('#opManualFallbackBox')) {
      $('#opManualFallbackBox').ontoggle = () => {
        if (!$('#opManualFallbackBox').open) return;
        const ev = State.events.find((e) => e.eventId === State.opEventId);
        if (ev) renderOpFallbackPicker(ev, State.opLockedStation);
      };
    }
    if ($('#opSimTestBox')) {
      $('#opSimTestBox').ontoggle = () => {
        if (!$('#opSimTestBox').open) return;
        const ev = State.events.find((e) => e.eventId === State.opEventId);
        if (ev) renderOpSimQuickButtons(ev, State.opLockedStation);
      };
    }
    const switchOpRosterTab = (nextTab, scrollMobile = false) => {
      State.opRosterTab = nextTab;
      State.opRosterLimit = 60;
      renderOpLogs();
      if (scrollMobile && window.innerWidth < 1024) {
        $('#opStationRosterPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    let lastOpTabPullAt = 0;
    const triggerOpQuickBgPull = async () => {
      if (State.currentUser?.role !== 'operator' || !isCloudSyncEnabled() || document.hidden || C.NFC?.isBusy || isSyncPushing) return;
      const now = Date.now();
      if (now - lastOpTabPullAt < 1500) return;
      lastOpTabPullAt = now;
      const dRes = await syncOpTimingDelta();
      if (dRes && dRes.fallback) {
        syncBidirectional(true, { liteMode: true, pullEvenIfAuthPaused: true });
      }
    };
    $$('[data-op-roster-tab]').forEach((btn) => {
      btn.onclick = () => {
        switchOpRosterTab(btn.dataset.opRosterTab, false);
        triggerOpQuickBgPull();
      };
    });
    if ($('#opCapsulePending')) $('#opCapsulePending').onclick = () => switchOpRosterTab('pending', true);
    if ($('#opCapsulePassed')) $('#opCapsulePassed').onclick = () => switchOpRosterTab('passed', true);
    C.bindFastInput($('#opRosterSearch'), () => { State.opRosterLimit = 60; renderOpLogs(); }, 100);
    if ($('#opRosterCatFilter')) {
      $('#opRosterCatFilter').onchange = (e) => {
        State.opRosterCat = e.target.value || 'all';
        State.opRosterLimit = 60;
        renderOpLogs();
      };
    }
    if ($('#recentLogsList')) {
      $('#recentLogsList').onclick = async (e) => {
        const moreBtn = e.target.closest('#btnOpRosterMore');
        if (moreBtn) {
          State.opRosterLimit = (State.opRosterLimit || 60) + 60;
          renderOpLogs();
          return;
        }
        const passBtn = e.target.closest('[data-op-quick-pass]');
        if (passBtn) {
          const bib = passBtn.dataset.opQuickPass;
          const pid = passBtn.dataset.opQuickPid || '';
          const nm = passBtn.dataset.opQuickName || '';
          if (!bib && !pid) return;
          if (!confirm(`確認為「${bib} ${nm}」執行本站（${State.opLockedStation}）人工補登通過嗎？`)) return;
          await handleOperatorSense(bib || pid, 'manual_fallback', { participantId: pid, reason: '現場目視通過人工補登' });
        }
      };
    }
    if ($('#btnOpManualFallback')) {
      $('#btnOpManualFallback').onclick = async () => {
        const bib = $('#opManualRunnerSelect')?.value;
        if (!bib) return toast('請先選擇本活動之已配號選手', 'warn');
        const reason = $('#opManualReason')?.value || '現場目視通過人工補登';
        const customTime = ($('#opManualTime')?.value || '').trim();
        await handleOperatorSense(bib, 'manual_fallback', { reason, customTime });
        if ($('#opManualTime')) $('#opManualTime').value = '';
      };
    }
    $('#quickRunnerButtons').onclick = (e) => { if (e.target.dataset.opScan) handleOperatorSense(e.target.dataset.opScan, 'sim'); };
    $('#btnSimUnknownScan').onclick = () => handleOperatorSense('INVALID-999', 'sim');
    $('#btnToggleNfcScan').onclick = async () => {
      const btn = $('#btnToggleNfcScan');
      const banner = $('#senseResultBanner');
      if (C.NFC.isScanning || State.nfcScanning) {
        C.NFC.stopScanning();
        State.nfcScanning = false;
        btn.textContent = '👆 啟動感應';
        btn.classList.remove('nfc-btn-active');
        if (banner) {
          banner.className = 'p-3 sm:p-4 rounded-xl bg-slate-100 border-2 border-slate-300 text-center';
          banner.innerHTML = '<div class="text-xl sm:text-2xl font-black text-slate-700">待命</div>';
        }
        return;
      }
      await startOperatorNfcScanning({ silent: false });
    };

    // 手機切回前景時自動恢復螢幕常亮（Wake Lock）、NFC 前景接管，並立即靜默刷新執勤／戰情室最新狀態
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        armAutoNfcForCurrentContext({ fromUserGesture: false });
        if (State.currentUser?.role === 'operator' && (State.activeView === 'operator-station' || (State.activeView === 'scores' && State.warRoomLiteMode))) {
          triggerOpQuickBgPull();
        }
      }
    });

    window.addEventListener('online', () => {
      resetSyncPushRetry();
      updateNetworkBadge();
      if (isCloudSyncEnabled() && State.authExpiredPaused && typeof pendingStationAuthRetry === 'function') {
        pendingStationAuthRetry();
        return;
      }
      if (isCloudSyncEnabled() && State.syncQueue.length > 0) syncPushNow(true);
    });
    window.addEventListener('offline', updateNetworkBadge);

    // 碼錶（僅於工作站或專區 1 顯示）與 45 分鐘查改倒數（背景分頁自動休眠節電）
    setInterval(() => {
      if (document.hidden) return;
      const isTimingView = State.activeView === 'operator-station' || State.activeView === 'zone1';
      if (!isTimingView && !State.lookupSession) {
        const topClock = $('#topGunClock');
        if (topClock && !topClock.classList.contains('hidden')) topClock.classList.add('hidden');
        return;
      }
      const topClock = $('#topGunClock');
      const clockEvId = State.activeView === 'operator-station' ? State.opEventId : State.z1EventId;
      const ev = isTimingView ? State.events.find((e) => e.eventId === clockEvId) : null;
      if (ev && ev.raceStart) {
        const dt = C.parseDateTime(ev.raceStart);
        if (dt) {
          const txt = C.formatDuration((C.getSyncedNow() - dt.getTime()) / 1000);
          const opClk = $('#opClockBox');
          if (opClk) opClk.textContent = txt;
          if (topClock) {
            topClock.textContent = `⏱ ${txt}`;
            topClock.classList.remove('hidden');
          }
        }
      } else if (topClock && !topClock.classList.contains('hidden')) {
        topClock.classList.add('hidden');
      }
      if (State.lookupSession) {
        const left = Math.max(0, Math.floor((State.lookupSession.exp - Date.now()) / 1000));
        const badge = $('#lookupTimerBadge');
        if (badge) badge.textContent = `剩餘 ${C.pad2(Math.floor(left / 60))}:${C.pad2(left % 60)}`;
        if (left === 0) {
          State.lookupSession = null;
          $('#lookupEditBox')?.classList.add('hidden');
          $('#lookupTimerBadge')?.classList.add('hidden');
        }
      }
    }, 1000);

    // 志工執勤 2.5 秒（+0~2.5 秒錯峰）極速增量動態同步（走 getTimingDelta 場次級熱快取＋純新增增量；避免多機同秒搶鎖）
    const OP_BG_SYNC_BASE_MS = 2500;
    const BG_SYNC_JITTER_MS = 2500;
    let opBgSyncBusy = false;
    const scheduleOpBgSync = (delayMs) => {
      setTimeout(runOpBgSyncTick, delayMs);
    };
    async function runOpBgSyncTick() {
      if (opBgSyncBusy) {
        scheduleOpBgSync(1500);
        return;
      }
      const isOpActiveView = State.activeView === 'operator-station' || (State.activeView === 'scores' && Boolean(State.warRoomLiteMode));
      if (State.currentUser?.role !== 'operator' || !isOpActiveView) {
        scheduleOpBgSync(3500);
        return;
      }
      if (!isCloudSyncEnabled() || document.hidden || C.NFC?.isBusy) {
        scheduleOpBgSync(3500);
        return;
      }
      // 若正在上傳中或剛刷完卡 1.8 秒內，本輪短暫讓路給高速感應上傳
      if (isSyncPushing || (Date.now() - lastOperatorSenseAt < 1800)) {
        scheduleOpBgSync(1200);
        return;
      }
      opBgSyncBusy = true;
      try {
        if (!State.authExpiredPaused) {
          await maybeRefreshAuthToken();
        }
        // 若本機尚有可推送之待同步紀錄，先純上傳；清空後立即走極速增量同步拉取最新「已過／未過／棄賽」
        if (!State.authExpiredPaused && State.syncQueue.some((q) => canPushSyncActionNow(q.action, q))) {
          const pushRes = await syncPushNow(true);
          if (pushRes && pushRes.ok && !State.syncQueue.some((q) => canPushSyncActionNow(q.action, q))) {
            const dRes = await syncOpTimingDelta();
            if (dRes && dRes.fallback) {
              await syncBidirectional(true, { liteMode: true, pullEvenIfAuthPaused: true });
            }
          }
        } else {
          const dRes = await syncOpTimingDelta();
          if (dRes && dRes.fallback) {
            await syncBidirectional(true, { liteMode: true, pullEvenIfAuthPaused: true });
          }
        }
      } catch (_) {
      } finally {
        opBgSyncBusy = false;
        scheduleOpBgSync(OP_BG_SYNC_BASE_MS + Math.floor(Math.random() * BG_SYNC_JITTER_MS));
      }
    }
    scheduleOpBgSync(2500);

    // 分級輕量自動同步（優先走單場 getTimingDelta Write-Through 增量快取，體積降 95%+）：
    // - 工作人員戰情室（專區 1 晶片控台／即時成績）：2 秒極速刷新
    // - 公開觀眾（未登入看即時成績）：8 秒 + 0~1.5 秒隨機錯開，兼顧即時性與 GAS 併發額度
    const STAFF_WAR_ROOM_SYNC_MS = 2000;
    const PUBLIC_LIVE_SCORES_SYNC_MS = 8000;
    let warRoomBgSyncBusy = false;
    const scheduleWarRoomBgSync = (delayMs) => {
      setTimeout(runWarRoomBgSyncTick, delayMs);
    };
    async function runWarRoomBgSyncTick() {
      if (warRoomBgSyncBusy) {
        scheduleWarRoomBgSync(1500);
        return;
      }
      if (!isCloudSyncEnabled() || document.hidden || C.NFC?.isBusy) {
        scheduleWarRoomBgSync(2500);
        return;
      }
      const inZ1ChipWarRoom = State.activeView === 'zone1' && State.z1ViewMode === 'detail' && (State.z1ActiveTab === 'chip' || State.z1ActiveTab === 'track' || State.z1ActiveTab === 'ops');
      const inLiveScoresWarRoom = State.activeView === 'scores' && State.scoreSubTab === 'live';
      if (!inZ1ChipWarRoom && !inLiveScoresWarRoom) {
        scheduleWarRoomBgSync(2500);
        return;
      }
      // 執勤作業員在戰情室已有 opBgSync 負責，避免重複雙重輪詢
      if (State.currentUser?.role === 'operator' && inLiveScoresWarRoom && State.warRoomLiteMode) {
        scheduleWarRoomBgSync(3000);
        return;
      }
      if (State.authExpiredPaused && !inLiveScoresWarRoom) {
        scheduleWarRoomBgSync(3000);
        return;
      }
      // 若使用者正在輸入框／下拉選單操作，本輪跳過避免打斷輸入焦點
      const activeTag = String(document.activeElement?.tagName || '').toUpperCase();
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
        scheduleWarRoomBgSync(2500);
        return;
      }
      const curRole = String(State.currentUser?.role || '').trim().toLowerCase();
      const isStaffWarRoom = Boolean(curRole && curRole !== 'public');
      const targetEvId = inZ1ChipWarRoom
        ? String(State.z1EventId || '').trim()
        : String((global.TurScores?.getActiveLiveEventId && global.TurScores.getActiveLiveEventId(AppBridge)) || '').trim();
      warRoomBgSyncBusy = true;
      try {
        if (!State.authExpiredPaused) await maybeRefreshAuthToken();
        if (targetEvId) {
          const dRes = await syncEventTimingDelta(targetEvId);
          if (dRes && dRes.fallback) {
            await syncBidirectional(true, { liteMode: true, pullEvenIfAuthPaused: inLiveScoresWarRoom });
          }
        } else {
          await syncBidirectional(true, { liteMode: true, pullEvenIfAuthPaused: inLiveScoresWarRoom });
        }
      } catch (_) {
      } finally {
        warRoomBgSyncBusy = false;
        const nextDelay = isStaffWarRoom
          ? (STAFF_WAR_ROOM_SYNC_MS + Math.floor(Math.random() * 1500))
          : (PUBLIC_LIVE_SCORES_SYNC_MS + Math.floor(Math.random() * 2500));
        scheduleWarRoomBgSync(nextDelay);
      }
    }
    scheduleWarRoomBgSync(STAFF_WAR_ROOM_SYNC_MS);
  }

  /* --------------------------------------------------------------------------
   * PWA 跨平台一鍵安裝引導（Android / 電腦 / iOS / LINE 防踩雷）與新版平滑更新
   * -------------------------------------------------------------------------- */
  function detectPwaEnv(uaRaw, standaloneRaw) {
    const ua = String(uaRaw !== undefined ? uaRaw : (global.navigator?.userAgent || ''));
    const isStandalone = standaloneRaw !== undefined
      ? Boolean(standaloneRaw)
      : Boolean(
          (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
          global.navigator?.standalone === true
        );
    const isLine = /\bLine\/|LIFF/i.test(ua);
    const isInAppBrowser = /\bLine\/|LIFF|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|MicroMessenger|Barcelona|GSA\/|;\s*wv\)/i.test(ua);
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (ua.includes('Macintosh') && typeof document !== 'undefined' && 'ontouchend' in document);
    const isIOSChrome = isIOS && /CriOS/i.test(ua);
    const isIOSEdge = isIOS && /EdgiOS/i.test(ua);
    const isAndroid = /Android/i.test(ua);
    const isMobile = isIOS || isAndroid || /Mobile/i.test(ua);
    const isDesktop = !isMobile;
    return { isStandalone, isLine, isInAppBrowser, isIOS, isIOSChrome, isIOSEdge, isAndroid, isMobile, isDesktop };
  }

  let pwaDeferredPrompt = null;
  let pwaSwReg = null;
  let pwaReloading = false;

  function initPwaInstallAndUpdate() {
    const env = detectPwaEnv();
    if (!pwaDeferredPrompt && global.__turDeferredInstallPrompt) {
      pwaDeferredPrompt = global.__turDeferredInstallPrompt;
    }
    const isAlreadyInstalled = env.isStandalone || Boolean(global.__turAppInstalled);
    const topBtn = $('#btnPwaInstallTop');
    const banner = $('#pwaInstallBanner');
    const bannerTitle = $('#pwaBannerTitle');
    const bannerDesc = $('#pwaBannerDesc');
    const installNowBtn = $('#btnPwaInstallNow');
    const dismissBtn = $('#btnPwaDismissBanner');
    const inAppBanner = $('#inAppBrowserBanner');
    const updateBanner = $('#pwaUpdateBanner');
    const guideModal = $('#pwaGuideModal');
    const guideTitle = $('#pwaGuideTitle');
    const guideBody = $('#pwaGuideBody');

    const DISMISS_KEY = 'TUR_PWA_DISMISS_AT';
    const DISMISS_MS = 7 * 24 * 60 * 60 * 1000; // 7 天內不再自動彈出底部橫幅
    const isRecentlyDismissed = () => {
      try {
        const ts = Number(localStorage.getItem(DISMISS_KEY) || 0);
        return ts > 0 && (Date.now() - ts) < DISMISS_MS;
      } catch (_) { return false; }
    };
    const markDismissed = () => {
      try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (_) {}
      if (banner) banner.classList.add('hidden');
    };

    const copySiteUrlForExternal = async () => {
      const url = getPublicSiteUrl();
      try {
        await navigator.clipboard.writeText(url);
        toast('📋 已複製網址！請貼到 Chrome 或 Safari 開啟', 'success');
      } catch (_) {
        prompt('請複製以下網址，改用 Chrome / Safari 開啟：', url);
      }
    };

    const openInExternalBrowser = () => {
      try {
        const cur = new URL(location.href);
        if (env.isLine) {
          cur.searchParams.set('openExternalBrowser', '1');
          location.href = cur.toString();
          return;
        }
        if (env.isAndroid && /^https?:/i.test(cur.protocol)) {
          const scheme = cur.protocol.replace(':', '');
          const intentUrl = `intent://${cur.host}${cur.pathname}${cur.search}${cur.hash}#Intent;scheme=${scheme};package=com.android.chrome;end`;
          location.href = intentUrl;
          return;
        }
      } catch (_) {}
      copySiteUrlForExternal();
    };

    const openInstallGuideModal = () => {
      if (!guideModal || !guideBody) return;
      if (env.isInAppBrowser) {
        if (guideTitle) guideTitle.textContent = '⚠️ 請先改用手機預設瀏覽器開啟';
        guideBody.innerHTML = `
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold">
            目前在 <b>LINE / 社群 App 內建瀏覽器</b> 中，系統會封鎖建立桌面捷徑與 NFC 感應功能。
          </div>
          <ol class="space-y-2.5 text-sm">
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">1</span><div>點擊下方 <b>「🌐 用瀏覽器開啟」</b>（或點右上角／右下角「<b>⋯ / 分享</b>」→「<b>以預設瀏覽器開啟</b>」）</div></li>
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">2</span><div>以 <b>Android Chrome</b> 或 <b>iPhone Safari</b> 開啟後，即可一鍵安裝桌面圖示！</div></li>
          </ol>
          <div class="flex flex-wrap gap-2 pt-1">
            <button type="button" id="btnGuideOpenExt" class="flex-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black">🌐 用瀏覽器開啟</button>
            <button type="button" id="btnGuideCopyUrl" class="flex-1 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black">📋 複製網址</button>
          </div>`;
        if ($('#btnGuideOpenExt')) $('#btnGuideOpenExt').onclick = openInExternalBrowser;
        if ($('#btnGuideCopyUrl')) $('#btnGuideCopyUrl').onclick = copySiteUrlForExternal;
      } else if (env.isIOSChrome) {
        if (guideTitle) guideTitle.textContent = '🍎 iPhone Chrome 加入主畫面教學';
        guideBody.innerHTML = `
          <div class="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 font-bold">
            您目前使用 <b>iPhone Chrome</b>，請依照以下 3 步驟建立「跑管家」桌面圖示（或改用 Safari 開啟）：
          </div>
          <ol class="space-y-2.5 text-sm">
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">1</span><div>點擊畫面<b>右上角網址列</b>的 <b>「分享」圖示 ⬆️</b>（正方形加向上箭頭）</div></li>
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">2</span><div>向下滑動選單，點擊 <b>「加入主畫面 ➕」</b></div></li>
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">3</span><div>點擊右上角 <b>「新增」</b>，桌面即出現跑管家 App 圖示！</div></li>
          </ol>`;
      } else if (env.isIOS) {
        if (guideTitle) guideTitle.textContent = '🍎 iPhone / iPad 加入主畫面教學';
        guideBody.innerHTML = `
          <div class="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 font-bold">
            請使用 <b>Safari 瀏覽器</b> 依照以下 3 步驟，立即在桌面建立「跑管家」圖示：
          </div>
          <ol class="space-y-2.5 text-sm">
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">1</span><div>點擊畫面最下方工具列的 <b>「分享」圖示 ⬆️</b>（正方形加向上箭頭）</div></li>
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">2</span><div>向下滑動選單，點擊 <b>「加入主畫面 ➕」</b></div></li>
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">3</span><div>點擊右上角 <b>「新增」</b>，桌面即出現跑管家 App 圖示！</div></li>
          </ol>`;
      } else if (env.isDesktop) {
        if (guideTitle) guideTitle.textContent = '💻 電腦版「跑管家」桌面安裝教學';
        guideBody.innerHTML = `
          <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 font-bold">
            請使用 <b>Chrome</b> 或 <b>Microsoft Edge</b> 瀏覽器，一鍵安裝成獨立桌面視窗：
          </div>
          <ol class="space-y-2.5 text-sm">
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">1</span><div>點擊網址列最右側的 <b>「安裝跑管家」圖示 ⊕</b>（電腦與向下箭頭圖示）</div></li>
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">2</span><div>或在右上角「<b>⋮ 選單</b>」→ 選擇「<b>投放、儲存及分享 → 安裝跑管家</b>」</div></li>
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">3</span><div>按 <b>「安裝」</b>，立即於桌面與開始功能表建立跑管家捷徑！</div></li>
          </ol>`;
      } else {
        if (guideTitle) guideTitle.textContent = '📱 Android 建立「跑管家」主畫面捷徑';
        guideBody.innerHTML = `
          <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 font-bold">
            請使用 <b>Android Chrome</b> 開啟（同時支援 NFC 寫卡與感應）：
          </div>
          <ol class="space-y-2.5 text-sm">
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">1</span><div>點擊 Chrome 右上角「<b>⋮ 選單</b>」</div></li>
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">2</span><div>點擊 <b>「安裝應用程式」</b> 或 <b>「加到主畫面」</b></div></li>
            <li class="flex items-start gap-2.5"><span class="w-6 h-6 rounded-full bg-slate-900 text-amber-300 font-black flex items-center justify-center shrink-0">3</span><div>確認安裝後，手機桌面即建立跑管家 App 圖示！</div></li>
          </ol>`;
      }
      guideModal.classList.remove('hidden');
    };

    const triggerInstallAction = async () => {
      const promptEv = pwaDeferredPrompt || global.__turDeferredInstallPrompt;
      if (promptEv) {
        try {
          promptEv.prompt();
          const choice = await promptEv.userChoice;
          pwaDeferredPrompt = null;
          global.__turDeferredInstallPrompt = null;
          if (choice && choice.outcome === 'accepted') {
            if (banner) banner.classList.add('hidden');
            if (topBtn) topBtn.classList.add('hidden');
            toast('🎉 正在建立「跑管家」桌面圖示捷徑！', 'success');
          }
          return;
        } catch (_) {}
      }
      openInstallGuideModal();
    };

    const showInstallBannerIfAllowed = () => {
      if (isAlreadyInstalled || env.isInAppBrowser || isRecentlyDismissed()) return;
      if (updateBanner && !updateBanner.classList.contains('hidden')) return;
      if (banner) banner.classList.remove('hidden');
    };

    // 1. LINE / FB / IG / WebView 內建瀏覽器防踩雷提示
    if (env.isInAppBrowser && inAppBanner) {
      inAppBanner.classList.remove('hidden');
      if ($('#btnOpenExternalInApp')) {
        $('#btnOpenExternalInApp').onclick = openInExternalBrowser;
      }
      if ($('#btnCopySiteUrlInApp')) {
        $('#btnCopySiteUrlInApp').onclick = copySiteUrlForExternal;
      }
      if ($('#btnCloseInAppBanner')) {
        $('#btnCloseInAppBanner').onclick = () => inAppBanner.classList.add('hidden');
      }
    }

    // 2. 未安裝成獨立 App 時，依裝置顯示頂部與底部安裝引導（內建瀏覽器亦保留頂部入口以免關掉橫幅後找不到）
    if (!isAlreadyInstalled) {
      if (topBtn) {
        const iconEl = $('#pwaInstallIcon');
        const labelEl = $('#pwaInstallLabel');
        const pwaLabel = env.isDesktop ? '安裝桌面版' : (env.isIOS ? '加入主畫面' : '安裝');
        if (iconEl) iconEl.textContent = env.isDesktop ? '💻' : '📲';
        if (labelEl) labelEl.textContent = pwaLabel;
        else topBtn.textContent = `${env.isDesktop ? '💻' : '📲'} ${pwaLabel}`;
        topBtn.title = `建立「跑管家」${pwaLabel}圖示捷徑`;
        topBtn.classList.remove('hidden');
        topBtn.onclick = triggerInstallAction;
      }
      if (!env.isInAppBrowser) {
        if (bannerTitle && bannerDesc && installNowBtn) {
          if (env.isDesktop) {
            bannerTitle.textContent = '💻 安裝「跑管家」電腦桌面版';
            bannerDesc.textContent = '建立桌面圖示・獨立視窗秒開報名、對帳與賽道戰情室';
            installNowBtn.textContent = '💻 立即安裝';
          } else if (env.isIOS) {
            bannerTitle.textContent = '🍎 將「跑管家」加入 iPhone 主畫面';
            bannerDesc.textContent = '免輸入網址・建立主畫面圖示一鍵查看成績與戰情室';
            installNowBtn.textContent = '📖 安裝教學';
          } else {
            bannerTitle.textContent = '📲 安裝「跑管家」到手機桌面';
            bannerDesc.textContent = '建立桌面圖示・一鍵開啟報名、戰情室與 NFC 自助報到';
            installNowBtn.textContent = '📲 一鍵安裝';
          }
          installNowBtn.onclick = triggerInstallAction;
        }
        if (dismissBtn) dismissBtn.onclick = markDismissed;

        // 捕捉 Android / Windows / Mac Chrome & Edge 原生一鍵安裝事件
        window.addEventListener('beforeinstallprompt', (e) => {
          e.preventDefault();
          pwaDeferredPrompt = e;
          global.__turDeferredInstallPrompt = e;
          if (installNowBtn) installNowBtn.textContent = env.isDesktop ? '💻 一鍵安裝' : '📲 一鍵安裝';
          showInstallBannerIfAllowed();
        });
        window.addEventListener('appinstalled', () => {
          pwaDeferredPrompt = null;
          global.__turDeferredInstallPrompt = null;
          global.__turAppInstalled = true;
          if (banner) banner.classList.add('hidden');
          if (topBtn) topBtn.classList.add('hidden');
          if (guideModal) guideModal.classList.add('hidden');
          toast('🎉 已成功安裝「跑管家」桌面圖示捷徑！', 'success');
        });

        // 若頁面載入初期已捕獲原生安裝事件，或 iOS / 一般瀏覽器，柔和浮出引導卡片
        if (pwaDeferredPrompt) showInstallBannerIfAllowed();
        else setTimeout(() => { showInstallBannerIfAllowed(); }, 1800);
      }
    }

    if ($('#btnClosePwaGuide')) $('#btnClosePwaGuide').onclick = () => guideModal?.classList.add('hidden');
    if ($('#btnClosePwaGuideFooter')) $('#btnClosePwaGuideFooter').onclick = () => guideModal?.classList.add('hidden');

    // 3. Service Worker 註冊（updateViaCache: 'none'）＋ 新版主動偵測平滑更新條
    const showUpdateBanner = (reg) => {
      if (!updateBanner) return;
      if (banner) banner.classList.add('hidden'); // 更新提示優先，避免底部重疊
      updateBanner.classList.remove('hidden');
      if ($('#btnPwaApplyUpdate')) {
        $('#btnPwaApplyUpdate').onclick = () => {
          const waiting = reg?.waiting || pwaSwReg?.waiting;
          if (waiting) {
            waiting.postMessage({ type: 'SKIP_WAITING' });
          } else {
            location.reload();
          }
        };
      }
      if ($('#btnPwaDismissUpdate')) {
        $('#btnPwaDismissUpdate').onclick = () => updateBanner.classList.add('hidden');
      }
    };

    if ($('#btnPwaCheckUpdateManual')) {
      $('#btnPwaCheckUpdateManual').onclick = async () => {
        if (!pwaSwReg) return toast('目前已是最新網頁版本', 'info');
        try {
          await pwaSwReg.update();
          if (pwaSwReg.waiting) {
            guideModal?.classList.add('hidden');
            showUpdateBanner(pwaSwReg);
          } else if (pwaSwReg.installing) {
            toast('🔄 偵測到新版本，正在背景下載更新中…', 'info');
          } else {
            toast('✅ 目前已是最新版本！', 'success');
          }
        } catch (_) {
          toast('檢查更新失敗，請確認網路連線', 'warn');
        }
      };
    }

    if ('serviceWorker' in navigator && /^https?:/i.test(location.protocol)) {
      let lastVisUpdateAt = 0;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        // 避免正在填表或站點 NFC 掃描中的分頁遭背景更新強制刷新中斷
        if (pwaReloading) return;
        const busyFormOrScan = State.activeView === 'public-register' || State.activeView === 'public-multi' || C.NFC?.isScanning;
        if (busyFormOrScan) {
          toast('✨ 新版本已就緒，請於完成目前填表／感應後重新整理頁面', 'info');
          return;
        }
        pwaReloading = true;
        location.reload();
      });

      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
        pwaSwReg = reg;
        // 啟動時立即向伺服器檢查新版 sw.js，避免手機長駐頁面錯過更新
        if (navigator.onLine) reg.update().catch(() => {});

        const applyOrShowUpdate = () => {
          const busyFormOrScan = State.activeView === 'public-register' || State.activeView === 'public-multi' || C.NFC?.isScanning;
          if (reg.waiting && !busyFormOrScan) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          } else {
            showUpdateBanner(reg);
          }
        };

        if (reg.waiting && navigator.serviceWorker.controller) {
          applyOrShowUpdate();
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              applyOrShowUpdate();
            }
          });
        });
        // 切回分頁（30 秒節流）或每 30 分鐘自動背景偵測新版本
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - lastVisUpdateAt > 30000) {
            lastVisUpdateAt = Date.now();
            reg.update().catch(() => {});
          }
        });
        setInterval(() => {
          if (navigator.onLine) reg.update().catch(() => {});
        }, 30 * 60 * 1000);
      }).catch(() => {});
    }

    // 版本彈窗「🔄 強制清除快取更新」：清除舊版 CacheStorage 與 SW 後強制重抓最新版
    if ($('#btnVerLogForceRefresh')) {
      $('#btnVerLogForceRefresh').onclick = async () => {
        const btn = $('#btnVerLogForceRefresh');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ 清除更新中…'; }
        try {
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map((r) => r.unregister()));
          }
        } catch (_) {}
        const u = new URL(location.href);
        u.searchParams.set('_r', String(Date.now()));
        location.replace(u.toString());
      };
    }
  }

  const AppBridge = {
    State, toast, enqueueSync, compactHistoryQueueForDeletion, clearSyncQueueLocal,
    syncPushNow, syncPullFromGas, syncBidirectional,
    syncPullOnlyFromCloud, syncForcePushAllToCloud, setSyncMode, buildConfigJsContent,
    updateNetworkBadge, autoAssignBibsForEvent, reassignAllBibsForEvent, confirmFinalBibsForEvent, unlockBibConfirmation,
    rebuildIndices, renderAll, switchView, openLoginModal, saveNavState, isActiveDuplicateIdCard,
    handleOperatorSense, runChipWrite, getPublicSiteUrl, getMapSettings, detectPwaEnv,
    isCloudSyncEnabled, refreshEventComments, openEventScoresAndCert,
    returnFromOperatorWarRoom, getOperatorLockedStationLabel,
    saveEventSecurely, launchPayuniCheckout
  };

  /* --------------------------------------------------------------------------
   * Bootstrap Init
   * -------------------------------------------------------------------------- */
  async function init() {
    await C.TurDB.open();
    const stores = ['events', 'categories', 'stations', 'participants', 'timingLogs', 'historyResults', 'members', 'users', 'globalConfig', 'announcements', 'eventComments', 'syncQueue'];
    const loaded = await Promise.all(stores.map((s) => C.TurDB.getAll(s)));
    stores.forEach((s, i) => { State[s] = loaded[i] || []; });
    State.events = (State.events || []).map((e) => C.normalizeEventData({ ...e }));

    const oldSeedIds = new Set(['TUR-20260001', 'TUR-20260002', 'TUR-20260003', 'TUR-20260004', 'TUR-20260005', 'TUR-FIN-001', 'TUR-FIN-002', 'TUR-FIN-003', 'TUR-F24-001']);
    const isUntouchedOldSeed = State.events.length > 0 && State.participants.length <= 9 && State.participants.every((p) => oldSeedIds.has(p.participantId));
    const isCleanInitialized = localStorage.getItem('TUR_CLEAN_RESET') === '1' ||
      (State.globalConfig || []).some((g) => g.configKey === 'platformInitialized' && String(g.configValue) === '1');

    if (isCleanInitialized) {
      if (!State.users.length) {
        State.users = C.buildCleanBaseUsers();
        await C.TurDB.clearAndFill('users', State.users);
      }
    } else if (!State.events.length || isUntouchedOldSeed) {
      const fullInit = C.buildFull5EventsSeed();
      for (const k of Object.keys(fullInit)) {
        State[k] = fullInit[k];
        await C.TurDB.clearAndFill(k, fullInit[k]);
      }
    }

    // 無條件安全護欄：確保任何情況下帳號資料已正規化，且至少保有 1 位啟用中之管理員帳號
    const guarded = ensureBaseSuperAdmin(State.users);
    State.users = guarded.users;
    if (guarded.repaired) {
      await C.TurDB.clearAndFill('users', State.users);
    }

    // 還原工作人員 sessionStorage（含手機 PWA 有效期間 localStorage 備援與 authToken）
    try {
      const savedSess = loadAuthSessionStorage();
      if (savedSess && savedSess.username) {
        if (savedSess.authToken) {
          State.authToken = String(savedSess.authToken);
          State.authTokenExp = Number(savedSess.authTokenExp || 0) || parseAuthTokenExp(State.authToken);
        }
        const sUn = String(savedSess.username || '').trim().toLowerCase();
        const u = State.users.find((x) => String(x.username || '').trim().toLowerCase() === sUn && C.isUserEnabled(x)) || savedSess.user || null;
        if (u) {
          State.currentUser = u;
          if (!State.authToken && isCloudSyncEnabled()) {
            // 有登入工作階段但憑證已過期或缺失：標記暫停靜默重推，避免啟動即無限跳窗
            State.authExpiredPaused = true;
          }
          if (u.role === 'operator') {
            State.opEventId = savedSess.opEventId || u.allowedEventId;
            State.opLockedStation = u.allowedStation;
            State.activeView = 'operator-station';
            // 啟動時同步自動清理舊版殘留之無權限「取消報到 adjustTimingLog」佇列
            const obsQids = (State.syncQueue || [])
              .filter((q) => q && q.action === 'adjustTimingLog' && String(q.payload?.log?.stationCode || '').trim().toUpperCase() === 'CHECKIN' && q.payload?.log?.isValid === false)
              .map((q) => q.qid);
            if (obsQids.length) {
              const obsSet = new Set(obsQids);
              State.syncQueue = State.syncQueue.filter((x) => !obsSet.has(x.qid));
              C.TurDB.bulkRemove('syncQueue', obsQids).catch(() => {});
            }
          } else {
            State.activeView = 'admin-lobby';
          }
        }
      }
    } catch (_) {}

    // 還原會員 sessionStorage（相容公開個資遮罩模式與簽章 memberToken）
    try {
      const savedMem = JSON.parse(sessionStorage.getItem('TUR_MEMBER_SESSION') || 'null');
      if (savedMem && savedMem.memberId) {
        const foundMem = State.members.find((m) => m.memberId === savedMem.memberId) || savedMem.member || null;
        if (foundMem) State.currentMember = foundMem;
        if (savedMem.memberToken) State.memberToken = String(savedMem.memberToken);
      }
    } catch (_) {}

    // 清除舊版跨工作階段導航快取；僅於同分頁重整時由 sessionStorage 還原，關閉瀏覽器/分頁重開一律回首頁大廳
    try { localStorage.removeItem('TUR_NAV_STATE'); } catch (_) {}
    const restoreSavedNavState = () => {
      if (State.currentUser?.role === 'operator') return;
      try {
        const saved = JSON.parse(sessionStorage.getItem('TUR_NAV_STATE') || 'null');
        if (!saved || !saved.activeView) return;
        const role = State.currentUser?.role || 'public';
        const allowedPublic = ['portal-home', 'public-home', 'public-register', 'public-group-hub', 'public-multi', 'public-lookup', 'scores', 'runner-zone', 'operator-station'];
        const allowedOrg = [...allowedPublic, 'host-ops', 'admin-lobby', 'zone1', 'zone2', 'zone-news', 'zone5'];
        const allowedSuper = [...allowedOrg, 'zone3', 'zone4'];
        const allowList = role === 'super_admin' ? allowedSuper : (role === 'organizer' ? allowedOrg : allowedPublic);
        if (saved.scoreSubTab) State.scoreSubTab = saved.scoreSubTab;
        if (saved.hostSubTab) State.hostSubTab = saved.hostSubTab;
        if (saved.hostReconEventId) State.hostReconEventId = saved.hostReconEventId;
        if (saved.regEventId && State.events.some((e) => e.eventId === saved.regEventId)) State.regEventId = saved.regEventId;
        if (saved.regMode) State.regMode = saved.regMode;
        if (saved.z1EventId && State.events.some((e) => e.eventId === saved.z1EventId)) State.z1EventId = saved.z1EventId;
        if (saved.z1ViewMode) State.z1ViewMode = saved.z1ViewMode;
        if (saved.z1ActiveTab) State.z1ActiveTab = saved.z1ActiveTab;
        if (saved.z2EventId && State.events.some((e) => e.eventId === saved.z2EventId)) State.z2EventId = saved.z2EventId;
        if (saved.opEventId) State.opEventId = saved.opEventId;
        if (saved.timingEntryMode) State.timingEntryMode = saved.timingEntryMode;
        if (saved.selfServiceTab) State.selfServiceTab = saved.selfServiceTab;
        if (allowList.includes(saved.activeView)) {
          State.activeView = saved.activeView;
        }
      } catch (_) {}
    };
    restoreSavedNavState();

    const safeDecodeHash = (s) => {
      try { return decodeURIComponent(String(s || '')); } catch (_) { return String(s || ''); }
    };
    const applyHashRoute = () => {
      if (State.currentUser?.role === 'operator') {
        State.warRoomLiteMode = false;
        State.activeView = 'operator-station';
        return;
      }
      const rawH = String(location.hash || '').replace(/^#/, '');
      if (!rawH) {
        if (State.currentUser?.role !== 'operator') State.activeView = 'portal-home';
        return;
      }
      const parts = rawH.split('/');
      const head = parts[0].toLowerCase();
      if (head === 'lookup' || head === 'public-lookup') State.activeView = 'public-lookup';
      else if (head === 'group' || head === 'public-group-hub') {
        if (parts[1]) {
          State.groupHub.code = safeDecodeHash(parts[1]).trim().toUpperCase();
        }
        State.activeView = 'public-group-hub';
      } else if (head === 'public-home' || head === 'portal-home') State.activeView = head;
      else if (head === 'public-multi') State.activeView = 'public-multi';
      else if (head === 'runner-zone') State.activeView = 'runner-zone';
      else if (head === 'public-register') {
        if (parts[1] && State.events.some((e) => e.eventId === parts[1])) State.regEventId = parts[1];
        State.activeView = 'public-register';
      } else if (head === 'live') {
        const liveEvId = parts[1] ? safeDecodeHash(parts[1]).trim() : '';
        State.scoreSubTab = 'live';
        State.warRoomLiteMode = false;
        State._pendingLiveDeepLinkEventId = liveEvId;
        if (global.TurScores?.openLiveDeepLink) {
          global.TurScores.openLiveDeepLink(liveEvId);
        } else {
          C.ensureAppModule('scores').then((ok) => {
            if (ok && global.TurScores?.openLiveDeepLink) {
              global.TurScores.openLiveDeepLink(liveEvId);
              if (State.activeView === 'scores') global.TurScores.renderScoresView(AppBridge);
            }
          });
        }
        State.activeView = 'scores';
      } else if (head === 'scores') {
        const rawSub = (parts[1] || 'live').toLowerCase();
        const sub = rawSub === 'warrior' ? 'warriors' : rawSub;
        State.scoreSubTab = ['live', 'history', 'warriors', 'cert'].includes(sub) ? sub : 'live';
        if (sub === 'live' && (parts[2] || '').toLowerCase() === 'map') {
          const mapEvId = parts[3] ? safeDecodeHash(parts[3]) : '';
          if (global.TurScores?.openLiveMap) {
            global.TurScores.openLiveMap(mapEvId);
          } else {
            C.ensureAppModule('scores').then((ok) => {
              if (ok && global.TurScores?.openLiveMap) global.TurScores.openLiveMap(mapEvId);
            });
          }
        }
        State.activeView = 'scores';
      } else if (head === 'timing' || head === 'operator-station') {
        State.activeView = 'operator-station';
      } else if (head === 'host' || head === 'host-ops') {
        if (parts[1]) State.hostSubTab = parts[1];
        State.activeView = 'host-ops';
      } else if (['admin-lobby', 'zone1', 'zone2', 'zone-news', 'zone3', 'zone4', 'zone5'].includes(head) && State.currentUser?.role !== 'public') {
        if (head === 'zone1' && parts[1] && State.events.some((e) => e.eventId === parts[1])) {
          State.z1EventId = parts[1];
          State.z1ViewMode = 'detail';
          if (parts[2]) State.z1ActiveTab = parts[2];
        }
        State.activeView = head;
      }
    };
    applyHashRoute();
    // 支援單一活動專屬深連結（?event={eventId}，可選 &roster=1 直接開啟參賽名單公告；作業員執勤鎖定中不跳離）
    try {
      const urlParams = new URLSearchParams(location.search || '');
      const deepEvId = String(urlParams.get('event') || '').trim();
      if (deepEvId && State.currentUser?.role !== 'operator') {
        State.focusedEventId = deepEvId;
        State.activeView = 'public-home';
        if (urlParams.get('roster') === '1') {
          State._autoOpenRosterEventId = deepEvId;
        }
      }
    } catch (_) {}
    window.addEventListener('popstate', () => {
      if (State.currentUser?.role === 'operator') {
        if (State.activeView !== 'operator-station') {
          returnFromOperatorWarRoom({ fromUserGesture: false });
        }
      }
    });
    window.addEventListener('hashchange', () => {
      if (State.currentUser?.role === 'operator') {
        returnFromOperatorWarRoom({ fromUserGesture: false });
        return;
      }
      applyHashRoute();
    // 支援單一活動專屬深連結（?event={eventId}，可選 &roster=1 直接開啟參賽名單公告）
    try {
      const urlParams = new URLSearchParams(location.search || '');
      const deepEvId = String(urlParams.get('event') || '').trim();
      if (deepEvId) {
        State.focusedEventId = deepEvId;
        State.activeView = 'public-home';
        if (urlParams.get('roster') === '1') {
          State._autoOpenRosterEventId = deepEvId;
        }
      }
    } catch (_) {}
      switchView(State.activeView);
      if (State.activeView === 'public-group-hub' && State.groupHub.code) {
        loadGroupDraftPublic(State.groupHub.code, true);
      }
    });

    rebuildIndices();
    bindEvents();
    // 僅在不支援 -webkit-text-security 的桌面瀏覽器（如 Firefox）降級回 type="password"，
    // 確保 Chrome / Safari 手機端不觸發密碼管理器「資料侵害外洩警告」干擾
    if (!(global.CSS && global.CSS.supports && global.CSS.supports('-webkit-text-security', 'disc'))) {
      $$('.masked-pin-input').forEach((inp) => { inp.type = 'password'; });
    }
    updatePayMethodUI();
    switchView(State.activeView);
    if (State.activeView === 'public-group-hub' && State.groupHub.code) {
      loadGroupDraftPublic(State.groupHub.code, true);
    }
    // 若還原至專區 1 細部管理之指定子頁籤，自動切換至原編輯頁籤（舊版 ops 自動導向已整併之 chip）
    if (State.activeView === 'zone1' && State.z1ViewMode === 'detail' && State.z1ActiveTab) {
      if (State.z1ActiveTab === 'ops') State.z1ActiveTab = 'chip';
      const tabBtn = $(`[data-z1tab="${State.z1ActiveTab}"]`);
      if (tabBtn) tabBtn.click();
    }

    initPwaInstallAndUpdate();

    // 處理統一金流（PAYUNi）ReturnURL 付款完成導回提示、網址清理與短輪詢同步
    let payuniReturnOrder = '';
    try {
      const qs = new URLSearchParams(location.search || '');
      if (qs.get('payuni_return') === '1' || qs.get('payuniReturn') === '1') {
        payuniReturnOrder = String(qs.get('orderId') || '').trim();
        toast('✅ 付款流程已完成！系統正在背景核對入帳，您可至『查詢／修改報名』確認繳費狀態。', 'success', 4800);
        qs.delete('payuni_return');
        qs.delete('payuniReturn');
        qs.delete('orderId');
        const cleanQuery = qs.toString();
        const cleanUrl = `${location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${location.hash || ''}`;
        try { history.replaceState(null, '', cleanUrl); } catch (_) {}
      }
    } catch (_) {}

    // 僅在 🌐 雲端連線模式且連網已綁定 GAS 時，背景自動同步雲端最新資料（單機離線模式絕不自動請求）
    if (isCloudSyncEnabled()) {
      syncBidirectional(true).then(() => {
        if (State._pendingLiveDeepLinkEventId && State.activeView === 'scores') {
          const targetLiveId = State._pendingLiveDeepLinkEventId;
          if (global.TurScores?.openLiveDeepLink) {
            global.TurScores.openLiveDeepLink(targetLiveId);
            global.TurScores.renderScoresView(AppBridge);
          }
        }
        if (State.activeView === 'public-group-hub' && State.groupHub.code && !State.groupHub.leaderView) {
          loadGroupDraftPublic(State.groupHub.code, true);
        }
        if (payuniReturnOrder) {
          const checkOrderPaid = () => State.participants.some((p) =>
            String(p.merTradeNo || '').trim().toUpperCase() === payuniReturnOrder.toUpperCase() &&
            String(p.payStatus || '').toUpperCase() === 'PAID'
          );
          if (!checkOrderPaid()) {
            let tries = 0;
            const pollPayuni = setInterval(async () => {
              tries++;
              await syncBidirectional(true);
              if (checkOrderPaid()) {
                clearInterval(pollPayuni);
                toast(`✅ 單號 ${payuniReturnOrder} 已入帳並配發號碼布！`, 'success');
              } else if (tries >= 3) {
                clearInterval(pollPayuni);
              }
            }, 2500);
          }
        }
      });
    }
  }

  init().catch((err) => { console.error(err); alert('系統初始化失敗：' + err.message); });
})(window);
