/**
 * ============================================================================
 * 跑管家｜二、成績查詢模組 (js/tur-scores.js)
 * （一）即時賽事：分組進度 / 站點通過 / 成績排名（組別區分＋列尾證書）
 * （二）歷年成績：依年度 / 依個人 / 依場次查詢（列尾證書）
 * （三）八百壯士：當年度綜合成績（選年度） / 英雄榜（年度＋姓名）
 * （四）完賽證書：官方證書 / 客製化照片感言證書（PNG / PDF 下載）
 * ============================================================================
 */
(function (global) {
  'use strict';

  const C = global.TurCore;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const S = {
    activeEventId: '',
    liveSub: 'groups', // 'groups' | 'stations' | 'ranking'
    liveStationFilter: 'all',
    liveCatFilter: '',
    liveStageFilter: 'all',
    liveSearch: '',
    liveExcludeDnf: true,
    liveLastUpdated: '',
    fromTimingWarRoom: false,
    warRoomReturnView: '',
    hisYear: 'ALL',
    hisEvent: '',
    hisWarriorOnly: false,
    hisSearch: '',
    hisApplied: null, // null | { year, event, search, warriorOnly }
    hisPrevApplied: null, // 進入單場前之查詢狀態，供「← 返回」一鍵復原
    hisDirty: false,
    hisPage: 1,
    hisPageSize: 50,
    certReturnSubTab: '', // 從歷年/八百壯士/即時賽事切入完整證書編輯器時之來源頁籤
    warMode: 'year', // 'year' | 'hall'
    warYear: '',
    warHallYear: 'all',
    warEvent: '',
    warSearch: '',
    warApplied: null, // null | { year, event, search }
    warPrevApplied: null,
    // Certificate state
    certYear: 'ALL',
    certSearch: '',
    certSourceKey: '', // '' 表示全部場次（不限）
    certApplied: null, // null | { year, sourceKey, search }
    useBuiltinStyleOverride: false,
    selectedRow: null,
    selectedIsExternalCert: false,
    photoImg: null,
    photoObjectUrl: '',
    customBgImg: null,
    photoMode: '',          // '' (auto) | 'frame' | 'split' | 'fullbg'
    photoDragTarget: 'box', // 'box' | 'photo'
    photoSplitPos: 'right', // 'right' | 'left' | 'top'
    photoBoxX: null,
    photoBoxY: null,
    photoBoxScale: 1,
    photoBoxAspect: '3:4',
    photoRotate: 0,
    photoFrame: 'rounded',
    photoZoom: 1,
    photoOffsetX: 0,
    photoOffsetY: 0,
    fullBgTextPos: 'bottom',
    fullBgOverlay: 0.36,
    fullBgTheme: 'light',
    fullBgCard: true,
    quoteSize: 'md',
    quote: '突破極限，感謝每一站熱情的志工！',
    funCertQuote: '',
    funCertRowKey: '',
    certMode: 'official',
    overrideOrient: '',
    overrideLayout: '',
    overridePalette: '',
    overrideFont: '',
    dragging: false,
    dx0: 0,
    dy0: 0
  };

  function getPublicData(App) {
    const st = App.State;
    return {
      events: st.events || [],
      categories: st.categories || [],
      stations: (st.stations || []).filter((x) => String(x.stationCode).toUpperCase() !== 'CHECKIN'),
      allStations: st.stations || [],
      participants: (st.participants || []).map((p) => ({
        participantId: p.participantId, eventId: p.eventId, catId: p.catId, bibNumber: p.bibNumber || '',
        groupName: p.groupName || '', name: p.name, gender: p.gender || '', nationality: p.nationality || 'TWN',
        payStatus: p.payStatus || 'UNPAID',
        checkinStatus: String(p.checkinStatus || '').toLowerCase() === 'checked_in' ? 'checked_in' : 'pending',
        raceStatus: p.raceStatus || 'dns', penaltySeconds: Number(p.penaltySeconds || 0),
        customFieldsJson: p.customFieldsJson || ''
      })),
      timingLogs: (st.timingLogs || []).filter((l) => l && String(l.stationCode || '').trim().toUpperCase() !== 'CHECKIN'),
      allTimingLogs: st.timingLogs || [],
      historyResults: st.historyResults || []
    };
  }

  function getLiveEligibleEvents(data) {
    return (data.events || []).filter((e) => {
      if (!e || String(e.status || '').toLowerCase() === 'finished') return false;
      if (!C.isEventBibConfirmed(e)) return false;
      return (data.participants || []).some((p) =>
        p.eventId === e.eventId &&
        String(p.payStatus || '').toUpperCase() === 'PAID' &&
        Boolean(String(p.bibNumber || '').trim())
      );
    });
  }

  function ensureActiveEvent(data, onlyLiveEligible = false) {
    const pool = onlyLiveEligible ? getLiveEligibleEvents(data) : (data.events || []);
    if (S.activeEventId && pool.some((e) => e.eventId === S.activeEventId)) {
      return pool.find((e) => e.eventId === S.activeEventId);
    }
    const liveEv = pool.find((e) => e.status !== 'finished' && e.raceStart);
    const finEv = pool.find((e) => e.status === 'finished');
    const chosen = liveEv || finEv || pool[0] || null;
    S.activeEventId = chosen ? chosen.eventId : '';
    return chosen;
  }

  function loadCertConfigForEvent(ev) {
    if (!ev) return;
    S._loadedCertSig = `${ev.eventId || ''}::${ev.certConfigJson || ''}`;
    const cfg = C.parseJsonSafe(ev.certConfigJson, C.defaultCertConfig());
    S.certMode = cfg.certMode || 'official';
    S.overrideOrient = cfg.orientation || 'landscape';
    S.overrideLayout = C.CERT_LAYOUTS.some((l) => l.id === cfg.layoutId) ? cfg.layoutId : 'classic';
    S.overridePalette = C.CERT_PALETTES.some((p) => p.id === cfg.paletteId) ? cfg.paletteId : 'tur-gold';
    S.overrideFont = C.CERT_FONTS.some((f) => f.id === cfg.fontId) ? cfg.fontId : 'sans-modern';
    S.useBuiltinStyleOverride = false;
    S.photoMode = '';
    S.photoBoxX = null;
    S.photoBoxY = null;
    S.photoBoxScale = 1;
    S.photoBoxAspect = S.overrideOrient === 'portrait' ? '1:1' : '3:4';
    S.photoSplitPos = S.overrideOrient === 'portrait' ? 'top' : 'right';
    S.customBgImg = null;
    if (cfg.customBgDataUrl) {
      const expectedSig = S._loadedCertSig;
      const tryLoadBg = (useCors) => {
        const im = new Image();
        if (useCors && /^https?:\/\//i.test(cfg.customBgDataUrl)) im.crossOrigin = 'anonymous';
        im.onload = () => {
          if (S._loadedCertSig !== expectedSig) return;
          S.customBgImg = im;
          drawCertNow(ev);
        };
        im.onerror = () => {
          if (S._loadedCertSig !== expectedSig) return;
          if (useCors && /^https?:\/\//i.test(cfg.customBgDataUrl)) {
            // 外部底圖若遭跨網域 CORS 拒絕，降級不帶 crossOrigin 供手機畫面預覽
            tryLoadBg(false);
            return;
          }
          S.customBgImg = null;
          drawCertNow(ev);
        };
        im.src = cfg.customBgDataUrl;
      };
      tryLoadBg(true);
    }
  }

  function openCertFullEditor(App, certRow, sourceKey = '', returnSubTab = '') {
    if (!certRow) return;
    S.selectedRow = certRow;
    S.selectedIsExternalCert = true;
    S.certReturnSubTab = returnSubTab || App.State.scoreSubTab || '';
    const evDateStr = String(certRow.event?.raceStart || certRow.event?.eventDate || '').trim();
    const yrMatch = evDateStr.match(/^(\d{4})/);
    if (yrMatch) S.certYear = yrMatch[1];
    else S.certYear = 'ALL';
    if (sourceKey) {
      S.certSourceKey = sourceKey;
    } else if (String(certRow.event?.eventId || '').startsWith('HIS-EV-')) {
      const dStr = String(certRow.event?.raceStart || '').slice(0, 10) || '-';
      S.certSourceKey = `HIS::${dStr}::${certRow.event?.nameZh || ''}`;
    } else if (certRow.event?.eventId) {
      S.certSourceKey = `EV::${certRow.event.eventId}`;
    }
    loadCertConfigForEvent(certRow.event);
    App.State.scoreSubTab = 'cert';
    if (App.switchView) App.switchView('scores');
    else App.renderAll();
    setTimeout(() => {
      const target = $('#scCertPreviewSection') || $('#scCertCanvas');
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }

  function closeCertQuickModal(fromPopState = false) {
    const host = document.getElementById('scCertQuickModal');
    if (host) {
      if (host._keyHandler) {
        document.removeEventListener('keydown', host._keyHandler);
        host._keyHandler = null;
      }
      if (host._popHandler) {
        window.removeEventListener('popstate', host._popHandler);
        host._popHandler = null;
      }
      const pushed = Boolean(host._pushedHistory);
      host.remove();
      if (pushed && !fromPopState && window.history && window.history.state && window.history.state._turCertModal) {
        try { window.history.back(); } catch (_) {}
      }
    }
  }

  function openCertFromRecord(App, certRow, sourceKey = '', opts = {}) {
    if (!certRow) return;
    if (App.State.currentUser?.role === 'operator') {
      App.toast('🔒 作業人員執勤限定模式僅供檢視本場即時戰況', 'warn');
      return;
    }
    const chk = C.isCertEligible(certRow.event, certRow);
    if (!chk.ok) {
      App.toast(`🔒 無法列印證書：${chk.reason}`, 'warn');
      return;
    }
    const originSubTab = String(opts.originSubTab || App.State.scoreSubTab || '');
    if (opts.forceFullEditor) {
      openCertFullEditor(App, certRow, sourceKey, originSubTab);
      return;
    }

    // 方案 A：原頁浮動證書燈箱預覽（看完按 ✕ / 背景 / ESC / 手機返回鍵立即回原清單不跑位）
    closeCertQuickModal(true);
    if (typeof C.ensureCertFonts === 'function') C.ensureCertFonts();

    const ev = certRow.event || {};
    const baseCfg = C.parseJsonSafe(ev.certConfigJson, C.defaultCertConfig());
    const isFun = chk.certKind === 'dnf' || chk.certKind === 'downgrade';
    const rowSig = `${certRow.participant?.participantId || certRow.participant?.bibNumber || certRow.participant?.name || ''}:${chk.certKind}`;
    let curFunQuote = isFun && C.pickFunCertQuote ? C.pickFunCertQuote(chk.certKind, '', rowSig) : '';
    let customBgImgObj = null;

    const titleBadge = chk.certKind === 'dnf'
      ? '🎖️ 棄賽鼓勵紀念證書'
      : (chk.certKind === 'downgrade' ? '🏅 降組鼓勵完成證書' : '🏆 官方完賽證書預覽');
    const runnerName = certRow.participant?.name || '-';
    const catName = certRow.category?.name || '';
    const evName = ev.nameZh || '';

    const modal = document.createElement('div');
    modal.id = 'scCertQuickModal';
    modal.className = 'fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4';
    modal.style.zIndex = '9999';
    modal.innerHTML = `
      <div class="w-full max-w-4xl max-h-[94vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        <div class="px-3.5 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-black text-sm text-amber-300">${titleBadge}</span>
              <span class="font-black text-sm text-white truncate">${C.escapeHtml(runnerName)}</span>
              ${catName ? `<span class="px-2 py-0.5 rounded-full bg-slate-800 text-sky-300 text-[11px] font-bold">${C.escapeHtml(catName)}</span>` : ''}
            </div>
            ${evName ? `<div class="text-[11px] text-slate-400 truncate mt-0.5">${C.escapeHtml(evName)}</div>` : ''}
          </div>
          <button type="button" id="btnScQuickCertClose" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-600 text-white font-black text-xs shrink-0 transition">✕ 關閉</button>
        </div>

        <div class="flex-1 overflow-auto p-3 sm:p-4 bg-slate-950/60 flex items-center justify-center">
          <canvas id="scQuickCertCanvas" class="max-w-full max-h-[68vh] w-auto h-auto rounded-xl shadow-xl border border-slate-700 bg-white"></canvas>
        </div>

        <div class="px-3.5 py-2.5 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" id="btnScQuickDlPng" class="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black shadow">⬇️ 下載 PNG</button>
            <button type="button" id="btnScQuickDlPdf" class="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black shadow">📄 下載 PDF</button>
            <button type="button" id="btnScQuickNewTab" class="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black">🖼️ 另開新視窗檢視</button>
            ${isFun ? '<button type="button" id="btnScQuickReroll" class="px-3 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black">✨ 換語錄</button>' : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${baseCfg.allowPublicPhotoQuote !== false ? '<button type="button" id="btnScQuickGoEditor" class="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black">📸 客製化照片證書</button>' : ''}
            <button type="button" id="btnScQuickCertCloseFoot" class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold">關閉返回</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const qcv = modal.querySelector('#scQuickCertCanvas');
    const cfg = {
      ...baseCfg,
      certMode: 'official',
      orientation: baseCfg.orientation || 'landscape',
      layoutId: baseCfg.layoutId || 'classic',
      paletteId: baseCfg.paletteId || 'tur-gold',
      fontId: baseCfg.fontId || 'sans-modern'
    };
    const redrawQuick = () => {
      if (!qcv || !qcv.isConnected) return;
      const rOpts = {
        certMode: 'official',
        customBgImg: customBgImgObj,
        photoImg: null,
        showPhotoPlaceholder: false,
        quote: '',
        funQuote: isFun ? curFunQuote : ''
      };
      try {
        C.renderCertificateCanvas(qcv, certRow, cfg, rOpts);
      } catch (_) {
        try {
          C.renderCertificateCanvas(qcv, certRow, { ...cfg, customBgDataUrl: '', useFreeLayout: false }, { ...rOpts, customBgImg: null });
        } catch (__) {}
      }
    };

    if (baseCfg.customBgDataUrl) {
      const bgIm = new Image();
      if (!/^data:/i.test(baseCfg.customBgDataUrl)) bgIm.crossOrigin = 'anonymous';
      bgIm.onload = () => { customBgImgObj = bgIm; redrawQuick(); };
      bgIm.src = baseCfg.customBgDataUrl;
    }
    redrawQuick();
    if (C.onLogoReady) C.onLogoReady(() => redrawQuick());
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => redrawQuick()).catch(() => {});
    }

    const doClose = () => closeCertQuickModal(false);
    modal.querySelector('#btnScQuickCertClose').onclick = doClose;
    modal.querySelector('#btnScQuickCertCloseFoot').onclick = doClose;
    modal.onclick = (e) => { if (e.target === modal) doClose(); };
    modal._keyHandler = (e) => { if (e.key === 'Escape') doClose(); };
    document.addEventListener('keydown', modal._keyHandler);
    try {
      if (window.history && window.history.pushState) {
        window.history.pushState({ _turCertModal: true }, '');
        modal._pushedHistory = true;
        modal._popHandler = () => closeCertQuickModal(true);
        window.addEventListener('popstate', modal._popHandler);
      }
    } catch (_) {}

    const rerollBtn = modal.querySelector('#btnScQuickReroll');
    if (rerollBtn) {
      rerollBtn.onclick = () => {
        if (C.pickFunCertQuote) curFunQuote = C.pickFunCertQuote(chk.certKind, curFunQuote);
        redrawQuick();
      };
    }
    modal.querySelector('#btnScQuickDlPng').onclick = () => {
      try {
        redrawQuick();
        const dataUrl = qcv.toDataURL('image/png', 1.0);
        const a = document.createElement('a');
        a.download = `TUR_Cert_${certRow.participant?.bibNumber || runnerName || 'FINISHER'}.png`;
        a.href = dataUrl;
        a.click();
      } catch (_) {
        App.toast('⚠️ 無法直接匯出 PNG，請改用「另開新視窗檢視」或列印', 'error');
      }
    };
    modal.querySelector('#btnScQuickDlPdf').onclick = async () => {
      await C.ensureExternalLib('jspdf');
      const orient = qcv.height > qcv.width ? 'portrait' : 'landscape';
      if (global.jspdf?.jsPDF) {
        try {
          redrawQuick();
          const imgData = qcv.toDataURL('image/jpeg', 0.94);
          const pdf = new global.jspdf.jsPDF({ orientation: orient, unit: 'mm', format: 'a4' });
          pdf.addImage(imgData, 'JPEG', 0, 0, orient === 'portrait' ? 210 : 297, orient === 'portrait' ? 297 : 210);
          pdf.save(`TUR_Cert_${certRow.participant?.bibNumber || runnerName || 'FINISHER'}.pdf`);
        } catch (_) {
          App.toast('⚠️ 無法直接匯出 PDF，請改按「下載 PNG」', 'error');
        }
      } else {
        App.toast('⚠️ PDF 模組載入失敗，請改按「下載 PNG」', 'warn');
      }
    };
    modal.querySelector('#btnScQuickNewTab').onclick = () => {
      try {
        redrawQuick();
        qcv.toBlob((blob) => {
          if (!blob) return App.toast('⚠️ 無法產生證書大圖', 'warn');
          const url = URL.createObjectURL(blob);
          const win = window.open(url, '_blank', 'noopener,noreferrer');
          if (!win) {
            App.toast('⚠️ 瀏覽器阻擋新視窗，已改為直接下載 PNG', 'warn');
            modal.querySelector('#btnScQuickDlPng')?.click();
          }
          setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 120000);
        }, 'image/png', 1.0);
      } catch (_) {
        App.toast('⚠️ 無法另開大圖，請改按「下載 PNG」', 'error');
      }
    };
    const goEditorBtn = modal.querySelector('#btnScQuickGoEditor');
    if (goEditorBtn) {
      goEditorBtn.onclick = () => {
        closeCertQuickModal(false);
        openCertFullEditor(App, certRow, sourceKey, originSubTab);
      };
    }
  }

  let _unifiedHisCache = { key: '', rows: null };
  function getUnifiedHistoryCached(App, data) {
    const hLen = (data.historyResults || []).length;
    const tLen = (data.timingLogs || []).length;
    const pLen = (data.participants || []).length;
    const eLen = (data.events || []).length;
    const cLen = (App.State.globalConfig || []).length;
    const mLen = (App.State.members || []).length;
    const lastH = hLen ? `${data.historyResults[hLen - 1]?.historyId || ''}:${data.historyResults[hLen - 1]?.isWarrior800 ? 1 : 0}` : '';
    const lastT = tLen ? (data.timingLogs[tLen - 1]?.logId || '') : '';
    const cacheKey = `${App.State._dataRev || 0}|${hLen}|${eLen}|${pLen}|${tLen}|${cLen}|${mLen}|${lastH}|${lastT}`;
    if (_unifiedHisCache.key === cacheKey && Array.isArray(_unifiedHisCache.rows)) {
      return _unifiedHisCache.rows;
    }
    const rows = C.buildUnifiedHistoryRecords({
      events: data.events, categories: data.categories, stations: data.stations,
      participants: data.participants, timingLogs: data.timingLogs, historyResults: data.historyResults,
      globalConfig: App.State.globalConfig || [],
      members: App.State.members || []
    });
    _unifiedHisCache = { key: cacheKey, rows };
    return rows;
  }

  function renderScoresView(App) {
    const box = $('#view-scores');
    if (!box) return;
    const data = getPublicData(App);
    const isWarRoomLite = Boolean(S.fromTimingWarRoom && App.State.warRoomLiteMode);
    if (isWarRoomLite) {
      App.State.scoreSubTab = 'live';
    }
    const tab = isWarRoomLite ? 'live' : (['live', 'history', 'warriors', 'cert'].includes(App.State.scoreSubTab) ? App.State.scoreSubTab : 'live');
    App.State.scoreSubTab = tab;

    // 即時賽事頁完全跳過 6000+ 筆歷屆彙整，秒開不卡頓
    if (tab === 'live') {
      renderLiveTab(App, box, data);
      return;
    }

    const unifiedHistory = getUnifiedHistoryCached(App, data);
    if (tab === 'history') renderHistoryTab(App, box, unifiedHistory);
    else if (tab === 'warriors') renderWarriorsTab(App, box, unifiedHistory);
    else if (tab === 'cert') renderCertTab(App, box, data, unifiedHistory);
  }

  /* --------------------------------------------------------------------------
   * （一）即時賽事：僅列出完成繳費＋最終配號確認之活動與正式出賽選手
   * -------------------------------------------------------------------------- */
  function renderLiveTab(App, box, data) {
    const liveEvents = getLiveEligibleEvents(data);
    const isWarRoomLite = Boolean(S.fromTimingWarRoom && App.State.warRoomLiteMode);
    const isOpWarRoom = Boolean(isWarRoomLite && App.State.currentUser?.role === 'operator');
    const opLockedEvId = isOpWarRoom ? String(App.State.opEventId || App.State.currentUser?.allowedEventId || S.activeEventId || '').trim() : '';
    if (isOpWarRoom && opLockedEvId) {
      S.activeEventId = opLockedEvId;
    } else if (App.State._pendingLiveDeepLinkEventId) {
      const deepId = String(App.State._pendingLiveDeepLinkEventId).trim();
      if (deepId && (data.events || []).some((e) => e.eventId === deepId)) {
        S.activeEventId = deepId;
        S.liveCatFilter = '';
        App.State._pendingLiveDeepLinkEventId = '';
      }
    }
    const ev = isOpWarRoom
      ? ((data.events || []).find((e) => e.eventId === opLockedEvId) || ensureActiveEvent(data, true))
      : ((S.activeEventId && (data.events || []).find((e) => e.eventId === S.activeEventId && e.status !== 'finished')) || ensureActiveEvent(data, true));
    const returnView = S.warRoomReturnView || (App.State.currentUser?.role === 'operator' ? 'operator-station' : 'runner-zone');
    const returnLabel = returnView === 'operator-station' ? '站點執勤' : '選手專區';
    const opStationLabel = isOpWarRoom && App.getOperatorLockedStationLabel
      ? App.getOperatorLockedStationLabel()
      : (App.State.opLockedStation || '站點');
    const opStickyBackBarHtml = isOpWarRoom ? `
      <div id="opWarRoomStickyBar" class="tur-op-warroom-sticky rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 space-y-1.5">
        <button type="button" id="btnOpWarRoomBackDuty" class="w-full py-2 sm:py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm sm:text-base shadow-md flex items-center justify-center gap-1.5 transition cursor-pointer">
          <span>📡 返回 ${C.escapeHtml(opStationLabel)} 執勤</span>
        </button>
        <div class="text-center text-[11px] sm:text-xs font-bold text-sky-200 leading-snug">
          💡 選手接近時請點此返回執勤畫面，以維持 NFC 感應待命
        </div>
      </div>` : '';
    const bindOpStickyBack = () => {
      if ($('#btnOpWarRoomBackDuty')) {
        $('#btnOpWarRoomBackDuty').onclick = () => {
          S.fromTimingWarRoom = false;
          S.warRoomReturnView = '';
          if (App.returnFromOperatorWarRoom) {
            App.returnFromOperatorWarRoom({ fromUserGesture: true });
          } else {
            App.State.warRoomLiteMode = false;
            App.switchView('operator-station');
          }
        };
      }
    };

    if (!ev || (!isOpWarRoom && !liveEvents.length)) {
      box.innerHTML = `
        ${opStickyBackBarHtml}
        <div class="bg-slate-900 text-slate-200 p-8 sm:p-10 rounded-2xl border border-slate-800 text-center space-y-3">
          <div class="text-3xl">🏁</div>
          <div class="text-base font-black text-white">目前尚無進行中的即時賽事</div>
          <div class="text-xs text-slate-400">${isOpWarRoom ? '本場次尚未完成配號或尚無即時資料。' : '已結案活動請至「歷年成績」或「完賽證書」查詢。'}</div>
          <div class="flex flex-wrap items-center justify-center gap-2 pt-2">
            ${S.fromTimingWarRoom && !isOpWarRoom
              ? `<button type="button" id="btnScEmptyBackRunner" class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs shadow">← 返回${returnLabel}</button>`
              : ''}
            ${!isWarRoomLite
              ? `<button type="button" id="btnScLiveGoHistory" class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow">📚 歷年成績</button>
                 <button type="button" id="btnScLiveGoCert" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs">🏆 完賽證書</button>`
              : ''}
          </div>
        </div>`;
      bindOpStickyBack();
      if ($('#btnScEmptyBackRunner')) {
        $('#btnScEmptyBackRunner').onclick = () => {
          S.fromTimingWarRoom = false;
          S.warRoomReturnView = '';
          App.State.warRoomLiteMode = false;
          App.switchView(returnView);
        };
      }
      if ($('#btnScLiveGoHistory')) {
        $('#btnScLiveGoHistory').onclick = () => { App.State.scoreSubTab = 'history'; App.switchView('scores'); };
      }
      if ($('#btnScLiveGoCert')) {
        $('#btnScLiveGoCert').onclick = () => { App.State.scoreSubTab = 'cert'; App.switchView('scores'); };
      }
      return;
    }

    // 嚴格僅納入「已繳費 PAID ＋ 已配號 bibNumber」之正式參賽選手（完全隱藏未繳費／已取消／未配號）
    const officialParts = data.participants.filter((p) =>
      p.eventId === ev.eventId &&
      String(p.payStatus || '').toUpperCase() === 'PAID' &&
      Boolean(String(p.bibNumber || '').trim())
    );
    const scopedData = { ...data, participants: officialParts };

    const rows = C.computeLeaderboard({
      event: ev, categories: data.categories, stations: data.stations,
      participants: officialParts, timingLogs: data.timingLogs
    });
    const A = C.computeEventProgressAnalytics({
      event: ev, categories: data.categories, stations: data.stations,
      participants: officialParts, timingLogs: data.timingLogs
    });
    const evCats = data.categories
      .filter((c) => c.eventId === ev.eventId)
      .sort((a, b) => ev.raceType === 'lap_timed'
        ? (Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0) || Number(b.distanceKm || 0) - Number(a.distanceKm || 0))
        : (Number(b.distanceKm || 0) - Number(a.distanceKm || 0) || Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0)));
    const highestCat = C.pickHighestCategory ? C.pickHighestCategory(ev, evCats) : evCats[0];
    if (!S.liveCatFilter || !evCats.some((c) => c.catId === S.liveCatFilter)) {
      S.liveCatFilter = highestCat?.catId || evCats[0]?.catId || '';
    }
    const evSts = data.allStations.filter((s) => s.eventId === ev.eventId).sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));
    const sum = A.summary;
    const liveAlbum = C.getEventPhotoAlbum ? C.getEventPhotoAlbum(ev) : { url: '', label: '' };

    const statusBadge = ev.status === 'finished'
      ? '<span class="px-2.5 py-0.5 rounded-full bg-slate-700 text-slate-200 font-black text-[11px]">📦 已結案</span>'
      : '<span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black text-[11px]">✅ 已配號定案・進行中</span>';
    const mapEnabled = Boolean(App.getMapSettings && App.getMapSettings().enableLiveMap);
    if (!mapEnabled && S.liveSub === 'map') S.liveSub = isOpWarRoom ? 'ranking' : 'groups';
    if (isOpWarRoom && !['ranking', 'stations', 'map'].includes(S.liveSub)) {
      S.liveSub = 'ranking';
    }

    if (global.TurMap?.unmountAll) {
      try { global.TurMap.unmountAll(); } catch (_) {}
    }
    // O(P) 預集計數 Map，避免每個活動下拉選項重複掃描全體選手
    const paidBibCountByEv = new Map();
    for (const p of (data.participants || [])) {
      if (String(p.payStatus || '').toUpperCase() === 'PAID' && String(p.bibNumber || '').trim()) {
        paidBibCountByEv.set(p.eventId, (paidBibCountByEv.get(p.eventId) || 0) + 1);
      }
    }
    box.innerHTML = `
      ${opStickyBackBarHtml}
      <div class="bg-slate-950 text-slate-100 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg border border-slate-800">
        <!-- 活動明細選擇列（含「🔗 分享即時成績」與手機友善「🔄 即時更新」局部刷新鈕） -->
        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3">
          <div class="space-y-1.5 min-w-0">
            <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span class="text-xs sm:text-sm font-black text-amber-400 whitespace-nowrap">${isOpWarRoom ? '🗺️ 本場即時戰情室（執勤限定模式）' : (S.fromTimingWarRoom ? '⚡ 賽道戰情室・即時成績' : '📊 即時成績')}</span>
              ${statusBadge}
              <span class="px-2 py-0.5 rounded bg-slate-800 text-sky-300 text-[11px] font-bold whitespace-nowrap">${ev.raceType === 'lap_timed' ? `🔁 繞圈計時賽` : '🏃 距離賽'}</span>
              ${liveAlbum.url && !isOpWarRoom ? `<a href="${C.escapeHtml(liveAlbum.url)}" target="_blank" rel="noopener noreferrer" title="${C.escapeHtml(liveAlbum.label || '開啟活動剪影相簿')}" class="px-2.5 py-1 rounded-xl bg-pink-500/25 hover:bg-pink-500/40 border border-pink-400/50 text-pink-200 font-black text-xs whitespace-nowrap">📸 活動剪影</a>` : ''}
              ${S.fromTimingWarRoom && !isOpWarRoom ? `<button type="button" id="btnScBackTiming" class="px-2.5 py-1 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 font-black text-xs whitespace-nowrap">← 返回${returnLabel}</button>` : ''}
              <div class="flex flex-wrap items-center gap-1.5 ml-auto">
                <button type="button" id="btnScLiveShare" class="px-2.5 sm:px-3 py-1 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs shadow flex items-center gap-1 whitespace-nowrap">🔗 分享即時成績</button>
                <button type="button" id="btnScLiveRefresh" class="px-2.5 sm:px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow flex items-center gap-1 whitespace-nowrap">🔄 即時更新</button>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 pt-0.5">
              ${isWarRoomLite
                ? `<div class="bg-slate-950 border border-sky-500/40 text-amber-300 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-black max-w-full truncate">🏟️ ${C.escapeHtml(ev.nameZh)}</div>`
                : `<select id="scLiveEventSelect" class="bg-slate-950 border border-slate-700 text-amber-300 rounded-xl px-3 py-2 text-xs sm:text-sm font-black max-w-full">
                ${liveEvents.map((e) => {
                  return `<option value="${C.escapeHtml(e.eventId)}" ${e.eventId === ev.eventId ? 'selected' : ''}>[進行中] ${C.escapeHtml(e.nameZh)}</option>`;
                }).join('')}
              </select>`}
              ${(() => {
                const liveSched = C.getEventScheduleSummary(ev, data.categories);
                const startTxt = liveSched.isMultiDay
                  ? `${liveSched.dateRangeText}（跨日分組開跑）`
                  : (liveSched.isStaggered ? `${liveSched.earliestStartStr} 起（分組開跑）` : (ev.raceStart || '尚未設定'));
                const syncTimeTxt = S.liveLastUpdated || (App.State.lastCloudSyncAt ? String(App.State.lastCloudSyncAt).slice(11, 19) : '');
                return `<span class="text-[11px] text-slate-400 mono">起跑：${C.escapeHtml(startTxt)}<span id="scLiveUpdatedStamp">${syncTimeTxt ? ` ｜ 同步 ${C.escapeHtml(syncTimeTxt)}` : ''}</span></span>`;
              })()}
            </div>
          </div>
          <!-- 即時賽況統計膠囊列：一律由「✅ 報到」開始呈現，移除報名／繳費人數 -->
          <div class="grid grid-cols-4 gap-1.5 sm:gap-2 text-center mono text-xs w-full">
            <div class="px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-950 border border-indigo-500/40 whitespace-nowrap">
              <div class="text-[10px] sm:text-[11px] text-indigo-300 font-bold whitespace-nowrap">✅ 報到</div>
              <div id="scLiveKpiCheckedIn" class="text-sm sm:text-base font-black text-white whitespace-nowrap">${sum.checkedIn}</div>
            </div>
            <div class="px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-950 border border-sky-500/40 whitespace-nowrap">
              <div class="text-[10px] sm:text-[11px] text-sky-300 font-bold whitespace-nowrap">🏃 進行中</div>
              <div id="scLiveKpiOnTrack" class="text-sm sm:text-base font-black text-sky-300 whitespace-nowrap">${sum.onTrack}</div>
            </div>
            <div class="px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-950 border border-emerald-500/40 whitespace-nowrap">
              <div class="text-[10px] sm:text-[11px] text-emerald-300 font-bold whitespace-nowrap">🏆 完賽</div>
              <div id="scLiveKpiFinished" class="text-sm sm:text-base font-black text-emerald-400 whitespace-nowrap">${sum.finished}</div>
            </div>
            <div class="px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-950 border border-rose-500/40 whitespace-nowrap">
              <div class="text-[10px] sm:text-[11px] text-rose-300 font-bold whitespace-nowrap">🛑 棄賽</div>
              <div id="scLiveKpiDnf" class="text-sm sm:text-base font-black text-rose-400 whitespace-nowrap">${sum.dnf}</div>
            </div>
          </div>
        </div>

        <!-- 視角切換：作業員限定模式僅顯示「成績排名 / 站點通過 / 即時地圖」 -->
        ${isOpWarRoom
          ? `<div class="grid ${mapEnabled ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 sm:gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs sm:text-sm">
              <button type="button" data-sc-livesub="ranking" class="py-2 px-2 sm:px-3 rounded-lg font-black transition whitespace-nowrap ${S.liveSub === 'ranking' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'}">🏆 成績排名</button>
              <button type="button" data-sc-livesub="stations" class="py-2 px-2 sm:px-3 rounded-lg font-black transition whitespace-nowrap ${S.liveSub === 'stations' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'}">📍 站點通過</button>
              ${mapEnabled ? `<button type="button" data-sc-livesub="map" class="py-2 px-2 sm:px-3 rounded-lg font-black transition whitespace-nowrap ${S.liveSub === 'map' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'}">🗺️ 即時地圖</button>` : ''}
            </div>`
          : `<div class="grid ${mapEnabled ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'} gap-1.5 sm:gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs sm:text-sm">
              <button type="button" data-sc-livesub="groups" class="py-2 px-2 sm:px-3 rounded-lg font-black transition whitespace-nowrap ${S.liveSub === 'groups' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'}">📊 分組進度</button>
              <button type="button" data-sc-livesub="stations" class="py-2 px-2 sm:px-3 rounded-lg font-black transition whitespace-nowrap ${S.liveSub === 'stations' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'}">📍 站點通過</button>
              ${mapEnabled ? `<button type="button" data-sc-livesub="map" class="py-2 px-2 sm:px-3 rounded-lg font-black transition whitespace-nowrap ${S.liveSub === 'map' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'}">🗺️ 即時地圖</button>` : ''}
              <button type="button" data-sc-livesub="ranking" class="py-2 px-2 sm:px-3 rounded-lg font-black transition whitespace-nowrap ${S.liveSub === 'ranking' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'}">🏆 成績排名</button>
            </div>`}

        <div id="scLiveSubBody" class="space-y-4"></div>
      </div>`;

    bindOpStickyBack();
    if ($('#btnScBackTiming')) {
      $('#btnScBackTiming').onclick = () => {
        S.fromTimingWarRoom = false;
        S.warRoomReturnView = '';
        App.State.warRoomLiteMode = false;
        App.switchView(returnView);
      };
    }
    if ($('#btnScLiveShare')) {
      $('#btnScLiveShare').onclick = async () => {
        const shareUrl = window.location.origin + window.location.pathname + '?openExternalBrowser=1#live/' + encodeURIComponent(ev.eventId);
        const shareText = `⚡【${ev.nameZh || '路跑賽事'}】即時成績與動態賽道追蹤，免登入立即查看最新賽況：`;
        const fullCopy = `${shareText}${shareUrl}`;
        if (navigator.share && typeof navigator.share === 'function') {
          try {
            await navigator.share({ title: `${ev.nameZh || '跑管家'}｜即時成績`, text: shareText, url: shareUrl });
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') return;
          }
        }
        let copied = false;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          try {
            await navigator.clipboard.writeText(fullCopy);
            copied = true;
          } catch (_) {}
        }
        if (!copied) {
          try {
            const ta = document.createElement('textarea');
            ta.value = fullCopy;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.select();
            copied = document.execCommand('copy');
            document.body.removeChild(ta);
          } catch (_) {}
        }
        if (copied) {
          App.toast('✅ 已複製即時成績分享連結！', 'success');
        } else {
          prompt('請複製以下即時成績分享連結：', fullCopy);
        }
      };
    }
    $('#btnScLiveRefresh').onclick = async () => {
      const btn = $('#btnScLiveRefresh');
      if (btn) { btn.disabled = true; btn.textContent = '⏳ 更新中…'; }
      try {
        if (App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine && App.syncBidirectional) {
          await App.syncBidirectional(true, { forceNoCache: true, pullEvenIfAuthPaused: true, liteMode: true });
        }
        S.liveLastUpdated = C.formatDateTime().slice(11);
        renderScoresView(App);
        App.toast(`🔄 已即時更新最新通過時間與名次（${S.liveLastUpdated}）`, 'success');
      } catch (err) {
        App.toast(`⚠️ 即時更新失敗：${err?.message || '請檢查網路連線'}`, 'warn');
      } finally {
        if ($('#btnScLiveRefresh')) { $('#btnScLiveRefresh').disabled = false; $('#btnScLiveRefresh').textContent = '🔄 即時更新'; }
      }
    };
    if ($('#scLiveEventSelect')) {
      $('#scLiveEventSelect').onchange = (e) => {
        S.activeEventId = e.target.value;
        S.liveCatFilter = '';
        S.liveStationFilter = 'all';
        S.liveStageFilter = 'all';
        S.selectedRow = null;
        S.selectedIsExternalCert = false;
        renderScoresView(App);
      };
    }
    $$('[data-sc-livesub]').forEach((b) => {
      b.onclick = () => { S.liveSub = b.dataset.scLivesub; renderScoresView(App); };
    });

    const subBox = $('#scLiveSubBody');
    if (S.liveSub === 'groups') {
      renderLiveGroupsSub(subBox, ev, A, evCats, evSts, scopedData);
    } else if (S.liveSub === 'stations') {
      renderLiveStationsSub(subBox, ev, A, evSts, scopedData, evCats);
    } else if (S.liveSub === 'map' && mapEnabled) {
      if (!global.TurMap) {
        subBox.innerHTML = '<div class="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-sky-300 font-bold text-sm">🗺️ 正在按需載入即時賽道地圖引擎…</div>';
        C.ensureAppModule('map').then((ok) => {
          if (ok && S.liveSub === 'map' && $('#scLiveSubBody')) {
            global.TurMap.mountPublicLiveMap(App, $('#scLiveSubBody'), {
              event: ev,
              categories: data.categories,
              stations: data.allStations,
              participants: officialParts,
              timingLogs: data.timingLogs,
              warRoom: false
            });
          } else if (!ok && $('#scLiveSubBody')) {
            $('#scLiveSubBody').innerHTML = '<div class="bg-rose-950/60 border border-rose-500/40 rounded-2xl p-6 text-center text-rose-200 font-bold text-xs">⚠️ 地圖模組載入失敗，請確認網路連線後重試。</div>';
          }
        });
      } else {
        global.TurMap.mountPublicLiveMap(App, subBox, {
          event: ev,
          categories: data.categories,
          stations: data.allStations,
          participants: officialParts,
          timingLogs: data.timingLogs,
          warRoom: false
        });
      }
    } else {
      renderLiveRankingSub(App, subBox, ev, A, rows, evCats);
    }
  }

  function renderLiveGroupsSub(subBox, ev, A, evCats = [], evSts = [], data = null) {
    const isLap = ev.raceType === 'lap_timed';
    const runnersByCat = new Map();
    (A.runners || []).forEach((r) => {
      const cid = r.participant?.catId || '';
      if (!runnersByCat.has(cid)) runnersByCat.set(cid, []);
      runnersByCat.get(cid).push(r);
    });
    const catById = new Map((evCats || []).map((c) => [c.catId, c]));
    const orderedCats = (evCats && evCats.length)
      ? evCats
      : (A.byCategory || []).map((c) => ({ catId: c.catId, name: c.name, eventId: ev.eventId }));

    const cardsHtml = orderedCats.map((catObj) => {
      const cid = catObj.catId;
      const catRunners = runnersByCat.get(cid) || [];
      const paidRunners = catRunners.filter((r) => r.isPaid);
      const paidCnt = paidRunners.length;
      const checkedCnt = paidRunners.filter((r) => r.isCheckedIn).length;
      // 僅計算「未按期限申請之臨時／逾期降組」（excludeFromRank === true）
      const lateDgCnt = paidRunners.filter((r) => {
        const dg = r.downgrade || (C.getParticipantDowngrade ? C.getParticipantDowngrade(r.participant) : null);
        return Boolean(dg && dg.isDowngraded && dg.excludeFromRank);
      }).length;
      const dnfCnt = paidRunners.filter((r) => r.stage === 'dnf').length;
      const finishedCnt = paidRunners.filter((r) => r.stage === 'finished').length;
      const finishDenom = checkedCnt > 0 ? checkedCnt : paidCnt;
      const finishRate = finishDenom > 0 ? Math.round((finishedCnt / finishDenom) * 100) : 0;

      // 依本組應經管制站動態呈現（不含 CHECKIN 與終點 FINISH，因報到與完賽已獨立成欄）
      let cpCols = [];
      if (isLap) {
        const lapPassedCnt = paidRunners.filter((r) => Number(r.lapCount || 0) > 0).length;
        cpCols = [{ code: 'LAP', label: '計圈人數', count: lapPassedCnt }];
      } else {
        const routeSts = (C.getCategoryStationRoute && evSts.length)
          ? C.getCategoryStationRoute(catById.get(cid) || catObj, evSts, { includeCheckin: false })
          : (evSts || []).filter((s) => String(s.stationCode || '').toUpperCase() !== 'CHECKIN');
        const lastIdx = routeSts.length - 1;
        cpCols = routeSts
          .filter((st, idx) => {
            const cd = String(st.stationCode || '').trim().toUpperCase();
            if (cd === 'FINISH' || String(st.stationType || '').toLowerCase() === 'finish') return false;
            if (idx === lastIdx && routeSts.length > 0 && cd === 'FINISH') return false;
            return true;
          })
          .map((st) => {
            const cd = String(st.stationCode || '').trim().toUpperCase();
            const passed = paidRunners.filter((r) => {
              const sp = r.leaderboardRow?.splits;
              return Boolean(sp && (sp[st.stationCode] || sp[cd]));
            }).length;
            return {
              code: st.stationCode,
              label: st.name && st.name !== st.stationCode ? `${st.stationCode} ${st.name}` : st.stationCode,
              count: passed
            };
          });
      }

      return `
        <div class="bg-slate-950/70 border border-slate-800 rounded-xl overflow-hidden">
          <div class="px-3 py-2 bg-slate-800/70 flex flex-wrap items-center justify-between gap-2">
            <div class="font-black text-white text-xs sm:text-sm">${C.escapeHtml(catObj.name)}</div>
            <div class="text-[11px] text-slate-400 mono">
              ${cpCols.length ? `應經管制點：${C.escapeHtml(cpCols.map((x) => x.code).join(' → '))}` : '直達終點'}
            </div>
          </div>
          <!-- 手機版：免橫滑核心 KPI 格 ＋ 管制點折行膠囊 -->
          <div class="sm:hidden p-2.5 space-y-2 text-xs mono">
            <div class="grid grid-cols-4 gap-1.5 text-center">
              <div class="p-1.5 rounded-lg bg-slate-900 border border-slate-800">
                <div class="text-[10px] text-slate-400 font-sans">✅ 報到</div>
                <div class="font-black text-indigo-300 text-sm">${checkedCnt}</div>
              </div>
              <div class="p-1.5 rounded-lg bg-slate-900 border border-slate-800">
                <div class="text-[10px] text-slate-400 font-sans">降組</div>
                <div class="font-bold ${lateDgCnt > 0 ? 'text-purple-300' : 'text-slate-500'} text-sm">${lateDgCnt}</div>
              </div>
              <div class="p-1.5 rounded-lg bg-slate-900 border border-slate-800">
                <div class="text-[10px] text-slate-400 font-sans">🛑 棄賽</div>
                <div class="font-bold ${dnfCnt > 0 ? 'text-rose-400' : 'text-slate-500'} text-sm">${dnfCnt}</div>
              </div>
              <div class="p-1.5 rounded-lg bg-slate-900 border border-slate-800">
                <div class="text-[10px] text-slate-400 font-sans">🏆 完賽</div>
                <div class="font-black text-emerald-400 text-sm">${finishedCnt}</div>
              </div>
            </div>
            <div class="flex items-center gap-2 px-1">
              <span class="text-[11px] text-slate-400 font-sans shrink-0">完賽率</span>
              <div class="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div class="h-full bg-emerald-400 rounded-full" style="width:${Math.min(100, finishRate)}%"></div>
              </div>
              <span class="font-black text-emerald-300 shrink-0">${finishRate}%</span>
            </div>
            ${cpCols.length ? `
              <div class="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800/80">
                ${cpCols.map((cp) => `<span class="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px]"><b class="text-sky-300">${C.escapeHtml(cp.code)}</b> <span class="text-white font-black">${cp.count}</span></span>`).join('')}
              </div>` : ''}
          </div>
          <!-- 桌機版：完整寬表 -->
          <div class="hidden sm:block overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-900/90 text-slate-400 text-[11px]">
                <tr>
                  <th class="px-2.5 py-2 text-right whitespace-nowrap">✅ 報到</th>
                  <th class="px-2.5 py-2 text-right whitespace-nowrap">降組</th>
                  <th class="px-2.5 py-2 text-right whitespace-nowrap">🛑 棄賽</th>
                  ${cpCols.map((cp) => `<th class="px-2.5 py-2 text-right whitespace-nowrap text-sky-300" title="${C.escapeHtml(cp.label)}">${C.escapeHtml(cp.code)}</th>`).join('')}
                  <th class="px-2.5 py-2 text-right whitespace-nowrap text-emerald-300">🏆 完賽</th>
                  <th class="px-2.5 py-2 text-right whitespace-nowrap w-32 sm:w-40">完賽率</th>
                </tr>
              </thead>
              <tbody class="mono">
                <tr class="hover:bg-slate-800/30">
                  <td class="px-2.5 py-2.5 text-right font-black text-indigo-300">${checkedCnt}</td>
                  <td class="px-2.5 py-2.5 text-right font-bold ${lateDgCnt > 0 ? 'text-purple-300' : 'text-slate-500'}">${lateDgCnt}</td>
                  <td class="px-2.5 py-2.5 text-right font-bold ${dnfCnt > 0 ? 'text-rose-400' : 'text-slate-500'}">${dnfCnt}</td>
                  ${cpCols.map((cp) => `<td class="px-2.5 py-2.5 text-right font-bold text-sky-300">${cp.count}</td>`).join('')}
                  <td class="px-2.5 py-2.5 text-right font-black text-emerald-400">${finishedCnt}</td>
                  <td class="px-2.5 py-2.5">
                    <div class="flex items-center justify-end gap-1.5">
                      <div class="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden max-w-[76px]">
                        <div class="h-full bg-emerald-400 rounded-full" style="width:${Math.min(100, finishRate)}%"></div>
                      </div>
                      <span class="w-9 text-right font-black text-emerald-300">${finishRate}%</span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>`;
    }).join('');

    subBox.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <h3 class="font-black text-sm text-amber-300">📊 各分組即時進度統計</h3>
          <span class="text-[11px] text-slate-400">共 ${orderedCats.length} 組 · 依各組報到與實際賽道進度統計｜降組僅計逾期／賽中臨時降組</span>
        </div>
        <div class="space-y-2.5">${cardsHtml || '<div class="text-center text-slate-500 py-6">尚無分組統計資料</div>'}</div>
      </div>`;
  }

  function renderLiveStationsSub(subBox, ev, A, evSts, data, evCats = []) {
    if (!S.liveCatFilter || !evCats.some((c) => c.catId === S.liveCatFilter)) {
      const topCat = C.pickHighestCategory ? C.pickHighestCategory(ev, evCats) : evCats[0];
      S.liveCatFilter = topCat?.catId || evCats[0]?.catId || '';
    }
    const activeCat = evCats.find((c) => c.catId === S.liveCatFilter) || null;
    const catRaceSts = (activeCat && ev.raceType !== 'lap_timed' && C.getCategoryStationRoute)
      ? C.getCategoryStationRoute(activeCat, evSts, { includeCheckin: false })
      : evSts.filter((s) => String(s.stationCode).toUpperCase() !== 'CHECKIN');
    const catStCodeSet = new Set(catRaceSts.map((s) => String(s.stationCode || '').toUpperCase()));
    if (S.liveStationFilter !== 'all' && !catStCodeSet.has(String(S.liveStationFilter || '').toUpperCase())) {
      S.liveStationFilter = 'all';
    }
    const hasCustomCatRoute = Boolean(activeCat && ev.raceType !== 'lap_timed' && (C.hasCategoryCustomStationOrder ? C.hasCategoryCustomStationOrder(activeCat) : (C.parseCategoryStationRouteCodes && C.parseCategoryStationRouteCodes(activeCat, evSts).length > 0)));
    const catParts = data.participants.filter((p) => p.eventId === ev.eventId && (!S.liveCatFilter || p.catId === S.liveCatFilter));
    const isDnfPart = (p) => String(p?.raceStatus || '').trim().toLowerCase() === 'dnf';
    const dnfParts = catParts.filter(isDnfPart);
    const nonDnfParts = catParts.filter((p) => !isDnfPart(p));
    const excludeDnf = S.liveExcludeDnf !== false;
    const statsParts = excludeDnf ? nonDnfParts : catParts;

    const fullCatA = C.computeEventProgressAnalytics({
      event: ev, categories: data.categories, stations: data.stations,
      participants: catParts, timingLogs: data.timingLogs
    });
    const catA = excludeDnf
      ? C.computeEventProgressAnalytics({
          event: ev, categories: data.categories, stations: data.stations,
          participants: statsParts, timingLogs: data.timingLogs
        })
      : fullCatA;
    const sum = catA.summary;
    const fullSum = fullCatA.summary;
    const dnfCount = dnfParts.length;
    const baseDenom = Math.max(1, sum.activeTotal);
    const anaStByCode = new Map(catA.stations.map((st) => [String(st.stationCode || '').toUpperCase(), st]));
    const visibleCatStations = catRaceSts
      .map((st) => anaStByCode.get(String(st.stationCode || '').toUpperCase()))
      .filter(Boolean);
    const funnelRows = [
      {
        code: 'CHECKIN',
        title: '✅ 起點現場報到檢錄',
        count: sum.checkedIn,
        pct: sum.activeTotal > 0 ? Math.round((sum.checkedIn / baseDenom) * 100) : 0,
        color: 'bg-indigo-400',
        sub: excludeDnf && dnfCount > 0
          ? `已完成報到檢錄（已排除棄賽 ${dnfCount} 人）`
          : `已完成報到檢錄${dnfCount > 0 ? `（含棄賽 ${dnfCount} 人）` : ''}`
      },
      ...visibleCatStations.map((st, stIdx) => {
        const isFin = String(st.stationCode).toUpperCase() === 'FINISH' || (ev.raceType !== 'lap_timed' && stIdx === visibleCatStations.length - 1);
        const pct = sum.activeTotal > 0 ? Math.min(100, Math.round((st.passedCount / baseDenom) * 100)) : 0;
        const remainCnt = Math.max(0, sum.activeTotal - st.passedCount);
        return {
          code: st.stationCode,
          title: `${isFin ? '🏁' : '🚩'} ${st.stationCode} ${st.name}${st.distanceKm ? ` (${C.formatDistanceKm(st.distanceKm)}km)` : ''}`,
          count: st.passedCount,
          pct,
          color: pct >= 100 ? 'bg-emerald-400' : (isFin ? 'bg-emerald-400' : 'bg-sky-400'),
          sub: `${excludeDnf ? '佔未棄賽選手' : '佔已報到選手'} ${excludeDnf ? pct : st.passRate}%${remainCnt > 0 ? ` ｜ 未過 ${remainCnt} 人` : ' ｜ ✅ 全數通過'}${!isFin && st.currentAtCount > 0 ? ` ｜ 目前停留區間 ${st.currentAtCount} 人` : ''}`
        };
      })
    ];

    const fullRunnerByPid = new Map((fullCatA.runners || []).map((r) => [r.participant.participantId, r]));
    const dnfRows = dnfParts.map((p) => {
      const info = C.getParticipantDnfInfo ? C.getParticipantDnfInfo(p) : { dnfAt: '', dnfNote: '' };
      const runInfo = fullRunnerByPid.get(p.participantId) || null;
      return {
        p,
        dnfAt: String(info?.dnfAt || '').trim(),
        dnfNote: String(info?.dnfNote || '').trim(),
        lastStationCode: runInfo?.lastStationCode || '',
        lastStationTime: runInfo?.lastStationTime || '',
        isCheckedIn: Boolean(runInfo?.isCheckedIn)
      };
    }).sort((a, b) => String(b.dnfAt || '').localeCompare(String(a.dnfAt || '')) || String(a.p.bibNumber || '').localeCompare(String(b.p.bibNumber || '')));

    const partByBib = new Map(catParts.filter((p) => p.bibNumber).map((p) => [String(p.bibNumber).toUpperCase(), p]));
    const catMap = new Map(data.categories.map((c) => [c.catId, c.name]));
    const allowedStCodes = new Set(visibleCatStations.map((s) => String(s.stationCode || '').toUpperCase()));
    allowedStCodes.add('CHECKIN');
    const logs = data.timingLogs
      .filter((l) => l.eventId === ev.eventId && l.isValid !== false && partByBib.has(String(l.bibNumber || '').toUpperCase()))
      .filter((l) => {
        const sc = String(l.stationCode || '').toUpperCase();
        if (S.liveStationFilter !== 'all') return sc === S.liveStationFilter;
        return allowedStCodes.size === 0 || allowedStCodes.has(sc);
      })
      .sort((a, b) => String(b.sensedTime || '').localeCompare(String(a.sensedTime || '')));

    subBox.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-amber-300 mr-1">參賽組別：</span>
          ${evCats.map((c) => `<button type="button" data-sc-st-cat="${c.catId}" class="px-3 py-1 rounded-lg font-bold ${S.liveCatFilter === c.catId ? 'bg-amber-400 text-slate-950 font-black' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}">${C.escapeHtml(c.name)}</button>`).join('')}
        </div>
        <button type="button" id="btnScToggleExcludeDnf" class="px-3 py-1.5 rounded-lg font-black text-xs whitespace-nowrap border transition cursor-pointer ${excludeDnf ? 'bg-amber-400 text-slate-950 border-amber-300 shadow' : 'bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700'}" title="切換各站點通過率是否排除已棄賽（DNF）人員">
          ${excludeDnf ? `✅ 已排除棄賽（${dnfCount} 人）` : `🚫 排除棄賽計算（目前含棄賽 ${dnfCount} 人）`}
        </button>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
        <div class="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div>
              <h3 class="font-black text-sm text-amber-300">📍 本組各站點通過人數</h3>
              ${hasCustomCatRoute ? `<div class="text-[10px] text-sky-300 mt-0.5 mono">應經順序：${C.escapeHtml(catRaceSts.map((s) => s.stationCode).join(' → '))}</div>` : ''}
            </div>
            <span class="text-slate-300 font-bold whitespace-nowrap">${excludeDnf ? `在場 ${sum.activeTotal} 人` : `全組 ${fullSum.activeTotal} 人`}${dnfCount > 0 ? ` <span class="text-rose-300">（棄賽 ${dnfCount}）</span>` : ''}</span>
          </div>
          <div class="space-y-2.5">
            ${funnelRows.map((fr) => `
              <div class="space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-bold text-slate-200">${C.escapeHtml(fr.title)}</span>
                  <span class="mono font-black ${fr.pct >= 100 ? 'text-emerald-300' : 'text-white'}">${fr.count} / ${sum.activeTotal} 人 <span class="text-slate-400 font-normal">(${fr.pct}%)</span></span>
                </div>
                <div class="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                  <div class="h-full ${fr.color} rounded-full" style="width:${Math.min(100, fr.pct)}%"></div>
                </div>
                <div class="text-[10px] text-slate-400">${C.escapeHtml(fr.sub)}</div>
              </div>`).join('')}
          </div>
        </div>

        <div class="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <h3 class="font-black text-sm text-amber-300">⏱️ 最新站點通過明細（${logs.length} 筆）</h3>
            <select id="scLiveStFilter" class="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 font-bold">
              <option value="all" ${S.liveStationFilter === 'all' ? 'selected' : ''}>全部本組站點 (${catRaceSts.length})</option>
              ${catRaceSts.map((s) => `<option value="${C.escapeHtml(String(s.stationCode).toUpperCase())}" ${S.liveStationFilter === String(s.stationCode).toUpperCase() ? 'selected' : ''}>${C.escapeHtml(s.stationCode)} ${C.escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="max-h-[420px] overflow-y-auto">
            <table class="w-full text-left table-fixed" style="table-layout:fixed">
              <thead class="bg-slate-800 text-slate-300 sticky top-0 text-[11px]">
                <tr>
                  <th class="px-1.5 sm:px-2 py-2" style="width:24%">時間</th>
                  <th class="px-1.5 sm:px-2 py-2" style="width:18%">站點</th>
                  <th class="px-1.5 sm:px-2 py-2" style="width:18%">號碼</th>
                  <th class="px-1.5 sm:px-2 py-2" style="width:40%">選手／備註</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800 text-xs">
                ${logs.slice(0, 120).map((l) => {
                  const p = partByBib.get(String(l.bibNumber || '').toUpperCase());
                  const dg = p && C.getParticipantDowngrade ? C.getParticipantDowngrade(p) : { isDowngraded: false };
                  const isDnfRow = p && isDnfPart(p);
                  const lapTxt = l.lapCount ? `第${l.lapCount}圈` : '';
                  return `
                    <tr class="hover:bg-slate-800/50 align-middle">
                      <td class="px-1.5 sm:px-2 py-2 mono text-emerald-400 font-bold text-[11px] sm:text-xs truncate">${C.escapeHtml(String(l.sensedTime || '').slice(11, 19) || l.sensedTime)}</td>
                      <td class="px-1.5 sm:px-2 py-2 mono font-black text-amber-300 text-[11px] sm:text-xs truncate">${C.escapeHtml(l.stationCode)}</td>
                      <td class="px-1.5 sm:px-2 py-2 mono font-black text-white text-[11px] sm:text-xs truncate">${C.escapeHtml(l.bibNumber)}</td>
                      <td class="px-1.5 sm:px-2 py-2 min-w-0">
                        <div class="font-bold text-white leading-tight truncate">${C.escapeHtml(p?.name || '-')}${isDnfRow ? ' <span class="px-1 py-0.5 rounded bg-rose-500/25 border border-rose-400/50 text-rose-200 text-[10px] font-black">DNF</span>' : ''}</div>
                        <div class="text-[10px] text-slate-400 leading-tight mt-0.5 truncate">${C.escapeHtml(p ? (catMap.get(p.catId) || '') : '')}${lapTxt ? ` · ${lapTxt}` : ''}${dg.isDowngraded ? ` · 原${C.escapeHtml(dg.fromCatName)}降組` : ''}</div>
                      </td>
                    </tr>`;
                }).join('') || '<tr><td colspan="4" class="p-8 text-center text-slate-500">本組尚無站點通過感應紀錄</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- 本組棄賽（DNF）人員完整明細 -->
      <div class="bg-slate-900 border ${dnfCount > 0 ? 'border-rose-500/50' : 'border-slate-800'} rounded-2xl p-4 space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 ${dnfCount > 0 ? 'border-b border-slate-800 pb-2' : ''}">
          <h3 class="font-black text-sm ${dnfCount > 0 ? 'text-rose-300' : 'text-emerald-300'}">${dnfCount > 0 ? `🛑 本組棄賽（DNF）人員明細（${dnfCount} 人）` : '✅ 本組目前無棄賽人員（0 人）'}</h3>
          ${dnfCount > 0 ? '<span class="text-[11px] text-slate-400">下列選手已標記棄賽，管制站無須再等候過站</span>' : ''}
        </div>
        ${dnfCount > 0 ? `
          <div class="sm:hidden divide-y divide-slate-800 max-h-[280px] overflow-y-auto">
            ${dnfRows.map((dr) => `
              <div class="py-2 space-y-1 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="mono font-black text-rose-300 shrink-0">${C.escapeHtml(dr.p.bibNumber || '-')}</span>
                    <span class="font-bold text-white truncate">${C.escapeHtml(dr.p.name || '-')}</span>
                  </div>
                  <span class="mono text-[11px] text-amber-300 shrink-0">${C.escapeHtml(dr.dnfAt ? (dr.dnfAt.length > 11 ? dr.dnfAt.slice(5, 16) : dr.dnfAt) : '-')}</span>
                </div>
                <div class="text-[11px] text-sky-300 mono">最後通過：${dr.lastStationCode ? `${C.escapeHtml(dr.lastStationCode)}${dr.lastStationTime ? ` (${C.escapeHtml(dr.lastStationTime)})` : ''}` : (dr.isCheckedIn ? '起點已報到' : '未報到')}</div>
                ${dr.dnfNote ? `<div class="text-[11px] text-slate-300 break-words">備註：${C.escapeHtml(dr.dnfNote)}</div>` : ''}
              </div>`).join('')}
          </div>
          <div class="hidden sm:block overflow-x-auto max-h-[280px]">
            <table class="w-full text-left">
              <thead class="bg-slate-800 text-slate-300 sticky top-0">
                <tr>
                  <th class="p-2 whitespace-nowrap">號碼布</th>
                  <th class="p-2 whitespace-nowrap">姓名</th>
                  <th class="p-2 whitespace-nowrap">最後通過站點</th>
                  <th class="p-2 whitespace-nowrap">棄賽通報時間</th>
                  <th class="p-2 min-w-[140px]">棄賽備註</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800">
                ${dnfRows.map((dr) => `
                  <tr class="hover:bg-slate-800/50">
                    <td class="p-2 mono font-black text-rose-300 whitespace-nowrap">${C.escapeHtml(dr.p.bibNumber || '-')}</td>
                    <td class="p-2 font-bold text-white whitespace-nowrap">${C.escapeHtml(dr.p.name || '-')}</td>
                    <td class="p-2 mono whitespace-nowrap text-sky-300">${dr.lastStationCode ? `${C.escapeHtml(dr.lastStationCode)}${dr.lastStationTime ? ` (${C.escapeHtml(dr.lastStationTime)})` : ''}` : (dr.isCheckedIn ? '起點已報到（尚未過站）' : '未報到')}</td>
                    <td class="p-2 mono whitespace-nowrap text-amber-300">${C.escapeHtml(dr.dnfAt ? (dr.dnfAt.length > 11 ? dr.dnfAt.slice(5, 19) : dr.dnfAt) : '-')}</td>
                    <td class="p-2 text-slate-300 break-words">${C.escapeHtml(dr.dnfNote || '—')}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>` : ''}
      </div>`;

    if ($('#btnScToggleExcludeDnf')) {
      $('#btnScToggleExcludeDnf').onclick = () => {
        S.liveExcludeDnf = !excludeDnf;
        renderLiveStationsSub(subBox, ev, A, evSts, data, evCats);
      };
    }
    $$('[data-sc-st-cat]').forEach((b) => {
      b.onclick = () => { S.liveCatFilter = b.dataset.scStCat; renderLiveStationsSub(subBox, ev, A, evSts, data, evCats); };
    });
    const sel = $('#scLiveStFilter');
    if (sel) sel.onchange = (e) => { S.liveStationFilter = e.target.value; renderLiveStationsSub(subBox, ev, A, evSts, data, evCats); };
  }

  function renderLiveRankingSub(App, subBox, ev, A, rows, evCats) {
    if (!S.liveCatFilter || !evCats.some((c) => c.catId === S.liveCatFilter)) {
      const topCat = C.pickHighestCategory ? C.pickHighestCategory(ev, evCats) : evCats[0];
      S.liveCatFilter = topCat?.catId || evCats[0]?.catId || '';
    }
    const drawTable = () => {
      const q = (S.liveSearch || '').trim().toUpperCase();
      const list = A.runners.filter((r) => {
        if (S.liveCatFilter && r.participant.catId !== S.liveCatFilter) return false;
        if (S.liveStageFilter !== 'all' && r.stage !== S.liveStageFilter) return false;
        if (!q) return true;
        return `${r.participant.bibNumber} ${r.participant.name} ${r.participant.groupName} ${r.category.name}`.toUpperCase().includes(q);
      }).sort((a, b) => {
        // 預設依即時動態名次（涵蓋已完賽＋進行中）升冪排序；無名次或降組不計置於其後
        const ra = (typeof a.liveCatRank === 'number' && a.liveCatRank > 0) ? a.liveCatRank : (a.isUnranked ? 900000 : 999999);
        const rb = (typeof b.liveCatRank === 'number' && b.liveCatRank > 0) ? b.liveCatRank : (b.isUnranked ? 900000 : 999999);
        if (ra !== rb) return ra - rb;
        if (b.totalDistanceKm !== a.totalDistanceKm) return b.totalDistanceKm - a.totalDistanceKm;
        if (a.elapsedSec !== null && b.elapsedSec !== null && a.elapsedSec !== b.elapsedSec) return a.elapsedSec - b.elapsedSec;
        return String(a.participant.bibNumber || '').localeCompare(String(b.participant.bibNumber || ''));
      });
      const badgeCls = {
        finished: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40',
        on_track: 'bg-sky-500/20 text-sky-300 border border-sky-500/40',
        checked_in: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40',
        paid_not_checked: 'bg-amber-500/20 text-amber-300 border border-amber-500/40',
        unpaid: 'bg-rose-500/20 text-rose-300 border border-rose-500/40',
        dnf: 'bg-orange-500/20 text-orange-300 border border-orange-500/40',
        cancelled: 'bg-slate-800 text-slate-400 border border-slate-700'
      };
      const stepDot = {
        done: 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300',
        active: 'bg-sky-500/25 border-sky-400 text-sky-200',
        pending: 'bg-slate-900 border-slate-700 text-slate-500',
        fail: 'bg-rose-500/20 border-rose-500/60 text-rose-300'
      };
      const statsEl = $('#scRankStats');
      if (statsEl) statsEl.textContent = `顯示 ${list.length} 位`;
      const tbody = $('#scRankBody');
      if (!tbody) return;

      const openRankRunnerDetailModal = (r) => {
        if (!r) return;
        let modal = document.getElementById('turScoreRunnerDetailModal');
        if (!modal) {
          modal = document.createElement('div');
          modal.id = 'turScoreRunnerDetailModal';
          modal.className = 'fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3 sm:p-4';
          document.body.appendChild(modal);
        }
        const chk = C.isCertEligible(ev, r.leaderboardRow);
        const dg = r.downgrade || r.leaderboardRow?.downgrade || (C.getParticipantDowngrade ? C.getParticipantDowngrade(r.participant) : { isDowngraded: false });
        const isUnranked = Boolean(r.stage === 'dnf' || r.isUnranked || r.leaderboardRow?.isUnranked);
        const dynCatRank = (typeof r.liveCatRank === 'number' && r.liveCatRank > 0)
          ? r.liveCatRank
          : ((typeof r.catRank === 'number' && r.catRank > 0) ? r.catRank : null);
        const dynOverallRank = (typeof r.liveOverallRank === 'number' && r.liveOverallRank > 0)
          ? r.liveOverallRank
          : ((typeof r.overallRank === 'number' && r.overallRank > 0) ? r.overallRank : null);
        const rankText = isUnranked
          ? '—'
          : (dynCatRank ? `${r.stage === 'on_track' ? '即時' : ''}組 #${dynCatRank}${dynOverallRank ? `（總 #${dynOverallRank}）` : ''}` : (dynOverallRank ? `總 #${dynOverallRank}` : '—'));
        const visibleSteps = (r.steps || []).filter((st) => !['REG', 'PAY'].includes(String(st.code || '').toUpperCase()));
        let splits = Array.isArray(r.leaderboardRow?.splitDetails) ? r.leaderboardRow.splitDetails : [];
        // 若 splitDetails 為空，回退掃描本場原始 timingLogs（含前導零相容與曾標記非本組之留存紀錄）
        if (!splits.length) {
          const normBib = (v) => { const s = String(v || '').trim().toUpperCase(); return /^\d+$/.test(s) ? String(Number(s)) : s; };
          const pBibU = String(r.participant.bibNumber || '').trim().toUpperCase();
          const pBibN = normBib(pBibU);
          const evIdU = String(ev.eventId || '').trim();
          const stNameByCode = new Map((App.State.stations || []).filter((s) => String(s.eventId || '').trim() === evIdU).map((s) => [String(s.stationCode || '').trim().toUpperCase(), s.name || s.stationCode]));
          const rawLogs = (App.State.timingLogs || [])
            .filter((l) => {
              if (!l || String(l.eventId || '').trim() !== evIdU) return false;
              const codeU = String(l.stationCode || '').trim().toUpperCase();
              if (!codeU || codeU === 'CHECKIN') return false;
              const lbU = String(l.bibNumber || '').trim().toUpperCase();
              return lbU === pBibU || (pBibN && normBib(lbU) === pBibN);
            })
            .sort((a, b) => String(a.sensedTime || '').localeCompare(String(b.sensedTime || '')));
          splits = rawLogs.map((l) => {
            const codeU = String(l.stationCode || '').trim().toUpperCase();
            return {
              code: codeU,
              name: `${stNameByCode.get(codeU) || codeU}${l.isValid === false ? ' (留存)' : ''}`,
              time: String(l.sensedTime || '').slice(11) || l.sensedTime || '-',
              cumSec: null,
              segSec: null,
              segPace: '--:--'
            };
          });
        }
        const rawPace = String(r.avgPace || '--:--').trim();
        const displayPace = rawPace.includes('/km') || rawPace === '--:--' ? rawPace : `${rawPace}/km`;
        const distText = r.totalDistanceKm > 0 ? `${C.formatDistanceKm(r.totalDistanceKm)} km${r.lapCount ? `（${r.lapCount} 圈）` : ''}` : '-';
        const timeText = r.elapsedSec !== null ? C.formatDuration(r.elapsedSec) : (r.lastStationTime ? `最新 ${r.lastStationTime}` : '--:--:--');

        const splitsHtml = splits.length
          ? `
            <!-- 手機版：免橫滑 2 列緊湊卡片（一次完整呈現站點、通過時間、累積時間、分段/配速） -->
            <div class="sm:hidden max-h-64 overflow-y-auto rounded-xl border border-slate-700 bg-slate-950/70 divide-y divide-slate-800 text-xs">
              ${splits.map((sp) => {
                const cumStr = sp.cumSec !== undefined && sp.cumSec !== null && isFinite(sp.cumSec)
                  ? C.formatDuration(sp.cumSec)
                  : (sp.cumTime || '-');
                const segStr = sp.segSec > 0 ? C.formatDuration(sp.segSec) : '-';
                const paceStr = sp.segPace && sp.segPace !== '--:--' ? (String(sp.segPace).includes('/km') ? sp.segPace : `${sp.segPace}/km`) : '';
                return `
                  <div class="px-2.5 py-2 space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <div class="min-w-0 truncate">
                        <span class="mono font-black text-amber-300 mr-1">${C.escapeHtml(sp.code || '')}</span>
                        <span class="text-slate-200 font-semibold">${C.escapeHtml(sp.name || '')}</span>
                      </div>
                      <span class="mono text-emerald-300 font-black shrink-0">${C.escapeHtml(sp.time || '-')}</span>
                    </div>
                    <div class="flex items-center justify-between gap-2 text-[11px] mono">
                      <span class="text-slate-400">累積 <b class="text-white">${C.escapeHtml(cumStr)}</b></span>
                      <span class="text-sky-300">分段 <b>${C.escapeHtml(segStr)}</b>${paceStr ? ` <span class="text-slate-400">(${C.escapeHtml(paceStr)})</span>` : ''}</span>
                    </div>
                  </div>`;
              }).join('')}
            </div>
            <!-- 桌機版：完整 4 欄寬表 -->
            <div class="hidden sm:block overflow-x-auto max-h-60 rounded-xl border border-slate-700">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-800 text-slate-300 sticky top-0">
                  <tr>
                    <th class="px-2.5 py-2 whitespace-nowrap">站點</th>
                    <th class="px-2.5 py-2 whitespace-nowrap">通過時間</th>
                    <th class="px-2.5 py-2 whitespace-nowrap text-right">累積時間</th>
                    <th class="px-2.5 py-2 whitespace-nowrap text-right">分段 / 配速</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800 mono">
                  ${splits.map((sp) => {
                    const cumStr = sp.cumSec !== undefined && sp.cumSec !== null && isFinite(sp.cumSec)
                      ? C.formatDuration(sp.cumSec)
                      : (sp.cumTime || '-');
                    const segStr = sp.segSec > 0 ? C.formatDuration(sp.segSec) : '-';
                    const paceStr = sp.segPace && sp.segPace !== '--:--' ? (String(sp.segPace).includes('/km') ? sp.segPace : `${sp.segPace}/km`) : '';
                    return `
                      <tr class="hover:bg-slate-800/50">
                        <td class="px-2.5 py-2 whitespace-nowrap font-bold text-amber-300">${C.escapeHtml(sp.code || '')} <span class="text-slate-200 font-semibold">${C.escapeHtml(sp.name || '')}</span></td>
                        <td class="px-2.5 py-2 whitespace-nowrap text-emerald-300 font-bold">${C.escapeHtml(sp.time || '-')}</td>
                        <td class="px-2.5 py-2 whitespace-nowrap text-right text-white font-bold">${C.escapeHtml(cumStr)}</td>
                        <td class="px-2.5 py-2 whitespace-nowrap text-right text-sky-300">${C.escapeHtml(segStr)}${paceStr ? ` <span class="text-slate-400">(${C.escapeHtml(paceStr)})</span>` : ''}</td>
                      </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>`
          : `<div class="flex flex-wrap items-center gap-1 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
              ${visibleSteps.map((st, idx) => `${idx > 0 ? '<span class="text-slate-600">→</span>' : ''}<span class="px-2 py-0.5 rounded border text-[11px] ${stepDot[st.state] || stepDot.pending}"><b>${C.escapeHtml(st.label)}</b> <span class="mono">${C.escapeHtml(st.detail)}</span></span>`).join('') || '<span class="text-slate-400">尚無晶片過站紀錄</span>'}
            </div>`;

        const extraTags = [
          r.isWarrior800 ? '<span class="px-2 py-0.5 rounded bg-amber-500/25 text-amber-300 text-[11px] font-bold">🏅 八百壯士</span>' : '',
          r.isOvertime ? `<span class="px-2 py-0.5 rounded bg-orange-500/25 border border-orange-400/50 text-orange-200 text-[11px] font-bold">⏰ ${ev.raceType === 'lap_timed' ? `含 ${r.overtimeCount || 0} 超時圈` : '逾關門時間'}</span>` : '',
          Array.isArray(r.missingStations) && r.missingStations.length ? `<span class="px-2 py-0.5 rounded bg-rose-500/25 border border-rose-400/50 text-rose-200 text-[11px] font-bold">⚠️ 漏過 ${C.escapeHtml(r.missingStations.join('、'))}</span>` : '',
          dg.isDowngraded ? `<span class="px-2 py-0.5 rounded ${dg.excludeFromRank ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40' : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'} text-[11px] font-bold">${dg.excludeFromRank ? '降組' : '賽前降組'}</span>` : ''
        ].filter(Boolean).join('');

        modal.innerHTML = `
          <div class="bg-slate-900 text-slate-100 border border-sky-500/50 rounded-2xl max-w-lg w-full p-4 sm:p-5 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <span class="px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 mono font-black text-sm">${C.escapeHtml(r.participant.bibNumber || '未配號')}</span>
                <h3 class="font-black text-base sm:text-lg text-white truncate">${C.escapeHtml(r.participant.name)}</h3>
                <span class="px-1.5 py-0.5 rounded bg-sky-900 text-sky-300 text-[11px] font-bold">${C.escapeHtml(r.participant.nationality || 'TWN')}</span>
              </div>
              <button type="button" data-srm-close class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-sm shrink-0">✕</button>
            </div>

            ${extraTags ? `<div class="flex flex-wrap gap-1.5">${extraTags}</div>` : ''}

            <div class="grid grid-cols-2 gap-2 text-xs">
              <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div class="text-[11px] text-slate-400">參賽組別</div>
                <div class="font-black text-amber-300 mt-0.5 truncate">${C.escapeHtml(r.category.name)}</div>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div class="text-[11px] text-slate-400">目前排名</div>
                <div class="font-black text-white mono mt-0.5">${C.escapeHtml(rankText)}</div>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div class="text-[11px] text-slate-400">目前狀態</div>
                <div class="font-black text-emerald-300 mt-0.5">${C.escapeHtml(r.stageLabel)}</div>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div class="text-[11px] text-slate-400">累積里程 / 均速</div>
                <div class="font-black text-sky-300 mono mt-0.5">${C.escapeHtml(distText)} · ${C.escapeHtml(displayPace)}</div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-black text-amber-300">📍 各站通過與分段紀錄（${splits.length} 站）</span>
                <span class="mono font-bold text-emerald-400">${C.escapeHtml(timeText)}</span>
              </div>
              ${splitsHtml}
            </div>

            <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
              ${chk.ok
                ? `<button type="button" data-srm-cert class="px-3.5 py-2 rounded-xl ${chk.certKind === 'dnf' ? 'bg-rose-500 hover:bg-rose-400 text-white' : (chk.certKind === 'downgrade' ? 'bg-purple-500 hover:bg-purple-400 text-white' : 'bg-amber-400 hover:bg-amber-300 text-slate-950')} font-black text-xs shadow">${chk.certKind === 'dnf' ? '🎖️ 棄賽鼓勵證書' : (chk.certKind === 'downgrade' ? '🏅 降組鼓勵證書' : '🏆 下載證書')}</button>`
                : ''}
              <button type="button" data-srm-close class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-xs">關閉</button>
            </div>
          </div>`;
        modal.classList.remove('hidden');

        const closeModal = () => {
          modal.classList.add('hidden');
          document.removeEventListener('keydown', onEsc);
        };
        const onEsc = (e) => { if (e.key === 'Escape') closeModal(); };
        document.addEventListener('keydown', onEsc);
        modal.onclick = (e) => { if (e.target === modal) closeModal(); };
        modal.querySelectorAll('[data-srm-close]').forEach((b) => { b.onclick = closeModal; });
        const certBtn = modal.querySelector('[data-srm-cert]');
        if (certBtn) {
          certBtn.onclick = () => {
            closeModal();
            const picked = rows.find((x) => x.participant.participantId === r.participant.participantId);
            if (picked) openCertFromRecord(App, picked, `EV::${ev.eventId}`);
          };
        }
      };

      const runnerByPid = new Map(list.map((x) => [x.participant.participantId, x]));
      tbody.innerHTML = list.map((r) => {
        // 進度一律從「報到」起算，僅摘要顯示最近一筆進度（不顯示報名／繳費與整串站點）
        const visibleSteps = (r.steps || []).filter((st) => !['REG', 'PAY'].includes(String(st.code || '').toUpperCase()));
        let latestStep = null;
        visibleSteps.forEach((st) => {
          if (st.state === 'done' || st.state === 'active') latestStep = st;
        });
        const shortTime = (t) => {
          const s = String(t || '').trim();
          return /^\d{2}:\d{2}:\d{2}$/.test(s) ? s.slice(0, 5) : s;
        };
        const latestProgressText = r.stage === 'dnf'
          ? (r.lastStationCode ? `${r.lastStationCode} 棄賽` : '已棄賽')
          : (r.stage === 'finished'
            ? `FINISH ${shortTime(r.lastStationTime)}`
            : (r.lastStationCode
              ? `${r.lastStationCode} ${shortTime(r.lastStationTime)}`
              : (latestStep ? `${latestStep.label}` : '未報到')));
        const isUnranked = Boolean(r.stage === 'dnf' || r.isUnranked || r.leaderboardRow?.isUnranked);
        const dynCatRank = (typeof r.liveCatRank === 'number' && r.liveCatRank > 0)
          ? r.liveCatRank
          : ((typeof r.catRank === 'number' && r.catRank > 0) ? r.catRank : null);
        const rankHtml = isUnranked
          ? '<span class="text-slate-500 mono font-bold">—</span>'
          : (dynCatRank
            ? `<span class="font-black mono ${r.stage === 'finished' ? 'text-amber-400' : 'text-sky-300'} text-xs sm:text-sm">${r.stage === 'on_track' ? '即時' : ''}#${dynCatRank}</span>`
            : '<span class="text-slate-500 mono text-[11px]">—</span>');
        const scoreLine1 = r.elapsedSec !== null ? C.formatDuration(r.elapsedSec) : (r.totalDistanceKm > 0 ? `${C.formatDistanceKm(r.totalDistanceKm)}K` : '--');
        const scoreLine2 = r.totalDistanceKm > 0 ? `${C.formatDistanceKm(r.totalDistanceKm)}K${r.lapCount ? `·${r.lapCount}圈` : ''}` : '';
        return `
          <tr class="hover:bg-slate-800/50 align-middle">
            <td class="px-1 sm:px-2.5 py-2 text-center mono">${rankHtml}</td>
            <td class="px-1 sm:px-2.5 py-2 min-w-0">
              <div class="flex items-center gap-1 min-w-0">
                <span class="px-1 py-0.5 rounded bg-slate-800 border border-amber-400/60 mono font-black text-amber-300 text-[10px] sm:text-[11px] shrink-0">${C.escapeHtml(r.participant.bibNumber || '-')}</span>
                <button type="button" data-sc-rank-detail="${C.escapeHtml(r.participant.participantId)}" class="text-left font-black text-xs sm:text-sm text-sky-300 hover:text-amber-300 underline decoration-sky-400/75 underline-offset-2 truncate cursor-pointer" title="點擊展開完整成績明細">${C.escapeHtml(r.participant.name)}</button>
              </div>
            </td>
            <td class="px-1 sm:px-2.5 py-2 min-w-0">
              <span class="inline-block max-w-full truncate px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold mono ${badgeCls[r.stage] || badgeCls.cancelled}">${C.escapeHtml(latestProgressText.trim())}</span>
            </td>
            <td class="px-1 sm:px-2.5 py-2 text-right mono">
              <div class="font-black text-emerald-400 text-[11px] sm:text-xs leading-tight whitespace-nowrap">${C.escapeHtml(scoreLine1)}</div>
              ${scoreLine2 && r.elapsedSec !== null ? `<div class="text-[10px] text-slate-400 leading-tight truncate">${C.escapeHtml(scoreLine2)}</div>` : ''}
            </td>
          </tr>`;
      }).join('') || '<tr><td colspan="4" class="p-8 text-center text-slate-500">無符合篩選條件之選手</td></tr>';

      $$('[data-sc-rank-detail]').forEach((b) => {
        b.onclick = () => {
          const picked = runnerByPid.get(b.dataset.scRankDetail);
          if (picked) openRankRunnerDetailModal(picked);
        };
      });
    };

    subBox.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-3 text-xs">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-amber-300 mr-1">參賽組別：</span>
          ${evCats.map((c) => `<button type="button" data-sc-cat="${c.catId}" class="px-3 py-1 rounded-lg font-bold ${S.liveCatFilter === c.catId ? 'bg-amber-400 text-slate-950 font-black' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}">${C.escapeHtml(c.name)}</button>`).join('')}
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <input id="scRankSearch" type="text" value="${C.escapeHtml(S.liveSearch)}" placeholder="🔎 搜尋號碼布 / 姓名 / 跑團" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-white w-full sm:w-56" />
            <select id="scRankStage" class="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-200 font-bold">
              <option value="all" ${S.liveStageFilter === 'all' ? 'selected' : ''}>全部狀態</option>
              <option value="finished" ${S.liveStageFilter === 'finished' ? 'selected' : ''}>🏁 已完賽</option>
              <option value="on_track" ${S.liveStageFilter === 'on_track' ? 'selected' : ''}>🏃 進行中</option>
              <option value="checked_in" ${S.liveStageFilter === 'checked_in' ? 'selected' : ''}>✅ 已報到</option>
              <option value="dnf" ${S.liveStageFilter === 'dnf' ? 'selected' : ''}>🛑 DNF</option>
            </select>
          </div>
          <span id="scRankStats" class="font-bold text-slate-300 mono"></span>
        </div>
      </div>

      <div class="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden text-xs">
        <div class="px-3 py-1.5 bg-slate-950/60 border-b border-slate-800 text-[11px] text-slate-400">
          💡 點選選手姓名可展開完整各站分段、均速與證書資訊
        </div>
        <table class="w-full text-left table-fixed" style="table-layout:fixed">
          <thead class="bg-slate-800 text-slate-200 text-[11px]">
            <tr>
              <th class="px-1 sm:px-2.5 py-2 whitespace-nowrap text-center" style="width:16%">名次</th>
              <th class="px-1 sm:px-2.5 py-2" style="width:36%">號碼 / 選手</th>
              <th class="px-1 sm:px-2.5 py-2 whitespace-nowrap" style="width:25%">最新進度</th>
              <th class="px-1 sm:px-2.5 py-2 whitespace-nowrap text-right" style="width:23%">成績</th>
            </tr>
          </thead>
          <tbody id="scRankBody" class="divide-y divide-slate-800"></tbody>
        </table>
      </div>`;

    $$('[data-sc-cat]').forEach((b) => {
      b.onclick = () => { S.liveCatFilter = b.dataset.scCat; renderLiveRankingSub(App, subBox, ev, A, rows, evCats); };
    });
    $('#scRankStage').onchange = (e) => { S.liveStageFilter = e.target.value; drawTable(); };
    C.bindFastInput($('#scRankSearch'), (e) => { S.liveSearch = e.target.value; drawTable(); }, 120);
    drawTable();
  }

  /* --------------------------------------------------------------------------
   * 歷年成績：年度 × 活動名稱 × 八百壯士 前端記憶體即時篩選（不重繪輸入框、不失焦）
   * -------------------------------------------------------------------------- */
  function formatMonthDayOnly(eventDate, year) {
    const raw = String(eventDate || '').trim();
    if (!raw) return '-';
    const m = raw.match(/^\d{4}[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (m) return `${C.pad2(Number(m[1]))}-${C.pad2(Number(m[2]))}`;
    if (year && raw.startsWith(String(year))) return raw.slice(String(year).length).replace(/^[\/\-]/, '') || raw;
    return raw;
  }

  function renderHistoryTab(App, box, all) {
    const currentYear = String(new Date().getFullYear());
    const years = [...new Set(all.map((r) => r.year).filter((y) => y && y !== '未知'))].sort((a, b) => String(b).localeCompare(String(a)));
    if (!S.hisYear) S.hisYear = 'ALL';
    if (S.hisYear !== 'ALL' && !years.includes(S.hisYear)) {
      S.hisYear = 'ALL';
      S.hisEvent = '';
    }

    const parseEventKey = (rawVal) => {
      const s = String(rawVal || '');
      if (s.startsWith('EVKEY::')) {
        const rest = s.slice('EVKEY::'.length);
        const sep = rest.indexOf('::');
        if (sep >= 0) return { year: rest.slice(0, sep), name: rest.slice(sep + 2) };
      }
      return { year: '', name: s };
    };

    const albumByEventName = new Map();
    (App.State.events || []).forEach((e) => {
      const key = String(e.nameZh || '').trim();
      const alb = C.getEventPhotoAlbum(e);
      if (key && alb.url && !albumByEventName.has(key)) albumByEventName.set(key, alb);
    });

    const isDraftDirty = () => {
      if (!S.hisApplied) return false;
      return (
        String(S.hisYear || 'ALL') !== String(S.hisApplied.year || 'ALL') ||
        String(S.hisEvent || '') !== String(S.hisApplied.event || '') ||
        String(S.hisSearch || '').trim() !== String(S.hisApplied.search || '').trim()
      );
    };

    box.innerHTML = `
      <div class="bg-slate-950 text-slate-100 rounded-2xl p-3 sm:p-5 space-y-3.5 shadow-lg border border-slate-800 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <h2 class="font-black text-base sm:text-lg text-white">📚 歷年成績查詢</h2>
        </div>

        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 items-center">
            <select id="scHisYearSel" class="lg:col-span-3 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-amber-300 font-bold">
              <option value="ALL" ${S.hisYear === 'ALL' ? 'selected' : ''}>📅 全年度</option>
              ${years.map((y) => `<option value="${y}" ${S.hisYear === y ? 'selected' : ''}>${y} 年度${y === currentYear ? '（當年度）' : ''}</option>`).join('')}
            </select>
            <select id="scHisEventSel" class="lg:col-span-4 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-200 font-bold"></select>
            <input id="scHisSearch" type="text" value="${C.escapeHtml(S.hisSearch)}" placeholder="🔎 姓名 / 號碼布 / 組別" class="lg:col-span-5 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-amber-400 focus:outline-none" />
          </div>
          <div class="flex flex-wrap items-center justify-end gap-2 pt-0.5">
            <span id="scHisDirtyHint" class="hidden text-[11px] font-bold text-amber-300 mr-auto">⚠️ 條件已變更，請按查詢</span>
            <button type="button" id="btnScHisReset" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold">↺ 清除</button>
            <button type="button" id="btnScHisQuery" class="px-5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black shadow transition">🔍 查詢</button>
          </div>
        </div>

        <div id="scHisEmptyPrompt" class="bg-slate-900/90 border border-dashed border-slate-700 rounded-2xl p-6 text-center space-y-2"></div>

        <div id="scHisResultWrap" class="hidden space-y-3 pb-12">
          <div id="scHisEventHeader" class="bg-gradient-to-r from-slate-900 via-slate-900 to-sky-950/60 border border-sky-500/35 rounded-2xl p-3 sm:p-4 space-y-2.5"></div>

          <div class="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <table class="w-full text-left table-fixed" style="table-layout:fixed">
              <thead id="scHisHead" class="bg-slate-800 text-slate-200 text-[11px]"></thead>
              <tbody id="scHisBody" class="divide-y divide-slate-800 text-xs"></tbody>
            </table>
          </div>
          <div id="scHisPager" class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 px-1"></div>
        </div>
      </div>`;

    const updateDirtyUi = () => {
      S.hisDirty = isDraftDirty();
      const hint = $('#scHisDirtyHint');
      const qBtn = $('#btnScHisQuery');
      if (hint) hint.classList.toggle('hidden', !S.hisDirty);
      if (qBtn) {
        qBtn.classList.toggle('ring-2', S.hisDirty);
        qBtn.classList.toggle('ring-amber-300', S.hisDirty);
      }
    };

    const syncEventDropdown = () => {
      const evSel = $('#scHisEventSel');
      if (!evSel) return;
      evSel.disabled = false;
      const isAllYear = !S.hisYear || S.hisYear === 'ALL';
      const scoped = isAllYear ? all : all.filter((h) => h.year === S.hisYear);
      const evMap = new Map();
      scoped.forEach((r) => {
        const nm = String(r.eventName || '').trim();
        if (!nm) return;
        const yr = r.year || '未知';
        const key = `EVKEY::${yr}::${nm}`;
        const dt = (r.eventDate && r.eventDate !== '-') ? r.eventDate : `${yr}-00-00`;
        if (!evMap.has(key) || dt > evMap.get(key).latestDate) {
          evMap.set(key, { key, year: yr, name: nm, latestDate: dt });
        }
      });
      const evItems = [...evMap.values()].sort((a, b) => {
        const yCmp = String(b.year).localeCompare(String(a.year));
        if (yCmp !== 0) return yCmp;
        const dCmp = String(b.latestDate).localeCompare(String(a.latestDate));
        if (dCmp !== 0) return dCmp;
        return a.name.localeCompare(b.name);
      });
      if (S.hisEvent && !evMap.has(S.hisEvent)) {
        // 相容只存純場次名或同場次名於該年度
        const byName = evItems.find((x) => x.name === parseEventKey(S.hisEvent).name);
        S.hisEvent = byName ? byName.key : '';
      }
      const firstLabel = isAllYear
        ? `🏁 全部場次（不限・共 ${evItems.length} 場）`
        : `🏁 ${S.hisYear} 年度全部場次（共 ${evItems.length} 場）`;
      evSel.innerHTML = `<option value="" ${!S.hisEvent ? 'selected' : ''}>${firstLabel}</option>` +
        evItems.map((it) => {
          const label = isAllYear ? `${it.year} · ${it.name}` : it.name;
          return `<option value="${C.escapeHtml(it.key)}" ${S.hisEvent === it.key ? 'selected' : ''}>${C.escapeHtml(label)}</option>`;
        }).join('');
    };

    const renderEmptyPrompt = (warnMsg = '') => {
      const emptyEl = $('#scHisEmptyPrompt');
      if (!emptyEl) return;
      emptyEl.innerHTML = `
        <div class="text-2xl">${warnMsg ? '⚠️' : '🔎'}</div>
        <div class="text-sm font-black ${warnMsg ? 'text-rose-300' : 'text-amber-300'}">${warnMsg ? C.escapeHtml(warnMsg) : '選擇年度、場次或輸入姓名後按「查詢」'}</div>`;
    };

    const executeSearch = (override = null) => {
      if (override && typeof override === 'object') {
        if (override.year !== undefined) S.hisYear = override.year;
        if (override.event !== undefined) S.hisEvent = override.event;
        if (override.search !== undefined) S.hisSearch = override.search;
        if (override.warriorOnly !== undefined) S.hisWarriorOnly = override.warriorOnly;
        if ($('#scHisYearSel')) $('#scHisYearSel').value = S.hisYear;
        syncEventDropdown();
        if ($('#scHisEventSel')) $('#scHisEventSel').value = S.hisEvent;
        if ($('#scHisSearch')) $('#scHisSearch').value = S.hisSearch;
        if ($('#scHisWarriorCb')) $('#scHisWarriorCb').checked = S.hisWarriorOnly;
        const lbl = $('#scHisWarriorLabel');
        if (lbl) lbl.className = `inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border ${S.hisWarriorOnly ? 'border-amber-400 text-amber-300' : 'border-slate-700 text-slate-200'} font-bold cursor-pointer`;
      } else {
        if ($('#scHisYearSel')) S.hisYear = $('#scHisYearSel').value || 'ALL';
        if ($('#scHisEventSel')) S.hisEvent = $('#scHisEventSel').value || '';
        if ($('#scHisSearch')) S.hisSearch = $('#scHisSearch').value || '';
        if ($('#scHisWarriorCb')) S.hisWarriorOnly = Boolean($('#scHisWarriorCb').checked);
      }

      const yearVal = S.hisYear || 'ALL';
      const evVal = S.hisEvent || '';
      const qVal = (S.hisSearch || '').trim();
      S.hisWarriorOnly = false;

      const hasCondition = (yearVal !== 'ALL') || Boolean(evVal) || Boolean(qVal);
      if (!hasCondition) {
        S.hisApplied = null;
        S.hisDirty = false;
        const emptyEl = $('#scHisEmptyPrompt');
        const wrapEl = $('#scHisResultWrap');
        if (emptyEl) emptyEl.classList.remove('hidden');
        if (wrapEl) wrapEl.classList.add('hidden');
        renderEmptyPrompt('請選擇年度、場次或輸入姓名後按「查詢」');
        updateDirtyUi();
        App.toast('⚠️ 請至少指定一項查詢條件', 'warn');
        try { $('#scHisSearch')?.focus(); } catch (_) {}
        return;
      }

      if (evVal && S.hisApplied && !S.hisApplied.event) {
        S.hisPrevApplied = { ...S.hisApplied };
      } else if (!evVal) {
        S.hisPrevApplied = null;
      }
      S.hisApplied = { year: yearVal, event: evVal, search: qVal, warriorOnly: false };
      S.hisPage = 1;
      updateDirtyUi();
      drawHistoryTable();
    };

    const drawHistoryTable = () => {
      const emptyEl = $('#scHisEmptyPrompt');
      const wrapEl = $('#scHisResultWrap');
      const applied = S.hisApplied;
      const ready = Boolean(applied);
      if (emptyEl) emptyEl.classList.toggle('hidden', ready);
      if (wrapEl) wrapEl.classList.toggle('hidden', !ready);
      if (!ready) {
        renderEmptyPrompt();
        return;
      }

      const evSpec = parseEventKey(applied.event);
      const tokens = (applied.search || '').trim().toUpperCase().split(/\s+/).filter(Boolean);

      const list = all.filter((h) => {
        if (applied.year && applied.year !== 'ALL' && h.year !== applied.year) return false;
        if (applied.event) {
          if (evSpec.year && h.year !== evSpec.year) return false;
          if (evSpec.name && String(h.eventName || '').trim() !== evSpec.name) return false;
        }
        if (applied.warriorOnly && !h.isWarrior800) return false;
        if (tokens.length) {
          const hay = `${h.name || ''} ${h.bibNumber || ''} ${h.categoryName || ''} ${h.eventName || ''} ${h.year || ''} ${h.eventDate || ''} ${h.remark || ''}`.toUpperCase();
          if (!tokens.every((tk) => hay.includes(tk))) return false;
        }
        return true;
      });

      const isSingleEventMode = Boolean(applied.event);

      // 統一排序：有效完賽（含賽前降組）依名次升冪，不計名次降組與棄賽嚴格置後
      const rankNum = (rec) => {
        if (!C.isFinishedStatus(rec.status)) return 999999;
        if (rec.isUnranked || rec.overallRank === '不計' || rec.catRank === '不計') return 999998;
        const n = Number(rec.overallRank);
        if (Number.isFinite(n) && n > 0) return n;
        const cn = Number(rec.catRank);
        return Number.isFinite(cn) && cn > 0 ? cn : 999997;
      };
      if (isSingleEventMode) {
        list.sort((a, b) => {
          const rCmp = rankNum(a) - rankNum(b);
          if (rCmp !== 0) return rCmp;
          return (a.elapsedSec || 9999999) - (b.elapsedSec || 9999999);
        });
      } else {
        list.sort((a, b) => {
          const da = (a.eventDate && a.eventDate !== '-') ? a.eventDate : `${a.year || '0000'}-00-00`;
          const db = (b.eventDate && b.eventDate !== '-') ? b.eventDate : `${b.year || '0000'}-00-00`;
          const dCmp = String(db).localeCompare(String(da));
          if (dCmp !== 0) return dCmp;
          const eCmp = String(a.eventName || '').localeCompare(String(b.eventName || ''));
          if (eCmp !== 0) return eCmp;
          const rCmp = rankNum(a) - rankNum(b);
          if (rCmp !== 0) return rCmp;
          return (a.elapsedSec || 9999999) - (b.elapsedSec || 9999999);
        });
      }

      // 累計里程：嚴格僅加總有效完賽選手之數值型 distanceKm（安全解析字串／空值，四捨五入至小數第 1 位）
      const parseKmSafe = C.parseNumericDistanceKm || ((v) => { const n = Number(v); return (isFinite(n) && n > 0) ? n : 0; });
      const totalKmRaw = list.reduce((s, x) => {
        if (!C.isFinishedStatus(x.status)) return s;
        return s + parseKmSafe(x.distanceKm);
      }, 0);
      const totalKmDisplay = Number(totalKmRaw.toFixed(1));
      const uniqRunners = new Set(list.map((x) => x.name)).size;
      const uniqEvents = new Set(list.map((x) => `${x.year}::${x.eventName}`)).size;

      // 統計符合的跑者姓名（供模糊姓名查詢時提供快選膠囊）
      const runnerCountMap = new Map();
      list.forEach((x) => {
        const nm = String(x.name || '').trim();
        if (!nm || nm === '-') return;
        runnerCountMap.set(nm, (runnerCountMap.get(nm) || 0) + 1);
      });
      const runnerCandidates = [...runnerCountMap.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

      const evHeader = $('#scHisEventHeader');
      if (evHeader) {
        if (isSingleEventMode) {
          const eventAllRows = all.filter((h) => (!evSpec.year || h.year === evSpec.year) && String(h.eventName || '').trim() === evSpec.name);
          const eventDates = [...new Set(eventAllRows.map((h) => (h.eventDate && h.eventDate !== '-') ? h.eventDate : '').filter(Boolean))].sort();
          const eventDateLabel = eventDates.length ? eventDates.join(' ～ ') : `${evSpec.year || applied.year} 年度`;
          const alb = albumByEventName.get(evSpec.name) || { url: '', label: '' };
          evHeader.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-800/80">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <button type="button" id="btnScHisBackToList" class="px-3 py-1 rounded-xl bg-slate-800 hover:bg-sky-600 border border-slate-600 hover:border-sky-400 text-sky-200 hover:text-white font-black text-xs whitespace-nowrap transition shadow-sm">← 返回活動列表</button>
                <span class="text-[11px] text-slate-400 truncate hidden sm:inline">歷年成績 / ${C.escapeHtml(evSpec.year || applied.year || '全年度')} / ${C.escapeHtml(evSpec.name)}</span>
              </div>
              ${alb.url
                ? `<a href="${C.escapeHtml(alb.url)}" target="_blank" rel="noopener noreferrer" title="${C.escapeHtml(alb.label || '開啟本場活動剪影相簿')}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-pink-500/25 hover:bg-pink-500/40 border border-pink-400/60 text-pink-200 font-black text-xs whitespace-nowrap shrink-0">📸 剪影</a>`
                : ''}
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="space-y-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 font-black mono text-[11px] whitespace-nowrap">📅 ${C.escapeHtml(eventDateLabel)}</span>
                  <h3 class="font-black text-sm sm:text-lg text-white leading-snug">${C.escapeHtml(evSpec.name)}</h3>
                  ${applied.search ? `<span class="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200 font-bold text-[11px]">🔎 ${C.escapeHtml(applied.search)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2 mono">
              <div class="p-2 rounded-xl bg-slate-950/90 border border-slate-800 whitespace-nowrap">選手明細：<b class="text-white text-sm">${list.length}</b> 筆（${uniqRunners}人）</div>
              <div class="p-2 rounded-xl bg-slate-950/90 border border-slate-800 whitespace-nowrap">累計里程：<b class="text-amber-400 text-sm">${totalKmDisplay.toLocaleString()} km</b></div>
            </div>`;
          const backBtn = $('#btnScHisBackToList');
          if (backBtn) {
            backBtn.onclick = () => {
              if (S.hisPrevApplied) {
                const prev = { ...S.hisPrevApplied };
                S.hisPrevApplied = null;
                executeSearch(prev);
              } else {
                S.hisEvent = '';
                if ($('#scHisEventSel')) $('#scHisEventSel').value = '';
                if ((S.hisYear && S.hisYear !== 'ALL') || (S.hisSearch || '').trim()) {
                  executeSearch({ event: '' });
                } else {
                  S.hisApplied = null;
                  S.hisDirty = false;
                  updateDirtyUi();
                  drawHistoryTable();
                }
              }
            };
          }
        } else {
          const condTags = [];
          condTags.push(applied.year === 'ALL' ? '📅 全年度' : `📅 ${applied.year} 年度`);
          if (applied.search) condTags.push(`🔎 ${applied.search}`);
          const singleRunnerName = (applied.search && runnerCandidates.length === 1) ? runnerCandidates[0][0] : '';
          const showRunnerPills = Boolean(applied.search && runnerCandidates.length >= 2 && runnerCandidates.length <= 12);

          evHeader.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="space-y-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="font-black text-sm sm:text-lg text-white leading-snug">
                    ${singleRunnerName ? `🏃 ${C.escapeHtml(singleRunnerName)} 歷年紀錄` : '📚 歷年成績查詢結果'}
                  </h3>
                  ${condTags.map((t) => `<span class="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-200 font-bold text-[11px] whitespace-nowrap">${C.escapeHtml(t)}</span>`).join('')}
                </div>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2 mono text-[11px] sm:text-xs">
              <div class="p-2 rounded-xl bg-slate-950/90 border border-slate-800 whitespace-nowrap">場次：<b class="text-sky-300 text-sm">${uniqEvents}</b></div>
              <div class="p-2 rounded-xl bg-slate-950/90 border border-slate-800 whitespace-nowrap">筆數：<b class="text-white text-sm">${list.length}</b></div>
              <div class="p-2 rounded-xl bg-slate-950/90 border border-slate-800 whitespace-nowrap">累計里程：<b class="text-amber-400 text-sm">${totalKmDisplay.toLocaleString()} km</b></div>
            </div>
            ${showRunnerPills ? `
              <div class="pt-1 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5">
                <span class="text-[11px] text-slate-400 font-bold mr-1">👤 鎖定跑者：</span>
                ${runnerCandidates.map(([nm, cnt]) => `<button type="button" data-sc-his-pick-runner="${C.escapeHtml(nm)}" class="px-2.5 py-1 rounded-full bg-slate-950 hover:bg-sky-600 border border-slate-700 hover:border-sky-400 text-slate-200 hover:text-white font-bold text-[11px] transition">${C.escapeHtml(nm)} <span class="text-amber-300 mono">(${cnt})</span></button>`).join('')}
              </div>` : ''}`;

          $$('[data-sc-his-pick-runner]').forEach((btn) => {
            btn.onclick = () => {
              const nm = btn.dataset.scHisPickRunner || '';
              if (nm) executeSearch({ search: nm });
            };
          });
        }
      }

      const thead = $('#scHisHead');
      if (thead) {
        thead.innerHTML = isSingleEventMode
          ? `<tr>
               <th class="px-1.5 sm:px-2.5 py-2 text-center" style="width:15%">名次</th>
               <th class="px-1.5 sm:px-2.5 py-2" style="width:37%">選手</th>
               <th class="px-1.5 sm:px-2.5 py-2" style="width:24%">組別</th>
               <th class="px-1.5 sm:px-2.5 py-2 text-center" style="width:24%">成績</th>
             </tr>`
          : `<tr>
               <th class="px-1.5 sm:px-2.5 py-2" style="width:42%">場次／選手</th>
               <th class="px-1.5 sm:px-2.5 py-2 text-center" style="width:14%">名次</th>
               <th class="px-1.5 sm:px-2.5 py-2" style="width:20%">組別</th>
               <th class="px-1.5 sm:px-2.5 py-2 text-center" style="width:24%">成績</th>
             </tr>`;
      }

      const pageSize = 50;
      const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      if (S.hisPage > totalPages) S.hisPage = totalPages;
      if (S.hisPage < 1) S.hisPage = 1;
      const startIdx = (S.hisPage - 1) * pageSize;
      const pageRows = list.slice(startIdx, startIdx + pageSize);

      const tbody = $('#scHisBody');
      if (!tbody) return;
      const fmtHistoryRank = (h) => {
        if (!C.isFinishedStatus(h.status) || h.isUnranked || h.catRank === '不計' || h.overallRank === '不計') {
          return '<span class="text-slate-500 font-bold">—</span>';
        }
        const ov = (h.overallRank !== undefined && h.overallRank !== null && h.overallRank !== '' && h.overallRank !== '-' && Number(h.overallRank) > 0) ? Number(h.overallRank) : null;
        const ct = (h.catRank !== undefined && h.catRank !== null && h.catRank !== '' && h.catRank !== '-' && Number(h.catRank) > 0) ? Number(h.catRank) : null;
        if (ov && ct) {
          return `<div class="font-black text-amber-400 leading-tight">#${ov}</div><div class="text-[10px] text-slate-400 leading-tight">組${ct}</div>`;
        }
        if (ov) return `<span class="font-black text-amber-400">#${ov}</span>`;
        if (ct) return `<span class="font-black text-amber-400">組${ct}</span>`;
        return '<span class="text-slate-500">—</span>';
      };

      const colSpan = 4;
      tbody.innerHTML = pageRows.map((h) => {
        const cleanTime = C.normalizeFinishTime(h.finishTime) || '-';
        const isDnfRec = !C.isFinishedStatus(h.status);
        const dg = h.downgrade || h.certRow?.downgrade || null;
        const dgBadge = (dg && dg.isDowngraded)
          ? `<span class="inline-block px-1 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-400/40 text-[10px] font-bold">${dg.downgradeType === 'pre_race' && !dg.excludeFromRank ? '賽前降組' : '降組'}</span>`
          : '';
        const dnfBadge = isDnfRec
          ? '<span class="inline-block px-1 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-400/40 text-[10px] font-bold">棄賽</span>'
          : '';
        const certBtnHtml = h.canCert
          ? `<button type="button" data-sc-his-cert="${C.escapeHtml(h.recordId)}" class="mt-1 px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] whitespace-nowrap">📄 證書</button>`
          : '';
        const rowEvName = String(h.eventName || '-').trim();
        const rowDate = (h.eventDate && h.eventDate !== '-') ? h.eventDate : (h.year || '-');
        const distLabel = parseKmSafe(h.distanceKm) > 0 ? `${C.formatDistanceKm(parseKmSafe(h.distanceKm))}k${h.lapCount ? `·${h.lapCount}圈` : ''}` : '';

        if (isSingleEventMode) {
          return `
            <tr class="hover:bg-slate-800/60 align-middle">
              <td class="px-1.5 sm:px-2.5 py-2 mono text-center">${fmtHistoryRank(h)}</td>
              <td class="px-1.5 sm:px-2.5 py-2 min-w-0">
                <div class="font-black text-white truncate">${C.escapeHtml(h.name)}</div>
                <div class="flex flex-wrap items-center gap-1 mt-0.5">
                  ${h.bibNumber && h.bibNumber !== '-' ? `<span class="text-[10px] mono text-slate-400">${C.escapeHtml(h.bibNumber)}</span>` : ''}
                  ${dnfBadge}${dgBadge}
                </div>
              </td>
              <td class="px-1.5 sm:px-2.5 py-2 min-w-0">
                <div class="text-slate-200 font-semibold truncate">${C.escapeHtml(h.categoryName)}</div>
                ${distLabel ? `<div class="text-[10px] mono text-amber-300/90">${distLabel}</div>` : ''}
              </td>
              <td class="px-1.5 sm:px-2.5 py-2 mono text-center">
                <div class="font-black ${isDnfRec ? 'text-rose-300 text-[11px]' : 'text-emerald-400 text-xs sm:text-sm'} leading-tight">${isDnfRec ? (distLabel || '棄賽') : C.escapeHtml(cleanTime)}</div>
                ${certBtnHtml}
              </td>
            </tr>`;
        }
        return `
          <tr class="hover:bg-slate-800/60 align-middle">
            <td class="px-1.5 sm:px-2.5 py-2 min-w-0">
              <div class="text-[10px] mono text-amber-300 font-bold leading-tight">${C.escapeHtml(rowDate)}</div>
              <button type="button" data-sc-his-open-ev="${C.escapeHtml(`EVKEY::${h.year || ''}::${rowEvName}`)}" class="block max-w-full text-left font-bold text-sky-300 hover:text-amber-300 hover:underline text-[11px] truncate leading-snug cursor-pointer" title="點此檢視本場完整成績">${C.escapeHtml(rowEvName)}</button>
              <div class="flex flex-wrap items-center gap-1 mt-0.5">
                <span class="font-black text-white text-xs">${C.escapeHtml(h.name)}</span>
                ${dnfBadge}${dgBadge}
              </div>
            </td>
            <td class="px-1.5 sm:px-2.5 py-2 mono text-center">${fmtHistoryRank(h)}</td>
            <td class="px-1.5 sm:px-2.5 py-2 min-w-0">
              <div class="text-slate-200 font-semibold text-[11px] truncate">${C.escapeHtml(h.categoryName)}</div>
              ${distLabel ? `<div class="text-[10px] mono text-amber-300/90">${distLabel}</div>` : ''}
            </td>
            <td class="px-1.5 sm:px-2.5 py-2 mono text-center">
              <div class="font-black ${isDnfRec ? 'text-rose-300 text-[11px]' : 'text-emerald-400 text-xs'} leading-tight">${isDnfRec ? (distLabel || '棄賽') : C.escapeHtml(cleanTime)}</div>
              ${certBtnHtml}
            </td>
          </tr>`;
      }).join('') || `<tr><td colspan="${colSpan}" class="p-8 text-center text-slate-500">查無符合條件之成績</td></tr>`;

      const pager = $('#scHisPager');
      if (pager) {
        const rangeTxt = list.length ? `每頁 50 筆 · 顯示第 ${startIdx + 1}–${startIdx + pageRows.length} 筆（共 ${list.length} 筆）` : '每頁 50 筆 · 共 0 筆';
        pager.innerHTML = `
          <div class="flex flex-wrap items-center gap-2">
            ${isSingleEventMode ? '<button type="button" id="btnScHisBackToListBottom" class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-sky-600 border border-slate-600 text-sky-200 hover:text-white font-black text-xs whitespace-nowrap">← 返回活動列表</button>' : ''}
            <span class="mono text-slate-400">${rangeTxt}</span>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" id="btnScHisPrev" ${S.hisPage <= 1 ? 'disabled' : ''} class="px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 font-bold disabled:opacity-40">◀ 上一頁</button>
            <span class="mono font-bold px-2 text-amber-300">第 ${S.hisPage} / ${totalPages} 頁</span>
            <button type="button" id="btnScHisNext" ${S.hisPage >= totalPages ? 'disabled' : ''} class="px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 font-bold disabled:opacity-40">下一頁 ▶</button>
          </div>`;
        const backBottom = $('#btnScHisBackToListBottom');
        if (backBottom) backBottom.onclick = () => { $('#btnScHisBackToList')?.click(); };
        const prevBtn = $('#btnScHisPrev');
        if (prevBtn) prevBtn.onclick = () => { if (S.hisPage > 1) { S.hisPage--; drawHistoryTable(); } };
        const nextBtn = $('#btnScHisNext');
        if (nextBtn) nextBtn.onclick = () => { if (S.hisPage < totalPages) { S.hisPage++; drawHistoryTable(); } };
      }

      $$('[data-sc-his-open-ev]').forEach((b) => {
        b.onclick = () => {
          const evKey = b.dataset.scHisOpenEv || '';
          if (evKey) {
            executeSearch({ event: evKey });
            setTimeout(() => {
              const hdr = $('#scHisEventHeader');
              if (hdr && hdr.scrollIntoView) hdr.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 60);
          }
        };
      });
      $$('[data-sc-his-cert]').forEach((b) => {
        b.onclick = () => {
          const rec = all.find((x) => x.recordId === b.dataset.scHisCert);
          if (!rec) return;
          const srcKey = rec.source === 'history' ? `HIS::${rec.eventDate}::${rec.eventName}` : (rec.certRow?.event?.eventId ? `EV::${rec.certRow.event.eventId}` : '');
          openCertFromRecord(App, rec.certRow, srcKey);
        };
      });
    };

    // 調整條件僅更新草稿與場次選項，待按「🔍 查詢」才正式查詢
    $('#scHisYearSel').onchange = (e) => {
      S.hisYear = e.target.value || 'ALL';
      syncEventDropdown();
      updateDirtyUi();
    };
    $('#scHisEventSel').onchange = (e) => {
      S.hisEvent = e.target.value || '';
      updateDirtyUi();
    };

    const searchInput = $('#scHisSearch');
    if (searchInput) {
      let composing = false;
      searchInput.addEventListener('compositionstart', () => { composing = true; });
      searchInput.addEventListener('compositionend', (e) => {
        composing = false;
        S.hisSearch = e.target.value;
        updateDirtyUi();
      });
      searchInput.addEventListener('input', (e) => {
        S.hisSearch = e.target.value;
        if (!composing) updateDirtyUi();
      });
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !composing && !e.isComposing) {
          e.preventDefault();
          executeSearch();
        }
      });
    }

    $('#btnScHisQuery').onclick = () => executeSearch();
    $('#btnScHisReset').onclick = () => {
      S.hisYear = 'ALL';
      S.hisEvent = '';
      S.hisSearch = '';
      S.hisWarriorOnly = false;
      S.hisApplied = null;
      S.hisDirty = false;
      S.hisPage = 1;
      if ($('#scHisYearSel')) $('#scHisYearSel').value = 'ALL';
      syncEventDropdown();
      if ($('#scHisEventSel')) $('#scHisEventSel').value = '';
      if ($('#scHisSearch')) $('#scHisSearch').value = '';
      if ($('#scHisWarriorCb')) $('#scHisWarriorCb').checked = false;
      const lbl = $('#scHisWarriorLabel');
      if (lbl) lbl.className = 'inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 font-bold cursor-pointer';
      updateDirtyUi();
      drawHistoryTable();
    };

    syncEventDropdown();
    updateDirtyUi();
    drawHistoryTable();
  }

  /* --------------------------------------------------------------------------
   * 八百壯士英雄榜：二合一篩選列（年度下拉＋姓名輸入）＋ 折疊明細
   * -------------------------------------------------------------------------- */
  function renderWarriorsTab(App, box, all) {
    const allW = all.filter((h) => h.isWarrior800 && h.canCert);
    const years = [...new Set(allW.map((w) => w.year).filter((y) => y && y !== '未知'))].sort((a, b) => String(b).localeCompare(String(a)));
    const curYearStr = String(new Date().getFullYear());
    const defaultYear = years.includes(curYearStr) ? curYearStr : (years[0] || 'all');
    if (!S.warHallYear || (S.warHallYear !== 'all' && years.length && !years.includes(S.warHallYear))) {
      S.warHallYear = defaultYear;
    }
    if (!S.warApplied) {
      S.warApplied = { year: S.warHallYear || 'all', event: S.warEvent || '', search: (S.warSearch || '').trim() };
    }

    const parseWarEventKey = (k) => {
      const s = String(k || '');
      if (!s) return { year: '', name: '' };
      if (s.startsWith('EVKEY::')) {
        const rest = s.slice(7);
        const sep = rest.indexOf('::');
        if (sep >= 0) return { year: rest.slice(0, sep), name: rest.slice(sep + 2) };
      }
      return { year: '', name: s };
    };

    const isWarDraftDirty = () => {
      if (!S.warApplied) return false;
      return (
        String(S.warHallYear || 'all') !== String(S.warApplied.year || 'all') ||
        String(S.warEvent || '') !== String(S.warApplied.event || '') ||
        String((S.warSearch || '').trim()) !== String(S.warApplied.search || '')
      );
    };

    box.innerHTML = `
      <div class="bg-slate-950 text-slate-100 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg border border-amber-500/30 text-xs">
        <div class="bg-gradient-to-r from-slate-900 via-amber-950/80 to-slate-900 p-4 sm:p-5 rounded-2xl border border-amber-500/40 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-lg sm:text-2xl font-black text-white tracking-wide">🏅 八百壯士英雄榜</h2>
            <div id="scWarSummary" class="mono text-[11px] sm:text-xs text-amber-200 font-bold"></div>
          </div>
          <!-- 比照歷年成績查詢：年度 × 場次（含全部場次） × 關鍵字 ＋ 清除 / 查詢鈕 -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-2">
            <select id="scWarYearSel" class="lg:col-span-3 bg-slate-950 border border-amber-400/50 rounded-xl px-3 py-2 text-amber-300 font-black mono">
              <option value="all" ${S.warHallYear === 'all' ? 'selected' : ''}>📅 全部年度（跨年累計）</option>
              ${years.map((y) => `<option value="${y}" ${S.warHallYear === y ? 'selected' : ''}>📅 ${y} 年度</option>`).join('')}
            </select>
            <select id="scWarEventSel" class="lg:col-span-4 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-200 font-bold"></select>
            <input id="scWarSearch" type="text" value="${C.escapeHtml(S.warSearch)}" placeholder="🔎 姓名 / 場次 / 組別" class="lg:col-span-5 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-amber-400 focus:outline-none" />
          </div>
          <div class="flex flex-wrap items-center justify-end gap-2 pt-0.5">
            <span id="scWarDirtyHint" class="hidden text-[11px] font-bold text-amber-300 mr-auto">⚠️ 條件已變更，請按查詢</span>
            <button type="button" id="btnScWarReset" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold">↺ 清除</button>
            <button type="button" id="btnScWarQuery" class="px-5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black shadow transition">🔍 查詢</button>
          </div>
        </div>
        <div id="scWarEventBar" class="hidden"></div>
        <div id="scWarList" class="space-y-2"></div>
      </div>`;

    const updateWarDirtyUi = () => {
      const dirty = isWarDraftDirty();
      const hint = $('#scWarDirtyHint');
      const qBtn = $('#btnScWarQuery');
      if (hint) hint.classList.toggle('hidden', !dirty);
      if (qBtn) {
        qBtn.classList.toggle('ring-2', dirty);
        qBtn.classList.toggle('ring-amber-300', dirty);
      }
    };

    const syncWarEventDropdown = () => {
      const evSel = $('#scWarEventSel');
      if (!evSel) return;
      const isAllYr = !S.warHallYear || S.warHallYear === 'all';
      const scoped = isAllYr ? allW : allW.filter((w) => w.year === S.warHallYear);
      const evMap = new Map();
      scoped.forEach((r) => {
        const nm = String(r.eventName || '').trim();
        if (!nm) return;
        const yr = r.year || '未知';
        const key = `EVKEY::${yr}::${nm}`;
        const dt = (r.eventDate && r.eventDate !== '-') ? r.eventDate : `${yr}-00-00`;
        if (!evMap.has(key) || dt > evMap.get(key).latestDate) {
          evMap.set(key, { key, year: yr, name: nm, latestDate: dt });
        }
      });
      const evItems = [...evMap.values()].sort((a, b) =>
        String(b.year).localeCompare(String(a.year)) ||
        String(b.latestDate).localeCompare(String(a.latestDate)) ||
        a.name.localeCompare(b.name)
      );
      if (S.warEvent && !evMap.has(S.warEvent)) {
        const byName = evItems.find((x) => x.name === parseWarEventKey(S.warEvent).name);
        S.warEvent = byName ? byName.key : '';
      }
      const firstLabel = isAllYr
        ? `🏁 全部場次（不限・共 ${evItems.length} 場）`
        : `🏁 ${S.warHallYear} 年度全部場次（共 ${evItems.length} 場）`;
      evSel.innerHTML = `<option value="" ${!S.warEvent ? 'selected' : ''}>${firstLabel}</option>` +
        evItems.map((it) => {
          const label = isAllYr ? `${it.year} · ${it.name}` : it.name;
          return `<option value="${C.escapeHtml(it.key)}" ${S.warEvent === it.key ? 'selected' : ''}>${C.escapeHtml(label)}</option>`;
        }).join('');
    };

    const executeWarSearch = (override = null) => {
      if (override && typeof override === 'object') {
        if (override.year !== undefined) S.warHallYear = override.year;
        if (override.event !== undefined) S.warEvent = override.event;
        if (override.search !== undefined) S.warSearch = override.search;
        if ($('#scWarYearSel')) $('#scWarYearSel').value = S.warHallYear;
        syncWarEventDropdown();
        if ($('#scWarEventSel')) $('#scWarEventSel').value = S.warEvent;
        if ($('#scWarSearch')) $('#scWarSearch').value = S.warSearch;
      } else {
        if ($('#scWarYearSel')) S.warHallYear = $('#scWarYearSel').value || 'all';
        if ($('#scWarEventSel')) S.warEvent = $('#scWarEventSel').value || '';
        if ($('#scWarSearch')) S.warSearch = $('#scWarSearch').value || '';
      }
      const nextEv = S.warEvent || '';
      if (nextEv && S.warApplied && !S.warApplied.event) {
        S.warPrevApplied = { ...S.warApplied };
      } else if (!nextEv) {
        S.warPrevApplied = null;
      }
      S.warApplied = { year: S.warHallYear || 'all', event: nextEv, search: (S.warSearch || '').trim() };
      updateWarDirtyUi();
      drawWarriorsList();
    };

    const drawWarriorsList = () => {
      const applied = S.warApplied || { year: S.warHallYear || 'all', event: S.warEvent || '', search: (S.warSearch || '').trim() };
      const q = (applied.search || '').trim().toUpperCase();
      const evSpec = parseWarEventKey(applied.event);
      const isSingleEvent = Boolean(applied.event);

      const scoped = allW.filter((w) => {
        if (applied.year && applied.year !== 'all' && w.year !== applied.year) return false;
        if (isSingleEvent) {
          if (evSpec.year && w.year !== evSpec.year) return false;
          if (evSpec.name && String(w.eventName || '').trim() !== evSpec.name) return false;
        }
        return true;
      });

      const rMap = new Map();
      scoped.forEach((w) => {
        const displayName = String(w.name || '').trim();
        const normName = displayName.replace(/[\s\u3000]+/g, '').toUpperCase();
        if (!normName) return;
        const key = `NM:${normName}`;
        if (!rMap.has(key)) rMap.set(key, { name: displayName, seen: new Set(), recs: [] });
        const bucket = rMap.get(key);
        const evDedupKey = `${String(w.eventDate || '').trim()}::${String(w.eventName || '').trim()}::${String(w.categoryName || '').trim()}`;
        if (bucket.seen.has(evDedupKey)) return;
        bucket.seen.add(evDedupKey);
        bucket.recs.push(w);
      });
      const extractRecSec = (rec) => {
        if (!rec) return null;
        const parsed = C.parseDurationToSec ? C.parseDurationToSec(rec.finishTime) : null;
        if (parsed !== null && Number.isFinite(parsed) && parsed >= 0) return parsed;
        const fallback = rec.certRow?.elapsedSec;
        if (fallback !== null && fallback !== undefined && fallback !== '' && Number.isFinite(Number(fallback)) && Number(fallback) >= 0) {
          return Math.round(Number(fallback));
        }
        return null;
      };

      const heroes = [...rMap.values()]
        .filter(({ name, recs }) => {
          if (!q) return true;
          if (name.toUpperCase().includes(q)) return true;
          return recs.some((w) => `${w.year} ${w.eventName} ${w.categoryName}`.toUpperCase().includes(q));
        })
        .map(({ name, recs }) => {
          const sortedRecs = recs.sort((a, b) => String(b.eventDate).localeCompare(String(a.eventDate)));
          const totalKm = Number(sortedRecs.reduce((s, r) => s + Number(r.distanceKm || 0), 0).toFixed(3));
          let sumSec = 0;
          let validTimeCount = 0;
          sortedRecs.forEach((r) => {
            const sec = extractRecSec(r);
            if (sec !== null) {
              sumSec += sec;
              validTimeCount++;
            }
          });
          const totalSec = validTimeCount > 0 ? sumSec : null;
          const hasFullTime = sortedRecs.length > 0 && validTimeCount === sortedRecs.length;
          return {
            name,
            stars: sortedRecs.length,
            totalKm,
            totalSec,
            validTimeCount,
            hasFullTime,
            totalTimeText: totalSec !== null ? C.formatDuration(totalSec) : '--:--:--',
            years: [...new Set(sortedRecs.map((r) => r.year))].sort().join(' / '),
            recs: sortedRecs
          };
        }).sort((a, b) => {
          if (b.totalKm !== a.totalKm) return b.totalKm - a.totalKm;
          if (a.hasFullTime !== b.hasFullTime) return a.hasFullTime ? -1 : 1;
          if (a.totalSec !== null && b.totalSec !== null && a.totalSec !== b.totalSec) {
            return a.totalSec - b.totalSec;
          }
          if ((a.totalSec !== null) !== (b.totalSec !== null)) return a.totalSec !== null ? -1 : 1;
          return b.stars - a.stars;
        });

      const totalEntries = heroes.reduce((s, h) => s + h.stars, 0);
      const sumKm = Number(heroes.reduce((s, h) => s + Number(h.totalKm || 0), 0).toFixed(3));
      const sumEl = $('#scWarSummary');
      if (sumEl) {
        sumEl.textContent = `${applied.year === 'all' ? '全部年度' : `${applied.year} 年度`}${isSingleEvent ? ` · ${evSpec.name}` : ''} · ${heroes.length} 位壯士（${totalEntries} 人次）｜累計 ${C.formatDistanceKm(sumKm)} km`;
      }

      const evBar = $('#scWarEventBar');
      if (evBar) {
        if (isSingleEvent) {
          evBar.classList.remove('hidden');
          evBar.innerHTML = `
            <div class="bg-slate-900 border border-sky-500/40 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <button type="button" id="btnScWarBackAll" class="px-3 py-1 rounded-xl bg-slate-800 hover:bg-sky-600 border border-slate-600 hover:border-sky-400 text-sky-200 hover:text-white font-black text-xs whitespace-nowrap transition">← 返回全部場次</button>
                <span class="font-black text-white text-xs sm:text-sm truncate">${C.escapeHtml(evSpec.name)}</span>
              </div>
              <span class="text-[11px] text-amber-300 mono font-bold">${heroes.length} 位完賽壯士</span>
            </div>`;
          const backBtn = $('#btnScWarBackAll');
          if (backBtn) {
            backBtn.onclick = () => {
              if (S.warPrevApplied) {
                const prev = { ...S.warPrevApplied };
                S.warPrevApplied = null;
                executeWarSearch(prev);
              } else {
                executeWarSearch({ event: '' });
              }
            };
          }
        } else {
          evBar.classList.add('hidden');
          evBar.innerHTML = '';
        }
      }

      const listEl = $('#scWarList');
      if (!listEl) return;
      listEl.innerHTML = heroes.map((sr, i) => `
        <details ${isSingleEvent ? 'open' : ''} class="group bg-slate-900 border border-amber-500/25 hover:border-amber-400/50 rounded-xl overflow-hidden transition">
          <summary class="cursor-pointer px-4 py-3 bg-slate-900 hover:bg-slate-800/80 flex flex-wrap items-center justify-between gap-2 select-none">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="mono font-black text-amber-400 text-sm w-8 shrink-0">#${i + 1}</span>
              <span class="font-black text-sm sm:text-base text-white truncate">${C.escapeHtml(sr.name)}</span>
              <span class="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 font-black text-[11px] whitespace-nowrap">${'★'.repeat(Math.min(5, sr.stars))} ${sr.stars} 場</span>
            </div>
            <div class="flex items-center gap-3 mono shrink-0">
              <span class="text-amber-300 font-black text-sm">${C.formatDistanceKm(sr.totalKm)} km</span>
              <span class="text-emerald-400 font-black text-sm" title="${sr.hasFullTime ? '累計總完賽時間' : '部分場次缺少時間紀錄'}">${C.escapeHtml(sr.totalTimeText)}</span>
              <span class="px-2.5 py-1 rounded-lg bg-slate-800 group-open:bg-amber-400 group-open:text-slate-950 text-amber-300 border border-amber-400/40 font-black text-[11px] flex items-center gap-1 transition">
                <span>明細</span>
                <span class="acc-arrow inline-block text-[10px]">▶</span>
              </span>
            </div>
          </summary>
          <div class="px-4 py-2.5 bg-slate-950/75 border-t border-slate-800 divide-y divide-slate-800/80">
            ${sr.recs.map((r) => `
              <div class="py-2 flex flex-wrap items-center justify-between gap-2">
                <div class="min-w-0">
                  <span class="mono text-amber-300 font-bold mr-2">${C.escapeHtml(r.eventDate)}</span>
                  <button type="button" data-sc-war-open-ev="${C.escapeHtml(`EVKEY::${r.year || ''}::${String(r.eventName || '').trim()}`)}" class="font-bold text-sky-300 hover:text-amber-300 hover:underline text-left cursor-pointer">${C.escapeHtml(r.eventName)}</button>
                  <span class="text-slate-400 ml-1">(${C.escapeHtml(r.categoryName)})</span>
                </div>
                <div class="flex items-center gap-3 mono shrink-0">
                  <span class="text-amber-400 font-bold">${C.formatDistanceKm(r.distanceKm)} km</span>
                  <span class="text-emerald-400 font-bold">${C.escapeHtml(C.normalizeFinishTime(r.finishTime) || '-')}</span>
                  ${r.canCert ? `<button type="button" data-sc-war-cert="${C.escapeHtml(r.recordId)}" class="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px]">🏆 證書</button>` : '<span class="text-slate-500 text-[10px]">⏳ 待結案</span>'}
                </div>
              </div>`).join('')}
          </div>
        </details>`).join('') || '<div class="p-8 text-center text-slate-500 bg-slate-900 rounded-2xl border border-slate-800">查無符合條件之八百壯士紀錄</div>';

      $$('[data-sc-war-open-ev]').forEach((b) => {
        b.onclick = () => {
          const evKey = b.dataset.scWarOpenEv || '';
          if (evKey) executeWarSearch({ event: evKey });
        };
      });
      $$('[data-sc-war-cert]').forEach((b) => {
        b.onclick = () => {
          const rec = all.find((x) => x.recordId === b.dataset.scWarCert);
          if (!rec) return;
          const srcKey = rec.source === 'history' ? `HIS::${rec.eventDate}::${rec.eventName}` : (rec.certRow?.event?.eventId ? `EV::${rec.certRow.event.eventId}` : '');
          openCertFromRecord(App, rec.certRow, srcKey);
        };
      });
    };

    $('#scWarYearSel').onchange = (e) => {
      S.warHallYear = e.target.value || 'all';
      syncWarEventDropdown();
      updateWarDirtyUi();
    };
    $('#scWarEventSel').onchange = (e) => {
      S.warEvent = e.target.value || '';
      updateWarDirtyUi();
    };
    const warSearchEl = $('#scWarSearch');
    if (warSearchEl) {
      let composing = false;
      warSearchEl.addEventListener('compositionstart', () => { composing = true; });
      warSearchEl.addEventListener('compositionend', (e) => {
        composing = false;
        S.warSearch = e.target.value;
        updateWarDirtyUi();
      });
      warSearchEl.addEventListener('input', (e) => {
        S.warSearch = e.target.value;
        if (!composing) updateWarDirtyUi();
      });
      warSearchEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !composing && !e.isComposing) {
          e.preventDefault();
          executeWarSearch();
        }
      });
    }
    $('#btnScWarQuery').onclick = () => executeWarSearch();
    $('#btnScWarReset').onclick = () => {
      S.warHallYear = 'all';
      S.warEvent = '';
      S.warSearch = '';
      S.warPrevApplied = null;
      executeWarSearch({ year: 'all', event: '', search: '' });
    };

    syncWarEventDropdown();
    updateWarDirtyUi();
    drawWarriorsList();
  }

  /* --------------------------------------------------------------------------
   * （四）完賽證書：獨立自助領證 ＋ 從成績列直達領證
   * -------------------------------------------------------------------------- */
  function getEffectivePhotoMode(evCfg) {
    const hasCustomLock = Boolean(evCfg?.customBgDataUrl || evCfg?.useFreeLayout || S.customBgImg);
    if (S.photoMode === 'fullbg') return 'fullbg';
    if (S.photoMode === 'frame') return 'frame';
    if (S.photoMode === 'split' && !hasCustomLock) return 'split';
    return hasCustomLock ? 'frame' : 'split';
  }

  function resetRunnerPhotoOpts(evCfg) {
    const isPort = (S.overrideOrient || evCfg?.orientation) === 'portrait';
    const hasCustomLock = Boolean(evCfg?.customBgDataUrl || evCfg?.useFreeLayout || S.customBgImg);
    S.photoMode = hasCustomLock ? 'frame' : 'split';
    S.photoDragTarget = 'box';
    S.photoSplitPos = isPort ? 'top' : 'right';
    S.photoBoxX = null;
    S.photoBoxY = null;
    S.photoBoxScale = 1;
    S.photoBoxAspect = isPort ? '1:1' : '3:4';
    S.photoFrame = 'rounded';
    S.photoZoom = 1;
    S.photoOffsetX = 0;
    S.photoOffsetY = 0;
    S.photoRotate = 0;
    S.fullBgTextPos = 'bottom';
    S.fullBgOverlay = 0.36;
    S.fullBgTheme = 'light';
    S.fullBgCard = true;
    S.quoteSize = 'md';
  }

  function drawCertNow(ev, opts = {}) {
    const cv = $('#scCertCanvas');
    if (!cv || !ev) return;
    const baseCfg = C.parseJsonSafe(ev.certConfigJson, C.defaultCertConfig());
    const isCustom = S.certMode === 'custom_runner';
    const useBuiltinOverride = Boolean(S.useBuiltinStyleOverride);
    const cfg = {
      ...baseCfg,
      certMode: S.certMode,
      orientation: S.overrideOrient || baseCfg.orientation || 'landscape',
      layoutId: S.overrideLayout || baseCfg.layoutId || 'classic',
      paletteId: S.overridePalette || baseCfg.paletteId || 'tur-gold',
      fontId: S.overrideFont || baseCfg.fontId || 'sans-modern',
      useFreeLayout: useBuiltinOverride ? false : Boolean(baseCfg.useFreeLayout)
    };
    const effPhotoMode = getEffectivePhotoMode(useBuiltinOverride ? { ...cfg, customBgDataUrl: '', useFreeLayout: false } : cfg);
    const targetEv = S.selectedRow?.event || ev;
    const elig = C.isCertEligible(targetEv, S.selectedRow);
    const canPrint = elig.ok;

    if ($('#btnScDlPng')) $('#btnScDlPng').disabled = !canPrint;
    if ($('#btnScDlPdf')) $('#btnScDlPdf').disabled = !canPrint;
    if ($('#scPhotoControls')) $('#scPhotoControls').classList.toggle('hidden', !(canPrint && isCustom && cfg.allowPublicPhotoQuote));
    const isFunNow = canPrint && (elig.certKind === 'dnf' || elig.certKind === 'downgrade');
    const curRowSig = `${S.selectedRow?.participant?.participantId || S.selectedRow?.participant?.bibNumber || S.selectedRow?.participant?.name || ''}:${elig.certKind}`;
    if (isFunNow && (S.funCertRowKey !== curRowSig || !S.funCertQuote)) {
      S.funCertRowKey = curRowSig;
      S.funCertQuote = C.pickFunCertQuote ? C.pickFunCertQuote(elig.certKind, '', curRowSig) : '';
    }
    if ($('#btnScFunQuoteReroll')) $('#btnScFunQuoteReroll').classList.toggle('hidden', !isFunNow);
    if ($('#scCertHint')) {
      const modeLabel = effPhotoMode === 'fullbg' ? '全版照片底圖' : (effPhotoMode === 'frame' ? '自由相框' : '圖文並排');
      const certTitleTag = elig.certKind === 'dnf'
        ? '🎖️ 棄賽鼓勵紀念證書（含「殘念」紀念印章）'
        : (elig.certKind === 'downgrade'
          ? '🏅 策略降組鼓勵完成證書（含降組官章）'
          : (isCustom ? `📸 客製化證書（${modeLabel}）` : '🏛️ 官方證書'));
      $('#scCertHint').textContent = canPrint
        ? `${certTitleTag} · ${cfg.orientation === 'portrait' ? 'A4 直式' : 'A4 橫式'} · ${S.selectedRow?.participant?.name || ''}`
        : `🔒 ${elig.reason}`;
    }

    if (!canPrint) {
      cv.width = 1200; cv.height = 500;
      const g = cv.getContext('2d');
      g.fillStyle = '#0f172a'; g.fillRect(0, 0, cv.width, cv.height);
      g.strokeStyle = '#f59e0b'; g.lineWidth = 4; g.strokeRect(24, 24, cv.width - 48, cv.height - 48);
      g.fillStyle = '#fbbf24'; g.textAlign = 'center'; g.font = '900 34px "Noto Sans TC", sans-serif';
      g.fillText('🔒 請選擇已結案之完賽選手', cv.width / 2, 220);
      g.fillStyle = '#cbd5e1'; g.font = '600 22px "Noto Sans TC", sans-serif';
      g.fillText(elig.reason || '須符合「已完賽＋活動已結案＋具正式成績」', cv.width / 2, 280);
      return;
    }

    const showGuide = Boolean(!opts.forExport && isCustom && cfg.allowPublicPhotoQuote && (effPhotoMode === 'frame' || (effPhotoMode === 'fullbg' && S.photoImg)));
    const renderOpts = {
      certMode: S.certMode,
      customBgImg: useBuiltinOverride ? null : S.customBgImg,
      photoImg: isCustom ? S.photoImg : null,
      showPhotoPlaceholder: isCustom && cfg.allowPublicPhotoQuote,
      photoMode: effPhotoMode,
      photoDragTarget: S.photoDragTarget,
      photoSplitPos: S.photoSplitPos,
      photoBoxX: S.photoBoxX,
      photoBoxY: S.photoBoxY,
      photoBoxScale: S.photoBoxScale,
      photoBoxAspect: S.photoBoxAspect,
      photoRotate: S.photoRotate,
      photoFrame: S.photoFrame,
      photoZoom: S.photoZoom,
      photoOffsetX: S.photoOffsetX,
      photoOffsetY: S.photoOffsetY,
      fullBgTextPos: S.fullBgTextPos,
      fullBgOverlay: S.fullBgOverlay,
      fullBgTheme: S.fullBgTheme,
      fullBgCard: S.fullBgCard,
      quoteSize: S.quoteSize,
      showPhotoGuide: showGuide,
      quote: isCustom ? S.quote : '',
      funQuote: isFunNow ? S.funCertQuote : ''
    };
    try {
      C.renderCertificateCanvas(cv, S.selectedRow, cfg, renderOpts);
      if (document.fonts && document.fonts.ready && !cv._turFontsRedrawn) {
        cv._turFontsRedrawn = true;
        document.fonts.ready.then(() => {
          if (cv.isConnected && S.selectedRow) {
            try { C.renderCertificateCanvas(cv, S.selectedRow, cfg, renderOpts); } catch (_) {}
          }
        }).catch(() => {});
      }
    } catch (err) {
      console.error('[TurScores] renderCertificateCanvas failed, falling back to builtin:', err);
      try {
        C.renderCertificateCanvas(cv, S.selectedRow, { ...cfg, customBgDataUrl: '', useFreeLayout: false }, { ...renderOpts, customBgImg: null });
      } catch (_) {}
    }
  }

  function renderCertTab(App, box, data, unifiedHistory = []) {
    C.ensureCertFonts();

    const extractYear = (dateStr, evName = '') => {
      const m1 = String(dateStr || '').trim().match(/((?:19|20)\d{2})/);
      if (m1) return m1[1];
      const m2 = String(evName || '').match(/((?:19|20)\d{2})/);
      return m2 ? m2[1] : '其他';
    };

    // 僅列出「當年度已結案」與「歷年已結案」活動，嚴格過濾隱藏進行中／未結案活動
    const liveSources = [...(data.events || [])]
      .filter((e) => e && String(e.status || '').toLowerCase() === 'finished')
      .sort((a, b) => String(b.raceStart || b.eventDate || '').localeCompare(String(a.raceStart || a.eventDate || '')))
      .map((e) => {
        const dStr = String(e.raceStart || e.eventDate || '').slice(0, 10);
        const year = extractYear(dStr, e.nameZh);
        return {
          key: `EV::${e.eventId}`,
          kind: 'live',
          year,
          dateStr: dStr,
          event: e,
          label: `[已結案] ${e.nameZh}`
        };
      });

    const hisMap = new Map();
    (unifiedHistory || []).filter((h) => h.source === 'history' && h.canCert && h.certRow).forEach((h) => {
      const k = `HIS::${h.eventDate}::${h.eventName}`;
      if (!hisMap.has(k)) {
        const year = extractYear(h.eventDate || h.year, h.eventName);
        hisMap.set(k, {
          key: k,
          kind: 'history',
          year,
          dateStr: String(h.eventDate || ''),
          event: h.certRow.event,
          label: `[歷年] ${h.eventName}`,
          rows: []
        });
      }
      hisMap.get(k).rows.push(h.certRow);
    });
    const hisSources = [...hisMap.values()].sort((a, b) => String(b.dateStr || '').localeCompare(String(a.dateStr || '')));
    const allSources = [...liveSources, ...hisSources];

    if (!allSources.length) {
      if (App.State._historyLazyLoading) {
        box.innerHTML = '<div class="bg-slate-900 text-sky-200 p-10 rounded-2xl text-center text-sm font-bold">⏳ 正在同步歷年賽事與完賽證書場次，請稍候…</div>';
      } else {
        box.innerHTML = '<div class="bg-slate-900 text-slate-300 p-10 rounded-2xl text-center">尚無已結案或歷年可列印證書之活動。</div>';
      }
      return;
    }

    // 彙整所有年度（由新到舊）
    const yearList = [...new Set(allSources.map((s) => s.year).filter(Boolean))].sort((a, b) => {
      if (a === '其他') return 1;
      if (b === '其他') return -1;
      return String(b).localeCompare(String(a));
    });
    const curYearStr = String(new Date().getFullYear());
    if (!S.certYear || (S.certYear !== 'ALL' && !yearList.includes(S.certYear))) {
      S.certYear = yearList.includes(curYearStr) ? curYearStr : (yearList[0] || 'ALL');
    }
    // 若由「歷年成績 / 八百壯士」點選指定場次進入，確保該場次所在年度被選中
    if (S.certSourceKey) {
      const targeted = allSources.find((src) => src.key === S.certSourceKey);
      if (targeted && S.certYear !== 'ALL' && targeted.year !== S.certYear) {
        S.certYear = targeted.year;
      }
    }
    const yearFilteredSources = S.certYear === 'ALL'
      ? allSources
      : allSources.filter((s) => s.year === S.certYear);

    // 決定目前顯示的場次來源：允許 S.certSourceKey === ''（🏁 全部場次）一次列出跨場所有案件
    const getSourceRows = (src) => {
      if (!src) return [];
      if (src.kind === 'history') return src.rows || [];
      if (!src._cachedRows) {
        const rows = C.computeLeaderboard({
          event: src.event, categories: data.categories, stations: data.stations,
          participants: data.participants, timingLogs: data.timingLogs
        });
        src._cachedRows = rows.filter((r) => C.isCertEligible(src.event, r).ok).map((r) => ({ ...r, event: r.event || src.event }));
      }
      return src._cachedRows;
    };

    let activeSrc = null;
    if (S.certSourceKey) {
      activeSrc = yearFilteredSources.find((src) => src.key === S.certSourceKey)
        || allSources.find((src) => src.key === S.certSourceKey)
        || null;
    } else if (S.selectedIsExternalCert && S.selectedRow?.event && !S.certApplied) {
      const evObj = S.selectedRow.event;
      const dStr = String(evObj.raceStart || '').slice(0, 10) || '-';
      activeSrc = yearFilteredSources.find((src) => src.key === `HIS::${dStr}::${evObj.nameZh}`)
        || yearFilteredSources.find((src) => src.kind === 'history' && src.event?.nameZh === evObj.nameZh)
        || yearFilteredSources.find((src) => src.key === `EV::${evObj.eventId}`)
        || null;
      if (activeSrc) S.certSourceKey = activeSrc.key;
    }

    const isAllCertEvents = !activeSrc;
    if (activeSrc && activeSrc.kind === 'live') S.activeEventId = activeSrc.event.eventId;

    let eligAll = [];
    if (isAllCertEvents) {
      yearFilteredSources.forEach((src) => {
        const sRows = getSourceRows(src);
        sRows.forEach((r) => {
          eligAll.push(r.event ? r : { ...r, event: src.event });
        });
      });
    } else {
      eligAll = getSourceRows(activeSrc);
    }

    const rowKey = (r) => {
      const evId = r?.event?.eventId || r?.event?.nameZh || '';
      const evDt = String(r?.event?.raceStart || r?.event?.eventDate || '').slice(0, 10);
      return `${evId}::${evDt}::${String(r?.participant?.participantId || `${r?.participant?.bibNumber || ''}_${r?.participant?.name || ''}`)}`;
    };
    if (!S.selectedRow || (!S.selectedIsExternalCert && !eligAll.some((x) => rowKey(x) === rowKey(S.selectedRow)))) {
      S.selectedRow = eligAll[0] || null;
    }
    const ev = S.selectedRow?.event || activeSrc?.event || yearFilteredSources[0]?.event || allSources[0]?.event;
    const curCertSig = `${ev?.eventId || ''}::${ev?.certConfigJson || ''}`;
    if (!S.overrideLayout || S._loadedCertSig !== curCertSig) loadCertConfigForEvent(ev);
    const evCertCfg = C.parseJsonSafe(ev?.certConfigJson, C.defaultCertConfig());
    const hasOrganizerCustomBg = Boolean(evCertCfg.customBgDataUrl);
    const lockStylePreset = Boolean(hasOrganizerCustomBg && !S.useBuiltinStyleOverride);

    const isCustom = S.certMode === 'custom_runner';
    const effPhotoMode = getEffectivePhotoMode(S.useBuiltinStyleOverride ? { ...evCertCfg, customBgDataUrl: '', useFreeLayout: false } : evCertCfg);
    const isPortNow = (S.overrideOrient || evCertCfg.orientation) === 'portrait';
    const pillCls = (act) => act
      ? 'px-2.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black border border-amber-300 shadow-sm'
      : 'px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold border border-slate-700';
    const subPillCls = (act) => act
      ? 'px-2 py-1 rounded-md bg-sky-500 text-slate-950 font-black'
      : 'px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold';

    box.innerHTML = `
      <div class="bg-slate-950 text-slate-100 rounded-2xl p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 shadow-lg border border-slate-800 text-xs">
        <div class="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <div class="font-black text-sm text-amber-400">🔍 選擇年度與已結案活動</div>
          ${App.State._historyLazyLoading ? '<div class="px-2.5 py-1.5 rounded-lg bg-sky-950/80 border border-sky-500/40 text-sky-200 text-[11px] font-bold">⏳ 正在背景載入更多歷年場次…</div>' : ''}
          <div class="grid grid-cols-12 gap-2">
            <select id="scCertYearSel" class="col-span-5 bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-sky-300 font-black">
              <option value="ALL" ${S.certYear === 'ALL' ? 'selected' : ''}>全部年度 (${allSources.length})</option>
              ${yearList.map((yr) => {
                const cnt = allSources.filter((s) => s.year === yr).length;
                return `<option value="${C.escapeHtml(yr)}" ${S.certYear === yr ? 'selected' : ''}>${C.escapeHtml(yr)} 年 (${cnt})</option>`;
              }).join('')}
            </select>
            <select id="scCertEvSel" class="col-span-7 bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-amber-300 font-bold">
              <option value="" ${!S.certSourceKey ? 'selected' : ''}>🏁 全部場次（不限・共 ${yearFilteredSources.length} 場）</option>
              ${yearFilteredSources.map((src) => `<option value="${C.escapeHtml(src.key)}" ${src.key === S.certSourceKey ? 'selected' : ''}>${C.escapeHtml(src.label)}</option>`).join('')}
            </select>
          </div>
          <input id="scCertSearch" type="text" value="${C.escapeHtml(S.certSearch)}" placeholder="🔎 搜尋姓名 / 號碼布 / 組別 / 活動名" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-amber-400 focus:outline-none" />
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span id="scCertCountHint" class="text-[11px] text-slate-400 mono"></span>
            <div class="flex items-center gap-1.5 ml-auto">
              <button type="button" id="btnScCertReset" class="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold">↺ 清除</button>
              <button type="button" id="btnScCertQuery" class="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black shadow">🔍 查詢</button>
            </div>
          </div>
          <div class="tur-cert-row-grid items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-800/90 text-[11px] font-bold text-slate-300">
            <span class="text-center">名次</span>
            <span>選手 / 組別</span>
            <span class="text-center">成績</span>
          </div>
          <div id="scCertRunnerList" class="divide-y divide-slate-800 max-h-[420px] overflow-y-auto"></div>
        </div>

        <div id="scCertPreviewSection" class="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3.5 scroll-mt-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                ${S.certReturnSubTab && S.certReturnSubTab !== 'cert' ? (() => {
                  const lblMap = { history: '← 返回歷年成績', warriors: '← 返回八百壯士', live: '← 返回即時賽事' };
                  return `<button type="button" id="btnScCertBackOrigin" class="px-3 py-1 rounded-xl bg-slate-800 hover:bg-sky-600 border border-slate-600 hover:border-sky-400 text-sky-200 hover:text-white font-black text-xs whitespace-nowrap transition">${lblMap[S.certReturnSubTab] || '← 返回原列表'}</button>`;
                })() : ''}
                <h2 class="font-black text-base text-white">🏆 完賽／鼓勵完成證書下載</h2>
                <button type="button" id="btnScFunQuoteReroll" class="hidden px-2.5 py-1 rounded-lg bg-gradient-to-r from-rose-500 to-amber-500 hover:opacity-90 text-white font-black text-[11px] shadow">✨ 換一句鼓勵語錄</button>
                ${(() => {
                  const matchedEv = (data.events || []).find((e) => e.eventId === ev?.eventId || (ev?.nameZh && String(e.nameZh).trim() === String(ev.nameZh).trim())) || ev;
                  const alb = C.getEventPhotoAlbum ? C.getEventPhotoAlbum(matchedEv) : { url: '', label: '' };
                  return alb.url
                    ? `<a href="${C.escapeHtml(alb.url)}" target="_blank" rel="noopener noreferrer" title="${C.escapeHtml(alb.label || '開啟活動剪影相簿')}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-pink-500/25 hover:bg-pink-500/40 border border-pink-400/60 text-pink-200 font-black text-xs whitespace-nowrap">📸 活動剪影</a>`
                    : '';
                })()}
              </div>
              <p id="scCertHint" class="text-[11px] text-slate-400 mt-0.5"></p>
            </div>
            <div class="flex gap-2">
              <button type="button" id="btnScDlPng" class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black">⬇️ PNG</button>
              <button type="button" id="btnScDlPdf" class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black">📄 PDF</button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <button type="button" id="btnScModeOff" class="p-2.5 rounded-xl border-2 text-left font-bold ${!isCustom ? 'border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-700 bg-slate-950 text-slate-300'}">🏛️ 官方證書</button>
            <button type="button" id="btnScModeCus" class="p-2.5 rounded-xl border-2 text-left font-bold ${isCustom ? 'border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-700 bg-slate-950 text-slate-300'}">📸 客製化照片證書</button>
          </div>

          <div class="bg-slate-950 p-2 rounded-xl border border-slate-800 flex items-center justify-center">
            <canvas id="scCertCanvas" style="touch-action:none;" class="max-w-full max-h-[480px] w-auto h-auto rounded-lg shadow-xl cursor-grab"></canvas>
          </div>

          <div class="bg-slate-950/70 p-3 rounded-xl border border-slate-800 space-y-2">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <select id="scOrient" class="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white cursor-pointer">
                <option value="landscape" ${S.overrideOrient === 'landscape' ? 'selected' : ''}>A4 橫式</option>
                <option value="portrait" ${S.overrideOrient === 'portrait' ? 'selected' : ''}>A4 直式</option>
              </select>
              <select id="scLayout" class="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white cursor-pointer">
                ${hasOrganizerCustomBg ? `<option value="__org_custom__" ${!S.useBuiltinStyleOverride ? 'selected' : ''}>🖼️ 活動自訂底圖</option>` : ''}
                ${C.CERT_LAYOUTS.map((l) => `<option value="${l.id}" ${(S.useBuiltinStyleOverride || !hasOrganizerCustomBg) && l.id === S.overrideLayout ? 'selected' : ''}>${l.name}</option>`).join('')}
              </select>
              <select id="scPalette" class="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white cursor-pointer">
                ${hasOrganizerCustomBg ? `<option value="__org_custom__" ${!S.useBuiltinStyleOverride ? 'selected' : ''}>🖼️ 活動自訂底圖</option>` : ''}
                ${C.CERT_PALETTES.map((p) => `<option value="${p.id}" ${(S.useBuiltinStyleOverride || !hasOrganizerCustomBg) && p.id === S.overridePalette ? 'selected' : ''}>${p.name}</option>`).join('')}
              </select>
              <select id="scFont" class="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white cursor-pointer">
                ${C.CERT_FONTS.map((f) => `<option value="${f.id}" ${f.id === S.overrideFont ? 'selected' : ''}>${f.name}</option>`).join('')}
              </select>
            </div>
            ${hasOrganizerCustomBg ? `
              <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-300">
                <span>${S.useBuiltinStyleOverride ? '🎨 目前預覽：內建樣式與底圖' : '🖼️ 目前預覽：活動主辦自訂底圖（直接點選上方樣式／底圖即可切換為內建風格）'}</span>
                ${S.useBuiltinStyleOverride ? '<button type="button" id="btnScUseOrgBg" class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black">🖼️ 切回活動原底圖</button>' : ''}
              </div>` : ''}
          </div>

          <div id="scPhotoControls" class="hidden space-y-3 bg-slate-950/80 p-3.5 rounded-xl border border-amber-500/40">
            <!-- 1. 呈現模式切換 + 重設 -->
            <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-amber-300 font-black mr-1">🎨 照片呈現：</span>
                <button type="button" data-sc-pmode="frame" class="${pillCls(effPhotoMode === 'frame')}">🖼️ 自由相框</button>
                ${!lockStylePreset ? `<button type="button" data-sc-pmode="split" class="${pillCls(effPhotoMode === 'split')}">📐 圖文並排</button>` : ''}
                <button type="button" data-sc-pmode="fullbg" class="${pillCls(effPhotoMode === 'fullbg')}">🌅 全版照片底圖</button>
              </div>
              <button type="button" id="btnScResetPhoto" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px]">↺ 一鍵重設排版</button>
            </div>

            <!-- 2. 上傳照片 + 縮放 + 旋轉 -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-amber-300">📸 個人照片</span>
                  <div class="flex items-center gap-1.5">
                    <button type="button" id="btnScRotPhoto" class="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold">↻ 旋轉 90° (${S.photoRotate}°)</button>
                    <button type="button" id="btnScClrPhoto" class="px-2 py-1 rounded bg-slate-800 hover:bg-rose-900/70 text-rose-300 font-bold">移除</button>
                  </div>
                </div>
                <input id="scPhotoFile" type="file" accept="image/*" class="text-[11px] w-full text-slate-300" />
                <div class="flex items-center gap-2">
                  <span class="text-slate-400 shrink-0">照片縮放</span>
                  <input id="scZoom" type="range" min="0.5" max="3.0" step="0.05" value="${S.photoZoom}" class="flex-1 accent-amber-400" />
                  <span id="scZoomTxt" class="mono text-amber-300 w-10 text-right">${S.photoZoom.toFixed(1)}x</span>
                </div>
              </div>

              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-amber-300">💬 完賽感言（限 40 字）</span>
                  <div class="flex items-center gap-1 text-[10px]">
                    <span class="text-slate-400">字級</span>
                    <button type="button" data-sc-qsize="sm" class="${subPillCls(S.quoteSize === 'sm')}">小</button>
                    <button type="button" data-sc-qsize="md" class="${subPillCls(S.quoteSize === 'md')}">中</button>
                    <button type="button" data-sc-qsize="lg" class="${subPillCls(S.quoteSize === 'lg')}">大</button>
                  </div>
                </div>
                <input id="scQuote" type="text" maxlength="40" value="${C.escapeHtml(S.quote)}" placeholder="寫下完賽心情（拍立得框會印於下方白邊）" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white" />
                <div class="text-[10px] text-slate-400">
                  ${effPhotoMode === 'frame'
                    ? '💡 可切換下方「移動相框 / 調整框內照片」，直接在畫布拖曳避開主辦文字'
                    : (effPhotoMode === 'fullbg'
                      ? '💡 可於畫布直接拖曳滿版背景照片，並調整文字擺放區閃開人像臉部'
                      : '💡 系統已自動重算文字寬度避免重疊，於畫布拖曳可微調框內照片')}
                </div>
              </div>
            </div>

            <!-- 3. 依模式顯示專屬圖文排版微調區 -->
            ${effPhotoMode === 'frame' ? `
              <div class="p-2.5 rounded-xl bg-slate-900/90 border border-sky-500/35 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    <span class="text-sky-300 font-bold">🖱️ 畫布拖曳模式：</span>
                    <button type="button" data-sc-drag="box" class="${subPillCls(S.photoDragTarget === 'box')}">✋ 移動相框位置</button>
                    <button type="button" data-sc-drag="photo" class="${subPillCls(S.photoDragTarget === 'photo')}">🔍 調整框內照片</button>
                  </div>
                  <div class="flex items-center gap-1">
                    <span class="text-slate-400">快速定位：</span>
                    <button type="button" data-sc-pos="tl" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">左上</button>
                    <button type="button" data-sc-pos="tc" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">中上</button>
                    <button type="button" data-sc-pos="tr" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">右上</button>
                    <button type="button" data-sc-pos="bl" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">左下</button>
                    <button type="button" data-sc-pos="br" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">右下</button>
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                  <div class="flex items-center gap-1.5">
                    <span class="text-slate-400 shrink-0">相框樣式</span>
                    <button type="button" data-sc-frame="rounded" class="${subPillCls(S.photoFrame === 'rounded')}">圓角</button>
                    <button type="button" data-sc-frame="circle" class="${subPillCls(S.photoFrame === 'circle')}">圓形</button>
                    <button type="button" data-sc-frame="polaroid" class="${subPillCls(S.photoFrame === 'polaroid')}">拍立得</button>
                  </div>
                  <div class="flex items-center gap-1.5 ${S.photoFrame === 'circle' ? 'opacity-45 pointer-events-none' : ''}">
                    <span class="text-slate-400 shrink-0">相框比例</span>
                    <button type="button" data-sc-aspect="3:4" class="${subPillCls(S.photoBoxAspect === '3:4')}">3:4直</button>
                    <button type="button" data-sc-aspect="1:1" class="${subPillCls(S.photoBoxAspect === '1:1')}">1:1方</button>
                    <button type="button" data-sc-aspect="4:3" class="${subPillCls(S.photoBoxAspect === '4:3')}">4:3橫</button>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-slate-400 shrink-0">相框大小</span>
                    <input id="scBoxScale" type="range" min="0.55" max="1.50" step="0.05" value="${S.photoBoxScale}" class="flex-1 accent-sky-400" />
                    <span id="scBoxScaleTxt" class="mono text-sky-300 w-10 text-right">${Math.round(S.photoBoxScale * 100)}%</span>
                  </div>
                </div>
              </div>
            ` : (effPhotoMode === 'split' ? `
              <div class="p-2.5 rounded-xl bg-slate-900/90 border border-emerald-500/35 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-emerald-300 font-bold">📐 圖文並排位置：</span>
                    ${!isPortNow ? `
                      <button type="button" data-sc-split="right" class="${subPillCls(S.photoSplitPos === 'right')}">左文右圖</button>
                      <button type="button" data-sc-split="left" class="${subPillCls(S.photoSplitPos === 'left')}">左圖右文</button>
                    ` : ''}
                    <button type="button" data-sc-split="top" class="${subPillCls(isPortNow || S.photoSplitPos === 'top')}">上圖下文</button>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-slate-400">相框樣式</span>
                    <button type="button" data-sc-frame="rounded" class="${subPillCls(S.photoFrame === 'rounded')}">圓角</button>
                    <button type="button" data-sc-frame="circle" class="${subPillCls(S.photoFrame === 'circle')}">圓形</button>
                    <button type="button" data-sc-frame="polaroid" class="${subPillCls(S.photoFrame === 'polaroid')}">拍立得</button>
                  </div>
                </div>
                ${(isPortNow || S.photoSplitPos === 'top') ? `
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center pt-1">
                    <div class="flex items-center gap-1.5 ${S.photoFrame === 'circle' ? 'opacity-45 pointer-events-none' : ''}">
                      <span class="text-slate-400 shrink-0">相框比例</span>
                      <button type="button" data-sc-aspect="3:4" class="${subPillCls(S.photoBoxAspect === '3:4')}">3:4直</button>
                      <button type="button" data-sc-aspect="1:1" class="${subPillCls(S.photoBoxAspect === '1:1')}">1:1方</button>
                      <button type="button" data-sc-aspect="4:3" class="${subPillCls(S.photoBoxAspect === '4:3')}">4:3橫</button>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="text-slate-400 shrink-0">相框大小</span>
                      <input id="scBoxScale" type="range" min="0.65" max="1.25" step="0.05" value="${Math.min(1.25, Math.max(0.65, S.photoBoxScale))}" class="flex-1 accent-emerald-400" />
                      <span id="scBoxScaleTxt" class="mono text-emerald-300 w-10 text-right">${Math.round(Math.min(1.25, Math.max(0.65, S.photoBoxScale)) * 100)}%</span>
                    </div>
                  </div>` : ''}
              </div>
            ` : `
              <div class="p-2.5 rounded-xl bg-slate-900/90 border border-amber-400/40 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-amber-300 font-bold">📍 文字避讓區：</span>
                    <button type="button" data-sc-tpos="bottom" class="${subPillCls(S.fullBgTextPos === 'bottom')}">⬇️ 靠下橫幅</button>
                    <button type="button" data-sc-tpos="left" class="${subPillCls(S.fullBgTextPos === 'left')}">⬅️ 靠左直欄</button>
                    <button type="button" data-sc-tpos="right" class="${subPillCls(S.fullBgTextPos === 'right')}">➡️ 靠右直欄</button>
                    <button type="button" data-sc-tpos="center" class="${subPillCls(S.fullBgTextPos === 'center')}">🎯 中央經典</button>
                  </div>
                  <label class="inline-flex items-center gap-1.5 cursor-pointer text-slate-200 font-bold">
                    <input id="scFullBgCard" type="checkbox" ${S.fullBgCard ? 'checked' : ''} class="accent-amber-400" />
                    <span>半透明文字底卡</span>
                  </label>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-slate-400 shrink-0">文字配色</span>
                    <button type="button" data-sc-theme="light" class="${subPillCls(S.fullBgTheme === 'light')}">⚪ 亮白字</button>
                    <button type="button" data-sc-theme="gold" class="${subPillCls(S.fullBgTheme === 'gold')}">✨ 黑底金字</button>
                    <button type="button" data-sc-theme="dark" class="${subPillCls(S.fullBgTheme === 'dark')}">⚫ 深墨字</button>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-slate-400 shrink-0">底圖遮罩</span>
                    <input id="scFullBgOverlay" type="range" min="0" max="0.75" step="0.05" value="${S.fullBgOverlay}" class="flex-1 accent-amber-400" />
                    <span id="scFullBgOverlayTxt" class="mono text-amber-300 w-10 text-right">${Math.round(S.fullBgOverlay * 100)}%</span>
                  </div>
                </div>
              </div>
            `)}
          </div>
        </div>
      </div>`;

    const getCertRankNum = (r) => {
      const isDnfR = String(r?.status || r?.participant?.raceStatus || '').trim().toLowerCase() === 'dnf';
      if (isDnfR) return 999999;
      if (r?.isUnranked || r?.overallRank === '不計' || r?.catRank === '不計') return 999998;
      const ov = Number(r?.overallRank);
      if (isFinite(ov) && ov > 0) return ov;
      const ct = Number(r?.catRank);
      if (isFinite(ct) && ct > 0) return ct;
      return 999997;
    };
    eligAll = [...eligAll].sort((a, b) => {
      const ra = getCertRankNum(a);
      const rb = getCertRankNum(b);
      if (ra !== rb) return ra - rb;
      const ea = (a?.elapsedSec !== null && a?.elapsedSec !== undefined) ? Number(a.elapsedSec) : 99999999;
      const eb = (b?.elapsedSec !== null && b?.elapsedSec !== undefined) ? Number(b.elapsedSec) : 99999999;
      return ea - eb;
    });

    const drawCertRunnerList = () => {
      const listBox = $('#scCertRunnerList');
      if (!listBox) return;
      const tokens = (S.certSearch || '').trim().toUpperCase().split(/\s+/).filter(Boolean);
      const filteredList = eligAll.filter((r) => {
        if (!tokens.length) return true;
        const evName = r.event?.nameZh || activeSrc?.event?.nameZh || '';
        const evDt = String(r.event?.raceStart || r.event?.eventDate || '').slice(0, 10);
        const hay = `${evDt} ${evName} ${r.participant?.name || ''} ${r.category?.name || ''} ${r.participant?.bibNumber || ''}`.toUpperCase();
        return tokens.every((tk) => hay.includes(tk));
      });
      const displayLimit = 150;
      const shownRows = filteredList.slice(0, displayLimit);
      const cntHint = $('#scCertCountHint');
      if (cntHint) {
        cntHint.textContent = filteredList.length > displayLimit
          ? `共 ${filteredList.length} 筆（顯示前 ${displayLimit} 筆，請輸入姓名精準查詢）`
          : `共 ${filteredList.length} 筆可領證書`;
      }
      listBox.innerHTML = shownRows.map((r) => {
        const rk = rowKey(r);
        const act = S.selectedRow && rowKey(S.selectedRow) === rk;
        const isDnfRow = String(r.status || r.participant?.raceStatus || '').trim().toLowerCase() === 'dnf';
        const rawTime = r.finishTimeText || C.formatDuration(r.elapsedSec);
        const normTime = C.normalizeFinishTime(rawTime) || rawTime || '-';
        const reachedKm = Number(r.totalDistanceKm || 0);
        const timeStr = isDnfRow
          ? (reachedKm > 0 ? `${C.formatDistanceKm(reachedKm)}km` : '棄賽紀念')
          : normTime;
        const isUnranked = Boolean(isDnfRow || r.isUnranked || r.overallRank === '不計' || r.catRank === '不計');
        const dgRow = r.downgrade || (C.getParticipantDowngrade ? C.getParticipantDowngrade(r.participant) : null);
        const ovNum = Number(r.overallRank);
        const ctNum = Number(r.catRank);
        const rankBadge = isUnranked
          ? '<span class="mono text-slate-500 text-xs font-bold">—</span>'
          : (isFinite(ovNum) && ovNum > 0
            ? `<span class="mono font-black text-amber-400 text-xs">#${ovNum}</span>`
            : (isFinite(ctNum) && ctNum > 0 ? `<span class="mono font-black text-amber-400 text-xs">組#${ctNum}</span>` : '<span class="mono text-slate-500 text-xs">—</span>'));
        const statusTag = isDnfRow
          ? '<span class="ml-1 px-1 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-400/40 text-[10px] font-bold">棄賽</span>'
          : (dgRow && dgRow.isDowngraded
            ? `<span class="ml-1 px-1 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-400/40 text-[10px] font-bold">${dgRow.downgradeType === 'pre_race' && !dgRow.excludeFromRank ? '賽前降組' : '降組'}</span>`
            : '');
        const evTitleSub = isAllCertEvents
          ? `<div class="text-[10px] text-amber-300/90 truncate">${C.escapeHtml(String(r.event?.raceStart || r.event?.eventDate || '').slice(0, 10))} · ${C.escapeHtml(r.event?.nameZh || '')}</div>`
          : '';
        return `
          <button type="button" data-sc-pick-cert="${C.escapeHtml(rk)}" class="w-full text-left py-2 px-2 rounded-xl tur-cert-row-grid items-center gap-1.5 ${act ? 'bg-amber-500/20 border border-amber-400/50' : 'hover:bg-slate-800'}">
            <div class="text-center shrink-0">${rankBadge}</div>
            <div class="min-w-0">
              ${evTitleSub}
              <div class="font-bold text-white truncate">${C.escapeHtml(r.participant?.name || '')}${statusTag}</div>
              <div class="text-[10px] text-slate-400 truncate">${C.escapeHtml(r.category?.name || '')}</div>
            </div>
            <div class="mono font-black ${isDnfRow ? 'text-rose-300 text-[11px]' : 'text-emerald-400 text-xs'} shrink-0 text-center">${C.escapeHtml(timeStr)}</div>
          </button>`;
      }).join('') || '<p class="text-slate-500 text-center py-6">查無符合條件之可列印證書紀錄（請調整年度、場次或關鍵字後按「🔍 查詢」）</p>';

      $$('[data-sc-pick-cert]').forEach((b) => {
        b.onclick = () => {
          const found = eligAll.find((r) => rowKey(r) === b.dataset.scPickCert) || null;
          S.selectedRow = found;
          S.selectedIsExternalCert = Boolean(isAllCertEvents || activeSrc?.kind === 'history');
          const pickedEv = found?.event || activeSrc?.event || ev;
          if (pickedEv) loadCertConfigForEvent(pickedEv);
          drawCertRunnerList();
          drawCertNow(pickedEv);
          if (window.innerWidth < 1024) {
            const target = $('#scCertPreviewSection') || $('#scCertCanvas');
            if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        };
      });
    };

    const runCertQuery = () => {
      if ($('#scCertYearSel')) S.certYear = $('#scCertYearSel').value || 'ALL';
      if ($('#scCertEvSel')) S.certSourceKey = $('#scCertEvSel').value || '';
      if ($('#scCertSearch')) S.certSearch = $('#scCertSearch').value || '';
      S.certApplied = { year: S.certYear, sourceKey: S.certSourceKey, search: (S.certSearch || '').trim() };
      S.selectedIsExternalCert = false;
      S.selectedRow = null;
      const picked = allSources.find((x) => x.key === S.certSourceKey);
      if (picked) {
        if (picked.kind === 'live') S.activeEventId = picked.event.eventId;
        loadCertConfigForEvent(picked.event);
      }
      renderCertTab(App, box, data, unifiedHistory);
    };

    if ($('#scCertYearSel')) {
      $('#scCertYearSel').onchange = (e) => {
        S.certYear = e.target.value || 'ALL';
        S.certSourceKey = '';
        S.selectedIsExternalCert = false;
        S.selectedRow = null;
        renderCertTab(App, box, data, unifiedHistory);
      };
    }
    if ($('#scCertEvSel')) {
      $('#scCertEvSel').onchange = () => runCertQuery();
    }
    const certSearchEl = $('#scCertSearch');
    if (certSearchEl) {
      let composing = false;
      certSearchEl.addEventListener('compositionstart', () => { composing = true; });
      certSearchEl.addEventListener('compositionend', (e) => {
        composing = false;
        S.certSearch = e.target.value;
      });
      certSearchEl.addEventListener('input', (e) => {
        S.certSearch = e.target.value;
      });
      certSearchEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !composing && !e.isComposing) {
          e.preventDefault();
          drawCertRunnerList();
        }
      });
    }
    if ($('#btnScCertQuery')) {
      $('#btnScCertQuery').onclick = () => {
        if ($('#scCertSearch')) S.certSearch = $('#scCertSearch').value || '';
        const needRerender = ($('#scCertYearSel') && $('#scCertYearSel').value !== S.certYear)
          || ($('#scCertEvSel') && $('#scCertEvSel').value !== S.certSourceKey);
        if (needRerender) runCertQuery();
        else drawCertRunnerList();
      };
    }
    if ($('#btnScCertReset')) {
      $('#btnScCertReset').onclick = () => {
        S.certYear = 'ALL';
        S.certSourceKey = '';
        S.certSearch = '';
        S.certApplied = null;
        S.selectedIsExternalCert = false;
        S.selectedRow = null;
        renderCertTab(App, box, data, unifiedHistory);
      };
    }
    drawCertRunnerList();
    $('#btnScModeOff').onclick = () => { S.certMode = 'official'; renderCertTab(App, box, data, unifiedHistory); };
    $('#btnScModeCus').onclick = () => { S.certMode = 'custom_runner'; renderCertTab(App, box, data, unifiedHistory); };
    $('#scOrient').onchange = (e) => {
      S.overrideOrient = e.target.value;
      S.photoBoxX = null;
      S.photoBoxY = null;
      S.photoSplitPos = S.overrideOrient === 'portrait' ? 'top' : 'right';
      renderCertTab(App, box, data, unifiedHistory);
    };
    $('#scLayout').onchange = (e) => {
      const v = e.target.value;
      if (v === '__org_custom__') {
        S.useBuiltinStyleOverride = false;
        renderCertTab(App, box, data, unifiedHistory);
        return;
      }
      S.overrideLayout = v;
      const wasUsingCustomBg = hasOrganizerCustomBg && !S.useBuiltinStyleOverride;
      S.useBuiltinStyleOverride = true;
      if (wasUsingCustomBg) renderCertTab(App, box, data, unifiedHistory);
      else drawCertNow(ev);
    };
    $('#scPalette').onchange = (e) => {
      const v = e.target.value;
      if (v === '__org_custom__') {
        S.useBuiltinStyleOverride = false;
        renderCertTab(App, box, data, unifiedHistory);
        return;
      }
      S.overridePalette = v;
      const wasUsingCustomBg = hasOrganizerCustomBg && !S.useBuiltinStyleOverride;
      S.useBuiltinStyleOverride = true;
      if (wasUsingCustomBg) renderCertTab(App, box, data, unifiedHistory);
      else drawCertNow(ev);
    };
    if ($('#btnScUseOrgBg')) {
      $('#btnScUseOrgBg').onclick = () => {
        S.useBuiltinStyleOverride = false;
        renderCertTab(App, box, data, unifiedHistory);
      };
    }
    $('#scFont').onchange = (e) => {
      S.overrideFont = e.target.value;
      C.ensureCertFonts();
      drawCertNow(ev);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          if ($('#scCertCanvas') === cv) drawCertNow(ev);
        }).catch(() => {});
      }
    };
    $$('[data-sc-pmode]').forEach((btn) => {
      btn.onclick = () => {
        S.photoMode = btn.dataset.scPmode;
        if (S.photoMode === 'frame') S.photoDragTarget = 'box';
        renderCertTab(App, box, data, unifiedHistory);
      };
    });
    $$('[data-sc-drag]').forEach((btn) => {
      btn.onclick = () => {
        S.photoDragTarget = btn.dataset.scDrag;
        renderCertTab(App, box, data, unifiedHistory);
      };
    });
    $$('[data-sc-frame]').forEach((btn) => {
      btn.onclick = () => {
        S.photoFrame = btn.dataset.scFrame;
        renderCertTab(App, box, data, unifiedHistory);
      };
    });
    $$('[data-sc-aspect]').forEach((btn) => {
      btn.onclick = () => {
        S.photoBoxAspect = btn.dataset.scAspect;
        renderCertTab(App, box, data, unifiedHistory);
      };
    });
    $$('[data-sc-split]').forEach((btn) => {
      btn.onclick = () => {
        S.photoSplitPos = btn.dataset.scSplit;
        renderCertTab(App, box, data, unifiedHistory);
      };
    });
    $$('[data-sc-pos]').forEach((btn) => {
      btn.onclick = () => {
        const presets = {
          tl: [0.19, 0.30],
          tc: [0.50, 0.27],
          tr: [0.81, 0.30],
          bl: [0.19, 0.72],
          br: [0.81, 0.72]
        };
        const pt = presets[btn.dataset.scPos];
        if (pt) { S.photoBoxX = pt[0]; S.photoBoxY = pt[1]; drawCertNow(ev); }
      };
    });
    $$('[data-sc-tpos]').forEach((btn) => {
      btn.onclick = () => {
        S.fullBgTextPos = btn.dataset.scTpos;
        renderCertTab(App, box, data, unifiedHistory);
      };
    });
    $$('[data-sc-theme]').forEach((btn) => {
      btn.onclick = () => {
        S.fullBgTheme = btn.dataset.scTheme;
        renderCertTab(App, box, data, unifiedHistory);
      };
    });
    $$('[data-sc-qsize]').forEach((btn) => {
      btn.onclick = () => {
        S.quoteSize = btn.dataset.scQsize;
        renderCertTab(App, box, data, unifiedHistory);
      };
    });
    if ($('#scBoxScale')) {
      $('#scBoxScale').oninput = (e) => {
        S.photoBoxScale = Number(e.target.value);
        if ($('#scBoxScaleTxt')) $('#scBoxScaleTxt').textContent = `${Math.round(S.photoBoxScale * 100)}%`;
        drawCertNow(ev);
      };
    }
    if ($('#scFullBgOverlay')) {
      $('#scFullBgOverlay').oninput = (e) => {
        S.fullBgOverlay = Number(e.target.value);
        if ($('#scFullBgOverlayTxt')) $('#scFullBgOverlayTxt').textContent = `${Math.round(S.fullBgOverlay * 100)}%`;
        drawCertNow(ev);
      };
    }
    if ($('#scFullBgCard')) {
      $('#scFullBgCard').onchange = (e) => {
        S.fullBgCard = Boolean(e.target.checked);
        drawCertNow(ev);
      };
    }
    if ($('#btnScRotPhoto')) {
      $('#btnScRotPhoto').onclick = () => {
        S.photoRotate = (S.photoRotate + 90) % 360;
        renderCertTab(App, box, data, unifiedHistory);
      };
    }
    if ($('#btnScCertBackOrigin')) {
      $('#btnScCertBackOrigin').onclick = () => {
        const backTab = S.certReturnSubTab || 'history';
        S.certReturnSubTab = '';
        App.State.scoreSubTab = backTab;
        if (App.switchView) App.switchView('scores');
        else App.renderAll();
      };
    }
    if ($('#btnScFunQuoteReroll')) {
      $('#btnScFunQuoteReroll').onclick = () => {
        const targetEv = S.selectedRow?.event || ev;
        const eligNow = C.isCertEligible(targetEv, S.selectedRow);
        if (eligNow.certKind === 'dnf' || eligNow.certKind === 'downgrade') {
          S.funCertQuote = C.pickFunCertQuote(eligNow.certKind, S.funCertQuote);
          drawCertNow(ev);
          App.toast(`🎲 已換新鼓勵金句：「${S.funCertQuote}」`, 'info');
        }
      };
    }
    if ($('#btnScResetPhoto')) {
      $('#btnScResetPhoto').onclick = () => {
        resetRunnerPhotoOpts(evCertCfg);
        renderCertTab(App, box, data, unifiedHistory);
        App.toast('↺ 已重設照片排版為預設值', 'info');
      };
    }
    $('#scPhotoFile').onchange = (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      if (S.photoObjectUrl) {
        try { URL.revokeObjectURL(S.photoObjectUrl); } catch (_) { /* ignore */ }
      }
      const nextUrl = URL.createObjectURL(f);
      S.photoObjectUrl = nextUrl;
      const im = new Image();
      im.onload = () => { S.photoImg = im; S.photoOffsetX = 0; S.photoOffsetY = 0; S.photoRotate = 0; drawCertNow(ev); };
      im.src = nextUrl;
    };
    $('#btnScClrPhoto').onclick = () => {
      if (S.photoObjectUrl) {
        try { URL.revokeObjectURL(S.photoObjectUrl); } catch (_) { /* ignore */ }
        S.photoObjectUrl = '';
      }
      S.photoImg = null;
      S.photoRotate = 0;
      $('#scPhotoFile').value = '';
      drawCertNow(ev);
    };
    $('#scZoom').oninput = (e) => { S.photoZoom = Number(e.target.value); $('#scZoomTxt').textContent = `${S.photoZoom.toFixed(1)}x`; drawCertNow(ev); };
    C.bindFastInput($('#scQuote'), (e) => { S.quote = e.target.value.slice(0, 40); drawCertNow(ev); }, 120);

    const cv = $('#scCertCanvas');
    const getDragModeNow = () => {
      const effCfg = S.useBuiltinStyleOverride ? { ...evCertCfg, customBgDataUrl: '' } : evCertCfg;
      return getEffectivePhotoMode(effCfg);
    };
    cv.onpointerdown = (e) => {
      if (S.certMode !== 'custom_runner') return;
      const modeNow = getDragModeNow();
      const isBoxMove = modeNow === 'frame' && S.photoDragTarget === 'box';
      if (!isBoxMove && !S.photoImg) return;
      S.dragging = true;
      S.dx0 = e.clientX;
      S.dy0 = e.clientY;
      cv.classList.add('cursor-grabbing');
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    };
    cv.onpointermove = (e) => {
      if (!S.dragging) return;
      const rect = cv.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const scX = cv.width / rect.width;
      const scY = cv.height / rect.height;
      const dPxX = (e.clientX - S.dx0) * scX;
      const dPxY = (e.clientY - S.dy0) * scY;
      S.dx0 = e.clientX;
      S.dy0 = e.clientY;
      const modeNow = getDragModeNow();
      if (modeNow === 'frame' && S.photoDragTarget === 'box') {
        const curBox = cv._runnerPhotoBox || C.resolveRunnerPhotoBox(cv.width, cv.height, cv.height > cv.width, {
          photoFrame: S.photoFrame,
          photoBoxAspect: S.photoBoxAspect,
          photoBoxScale: S.photoBoxScale,
          photoBoxX: S.photoBoxX,
          photoBoxY: S.photoBoxY
        });
        const nextBox = C.resolveRunnerPhotoBox(cv.width, cv.height, cv.height > cv.width, {
          photoFrame: S.photoFrame,
          photoBoxAspect: S.photoBoxAspect,
          photoBoxScale: S.photoBoxScale,
          photoBoxX: (curBox.cx + dPxX) / cv.width,
          photoBoxY: (curBox.cy + dPxY) / cv.height
        });
        S.photoBoxX = nextBox.normX;
        S.photoBoxY = nextBox.normY;
      } else {
        S.photoOffsetX += dPxX;
        S.photoOffsetY += dPxY;
      }
      drawCertNow(ev);
    };
    const stopDrag = () => { S.dragging = false; cv.classList.remove('cursor-grabbing'); };
    cv.onpointerup = stopDrag;
    cv.onpointercancel = stopDrag;

    $('#btnScDlPng').onclick = () => {
      const chk = C.isCertEligible(S.selectedRow?.event || ev, S.selectedRow);
      if (!chk.ok) return App.toast(`🔒 ${chk.reason}`, 'warn');
      try {
        drawCertNow(ev, { forExport: true });
        const dataUrl = cv.toDataURL('image/png', 1.0);
        drawCertNow(ev);
        const a = document.createElement('a');
        a.download = `TUR_Cert_${S.selectedRow?.participant?.bibNumber || S.selectedRow?.participant?.name || 'FINISHER'}.png`;
        a.href = dataUrl;
        a.click();
      } catch (err) {
        drawCertNow(ev);
        App.toast('⚠️ 無法直接匯出 PNG（自訂底圖可能受跨網域 CORS 限制），請聯絡主辦上傳本機底圖或改用列印', 'error');
      }
    };
    $('#btnScDlPdf').onclick = async () => {
      const chk = C.isCertEligible(S.selectedRow?.event || ev, S.selectedRow);
      if (!chk.ok) return App.toast(`🔒 ${chk.reason}`, 'warn');
      await C.ensureExternalLib('jspdf');
      const orient = cv.height > cv.width ? 'portrait' : 'landscape';
      if (global.jspdf?.jsPDF) {
        try {
          drawCertNow(ev, { forExport: true });
          const imgData = cv.toDataURL('image/jpeg', 0.94);
          drawCertNow(ev);
          const pdf = new global.jspdf.jsPDF({ orientation: orient, unit: 'mm', format: 'a4' });
          pdf.addImage(imgData, 'JPEG', 0, 0, orient === 'portrait' ? 210 : 297, orient === 'portrait' ? 297 : 210);
          pdf.save(`TUR_Cert_${S.selectedRow?.participant?.bibNumber || S.selectedRow?.participant?.name || 'FINISHER'}.pdf`);
        } catch (err) {
          drawCertNow(ev);
          App.toast('⚠️ 無法直接匯出 PDF（自訂底圖可能受跨網域 CORS 限制），請聯絡主辦上傳本機底圖或改用列印', 'error');
        }
      } else {
        App.toast('⚠️ PDF 模組載入失敗（可能是離線狀態），請改按「下載 PNG 高清證書」後再列印', 'warn');
      }
    };

    drawCertNow(ev);
    if (C.onLogoReady) {
      C.onLogoReady(() => {
        if ($('#scCertCanvas') === cv) drawCertNow(ev);
      });
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if ($('#scCertCanvas') === cv) drawCertNow(ev);
      }).catch(() => {});
    }
  }

  function openLiveForEvent(App, eventId, subTab = 'ranking', opts = {}) {
    const evId = String(eventId || '').trim();
    if (evId) S.activeEventId = evId;
    S.liveSub = ['groups', 'stations', 'map', 'ranking'].includes(subTab) ? subTab : 'ranking';
    S.liveCatFilter = '';
    S.liveStationFilter = 'all';
    S.liveStageFilter = 'all';
    S.liveSearch = '';
    S.fromTimingWarRoom = Boolean(opts.fromTimingWarRoom);
    S.warRoomReturnView = opts.fromTimingWarRoom
      ? (opts.returnView || (App.State.currentUser?.role === 'operator' ? 'operator-station' : 'runner-zone'))
      : '';
    App.State.warRoomLiteMode = Boolean(opts.fromTimingWarRoom && App.State.currentUser?.role !== 'super_admin' && App.State.currentUser?.role !== 'organizer');
    App.State.scoreSubTab = 'live';
    App.switchView('scores');
  }

  function openHistoryForEvent(App, ev) {
    if (!ev) return;
    const dateStr = C.normalizeExcelDate(ev.raceStart) || String(ev.raceStart || '').slice(0, 10);
    const yr = (dateStr.match(/^(\d{4})/) || [])[1] || '未知';
    const cleanName = String(ev.nameZh || '').trim();
    const evKey = cleanName ? `EVKEY::${yr}::${cleanName}` : '';
    S.hisYear = 'ALL';
    S.hisEvent = evKey;
    S.hisSearch = '';
    S.hisWarriorOnly = false;
    S.hisApplied = evKey ? { year: 'ALL', event: evKey, search: '', warriorOnly: false } : null;
    S.hisDirty = false;
    S.hisPage = 1;
    App.State.scoreSubTab = 'history';
    App.switchView('scores');
  }

  function openLiveMap(eventId = '') {
    const evId = String(eventId || '').trim();
    if (evId) S.activeEventId = evId;
    S.liveSub = 'map';
  }

  function openLiveDeepLink(eventId = '') {
    const evId = String(eventId || '').trim();
    if (evId) S.activeEventId = evId;
    S.liveSub = 'groups';
    S.liveCatFilter = '';
    S.liveStationFilter = 'all';
    S.liveStageFilter = 'all';
    S.liveSearch = '';
    S.fromTimingWarRoom = false;
    S.warRoomReturnView = '';
  }

  function getActiveLiveEventId(App) {
    if (S.activeEventId) return String(S.activeEventId);
    if (!App || !App.State) return '';
    const data = getPublicData(App);
    const ev = ensureActiveEvent(data, true);
    return ev ? String(ev.eventId || '') : '';
  }

  function refreshLiveFromDelta(App) {
    if (!App || !App.State || App.State.activeView !== 'scores' || App.State.scoreSubTab !== 'live') return;
    S.liveLastUpdated = App.State.lastCloudSyncAt ? String(App.State.lastCloudSyncAt).slice(11, 19) : C.formatDateTime().slice(11);
    // 若使用者正停留在「🗺️ 即時地圖」分頁，僅局部更新頂部統計與時間戳，不重建地圖 DOM（地圖實例會自動偵測 State._dataRev 即時重繪跑者標記）
    if (S.liveSub === 'map' && $('#scLiveSubBody')) {
      const stampEl = $('#scLiveUpdatedStamp');
      if (stampEl) stampEl.textContent = ` ｜ 同步 ${S.liveLastUpdated}`;
      const data = getPublicData(App);
      const ev = ensureActiveEvent(data, true);
      if (ev) {
        const officialParts = data.participants.filter((p) =>
          p.eventId === ev.eventId &&
          String(p.payStatus || '').toUpperCase() === 'PAID' &&
          Boolean(String(p.bibNumber || '').trim())
        );
        const A = C.computeEventProgressAnalytics({
          event: ev, categories: data.categories, stations: data.stations,
          participants: officialParts, timingLogs: data.timingLogs
        });
        const sum = A.summary;
        const kChk = $('#scLiveKpiCheckedIn');
        const kTrack = $('#scLiveKpiOnTrack');
        const kFin = $('#scLiveKpiFinished');
        const kDnf = $('#scLiveKpiDnf');
        if (kChk) kChk.textContent = String(sum.checkedIn);
        if (kTrack) kTrack.textContent = String(sum.onTrack);
        if (kFin) kFin.textContent = String(sum.finished);
        if (kDnf) kDnf.textContent = String(sum.dnf);
      }
      return;
    }
    renderScoresView(App);
  }

  global.TurScores = { renderScoresView, openCertFromRecord, openLiveForEvent, openHistoryForEvent, openLiveMap, openLiveDeepLink, getActiveLiveEventId, refreshLiveFromDelta };
})(window);
