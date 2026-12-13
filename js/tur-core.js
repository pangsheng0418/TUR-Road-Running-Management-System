/**
 * ============================================================================
 * TUR Race Management System v3.0 (Governance Edition) - Shared Core Engine
 * 供 index.html 與 public.html 共用（非 ESM，支援 file:// 與 HTTPS 直開）
 * ============================================================================
 */
(function (global) {
  'use strict';

  const APP_VERSION = 'v8.0.21';
  const APP_UPDATED_AT = '2026-12-09 05:52';
  const APP_ASSET_TAG = '8.0.21-20261209b';
  const APP_VERSION_LABEL = `${APP_VERSION} · 更新於 ${APP_UPDATED_AT}`;
  const DIET_OPTIONS = ['葷', '素'];

  function normalizeDietValue(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    if (s === '葷' || s === '素') return s;
    if (/^(葷|葷食|一般|普通|正常|meat|non-?veg)$/i.test(s)) return '葷';
    if (/^(素|素食|純素|全素|全素食|蛋奶|蛋奶素|五辛|五辛素|鍋邊|鍋邊素|方便素|vegan|veg)$/i.test(s) || /素/.test(s)) return '素';
    return s;
  }

  function isWeakSequentialPassword(pw) {
    const s = String(pw || '').trim();
    if (s.length < 4) return true;
    if (/^(.)\1+$/.test(s)) return true; // 全部相同字元如 0000 / 1111
    if (/^\d+$/.test(s)) {
      let asc = true;
      let desc = true;
      for (let i = 1; i < s.length; i++) {
        const diff = s.charCodeAt(i) - s.charCodeAt(i - 1);
        if (diff !== 1) asc = false;
        if (diff !== -1) desc = false;
      }
      if (asc || desc) return true; // 連續遞增或遞減數字如 1234 / 123456 / 4321
    }
    return false;
  }

  function getParticipantDowngrade(p) {
    if (!p || typeof p !== 'object') {
      return { isDowngraded: false, downgradeType: '', excludeFromRank: false, excludeRanking: false, keepOriginalStart: false, originalCategory: '', notes: '' };
    }
    const cf = parseJsonSafe(p.customFieldsJson, {});
    const dg = cf && typeof cf === 'object' ? cf.downgrade : null;
    if (!dg || typeof dg !== 'object' || (!dg.fromCatId && !dg.originalCategory && !dg.fromCatName)) {
      return { isDowngraded: false, downgradeType: '', excludeFromRank: false, excludeRanking: false, keepOriginalStart: false, originalCategory: '', notes: '' };
    }
    const excludeFromRank = typeof dg.excludeFromRank === 'boolean'
      ? dg.excludeFromRank
      : (typeof dg.excludeRanking === 'boolean' ? dg.excludeRanking : (dg.downgradeType === 'pre_race' ? false : true));
    const downgradeType = String(dg.downgradeType || (excludeFromRank ? 'late' : 'pre_race'));
    const origCatName = String(dg.originalCategory || dg.fromCatName || '');
    const notesVal = String(dg.notes || dg.reason || '');
    return {
      isDowngraded: true,
      downgradeType,
      excludeFromRank,
      excludeRanking: excludeFromRank,
      originalCategory: origCatName,
      fromCatId: String(dg.fromCatId || ''),
      fromCatName: origCatName,
      fromDistanceKm: Number(dg.fromDistanceKm || 0),
      toCatId: String(dg.toCatId || p.catId || ''),
      toCatName: String(dg.toCatName || ''),
      stage: String(dg.stage || (downgradeType === 'pre_race' ? 'pre_race' : 'mid_race')),
      keepOriginalStart: Boolean(dg.keepOriginalStart),
      originalBibNumber: String(dg.originalBibNumber || ''),
      downgradedAt: String(dg.downgradedAt || ''),
      source: String(dg.source || (dg.operator === 'self_service' ? 'self' : 'admin')),
      operator: String(dg.operator || ''),
      notes: notesVal,
      reason: notesVal
    };
  }

  function parseDnfCoords(raw) {
    const empty = { valid: false, lat: null, lng: null, latLng: '', accuracy: null, formatted: '', mapsUrl: '' };
    if (!raw) return empty;
    let lat = NaN, lng = NaN, accuracy = null;
    if (typeof raw === 'object' && !Array.isArray(raw)) {
      lat = Number(raw.lat);
      lng = Number(raw.lng);
      const acc = Number(raw.accuracy);
      if (isFinite(acc) && acc > 0) accuracy = Math.round(acc);
    } else {
      const s = String(raw).trim();
      const m = s.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
      if (!m) return empty;
      lat = Number(m[1]);
      lng = Number(m[2]);
      const accM = s.match(/±\s*(\d+(?:\.\d+)?)\s*m/i);
      if (accM) {
        const acc = Number(accM[1]);
        if (isFinite(acc) && acc > 0) accuracy = Math.round(acc);
      }
    }
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return empty;
    const lat6 = lat.toFixed(6);
    const lng6 = lng.toFixed(6);
    const latLng = `${lat6},${lng6}`;
    const formatted = accuracy ? `${latLng} (±${accuracy}m)` : latLng;
    return {
      valid: true,
      lat: Number(lat6),
      lng: Number(lng6),
      latLng,
      accuracy,
      formatted,
      mapsUrl: `https://www.google.com/maps?q=${latLng}`
    };
  }

  function getParticipantDnfInfo(p) {
    if (!p || typeof p !== 'object') return { isDnf: false, dnfAt: '', dnfNote: '', source: '', dnfCoords: '', gps: parseDnfCoords('') };
    const isDnf = String(p.raceStatus || '').toLowerCase() === 'dnf';
    const cf = parseJsonSafe(p.customFieldsJson, {});
    const d = (cf && typeof cf === 'object' && cf.dnf && typeof cf.dnf === 'object') ? cf.dnf : null;
    let dnfAt = String(d?.dnfAt || '').trim();
    let dnfNote = String(d?.dnfNote || '').trim();
    const source = String(d?.source || '').trim();
    const dnfCoords = String(p.dnfCoords || d?.dnfCoords || '').trim();
    const gps = parseDnfCoords(dnfCoords);
    if ((!dnfAt || !dnfNote) && p.remark) {
      const m = String(p.remark).match(/\[棄賽回報 DNF\s*([0-9: -]*)(?:[：:]([^\]]*))?\]/);
      if (m) {
        if (!dnfAt && m[1]) dnfAt = String(m[1]).trim();
        if (!dnfNote && m[2]) dnfNote = String(m[2]).trim();
      }
    }
    return { isDnf, dnfAt, dnfNote, source, dnfCoords: gps.valid ? gps.formatted : '', gps };
  }

  function getEventDowngradeConfig(ev) {
    const schema = parseJsonSafe(ev?.formSchemaJson, {});
    const rawDays = Number(schema?.downgradeDeadlineDays);
    const downgradeDeadlineDays = (!isNaN(rawDays) && rawDays >= 0) ? Math.min(90, Math.round(rawDays)) : 5;
    const legacyOn = Boolean(schema?.allowDowngradeAfterPaid);
    // 雙軌獨立開關（向下相容舊活動：若未單獨設定，繼承 legacy allowDowngradeAfterPaid）
    const allowPreRaceDowngrade = typeof schema?.allowPreRaceDowngrade === 'boolean'
      ? schema.allowPreRaceDowngrade
      : legacyOn;
    const allowLateDowngrade = typeof schema?.allowLateDowngrade === 'boolean'
      ? schema.allowLateDowngrade
      : legacyOn;
    return {
      allowPreRaceDowngrade,
      allowLateDowngrade,
      allowDowngradeAfterPaid: Boolean(allowPreRaceDowngrade || allowLateDowngrade),
      downgradeDeadlineDays
    };
  }

  function evaluateDowngradeType(ev, nowDate = getSyncedDate()) {
    const cfg = getEventDowngradeConfig(ev);
    const raceDateStr = normalizeExcelDate(ev?.raceStart || '') || String(ev?.raceStart || '').trim().slice(0, 10);
    const todayStr = `${nowDate.getFullYear()}-${pad2(nowDate.getMonth() + 1)}-${pad2(nowDate.getDate())}`;
    let daysBeforeRace = null;
    let deadlineDateStr = '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(raceDateStr)) {
      const [ry, rm, rd] = raceDateStr.split('-').map(Number);
      const [ty, tm, td] = todayStr.split('-').map(Number);
      const raceMs = Date.UTC(ry, rm - 1, rd);
      const todayMs = Date.UTC(ty, tm - 1, td);
      daysBeforeRace = Math.round((raceMs - todayMs) / 86400000);
      const dlDt = new Date(raceMs - cfg.downgradeDeadlineDays * 86400000);
      deadlineDateStr = `${dlDt.getUTCFullYear()}-${pad2(dlDt.getUTCMonth() + 1)}-${pad2(dlDt.getUTCDate())}`;
    }
    const isPreRace = daysBeforeRace === null ? true : (daysBeforeRace >= cfg.downgradeDeadlineDays);
    const downgradeType = isPreRace ? 'pre_race' : 'late';
    const excludeFromRank = !isPreRace;
    const isAllowedNow = isPreRace ? cfg.allowPreRaceDowngrade : cfg.allowLateDowngrade;
    const closedReason = isAllowedNow
      ? ''
      : (isPreRace
        ? '本活動目前未開放「賽前降組（期限內）」，僅開放規定時間後／賽中臨時降組。'
        : `本活動賽前降組期限（${deadlineDateStr || `活動日前 ${cfg.downgradeDeadlineDays} 天`}）已過，且未開放規定時間後／賽中臨時降組。`);
    return {
      downgradeType,
      excludeFromRank,
      isAllowedNow,
      allowPreRaceDowngrade: cfg.allowPreRaceDowngrade,
      allowLateDowngrade: cfg.allowLateDowngrade,
      closedReason,
      daysBeforeRace,
      deadlineDays: cfg.downgradeDeadlineDays,
      raceDateStr,
      deadlineDateStr,
      badgeText: isPreRace
        ? `🟢 賽前降組（計名次 · 活動日前 ${cfg.downgradeDeadlineDays} 天含以上）`
        : `🟡 規定時間後／賽中臨時降組（不計名次 · 距離活動日已少於 ${cfg.downgradeDeadlineDays} 天）`,
      ruleSummary: isPreRace
        ? '目前於賽前計名次期限內：降組後將列入目標組別總名次與分組名次計算。'
        : '目前已進入規定時間後／賽中臨時降組區間：降組後仍紀錄完賽時間並核發降組趣味鼓勵證書，但不列入名次計算。'
    };
  }

  function getDowngradeTargetCategories(ev, currentCat, categories = []) {
    if (!ev || !currentCat) return [];
    const isLap = String(ev.raceType || '').toLowerCase() === 'lap_timed';
    const curDist = Number(currentCat.distanceKm || 0);
    const curHours = Number(currentCat.timeLimitHours || 0);
    return (categories || [])
      .filter((c) => c && c.eventId === ev.eventId && c.catId !== currentCat.catId)
      .filter((c) => {
        const d = Number(c.distanceKm || 0);
        const h = Number(c.timeLimitHours || 0);
        if (isLap) return h > 0 && curHours > 0 ? h < curHours : false;
        return d < curDist || (d === curDist && curHours > 0 && h > 0 && h < curHours);
      })
      .sort((a, b) => isLap
        ? (Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0))
        : (Number(b.distanceKm || 0) - Number(a.distanceKm || 0) || Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0)));
  }

  function isLapRaceLockedForRunner(event, participant, category, timingLogs = [], nowMs = getSyncedNow(), categories = []) {
    if (!event || String(event.raceType || '').toLowerCase() !== 'lap_timed') {
      return { locked: false, code: '', reason: '' };
    }
    if (String(event.status || '').toLowerCase() === 'finished') {
      return { locked: true, code: 'EVENT_FINISHED', reason: '本活動已結案鎖定，禁止再新增圈數！' };
    }
    if (participant) {
      const bibU = String(participant.bibNumber || '').trim().toUpperCase();
      const hasExplicitFinish = String(participant.raceStatus || '').toLowerCase() === 'finished' ||
        (bibU && (timingLogs || []).some((l) =>
          l && l.eventId === event.eventId &&
          l.isValid !== false &&
          String(l.bibNumber || '').trim().toUpperCase() === bibU &&
          String(l.stationCode || '').trim().toUpperCase() === 'FINISH'
        ));
      if (hasExplicitFinish) {
        return {
          locked: true,
          code: 'RUNNER_FINISHED',
          reason: `選手 ${participant.bibNumber || ''} ${participant.name || ''} 已標記 FINISH 完賽，鎖定禁止再新增圈數！`
        };
      }
    }
    const effStart = getEffectiveParticipantRaceStart(event, participant, categories);
    const startDt = parseDateTime(effStart || event.raceStart);
    const limitHours = Number(category?.timeLimitHours || 0);
    if (startDt && limitHours > 0) {
      const endMs = startDt.getTime() + limitHours * 3600 * 1000;
      if (nowMs >= endMs) {
        return {
          locked: true,
          code: 'TIME_EXPIRED',
          reason: `比賽限時（${limitHours} 小時）已截止，鎖定禁止再新增圈數！`
        };
      }
    }
    return { locked: false, code: '', reason: '' };
  }

  function getEffectiveParticipantRaceStart(event, participant, categories = []) {
    if (!event) return '';
    const dg = getParticipantDowngrade(participant);
    if (dg.isDowngraded && dg.keepOriginalStart && dg.fromCatId) {
      const origCat = (categories || []).find((c) => c.catId === dg.fromCatId);
      if (origCat && origCat.customRaceStart) return origCat.customRaceStart;
      return event.raceStart || '';
    }
    const curCat = (categories || []).find((c) => c.catId === participant?.catId);
    if (curCat && curCat.customRaceStart) return curCat.customRaceStart;
    return event.raceStart || '';
  }

  function calcCutoffFromStartAndHours(startStr, timeLimitHours) {
    const dt = parseDateTime(startStr);
    const hrs = Number(timeLimitHours || 0);
    if (!dt || !isFinite(hrs) || hrs <= 0) return '';
    return formatDateTime(new Date(dt.getTime() + Math.round(hrs * 3600000)));
  }

  function calcHoursBetweenStartAndCutoff(startStr, cutoffStr) {
    const sDt = parseDateTime(startStr);
    const cDt = parseDateTime(cutoffStr);
    if (!sDt || !cDt) return null;
    const diffHours = (cDt.getTime() - sDt.getTime()) / 3600000;
    if (!isFinite(diffHours) || diffHours <= 0) return null;
    return Number(diffHours.toFixed(2));
  }

  function splitDateTime24(str, defaultHour = '05', defaultMin = '00') {
    const s = String(str || '').trim();
    if (!s) return { date: '', hour: pad2(Number(defaultHour) || 0), minute: pad2(Number(defaultMin) || 0), second: '00' };
    const m = s.match(/^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
    if (m) {
      const hh = m[2] !== undefined ? Math.max(0, Math.min(23, Number(m[2]))) : (Number(defaultHour) || 0);
      const mm = m[3] !== undefined ? Math.max(0, Math.min(59, Number(m[3]))) : (Number(defaultMin) || 0);
      const ss = m[4] !== undefined ? Math.max(0, Math.min(59, Number(m[4]))) : 0;
      return { date: m[1], hour: pad2(hh), minute: pad2(mm), second: pad2(ss) };
    }
    const dt = parseDateTime(s);
    if (dt) {
      return {
        date: `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`,
        hour: pad2(dt.getHours()),
        minute: pad2(dt.getMinutes()),
        second: pad2(dt.getSeconds())
      };
    }
    return { date: '', hour: pad2(Number(defaultHour) || 0), minute: pad2(Number(defaultMin) || 0), second: '00' };
  }

  function combineDateTime24(dateStr, hourStr = '00', minStr = '00', secStr = '00') {
    const d = String(dateStr || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
    const hh = pad2(Math.max(0, Math.min(23, Number(hourStr) || 0)));
    const mm = pad2(Math.max(0, Math.min(59, Number(minStr) || 0)));
    const ss = pad2(Math.max(0, Math.min(59, Number(secStr) || 0)));
    return `${d} ${hh}:${mm}:${ss}`;
  }

  function renderDateTime24Html({ id = '', value = '', dataAttr = '', required = false, compact = false, borderClass = 'border-amber-400', defaultHour = '05', defaultMin = '00' } = {}) {
    const parts = splitDateTime24(value, defaultHour, defaultMin);
    const normVal = parts.date ? combineDateTime24(parts.date, parts.hour, parts.minute, parts.second) : '';
    const padCls = compact ? 'px-1.5 py-1 text-[11px]' : 'px-2 py-1.5 text-xs';
    const hrsOpts = Array.from({ length: 24 }, (_, h) => {
      const h2 = pad2(h);
      return `<option value="${h2}" ${parts.hour === h2 ? 'selected' : ''}>${h2}時</option>`;
    }).join('');
    const minOpts = Array.from({ length: 60 }, (_, m) => {
      const m2 = pad2(m);
      return `<option value="${m2}" ${parts.minute === m2 ? 'selected' : ''}>${m2}分</option>`;
    }).join('');
    return `
      <div class="tur-dt24-wrap flex flex-wrap items-center gap-1" ${id ? `data-dt24-for="${escapeHtml(id)}"` : ''} ${dataAttr}>
        <input type="hidden" ${id ? `id="${escapeHtml(id)}"` : ''} data-dt24-val="1" value="${escapeHtml(normVal)}" />
        <input type="date" data-dt24-date="1" value="${escapeHtml(parts.date)}" ${required ? 'required' : ''} class="flex-1 min-w-[122px] ${padCls} border ${borderClass} rounded-lg bg-white mono font-bold" />
        <div class="inline-flex items-center gap-0.5 shrink-0">
          <select data-dt24-hour="1" aria-label="小時(24小時制)" class="${padCls} border ${borderClass} rounded-lg bg-white mono font-bold">${hrsOpts}</select>
          <span class="font-black text-slate-500">:</span>
          <select data-dt24-min="1" aria-label="分鐘" class="${padCls} border ${borderClass} rounded-lg bg-white mono font-bold">${minOpts}</select>
        </div>
      </div>`;
  }

  function bindDateTime24(wrapOrHiddenEl, onChange) {
    if (!wrapOrHiddenEl) return;
    const wrap = wrapOrHiddenEl.classList?.contains('tur-dt24-wrap')
      ? wrapOrHiddenEl
      : wrapOrHiddenEl.closest?.('.tur-dt24-wrap');
    if (!wrap) return;
    const hiddenEl = wrap.querySelector('[data-dt24-val]');
    const dateEl = wrap.querySelector('[data-dt24-date]');
    const hourEl = wrap.querySelector('[data-dt24-hour]');
    const minEl = wrap.querySelector('[data-dt24-min]');
    const sync = () => {
      const next = combineDateTime24(dateEl?.value || '', hourEl?.value || '00', minEl?.value || '00', '00');
      if (hiddenEl) hiddenEl.value = next;
      if (typeof onChange === 'function') onChange(next, wrap);
    };
    [dateEl, hourEl, minEl].forEach((el) => {
      if (el) el.onchange = sync;
    });
  }

  function setDateTime24Value(wrapOrHiddenEl, valueStr, defaultHour = '05', defaultMin = '00') {
    if (!wrapOrHiddenEl) return;
    const wrap = wrapOrHiddenEl.classList?.contains('tur-dt24-wrap')
      ? wrapOrHiddenEl
      : wrapOrHiddenEl.closest?.('.tur-dt24-wrap');
    if (!wrap) return;
    const parts = splitDateTime24(valueStr, defaultHour, defaultMin);
    const normVal = parts.date ? combineDateTime24(parts.date, parts.hour, parts.minute, parts.second) : '';
    const hiddenEl = wrap.querySelector('[data-dt24-val]');
    const dateEl = wrap.querySelector('[data-dt24-date]');
    const hourEl = wrap.querySelector('[data-dt24-hour]');
    const minEl = wrap.querySelector('[data-dt24-min]');
    if (hiddenEl) hiddenEl.value = normVal;
    if (dateEl) dateEl.value = parts.date;
    if (hourEl) hourEl.value = parts.hour;
    if (minEl) minEl.value = parts.minute;
  }

  function sortEventStationsDefault(eventStations = [], eventId = '') {
    return (eventStations || [])
      .filter((s) => s && (!eventId || !s.eventId || s.eventId === eventId))
      .slice()
      .sort((a, b) => {
        const ac = String(a.stationCode || '').trim().toUpperCase();
        const bc = String(b.stationCode || '').trim().toUpperCase();
        const at = String(a.stationType || '').trim().toLowerCase();
        const bt = String(b.stationType || '').trim().toLowerCase();
        const aRank = (ac === 'CHECKIN' || at === 'checkin') ? -2 : ((ac === 'WRITER' || at === 'writer') ? -3 : ((ac === 'FINISH' || at === 'finish') ? 2 : 0));
        const bRank = (bc === 'CHECKIN' || bt === 'checkin') ? -2 : ((bc === 'WRITER' || bt === 'writer') ? -3 : ((bc === 'FINISH' || bt === 'finish') ? 2 : 0));
        if (aRank !== bRank) return aRank - bRank;
        const aKm = Number(a.distanceKm || 0);
        const bKm = Number(b.distanceKm || 0);
        if (aKm !== bKm) return aKm - bKm;
        return Number(a.orderIndex || 0) - Number(b.orderIndex || 0);
      });
  }

  function parseCategoryStationOrder(category) {
    const raw = category?.stationOrder;
    if (!raw) return [];
    let arr = [];
    if (Array.isArray(raw)) {
      arr = raw;
    } else if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) arr = parsed;
        } catch (_) { arr = trimmed.split(','); }
      } else {
        arr = trimmed.split(',');
      }
    }
    return arr.map((x) => String(x || '').trim()).filter(Boolean);
  }

  function parseCategoryStationRouteCodes(category, eventStations = []) {
    const orderTokens = parseCategoryStationOrder(category);
    if (orderTokens.length) {
      const evId = category?.eventId || '';
      const scoped = (eventStations || []).filter((s) => s && (!evId || !s.eventId || s.eventId === evId));
      const byId = new Map(scoped.map((s) => [String(s.stationId || '').trim(), s]));
      const byCode = new Map(scoped.map((s) => [String(s.stationCode || '').trim().toUpperCase(), s]));
      return orderTokens.map((tok) => {
        const hit = byId.get(tok) || byCode.get(tok.toUpperCase());
        return hit ? String(hit.stationCode || '').trim().toUpperCase() : tok.toUpperCase();
      }).filter(Boolean);
    }
    const raw = category?.stationRoute;
    if (!raw) return [];
    let arr = [];
    if (Array.isArray(raw)) {
      arr = raw;
    } else if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) arr = parsed;
        } catch (_) { arr = trimmed.split(','); }
      } else {
        arr = trimmed.split(',');
      }
    }
    return arr.map((x) => String(x || '').trim().toUpperCase()).filter(Boolean);
  }

  function getCategoryStations(eventId, categoryNameOrObj, eventStations = [], categories = [], { includeCheckin = true } = {}) {
    let cat = null;
    if (categoryNameOrObj && typeof categoryNameOrObj === 'object') {
      cat = categoryNameOrObj;
    } else {
      const key = String(categoryNameOrObj || '').trim();
      const evCats = (categories || []).filter((c) => c && (!eventId || !c.eventId || c.eventId === eventId));
      cat = evCats.find((c) => String(c.catId || '').trim() === key || String(c.name || '').trim() === key) || null;
    }
    const evId = eventId || cat?.eventId || '';
    const allScoped = sortEventStationsDefault(eventStations, evId)
      .filter((s) => String(s.stationCode || '').toUpperCase() !== 'WRITER' && String(s.stationType || '').toLowerCase() !== 'writer');
    const fallbackSorted = allScoped.filter((s) => includeCheckin || String(s.stationCode || '').toUpperCase() !== 'CHECKIN');

    const byId = new Map(allScoped.map((s) => [String(s.stationId || '').trim(), s]));
    const byCode = new Map(allScoped.map((s) => [String(s.stationCode || '').trim().toUpperCase(), s]));

    // 優先採用新版 stationOrder（支援 stationId 或 stationCode JSON 陣列，完整保留承辦人設定順序）
    const orderTokens = parseCategoryStationOrder(cat);
    if (orderTokens.length) {
      const out = [];
      orderTokens.forEach((tok) => {
        const st = byId.get(tok) || byCode.get(tok.toUpperCase());
        if (!st) return;
        if (!includeCheckin && String(st.stationCode || '').toUpperCase() === 'CHECKIN') return;
        out.push(st);
      });
      return out.length ? out : fallbackSorted;
    }

    // 向下相容舊版 stationRoute
    const legacyRaw = cat?.stationRoute;
    if (legacyRaw) {
      const codes = parseCategoryStationRouteCodes(cat, allScoped);
      if (codes.length) {
        const out = [];
        codes.forEach((cd) => {
          if (!includeCheckin && cd === 'CHECKIN') return;
          const st = byCode.get(cd);
          if (st) out.push(st);
        });
        if (out.length) return out;
      }
    }

    return fallbackSorted;
  }

  function getCategoryStationRoute(category, eventStations = [], { includeCheckin = false } = {}) {
    return getCategoryStations(category?.eventId || '', category, eventStations, [], { includeCheckin });
  }

  function hasCategoryCustomStationOrder(category) {
    return parseCategoryStationOrder(category).length > 0 || Boolean(String(category?.stationRoute || '').trim());
  }

  function isCategoryExpectedAtStation(category, stationCodeOrId, eventStations = []) {
    const rawKey = (stationCodeOrId && typeof stationCodeOrId === 'object')
      ? String(stationCodeOrId.stationCode || stationCodeOrId.stationId || '').trim()
      : String(stationCodeOrId || '').trim();
    const code = rawKey.toUpperCase();
    if (!code) return true;
    if (code === 'WRITER' || code === 'START') return true;
    if (!hasCategoryCustomStationOrder(category)) return true;

    const stList = getCategoryStations(category?.eventId || '', category, eventStations, [], { includeCheckin: true });
    if (!stList.length) return true;
    const rawId = (stationCodeOrId && typeof stationCodeOrId === 'object') ? String(stationCodeOrId.stationId || '').trim() : rawKey;
    const matched = stList.some((s) =>
      (rawId && String(s.stationId || '').trim() === rawId) ||
      String(s.stationCode || '').trim().toUpperCase() === code
    );
    if (matched) return true;
    // 若設定中僅列賽道站點未列 CHECKIN，仍預設允許 CHECKIN 報到
    if (code === 'CHECKIN') {
      const hasCheckinInOrder = stList.some((s) => String(s.stationCode || '').toUpperCase() === 'CHECKIN');
      return !hasCheckinInOrder;
    }
    return false;
  }

  function checkCategoryStationSequence(category, stationCodeOrId, eventStations = [], runnerLogs = []) {
    const stObj = (stationCodeOrId && typeof stationCodeOrId === 'object')
      ? stationCodeOrId
      : (eventStations || []).find((s) =>
          s && (!category?.eventId || !s.eventId || s.eventId === category.eventId) &&
          (String(s.stationId || '').trim() === String(stationCodeOrId || '').trim() ||
           String(s.stationCode || '').trim().toUpperCase() === String(stationCodeOrId || '').trim().toUpperCase())
        );
    const code = String(stObj?.stationCode || (typeof stationCodeOrId === 'string' ? stationCodeOrId : '')).trim().toUpperCase();
    const isExpected = isCategoryExpectedAtStation(category, stObj || code, eventStations);
    const trackRoute = getCategoryStations(category?.eventId || '', category, eventStations, [], { includeCheckin: false });
    const curIdx = trackRoute.findIndex((s) =>
      (stObj?.stationId && String(s.stationId || '') === String(stObj.stationId)) ||
      String(s.stationCode || '').trim().toUpperCase() === code
    );
    const lastTrackSt = trackRoute.length ? trackRoute[trackRoute.length - 1] : null;
    const isFinishStation = Boolean(
      code === 'FINISH' ||
      String(stObj?.stationType || '').toLowerCase() === 'finish' ||
      (lastTrackSt && curIdx >= 0 && curIdx === trackRoute.length - 1)
    );
    const skippedStations = [];
    if (isExpected && curIdx > 0) {
      const loggedCodes = new Set(
        (runnerLogs || [])
          .filter((l) => l && l.isValid !== false)
          .map((l) => String(l.stationCode || '').trim().toUpperCase())
      );
      for (let i = 0; i < curIdx; i++) {
        const prev = trackRoute[i];
        const prevCode = String(prev.stationCode || '').trim().toUpperCase();
        if (!prevCode || prevCode === 'CHECKIN' || prevCode === 'WRITER' || prevCode === code) continue;
        if (!loggedCodes.has(prevCode)) {
          skippedStations.push({ stationId: prev.stationId || '', stationCode: prevCode, name: prev.name || prevCode });
        }
      }
    }
    return {
      isExpected,
      isFinishStation,
      stationIndex: curIdx,
      totalTrackStations: trackRoute.length,
      skippedStations,
      prevStation: curIdx > 0 ? trackRoute[curIdx - 1] : null,
      nextStation: (curIdx >= 0 && curIdx + 1 < trackRoute.length) ? trackRoute[curIdx + 1] : null
    };
  }

  /**
   * 前後端一致之晶片感應／手動補登順序邏輯提示與嚴格時間防呆檢核
   * - 硬性攔截 (ok: false)：早於鳴槍起跑時間、時間倒流（早於等於前站／晚於等於後站／計圈早於等於上一圈）
   * - 軟性提示 (ok: true, level: 'warn')：未報到過站 [未報到過站]、跑錯站 [非本組站點]、漏刷前站 [漏過:站名]
   */
  function validateTimingSequence({
    event,
    participant,
    category = null,
    categories = [],
    stations = [],
    timingLogs = [],
    stationCode = '',
    sensedTime = '',
    excludeLogId = ''
  } = {}) {
    const emptyOk = {
      ok: true,
      level: 'ok',
      code: '',
      blockReason: '',
      conflictStation: '',
      conflictTime: '',
      warnings: [],
      noteTags: [],
      warningText: '',
      isOffRoute: false,
      isNotCheckedIn: false,
      skippedStations: []
    };
    const stCode = String(stationCode || '').trim().toUpperCase();
    if (!stCode || stCode === 'CHECKIN' || stCode === 'WRITER') return emptyOk;

    const senseDt = (sensedTime instanceof Date)
      ? sensedTime
      : (typeof sensedTime === 'number' && Number.isFinite(sensedTime) ? new Date(sensedTime) : parseDateTime(sensedTime));
    if (!senseDt || isNaN(senseDt.getTime())) {
      return {
        ...emptyOk,
        ok: false,
        level: 'error',
        code: 'INVALID_TIME',
        blockReason: '感應或補登時間格式無效（須為 YYYY-MM-DD HH:mm:ss）'
      };
    }
    const senseMs = senseDt.getTime();
    const senseStr = formatDateTime(senseDt);

    const catObj = category || (categories || []).find((c) => c && c.catId === participant?.catId) || null;
    const effStart = event ? getEffectiveParticipantRaceStart(event, participant, categories) : '';
    if (effStart) {
      const startDt = parseDateTime(effStart);
      if (startDt && senseMs < startDt.getTime()) {
        return {
          ...emptyOk,
          ok: false,
          level: 'error',
          code: 'BEFORE_RACE_START',
          conflictStation: '鳴槍起跑',
          conflictTime: effStart,
          blockReason: `時間防呆攔截：時間（${senseStr}）不可早於該組鳴槍起跑時間（${effStart}）！`
        };
      }
    }

    const evId = event?.eventId || participant?.eventId || '';
    const bibU = String(participant?.bibNumber || '').trim().toUpperCase();
    const exclId = String(excludeLogId || '').trim();
    const runnerValidLogs = (timingLogs || []).filter((l) =>
      l &&
      l.isValid !== false &&
      (!evId || l.eventId === evId) &&
      bibU &&
      String(l.bibNumber || '').trim().toUpperCase() === bibU &&
      (!exclId || String(l.logId || '').trim() !== exclId)
    );

    const isLap = String(event?.raceType || '').toLowerCase() === 'lap_timed';
    const warnings = [];
    const noteTags = [];
    let isOffRoute = false;
    let skippedStations = [];

    // 1. 嚴格時間倒流檢查（硬性攔截）
    if (isLap) {
      const lapLogs = runnerValidLogs
        .filter((l) => String(l.stationCode || '').trim().toUpperCase() === 'LAP')
        .map((l) => ({ log: l, ms: parseDateTime(l.sensedTime)?.getTime() ?? null }))
        .filter((x) => x.ms !== null)
        .sort((a, b) => a.ms - b.ms);
      if (stCode === 'LAP') {
        if (exclId) {
          const allLaps = (timingLogs || [])
            .filter((l) => l && l.isValid !== false && (!evId || l.eventId === evId) && String(l.bibNumber || '').trim().toUpperCase() === bibU && String(l.stationCode || '').trim().toUpperCase() === 'LAP')
            .map((l) => ({ log: l, ms: parseDateTime(l.sensedTime)?.getTime() ?? null }))
            .filter((x) => x.ms !== null)
            .sort((a, b) => a.ms - b.ms);
          const origIdx = allLaps.findIndex((x) => String(x.log.logId || '').trim() === exclId);
          const prevLap = origIdx > 0 ? allLaps[origIdx - 1] : null;
          const nextLap = (origIdx >= 0 && origIdx + 1 < allLaps.length) ? allLaps[origIdx + 1] : null;
          if (prevLap && senseMs <= prevLap.ms) {
            return {
              ...emptyOk,
              ok: false,
              level: 'error',
              code: 'LAP_TIME_REVERSAL',
              conflictStation: `第 ${origIdx} 圈`,
              conflictTime: prevLap.log.sensedTime,
              blockReason: `時間倒流攔截：本圈時間（${senseStr}）須嚴格晚於上一圈（第 ${origIdx} 圈 · ${prevLap.log.sensedTime}）！`
            };
          }
          if (nextLap && senseMs >= nextLap.ms) {
            return {
              ...emptyOk,
              ok: false,
              level: 'error',
              code: 'LAP_TIME_REVERSAL',
              conflictStation: `第 ${origIdx + 2} 圈`,
              conflictTime: nextLap.log.sensedTime,
              blockReason: `時間倒流攔截：本圈時間（${senseStr}）須嚴格早於下一圈（第 ${origIdx + 2} 圈 · ${nextLap.log.sensedTime}）！`
            };
          }
        } else if (lapLogs.length > 0) {
          const lastLap = lapLogs[lapLogs.length - 1];
          if (senseMs <= lastLap.ms) {
            return {
              ...emptyOk,
              ok: false,
              level: 'error',
              code: 'LAP_TIME_REVERSAL',
              conflictStation: `上一圈（第 ${lapLogs.length} 圈）`,
              conflictTime: lastLap.log.sensedTime,
              blockReason: `時間倒流攔截：本次計圈時間（${senseStr}）須嚴格晚於上一圈（第 ${lapLogs.length} 圈 · ${lastLap.log.sensedTime}）！`
            };
          }
        }
      } else if (stCode === 'FINISH' && lapLogs.length > 0) {
        const lastLap = lapLogs[lapLogs.length - 1];
        if (senseMs < lastLap.ms) {
          return {
            ...emptyOk,
            ok: false,
            level: 'error',
            code: 'TIME_REVERSAL_PREV',
            conflictStation: `最後一圈（第 ${lapLogs.length} 圈）`,
            conflictTime: lastLap.log.sensedTime,
            blockReason: `時間倒流攔截：完賽時間（${senseStr}）不可早於最後一圈（第 ${lapLogs.length} 圈 · ${lastLap.log.sensedTime}）！`
          };
        }
      }
    } else {
      const evStations = (stations || []).filter((s) => s && (!evId || !s.eventId || s.eventId === evId));
      const seqCheck = checkCategoryStationSequence(catObj, stCode, evStations, runnerValidLogs);
      const trackRoute = getCategoryStations(evId, catObj, evStations, categories, { includeCheckin: false });
      const curIdx = seqCheck.stationIndex;
      isOffRoute = Boolean(catObj && !seqCheck.isExpected);
      skippedStations = (!isOffRoute && Array.isArray(seqCheck.skippedStations)) ? seqCheck.skippedStations : [];

      if (!isOffRoute && curIdx >= 0) {
        // 檢查所有前站：本站時間不可早於或等於前一站已有紀錄
        for (let i = curIdx - 1; i >= 0; i--) {
          const prevSt = trackRoute[i];
          const prevCode = String(prevSt.stationCode || '').trim().toUpperCase();
          if (!prevCode || prevCode === stCode) continue;
          const prevLogs = runnerValidLogs
            .filter((l) => String(l.stationCode || '').trim().toUpperCase() === prevCode)
            .map((l) => ({ log: l, ms: parseDateTime(l.sensedTime)?.getTime() ?? null }))
            .filter((x) => x.ms !== null)
            .sort((a, b) => b.ms - a.ms);
          if (prevLogs.length && senseMs <= prevLogs[0].ms) {
            const stLabel = prevSt.name && prevSt.name !== prevCode ? `${prevCode} ${prevSt.name}` : prevCode;
            return {
              ...emptyOk,
              ok: false,
              level: 'error',
              code: 'TIME_REVERSAL_PREV',
              conflictStation: stLabel,
              conflictTime: prevLogs[0].log.sensedTime,
              blockReason: `時間倒流攔截：本站（${stCode} · ${senseStr}）不可早於或等於前站「${stLabel}」（${prevLogs[0].log.sensedTime}）！`
            };
          }
        }
        // 檢查所有後站：補登／修訂時間不可晚於或等於後一站已有紀錄
        for (let i = curIdx + 1; i < trackRoute.length; i++) {
          const nextSt = trackRoute[i];
          const nextCode = String(nextSt.stationCode || '').trim().toUpperCase();
          if (!nextCode || nextCode === stCode) continue;
          const nextLogs = runnerValidLogs
            .filter((l) => String(l.stationCode || '').trim().toUpperCase() === nextCode)
            .map((l) => ({ log: l, ms: parseDateTime(l.sensedTime)?.getTime() ?? null }))
            .filter((x) => x.ms !== null)
            .sort((a, b) => a.ms - b.ms);
          if (nextLogs.length && senseMs >= nextLogs[0].ms) {
            const stLabel = nextSt.name && nextSt.name !== nextCode ? `${nextCode} ${nextSt.name}` : nextCode;
            return {
              ...emptyOk,
              ok: false,
              level: 'error',
              code: 'TIME_REVERSAL_NEXT',
              conflictStation: stLabel,
              conflictTime: nextLogs[0].log.sensedTime,
              blockReason: `時間倒流攔截：本站（${stCode} · ${senseStr}）不可晚於或等於後站「${stLabel}」（${nextLogs[0].log.sensedTime}）！`
            };
          }
        }
      }
    }

    // 2. 軟性提示（照常寫入並加註備註標籤）
    const hasCheckinLog = runnerValidLogs.some((l) => String(l.stationCode || '').trim().toUpperCase() === 'CHECKIN');
    const isNotCheckedIn = Boolean(
      participant &&
      String(participant.checkinStatus || '').toLowerCase() !== 'checked_in' &&
      !hasCheckinLog
    );
    if (isNotCheckedIn) {
      warnings.push({ code: 'NOT_CHECKED_IN', label: '⚠️ 此選手尚未報到', tag: '[未報到過站]' });
      noteTags.push('[未報到過站]');
    }
    if (isOffRoute) {
      warnings.push({ code: 'OFF_ROUTE_STATION', label: '🟡 非本站應經組別', tag: '[非本組站點]' });
      noteTags.push('[非本組站點]');
    }
    if (skippedStations.length > 0) {
      const skippedNames = skippedStations.map((s) => s.name || s.stationCode).join('、');
      warnings.push({ code: 'SKIPPED_PREV_STATION', label: `⚠️ 前站未感應：${skippedNames}`, tag: `[漏過:${skippedNames}]` });
      noteTags.push(`[漏過:${skippedNames}]`);
    }

    return {
      ok: true,
      level: warnings.length ? 'warn' : 'ok',
      code: warnings.length ? warnings[0].code : '',
      blockReason: '',
      conflictStation: '',
      conflictTime: '',
      warnings,
      noteTags,
      warningText: warnings.map((w) => w.label).join(' ｜ '),
      isOffRoute,
      isNotCheckedIn,
      skippedStations
    };
  }

  function appendTimingNoteTags(baseNote, noteTags = []) {
    let out = String(baseNote || '').trim();
    (noteTags || []).forEach((tag) => {
      if (tag && !out.includes(tag)) {
        out = out ? `${out} ${tag}` : tag;
      }
    });
    return out;
  }

  function getExpectedCategoriesForStation(stationCode, categories = [], eventStations = []) {
    const list = (categories || []).filter(Boolean);
    const expectedCats = list.filter((c) => isCategoryExpectedAtStation(c, stationCode, eventStations));
    const isAllCategories = list.length > 0 && expectedCats.length === list.length;
    return { expectedCats, isAllCategories };
  }

  function suggestCategoryStationOrder(category, eventStations = []) {
    const evId = category?.eventId || '';
    const sorted = sortEventStationsDefault(eventStations, evId)
      .filter((s) => String(s.stationCode || '').toUpperCase() !== 'WRITER' && String(s.stationType || '').toLowerCase() !== 'writer');
    const catDist = Number(category?.distanceKm || 0);
    const picked = [];
    sorted.forEach((st) => {
      const code = String(st.stationCode || '').trim().toUpperCase();
      if (!code) return;
      const stType = String(st.stationType || '').toLowerCase();
      const stDist = Number(st.distanceKm || 0);
      if (code === 'CHECKIN' || stType === 'checkin' || code === 'FINISH' || stType === 'finish' || code === 'LAP' || stType === 'lap') {
        picked.push(st);
      } else if (catDist <= 0 || stDist <= 0 || stDist < catDist - 0.001) {
        picked.push(st);
      }
    });
    return picked;
  }

  function suggestCategoryStationRoute(category, eventStations = []) {
    return suggestCategoryStationOrder(category, eventStations)
      .map((st) => String(st.stationCode || '').trim().toUpperCase())
      .filter(Boolean)
      .join(',');
  }

  function getCategorySchedule(event, category) {
    const evStart = String(event?.raceStart || '').trim();
    const customStart = String(category?.customRaceStart || '').trim();
    const startStr = customStart || evStart;
    const startDt = startStr ? parseDateTime(startStr) : null;
    const startMs = startDt ? startDt.getTime() : null;
    const timeLimitHours = Number(category?.timeLimitHours || 0);
    const cutoffMs = (startMs !== null && isFinite(timeLimitHours) && timeLimitHours > 0)
      ? (startMs + Math.round(timeLimitHours * 3600000))
      : null;
    const cutoffStr = cutoffMs !== null ? formatDateTime(new Date(cutoffMs)) : '';
    const startDate = startStr ? startStr.slice(0, 10) : '';
    const cutoffDate = cutoffStr ? cutoffStr.slice(0, 10) : '';
    return {
      catId: category?.catId || '',
      name: category?.name || '',
      startStr,
      startMs,
      startDate,
      timeLimitHours: isFinite(timeLimitHours) && timeLimitHours > 0 ? timeLimitHours : 0,
      cutoffStr,
      cutoffMs,
      cutoffDate,
      isCustomStart: Boolean(customStart && customStart !== evStart),
      hasCustomField: Boolean(customStart),
      isCrossDayCutoff: Boolean(startDate && cutoffDate && cutoffDate !== startDate)
    };
  }

  function getEventScheduleSummary(event, categories = []) {
    const evStart = String(event?.raceStart || '').trim();
    const evCats = event
      ? (categories || []).filter((c) => c && c.eventId === event.eventId)
      : [];
    const items = evCats.map((c) => getCategorySchedule(event, c));

    let earliestStartMs = null;
    let earliestStartStr = '';
    let latestStartMs = null;
    let latestStartStr = '';
    let latestCutoffMs = null;
    let latestCutoffStr = '';
    const startTimeSet = new Set();
    const startDateSet = new Set();

    const considerStart = (sStr, sMs) => {
      if (!sStr || sMs === null) return;
      startTimeSet.add(sStr);
      if (sStr.length >= 10) startDateSet.add(sStr.slice(0, 10));
      if (earliestStartMs === null || sMs < earliestStartMs) {
        earliestStartMs = sMs;
        earliestStartStr = sStr;
      }
      if (latestStartMs === null || sMs > latestStartMs) {
        latestStartMs = sMs;
        latestStartStr = sStr;
      }
    };

    if (items.length > 0) {
      items.forEach((it) => {
        considerStart(it.startStr, it.startMs);
        if (it.cutoffMs !== null && (latestCutoffMs === null || it.cutoffMs > latestCutoffMs)) {
          latestCutoffMs = it.cutoffMs;
          latestCutoffStr = it.cutoffStr;
        }
      });
    }
    if (earliestStartMs === null && evStart) {
      const dt = parseDateTime(evStart);
      if (dt) considerStart(evStart, dt.getTime());
    }

    const distinctStartDates = [...startDateSet].sort((a, b) => a.localeCompare(b));
    const distinctStartTimes = [...startTimeSet].sort((a, b) => a.localeCompare(b));
    const isStaggered = distinctStartTimes.length > 1;
    const isMultiDay = distinctStartDates.length > 1;
    const dateRangeText = distinctStartDates.length > 1
      ? `${distinctStartDates[0]} ～ ${distinctStartDates[distinctStartDates.length - 1]}`
      : (distinctStartDates[0] || (evStart ? evStart.slice(0, 10) : ''));

    return {
      isStaggered,
      isMultiDay,
      earliestStartStr: earliestStartStr || evStart,
      earliestStartMs,
      latestStartStr: latestStartStr || evStart,
      latestStartMs,
      latestCutoffStr,
      latestCutoffMs,
      distinctStartDates,
      distinctStartTimes,
      dateRangeText,
      items
    };
  }

  function isUserEnabled(userOrVal) {
    const raw = (userOrVal && typeof userOrVal === 'object') ? userOrVal.enabled : userOrVal;
    if (raw === undefined || raw === null || raw === '') return true; // 舊表補欄空白預設啟用，避免整表誤停用
    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'number') return !isNaN(raw) && raw !== 0;
    const s = String(raw).trim().toLowerCase();
    if (!s) return true;
    if (['0', 'false', 'no', 'n', 'off', 'disabled', '停用', '已停用', '否'].includes(s)) return false;
    if (['1', 'true', 'yes', 'y', 'on', 'enabled', '啟用', '啟用中', '是'].includes(s)) return true;
    const num = Number(s);
    return !isNaN(num) ? num !== 0 : true;
  }

  function normalizeUserRecord(u) {
    if (!u || typeof u !== 'object') return u;
    const rawRole = String(u.role || '').trim().toLowerCase();
    return {
      ...u,
      username: String(u.username || '').trim(),
      passwordHash: String(u.passwordHash ?? '').trim(),
      displayName: String(u.displayName || u.username || '').trim(),
      role: rawRole,
      parentOrganizer: String(u.parentOrganizer || '').trim(),
      allowedEventId: String(u.allowedEventId || 'ALL').trim() || 'ALL',
      allowedStation: String(u.allowedStation || 'ALL').trim() || 'ALL',
      enabled: isUserEnabled(u.enabled) ? 1 : 0,
      email: String(u.email || '').trim()
    };
  }

  function isValidRunnerName(name) {
    const s = String(name || '').trim();
    return s.length >= 2 && s.length <= 40 && !/[<>|\d]/.test(s);
  }

  // 若要部署至 GitHub Pages / Vercel 讓所有跑者與作業人員免設定自動連線，請將 GAS /exec 網址貼於此處：
  // 目前尚未開通線上金流，預設全面鎖定「實體銀行轉帳（核對末五碼）」防止誤選；未來完成串接後改為 true 即可啟用
  const PAYUNi_FEATURE_ENABLED = true;

  const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbwPoUdjUz_jGTbATwsqTWbydoFW9ycoXb0jx0EY52GYLMRLJ81zUeqKZgKkb0lWwNOd/exec';

  /* --------------------------------------------------------------------------
   * 0. Official TUR Logo Lazy Loader (按需載入 350KB 透明去背圖，不阻塞首屏載入)
   * -------------------------------------------------------------------------- */
  let turLogoImg = null;
  let turLogoReady = false;
  let turLogoLoading = false;
  const logoListeners = [];

  function loadTurLogoImageNow() {
    if (typeof Image === 'undefined' || turLogoReady) return;
    const src = global.TUR_LOGO_DATA_URI || 'assets/tur-logo-official.png';
    const img = new Image();
    img.onload = () => {
      turLogoImg = img;
      turLogoReady = true;
      turLogoLoading = false;
      const pending = logoListeners.splice(0, logoListeners.length);
      pending.forEach((fn) => { try { fn(img); } catch (_) {} });
    };
    img.onerror = () => { turLogoLoading = false; };
    img.src = src;
  }

  function ensureTurLogoLoaded() {
    if (typeof Image === 'undefined' || turLogoReady || turLogoLoading) return;
    turLogoLoading = true;
    if (global.TUR_LOGO_DATA_URI) {
      loadTurLogoImageNow();
      return;
    }
    ensureAppModule('logo').then(() => {
      loadTurLogoImageNow();
    }).catch(() => {
      loadTurLogoImageNow();
    });
  }

  function onLogoReady(fn) {
    if (typeof fn !== 'function') return;
    if (turLogoReady && turLogoImg) fn(turLogoImg);
    else {
      if (logoListeners.length < 64 && !logoListeners.includes(fn)) {
        logoListeners.push(fn);
      }
      ensureTurLogoLoaded();
    }
  }

  function drawTurLogoBadge(ctx, x, y, w, h, borderColor = '#f59e0b', opts = {}) {
    if (!turLogoImg || !turLogoReady) {
      ensureTurLogoLoaded();
      return;
    }
    ctx.save();
    // 去背透明 TUR LOGO 直接融合於證書底圖（不再加白色矩形外框）
    const isLightBg = Boolean(opts && opts.lightBg);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (isLightBg) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2;
    } else {
      ctx.shadowColor = 'rgba(56, 189, 248, 0.42)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2;
    }
    const scale = Math.min(w / turLogoImg.width, h / turLogoImg.height);
    const dw = turLogoImg.width * scale;
    const dh = turLogoImg.height * scale;
    ctx.drawImage(turLogoImg, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }

  /* --------------------------------------------------------------------------
   * 1. Date / Integer-Second Time Utilities & Cloud Clock Sync (自動校時補償)
   * -------------------------------------------------------------------------- */
  const CLOCK_OFFSET_STORAGE_KEY = 'TUR_CLOCK_OFFSET_MS';
  let _clockOffsetMs = (() => {
    try {
      const raw = global.localStorage ? global.localStorage.getItem(CLOCK_OFFSET_STORAGE_KEY) : null;
      const n = Number(raw);
      return Number.isFinite(n) ? Math.round(n) : 0;
    } catch (_) { return 0; }
  })();
  let _clockOffsetListener = null;

  function getSyncedNow() {
    return Date.now() + _clockOffsetMs;
  }

  function getSyncedDate() {
    return new Date(getSyncedNow());
  }

  function getClockOffsetMs() {
    return _clockOffsetMs;
  }

  function getClockDriftStatus() {
    const offsetMs = _clockOffsetMs;
    const absSec = Math.round(Math.abs(offsetMs) / 1000);
    // offsetMs = (serverTime + rtt/2) - t1；< 0 代表本機比標準時間快，> 0 代表本機比標準時間慢
    const direction = offsetMs < 0 ? '快' : '慢';
    const severity = absSec > 10 ? 'red' : (absSec > 3 ? 'orange' : 'ok');
    return {
      offsetMs,
      absSec,
      direction,
      severity,
      shouldWarn: absSec > 3,
      message: absSec > 3
        ? `⚠️ 本機時間${direction} ${absSec} 秒，已自動以雲端標準時間補償計時`
        : ''
    };
  }

  function setClockOffsetListener(fn) {
    _clockOffsetListener = typeof fn === 'function' ? fn : null;
  }

  function updateClockOffsetFromResponse(serverTimeVal, t0, t1) {
    if (serverTimeVal === undefined || serverTimeVal === null || serverTimeVal === '') return false;
    let serverMs = NaN;
    if (typeof serverTimeVal === 'number' && Number.isFinite(serverTimeVal) && serverTimeVal > 1e12) {
      serverMs = serverTimeVal;
    } else if (typeof serverTimeVal === 'string') {
      const num = Number(serverTimeVal);
      if (Number.isFinite(num) && num > 1e12) {
        serverMs = num;
      } else {
        const dt = parseDateTime(serverTimeVal);
        if (dt) serverMs = dt.getTime();
      }
    }
    if (!Number.isFinite(serverMs) || serverMs <= 1e12) return false;
    const rtt = Number(t1) - Number(t0);
    // 若 RTT > 5000ms 略過本次校時樣本，避免網路塞車汙染誤差補償
    if (!Number.isFinite(rtt) || rtt < 0 || rtt > 5000) return false;
    const nextOffset = Math.round((serverMs + rtt / 2) - t1);
    _clockOffsetMs = nextOffset;
    try {
      if (global.localStorage) global.localStorage.setItem(CLOCK_OFFSET_STORAGE_KEY, String(nextOffset));
    } catch (_) {}
    if (_clockOffsetListener) {
      try { _clockOffsetListener(getClockDriftStatus()); } catch (_) {}
    }
    return true;
  }

  function pad2(n) { return String(Math.floor(Math.abs(Number(n) || 0))).padStart(2, '0'); }

  function formatDateTime(d = getSyncedDate()) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }

  function parseDateTime(str) {
    if (!str) return null;
    const raw = String(str).trim();
    const dateOnly = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (dateOnly) {
      const dt = new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), 0, 0, 0);
      return isNaN(dt.getTime()) ? null : dt;
    }
    const localDt = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
    if (localDt) {
      const dt = new Date(Number(localDt[1]), Number(localDt[2]) - 1, Number(localDt[3]), Number(localDt[4]), Number(localDt[5]), Number(localDt[6] || 0));
      return isNaN(dt.getTime()) ? null : dt;
    }
    const dt = new Date(raw.replace(' ', 'T'));
    return isNaN(dt.getTime()) ? null : dt;
  }

  function formatDuration(totalSec) {
    if (totalSec === null || totalSec === undefined || isNaN(totalSec)) return '--:--:--';
    const neg = totalSec < 0;
    const s = Math.abs(Math.round(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${neg ? '-' : ''}${pad2(h)}:${pad2(m)}:${pad2(sec)}`;
  }

  function formatPace(seconds, km) {
    if (!km || km <= 0 || !seconds || seconds <= 0) return '--:--';
    const secPerKm = Math.round(seconds / km);
    return `${Math.floor(secPerKm / 60)}:${pad2(secPerKm % 60)}/km`;
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function maskIdCard(id) {
    const s = String(id || '').trim().toUpperCase();
    if (!s) return '';
    if (s.length >= 7) return `${s.slice(0, 3)}****${s.slice(-3)}`;
    if (s.length >= 5) return `${s.slice(0, 2)}****${s.slice(-1)}`;
    return `${s[0]}****`;
  }

  function maskPhone(phone) {
    const s = String(phone || '').trim();
    if (!s) return '';
    if (s.length >= 8) return `${s.slice(0, 4)}***${s.slice(-3)}`;
    if (s.length >= 5) return `${s.slice(0, 2)}***${s.slice(-1)}`;
    return `${s[0]}***`;
  }

  function maskNdefPayload(payload) {
    const s = String(payload || '').trim();
    if (!s) return '';
    if (s.includes('|')) {
      const parts = s.split('|');
      parts[1] = maskIdCard(parts[1]);
      return parts.join('|');
    }
    return s;
  }

  function formatDistanceKm(val) {
    const n = Number(val);
    if (!isFinite(n) || isNaN(n)) return '0';
    return String(Number(n.toFixed(3)));
  }

  function normalizeExcelDate(val) {
    if (val === null || val === undefined || val === '') return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      return `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())}`;
    }
    if (typeof val === 'number' && isFinite(val) && val > 1000 && val < 90000) {
      // Excel serial date (1900 epoch with Lotus 1-2-3 leap year bug offset 25569)
      const utcMs = Math.round((val - 25569) * 86400 * 1000);
      const d = new Date(utcMs);
      if (!isNaN(d.getTime())) {
        return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
      }
    }
    const s = String(val).trim();
    if (!s) return '';
    // Pure numeric string representing Excel serial date
    if (/^\d{4,5}(\.\d+)?$/.test(s)) {
      const num = Number(s);
      if (num > 1000 && num < 90000) return normalizeExcelDate(num);
    }
    // YYYY-M-D or YYYY/M/D or YYYY.M.D (with optional time)
    const m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
    if (m) {
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      if (y >= 1900 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return `${y}-${pad2(mo)}-${pad2(d)}`;
      }
    }
    // 中文西元日期：2025年11月8日
    const mZh = s.match(/^(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?/);
    if (mZh) {
      const y = Number(mZh[1]), mo = Number(mZh[2]), d = Number(mZh[3]);
      if (y >= 1900 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return `${y}-${pad2(mo)}-${pad2(d)}`;
      }
    }
    // 民國日期：114/11/08、114-11-08、114.11.08、民國114年11月8日、1141108
    const mRocSep = s.match(/^(?:民國)?\s*(\d{2,3})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})\s*日?/);
    if (mRocSep) {
      const y = Number(mRocSep[1]) + 1911, mo = Number(mRocSep[2]), d = Number(mRocSep[3]);
      if (y >= 1980 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return `${y}-${pad2(mo)}-${pad2(d)}`;
      }
    }
    const mRoc7 = s.match(/^(\d{3})(\d{2})(\d{2})$/);
    if (mRoc7) {
      const y = Number(mRoc7[1]) + 1911, mo = Number(mRoc7[2]), d = Number(mRoc7[3]);
      if (y >= 1980 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return `${y}-${pad2(mo)}-${pad2(d)}`;
      }
    }
    // YYYYMMDD
    const m8 = s.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (m8) {
      const y = Number(m8[1]), mo = Number(m8[2]), d = Number(m8[3]);
      if (y >= 1900 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return `${y}-${pad2(mo)}-${pad2(d)}`;
      }
    }
    // Try native Date parse as last resort
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 1900 && parsed.getFullYear() <= 2100) {
      return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`;
    }
    return s;
  }

  function normalizeFinishTime(val) {
    if (val === null || val === undefined || val === '') return '';
    if (typeof val === 'number' && isFinite(val) && val >= 0 && val < 100) {
      const totalSec = Math.round(val * 86400);
      return formatDuration(totalSec);
    }
    if (val instanceof Date && !isNaN(val.getTime())) {
      const y = val.getFullYear();
      if (y === 1899 || y === 1900) {
        const baseMs = Date.UTC(1899, 11, 30, 0, 0, 0);
        const curMs = Date.UTC(y, val.getMonth(), val.getDate(), val.getHours(), val.getMinutes(), val.getSeconds());
        const diffSec = Math.max(0, Math.round((curMs - baseMs) / 1000));
        return formatDuration(diffSec);
      }
      return `${pad2(val.getHours())}:${pad2(val.getMinutes())}:${pad2(val.getSeconds())}`;
    }
    let s = String(val).trim();
    if (!s) return '';
    if (/^\d*\.\d+$/.test(s)) {
      const num = Number(s);
      if (isFinite(num) && num >= 0 && num < 100) {
        return formatDuration(Math.round(num * 86400));
      }
    }
    // 中文時間格式：12小時35分20秒、12時35分20秒、35分20秒、1天6小時15分10秒
    const zhDay = s.match(/^(?:(\d+)\s*[天日]\s*)?(?:(\d{1,3})\s*(?:小時|時)\s*)?(?:(\d{1,2})\s*(?:分鐘|分)\s*)?(?:(\d{1,2})(?:\.\d+)?\s*秒)?$/);
    if (zhDay && /[天日時分秒]/.test(s) && (zhDay[1] || zhDay[2] || zhDay[3] || zhDay[4])) {
      const days = Number(zhDay[1] || 0);
      const hrs = Number(zhDay[2] || 0) + days * 24;
      const mins = Number(zhDay[3] || 0);
      const secs = Number(zhDay[4] || 0);
      return formatDuration(hrs * 3600 + mins * 60 + secs);
    }
    // 剝除 Google Sheets / Excel 帶入之日期前綴；若為 1899-12-31 起之多日超馬 duration，精準換算累計小時數
    const dtPrefix = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})[T\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/i);
    if (dtPrefix) {
      const yr = Number(dtPrefix[1]);
      const mo = Number(dtPrefix[2]);
      const da = Number(dtPrefix[3]);
      const hh = Number(dtPrefix[4]);
      const mm = Number(dtPrefix[5]);
      const ss = Number(dtPrefix[6] || 0);
      if (yr === 1899 || yr === 1900) {
        const baseMs = Date.UTC(1899, 11, 30, 0, 0, 0);
        const curMs = Date.UTC(yr, mo - 1, da, hh, mm, ss);
        if (curMs >= baseMs) {
          return formatDuration(Math.round((curMs - baseMs) / 1000));
        }
      }
      return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
    }
    // 若夾帶日期與時間（空白分隔），僅擷取時間段落
    const embeddedTime = s.match(/(?:^|\s)(\d{1,3}):(\d{2}):(\d{2})(?:\.\d+)?(?:\s|$)/);
    if (embeddedTime && /\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}/.test(s)) {
      return `${pad2(Number(embeddedTime[1]))}:${pad2(Number(embeddedTime[2]))}:${pad2(Number(embeddedTime[3]))}`;
    }
    const m3 = s.match(/^(\d{1,3}):(\d{1,2}):(\d{1,2})(?:\.\d+)?$/);
    if (m3) return `${pad2(Number(m3[1]))}:${pad2(Number(m3[2]))}:${pad2(Number(m3[3]))}`;
    const m2 = s.match(/^(\d{1,3}):(\d{1,2})$/);
    if (m2) return `${pad2(Number(m2[1]))}:${pad2(Number(m2[2]))}:00`;
    return s;
  }

  function isFinishedStatus(status) {
    const s = String(status || '').trim().toUpperCase();
    return ['FINISH', 'FINISHED', 'FINISHER', '完賽', '已完成', '合格', 'PASS', 'OK'].includes(s);
  }

  function isValidIdCard10(id) {
    const s = String(id || '').trim().toUpperCase();
    return /^[A-Z0-9]{10}$/.test(s);
  }

  function getNextOperatorUsername(users = []) {
    let maxNum = 0;
    (users || []).forEach((u) => {
      const m = String(u?.username || '').trim().toLowerCase().match(/^op(\d{3,})$/);
      if (m) {
        const n = Number(m[1]);
        if (n > maxNum) maxNum = n;
      }
    });
    return `op${String(maxNum + 1).padStart(3, '0')}`;
  }

  function buildAutoStationOperatorUser({ event, station, users = [], fallbackOwner = '', defaultPassword = '1234' } = {}) {
    if (!event || !station) return null;
    const code = String(station.stationCode || '').trim().toUpperCase();
    if (!code) return null;
    const username = getNextOperatorUsername(users);
    const stName = String(station.name || '').trim();
    const displayName = stName
      ? (stName.toUpperCase().startsWith(code) ? stName : `${code} ${stName}`)
      : `${code} 作業員`;
    return {
      username,
      passwordHash: String(defaultPassword || '1234'),
      displayName,
      role: 'operator',
      parentOrganizer: String(event.ownerUsername || fallbackOwner || '').trim(),
      allowedEventId: String(event.eventId || '').trim(),
      allowedStation: code,
      enabled: 1
    };
  }

  /* --------------------------------------------------------------------------
   * 2. 28 組中文複姓與英文姓名拆併、中文賽名自動英譯、身分證檢核 & SHA-256
   * -------------------------------------------------------------------------- */
  const COMPOUND_SURNAMES_28 = [
    '歐陽', '司馬', '諸葛', '上官', '皇甫', '令狐', '東方', '獨孤', '南宮', '慕容',
    '夏侯', '公孫', '長孫', '宇文', '尉遲', '鮮于', '司徒', '司空', '軒轅', '端木',
    '百里', '呼延', '太史', '申屠', '公羊', '澹台', '濮陽', '鍾離'
  ];

  function splitFullName(fullName) {
    const s = String(fullName || '').trim();
    if (!s) return { lastName: '', firstName: '' };
    if (/[a-zA-Z]/.test(s) && s.includes(' ')) {
      const parts = s.split(/\s+/);
      return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
    }
    for (const cs of COMPOUND_SURNAMES_28) {
      if (s.startsWith(cs) && s.length > cs.length) {
        return { lastName: cs, firstName: s.slice(cs.length) };
      }
    }
    if (/^[\u4e00-\u9fff]{2,5}$/.test(s)) {
      return { lastName: s.slice(0, 1), firstName: s.slice(1) };
    }
    return { lastName: s, firstName: '' };
  }

  function mergeNameParts(lastName, firstName) {
    const l = String(lastName || '').trim();
    const f = String(firstName || '').trim();
    if (!l) return f;
    if (!f) return l;
    if (/^[a-zA-Z\s.-]+$/.test(l + f)) return `${f} ${l}`.trim();
    return `${l}${f}`;
  }

  const EVENT_EN_DICT_RAW = [
    // 品牌與系列專名
    ['TUR 台灣超級跑者', 'TUR Taiwan Ultra Runners'], ['台灣超級跑者', 'TUR'], ['臺灣超級跑者', 'TUR'],
    ['台灣超級馬拉松運動協會', 'TUR'], ['臺灣超級馬拉松運動協會', 'TUR'],
    ['台灣超馬協會', 'TUR'], ['臺灣超馬協會', 'TUR'], ['跑管家', 'TUR'],
    ['八百壯士', '800 Warriors'], ['英雄榜', 'Hall of Fame'],
    // 賽制與距離類型
    ['超級馬拉松', 'Ultra Marathon'], ['超馬賽', 'Ultra Marathon'], ['超馬', 'Ultra Marathon'],
    ['全程馬拉松', 'Full Marathon'], ['半程馬拉松', 'Half Marathon'],
    ['全馬', 'Full Marathon'], ['半馬', 'Half Marathon'], ['馬拉松', 'Marathon'],
    ['繞圈計時賽', 'Lap Timed Race'], ['計時繞圈賽', 'Lap Timed Race'], ['計時賽', 'Timed Race'],
    ['繞圈挑戰賽', 'Lap Challenge'], ['繞圈賽', 'Lap Ultra'], ['繞圈', 'Lap'],
    ['越野超級馬拉松', 'Trail Ultra Marathon'], ['越野超馬', 'Trail Ultra'],
    ['越野挑戰賽', 'Trail Challenge'], ['越野馬拉松', 'Trail Marathon'],
    ['越野賽', 'Trail Run'], ['越野跑', 'Trail Run'], ['越野', 'Trail'],
    ['山徑挑戰賽', 'Trail Challenge'], ['山徑賽', 'Trail Run'], ['山徑', 'Trail'],
    ['古道挑戰賽', 'Historic Trail Challenge'], ['古道', 'Historic Trail'],
    ['登高賽', 'Hill Climb'], ['爬坡賽', 'Hill Climb'], ['接力賽', 'Relay'], ['接力', 'Relay'],
    ['耐力挑戰賽', 'Endurance Challenge'], ['耐力賽', 'Endurance Race'], ['耐力盃', 'Endurance Cup'], ['耐力', 'Endurance'],
    ['挑戰邀請賽', 'Challenge Invitational'], ['邀請賽', 'Invitational'], ['挑戰賽', 'Challenge'], ['挑戰', 'Challenge'],
    ['錦標賽', 'Championship'], ['菁英賽', 'Elite Race'], ['菁英', 'Elite'],
    ['嘉年華', 'Festival'], ['紀念賽', 'Memorial'], ['紀念盃', 'Memorial Cup'],
    ['公益路跑', 'Charity Run'], ['慈善路跑', 'Charity Run'], ['公益', 'Charity'], ['慈善', 'Charity'],
    ['巡迴賽', 'Tour'], ['聯賽', 'League'], ['公開賽', 'Open'], ['經典賽', 'Classic'],
    ['體驗賽', 'Fun Run'], ['體驗組', 'Fun Run'], ['體驗', 'Fun Run'],
    ['團練賽', 'Group Run'], ['團練', 'Group Run'], ['路跑賽', 'Road Run'], ['路跑', 'Road Run'],
    ['健走', 'Walk'], ['慢跑', 'Jogging'], ['百K', '100K'], ['百k', '100K'], ['百公里', '100K'],
    ['盃', 'Cup'], ['賽', 'Race'],
    // 國際／規模／跨區域路線
    ['國際', 'International'], ['全國', 'National'], ['全台', 'All-Taiwan'], ['全臺', 'All-Taiwan'],
    ['環島', 'Round-Island'], ['環台', 'Around Taiwan'], ['環臺', 'Around Taiwan'],
    ['環湖', 'Around-the-Lake'], ['環潭', 'Around-the-Lake'], ['環山', 'Mountain Loop'],
    ['橫越台灣', 'Trans-Taiwan'], ['橫越臺灣', 'Trans-Taiwan'], ['橫越', 'Cross'], ['橫貫', 'Cross-Island'],
    ['縱走', 'Traverse'], ['雙北', 'Greater Taipei'], ['花東縱谷', 'East Rift Valley'],
    ['東海岸', 'East Coast'], ['北海岸', 'North Coast'], ['西海岸', 'West Coast'], ['東北角', 'Northeast Coast'],
    ['北橫', 'Northern Cross-Island'], ['中橫', 'Central Cross-Island'], ['南橫', 'Southern Cross-Island'],
    ['北宜', 'Beiyi'], ['蘇花', 'Suhua'], ['台1線', 'Prov. Hwy 1'], ['台9線', 'Prov. Hwy 9'], ['台11線', 'Prov. Hwy 11'],
    // 時段／季節／節慶／風景主題
    ['元旦', 'New Year'], ['新春', 'Spring Festival'], ['新年', 'New Year'], ['跨年', 'New Year Eve'],
    ['春季', 'Spring'], ['夏季', 'Summer'], ['秋季', 'Autumn'], ['冬季', 'Winter'],
    ['春', 'Spring'], ['夏', 'Summer'], ['秋', 'Autumn'], ['冬', 'Winter'],
    ['中秋', 'Mid-Autumn'], ['國慶', 'National Day'], ['雙十', 'Double Tenth'], ['聖誕', 'Christmas'],
    ['星光', 'Starlight'], ['跨夜', 'Overnight'], ['夜跑', 'Night Run'], ['夜間', 'Night'], ['夜晚', 'Night'],
    ['晨跑', 'Morning Run'], ['清晨', 'Morning'], ['迎曙光', 'Sunrise'], ['曙光', 'Sunrise'], ['日出', 'Sunrise'],
    ['夕陽', 'Sunset'], ['日落', 'Sunset'], ['海風', 'Sea Breeze'],
    ['海濱', 'Coastal'], ['海岸', 'Coastal'], ['海邊', 'Seaside'], ['河濱', 'Riverside'], ['河岸', 'Riverside'],
    ['水庫', 'Reservoir'], ['國家公園', 'National Park'], ['運動公園', 'Sports Park'], ['森林公園', 'Forest Park'],
    ['公園', 'Park'], ['森林', 'Forest'], ['峽谷', 'Gorge'], ['溫泉', 'Hot Spring'],
    ['賞櫻', 'Cherry Blossom'], ['櫻花', 'Cherry Blossom'], ['桐花', 'Tung Blossom'], ['稻浪', 'Rice Field'],
    ['親子', 'Family'], ['女子', 'Women'], ['男子', 'Men'], ['分齡', 'Age Group'],
    // 全台 22 縣市與國家
    ['台灣', 'Taiwan'], ['臺灣', 'Taiwan'], ['中華民國', 'Taiwan'],
    ['新北市', 'New Taipei'], ['新北', 'New Taipei'],
    ['台北市', 'Taipei'], ['臺北市', 'Taipei'], ['台北', 'Taipei'], ['臺北', 'Taipei'],
    ['基隆市', 'Keelung'], ['基隆', 'Keelung'],
    ['桃園市', 'Taoyuan'], ['桃園', 'Taoyuan'],
    ['新竹縣', 'Hsinchu'], ['新竹市', 'Hsinchu'], ['新竹', 'Hsinchu'],
    ['苗栗縣', 'Miaoli'], ['苗栗', 'Miaoli'],
    ['台中市', 'Taichung'], ['臺中市', 'Taichung'], ['台中', 'Taichung'], ['臺中', 'Taichung'],
    ['彰化縣', 'Changhua'], ['彰化', 'Changhua'],
    ['南投縣', 'Nantou'], ['南投', 'Nantou'],
    ['雲林縣', 'Yunlin'], ['雲林', 'Yunlin'],
    ['嘉義縣', 'Chiayi'], ['嘉義市', 'Chiayi'], ['嘉義', 'Chiayi'],
    ['台南市', 'Tainan'], ['臺南市', 'Tainan'], ['台南', 'Tainan'], ['臺南', 'Tainan'],
    ['高雄市', 'Kaohsiung'], ['高雄', 'Kaohsiung'],
    ['屏東縣', 'Pingtung'], ['屏東', 'Pingtung'],
    ['宜蘭縣', 'Yilan'], ['宜蘭', 'Yilan'],
    ['花蓮縣', 'Hualien'], ['花蓮', 'Hualien'],
    ['台東縣', 'Taitung'], ['臺東縣', 'Taitung'], ['台東', 'Taitung'], ['臺東', 'Taitung'],
    ['澎湖縣', 'Penghu'], ['澎湖', 'Penghu'],
    ['金門縣', 'Kinmen'], ['金門', 'Kinmen'],
    ['連江縣', 'Matsu'], ['連江', 'Matsu'], ['馬祖', 'Matsu'],
    // 120+ 台灣經典路跑／超馬地標、水庫、山岳、鄉鎮
    ['阿公店水庫', 'Agongdian Reservoir'], ['阿公店', 'Agongdian'],
    ['冬山河', 'Dongshan River'], ['冬山', 'Dongshan'],
    ['太魯閣峽谷', 'Taroko Gorge'], ['太魯閣', 'Taroko'],
    ['陽明山', 'Yangmingshan'], ['擎天崗', 'Qingtiangang'], ['貓空', 'Maokong'],
    ['大佳河濱', 'Dajia Riverside'], ['大佳', 'Dajia'], ['美堤', 'Meiti'], ['大稻埕', 'Dadaocheng'],
    ['碧潭', 'Bitan'], ['新店', 'Xindian'], ['淡水', 'Tamsui'], ['八里', 'Bali'],
    ['三芝', 'Sanzhi'], ['石門水庫', 'Shimen Reservoir'], ['石門', 'Shimen'], ['金山', 'Jinshan'], ['萬里', 'Wanli'],
    ['貢寮', 'Gongliao'], ['福隆', 'Fulong'], ['十分', 'Shifen'], ['平溪', 'Pingxi'],
    ['瑞芳', 'Ruifang'], ['九份', 'Jiufen'], ['烏來', 'Wulai'], ['坪林', 'Pinglin'],
    ['石碇', 'Shiding'], ['汐止', 'Xizhi'], ['板橋', 'Banqiao'], ['三重', 'Sanchong'], ['林口', 'Linkou'],
    ['拉拉山', 'Lalashan'], ['角板山', 'Jiaobanshan'], ['大溪', 'Daxi'], ['龍潭', 'Longtan'], ['石門', 'Shimen'], ['永安', 'Yongan'], ['復興', 'Fuxing'],
    ['竹北', 'Zhubei'], ['南寮', 'Nanliao'], ['內灣', 'Neiwan'], ['司馬庫斯', 'Smangus'], ['關西', 'Guanxi'], ['北埔', 'Beipu'], ['尖石', 'Jianshi'], ['五峰', 'Wufeng'],
    ['雪霸', 'Shei-Pa'], ['三義', 'Sanyi'], ['大湖', 'Dahu'], ['南庄', 'Nanzhuang'], ['通霄', 'Tongxiao'], ['苑裡', 'Yuanli'], ['竹南', 'Zhunan'],
    ['大雪山', 'Dasyueshan'], ['谷關', 'Guguan'], ['梨山', 'Lishan'], ['武陵', 'Wuling'], ['福壽山', 'Fushoushan'],
    ['東勢', 'Dongshi'], ['大甲', 'Dajia'], ['高美濕地', 'Gaomei Wetlands'], ['高美', 'Gaomei'], ['清水', 'Qingshui'], ['后里', 'Houli'], ['霧峰', 'Wufeng'], ['新社', 'Xinshe'], ['大坑', 'Dakeng'],
    ['八卦山', 'Baguashan'], ['田中', 'Tianzhong'], ['鹿港', 'Lukang'], ['二水', 'Ershui'], ['員林', 'Yuanlin'], ['王功', 'Wanggong'],
    ['日月潭', 'Sun Moon Lake'], ['合歡山', 'Hehuanshan'], ['武嶺', 'Wuling'], ['清境', 'Cingjing'],
    ['溪頭', 'Xitou'], ['杉林溪', 'Sun Link Sea'], ['集集', 'Jiji'], ['埔里', 'Puli'], ['奧萬大', 'Aowanda'], ['魚池', 'Yuchi'], ['信義', 'Xinyi'], ['仁愛', 'Renai'],
    ['古坑', 'Gukeng'], ['虎尾', 'Huwei'], ['北港', 'Beigang'], ['斗六', 'Douliu'], ['西螺', 'Xiluo'],
    ['玉山', 'Yushan'], ['阿里山', 'Alishan'], ['奮起湖', 'Fenqihu'], ['東石', 'Dongshi'], ['布袋', 'Budai'],
    ['故宮南院', 'Southern Branch NPM'], ['梅山', 'Meishan'], ['民雄', 'Minxiong'], ['竹崎', 'Zhuqi'],
    ['曾文水庫', 'Zengwen Reservoir'], ['曾文', 'Zengwen'], ['烏山頭', 'Wushantou'], ['關子嶺', 'Guanziling'],
    ['安平', 'Anping'], ['七股', 'Qigu'], ['左鎮', 'Zuozhen'], ['新化', 'Xinhua'], ['玉井', 'Yujing'], ['白河', 'Baihe'], ['鹽水', 'Yanshui'],
    ['澄清湖', 'Chengcing Lake'], ['美濃', 'Meinong'], ['旗山', 'Qishan'], ['茂林', 'Maolin'], ['藤枝', 'Tengzhi'],
    ['西子灣', 'Sizihwan'], ['愛河', 'Love River'], ['旗津', 'Cijin'], ['佛光山', 'Fo Guang Shan'],
    ['岡山', 'Gangshan'], ['燕巢', 'Yanchao'], ['六龜', 'Liugui'], ['寶來', 'Baolai'], ['甲仙', 'Jiaxian'], ['那瑪夏', 'Namasia'], ['田寮', 'Tianliao'], ['柴山', 'Chaishan'],
    ['中寮山', 'Zhongliaoshan'], ['大崗山', 'Dagangshan'], ['小崗山', 'Xiaogangshan'], ['觀音山', 'Guanyinshan'], ['壽山', 'Shoushan'], ['旗尾山', 'Qiweishan'], ['月世界', 'Moon World'], ['中寮', 'Zhongliao'],
    ['大鵬灣', 'Dapeng Bay'], ['東港', 'Donggang'], ['萬丹', 'Wandan'], ['墾丁', 'Kenting'], ['恆春', 'Hengchun'],
    ['鵝鑾鼻', 'Eluanbi'], ['旭海', 'Xuhai'], ['小琉球', 'Xiaoliuqiu'], ['霧台', 'Wutai'], ['三地門', 'Sandimen'], ['滿州', 'Manzhou'], ['牡丹', 'Mudan'], ['枋寮', 'Fangliao'], ['車城', 'Checheng'],
    ['大武', 'Dawu'], ['知本', 'Zhiben'], ['池上', 'Chishang'], ['關山', 'Guanshan'], ['鹿野', 'Luye'],
    ['成功', 'Chenggong'], ['三仙台', 'Sanxiantai'], ['都蘭', 'Dulan'], ['綠島', 'Green Island'], ['蘭嶼', 'Orchid Island'],
    ['太麻里', 'Taimali'], ['伯朗大道', 'Brown Boulevard'], ['長濱', 'Changbin'], ['卑南', 'Beinan'], ['南迴', 'South-Link'],
    ['鯉魚潭', 'Liyu Lake'], ['七星潭', 'Qixingtan'], ['六十石山', 'Liushishi Mountain'], ['赤科山', 'Chike Mountain'],
    ['瑞穗', 'Ruisui'], ['玉里', 'Yuli'], ['光復', 'Guangfu'], ['鳳林', 'Fenglin'], ['壽豐', 'Shoufeng'], ['吉安', 'Jian'], ['新城', 'Xincheng'], ['富里', 'Fuli'], ['秀林', 'Xiulin'],
    ['蘇澳', 'Suao'], ['礁溪', 'Jiaoxi'], ['羅東', 'Luodong'], ['頭城', 'Toucheng'], ['梅花湖', 'Meihua Lake'],
    ['太平山', 'Taipingshan'], ['龜山島', 'Guishan Island'], ['三星', 'Sanxing'], ['員山', 'Yuanshan'], ['大同', 'Datong'], ['南澳', 'Nanao'], ['五結', 'Wujie'],
    ['澎湖跨海大橋', 'Penghu Great Bridge'], ['馬公', 'Magong'], ['金城', 'Jincheng'], ['南竿', 'Nangan'], ['北竿', 'Beigan']
  ].sort((a, b) => b[0].length - a[0].length);

  function formatOrdinalEn(n) {
    const num = Number(n);
    if (!num || num < 1) return '';
    const mod100 = num % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
    const mod10 = num % 10;
    if (mod10 === 1) return `${num}st`;
    if (mod10 === 2) return `${num}nd`;
    if (mod10 === 3) return `${num}rd`;
    return `${num}th`;
  }

  function parseCnSmallNumber(cn) {
    const map = { '零': 0, '一': 1, '二': 2, '兩': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
    const s = String(cn || '').trim();
    if (!s) return 0;
    if (/^\d+$/.test(s)) return Number(s);
    if (s === '十') return 10;
    if (s.includes('十')) {
      const [hi, lo] = s.split('十');
      return (hi ? (map[hi] || 1) : 1) * 10 + (lo ? (map[lo] || 0) : 0);
    }
    return map[s] || 0;
  }

  function cleanEnEventTitle(raw) {
    let s = String(raw || '')
      .replace(/[（【「『]/g, ' (')
      .replace(/[）】」』]/g, ') ')
      .replace(/[・‧、，。；：！？~～]/g, ' ')
      .replace(/\(\s*\)/g, ' ')
      .replace(/(\d+)\s*[Kk]\b/g, '$1K')
      .replace(/(\d+)\s*公里/g, '$1K')
      .replace(/(\d+)\s*(?:小時|hrs?|hours?)\b/gi, '$1H')
      .replace(/\bUltra\s+Marathon\s+Marathon\b/gi, 'Ultra Marathon')
      .replace(/\bUltra\s+Marathon\s+Race\b/gi, 'Ultra Marathon')
      .replace(/\bMarathon\s+Marathon\b/gi, 'Marathon')
      .replace(/\bRace\s+Race\b/gi, 'Race')
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return '';
    // 去除相鄰重複詞（例如 Taipei Taipei）
    const dedup = [];
    for (const w of s.split(' ')) {
      if (!dedup.length || dedup[dedup.length - 1].toLowerCase() !== w.toLowerCase()) dedup.push(w);
    }
    const minor = new Set(['of', 'the', 'in', 'at', 'on', 'and', 'for', 'to', 'by']);
    return dedup.map((w, idx) => {
      if (/^(TUR|DUV|IAU|AIMS|TW|TWN)$/i.test(w)) return w.toUpperCase();
      if (/^\d+(st|nd|rd|th)$/i.test(w)) return w.toLowerCase();
      if (/^\d+(\.\d+)?(k|km|h|m)$/i.test(w)) return w.toUpperCase();
      const low = w.toLowerCase();
      if (idx > 0 && minor.has(low)) return low;
      if (/^[A-Z0-9-]{2,6}$/.test(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ').replace(/\s+/g, ' ').trim();
  }

  function zhToEnEventNameDetailed(zh) {
    const raw = String(zh || '').trim();
    if (!raw) return { text: '', untranslated: [], usedFallback: false, engine: 'empty' };
    let s = raw;
    // 轉換年份「2026年」→ 2026、屆次「第10屆 / 第十屆」→ 10th、距離「100公里」→ 100K、「12小時」→ 12H
    s = s.replace(/(\d{4})\s*年/g, ' $1 ');
    s = s.replace(/第\s*([0-9一二兩三四五六七八九十]{1,3})\s*屆/g, (_, numStr) => {
      const n = parseCnSmallNumber(numStr);
      return n ? ` ${formatOrdinalEn(n)} ` : ' ';
    });
    s = s.replace(/(\d+(?:\.\d+)?)\s*公里/g, ' $1K ');
    s = s.replace(/(\d+(?:\.\d+)?)\s*小時/g, ' $1H ');

    // 長詞優先替換台灣路跑／超馬大辭典（260+ 詞）
    for (const [k, v] of EVENT_EN_DICT_RAW) {
      if (s.includes(k)) s = s.split(k).join(` ${v} `);
    }

    // 偵測尚未被辭典收錄的殘餘中文字段
    const leftoverMatches = s.match(/[\u4e00-\u9fff]+/g) || [];
    const untranslated = [...new Set(leftoverMatches.filter((seg) => !/^[之的與及暨和於在]$/.test(seg)))];

    const stripped = s.replace(/[\u4e00-\u9fff]+/g, ' ');
    const cleaned = cleanEnEventTitle(stripped);
    const usedFallback = !cleaned;
    return {
      text: cleaned || 'TUR Taiwan Ultra Marathon',
      untranslated,
      usedFallback,
      engine: 'local_dict'
    };
  }

  function zhToEnEventName(zh) {
    return zhToEnEventNameDetailed(zh).text;
  }

  const _cloudTranslateCache = new Map();

  async function translateEventNameCloud(zh, opts = {}) {
    const raw = String(zh || '').trim();
    if (!raw) return { ok: true, text: '', engine: 'empty', untranslated: [] };
    const local = zhToEnEventNameDetailed(raw);
    const gasUrl = String(opts.gasUrl || '').trim();
    const canCloud = Boolean(gasUrl && opts.syncMode !== 'offline' && (typeof navigator === 'undefined' || navigator.onLine !== false));
    if (!canCloud) {
      return { ok: true, text: local.text, engine: 'local_dict', untranslated: local.untranslated, offlineFallback: true };
    }
    const cacheKey = `${gasUrl}::${raw}`;
    if (_cloudTranslateCache.has(cacheKey)) {
      return { ok: true, text: _cloudTranslateCache.get(cacheKey), engine: 'google_cloud', cached: true, untranslated: [] };
    }
    try {
      const res = await gasGet(gasUrl, { action: 'translateText', text: raw, from: 'zh-TW', to: 'en' }, { timeoutMs: 8000, retries: 0 });
      if (res && res.ok && String(res.text || '').trim()) {
        const cleaned = cleanEnEventTitle(res.text);
        if (cleaned) {
          _cloudTranslateCache.set(cacheKey, cleaned);
          return { ok: true, text: cleaned, engine: res.engine || 'google_cloud', untranslated: [] };
        }
      }
      return { ok: true, text: local.text, engine: 'local_dict', untranslated: local.untranslated, cloudError: res?.error || '雲端翻譯尚未部署或回傳空白' };
    } catch (err) {
      return { ok: true, text: local.text, engine: 'local_dict', untranslated: local.untranslated, cloudError: err?.message || String(err) };
    }
  }

  /**
   * 綁定智慧中翻英（方案 A）：
   * 1. 打字即時套用 260+ 詞本機大辭典（0 延遲、離線可用）
   * 2. 若偵測到未收錄生僻中字且為雲端連線，停頓 800ms 自動呼叫 Google 雲端翻譯
   * 3. 使用者手動編輯英文欄後自動鎖定不覆蓋；點按鈕可隨時主動重翻
   */
  function attachSmartEventNameTranslator(zhEl, enEl, opts = {}) {
    if (!zhEl || !enEl) return null;
    const statusEl = opts.statusEl || null;
    const cloudBtn = opts.cloudBtn || null;
    const localBtn = opts.localBtn || null;
    const getCloudCfg = typeof opts.getCloudCfg === 'function' ? opts.getCloudCfg : () => ({ gasUrl: '', syncMode: 'offline' });
    const onApplied = typeof opts.onApplied === 'function' ? opts.onApplied : null;

    let cloudTimer = null;
    let reqSeq = 0;

    // 判斷初始狀態：若英文欄已有與辭典不同的手動內容，預設先保護不被誤覆蓋
    const initZh = String(zhEl.value || '').trim();
    const initEn = String(enEl.value || '').trim();
    const initAuto = initZh ? zhToEnEventName(initZh) : '';
    if (initEn && initZh && initEn !== initAuto) {
      enEl.dataset.manualEn = '1';
    } else {
      enEl.dataset.manualEn = '';
    }

    const setHint = (msg, cls = 'text-slate-500') => {
      if (!statusEl) return;
      statusEl.className = `text-[10px] mt-0.5 ${cls}`;
      statusEl.textContent = msg;
    };

    const runCloudTranslate = async (force = false) => {
      const zh = String(zhEl.value || '').trim();
      if (!zh) {
        if (force) { enEl.value = ''; enEl.dataset.manualEn = ''; setHint(''); }
        return;
      }
      if (!force && enEl.dataset.manualEn === '1') return;
      const cfg = getCloudCfg() || {};
      const mySeq = ++reqSeq;
      if (cloudBtn) { cloudBtn.disabled = true; cloudBtn.dataset.origTxt = cloudBtn.dataset.origTxt || cloudBtn.textContent; cloudBtn.textContent = '⏳ 翻譯中…'; }
      setHint('🌐 正在透過 Google 雲端精準翻譯…', 'text-sky-600 font-bold');
      const res = await translateEventNameCloud(zh, cfg);
      if (cloudBtn) { cloudBtn.disabled = false; cloudBtn.textContent = cloudBtn.dataset.origTxt || '🌐 雲端精準翻譯'; }
      if (mySeq !== reqSeq) return; // 已被更新的輸入取代
      if (!force && enEl.dataset.manualEn === '1') return;
      enEl.value = res.text;
      enEl.dataset.manualEn = '';
      if (onApplied) onApplied(res.text, res.engine);
      if (res.engine === 'google_cloud' || res.engine === 'passthrough') {
        setHint('✅ 已套用 Google 雲端精準翻譯（可直接微調）', 'text-emerald-700 font-bold');
      } else if (res.offlineFallback) {
        setHint(res.untranslated?.length
          ? `📴 離線辭典翻譯（未收錄：${res.untranslated.join('、')}，切回雲端連線可自動精準翻譯）`
          : '✅ 已套用本機超馬大辭典翻譯', 'text-amber-700');
      } else {
        setHint(res.untranslated?.length
          ? `⚠️ 已回退本機辭典（未收錄：${res.untranslated.join('、')}；請確認 GAS 已更新部署以啟用 Google 翻譯）`
          : '✅ 已套用本機超馬大辭典翻譯', 'text-amber-700');
      }
    };

    const runLocalTranslate = (force = false) => {
      const zh = String(zhEl.value || '').trim();
      if (cloudTimer) { clearTimeout(cloudTimer); cloudTimer = null; }
      if (!zh) {
        if (force || enEl.dataset.manualEn !== '1') enEl.value = '';
        setHint('');
        return;
      }
      if (!force && enEl.dataset.manualEn === '1') {
        setHint('🔒 已鎖定手動英文名稱（如需重翻請點右側翻譯按鈕）', 'text-slate-500');
        return;
      }
      const det = zhToEnEventNameDetailed(zh);
      enEl.value = det.text;
      if (force) enEl.dataset.manualEn = '';
      if (onApplied) onApplied(det.text, 'local_dict');
      if (det.untranslated.length > 0) {
        const cfg = getCloudCfg() || {};
        const canCloud = Boolean(cfg.gasUrl && cfg.syncMode !== 'offline' && (typeof navigator === 'undefined' || navigator.onLine !== false));
        if (canCloud && !force) {
          setHint(`✨ 本機辭典暫譯，偵測到「${det.untranslated.join('、')}」0.8秒後自動雲端精準翻譯…`, 'text-sky-600');
          cloudTimer = setTimeout(() => { cloudTimer = null; runCloudTranslate(false); }, 800);
        } else {
          setHint(`⚠️ 本機辭典未收錄「${det.untranslated.join('、')}」，建議點「🌐 雲端精準翻譯」或手動微調`, 'text-amber-700');
        }
      } else {
        setHint('✅ 本機超馬大辭典即時翻譯完成', 'text-emerald-700');
      }
    };

    zhEl.addEventListener('input', () => runLocalTranslate(false));
    enEl.addEventListener('input', () => {
      const v = String(enEl.value || '').trim();
      enEl.dataset.manualEn = v ? '1' : '';
      if (cloudTimer) { clearTimeout(cloudTimer); cloudTimer = null; }
      if (v) setHint('✏️ 手動編輯模式（修改中文名稱不會覆蓋此欄）', 'text-slate-500');
    });
    if (localBtn) localBtn.onclick = () => runLocalTranslate(true);
    if (cloudBtn) cloudBtn.onclick = () => runCloudTranslate(true);

    return { runLocalTranslate, runCloudTranslate };
  }

  function formatEnglishLongDate(dateInput) {
    const iso = normalizeExcelDate(dateInput) || String(dateInput || '').slice(0, 10);
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return String(dateInput || '').trim();
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const moIdx = Number(m[2]) - 1;
    if (moIdx < 0 || moIdx > 11) return iso;
    return `${months[moIdx]} ${m[3]}, ${m[1]}`;
  }

  const ISO3_COUNTRY_NAMES = {
    TWN: 'Taiwan', TPE: 'Taiwan',
    JPN: 'Japan', KOR: 'South Korea', HKG: 'Hong Kong', MAC: 'Macau', CHN: 'China',
    SGP: 'Singapore', MYS: 'Malaysia', MAS: 'Malaysia', THA: 'Thailand', VNM: 'Vietnam',
    PHL: 'Philippines', PHI: 'Philippines', IDN: 'Indonesia', INA: 'Indonesia', IND: 'India',
    USA: 'USA', CAN: 'Canada', AUS: 'Australia', NZL: 'New Zealand',
    GBR: 'United Kingdom', FRA: 'France', DEU: 'Germany', GER: 'Germany',
    ITA: 'Italy', ESP: 'Spain', NLD: 'Netherlands', NED: 'Netherlands',
    CHE: 'Switzerland', SUI: 'Switzerland', BEL: 'Belgium', SWE: 'Sweden', NOR: 'Norway',
    DNK: 'Denmark', DEN: 'Denmark', FIN: 'Finland', AUT: 'Austria', POL: 'Poland',
    CZE: 'Czech Republic', PRT: 'Portugal', POR: 'Portugal', IRL: 'Ireland',
    ZAF: 'South Africa', RSA: 'South Africa', BRA: 'Brazil', MEX: 'Mexico', ARG: 'Argentina'
  };

  function iso3ToCountryName(code) {
    const raw = String(code || '').trim();
    if (!raw) return 'Taiwan';
    const up = raw.toUpperCase();
    return ISO3_COUNTRY_NAMES[up] || raw;
  }

  const TW_CITY_EN_MAP = [
    ['新北', 'New Taipei'],
    ['台北', 'Taipei'], ['臺北', 'Taipei'],
    ['桃園', 'Taoyuan'],
    ['台中', 'Taichung'], ['臺中', 'Taichung'],
    ['台南', 'Tainan'], ['臺南', 'Tainan'],
    ['高雄', 'Kaohsiung'],
    ['基隆', 'Keelung'],
    ['新竹', 'Hsinchu'],
    ['苗栗', 'Miaoli'],
    ['彰化', 'Changhua'],
    ['南投', 'Nantou'],
    ['雲林', 'Yunlin'],
    ['嘉義', 'Chiayi'],
    ['屏東', 'Pingtung'],
    ['宜蘭', 'Yilan'],
    ['花蓮', 'Hualien'],
    ['台東', 'Taitung'], ['臺東', 'Taitung'],
    ['澎湖', 'Penghu'],
    ['金門', 'Kinmen'],
    ['連江', 'Matsu'], ['馬祖', 'Matsu']
  ];

  function toEnglishCityName(cityRaw, fallback = 'Taipei') {
    const s = String(cityRaw || '').trim();
    if (!s) return fallback;
    for (const [zh, en] of TW_CITY_EN_MAP) {
      if (s.includes(zh)) return en;
    }
    if (/^teipei$/i.test(s)) return 'Taipei';
    if (/^[a-zA-Z\s.\-']+$/.test(s)) return s;
    return fallback;
  }

  function verifyTaiwanIdChecksum(id) {
    const s = String(id || '').trim().toUpperCase();
    if (!/^[A-Z][1289]\d{8}$/.test(s)) return false;
    const letters = 'ABCDEFGHJKLMNPQRSTUVXYWZIO';
    const n = letters.indexOf(s[0]) + 10;
    const weights = [1, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1];
    const digits = [Math.floor(n / 10), n % 10, ...s.slice(1).split('').map(Number)];
    return digits.reduce((acc, d, i) => acc + d * weights[i], 0) % 10 === 0;
  }

  function inferGenderFromId(id) {
    const s = String(id || '').trim().toUpperCase();
    if (/^[A-Z][18]/.test(s)) return 'M';
    if (/^[A-Z][29]/.test(s)) return 'F';
    return '';
  }

  function calcAge(birthdayStr) {
    if (!birthdayStr) return null;
    const dob = new Date(birthdayStr);
    if (isNaN(dob.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    return age;
  }

  /**
   * 活動報名表與會員註冊／修改共用之基本欄位檢核（確保會員資料帶入報名表 100% 通過檢核）
   */
  function validateRunnerBaseFields(data = {}, opts = {}) {
    const nat = String(data.nationality || '').trim().toUpperCase();
    const name = String(data.name || '').trim();
    const idCard = String(data.idCard || '').trim().toUpperCase();
    const gender = String(data.gender || '').trim().toUpperCase();
    const birthday = String(data.birthday || '').trim();
    const age = calcAge(birthday);
    const phone = String(data.phone || '').trim();
    const email = String(data.email || '').trim();
    const diet = normalizeDietValue(data.diet || '');
    const emergName = String(data.emergName != null ? data.emergName : (data.emergencyName || '')).trim();
    const emergPhone = String(data.emergPhone != null ? data.emergPhone : (data.emergencyPhone || '')).trim();
    const pw = String(data.password || '').trim();

    const checks = {};
    checks.nat = /^[A-Z]{3}$/.test(nat) ? '' : '須為三碼國際國籍（如 TWN）';
    checks.name = isValidRunnerName(name) ? '' : '姓名須 2~40 字且不可含數字或特殊符號';

    let idErr = '';
    if (!idCard) idErr = '請輸入身分證字號（10 碼）';
    else if (!isValidIdCard10(idCard)) idErr = '強制限制 10 碼大寫英數字';
    else if (nat === 'TWN' && /^[A-Z][1289]\d{8}$/.test(idCard) && !verifyTaiwanIdChecksum(idCard)) {
      idErr = '台灣身分證檢核碼錯誤';
    }
    checks.idCard = idErr;

    let gErr = (gender === 'M' || gender === 'F') ? '' : '請選擇性別';
    if (!gErr && nat === 'TWN' && /^[A-Z][1289]/.test(idCard)) {
      const exp = inferGenderFromId(idCard);
      if (exp && gender !== exp) {
        gErr = `與身分證第2碼不符，應為 ${exp}（${exp === 'M' ? '男' : '女'}）`;
      }
    }
    checks.gender = gErr;

    checks.birthday = age === null
      ? '請以年/月/日下拉選取出生年月日'
      : (age < 10 || age > 80 ? `年齡 ${age} 歲，須 10~80 歲` : '');
    checks.phone = /^09\d{8}$/.test(phone) ? '' : '手機須為 09 開頭 10 碼';
    checks.email = opts.skipEmail
      ? ''
      : (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? '' : 'Email 格式錯誤');
    checks.diet = (diet === '葷' || diet === '素') ? '' : '請選擇飲食習慣（必填）';
    checks.emergName = !emergName
      ? '請填寫緊急聯絡人'
      : (emergName === name ? '緊急聯絡人不可與本人同名' : '');
    checks.emergPhone = !/^0\d{8,9}$/.test(emergPhone)
      ? '緊急聯絡電話格式錯誤（須為 0 開頭 9~10 碼數字）'
      : (emergPhone === phone ? '緊急聯絡電話不可同本人手機' : '');

    if (opts.checkPassword) {
      let pwErr = '';
      if (opts.requirePassword && pw.length < 4) pwErr = '請設定至少 4 碼會員密碼';
      else if (pw && pw.length < 4) pwErr = '密碼至少須 4 碼';
      else if (pw && isWeakSequentialPassword(pw)) {
        pwErr = '密碼強度不足：不可使用連續或相同數字（如 1234、0000）';
      }
      checks.password = pwErr;
    }

    const order = ['nat', 'name', 'idCard', 'gender', 'birthday', 'phone', 'email', 'diet', 'emergName', 'emergPhone'];
    if (opts.checkPassword) order.push('password');
    const firstKey = order.find((k) => Boolean(checks[k])) || '';
    const firstErr = firstKey ? checks[firstKey] : '';
    const isValid = !firstKey;

    return {
      isValid,
      checks,
      age,
      firstKey,
      firstErr,
      normalized: {
        nationality: nat,
        name,
        idCard,
        gender,
        birthday,
        phone,
        email,
        diet,
        emergencyName: emergName,
        emergencyPhone: emergPhone
      }
    };
  }

  async function sha256Hex(str) {
    const text = String(str || '').trim().toUpperCase();
    if (!text) return '';
    try {
      if (global.crypto && global.crypto.subtle) {
        const buf = new TextEncoder().encode(text);
        const hashBuf = await global.crypto.subtle.digest('SHA-256', buf);
        return Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {}
    // Fallback deterministic hash for non-HTTPS file:// contexts without crypto.subtle
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
  }

  // 同步版 SHA-256（與 crypto.subtle 輸出完全一致）：供「同步」歸戶引擎將明碼身分證轉為與歷年匯入相同的 idCardHash
  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  const _sha256SyncCache = new Map();
  function sha256HexSync(str) {
    const text = String(str || '').trim().toUpperCase();
    if (!text) return '';
    if (_sha256SyncCache.has(text)) return _sha256SyncCache.get(text);
    let bytes;
    if (typeof TextEncoder !== 'undefined') {
      bytes = Array.from(new TextEncoder().encode(text));
    } else {
      const bin = unescape(encodeURIComponent(text));
      bytes = [];
      for (let i = 0; i < bin.length; i++) bytes.push(bin.charCodeAt(i));
    }
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const W = new Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < bytes.length; off += 64) {
      for (let t = 0; t < 16; t++) {
        const j = off + t * 4;
        W[t] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA256_K[t] + W[t]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    const out = H.map((v) => v.toString(16).padStart(8, '0')).join('');
    _sha256SyncCache.set(text, out);
    return out;
  }

  /* --------------------------------------------------------------------------
   * 3. 16 款精選活動橫幅（含 6 款動感路跑 / 越野跑 / 跨夜超馬 SVG 插畫）+ 簡章範本
   * -------------------------------------------------------------------------- */
  function svgUri(svg) {
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg.replace(/\s+/g, ' ').trim()).replace(/'/g, '%27');
  }

  const RUNNER_SILHOUETTE = `<g fill="#ffffff" fill-opacity="0.22"><circle cx="675" cy="54" r="14"/><path d="M668 72 L646 112 L612 126 L618 138 L658 124 L672 102 L688 122 L666 164 L680 170 L708 120 L692 94 L718 82 L736 96 L744 84 L718 66 L690 74 Z"/></g>`;

  const CURATED_BANNERS = [
    // 6 款統一實景主題橫幅（涵蓋越野、公路路跑、體育場繞圈、日常練跑、濱海破風、跨夜山徑；採 center 25% 防切頭構圖）
    { id: 'photo-trail', name: '⛰️ 山林越野挑戰', isDynamic: true, isPhoto: true, img: 'assets/banner-trail.jpg', pos: 'center 25%' },
    { id: 'photo-road', name: '🏃 國際公路路跑', isDynamic: true, isPhoto: true, img: 'assets/banner-road.jpg', pos: 'center 25%' },
    { id: 'photo-stadium', name: '🏟️ 體育場繞圈賽', isDynamic: true, isPhoto: true, img: 'assets/banner-stadium.jpg', pos: 'center 22%' },
    { id: 'photo-training', name: '🌅 河濱日常練跑', isDynamic: true, isPhoto: true, img: 'assets/banner-training.jpg', pos: 'center 25%' },
    { id: 'photo-coast', name: '🌊 濱海公路破風', isDynamic: true, isPhoto: true, img: 'assets/banner-coast.jpg', pos: 'center 25%' },
    { id: 'photo-night', name: '🔦 跨夜頭燈山徑', isDynamic: true, isPhoto: true, img: 'assets/banner-night.jpg', pos: 'center 25%' },
    // 經典漸層橫幅
    { id: 'banner-1', name: '晨曦超馬金藍', css: 'linear-gradient(135deg,#0f172a 0%,#1d4ed8 55%,#f59e0b 100%)' },
    { id: 'banner-2', name: '夜間繞圈極光', css: 'linear-gradient(135deg,#09090b 0%,#312e81 55%,#06b6d4 100%)' },
    { id: 'banner-3', name: '八百壯士赤焰', css: 'linear-gradient(135deg,#450a0a 0%,#b91c1c 55%,#f59e0b 100%)' },
    { id: 'banner-4', name: '山林越野森綠', css: 'linear-gradient(135deg,#052e16 0%,#15803d 60%,#84cc16 100%)' },
    { id: 'banner-5', name: '東海岸太平洋', css: 'linear-gradient(135deg,#0c4a6e 0%,#0284c7 55%,#2dd4bf 100%)' },
    { id: 'banner-6', name: '皇室黑金榮耀', css: 'linear-gradient(135deg,#09090b 0%,#27272a 60%,#eab308 100%)' },
    { id: 'banner-7', name: '櫻花春季路跑', css: 'linear-gradient(135deg,#500724 0%,#be185d 55%,#f9a8d4 100%)' },
    { id: 'banner-8', name: '高山雲海紫金', css: 'linear-gradient(135deg,#2e1065 0%,#6d28d9 55%,#fbbf24 100%)' },
    { id: 'banner-9', name: '破曉橘紅極速', css: 'linear-gradient(135deg,#431407 0%,#ea580c 55%,#fde047 100%)' },
    { id: 'banner-10', name: '鋼鐵城市灰藍', css: 'linear-gradient(135deg,#1e293b 0%,#475569 55%,#38bdf8 100%)' }
  ];

  // 舊版 SVG 橫幅代碼自動對應至統一 6 款實景橫幅，確保全站與報名表風格 100% 一致
  const LEGACY_BANNER_ALIAS = {
    'dyn-trail': 'photo-trail',
    'dyn-road': 'photo-road',
    'dyn-track': 'photo-stadium',
    'dyn-warrior': 'photo-training',
    'dyn-coast': 'photo-coast',
    'dyn-night': 'photo-night'
  };

  const HERO_BANNER_SLIDES = [
    { id: 'hero-trail', tag: '⛰️ 越野挑戰', title: '山林越野・迎向晨曦雲海', subtitle: '穿梭稜線與林道，用雙腳丈量每一座山岳', img: 'assets/banner-trail.jpg', pos: 'center 25%', fallbackId: 'photo-trail' },
    { id: 'hero-road', tag: '🏃 國際公路路跑', title: '大道奔馳・突破個人極限', subtitle: '集結海內外跑者，共享熱血起跑線與完賽榮耀', img: 'assets/banner-road.jpg', pos: 'center 25%', fallbackId: 'photo-road' },
    { id: 'hero-stadium', tag: '🏟️ 體育場繞圈', title: '田徑繞圈・精準配速計時', subtitle: '12H / 24H 耐力繞圈，每一圈皆為毅力的證明', img: 'assets/banner-stadium.jpg', pos: 'center 22%', fallbackId: 'photo-stadium' },
    { id: 'hero-training', tag: '🌅 日常練跑', title: '河濱團練・日積月累的堅持', subtitle: '從日常累積里程，一步步邁向八百壯士殿堂', img: 'assets/banner-training.jpg', pos: 'center 25%', fallbackId: 'photo-training' },
    { id: 'hero-coast', tag: '🌊 濱海公路', title: '迎風破浪・奔馳蔚藍海岸', subtitle: '迎著太平洋海風與金黃日落，寫下最美超馬記憶', img: 'assets/banner-coast.jpg', pos: 'center 25%', fallbackId: 'photo-coast' },
    { id: 'hero-night', tag: '🔦 跨夜越野', title: '星光頭燈・征服黑夜山徑', subtitle: '夜色中彼此照亮前行，直達破曉終點線', img: 'assets/banner-night.jpg', pos: 'center 25%', fallbackId: 'photo-night' }
  ];

  const DEFAULT_BROCHURE_TEMPLATE = '';

  function getEffectiveEventQuota(ev, categories = []) {
    const evId = ev?.eventId || '';
    const evCats = (Array.isArray(categories) ? categories : []).filter((c) => c && (!evId || c.eventId === evId));
    const catQuotas = evCats.map((c) => Math.max(0, Math.round(Number(c.quota || 0)))).filter((n) => n > 0);
    const catSum = catQuotas.reduce((s, n) => s + n, 0);
    const rawMax = Math.max(0, Math.round(Number(ev?.maxQuota || 0)));
    const totalQuota = catSum > 0 ? catSum : rawMax;
    return {
      totalQuota,
      catSum,
      rawMax,
      hasCategoryQuotas: catSum > 0
    };
  }

  function maskRunnerNameCircle(name) {
    const s = String(name || '').trim();
    if (!s) return '';
    const chars = Array.from(s);
    if (chars.length <= 1) return s;
    if (chars.length === 2) return chars[0] + '○';
    return chars[0] + '○'.repeat(chars.length - 2) + chars[chars.length - 1];
  }

  function buildEventShareUrl(eventId, baseUrl = '', extraParams = {}) {
    const eid = String(eventId || '').trim();
    if (!eid) return '';
    let base = String(baseUrl || '').trim();
    if (!base && typeof global !== 'undefined' && global.location) {
      if (global.location.protocol === 'http:' || global.location.protocol === 'https:') {
        base = `${global.location.origin}${global.location.pathname}`;
      }
    }
    if (!base) base = 'https://tur-race-system.vercel.app/';
    const cleanBase = base.split('#')[0].split('?')[0];
    const qs = new URLSearchParams();
    qs.set('event', eid);
    Object.entries(extraParams || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return `${cleanBase}?${qs.toString()}`;
  }

  async function copyOrShareEventLink(ev, { mode = 'copy', baseUrl = '', extraParams = {}, onFeedback = null } = {}) {
    if (!ev || !ev.eventId) return { ok: false, url: '' };
    const url = buildEventShareUrl(ev.eventId, baseUrl, extraParams);
    const title = ev.nameZh || 'TUR 路跑賽事';
    const text = `🏃 邀請您一起參加「${title}」！點此直達活動頁查看簡章與報名：`;
    const notify = (msg, tone = 'success') => {
      if (typeof onFeedback === 'function') onFeedback(msg, tone);
    };
    if (mode === 'share' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url });
        notify('📤 已開啟系統分享面板！', 'success');
        return { ok: true, shared: true, url };
      } catch (err) {
        if (err && err.name === 'AbortError') return { ok: false, cancelled: true, url };
      }
    }
    let copied = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch (_) {}
    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch (_) {}
    }
    if (copied) {
      notify(`🔗 已複製活動專屬連結（${url}）`, 'success');
      return { ok: true, copied: true, url };
    }
    notify(`🔗 請複製此活動連結：${url}`, 'info');
    return { ok: true, copied: false, url };
  }

  function buildStandardBrochureTemplate(ev = {}, categories = [], opts = {}) {
    const nameZh = escapeHtml(ev?.nameZh || '【請填寫活動名稱】');
    const orgZh = escapeHtml(ev?.organizerZh || 'TUR 台灣超級跑者');
    const loc = escapeHtml(ev?.location || '【請填寫活動集合與起終點地點】');
    const raceStart = escapeHtml(ev?.raceStart ? String(ev.raceStart).slice(0, 16) : '【請填寫比賽日期與起跑時間】');
    const regStart = normalizeExcelDate(ev?.regStart) || '【請填寫報名開始日】';
    const regEnd = normalizeExcelDate(ev?.regEnd) || '【請填寫報名截止日】';
    const isLap = ev?.raceType === 'lap_timed';
    const evCats = (Array.isArray(categories) ? categories : []).filter((c) => !ev?.eventId || c.eventId === ev.eventId);

    // 自動帶入承辦人聯絡 Email
    const users = Array.isArray(opts.users) ? opts.users : [];
    const ownerUser = ev?.ownerUsername
      ? users.find((u) => u && String(u.username || '').trim().toLowerCase() === String(ev.ownerUsername || '').trim().toLowerCase())
      : null;
    const ownerEmail = String(opts.ownerEmail || ownerUser?.email || '').trim();
    const ownerDisp = String(ownerUser?.displayName || '').trim();
    const contactHtml = ownerEmail
      ? `${ownerDisp ? `${escapeHtml(ownerDisp)} ｜ ` : ''}Email：<a href="mailto:${escapeHtml(ownerEmail)}">${escapeHtml(ownerEmail)}</a>`
      : '【請填寫承辦人聯絡電話或官方信箱】';

    // 各組別公里數、限時、起跑時間、報名費與名額
    const catListHtml = evCats.length
      ? evCats.map((c) => {
          const spec = isLap
            ? `限時 ${c.timeLimitHours || 12} 小時（每圈 ${Number(ev?.lapDistanceKm || 1)} km）`
            : `${formatDistanceKm(c.distanceKm)} km（限時 ${c.timeLimitHours || 8} 小時）`;
          const sched = getCategorySchedule(ev, c);
          const startPart = sched.startStr ? `｜起跑 ${escapeHtml(sched.startStr.slice(0, 16))}` : '';
          const cutoffPart = sched.cutoffStr ? `｜關門 ${escapeHtml(sched.cutoffStr.slice(0, 16))}` : '';
          const feeTxt = `NT$ ${Number(c.fee || 0).toLocaleString()}${Number(c.earlyBirdFee || 0) > 0 ? `（早鳥 NT$ ${Number(c.earlyBirdFee).toLocaleString()}）` : ''}`;
          return `<li><b>${escapeHtml(c.name)}</b>：${spec}${startPart}${cutoffPart}｜報名費 ${feeTxt}｜名額 ${c.quota || 0} 人</li>`;
        }).join('')
      : `<li><b>【請填寫組別名稱，如：50K 超馬組 / 12H 繞圈組】</b>：【請填寫距離或時長】｜報名費 NT$【金額】｜名額【人數】</li>`;

    // 各管制站點明細資料（站名、里程、關門時間）
    const rawStations = Array.isArray(opts.stations) ? opts.stations : [];
    const evStations = sortEventStationsDefault(rawStations, ev?.eventId || '')
      .filter((s) => {
        const cd = String(s.stationCode || '').trim().toUpperCase();
        const tp = String(s.stationType || '').trim().toLowerCase();
        return cd && cd !== 'WRITER' && tp !== 'writer';
      });
    const stationListHtml = evStations.length
      ? `<ul>${evStations.map((s) => {
          const cd = escapeHtml(String(s.stationCode || '').toUpperCase());
          const nm = escapeHtml(s.name || cd);
          const kmTxt = Number(s.distanceKm || 0) > 0 ? `${formatDistanceKm(s.distanceKm)} km` : (cd === 'CHECKIN' ? '起點報到區' : '主會場');
          const cutTxt = String(s.cutoffTime || '').trim() ? `｜關門時間：<b>${escapeHtml(s.cutoffTime)}</b>` : '';
          return `<li><b>${cd} ${nm}</b>：里程 ${kmTxt}${cutTxt}</li>`;
        }).join('')}</ul>`
      : `<p>【尚未建立管制站點；於「起跑與站點設定」新增站點後再按「帶入標準範本」即可自動帶入各站站名、里程與關門時間】</p>`;

    const effQuota = getEffectiveEventQuota(ev, evCats).totalQuota;
    return [
      `<h3>一、活動主旨</h3>`,
      `<p>為推廣全民長距離路跑與超馬運動風氣，培養跑者挑戰自我與團隊互助精神，特舉辦「<b>${nameZh}</b>」，歡迎各界熱愛跑步之跑友踴躍報名參加。</p>`,
      `<h3>二、主辦／承辦單位與聯絡資訊</h3>`,
      `<ul><li>主辦單位：${orgZh}</li><li>承辦聯絡資訊：${contactHtml}</li><li>協辦單位：【請填寫協辦或贊助單位，若無可刪除】</li></ul>`,
      `<h3>三、活動日期與地點</h3>`,
      `<ul><li>比賽日期與起跑時間：<b>${raceStart}</b></li><li>活動地點／會場：<b>${loc}</b></li><li>報名期間：${escapeHtml(regStart)} ～ ${escapeHtml(regEnd)}（總名額上限 ${effQuota > 0 ? `${effQuota} 人` : '依各組名額'}，額滿提前截止）</li></ul>`,
      `<h3>四、競賽組別、限時與報名費</h3>`,
      `<ul>${catListHtml}</ul>`,
      `<h3>五、賽道介紹與各管制站點明細</h3>`,
      `<p>${isLap ? '本賽事採標準繞圈計時賽制，依限時內完成之有效總里程判定名次。' : '本賽事採固定距離計時賽制，依晶片完賽時間判定名次。'}</p>`,
      stationListHtml,
      `<h3>六、補給站、晶片計時與完賽獎勵</h3>`,
      `<ul><li>補給配置：各管制站點提供飲水與補給（響應環保建議自備環保杯）。</li><li>計時方式：採 TUR 跑管家 NFC 晶片感應計時，請於賽前至首頁「🏃 選手專區」辦理自助寫卡報到或現場領卡。</li><li>完賽禮遇：於限時內完賽者可獲得電子完賽證書（支援官方／客製化照片下載）及【請填寫完賽獎牌／毛巾／餐盒等】。</li></ul>`,
      `<h3>七、報名須知、注意事項與保險說明</h3>`,
      `<ul><li>本活動已投保公共意外責任險，請跑者衡量自身體能狀況參賽，切勿勉強；賽途中不適請即刻於「🏃 選手專區」辦理棄賽回報（DNF）確保安全接駁。</li><li>退費辦法：【請填寫報名截止前／後退費比例與手續費規定】</li><li>如遇天災或不可抗力因素延期／停辦，大會將於「跑管家」首頁最新公告發布通知。</li></ul>`
    ].join('');
  }

  function sanitizeBrochureText(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    // 防護舊試算表欄位錯位寫入之系統 JSON / Base64 亂碼
    if (s.startsWith('{') && (/"certMode"|"layoutId"|"paletteId"|"paymentMode"|"addons"|"customFields"/.test(s))) return '';
    if (/^data:image\//i.test(s)) return '';
    return s;
  }

  function sanitizeSafeUrl(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    if (/^(?:https?:\/\/|mailto:)/i.test(s)) return s;
    if (/^www\./i.test(s)) return 'https://' + s;
    return '';
  }

  function linkifyPlainText(text) {
    const escaped = escapeHtml(text || '');
    return escaped
      .replace(/(https?:\/\/[^\s<>"'）)）\]】]+)/gi, (url) => {
        const clean = url.replace(/[.,;:!?，。；：！？]+$/, '');
        const tail = url.slice(clean.length);
        return `<a href="${clean}" target="_blank" rel="noopener noreferrer" class="text-sky-700 underline font-bold hover:text-sky-900 break-all">${clean}</a>${tail}`;
      })
      .replace(/\r?\n/g, '<br>');
  }

  function sanitizeBrochureHtml(raw) {
    const s = sanitizeBrochureText(raw);
    if (!s) return '';
    const hasTags = /<\/?[a-z][\s\S]*>/i.test(s);
    if (!hasTags) {
      return linkifyPlainText(s);
    }
    if (typeof document === 'undefined') {
      // 無 DOM 環境（例如 Node 測試）時保留安全 <a> 並剝除惡意腳本
      const stripped = s
        .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
        .replace(/on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
      const placeholders = [];
      const kept = stripped.replace(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi, (_, h1, h2, inner) => {
        const safeHref = sanitizeSafeUrl(h1 || h2 || '');
        const text = escapeHtml(String(inner || '').replace(/<[^>]+>/g, '').trim() || safeHref);
        if (!safeHref) return text;
        const idx = placeholders.length;
        placeholders.push(`<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="text-sky-700 underline font-bold hover:text-sky-900 break-all">${text}</a>`);
        return `__TUR_LINK_${idx}__`;
      });
      let out = linkifyPlainText(kept.replace(/<[^>]+>/g, ''));
      placeholders.forEach((html, i) => { out = out.replace(`__TUR_LINK_${i}__`, html); });
      return out;
    }
    const tpl = document.createElement('template');
    tpl.innerHTML = s;
    const ALLOWED_TAGS = new Set(['P', 'BR', 'DIV', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'FONT', 'BLOCKQUOTE', 'HR', 'A']);
    const FONT_SIZE_MAP = { '1': '12px', '2': '13px', '3': '14px', '4': '16px', '5': '18px', '6': '22px', '7': '26px' };
    const linkifyTextNode = (txt) => {
      const val = String(txt || '');
      const re = /(https?:\/\/[^\s<>"'）)）\]】]+)/gi;
      if (!re.test(val)) return document.createTextNode(val);
      re.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      let m;
      while ((m = re.exec(val)) !== null) {
        if (m.index > lastIdx) frag.appendChild(document.createTextNode(val.slice(lastIdx, m.index)));
        const rawUrl = m[0];
        const clean = rawUrl.replace(/[.,;:!?，。；：！？]+$/, '');
        const tail = rawUrl.slice(clean.length);
        const a = document.createElement('a');
        a.setAttribute('href', clean);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        a.setAttribute('class', 'text-sky-700 underline font-bold hover:text-sky-900 break-all');
        a.textContent = clean;
        frag.appendChild(a);
        if (tail) frag.appendChild(document.createTextNode(tail));
        lastIdx = m.index + rawUrl.length;
      }
      if (lastIdx < val.length) frag.appendChild(document.createTextNode(val.slice(lastIdx)));
      return frag;
    };
    const cleanNode = (node, insideLink = false) => {
      if (node.nodeType === 3) {
        return insideLink ? document.createTextNode(node.nodeValue || '') : linkifyTextNode(node.nodeValue || '');
      }
      if (node.nodeType !== 1) return document.createDocumentFragment();
      const tag = node.tagName.toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') {
        return document.createDocumentFragment();
      }
      if (tag === 'A') {
        const safeHref = sanitizeSafeUrl(node.getAttribute('href') || '');
        if (!safeHref) {
          const frag = document.createDocumentFragment();
          Array.from(node.childNodes).forEach((ch) => frag.appendChild(cleanNode(ch, insideLink)));
          return frag;
        }
        const a = document.createElement('a');
        a.setAttribute('href', safeHref);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        a.setAttribute('class', 'text-sky-700 underline font-bold hover:text-sky-900 break-all');
        Array.from(node.childNodes).forEach((ch) => a.appendChild(cleanNode(ch, true)));
        if (!a.textContent.trim()) a.textContent = safeHref;
        return a;
      }
      if (!ALLOWED_TAGS.has(tag)) {
        const frag = document.createDocumentFragment();
        Array.from(node.childNodes).forEach((ch) => frag.appendChild(cleanNode(ch, insideLink)));
        return frag;
      }
      const outTag = tag === 'FONT' ? 'span' : tag.toLowerCase();
      const el = document.createElement(outTag);
      const safeStyles = [];
      if (tag === 'FONT') {
        const col = node.getAttribute('color');
        const sz = node.getAttribute('size');
        if (col && /^#[0-9a-f]{3,8}$|^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$|^[a-z]{3,20}$/i.test(col.trim())) {
          safeStyles.push(`color:${col.trim()}`);
        }
        if (sz && FONT_SIZE_MAP[sz.trim()]) {
          safeStyles.push(`font-size:${FONT_SIZE_MAP[sz.trim()]}`);
        }
      }
      const rawStyle = node.getAttribute('style') || '';
      if (rawStyle) {
        rawStyle.split(';').forEach((decl) => {
          const idx = decl.indexOf(':');
          if (idx < 0) return;
          const prop = decl.slice(0, idx).trim().toLowerCase();
          const val = decl.slice(idx + 1).trim();
          if (!val || /url\s*\(|expression|javascript:/i.test(val)) return;
          if (prop === 'color' && (/^#[0-9a-f]{3,8}$/i.test(val) || /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/i.test(val) || /^[a-z]{3,20}$/i.test(val))) {
            safeStyles.push(`color:${val}`);
          } else if (prop === 'font-size' && /^(?:\d+(?:\.\d+)?(?:px|rem|em|%)|small|medium|large|x-large|xx-large)$/i.test(val)) {
            safeStyles.push(`font-size:${val}`);
          } else if (prop === 'font-weight' && /^(?:bold|bolder|normal|[1-9]00)$/i.test(val)) {
            safeStyles.push(`font-weight:${val}`);
          } else if (prop === 'text-decoration' && /^(?:underline|none|line-through)$/i.test(val)) {
            safeStyles.push(`text-decoration:${val}`);
          } else if (prop === 'text-align' && /^(?:left|center|right)$/i.test(val)) {
            safeStyles.push(`text-align:${val}`);
          }
        });
      }
      if (safeStyles.length) el.setAttribute('style', safeStyles.join(';'));
      Array.from(node.childNodes).forEach((ch) => el.appendChild(cleanNode(ch, insideLink)));
      return el;
    };
    const wrapper = document.createElement('div');
    Array.from(tpl.content.childNodes).forEach((ch) => wrapper.appendChild(cleanNode(ch, false)));
    return wrapper.innerHTML.trim();
  }

  function renderBrochureHtml(raw) {
    return sanitizeBrochureHtml(raw);
  }

  /* --------------------------------------------------------------------------
   * 最新消息公告工具（顯示日期期限自動控管＋按日期排序）
   * -------------------------------------------------------------------------- */
  function getTodayDateStr(refDate) {
    const d = refDate instanceof Date ? refDate : new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function addDaysDateStr(baseDateStr, days = 30) {
    const parts = String(baseDateStr || '').trim().slice(0, 10).split('-').map(Number);
    const d = (parts.length === 3 && parts[0] && parts[1] && parts[2])
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
    d.setDate(d.getDate() + Number(days || 0));
    return getTodayDateStr(d);
  }

  function getAnnouncementStatus(item, todayStr) {
    if (!item || typeof item !== 'object') return 'expired';
    const today = String(todayStr || getTodayDateStr()).slice(0, 10);
    const start = String(item.publishDate || '').trim().slice(0, 10);
    const end = String(item.expireDate || '').trim().slice(0, 10);
    if (start && today < start) return 'scheduled';
    if (end && today > end) return 'expired';
    return 'active';
  }

  function isAnnouncementPinned(item) {
    if (!item || typeof item !== 'object') return false;
    const v = item.isPinned;
    if (v === true || v === 1) return true;
    const s = String(v ?? '').trim().toLowerCase();
    return s === 'true' || s === '1';
  }

  function sortAnnouncements(list, order = 'desc') {
    const dir = order === 'asc' ? 1 : -1;
    return [...(Array.isArray(list) ? list : [])].sort((a, b) => {
      const pa = isAnnouncementPinned(a) ? 1 : 0;
      const pb = isAnnouncementPinned(b) ? 1 : 0;
      if (pa !== pb) return pb - pa; // 置頂公告一律固定排在最上方
      const da = String(a?.publishDate || '').slice(0, 10);
      const db = String(b?.publishDate || '').slice(0, 10);
      if (da !== db) return da.localeCompare(db) * dir;
      const ca = String(a?.createdAt || a?.updatedAt || '');
      const cb = String(b?.createdAt || b?.updatedAt || '');
      return ca.localeCompare(cb) * dir;
    });
  }

  function getActiveAnnouncements(list, todayStr, order = 'desc') {
    const today = String(todayStr || getTodayDateStr()).slice(0, 10);
    const active = (Array.isArray(list) ? list : []).filter((item) => getAnnouncementStatus(item, today) === 'active');
    return sortAnnouncements(active, order);
  }

  function sanitizeEventForStorage(ev) {
    if (!ev || typeof ev !== 'object') return ev;
    const copy = { ...ev };
    delete copy.payuniHashKey;
    delete copy.payuniHashIv;
    delete copy.payuniHashIV;
    delete copy.hashKey;
    delete copy.hashIv;
    delete copy.hashIV;
    delete copy.payuniSecret;
    if (copy.formSchemaJson && typeof copy.formSchemaJson === 'string' && /hashkey|hashiv/i.test(copy.formSchemaJson)) {
      const sc = parseJsonSafe(copy.formSchemaJson, null);
      if (sc && typeof sc === 'object') {
        delete sc.payuniHashKey;
        delete sc.payuniHashIv;
        delete sc.payuniHashIV;
        delete sc.hashKey;
        delete sc.hashIv;
        delete sc.hashIV;
        if (sc.payuni && typeof sc.payuni === 'object') {
          delete sc.payuni.hashKey;
          delete sc.payuni.hashIv;
          delete sc.payuni.hashIV;
        }
        copy.formSchemaJson = JSON.stringify(sc);
      }
    }
    copy.payuniMerId = String(copy.payuniMerId || '').trim();
    copy.payuniMode = String(copy.payuniMode || 'sandbox').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
    copy.payuniConfigured = Boolean(copy.payuniConfigured === true || String(copy.payuniConfigured || '').trim().toLowerCase() === 'true' || String(copy.payuniConfigured || '').trim() === '1');
    copy.payuniKeyMask = /^\*{2,}/.test(String(copy.payuniKeyMask || '').trim()) ? String(copy.payuniKeyMask).trim() : '';
    copy.payuniIvMask = /^\*{2,}/.test(String(copy.payuniIvMask || '').trim()) ? String(copy.payuniIvMask).trim() : '';
    return copy;
  }

  function sanitizeGlobalConfigForExport(list) {
    return (Array.isArray(list) ? list : []).filter((g) => {
      const k = String(g?.configKey || '').trim().toLowerCase();
      return k && !/hashkey|hashiv|secret/.test(k);
    });
  }

  function normalizeEventData(ev) {
    if (!ev || typeof ev !== 'object') return ev;
    const vals = [ev.brochureText, ev.formSchemaJson, ev.certConfigJson].map((v) => String(v || '').trim());
    const isCert = (s) => s.startsWith('{') && /"certMode"|"layoutId"|"paletteId"/.test(s);
    const isForm = (s) => s.startsWith('{') && /"paymentMode"|"addons"|"customFields"/.test(s);
    if (isCert(vals[0]) || isForm(vals[0]) || (!isForm(vals[1]) && vals.some(isForm)) || (!isCert(vals[2]) && vals.some(isCert))) {
      const foundForm = vals.find(isForm);
      const foundCert = vals.find(isCert);
      if (foundForm) ev.formSchemaJson = foundForm;
      if (foundCert) ev.certConfigJson = foundCert;
    }
    ev.brochureText = sanitizeBrochureText(ev.brochureText);
    const clean = sanitizeEventForStorage(ev);
    Object.keys(ev).forEach((k) => {
      if (/^(payuni)?hash(key|iv)$/i.test(k) || k === 'payuniSecret') delete ev[k];
    });
    ev.formSchemaJson = clean.formSchemaJson;
    ev.payuniMerId = clean.payuniMerId;
    ev.payuniMode = clean.payuniMode;
    ev.payuniConfigured = clean.payuniConfigured;
    ev.payuniKeyMask = clean.payuniKeyMask;
    ev.payuniIvMask = clean.payuniIvMask;
    return ev;
  }

  function resolveBannerAsset(bannerUrl) {
    const raw = String(bannerUrl || '').trim();
    const mappedId = LEGACY_BANNER_ALIAS[raw] || raw;
    if (!mappedId) {
      const first = CURATED_BANNERS[0];
      if (first.img) return { kind: 'photo', img: first.img, css: '', pos: first.pos || 'center 25%' };
      return { kind: 'gradient', img: '', css: first.css, pos: 'center center' };
    }
    if (mappedId.startsWith('data:') || /^https?:\/\//i.test(mappedId)) {
      return { kind: 'custom', img: mappedId, css: '', pos: 'center center' };
    }
    if (/^assets\//i.test(mappedId)) {
      return { kind: 'photo', img: mappedId, css: '', pos: 'center 25%' };
    }
    const preset = CURATED_BANNERS.find((b) => b.id === mappedId) || CURATED_BANNERS[0];
    if (preset.img) return { kind: 'photo', img: preset.img, css: '', pos: preset.pos || 'center 25%' };
    return { kind: 'gradient', img: '', css: preset.css, pos: 'center center' };
  }

  function renderBannerVisualLayersHtml(bannerUrl, altText = '') {
    const asset = resolveBannerAsset(bannerUrl);
    if (asset.kind === 'custom') {
      const safeSrc = escapeHtml(asset.img);
      const safeAlt = escapeHtml(altText || '活動橫幅');
      return `
        <img src="${safeSrc}" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-55 pointer-events-none select-none" />
        <img src="${safeSrc}" alt="${safeAlt}" class="absolute inset-0 w-full h-full object-contain pointer-events-none select-none" />
        <div class="absolute inset-0 bg-gradient-to-b from-slate-950/35 via-transparent to-slate-950/55 pointer-events-none"></div>`;
    }
    if (asset.kind === 'photo') {
      const safeSrc = escapeHtml(asset.img);
      const safeAlt = escapeHtml(altText || '活動橫幅');
      const pos = escapeHtml(asset.pos || 'center 25%');
      return `
        <img src="${safeSrc}" alt="${safeAlt}" class="absolute inset-0 w-full h-full object-cover pointer-events-none select-none" style="object-position:${pos};" />
        <div class="absolute inset-0 bg-gradient-to-b from-slate-950/25 via-slate-950/15 to-slate-950/55 pointer-events-none"></div>`;
    }
    return `<div class="absolute inset-0 pointer-events-none" style="background:${asset.css};"></div>`;
  }

  function getBannerStyle(bannerUrl) {
    const raw = String(bannerUrl || '').trim();
    const mappedId = LEGACY_BANNER_ALIAS[raw] || raw;
    if (!mappedId) {
      const first = CURATED_BANNERS[0];
      const pos = first.pos || 'center 25%';
      if (first.img) return `background-image:linear-gradient(180deg,rgba(15,23,42,0.22),rgba(15,23,42,0.56)),url('${first.img}');background-size:cover;background-position:${pos};`;
      return `background:${first.css};`;
    }
    if (mappedId.startsWith('data:image/') || /^https?:\/\//i.test(mappedId) || /^assets\//i.test(mappedId)) {
      const safeCssUrl = mappedId
        .replace(/[\r\n\t]/g, '')
        .replace(/'/g, '%27')
        .replace(/"/g, '%22')
        .replace(/\(/g, '%28')
        .replace(/\)/g, '%29');
      return `background-image:linear-gradient(180deg,rgba(15,23,42,0.22),rgba(15,23,42,0.56)),url('${safeCssUrl}');background-size:cover;background-position:center 25%;`;
    }
    const preset = CURATED_BANNERS.find((b) => b.id === mappedId) || CURATED_BANNERS[0];
    const pos = preset.pos || 'center 25%';
    if (preset.img) return `background-image:linear-gradient(180deg,rgba(15,23,42,0.22),rgba(15,23,42,0.56)),url('${preset.img}');background-size:cover;background-position:${pos};`;
    return `background:${preset.css};`;
  }

  const CUSTOM_FIELD_TYPES = [
    { id: 'text', label: '單行文字 (text)', needsOptions: false, desc: '適合短填答，例如隊伍縮寫、臉書暱稱、緊急備註' },
    { id: 'textarea', label: '多行文字 (textarea)', needsOptions: false, desc: '適合長填答，例如過敏史、特殊醫療與協助需求' },
    { id: 'number', label: '數字 (number)', needsOptions: false, desc: '適合純數字，例如預估完賽小時、全馬參賽次數' },
    { id: 'select', label: '下拉選單 (select)', needsOptions: true, desc: '適合固定規格單選，例如紀念衣尺寸 XS~3XL' },
    { id: 'radio', label: '單選按鈕 (radio)', needsOptions: true, desc: '適合直覺二選一或三選一，例如接駁車梯次、領物方式' },
    { id: 'checkbox', label: '多選核取 (checkbox)', needsOptions: true, desc: '適合複選調查，例如曾參加賽制、志工支援意願' },
    { id: 'date', label: '日期選擇 (date)', needsOptions: false, desc: '適合日期填報，例如最近一場完賽日期、入住日' },
    { id: 'url', label: '網址連結 (url)', needsOptions: false, desc: '適合貼上成績證明網址、雲端證書連結' }
  ];

  const DEFAULT_TUR_ADDONS = [
    { code: 'chip_buy', name: '晶片採購', price: 300, enabled: false },
    { code: 'lodging', name: '住宿預訂價', price: 1500, enabled: false },
    { code: 'sport_gear', name: '運動用品加購價', price: 680, enabled: false }
  ];

  const DEFAULT_ADDONS_NOTE_FIELD = {
    key: 'addons_note',
    label: '加購項目補充說明／備註',
    type: 'textarea',
    required: false,
    options: [],
    placeholder: ''
  };

  const CUSTOM_FIELD_PRESETS = [
    { key: 'address', label: '住址', type: 'text', required: false, options: [], placeholder: '' },
    { key: 'shirt_size', label: '紀念衣尺寸', type: 'select', required: true, options: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'], placeholder: '請選擇紀念衣尺寸' }
  ];

  const DEFAULT_REG_FIELDS = [
    { id: 'nationality', label: '國籍', required: true },
    { id: 'name', label: '姓名', required: true },
    { id: 'idCard', label: '身分證 / 護照', required: true },
    { id: 'gender', label: '性別', required: true },
    { id: 'birthday', label: '出生日期', required: true },
    { id: 'phone', label: '手機', required: true },
    { id: 'email', label: 'Email', required: true },
    { id: 'diet', label: '飲食', required: true },
    { id: 'remark', label: '備註', required: false },
    { id: 'emergName', label: '緊急聯絡人', required: true },
    { id: 'emergPhone', label: '緊急聯絡電話', required: true }
  ];

  function getEffectiveRegFieldOrder(schema) {
    const sc = schema && typeof schema === 'object' ? schema : {};
    const cfs = Array.isArray(sc.customFields) ? sc.customFields : [];
    const cfMap = new Map(cfs.map((f, idx) => [`cf:${f.key}`, { id: `cf:${f.key}`, label: f.label, required: Boolean(f.required), isCustom: true, cfIndex: idx, cfDef: f }]));
    const baseMap = new Map(DEFAULT_REG_FIELDS.map((f) => [f.id, { ...f, isCustom: false, cfIndex: -1, cfDef: null }]));
    const allValid = new Map([...baseMap, ...cfMap]);

    const rawOrder = Array.isArray(sc.fieldOrder) ? sc.fieldOrder : [];
    const seen = new Set();
    const out = [];
    rawOrder.forEach((id) => {
      if (allValid.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(allValid.get(id));
      }
    });
    DEFAULT_REG_FIELDS.forEach((f) => {
      if (!seen.has(f.id)) {
        seen.add(f.id);
        out.push(baseMap.get(f.id));
      }
    });
    cfs.forEach((f) => {
      const cid = `cf:${f.key}`;
      if (!seen.has(cid)) {
        seen.add(cid);
        out.push(cfMap.get(cid));
      }
    });
    return out;
  }

  const PAYMENT_MODES = [
    {
      id: 'MANUAL_ATM',
      short: '🏦 銀行轉帳',
      label: '🏦 銀行轉帳',
      desc: '匯款核對末 5 碼，入帳後配號'
    },
    {
      id: 'ONLINE_PAYUNi',
      short: '💳 線上金流',
      label: '💳 線上金流 (PAYUNi)',
      desc: '信用卡 / 虛擬 ATM / 超商自動銷帳'
    }
  ];

  function getEventPaymentMode(ev) {
    const sc = parseJsonSafe(ev?.formSchemaJson, defaultFormSchema());
    return sc?.paymentMode === 'ONLINE_PAYUNi' ? 'ONLINE_PAYUNi' : 'MANUAL_ATM';
  }

  function getEventPayuniConfig(ev) {
    const merId = String(ev?.payuniMerId || '').trim();
    const mode = String(ev?.payuniMode || 'sandbox').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
    const configured = Boolean(ev?.payuniConfigured === true || String(ev?.payuniConfigured || '').trim().toLowerCase() === 'true' || String(ev?.payuniConfigured || '').trim() === '1');
    const keyMask = /^\*{2,}/.test(String(ev?.payuniKeyMask || '').trim()) ? String(ev.payuniKeyMask).trim() : '';
    const ivMask = /^\*{2,}/.test(String(ev?.payuniIvMask || '').trim()) ? String(ev.payuniIvMask).trim() : '';
    return {
      merId,
      mode,
      configured,
      keyMask,
      ivMask,
      isProduction: mode === 'production',
      isReady: Boolean(merId && configured)
    };
  }

  function getPayuniNotifyUrl(baseUrl) {
    const raw = String(baseUrl || (typeof location !== 'undefined' && location.origin ? location.origin : '') || '').trim();
    const cleaned = raw.replace(/\/+$/, '');
    if (!cleaned || cleaned === 'null' || /^file:/i.test(cleaned)) {
      return '/api/payuni-webhook';
    }
    try {
      const u = new URL(cleaned);
      return `${u.origin}/api/payuni-webhook`;
    } catch (_) {
      return `${cleaned}/api/payuni-webhook`;
    }
  }

  function checkMultiEventPayuniMerIdConsistency(events = []) {
    const list = (Array.isArray(events) ? events : []).filter(Boolean);
    if (!list.length) return { ok: true, merId: '', distinctMerIds: [], unconfiguredEvents: [], reason: '' };
    const unconfiguredEvents = [];
    const merIdMap = new Map();
    list.forEach((ev) => {
      const cfg = getEventPayuniConfig(ev);
      if (!cfg.merId) {
        unconfiguredEvents.push(ev.nameZh || ev.eventId);
        return;
      }
      const key = cfg.merId.toUpperCase();
      if (!merIdMap.has(key)) merIdMap.set(key, { merId: cfg.merId, events: [] });
      merIdMap.get(key).events.push(ev.nameZh || ev.eventId);
    });
    if (unconfiguredEvents.length > 0) {
      return {
        ok: false,
        merId: '',
        distinctMerIds: [...merIdMap.keys()],
        unconfiguredEvents,
        reason: `活動「${unconfiguredEvents.join('、')}」尚未設定統一金流商店代號（MerID），暫無法線上合併結帳`
      };
    }
    const distinctMerIds = [...merIdMap.values()].map((x) => x.merId);
    if (distinctMerIds.length > 1) {
      return {
        ok: false,
        merId: '',
        distinctMerIds,
        unconfiguredEvents: [],
        reason: `所選活動分屬不同統一金流收款商店（${distinctMerIds.join(' / ')}），為避免帳務混單，請將不同商店的賽事分開報名結帳`
      };
    }
    return {
      ok: true,
      merId: distinctMerIds[0] || '',
      distinctMerIds,
      unconfiguredEvents: [],
      reason: ''
    };
  }

  function defaultFormSchema(paymentMode = 'MANUAL_ATM') {
    return {
      paymentMode: paymentMode === 'ONLINE_PAYUNi' ? 'ONLINE_PAYUNi' : 'MANUAL_ATM',
      earlyBirdEnabled: false,
      earlyBirdEnd: '',
      bankInfo: { bankCode: '', bankName: '', bankAccount: '', bankAccountName: '' },
      bibConfirmed: false,
      bibConfirmedAt: '',
      bibConfirmedBy: '',
      addons: DEFAULT_TUR_ADDONS.map((a) => ({ ...a })),
      customFields: [{ ...DEFAULT_ADDONS_NOTE_FIELD }]
    };
  }

  function getEventBankInfo(ev, globalConfig = []) {
    const sc = parseJsonSafe(ev?.formSchemaJson, defaultFormSchema());
    const bi = sc?.bankInfo || {};
    const cfgMap = {};
    (globalConfig || []).forEach((c) => { if (c?.configKey) cfgMap[c.configKey] = c.configValue; });
    const rawBankInfo = {
      bankCode: String(bi.bankCode || '').trim(),
      bankName: String(bi.bankName || '').trim(),
      bankAccount: String(bi.bankAccount || '').trim(),
      bankAccountName: String(bi.bankAccountName || '').trim()
    };
    return {
      bankCode: rawBankInfo.bankCode || String(cfgMap.bankCode || '').trim(),
      bankName: rawBankInfo.bankName || String(cfgMap.bankName || '').trim(),
      bankAccount: rawBankInfo.bankAccount || String(cfgMap.bankAccount || '').trim(),
      bankAccountName: rawBankInfo.bankAccountName || String(cfgMap.bankAccountName || '').trim(),
      hasCustom: Boolean(rawBankInfo.bankAccount),
      raw: rawBankInfo
    };
  }

  function validateEventDateChain({ regStart, regEnd, raceStart, earlyBirdEnabled, earlyBirdEnd }) {
    const rs = normalizeExcelDate(regStart);
    const re = normalizeExcelDate(regEnd);
    const rc = normalizeExcelDate(raceStart);
    if (!rs) return { ok: false, reason: '請填寫「報名開始時間」(年/月/日)' };
    if (!re) return { ok: false, reason: '請填寫「報名截止時間」(年/月/日)' };
    if (rs > re) return { ok: false, reason: '「報名開始時間」不可晚於「報名截止時間」' };
    if (!rc) return { ok: false, reason: '請填寫「活動比賽日期 / 起跑時間」' };
    if (rc <= re) return { ok: false, reason: '「活動比賽日期」必須晚於「報名截止時間」' };
    if (earlyBirdEnabled) {
      const eb = normalizeExcelDate(earlyBirdEnd);
      if (!eb) return { ok: false, reason: '勾選啟用早鳥價時，「早鳥價截止時間」為必填' };
      if (eb < rs || eb > re) {
        return { ok: false, reason: `「早鳥價截止時間」(${eb}) 必須介於報名開始 (${rs}) 與報名截止 (${re}) 之間` };
      }
    }
    return { ok: true, reason: '', regStart: rs, regEnd: re, raceDate: rc };
  }

  function getEventRegistrationWindowStatus(ev, nowDate = new Date()) {
    if (!ev) return { open: false, code: 'missing', label: '查無活動' };
    const st = String(ev.status || '').toLowerCase();
    if (st === 'finished') return { open: false, code: 'finished', label: '已結案' };
    if (st === 'closed' || isEventBibConfirmed(ev)) return { open: false, code: 'closed', label: '報名已截止' };
    const rs = normalizeExcelDate(ev.regStart);
    const re = normalizeExcelDate(ev.regEnd);
    const todayStr = `${nowDate.getFullYear()}-${pad2(nowDate.getMonth() + 1)}-${pad2(nowDate.getDate())}`;
    if (rs && todayStr < rs) return { open: false, code: 'not_started', label: `尚未開放（${rs} 開放報名）`, regStart: rs, regEnd: re };
    if (re && todayStr > re) return { open: false, code: 'ended', label: `報名已截止（${re} 截止）`, regStart: rs, regEnd: re };
    return { open: true, code: 'open', label: rs && re ? `開放報名（${rs} ~ ${re}）` : '開放報名中', regStart: rs, regEnd: re };
  }

  function hasEarlyBirdRegistrations(ev, participants = [], categories = [], catId = '') {
    if (!ev) return { locked: false, count: 0 };
    const catMap = new Map((categories || []).filter((c) => c.eventId === ev.eventId).map((c) => [c.catId, c]));
    let count = 0;
    (participants || []).forEach((p) => {
      if (p.eventId !== ev.eventId) return;
      if (String(p.payStatus || '').toUpperCase() === 'CANCELLED') return;
      if (catId && p.catId !== catId) return;
      const cat = catMap.get(p.catId);
      const cf = parseJsonSafe(p.customFieldsJson, {});
      const markedEb = cf?.isEarlyBird === true || String(p.remark || '').includes('[早鳥價]');
      const matchedFee = cat && Number(cat.earlyBirdFee || 0) > 0 && Number(cat.earlyBirdFee) < Number(cat.fee || 0) && Number(p.totalAmount || 0) === Number(cat.earlyBirdFee);
      if (markedEb || matchedFee) count++;
    });
    return { locked: count > 0, count };
  }

  function getEventBibConfirmInfo(ev) {
    if (!ev) return { confirmed: false, confirmedAt: '', confirmedBy: '' };
    const sc = parseJsonSafe(ev.formSchemaJson, defaultFormSchema());
    const st = String(ev.status || '').toLowerCase();
    let confirmed = false;
    if (st === 'finished') confirmed = true;
    else if (typeof sc?.bibConfirmed === 'boolean') confirmed = sc.bibConfirmed;
    else confirmed = st === 'closed';
    return {
      confirmed,
      confirmedAt: String(sc?.bibConfirmedAt || ''),
      confirmedBy: String(sc?.bibConfirmedBy || '')
    };
  }

  function isEventBibConfirmed(ev) {
    return getEventBibConfirmInfo(ev).confirmed;
  }

  function normalizeEarlyBirdEnd(raw) {
    const s = String(raw || '').trim().replace('T', ' ');
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s} 23:59:59`;
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s)) return `${s}:59`;
    return s;
  }

  function getEventEarlyBirdConfig(ev) {
    const sc = parseJsonSafe(ev?.formSchemaJson, defaultFormSchema());
    return {
      enabled: Boolean(sc?.earlyBirdEnabled),
      endTime: normalizeEarlyBirdEnd(sc?.earlyBirdEnd || '')
    };
  }

  function isEarlyBirdActive(ev, nowDate = new Date()) {
    const cfg = getEventEarlyBirdConfig(ev);
    if (!cfg.enabled || !cfg.endTime) return false;
    const endDt = parseDateTime(cfg.endTime);
    if (!endDt) return false;
    const refMs = nowDate instanceof Date ? nowDate.getTime() : Number(nowDate || Date.now());
    return refMs <= endDt.getTime();
  }

  function getEffectiveCategoryPrice(ev, cat, nowDate = new Date()) {
    const regularFee = Number(cat?.fee || 0);
    const earlyBirdFee = Number(cat?.earlyBirdFee || 0);
    const ebCfg = getEventEarlyBirdConfig(ev);
    const active = isEarlyBirdActive(ev, nowDate);
    const useEarlyBird = Boolean(active && earlyBirdFee > 0 && earlyBirdFee < regularFee);
    return {
      regularFee,
      earlyBirdFee,
      fee: useEarlyBird ? earlyBirdFee : regularFee,
      isEarlyBird: useEarlyBird,
      earlyBirdEnabled: ebCfg.enabled,
      earlyBirdActive: active,
      endTime: ebCfg.endTime
    };
  }

  /**
   * 評估活動是否符合安全刪除資格（方案 B）：
   * 1. 權限：自建承辦人或最高管理員
   * 2. 狀態：未結案、未超過比賽起跑時間、無有效感應計時紀錄
   * 3. 報名防呆：有效報名人數（非 CANCELLED）必須為 0；
   *    有人報名須先協調退款並全數轉為「已取消／已退款 (CANCELLED)」後才可刪除
   */
  function evaluateEventDeleteEligibility(ev, opts = {}) {
    const user = opts.user || null;
    const participants = Array.isArray(opts.participants) ? opts.participants : [];
    const timingLogs = Array.isArray(opts.timingLogs) ? opts.timingLogs : [];
    const nowDate = opts.now instanceof Date ? opts.now : new Date(opts.now || Date.now());
    const refMs = nowDate.getTime();

    const isSuper = user?.role === 'super_admin';
    const isOwner = Boolean(user && ev?.ownerUsername && String(ev.ownerUsername) === String(user.username));
    const isOwnerOrSuper = isSuper || isOwner;
    const isFinished = String(ev?.status || '').toLowerCase() === 'finished';

    const raceStartDt = parseDateTime(ev?.raceStart || '');
    const regEndDt = parseDateTime(ev?.regEnd || '');
    const isPastRaceStart = Boolean(raceStartDt && refMs > raceStartDt.getTime());
    const isPastRegEnd = Boolean(regEndDt && refMs > regEndDt.getTime());

    const evParts = ev ? participants.filter((p) => p.eventId === ev.eventId) : [];
    const activeParts = evParts.filter((p) => String(p.payStatus || '').toUpperCase() !== 'CANCELLED');
    const paidCount = activeParts.filter((p) => String(p.payStatus || '').toUpperCase() === 'PAID').length;
    const unpaidCount = activeParts.length - paidCount;
    const cancelledCount = evParts.length - activeParts.length;
    const timingLogCount = ev ? timingLogs.filter((l) => l.eventId === ev.eventId && l.isValid !== false).length : 0;

    const warnings = [];
    if (isFinished) warnings.push('本活動已結案（刪除將一併移除此場之結案成績與設定，建議先下載單一活動備份）');
    if (timingLogCount > 0) warnings.push(`本活動已有 ${timingLogCount} 筆有效感應計時紀錄`);
    if (isPastRaceStart) warnings.push(`已超過活動比賽起跑時間（${ev.raceStart}）`);
    if (activeParts.length > 0) {
      warnings.push(`尚有 ${activeParts.length} 位有效報名者（已繳費 ${paidCount} 人、未繳費 ${unpaidCount} 人），若為正式退賽請先完成退款溝通或先下載單案備份`);
    }

    const reasons = [];
    if (!ev) reasons.push('找不到指定活動資料');
    if (ev && !isOwnerOrSuper) reasons.push('僅活動建立者（承辦人本人）或最高管理員可刪除此活動');
    reasons.push(...warnings);

    const canDelete = reasons.length === 0;
    const canForceDelete = Boolean(ev && isOwnerOrSuper && warnings.length > 0);
    return {
      canDelete,
      canForceDelete,
      requiresForce: canForceDelete,
      isSuper,
      isOwner,
      isOwnerOrSuper,
      isFinished,
      isPastRaceStart,
      isPastRegEnd,
      timingLogCount,
      totalParticipants: evParts.length,
      activeCount: activeParts.length,
      paidCount,
      unpaidCount,
      cancelledCount,
      needsRefundAck: canDelete && cancelledCount > 0,
      warnings,
      reasons
    };
  }

  function formatRemainDurationZh(diffMs) {
    const sec = Math.max(0, Math.ceil(Number(diffMs || 0) / 1000));
    const days = Math.floor(sec / 86400);
    const hrs = Math.floor((sec % 86400) / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const remSec = sec % 60;
    const parts = [];
    if (days > 0) parts.push(`${days} 天`);
    if (hrs > 0 || days > 0) parts.push(`${hrs} 小時`);
    if (mins > 0 || hrs > 0 || days > 0) parts.push(`${mins} 分`);
    if (days === 0 && hrs === 0) parts.push(`${remSec} 秒`);
    return parts.join(' ');
  }

  /**
   * 評估場次是否符合「晶片感應作業 / 報到」下拉資格（選項 B 嚴格模式）：
   * - 未結案（status !== 'finished'）
   * - 已完成最終配號確認鎖定（bibConfirmed === true）
   * - 且場內已有至少 1 位「完成報名繳費 (PAID) 且已排號 (bibNumber 非空)」之選手
   * - 報到／寫卡（CHECKIN / WRITER）可於報名前、開賽前提前開放
   * - 其餘管制站（CP* / LAP / FINISH）須達活動設定之開始日期與時間（raceStart）方可感應
   */
  function evaluateChipEventStatus(ev, opts = {}) {
    const participants = Array.isArray(opts.participants) ? opts.participants : [];
    const nowDate = opts.now instanceof Date ? opts.now : new Date(opts.now || Date.now());
    const nowMs = nowDate.getTime();
    const isFinished = String(ev?.status || '').toLowerCase() === 'finished';
    const bibConfirmed = Boolean(ev && isEventBibConfirmed(ev));
    const paidBibbed = ev
      ? participants.filter((p) => p.eventId === ev.eventId && String(p.payStatus || '').toUpperCase() === 'PAID' && Boolean(String(p.bibNumber || '').trim()))
      : [];
    const checkedInCount = paidBibbed.filter((p) => p.checkinStatus === 'checked_in').length;
    const chippedCount = paidBibbed.filter((p) => Boolean(p.chipUid)).length;
    const paidBibCount = paidBibbed.length;

    const categories = Array.isArray(opts.categories) ? opts.categories : [];
    const sched = categories.length ? getEventScheduleSummary(ev, categories) : null;
    const raceStartStr = String((sched && sched.earliestStartStr) || ev?.raceStart || '').trim();
    const startDt = raceStartStr ? parseDateTime(raceStartStr) : null;
    const hasRaceStart = Boolean(startDt);
    const raceStarted = Boolean(startDt && nowMs >= startDt.getTime());
    const remainToStartMs = startDt && nowMs < startDt.getTime() ? (startDt.getTime() - nowMs) : 0;

    const regStartDt = ev?.regStart ? parseDateTime(ev.regStart) : null;
    const regEndDt = ev?.regEnd ? parseDateTime(ev.regEnd) : null;
    const isBeforeReg = Boolean(regStartDt && nowMs < regStartDt.getTime());
    const isInReg = Boolean(regStartDt && regEndDt && nowMs >= regStartDt.getTime() && nowMs <= regEndDt.getTime());

    const eligibleForCheckin = Boolean(ev && !isFinished && bibConfirmed && paidBibCount > 0);
    let phaseBadge = '';
    if (isFinished) phaseBadge = '🔒 已結案';
    else if (!hasRaceStart) phaseBadge = '⚠️ 僅開放報到（未設開賽時間）';
    else if (raceStarted) phaseBadge = '🟢 已開賽・全站開放';
    else if (isBeforeReg) phaseBadge = '📋 報名前・可提前報到';
    else if (isInReg) phaseBadge = '📋 報名中・可提前報到';
    else phaseBadge = '📋 開賽前・可提前報到';

    return {
      eligibleForCheckin,
      isFinished,
      bibConfirmed,
      paidBibCount,
      checkedInCount,
      chippedCount,
      raceStartStr,
      hasRaceStart,
      raceStarted,
      remainToStartMs,
      remainToStartText: remainToStartMs > 0 ? formatRemainDurationZh(remainToStartMs) : '',
      isBeforeReg,
      isInReg,
      phaseBadge
    };
  }

  function formatChipEventOptionLabel(ev) {
    if (!ev) return '';
    return String(ev.nameZh || ev.eventId || '').trim();
  }

  /**
   * 管制站時間防呆檢核：
   * - WRITER / CHECKIN：未結案即可提前作業（含報名前／開賽前）
   * - 其餘所有管制站（CP* / LAP / FINISH / DNF 等）：
   *   必須已設定開賽時間，且感應時間（即時或補登）>= 活動／組別設定之開始日期與時間
   */
  function evaluateStationTimeGuard(ev, stationCode, opts = {}) {
    const code = String(stationCode || '').trim().toUpperCase();
    if (!ev) return { allowed: false, code: 'NO_EVENT', reason: '找不到指定活動資料' };
    if (String(ev.status || '').toLowerCase() === 'finished') {
      return { allowed: false, code: 'EVENT_FINISHED', reason: '本活動已結案鎖定，禁止寫入感應紀錄' };
    }
    if (code === 'WRITER' || code === 'CHECKIN') {
      return { allowed: true, code: 'EARLY_CHECKIN_OPEN', isCheckinStation: true, reason: '' };
    }
    const participant = opts.participant || null;
    const categories = Array.isArray(opts.categories) ? opts.categories : [];
    const startTimeStr = participant
      ? (getEffectiveParticipantRaceStart(ev, participant, categories) || '')
      : (categories.length
        ? (getEventScheduleSummary(ev, categories).earliestStartStr || String(ev.raceStart || '').trim())
        : String(ev.raceStart || '').trim());
    const startDt = startTimeStr ? parseDateTime(startTimeStr) : null;
    if (!startDt) {
      return {
        allowed: false,
        code: 'NO_RACE_START',
        startTimeStr: '',
        reason: `本活動尚未設定開始日期與時間，僅開放 CHECKIN 報到檢錄；請先由承辦人設定起跑時間後再啟用 ${code || '管制站'}。`
      };
    }
    const senseMs = Number.isFinite(opts.senseMs)
      ? opts.senseMs
      : (Number.isFinite(opts.nowMs) ? opts.nowMs : getSyncedNow());
    if (senseMs < startDt.getTime()) {
      const diffMs = startDt.getTime() - senseMs;
      const remainText = formatRemainDurationZh(diffMs);
      const isCustom = Boolean(opts.isCustomTime);
      return {
        allowed: false,
        code: 'BEFORE_RACE_START',
        startTimeStr,
        remainMs: diffMs,
        remainText,
        reason: isCustom
          ? `補登時間早於活動設定開始時間（${startTimeStr}），禁止寫入 ${code || '管制站'}！`
          : `尚未達活動設定開始時間（${startTimeStr}，尚餘 ${remainText}），${code || '此管制站'}防呆鎖定中（僅 CHECKIN 報到可提前作業）。`
      };
    }
    return { allowed: true, code: 'OPEN', startTimeStr, reason: '' };
  }

  const CERT_CUSTOM_ELEMENTS = [
    { key: 'eventName', label: '1. 活動名稱', icon: '🏁', toggleKey: 'showEventName', minSize: 18, maxSize: 96, isLogo: false },
    { key: 'date', label: '2. 活動日期', icon: '📅', toggleKey: 'showDate', minSize: 14, maxSize: 56, isLogo: false },
    { key: 'runnerName', label: '3. 選手姓名', icon: '🏃', toggleKey: 'showRunnerName', minSize: 28, maxSize: 160, isLogo: false },
    { key: 'bib', label: '4. 號碼布', icon: '🏷️', toggleKey: 'showBib', minSize: 16, maxSize: 72, isLogo: false },
    { key: 'gender', label: '5. 性別', icon: '⚧️', toggleKey: 'showGender', minSize: 14, maxSize: 56, isLogo: false },
    { key: 'category', label: '6. 組別', icon: '🎯', toggleKey: 'showCategory', minSize: 16, maxSize: 72, isLogo: false },
    { key: 'overallRank', label: '7. 總名次', icon: '🏆', toggleKey: 'showOverallRank', minSize: 16, maxSize: 64, isLogo: false },
    { key: 'catRank', label: '8. 組名次', icon: '🥇', toggleKey: 'showCatRank', minSize: 16, maxSize: 64, isLogo: false },
    { key: 'primaryResult', label: '9. 完賽時間', icon: '⏱️', toggleKey: 'showPrimaryResult', minSize: 28, maxSize: 140, isLogo: false },
    { key: 'secondaryResult', label: '10. 里程/圈數', icon: '📏', toggleKey: 'showSecondaryResult', minSize: 16, maxSize: 72, isLogo: false },
    { key: 'pace', label: '11. 均速', icon: '⚡', toggleKey: 'showPace', minSize: 14, maxSize: 60, isLogo: false },
    { key: 'chipTime', label: '12. 晶片時間', icon: '📡', toggleKey: 'showChipTime', minSize: 14, maxSize: 60, isLogo: false },
    { key: 'gunTime', label: '13. 大會時間', icon: '🔫', toggleKey: 'showGunTime', minSize: 14, maxSize: 60, isLogo: false },
    { key: 'certNo', label: '14. 證書字號', icon: '🔢', toggleKey: 'showCertNo', minSize: 12, maxSize: 44, isLogo: false },
    { key: 'remark', label: '15. 備註', icon: '📝', toggleKey: 'showRemark', minSize: 12, maxSize: 44, isLogo: false },
    { key: 'logo', label: 'TUR 官方 LOGO', icon: '🖼️', toggleKey: 'showOfficialStamp', minSize: 40, maxSize: 180, isLogo: true },
    { key: 'chipSplits', label: '晶片分段時間', icon: '⏱️', toggleKey: 'showSplitAnalysis', minSize: 14, maxSize: 40, isLogo: false, isChipSplits: true },
    { key: 'officialSeal', label: '官方認證章', icon: '🏅', toggleKey: 'showOfficialStamp', minSize: 48, maxSize: 180, isLogo: true, isSeal: true },
    { key: 'organizer', label: '主辦單位', icon: '🏛️', toggleKey: null, minSize: 14, maxSize: 56, isLogo: false },
    { key: 'director', label: '賽事總監', icon: '🎖️', toggleKey: 'showRaceDirector', minSize: 14, maxSize: 56, isLogo: false }
  ];

  const CHIP_SPLIT_FORMATS = [
    { id: 'compact', name: '精簡橫排（CP1 02:15:10 ｜ CP2 05:40:22）' },
    { id: 'table', name: '多列明細表（站點／累積里程／通過時間）' },
    { id: 'plain', name: '無框透明純文字（適合對齊自訂底圖格線）' }
  ];

  function defaultChipSplitsConfig(orientation = 'landscape') {
    const isP = orientation === 'portrait';
    return {
      enabled: true,
      format: 'compact', // 'compact' | 'table' | 'plain'
      x: 0.50,
      y: isP ? 0.72 : 0.71,
      widthPct: 0.82,
      fontSize: isP ? 25 : 24,
      color: '',
      align: 'center',
      excludedStations: []
    };
  }

  function defaultOfficialSealConfig(orientation = 'landscape') {
    const isP = orientation === 'portrait';
    return {
      enabled: true,
      styleId: 'seal_royal_navy',
      x: isP ? 0.81 : 0.85,
      y: isP ? 0.81 : 0.78,
      scale: 1.0,
      opacity: 1.0,
      organizerOverride: ''
    };
  }

  function getMergedChipSplitsConfig(cfg) {
    const base = defaultChipSplitsConfig(cfg?.orientation || 'landscape');
    const saved = cfg?.chipSplitsConfig && typeof cfg.chipSplitsConfig === 'object' ? cfg.chipSplitsConfig : {};
    const merged = { ...base, ...saved };
    if (typeof saved.enabled !== 'boolean' && typeof cfg?.showSplitAnalysis === 'boolean') {
      merged.enabled = cfg.showSplitAnalysis;
    }
    if (!Array.isArray(merged.excludedStations)) merged.excludedStations = [];
    if (!['compact', 'table', 'plain'].includes(merged.format)) merged.format = 'compact';
    merged.x = Math.max(0.05, Math.min(0.95, Number(merged.x ?? base.x)));
    merged.y = Math.max(0.05, Math.min(0.95, Number(merged.y ?? base.y)));
    merged.widthPct = Math.max(0.25, Math.min(0.96, Number(merged.widthPct ?? base.widthPct)));
    merged.fontSize = Math.max(12, Math.min(40, Number(merged.fontSize ?? base.fontSize)));
    if (!['left', 'center', 'right'].includes(merged.align)) merged.align = 'center';
    return merged;
  }

  function getMergedOfficialSealConfig(cfg) {
    const base = defaultOfficialSealConfig(cfg?.orientation || 'landscape');
    const saved = cfg?.officialSealConfig && typeof cfg.officialSealConfig === 'object' ? cfg.officialSealConfig : {};
    const merged = { ...base, ...saved };
    if (typeof saved.enabled !== 'boolean' && typeof cfg?.showOfficialStamp === 'boolean') {
      merged.enabled = cfg.showOfficialStamp;
    }
    merged.x = Math.max(0.05, Math.min(0.95, Number(merged.x ?? base.x)));
    merged.y = Math.max(0.05, Math.min(0.95, Number(merged.y ?? base.y)));
    merged.scale = Math.max(0.4, Math.min(2.2, Number(merged.scale ?? base.scale)));
    merged.opacity = Math.max(0.15, Math.min(1.0, Number(merged.opacity ?? base.opacity)));
    merged.organizerOverride = String(merged.organizerOverride || '').trim();
    return merged;
  }

  function defaultCustomBgElements(orientation = 'landscape') {
    const isP = orientation === 'portrait';
    return {
      eventName:       { visible: true,  x: 0.50, y: isP ? 0.13 : 0.14, size: isP ? 50 : 58, color: '#ffffff', align: 'center' },
      date:            { visible: true,  x: 0.20, y: 0.92, size: isP ? 26 : 28, color: '#ffffff', align: 'center' },
      runnerName:      { visible: true,  x: 0.50, y: isP ? 0.35 : 0.37, size: isP ? 108 : 124, color: '#ffffff', align: 'center' },
      bib:             { visible: true,  x: 0.30, y: isP ? 0.44 : 0.47, size: isP ? 32 : 34, color: '#fde047', align: 'center' },
      gender:          { visible: true,  x: 0.50, y: isP ? 0.44 : 0.47, size: isP ? 30 : 32, color: '#e2e8f0', align: 'center' },
      category:        { visible: true,  x: 0.70, y: isP ? 0.44 : 0.47, size: isP ? 32 : 34, color: '#fde047', align: 'center' },
      primaryResult:   { visible: true,  x: 0.50, y: isP ? 0.55 : 0.59, size: isP ? 82 : 92, color: '#fde047', align: 'center' },
      secondaryResult: { visible: true,  x: 0.50, y: isP ? 0.62 : 0.66, size: isP ? 34 : 36, color: '#ffffff', align: 'center' },
      overallRank:     { visible: true,  x: 0.28, y: isP ? 0.68 : 0.72, size: isP ? 28 : 30, color: '#e2e8f0', align: 'center' },
      catRank:         { visible: true,  x: 0.50, y: isP ? 0.68 : 0.72, size: isP ? 28 : 30, color: '#e2e8f0', align: 'center' },
      pace:            { visible: true,  x: 0.72, y: isP ? 0.68 : 0.72, size: isP ? 28 : 30, color: '#e2e8f0', align: 'center' },
      chipTime:        { visible: false, x: 0.35, y: isP ? 0.73 : 0.76, size: isP ? 24 : 26, color: '#cbd5e1', align: 'center' },
      gunTime:         { visible: false, x: 0.65, y: isP ? 0.73 : 0.76, size: isP ? 24 : 26, color: '#cbd5e1', align: 'center' },
      certNo:          { visible: false, x: 0.16, y: isP ? 0.05 : 0.06, size: isP ? 18 : 20, color: '#94a3b8', align: 'left' },
      remark:          { visible: false, x: 0.50, y: isP ? 0.76 : 0.77, size: isP ? 22 : 24, color: '#fde68a', align: 'center' },
      logo:            { visible: true,  x: 0.50, y: isP ? 0.83 : 0.83, size: isP ? 96 : 108, color: '#f59e0b', align: 'center' },
      chipSplits:      { visible: true,  x: 0.50, y: isP ? 0.72 : 0.71, size: isP ? 25 : 24, color: '#ffffff', align: 'center' },
      officialSeal:    { visible: true,  x: isP ? 0.81 : 0.85, y: isP ? 0.81 : 0.78, size: isP ? 82 : 84, color: '#f59e0b', align: 'center' },
      organizer:       { visible: true,  x: 0.50, y: 0.92, size: isP ? 26 : 28, color: '#ffffff', align: 'center' },
      director:        { visible: true,  x: 0.80, y: 0.92, size: isP ? 26 : 28, color: '#fde047', align: 'center' }
    };
  }

  function getMergedCustomBgElements(cfg) {
    const base = defaultCustomBgElements(cfg?.orientation || 'landscape');
    const saved = cfg?.customBgElements && typeof cfg.customBgElements === 'object' ? cfg.customBgElements : {};
    const out = {};
    CERT_CUSTOM_ELEMENTS.forEach(({ key, toggleKey }) => {
      const merged = { ...base[key], ...(saved[key] || {}) };
      if (toggleKey && typeof cfg?.[toggleKey] === 'boolean') {
        merged.visible = cfg[toggleKey];
      }
      out[key] = merged;
    });
    return out;
  }

  function compressCustomBgImage(dataUrl, maxDim = 1280, maxChars = 42000) {
    return new Promise((resolve) => {
      if (!dataUrl || typeof global.document === 'undefined') return resolve(dataUrl || '');
      if (dataUrl.length <= maxChars) return resolve(dataUrl);
      const img = new Image();
      img.onload = () => {
        try {
          let w = img.width || maxDim;
          let h = img.height || Math.round(maxDim * 0.707);
          const ratio = Math.min(1, maxDim / Math.max(w, h));
          w = Math.max(320, Math.round(w * ratio));
          h = Math.max(240, Math.round(h * ratio));
          const c = global.document.createElement('canvas');
          let out = dataUrl;
          let curScale = 1;
          try {
            for (let attempt = 0; attempt < 6; attempt++) {
              c.width = Math.max(320, Math.round(w * curScale));
              c.height = Math.max(240, Math.round(h * curScale));
              const g = c.getContext('2d');
              g.drawImage(img, 0, 0, c.width, c.height);
              for (const q of [0.82, 0.72, 0.62, 0.52, 0.42]) {
                out = c.toDataURL('image/jpeg', q);
                if (out.length <= maxChars) return resolve(out);
              }
              curScale *= 0.8;
            }
            resolve(out);
          } finally {
            c.width = 0;
            c.height = 0;
          }
        } catch (_) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function defaultCertConfig() {
    return {
      certMode: 'official', // 'official' (官方證書，無個人照片) | 'custom_runner' (選手客製化證書，含個人照片)
      engine: 'official', // 相容舊版：當有上傳 customBgDataUrl 時自動套印自訂底圖
      orientation: 'landscape', // 'landscape' | 'portrait'
      layoutId: 'classic',
      paletteId: 'tur-gold',
      fontId: 'sans-modern',
      customBgDataUrl: '',
      customBgFit: 'cover', // 'cover' (滿版裁切) | 'stretch' (滿版貼合A4不裁邊) | 'contain' (完整保留比例)
      customBgOverlayOpacity: 0, // 0 ~ 0.55 底圖遮罩暗度
      customBgTextShadow: true, // 深色底圖開啟立體陰影；淺色底圖關閉讓深色字更銳利
      customTextPos: {
        nameX: 0.5, nameY: 0.38,
        bibX: 0.5, bibY: 0.46,
        resultX: 0.5, resultY: 0.58,
        color: '#ffffff',
        align: 'center',
        fontScale: 1.12
      },
      // 活動賽事總監姓名（預設空白，由承辦人選填；留空時證書頁尾自動省略賽事總監欄）
      raceDirectorName: '',
      // 15 項標準證書欄位開關
      showEventName: true,       // 1. 活動名稱
      showDate: true,            // 2. 活動日期
      showRunnerName: true,      // 3. 選手姓名
      showBib: true,             // 4. 號碼布
      showGender: true,          // 5. 性別
      showCategory: true,        // 6. 組別
      showOverallRank: true,     // 7. 總名次
      showCatRank: true,         // 8. 組名次
      showPrimaryResult: true,   // 9. 完賽時間
      showSecondaryResult: true, // 10. 里程/圈數
      showPace: true,            // 11. 均速
      showChipTime: false,       // 12. 晶片時間
      showGunTime: false,        // 13. 大會時間
      showCertNo: false,         // 14. 證書字號
      showRemark: false,         // 15. 備註
      // 延伸視覺與拖曳排版開關
      useFreeLayout: false,
      showRaceDirector: true,
      showSplitAnalysis: true,
      showOfficialStamp: true,
      allowPublicPhotoQuote: true,
      enableWarrior800: true,
      chipSplitsConfig: defaultChipSplitsConfig('landscape'),
      officialSealConfig: defaultOfficialSealConfig('landscape')
    };
  }

  function parseJsonSafe(str, fallback) {
    try {
      if (!str) return fallback;
      const parsed = typeof str === 'object' ? str : JSON.parse(str);
      if (Array.isArray(parsed)) return parsed;
      if (Array.isArray(fallback)) return fallback;
      return { ...fallback, ...parsed };
    } catch (_) { return fallback; }
  }

  /* --------------------------------------------------------------------------
   * 3B. 軌跡里程插值引擎（Haversine 累計里程 + getPointByKm）與共用語義工具
   * -------------------------------------------------------------------------- */
  function haversineDistanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371.0088;
    const toRad = (deg) => (Number(deg) * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  }

  function normalizeTrackPoints(raw) {
    if (!Array.isArray(raw) || !raw.length) return [];
    const out = [];
    let cum = 0;
    for (let i = 0; i < raw.length; i++) {
      const item = raw[i];
      let lat = NaN, lng = NaN, kmVal = null;
      if (Array.isArray(item) && item.length >= 2) {
        lat = Number(item[0]);
        lng = Number(item[1]);
        if (item.length >= 3 && item[2] !== undefined && item[2] !== null && item[2] !== '') {
          const k = Number(item[2]);
          if (isFinite(k) && k >= 0) kmVal = k;
        }
      } else if (item && typeof item === 'object') {
        lat = Number(item.lat);
        lng = Number(item.lng);
        const rawK = item.cumKm !== undefined ? item.cumKm : item.km;
        if (rawK !== undefined && rawK !== null && rawK !== '') {
          const k = Number(rawK);
          if (isFinite(k) && k >= 0) kmVal = k;
        }
      }
      if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
      if (kmVal === null) {
        if (out.length > 0) {
          cum += haversineDistanceKm(out[out.length - 1].lat, out[out.length - 1].lng, lat, lng);
        }
        kmVal = Number(cum.toFixed(2));
      } else {
        cum = Math.max(cum, kmVal);
      }
      out.push({
        lat: Number(lat.toFixed(5)),
        lng: Number(lng.toFixed(5)),
        km: Number(kmVal.toFixed(2)),
        cumKm: Number(kmVal.toFixed(2))
      });
    }
    return out;
  }

  function douglasPeuckerTrack_(pts, eps) {
    if (pts.length <= 2) return pts.slice();
    const keep = new Uint8Array(pts.length);
    keep[0] = 1;
    keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [s, e] = stack.pop();
      let maxD = -1;
      let idx = -1;
      const ax = pts[s].lng, ay = pts[s].lat;
      const bx = pts[e].lng, by = pts[e].lat;
      const dx = bx - ax, dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      for (let i = s + 1; i < e; i++) {
        const px = pts[i].lng, py = pts[i].lat;
        let t = lenSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + t * dx;
        const cy = ay + t * dy;
        const d = Math.hypot(px - cx, py - cy);
        if (d > maxD) { maxD = d; idx = i; }
      }
      if (maxD > eps && idx > s && idx < e) {
        keep[idx] = 1;
        stack.push([s, idx], [idx, e]);
      }
    }
    const res = [];
    for (let i = 0; i < pts.length; i++) if (keep[i]) res.push(pts[i]);
    return res;
  }

  /**
   * Douglas-Peucker 自動軌跡抽稀與輕量化壓縮
   * - 先計算原始完整累積里程，再動態壓縮至 400～800 個關鍵轉折點（強制保留起終點）
   * - 經緯度四捨五入至小數 5 位、里程至小數 2 位，產出精簡二維陣列 [[lat, lng, km], ...]
   */
  function compressTrackPoints(rawPts, { minPoints = 400, maxPoints = 800 } = {}) {
    const clean = [];
    let cumKm = 0;
    for (let i = 0; i < (rawPts || []).length; i++) {
      const item = rawPts[i];
      const lat = Array.isArray(item) ? Number(item[0]) : Number(item?.lat);
      const lng = Array.isArray(item) ? Number(item[1]) : Number(item?.lng);
      if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
      if (clean.length) {
        const prev = clean[clean.length - 1];
        if (Math.abs(prev.lat - lat) < 1e-6 && Math.abs(prev.lng - lng) < 1e-6) continue;
        cumKm += haversineDistanceKm(prev.lat, prev.lng, lat, lng);
      }
      clean.push({ lat, lng, km: cumKm });
    }
    const rawCount = Array.isArray(rawPts) ? rawPts.length : 0;
    if (clean.length < 2) {
      return { rawCount, compressedCount: clean.length, totalKm: 0, points: [], points2d: [], summaryText: `原始 ${rawCount} 點` };
    }
    const totalKm = Number(cumKm.toFixed(2));
    const hiBound = Math.max(2, Math.round(Number(maxPoints) || 800));
    const loBound = Math.min(hiBound, Math.max(2, Math.round(Number(minPoints) || 400)));

    let selected = clean;
    if (clean.length > hiBound) {
      let loEps = 0;
      let hiEps = 0.00005;
      while (douglasPeuckerTrack_(clean, hiEps).length > hiBound && hiEps < 1) {
        hiEps *= 2;
      }
      selected = douglasPeuckerTrack_(clean, hiEps);
      for (let iter = 0; iter < 14; iter++) {
        if (selected.length >= loBound && selected.length <= hiBound) break;
        const mid = (loEps + hiEps) / 2;
        const cand = douglasPeuckerTrack_(clean, mid);
        if (cand.length > hiBound) {
          loEps = mid;
        } else {
          hiEps = mid;
          selected = cand;
        }
      }
      if (selected.length > hiBound) {
        const step = (selected.length - 1) / (hiBound - 1);
        const sampled = [];
        for (let i = 0; i < hiBound; i++) {
          sampled.push(selected[i === hiBound - 1 ? selected.length - 1 : Math.round(i * step)]);
        }
        selected = sampled;
      }
    }

    const points2d = selected.map((p, idx) => [
      Number(p.lat.toFixed(5)),
      Number(p.lng.toFixed(5)),
      idx === selected.length - 1 ? totalKm : Number(p.km.toFixed(2))
    ]);
    const points = points2d.map(([lat, lng, km]) => ({ lat, lng, km, cumKm: km }));
    return {
      rawCount,
      compressedCount: points2d.length,
      totalKm,
      points,
      points2d,
      summaryText: `原始 ${rawCount.toLocaleString()} 點 → 精簡為 ${points2d.length.toLocaleString()} 點`
    };
  }

  function computeTrackDistances(rawPoints) {
    if (!Array.isArray(rawPoints) || !rawPoints.length) {
      return { points: [], totalKm: 0 };
    }
    let cum = 0;
    const points = [];
    for (let i = 0; i < rawPoints.length; i++) {
      const lat = Number(rawPoints[i]?.lat);
      const lng = Number(rawPoints[i]?.lng);
      if (!isFinite(lat) || !isFinite(lng)) continue;
      if (points.length > 0) {
        const prev = points[points.length - 1];
        cum += haversineDistanceKm(prev.lat, prev.lng, lat, lng);
      }
      points.push({ lat, lng, cumKm: Number(cum.toFixed(4)) });
    }
    return { points, totalKm: Number(cum.toFixed(3)) };
  }

  function getPointByKm(trackPoints, targetKm) {
    if (!Array.isArray(trackPoints) || !trackPoints.length) return null;
    const needsCum = trackPoints.some((p) => typeof p?.cumKm !== 'number' || !isFinite(p.cumKm));
    const pts = needsCum ? computeTrackDistances(trackPoints).points : trackPoints;
    if (!pts.length) return null;
    const kmNum = Number(targetKm);
    if (pts.length === 1 || !isFinite(kmNum) || kmNum <= 0) {
      return { lat: Number(pts[0].lat.toFixed(6)), lng: Number(pts[0].lng.toFixed(6)), km: 0 };
    }
    const last = pts[pts.length - 1];
    if (kmNum >= last.cumKm) {
      return { lat: Number(last.lat.toFixed(6)), lng: Number(last.lng.toFixed(6)), km: Number(last.cumKm.toFixed(3)) };
    }
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].cumKm <= kmNum) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[hi];
    const span = Math.max(1e-6, b.cumKm - a.cumKm);
    const t = Math.max(0, Math.min(1, (kmNum - a.cumKm) / span));
    return {
      lat: Number((a.lat + (b.lat - a.lat) * t).toFixed(6)),
      lng: Number((a.lng + (b.lng - a.lng) * t).toFixed(6)),
      km: Number(kmNum.toFixed(3))
    };
  }

  function pickHighestCategory(ev, categories = []) {
    const list = (categories || []).filter((c) => c && (!ev || c.eventId === ev.eventId));
    if (!list.length) return null;
    const isLap = String(ev?.raceType || '').toLowerCase() === 'lap_timed';
    const sorted = [...list].sort((a, b) => {
      if (isLap) {
        const hd = Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0);
        if (hd !== 0) return hd;
        return Number(b.distanceKm || 0) - Number(a.distanceKm || 0);
      }
      const dd = Number(b.distanceKm || 0) - Number(a.distanceKm || 0);
      if (dd !== 0) return dd;
      return Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0);
    });
    return sorted[0];
  }

  function sanitizeCommentText(raw, maxLen = 500) {
    let s = String(raw || '')
      .replace(/<[^>]*>/g, '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .trim();
    if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
    return s;
  }

  function getEventPhotoAlbum(ev) {
    const url = sanitizeSafeUrl(ev?.photoAlbumUrl || '');
    const label = String(ev?.photoAlbumLabel || '').trim();
    return { url, label };
  }

  /* --------------------------------------------------------------------------
   * 4. IndexedDB Wrapper (Core Stores + eventComments + syncQueue)
   * -------------------------------------------------------------------------- */
  const TurDB = (() => {
    const DB_NAME = 'TUR_GOVERNANCE_V3_DB';
    const DB_VERSION = 4;
    const KEY_PATHS = {
      events: 'eventId',
      categories: 'catId',
      stations: 'stationId',
      participants: 'participantId',
      timingLogs: 'logId',
      historyResults: 'historyId',
      members: 'memberId',
      users: 'username',
      globalConfig: 'configKey',
      announcements: 'newsId',
      eventComments: 'commentId',
      syncQueue: 'qid'
    };
    const STORES = Object.keys(KEY_PATHS);
    let db = null;

    function open() {
      return new Promise((resolve, reject) => {
        if (db) return resolve(db);
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const idb = e.target.result;
          STORES.forEach((s) => {
            if (!idb.objectStoreNames.contains(s)) {
              idb.createObjectStore(s, { keyPath: KEY_PATHS[s] });
            }
          });
        };
        req.onblocked = () => {
          reject(new Error('本機資料庫正在升級中，請關閉其他分頁後重試'));
        };
        req.onsuccess = (e) => {
          db = e.target.result;
          db.onversionchange = () => {
            try { db.close(); } catch (_) {}
            db = null;
          };
          db.onclose = () => { db = null; };
          resolve(db);
        };
        req.onerror = (e) => reject(e.target.error);
      });
    }

    function bindTxLifecycle(tx, resolve, reject, resolveVal) {
      tx.oncomplete = () => resolve(resolveVal);
      tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction error'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted (可能是儲存空間已滿)'));
    }

    function sanitize(storeName, items) {
      const kf = KEY_PATHS[storeName];
      const out = [];
      for (const it of (items || [])) {
        if (!it || typeof it !== 'object') continue;
        const v = it[kf];
        if (v === undefined || v === null || String(v).trim() === '') continue;
        out.push({ ...it, [kf]: String(v).trim() });
      }
      return out;
    }

    async function getAll(storeName) {
      const idb = await open();
      return new Promise((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
        tx.onabort = () => reject(tx.error || new Error('IndexedDB readonly aborted'));
      });
    }

    async function put(storeName, item) {
      const list = sanitize(storeName, [item]);
      if (!list.length) return item;
      const idb = await open();
      return new Promise((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(list[0]);
        bindTxLifecycle(tx, resolve, reject, list[0]);
      });
    }

    async function bulkPut(storeName, items) {
      const list = sanitize(storeName, items);
      if (!list.length) return;
      const idb = await open();
      return new Promise((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        list.forEach((it) => store.put(it));
        bindTxLifecycle(tx, resolve, reject);
      });
    }

    async function clearAndFill(storeName, items) {
      const list = sanitize(storeName, items);
      const idb = await open();
      return new Promise((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.clear();
        list.forEach((it) => store.put(it));
        bindTxLifecycle(tx, resolve, reject);
      });
    }

    async function remove(storeName, key) {
      const idb = await open();
      return new Promise((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(String(key));
        bindTxLifecycle(tx, resolve, reject);
      });
    }

    async function bulkRemove(storeName, keys) {
      const list = (keys || []).map((k) => String(k || '').trim()).filter(Boolean);
      if (!list.length) return;
      const idb = await open();
      return new Promise((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        list.forEach((k) => store.delete(k));
        bindTxLifecycle(tx, resolve, reject);
      });
    }

    async function clear(storeName) {
      const idb = await open();
      return new Promise((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        bindTxLifecycle(tx, resolve, reject);
      });
    }

    return { open, getAll, put, bulkPut, clearAndFill, remove, bulkRemove, clear, STORES, KEY_PATHS };
  })();

  /* --------------------------------------------------------------------------
   * 5. GAS Networking (JSON + JSONP Auto-Fallback + Retry + Timeout)
   * -------------------------------------------------------------------------- */
  function validateGasUrl(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url) throw new Error('尚未填入 GAS Web App 網址');
    if (url.includes('docs.google.com/spreadsheets')) {
      throw new Error('您貼入的是試算表網址，請改貼 Apps Script 部署後的 /exec 網址');
    }
    if (!/^https?:\/\//i.test(url)) throw new Error('網址必須以 https:// 開頭');
    if (/\/dev(\?|$)/i.test(url)) throw new Error('請勿使用測試網址 (/dev)，請改貼正式部署的 /exec 網址');
    return url;
  }

  function isValidGasUrl(rawUrl) {
    try {
      return Boolean(validateGasUrl(rawUrl));
    } catch (_) {
      return false;
    }
  }

  function buildGasQueryUrl(baseUrl, params = {}) {
    const u = new URL(validateGasUrl(baseUrl));
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null) u.searchParams.set(k, String(v));
    });
    u.searchParams.set('_t', String(Date.now()));
    return u.toString();
  }

  function parseGasText(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) throw new Error('伺服器回傳空白內容');
    if (trimmed.startsWith('<')) {
      if (/accounts\.google\.com|ServiceLogin|Sign in/i.test(trimmed)) {
        throw new Error('GAS 存取權限不足：請將部署作業「誰可以存取」設為「所有人」並建立新版本');
      }
      throw new Error('GAS 回傳了 HTML 網頁而非 JSON（請確認 /exec 網址與「所有人」權限）');
    }
    return JSON.parse(trimmed);
  }

  function isTransientGasError(err) {
    const msg = String(err?.message || err || '');
    return err instanceof TypeError ||
      err?.name === 'AbortError' ||
      /Failed to fetch|NetworkError|Load failed|逾時|Lock|too many times|429|503|502/i.test(msg);
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
    const hasAbort = typeof AbortController !== 'undefined';
    if (!hasAbort) return await fetch(url, options);
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: ac.signal });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error(`GAS 連線逾時 (${Math.round(timeoutMs / 1000)}秒)`);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  function gasJsonp(baseUrl, params = {}, timeoutMs = 25000) {
    return new Promise((resolve, reject) => {
      const cb = '__turV3Cb_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
      const sc = document.createElement('script');
      let done = false;
      const cleanup = () => { done = true; delete global[cb]; if (sc.parentNode) sc.parentNode.removeChild(sc); };
      const timer = setTimeout(() => { if (!done) { cleanup(); reject(new Error(`GAS 連線逾時 (${Math.round(timeoutMs / 1000)}秒)`)); } }, timeoutMs);
      global[cb] = (data) => { clearTimeout(timer); cleanup(); resolve(data); };
      sc.onerror = () => { clearTimeout(timer); cleanup(); reject(new Error('無法載入 GAS 腳本（請檢查網址與部署權限）')); };
      sc.src = buildGasQueryUrl(baseUrl, { ...params, callback: cb });
      document.head.appendChild(sc);
    });
  }

  async function gasGet(baseUrl, params = {}, opts = {}) {
    const timeoutMs = Number(opts.timeoutMs) || 25000;
    const retries = opts.retries !== undefined ? Number(opts.retries) : 1;
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const fullUrl = buildGasQueryUrl(baseUrl, params);
      try {
        const t0 = Date.now();
        const resp = await fetchWithTimeout(fullUrl, { method: 'GET', redirect: 'follow', cache: 'no-store' }, timeoutMs);
        const parsed = parseGasText(await resp.text());
        const t1 = Date.now();
        if (parsed && parsed.serverTime !== undefined) updateClockOffsetFromResponse(parsed.serverTime, t0, t1);
        return parsed;
      } catch (err) {
        lastErr = err;
        if (err instanceof TypeError || /Failed to fetch|NetworkError|Load failed/i.test(err.message)) {
          try {
            const t0j = Date.now();
            const parsedJ = await gasJsonp(baseUrl, params, timeoutMs);
            const t1j = Date.now();
            if (parsedJ && parsedJ.serverTime !== undefined) updateClockOffsetFromResponse(parsedJ.serverTime, t0j, t1j);
            return parsedJ;
          } catch (jsonpErr) {
            lastErr = jsonpErr;
          }
        }
        if (attempt < retries && isTransientGasError(lastErr)) {
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
          continue;
        }
        throw lastErr;
      }
    }
    throw lastErr;
  }

  let _authTokenProvider = null;
  function setAuthTokenProvider(fn) {
    _authTokenProvider = typeof fn === 'function' ? fn : null;
  }

  async function gasPost(baseUrl, bodyObj, opts = {}) {
    const url = validateGasUrl(baseUrl);
    const timeoutMs = Number(opts.timeoutMs) || 30000;
    const retries = opts.retries !== undefined ? Number(opts.retries) : 1;
    const reqBody = (bodyObj && typeof bodyObj === 'object' && !Array.isArray(bodyObj))
      ? { ...bodyObj }
      : bodyObj;
    if (reqBody && typeof reqBody === 'object' && !Array.isArray(reqBody) && reqBody.authToken === undefined && _authTokenProvider) {
      try {
        const tk = String(_authTokenProvider() || '').trim();
        if (tk) reqBody.authToken = tk;
      } catch (_) {}
    }
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const t0 = Date.now();
        const resp = await fetchWithTimeout(url, {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(reqBody)
        }, timeoutMs);
        const parsed = parseGasText(await resp.text());
        const t1 = Date.now();
        if (parsed && parsed.serverTime !== undefined) updateClockOffsetFromResponse(parsed.serverTime, t0, t1);
        if (parsed && parsed.ok === false && /Lock|鎖定|busy|too many times/i.test(String(parsed.error || '')) && attempt < retries) {
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
          continue;
        }
        return parsed;
      } catch (err) {
        lastErr = err;
        if (attempt < retries && isTransientGasError(err)) {
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  }

  /* --------------------------------------------------------------------------
   * 6. Dual-Mode Race Results Calculator (Distance + Lap Timed + 800 Warriors)
   * -------------------------------------------------------------------------- */
  function isEventNameWarrior800(eventName) {
    return /八百壯士|800壯士/i.test(String(eventName || ''));
  }

  function resolveHistoryWarrior800(h) {
    if (!h) return false;
    const v = h.isWarrior800;
    if (v === true || v === 1 || String(v).toLowerCase() === 'true') return true;
    if (v === false || v === 0 || String(v).toLowerCase() === 'false') return false;
    return isEventNameWarrior800(h.eventName);
  }

  function isCategoryWarrior800(cat) {
    if (!cat) return false;
    return cat.isWarrior800 === true || cat.isWarrior800 === 1 || String(cat.isWarrior800).toLowerCase() === 'true';
  }

  function isWarrior800Eligible(eventName, catName, totalDistanceKm, catObj = null) {
    // 活動名稱包含「八百壯士」即整場自動標示為八百壯士
    if (isEventNameWarrior800(eventName)) return true;
    // 否則若已傳入組別物件，依承辦人於組別設定之 isWarrior800 標示為準
    if (catObj && typeof catObj === 'object') return isCategoryWarrior800(catObj);
    if (Number(totalDistanceKm || 0) >= 100) return true;
    const text = `${eventName || ''} ${catName || ''}`;
    return /八百壯士|800壯士|100K|100KM/i.test(text) && Number(totalDistanceKm || 0) >= 99.5;
  }

  function computeLeaderboard({ event, categories, stations, participants, timingLogs }) {
    if (!event) return [];
    const isEventW800 = isEventNameWarrior800(event.nameZh) || isEventNameWarrior800(event.nameEn);
    const catMap = new Map(categories.filter((c) => c.eventId === event.eventId).map((c) => [c.catId, c]));
    const evStations = stations
      .filter((s) => s.eventId === event.eventId && String(s.stationCode).toUpperCase() !== 'CHECKIN')
      .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));
    const evParts = participants.filter((p) => p.eventId === event.eventId && String(p.payStatus).toUpperCase() === 'PAID' && p.bibNumber);
    const validLogs = timingLogs.filter((l) => l.eventId === event.eventId && l.isValid !== false);

    const logsByBib = new Map();
    for (const l of validLogs) {
      const b = String(l.bibNumber || '').toUpperCase();
      if (!logsByBib.has(b)) logsByBib.set(b, []);
      logsByBib.get(b).push(l);
    }
    for (const arr of logsByBib.values()) {
      arr.sort((a, b) => (parseDateTime(a.sensedTime)?.getTime() || 0) - (parseDateTime(b.sensedTime)?.getTime() || 0));
    }

    const rows = evParts.map((p) => {
      const cat = catMap.get(p.catId) || { name: '-', distanceKm: 0, timeLimitHours: 0 };
      const dg = getParticipantDowngrade(p);
      const isUnranked = Boolean(dg.isDowngraded && dg.excludeRanking);
      const effectiveStartStr = getEffectiveParticipantRaceStart(event, p, categories);
      const startDt = parseDateTime(effectiveStartStr);
      const bib = String(p.bibNumber).toUpperCase();
      const pLogs = logsByBib.get(bib) || [];
      const checkInLog = pLogs.find((l) => String(l.stationCode).toUpperCase() === 'CHECKIN') || null;
      const checkedIn = Boolean(checkInLog || String(p.checkinStatus || '').toLowerCase() === 'checked_in');
      const checkInTime = checkInLog ? String(checkInLog.sensedTime).slice(11) : '';
      const trackLogs = pLogs.filter((l) => String(l.stationCode).toUpperCase() !== 'CHECKIN');
      const penaltySec = Math.round(Number(p.penaltySeconds || 0));

      if (event.raceType === 'lap_timed') {
        const limitSec = Number(cat.timeLimitHours || 12) * 3600;
        const lapDist = Number(event.lapDistanceKm || cat.distanceKm || 1.0);
        const lapLogs = trackLogs.filter((l) => String(l.stationCode).toUpperCase() === 'LAP');
        const validLaps = [];
        const splitDetails = [];
        const lapDetails = [];
        let overtimeCount = 0;
        let prevDt = startDt;

        lapLogs.forEach((ll) => {
          const dt = parseDateTime(ll.sensedTime);
          const elapsed = (startDt && dt) ? Math.round((dt.getTime() - startDt.getTime()) / 1000) : 0;
          // 排除開賽鳴槍前的誤觸刷卡（elapsed < 0），避免計入有效圈數
          if (startDt && dt && elapsed < 0) return;
          const lapSec = (prevDt && dt) ? Math.max(1, Math.round((dt.getTime() - prevDt.getTime()) / 1000)) : null;
          const isOvertime = Boolean(startDt && elapsed > limitSec);
          if (!isOvertime) {
            validLaps.push({ ...ll, elapsed, lapSec });
            const lapNum = validLaps.length;
            const detailObj = {
              logId: ll.logId,
              lapNumber: lapNum,
              overtime: false,
              code: `LAP #${lapNum}`,
              name: `第 ${lapNum} 圈`,
              fullTime: ll.sensedTime,
              time: String(ll.sensedTime).slice(11),
              timeMs: dt ? dt.getTime() : 0,
              cumSec: elapsed,
              segSec: lapSec,
              segPace: lapSec ? formatPace(lapSec, lapDist) : '--:--',
              cumKm: Number((lapNum * lapDist).toFixed(3)),
              km: Number((lapNum * lapDist).toFixed(3)),
              source: ll.source || 'nfc',
              note: ll.note || ''
            };
            splitDetails.push(detailObj);
            lapDetails.push(detailObj);
            prevDt = dt || prevDt;
          } else {
            overtimeCount++;
            lapDetails.push({
              logId: ll.logId,
              lapNumber: null,
              overtime: true,
              code: 'LAP (超時)',
              name: '超時圈',
              fullTime: ll.sensedTime,
              time: String(ll.sensedTime).slice(11),
              timeMs: dt ? dt.getTime() : 0,
              cumSec: elapsed,
              segSec: lapSec,
              segPace: lapSec ? formatPace(lapSec, lapDist) : '--:--',
              cumKm: null,
              source: ll.source || 'nfc',
              note: ll.note || '逾限時'
            });
          }
        });

        const lapCount = validLaps.length;
        const totalDistanceKm = Number((lapCount * lapDist).toFixed(3));
        const lastLap = validLaps[validLaps.length - 1];
        const elapsedSec = lastLap && startDt ? Math.max(0, lastLap.elapsed + penaltySec) : null;
        const validLapSecs = validLaps.map((l) => l.lapSec).filter((x) => x !== null && x > 0);
        const bestLapSec = validLapSecs.length ? Math.min(...validLapSecs) : null;
        const avgLapSec = validLapSecs.length ? Math.round(validLapSecs.reduce((a, b) => a + b, 0) / validLapSecs.length) : null;
        const hasExplicitFinish = String(p.raceStatus || '').toLowerCase() === 'finished' ||
          trackLogs.some((l) => String(l.stationCode).toUpperCase() === 'FINISH');
        const isTimeExpired = Boolean(startDt && limitSec > 0 && getSyncedNow() >= startDt.getTime() + limitSec * 1000);
        // 計圈賽完賽判定：必須至少有 1 圈有效圈數 (lapCount > 0) 才可判定為已完賽
        const status = p.raceStatus === 'dnf'
          ? 'dnf'
          : (hasExplicitFinish && lapCount > 0
            ? 'finished'
            : ((event.status === 'finished' || isTimeExpired) && lapCount > 0
              ? 'finished'
              : (lapCount > 0 ? 'on_track' : (p.raceStatus === 'on_track' ? 'on_track' : 'dns'))));

        const cutoffStr = (startDt && limitSec > 0) ? formatDateTime(new Date(startDt.getTime() + limitSec * 1000)) : '';
        return {
          event, participant: p, category: cat, raceType: 'lap_timed',
          downgrade: dg, isUnranked, effectiveStartStr, cutoffStr,
          isOvertime: overtimeCount > 0,
          checkedIn, checkInLog, checkInTime,
          lapCount, overtimeCount, totalDistanceKm, elapsedSec,
          bestLapSec, avgLapSec, lastLapTime: lastLap ? String(lastLap.sensedTime).slice(11) : '',
          avgPace: elapsedSec && totalDistanceKm > 0 ? formatPace(elapsedSec, totalDistanceKm) : '--:--',
          splits: {}, splitDetails, lapDetails,
          etaSec: null, etaTimeStr: '',
          isWarrior800: status === 'finished' && lapCount > 0 && (isEventW800 || isCategoryWarrior800(cat)),
          status
        };
      } else {
        const splits = {};
        const splitDetails = [];
        const catStations = getCategoryStationRoute(cat, evStations, { includeCheckin: false });
        let prevTime = startDt;
        let prevKm = 0;
        let maxKm = 0;
        let lastCumSec = null;

        const lastCatStation = catStations.length ? catStations[catStations.length - 1] : null;
        const lastCatStCode = lastCatStation ? String(lastCatStation.stationCode || '').toUpperCase() : 'FINISH';
        const usedLogIds = new Set();

        for (let stIdx = 0; stIdx < catStations.length; stIdx++) {
          const st = catStations[stIdx];
          const stCodeU = String(st.stationCode || '').toUpperCase();
          const found = trackLogs.find((l) => !usedLogIds.has(l.logId) && String(l.stationCode).toUpperCase() === stCodeU)
            || trackLogs.find((l) => String(l.stationCode).toUpperCase() === stCodeU);
          if (found) {
            if (found.logId) usedLogIds.add(found.logId);
            const dt = parseDateTime(found.sensedTime);
            const cumSec = (startDt && dt) ? Math.max(0, Math.round((dt.getTime() - startDt.getTime()) / 1000)) : null;
            const segSec = (prevTime && dt) ? Math.max(0, Math.round((dt.getTime() - prevTime.getTime()) / 1000)) : null;
            const isLastSt = stIdx === catStations.length - 1;
            const stKm = (stCodeU === 'FINISH' || (isLastSt && !Number(st.distanceKm || 0)))
              ? Number(cat.distanceKm || st.distanceKm || 0)
              : Number(st.distanceKm || 0);
            const segKm = Math.max(0.1, Math.abs(stKm - prevKm));
            const spObj = {
              logId: found.logId,
              code: st.stationCode,
              stationId: st.stationId || '',
              name: st.name,
              km: stKm,
              cumKm: stKm,
              fullTime: found.sensedTime,
              time: String(found.sensedTime).slice(11),
              timeMs: dt ? dt.getTime() : 0,
              source: found.source || 'nfc',
              cumSec,
              segSec,
              segPace: segSec ? formatPace(segSec, segKm) : '--:--'
            };
            splits[st.stationCode] = spObj;
            if (stCodeU && stCodeU !== st.stationCode) splits[stCodeU] = spObj;
            splitDetails.push(spObj);
            prevTime = dt || prevTime;
            prevKm = stKm;
            maxKm = Math.max(maxKm, stKm);
            if (cumSec !== null) lastCumSec = cumSec;
          }
        }

        const finLog = trackLogs.find((l) => String(l.stationCode).toUpperCase() === 'FINISH')
          || (lastCatStation ? trackLogs.find((l) => String(l.stationCode).toUpperCase() === lastCatStCode) : null);
        const missingStations = finLog
          ? catStations
              .filter((st, stIdx) => {
                const cd = String(st.stationCode || '').toUpperCase();
                return cd !== 'FINISH' && cd !== 'CHECKIN' && stIdx !== catStations.length - 1 && !splits[st.stationCode];
              })
              .map((st) => st.stationCode)
          : [];
        let elapsedSec = null;
        if (finLog && startDt) {
          const fdt = parseDateTime(finLog.sensedTime);
          if (fdt) elapsedSec = Math.max(0, Math.round((fdt.getTime() - startDt.getTime()) / 1000) + penaltySec);
        }
        const catDist = Number(cat.distanceKm || 0);
        const totalDistanceKm = finLog ? Number(catDist || maxKm) : maxKm;
        const limitSec = Number(cat.timeLimitHours || 0) * 3600;
        const cutoffStr = (startDt && limitSec > 0) ? formatDateTime(new Date(startDt.getTime() + limitSec * 1000)) : '';
        const isOvertime = Boolean(finLog && elapsedSec !== null && limitSec > 0 && elapsedSec > limitSec);
        // 距離賽關門規則：逾時關門 (isOvertime) 標記為 otl，不計入正式名次、八百壯士與正式完賽證書
        const status = p.raceStatus === 'dnf'
          ? 'dnf'
          : (finLog ? (isOvertime ? 'otl' : 'finished') : (trackLogs.length > 0 ? 'on_track' : p.raceStatus));

        // 預估完賽時間 (ETA)：在途且已過中途站
        let etaSec = null;
        let etaTimeStr = '';
        if (status === 'on_track' && startDt && lastCumSec > 0 && maxKm > 0 && catDist > maxKm) {
          etaSec = Math.round((lastCumSec / maxKm) * catDist);
          etaTimeStr = formatDateTime(new Date(startDt.getTime() + etaSec * 1000)).slice(11);
        }

        return {
          event, participant: p, category: cat, raceType: 'distance',
          downgrade: dg, isUnranked, effectiveStartStr, cutoffStr, isOvertime,
          missingStations,
          checkedIn, checkInLog, checkInTime,
          lapCount: 0, overtimeCount: 0, totalDistanceKm, elapsedSec,
          bestLapSec: null, avgLapSec: null, lastLapTime: '',
          avgPace: elapsedSec && totalDistanceKm > 0 ? formatPace(elapsedSec, totalDistanceKm) : '--:--',
          splits, splitDetails, lapDetails: [],
          etaSec, etaTimeStr,
          isWarrior800: status === 'finished' && !isOvertime && (isEventW800 || isCategoryWarrior800(cat)),
          status
        };
      }
    });

    rows.sort((a, b) => {
      if (event.raceType === 'lap_timed') {
        const aScored = a.lapCount > 0;
        const bScored = b.lapCount > 0;
        if (aScored !== bScored) return aScored ? -1 : 1;
        if (aScored && bScored && Boolean(a.isUnranked) !== Boolean(b.isUnranked)) return a.isUnranked ? 1 : -1;
        if (b.totalDistanceKm !== a.totalDistanceKm) return b.totalDistanceKm - a.totalDistanceKm;
        if (a.elapsedSec === null && b.elapsedSec === null) return String(a.participant.bibNumber).localeCompare(String(b.participant.bibNumber));
        if (a.elapsedSec === null) return 1;
        if (b.elapsedSec === null) return -1;
        return a.elapsedSec - b.elapsedSec;
      }
      const order = { finished: 0, on_track: 1, otl: 2, dnf: 3, dns: 4 };
      const ao = order[a.status] ?? 4;
      const bo = order[b.status] ?? 4;
      if (ao !== bo) return ao - bo;
      if (ao === 0 && Boolean(a.isUnranked) !== Boolean(b.isUnranked)) return a.isUnranked ? 1 : -1;
      if (ao === 0 && b.totalDistanceKm !== a.totalDistanceKm) return b.totalDistanceKm - a.totalDistanceKm;
      if (ao === 0 && a.elapsedSec !== null && b.elapsedSec !== null) return a.elapsedSec - b.elapsedSec;
      if (b.totalDistanceKm !== a.totalDistanceKm) return b.totalDistanceKm - a.totalDistanceKm;
      return String(a.participant.bibNumber).localeCompare(String(b.participant.bibNumber));
    });

    // 標準競賽並列名次（同里程且同整數秒並列相同名次，如 1, 1, 3）
    const catRankState = new Map();
    let overallCount = 0;
    let prevOverallRank = 0;
    let prevOverallKey = '';
    rows.forEach((r) => {
      const scored = (r.raceType === 'distance' && r.status === 'finished' && !r.isOvertime) || (r.raceType === 'lap_timed' && r.lapCount > 0);
      if (scored && !r.isUnranked) {
        overallCount++;
        const perfKey = `${Number(r.totalDistanceKm || 0).toFixed(3)}|${r.elapsedSec === null ? 'NULL' : r.elapsedSec}`;
        if (perfKey === prevOverallKey) {
          r.overallRank = prevOverallRank;
        } else {
          r.overallRank = overallCount;
          prevOverallRank = overallCount;
          prevOverallKey = perfKey;
        }
        const cid = r.participant.catId;
        const cs = catRankState.get(cid) || { count: 0, prevRank: 0, prevKey: '' };
        cs.count++;
        if (perfKey === cs.prevKey) {
          r.catRank = cs.prevRank;
        } else {
          r.catRank = cs.count;
          cs.prevRank = cs.count;
          cs.prevKey = perfKey;
        }
        catRankState.set(cid, cs);
      } else if (scored && r.isUnranked) {
        r.overallRank = '不計';
        r.catRank = '不計';
      } else {
        r.overallRank = '-';
        r.catRank = '-';
      }
    });
    return rows;
  }

  /* --------------------------------------------------------------------------
   * 6B. 全階段賽事進度與詳細統計分析引擎（公開查詢與儀表板共用，嚴格不含個資）
   * -------------------------------------------------------------------------- */
  function computeEventProgressAnalytics({ event, categories, stations, participants, timingLogs }) {
    if (!event) {
      return {
        summary: { total: 0, activeTotal: 0, paid: 0, unpaid: 0, cancelled: 0, bibbed: 0, checkedIn: 0, onTrack: 0, finished: 0, dnf: 0, dnsNotStarted: 0, warriors800: 0, payRate: 0, checkinRate: 0, finishRate: 0, totalKmAll: 0, maxLaps: 0, avgLaps: 0 },
        stations: [], byCategory: [], byGender: { M: 0, F: 0, other: 0 }, byNationality: [], runners: []
      };
    }

    const evCats = categories.filter((c) => c.eventId === event.eventId);
    const catMap = new Map(evCats.map((c) => [c.catId, c]));
    const evStations = stations
      .filter((s) => s.eventId === event.eventId && String(s.stationCode).toUpperCase() !== 'CHECKIN')
      .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));
    const evParts = participants.filter((p) => p.eventId === event.eventId);

    const lbRows = computeLeaderboard({ event, categories, stations, participants, timingLogs });
    const lbByPid = new Map(lbRows.map((r) => [r.participant.participantId, r]));

    const stageOrder = { finished: 0, on_track: 1, checked_in: 2, paid_not_checked: 3, unpaid: 4, otl: 5, dnf: 6, cancelled: 7 };
    const stageMeta = {
      finished: { label: '🏁 已完賽', short: '已完賽', tone: 'emerald' },
      on_track: { label: '🏃 進行中', short: '進行中', tone: 'sky' },
      checked_in: { label: '✅ 已報到', short: '已報到', tone: 'indigo' },
      paid_not_checked: { label: '🏷️ 未報到', short: '未報到', tone: 'amber' },
      unpaid: { label: '⏳ 待繳費', short: '待繳費', tone: 'rose' },
      otl: { label: '⏱️ 逾時關門', short: '逾時 OTL', tone: 'orange' },
      dnf: { label: '🛑 DNF', short: 'DNF', tone: 'orange' },
      cancelled: { label: '✕ 已取消', short: '已取消', tone: 'slate' }
    };

    const stPassedCount = new Map(evStations.map((s) => [String(s.stationCode).toUpperCase(), 0]));
    const stCurrentAtCount = new Map(evStations.map((s) => [String(s.stationCode).toUpperCase(), 0]));
    const stExpectedPaid = new Map(evStations.map((s) => [String(s.stationCode).toUpperCase(), 0]));
    const stExpectedCheckedIn = new Map(evStations.map((s) => [String(s.stationCode).toUpperCase(), 0]));
    const catStatsMap = new Map(evCats.map((c) => [c.catId, {
      catId: c.catId, name: c.name, distanceKm: Number(c.distanceKm || 0), quota: Number(c.quota || 0),
      total: 0, active: 0, paid: 0, checkedIn: 0, onTrack: 0, finished: 0, dnf: 0
    }]));
    const byGender = { M: 0, F: 0, other: 0 };
    const natMap = new Map();

    const runners = evParts.map((p) => {
      const cat = catMap.get(p.catId) || { catId: p.catId, name: '-', distanceKm: 0 };
      const lb = lbByPid.get(p.participantId) || null;
      const paySt = String(p.payStatus || 'UNPAID').toUpperCase();
      const isCancelled = paySt === 'CANCELLED';
      const isPaid = paySt === 'PAID';
      const hasTiming = !!(lb && ((lb.splitDetails && lb.splitDetails.length > 0) || lb.lapCount > 0));
      const isCheckedIn = String(p.checkinStatus || '').toLowerCase() === 'checked_in' || hasTiming || p.raceStatus === 'finished' || p.raceStatus === 'on_track' || p.raceStatus === 'dnf';

      let stage = 'unpaid';
      if (isCancelled) stage = 'cancelled';
      else if (!isPaid) stage = 'unpaid';
      else if (lb && lb.status === 'dnf') stage = 'dnf';
      else if (lb && lb.status === 'otl') stage = 'otl';
      else if (lb && lb.status === 'finished') stage = 'finished';
      else if (lb && (lb.status === 'on_track' || hasTiming)) stage = 'on_track';
      else if (isCheckedIn) stage = 'checked_in';
      else stage = 'paid_not_checked';

      // Build stage steps timeline (privacy-safe: NEVER include CHECKIN timestamp)
      const steps = [];
      steps.push({ code: 'REG', label: '報名', state: isCancelled ? 'fail' : 'done', detail: isCancelled ? '已取消' : '完成' });
      steps.push({ code: 'PAY', label: '繳費', state: isCancelled ? 'fail' : (isPaid ? 'done' : 'pending'), detail: isPaid ? (p.bibNumber ? `配號 ${p.bibNumber}` : '已入帳') : '待繳費' });
      steps.push({ code: 'CHK', label: '報到', state: isCancelled ? 'pending' : (isCheckedIn ? 'done' : 'pending'), detail: isCheckedIn ? '已報到' : '未報到' });

      let lastStationCode = '';
      let lastStationTime = '';
      let lastStationTimeMs = 0;
      if (event.raceType === 'lap_timed') {
        const laps = lb ? lb.lapCount : 0;
        const dist = lb ? lb.totalDistanceKm : 0;
        const lastSp = lb && lb.splitDetails.length ? lb.splitDetails[lb.splitDetails.length - 1] : null;
        lastStationCode = laps > 0 ? `LAP #${laps}` : '';
        lastStationTime = lastSp ? lastSp.time : '';
        lastStationTimeMs = lastSp ? (lastSp.timeMs || (parseDateTime(lastSp.fullTime)?.getTime() || 0)) : 0;
        steps.push({
          code: 'LAP',
          label: laps > 0 ? `繞圈 ${laps} 圈` : '賽道繞圈',
          state: stage === 'dnf' ? 'fail' : (stage === 'finished' ? 'done' : (laps > 0 ? 'active' : 'pending')),
          detail: laps > 0 ? `${dist}km${lastSp ? ` (${lastSp.time})` : ''}` : '尚未刷圈'
        });
        if (laps > 0) {
          stPassedCount.set('LAP', (stPassedCount.get('LAP') || 0) + 1);
          if (stage === 'on_track') stCurrentAtCount.set('LAP', (stCurrentAtCount.get('LAP') || 0) + 1);
        }
      } else {
        const catStations = getCategoryStationRoute(cat, evStations, { includeCheckin: false });
        const lastCatCode = catStations.length ? String(catStations[catStations.length - 1].stationCode || '').toUpperCase() : 'FINISH';
        let passedAny = false;
        catStations.forEach((st, stIdx) => {
          const code = String(st.stationCode).toUpperCase();
          if (isPaid) stExpectedPaid.set(code, (stExpectedPaid.get(code) || 0) + 1);
          if (isPaid && isCheckedIn) stExpectedCheckedIn.set(code, (stExpectedCheckedIn.get(code) || 0) + 1);
          const sp = lb && lb.splits ? lb.splits[st.stationCode] || lb.splits[code] : null;
          if (sp) {
            passedAny = true;
            lastStationCode = st.stationCode;
            lastStationTime = sp.time;
            lastStationTimeMs = sp.timeMs || (parseDateTime(sp.fullTime)?.getTime() || 0);
            stPassedCount.set(code, (stPassedCount.get(code) || 0) + 1);
            steps.push({ code: st.stationCode, label: st.stationCode, state: 'done', detail: sp.time });
          } else {
            const isMissedAfterFinish = stage === 'finished' && code !== 'FINISH' && !(stIdx === catStations.length - 1 && code === lastCatCode);
            steps.push({
              code: st.stationCode,
              label: st.stationCode,
              state: isMissedAfterFinish ? 'fail' : ((stage === 'dnf' && passedAny) ? 'fail' : 'pending'),
              detail: isMissedAfterFinish ? '漏過' : (stage === 'dnf' && passedAny ? '退賽' : '未通過')
            });
          }
        });
        if (stage === 'on_track' && lastStationCode) {
          const lc = String(lastStationCode).toUpperCase();
          stCurrentAtCount.set(lc, (stCurrentAtCount.get(lc) || 0) + 1);
        }
      }

      if (!isCancelled) {
        const g = String(p.gender || '').toUpperCase();
        if (g === 'M') byGender.M++;
        else if (g === 'F') byGender.F++;
        else byGender.other++;
        const nat = String(p.nationality || 'TWN').toUpperCase();
        natMap.set(nat, (natMap.get(nat) || 0) + 1);
      }

      const cs = catStatsMap.get(p.catId);
      if (cs) {
        cs.total++;
        if (!isCancelled) cs.active++;
        if (isPaid) cs.paid++;
        if (isPaid && isCheckedIn) cs.checkedIn++;
        if (stage === 'on_track') cs.onTrack++;
        if (stage === 'finished') cs.finished++;
        if (stage === 'dnf') cs.dnf++;
      }

      const dg = lb ? lb.downgrade : getParticipantDowngrade(p);
      const isUnranked = lb ? Boolean(lb.isUnranked) : Boolean(dg.isDowngraded && dg.excludeRanking);
      return {
        participant: p,
        category: cat,
        leaderboardRow: lb,
        downgrade: dg,
        isUnranked,
        stage,
        stageLabel: stageMeta[stage].label,
        stageShort: stageMeta[stage].short,
        stageTone: stageMeta[stage].tone,
        isPaid,
        isCheckedIn: isPaid && isCheckedIn,
        overallRank: lb ? lb.overallRank : null,
        catRank: lb ? lb.catRank : null,
        totalDistanceKm: lb ? lb.totalDistanceKm : 0,
        lapCount: lb ? lb.lapCount : 0,
        overtimeCount: lb ? lb.overtimeCount : 0,
        elapsedSec: lb ? lb.elapsedSec : null,
        avgPace: lb ? lb.avgPace : '--:--',
        isWarrior800: lb ? lb.isWarrior800 : false,
        missingStations: lb && Array.isArray(lb.missingStations) ? lb.missingStations : [],
        lastStationCode,
        lastStationTime,
        lastStationTimeMs,
        steps
      };
    });

    runners.sort((a, b) => {
      const sa = stageOrder[a.stage] ?? 9;
      const sb = stageOrder[b.stage] ?? 9;
      if (sa !== sb) return sa - sb;
      if (Boolean(a.isUnranked) !== Boolean(b.isUnranked)) return a.isUnranked ? 1 : -1;
      const ar = (typeof a.overallRank === 'number' && a.overallRank > 0) ? a.overallRank : 999999;
      const br = (typeof b.overallRank === 'number' && b.overallRank > 0) ? b.overallRank : 999999;
      if (ar !== br) return ar - br;
      if (b.totalDistanceKm !== a.totalDistanceKm) return b.totalDistanceKm - a.totalDistanceKm;
      if (a.elapsedSec !== null && b.elapsedSec !== null && a.elapsedSec !== b.elapsedSec) return a.elapsedSec - b.elapsedSec;
      // 進行中選手同里程時，以完整時間戳比對（支援跨夜超馬不倒置）
      if (a.lastStationTimeMs && b.lastStationTimeMs && a.lastStationTimeMs !== b.lastStationTimeMs) {
        return a.lastStationTimeMs - b.lastStationTimeMs;
      }
      if (a.lastStationTime && b.lastStationTime && a.lastStationTime !== b.lastStationTime) {
        return String(a.lastStationTime).localeCompare(String(b.lastStationTime));
      }
      return String(a.participant.bibNumber || a.participant.participantId).localeCompare(String(b.participant.bibNumber || b.participant.participantId));
    });

    // 計算即時動態名次（涵蓋已完賽與進行中選手，依即時動態進度升冪編號；降組不計名次維持獨立標註）
    const liveCatRankMap = new Map();
    let liveOverallSeq = 0;
    runners.forEach((r) => {
      const isActiveRanked = (r.stage === 'finished' || r.stage === 'on_track') && !r.isUnranked;
      if (isActiveRanked) {
        liveOverallSeq++;
        r.liveOverallRank = (typeof r.overallRank === 'number' && r.overallRank > 0) ? r.overallRank : liveOverallSeq;
        const cKey = r.participant.catId || '_';
        const nextC = (liveCatRankMap.get(cKey) || 0) + 1;
        liveCatRankMap.set(cKey, nextC);
        r.liveCatRank = (typeof r.catRank === 'number' && r.catRank > 0) ? r.catRank : nextC;
      } else if ((r.stage === 'finished' || r.stage === 'on_track') && r.isUnranked) {
        r.liveOverallRank = '不計';
        r.liveCatRank = '不計';
      } else {
        r.liveOverallRank = null;
        r.liveCatRank = null;
      }
    });

    const total = runners.length;
    const cancelled = runners.filter((r) => r.stage === 'cancelled').length;
    const activeTotal = total - cancelled;
    const paid = runners.filter((r) => r.isPaid).length;
    const unpaid = runners.filter((r) => r.stage === 'unpaid').length;
    const bibbed = runners.filter((r) => r.isPaid && r.participant.bibNumber).length;
    const checkedIn = runners.filter((r) => r.isCheckedIn).length;
    const onTrack = runners.filter((r) => r.stage === 'on_track').length;
    const finished = runners.filter((r) => r.stage === 'finished').length;
    const dnf = runners.filter((r) => r.stage === 'dnf').length;
    const dnsNotStarted = runners.filter((r) => r.stage === 'checked_in' || r.stage === 'paid_not_checked').length;
    const warriors800 = runners.filter((r) => r.isWarrior800).length;
    const totalKmAll = Number(runners.reduce((s, r) => s + Number(r.totalDistanceKm || 0), 0).toFixed(1));
    const lapRunners = runners.filter((r) => r.lapCount > 0);
    const maxLaps = lapRunners.reduce((m, r) => Math.max(m, r.lapCount), 0);
    const avgLaps = lapRunners.length ? Number((lapRunners.reduce((s, r) => s + r.lapCount, 0) / lapRunners.length).toFixed(1)) : 0;

    const stationsOut = evStations.map((st) => {
      const code = String(st.stationCode).toUpperCase();
      const passedCount = stPassedCount.get(code) || 0;
      const currentAtCount = stCurrentAtCount.get(code) || 0;
      const expInfo = getExpectedCategoriesForStation(code, evCats, evStations);
      const expectedPaidCount = event.raceType === 'lap_timed' ? paid : (stExpectedPaid.get(code) || 0);
      const expectedCheckedInCount = event.raceType === 'lap_timed' ? checkedIn : (stExpectedCheckedIn.get(code) || 0);
      const denom = expectedCheckedInCount > 0 ? expectedCheckedInCount : expectedPaidCount;
      return {
        stationCode: st.stationCode,
        name: st.name,
        distanceKm: Number(st.distanceKm || 0),
        stationType: st.stationType,
        passedCount,
        currentAtCount,
        expectedPaidCount,
        expectedCheckedInCount,
        expectedCatNames: expInfo.expectedCats.map((c) => c.name),
        isAllCategories: expInfo.isAllCategories,
        passRate: denom > 0 ? Math.round((passedCount / denom) * 100) : 0
      };
    });

    const byCategory = [...catStatsMap.values()].map((c) => ({
      ...c,
      finishRate: c.checkedIn > 0 ? Math.round((c.finished / c.checkedIn) * 100) : 0
    }));

    const byNationality = [...natMap.entries()]
      .map(([code, count]) => ({ code, count, pct: activeTotal > 0 ? Math.round((count / activeTotal) * 100) : 0 }))
      .sort((a, b) => b.count - a.count);

    return {
      summary: {
        total, activeTotal, paid, unpaid, cancelled, bibbed, checkedIn, onTrack, finished, dnf, dnsNotStarted, warriors800,
        payRate: activeTotal > 0 ? Math.round((paid / activeTotal) * 100) : 0,
        checkinRate: paid > 0 ? Math.round((checkedIn / paid) * 100) : 0,
        finishRate: checkedIn > 0 ? Math.round((finished / checkedIn) * 100) : 0,
        totalKmAll, maxLaps, avgLaps
      },
      stations: stationsOut,
      byCategory,
      byGender,
      byNationality,
      runners
    };
  }

  /* --------------------------------------------------------------------------
   * 6C. 五階段作業管制節點防呆引擎（報名 → 繳費 → 起跑整備 → 賽事進行 → 結案鎖定）
   * -------------------------------------------------------------------------- */
  function evaluateEventStageGates({ event, categories, stations, participants, timingLogs, users = [], syncQueue = [], hasCloudGas = true }) {
    if (!event) return { currentStage: 1, stages: [], closureBlockers: ['尚未選擇活動'], closureWarnings: [], gunWarnings: [], stationReadiness: [] };
    const evCats = categories.filter((c) => c.eventId === event.eventId);
    const evStations = stations.filter((s) => s.eventId === event.eventId);
    const evParts = participants.filter((p) => p.eventId === event.eventId);
    const evLogs = timingLogs.filter((l) => l.eventId === event.eventId && l.isValid !== false);

    const activeParts = evParts.filter((p) => String(p.payStatus).toUpperCase() !== 'CANCELLED');
    const paidParts = evParts.filter((p) => String(p.payStatus).toUpperCase() === 'PAID');
    const unpaidParts = evParts.filter((p) => ['UNPAID', 'PENDING_PAY'].includes(String(p.payStatus).toUpperCase()));
    const paidNoBib = paidParts.filter((p) => !p.bibNumber);
    const paidNoChip = paidParts.filter((p) => !p.chipUid);
    const checkedInParts = paidParts.filter((p) => String(p.checkinStatus || '').toLowerCase() === 'checked_in');
    const onTrackParts = paidParts.filter((p) => p.raceStatus === 'on_track');
    const finishedParts = paidParts.filter((p) => p.raceStatus === 'finished');
    const hasTimingStation = event.raceType === 'lap_timed'
      ? evStations.some((s) => String(s.stationCode).toUpperCase() === 'LAP')
      : evStations.some((s) => String(s.stationCode).toUpperCase() === 'FINISH');
    const hasGunStart = Boolean(event.raceStart && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(String(event.raceStart).trim()));
    const pendingSyncCount = Array.isArray(syncQueue) ? syncQueue.length : 0;

    // 站點專屬密碼整備檢核（同時向下相容舊資料之作業員帳號）
    const evOps = (users || []).filter((x) => {
      if (String(x.role || '').trim().toLowerCase() !== 'operator' || !isUserEnabled(x)) return false;
      const opEv = String(x.allowedEventId || 'ALL');
      if (opEv === event.eventId) return true;
      return opEv === 'ALL' && (!x.parentOrganizer || x.parentOrganizer === (event.ownerUsername || ''));
    });
    const stationReadiness = [...evStations]
      .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex))
      .map((st) => {
        const code = String(st.stationCode || '').toUpperCase();
        const passcode = String(st.passcode || '').trim();
        const boundOperators = evOps.filter((op) => {
          const opSt = String(op.allowedStation || '').toUpperCase();
          return opSt === code || opSt === 'ALL';
        });
        const hasPass = Boolean(passcode || st.hasPasscode || boundOperators.length > 0);
        return {
          stationId: st.stationId,
          stationCode: st.stationCode,
          name: st.name,
          stationType: st.stationType,
          distanceKm: Number(st.distanceKm || 0),
          passcode,
          boundOperators,
          boundCount: boundOperators.length,
          ready: hasPass
        };
      });
    const missingOpStations = stationReadiness.filter((s) => !s.ready);
    const allStationsBound = stationReadiness.length > 0 && missingOpStations.length === 0;

    // Stage 1: 報名設定管制
    const s1Checks = [
      { ok: evCats.length > 0, label: `分組設定 (${evCats.length} 組)` },
      { ok: hasTimingStation, label: event.raceType === 'lap_timed' ? '已設 LAP 繞圈站' : '已設 FINISH 終點站' },
      { ok: Boolean(event.nameZh && event.organizerZh), label: '活動名稱與主辦完整' }
    ];
    const s1Status = s1Checks.every((c) => c.ok) ? 'pass' : 'block';

    // Stage 2: 繳費對帳與配號管制
    const s2Checks = [
      { ok: paidParts.length > 0, label: `已入帳 PAID (${paidParts.length} 人)` },
      { ok: unpaidParts.length === 0, label: unpaidParts.length === 0 ? '無待對帳未繳筆數' : `待對帳 ${unpaidParts.length} 筆` },
      { ok: paidNoBib.length === 0, label: paidNoBib.length === 0 ? '已繳皆已配號' : `已繳未配號 ${paidNoBib.length} 人` }
    ];
    const s2Status = paidParts.length === 0 ? 'warn' : (paidNoBib.length > 0 || unpaidParts.length > 0 ? 'warn' : 'pass');

    // Stage 3: 晶片整備與站點帳號綁定防呆管制
    const gunWarnings = [];
    if (evCats.length === 0) gunWarnings.push('尚未建立任何分組');
    if (!hasTimingStation) gunWarnings.push(event.raceType === 'lap_timed' ? '缺少 LAP 繞圈站點' : '缺少 FINISH 終點站點');
    if (stationReadiness.length === 0) {
      gunWarnings.push('尚未建立任何計時站點');
    } else if (missingOpStations.length > 0) {
      gunWarnings.push(`尚有 ${missingOpStations.length} 個站點尚未設定站點密碼：${missingOpStations.map((s) => `${s.stationCode}(${s.name})`).join('、')}`);
    }
    if (paidParts.length === 0) gunWarnings.push('尚無任何已繳費 (PAID) 選手');
    if (paidNoBib.length > 0) gunWarnings.push(`仍有 ${paidNoBib.length} 位已繳費選手尚未配發號碼布`);
    if (paidNoChip.length > 0) gunWarnings.push(`仍有 ${paidNoChip.length} 位已繳費選手尚未綁定晶片 UID`);
    const s3Status = (hasTimingStation && allStationsBound && hasGunStart)
      ? 'pass'
      : (!hasTimingStation || stationReadiness.length === 0 ? 'block' : 'warn');

    // Stage 4: 活動進行中管制
    const s4Status = !hasGunStart ? 'locked' : (event.status === 'finished' ? 'pass' : (evLogs.length > 0 || onTrackParts.length > 0 ? 'active' : 'ready'));

    // Stage 5: 結案鎖定把關（嚴格核對實際狀態，不誤攔 DNF 與已逾限時之計圈完賽選手，並明確列出受影響選手清單）
    const catNameMap = new Map(evCats.map((c) => [c.catId, c.name]));
    const lbRowsForGate = computeLeaderboard({ event, categories, stations, participants: paidParts, timingLogs });
    const lbByPidGate = new Map(lbRowsForGate.map((r) => [r.participant.participantId, r]));
    const effectiveOnTrackParts = paidParts.filter((p) => {
      if (String(p.raceStatus || '').toLowerCase() === 'dnf') return false;
      const lb = lbByPidGate.get(p.participantId);
      if (lb) return lb.status === 'on_track';
      return p.raceStatus === 'on_track';
    });
    const effectiveFinishedParts = paidParts.filter((p) => {
      const lb = lbByPidGate.get(p.participantId);
      if (lb) return lb.status === 'finished';
      return p.raceStatus === 'finished';
    });
    const dnfParts = paidParts.filter((p) => String(p.raceStatus || '').toLowerCase() === 'dnf');
    const paidBibSet = new Set(paidParts.map((p) => String(p.bibNumber || '').trim().toUpperCase()).filter(Boolean));
    const orphanLogs = evLogs.filter((l) => {
      const b = String(l.bibNumber || '').trim().toUpperCase();
      return b && !paidBibSet.has(b);
    });
    const toRunnerBrief = (p, note = '') => ({
      participantId: p.participantId || '',
      bibNumber: p.bibNumber || '未配號',
      name: p.name || '-',
      catName: catNameMap.get(p.catId) || '',
      note
    });

    const closureBlockers = [];
    const closureWarnings = [];
    const closureBlockerDetails = [];
    const closureWarningDetails = [];

    if (!hasGunStart) {
      const msg = '尚未設定完整鳴槍／起跑時間（須為 YYYY-MM-DD HH:mm:ss）';
      closureBlockers.push(msg);
      closureBlockerDetails.push({ key: 'no_gun', title: '缺少鳴槍起跑時間', detail: msg, jumpTab: 'setup', jumpSubTab: '', runners: [] });
    }
    if (pendingSyncCount > 0) {
      if (hasCloudGas) {
        const msg = `本機尚有 ${pendingSyncCount} 筆離線待上傳佇列，請先同步至雲端再結案`;
        closureBlockers.push(msg);
        closureBlockerDetails.push({ key: 'pending_sync', title: `待上傳同步佇列（${pendingSyncCount} 筆）`, detail: msg, jumpTab: 'score', jumpSubTab: '', runners: [] });
      } else {
        const msg = `目前為純本機模式，尚有 ${pendingSyncCount} 筆本機待同步佇列（尚未綁定 GAS 網址）`;
        closureWarnings.push(msg);
        closureWarningDetails.push({ key: 'pending_sync_local', title: `本機佇列（${pendingSyncCount} 筆）`, detail: msg, jumpTab: 'score', jumpSubTab: '', runners: [] });
      }
    }
    if (paidParts.length === 0) {
      const msg = '本場無任何已繳費（PAID）選手，無法進行正式結案';
      closureBlockers.push(msg);
      closureBlockerDetails.push({ key: 'no_paid', title: '無已繳費選手', detail: msg, jumpTab: 'recon', jumpSubTab: '', runners: [] });
    }
    if (effectiveOnTrackParts.length > 0) {
      const msg = `仍有 ${effectiveOnTrackParts.length} 位選手處於「賽道進行中（在途未歸隊）」，結案前建議確認完賽或轉列 DNF`;
      closureWarnings.push(msg);
      closureWarningDetails.push({
        key: 'on_track',
        title: `賽道進行中尚未完賽／歸隊（${effectiveOnTrackParts.length} 人）`,
        detail: event.raceType === 'lap_timed'
          ? '計圈賽限時內仍在途之選手（若已提前結束請點 FINISH，若逾限時或結案鎖定將自動依有效圈數結算）'
          : '選手已過中途站但尚未衝線，請確認是否補登 FINISH 或轉列 DNF',
        jumpTab: 'chip',
        jumpSubTab: 'track',
        runners: effectiveOnTrackParts.map((p) => {
          const lb = lbByPidGate.get(p.participantId);
          return toRunnerBrief(p, event.raceType === 'lap_timed' ? `${lb?.lapCount || 0} 圈` : (lb?.splitDetails?.slice(-1)[0]?.code || '在途'));
        })
      });
    }
    if (unpaidParts.length > 0) {
      const msg = `仍有 ${unpaidParts.length} 筆待對帳未繳費名單（未入帳不會納入正式成績與證書）`;
      closureWarnings.push(msg);
      closureWarningDetails.push({
        key: 'unpaid',
        title: `未對帳／未繳費名單（${unpaidParts.length} 人）`,
        detail: '請至「對帳配號」確認入帳或取消未繳報名',
        jumpTab: 'recon',
        jumpSubTab: '',
        runners: unpaidParts.map((p) => toRunnerBrief(p, p.remittanceLast5 ? `末五碼 ${p.remittanceLast5}` : '尚未對帳'))
      });
    }
    if (paidNoBib.length > 0) {
      const msg = `仍有 ${paidNoBib.length} 位已繳費選手尚未配發號碼布`;
      closureWarnings.push(msg);
      closureWarningDetails.push({
        key: 'no_bib',
        title: `已繳費但未配號（${paidNoBib.length} 人）`,
        detail: '請至「對帳配號」執行自動補配號碼布',
        jumpTab: 'recon',
        jumpSubTab: '',
        runners: paidNoBib.map((p) => toRunnerBrief(p, '缺號碼布'))
      });
    }
    if (orphanLogs.length > 0) {
      const uniqOrphanBibs = [...new Set(orphanLogs.map((l) => String(l.bibNumber || '').toUpperCase()))];
      const msg = `偵測到 ${orphanLogs.length} 筆異常感應紀錄對應不到已繳費號碼布（${uniqOrphanBibs.slice(0, 6).join('、')}${uniqOrphanBibs.length > 6 ? '…' : ''}）`;
      closureWarnings.push(msg);
      closureWarningDetails.push({
        key: 'orphan_logs',
        title: `異常計時紀錄（${orphanLogs.length} 筆）`,
        detail: '以下號碼布於感應紀錄中出現，但找不到對應之已繳費選手，建議檢視並作廢誤刷紀錄',
        jumpTab: 'score',
        jumpSubTab: '',
        runners: uniqOrphanBibs.map((b) => ({ participantId: '', bibNumber: b, name: '查無已繳選手', catName: '', note: `${orphanLogs.filter((l) => String(l.bibNumber || '').toUpperCase() === b).length} 筆紀錄` }))
      });
    }
    const s5Status = event.status === 'finished' ? 'pass' : (closureBlockers.length > 0 ? 'block' : (closureWarnings.length > 0 ? 'warn' : 'ready'));

    const currentStage = event.status === 'finished' ? 5 : (hasGunStart && allStationsBound ? 4 : (paidParts.length > 0 ? 3 : (activeParts.length > 0 ? 2 : 1)));

    return {
      currentStage,
      stationReadiness,
      metrics: {
        activeCount: activeParts.length,
        paidCount: paidParts.length,
        unpaidCount: unpaidParts.length,
        paidNoBibCount: paidNoBib.length,
        paidNoChipCount: paidNoChip.length,
        checkedInCount: checkedInParts.length,
        onTrackCount: effectiveOnTrackParts.length,
        finishedCount: effectiveFinishedParts.length,
        dnfCount: dnfParts.length,
        validLogCount: evLogs.length,
        orphanLogCount: orphanLogs.length,
        pendingSyncCount,
        hasGunStart,
        hasTimingStation,
        totalStations: stationReadiness.length,
        readyStations: stationReadiness.length - missingOpStations.length,
        missingOpStationsCount: missingOpStations.length,
        allStationsBound
      },
      gunWarnings,
      closureBlockers,
      closureWarnings,
      closureBlockerDetails,
      closureWarningDetails,
      stages: [
        { step: 1, key: 'setup', tab: 'setup', subTab: '', title: '活動設定', status: s1Status, detail: `${evCats.length} 組｜${activeParts.length} 人` },
        { step: 2, key: 'recon', tab: 'recon', subTab: '', title: '對帳配號', status: s2Status, detail: `已繳 ${paidParts.length}｜待繳 ${unpaidParts.length}` },
        { step: 3, key: 'gun', tab: 'chip', subTab: 'start', title: '起跑與站點', status: s3Status, detail: !allStationsBound ? `缺密碼 ${missingOpStations.length}/${stationReadiness.length} 站` : (hasGunStart ? `已整備 ${stationReadiness.length} 站｜${String(event.raceStart).slice(11)}` : `全站就緒｜待套用起跑`) },
        { step: 4, key: 'inrace', tab: 'chip', subTab: 'track', title: '賽道管制', status: s4Status, detail: `報到 ${checkedInParts.length}｜在途 ${effectiveOnTrackParts.length}｜完賽 ${effectiveFinishedParts.length}` },
        { step: 5, key: 'closure', tab: 'score', subTab: '', title: '結案鎖定', status: s5Status, detail: event.status === 'finished' ? '已歸檔' : (closureBlockers.length ? `阻塞 ${closureBlockers.length}` : (closureWarnings.length ? `提醒 ${closureWarnings.length}` : '可結案')) }
      ]
    };
  }

  /* --------------------------------------------------------------------------
   * 6D. 歷年成績與本季完賽歸併引擎 ＋ 證書核發資格（含棄賽／降組趣味鼓勵證書）
   * -------------------------------------------------------------------------- */
  const FUN_CERT_QUOTES_DNF = [
    '留得青山在，下次再來把賽道跑爆！',
    '今天先去吃慶功宴，賽道明天再征服！',
    '懂得及時收手，才是真正的超馬智者！',
    '雙腳暫時罷工，但你的勇氣已滿分！',
    '這不是放棄，是為了下次破紀錄蓄力！',
    '能站上起跑線，你就已經贏過沙發了！',
    '賽道太長腿太短，下次換雙火箭鞋來！',
    '身體比獎牌重要，平安回家才是英雄！',
    '今日先探路踩點，下屆直接奪冠封王！',
    '提早下班喝冰啤，也是一種頂級戰術！',
    '棄賽不可恥，敢挑戰這場比賽就超帥！',
    '補給站太好吃，決定先收工慢慢享用！',
    '把遺憾留給今天，把榮耀留給下一場！',
    '這趟旅程很精彩，未完待續我們再戰！',
    '英雄不怕中途退場，只怕不敢再出發！',
    '今天先讓賽道贏一次，下次加倍奉還！'
  ];

  const FUN_CERT_QUOTES_DOWNGRADE = [
    '策略性降組，是為了保留實力喝慶功酒！',
    '懂變通的跑者最聰明，完賽笑容最燦爛！',
    '少跑幾公里，多賺好幾小時的快樂時光！',
    '降組不降帥度，順利衝線一樣超霸氣！',
    '聽從身體的聲音，安全完賽就是大勝利！',
    '距離短一點沒關係，對跑步的愛一樣滿！',
    '這叫戰術性調整，把雙腿留給下一戰！',
    '能屈能伸超馬魂，平安達陣最給力！',
    '提早進終點拍美照，還能多喝兩碗湯！',
    '不拼名次只拼快樂，今天跑得超瀟灑！',
    '人生就像降組，換條路一樣看見好風景！',
    '保留體力明天不鐵腿，這波操作太神啦！',
    '降組也能帥氣衝線，這張證書值得炫耀！',
    '里程縮水沒在怕，完賽成就感不打折！',
    '聰明配速聰明降組，享受賽道才是王道！',
    '今日先熱身暖機，下回原組別強勢回歸！'
  ];

  function getCertKind(row) {
    if (!row) return 'official';
    const st = String(row.status || row.participant?.raceStatus || '').trim().toLowerCase();
    if (st === 'dnf') return 'dnf';
    const dg = row.downgrade || (row.participant ? getParticipantDowngrade(row.participant) : null);
    if (row.isUnranked || (dg && dg.isDowngraded && dg.excludeFromRank)) return 'downgrade';
    return 'official';
  }

  function pickFunCertQuote(certKind, excludeQuote = '') {
    const pool = certKind === 'dnf' ? FUN_CERT_QUOTES_DNF : FUN_CERT_QUOTES_DOWNGRADE;
    const candidates = excludeQuote ? pool.filter((q) => q !== excludeQuote) : pool;
    const list = candidates.length ? candidates : pool;
    return list[Math.floor(Math.random() * list.length)] || pool[0];
  }

  function isCertEligible(ev, row) {
    if (!ev || !row) return { ok: false, certKind: 'official', reason: '查無活動或選手成績資料' };
    const isArchivedHistory = String(ev.eventId || '').startsWith('HIS-EV-');
    const isClosed = isArchivedHistory || String(ev.status || '').toLowerCase() === 'finished';
    if (!isClosed) {
      return { ok: false, certKind: 'official', reason: '本活動尚未結案鎖定，須待結案後始開放列印證書' };
    }
    const certKind = getCertKind(row);
    // 棄賽 (DNF) 選手於活動結案後開放領取專屬「棄賽趣味鼓勵證書」（不計名次）
    if (certKind === 'dnf') {
      return { ok: true, certKind: 'dnf', reason: '' };
    }
    if (String(row.status || '').toLowerCase() === 'otl' || (row.raceType !== 'lap_timed' && row.isOvertime === true)) {
      return { ok: false, certKind: 'official', reason: '選手超過本組限時關門時間（OTL），不可列印正式完賽證書' };
    }
    const isFinished = isFinishedStatus(row.status);
    if (!isFinished) {
      return { ok: false, certKind: 'official', reason: '選手尚未完賽（DNS / 進行中），不可列印完賽證書' };
    }
    if (isArchivedHistory) {
      // 歷年匯入紀錄只要完賽狀態為 FINISH / 完賽，即刻開放下載/列印證書
      return { ok: true, certKind, reason: '' };
    }
    const isLap = ev.raceType === 'lap_timed' || row.raceType === 'lap_timed';
    const hasResult = isLap
      ? (Number(row.lapCount || 0) > 0 && Number(row.totalDistanceKm || 0) > 0)
      : (row.elapsedSec !== null && row.elapsedSec !== undefined && Number(row.elapsedSec) >= 0);
    if (!hasResult) {
      return { ok: false, certKind, reason: '尚無正式有效完賽成績，無法列印證書' };
    }
    return { ok: true, certKind, reason: '' };
  }

  function parseDurationToSec(str) {
    const norm = normalizeFinishTime(str);
    const m = String(norm || '').trim().match(/^(\d+):(\d{2}):(\d{2})$/);
    if (!m) return null;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }

  function getHistoryEventSummaries(historyResults = []) {
    const map = new Map();
    (historyResults || []).forEach((h) => {
      if (!h) return;
      const dateStr = normalizeExcelDate(h.eventDate) || String(h.eventDate || '').slice(0, 10) || '-';
      const nameStr = String(h.eventName || '').trim() || '未命名活動';
      const yr = (dateStr.match(/^(\d{4})/) || [])[1] || '未知';
      const key = `HIS::${dateStr}::${nameStr}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          year: yr,
          eventDate: dateStr,
          eventName: nameStr,
          total: 0,
          finishedCount: 0,
          warriorsCount: 0
        });
      }
      const g = map.get(key);
      g.total += 1;
      const fin = isFinishedStatus(h.status || 'FINISH');
      if (fin) {
        g.finishedCount += 1;
        if (resolveHistoryWarrior800(h)) g.warriorsCount += 1;
      }
    });
    return [...map.values()].sort((a, b) => String(b.eventDate).localeCompare(String(a.eventDate)) || String(a.eventName).localeCompare(String(b.eventName)));
  }

  function normalizeGenderCode(raw) {
    const s = String(raw || '').trim().toUpperCase();
    if (!s) return '';
    if (s === 'M' || s === 'MALE' || s === '男') return 'M';
    if (s === 'F' || s === 'FEMALE' || s === '女') return 'F';
    return '';
  }

  function buildHistoryEventContext({ eventKey = '', historyResults = [], members = [], participants = [], globalConfig = [] }) {
    const keyStr = String(eventKey || '');
    const parts = keyStr.startsWith('HIS::') ? keyStr.slice(5).split('::') : [];
    const targetDate = parts[0] || '';
    const targetName = parts.slice(1).join('::') || '';

    const matched = (historyResults || []).filter((h) => {
      if (!h) return false;
      const dStr = normalizeExcelDate(h.eventDate) || String(h.eventDate || '').slice(0, 10) || '-';
      const nStr = String(h.eventName || '').trim() || '未命名活動';
      return dStr === targetDate && nStr === targetName;
    });

    // 建立跨表個資反查索引（優先 Members，次之 Participants；以正規化姓名比對）
    const profileByName = new Map();
    const putProfile = (rec) => {
      if (!rec) return;
      const nk = String(rec.name || '').trim().replace(/[\s\u3000]+/g, '').toUpperCase();
      if (!nk) return;
      const prev = profileByName.get(nk) || {};
      const g = normalizeGenderCode(rec.gender) || inferGenderFromId(rec.idCard) || prev.gender || '';
      const dob = normalizeExcelDate(rec.birthday) || prev.birthday || '';
      const city = String(rec.city || '').trim() || prev.city || '';
      const nat = String(rec.nationality || '').trim().toUpperCase() || prev.nationality || '';
      profileByName.set(nk, { gender: g, birthday: dob, city, nationality: nat });
    };
    (participants || []).forEach(putProfile);
    (members || []).forEach(putProfile);

    const isLap = matched.some((h) => Number(h.lapCount || 0) > 0);
    const savedCfgRec = (globalConfig || []).find((g) => g && g.configKey === `HIS_CERT_CFG::${keyStr}`);
    const certConfigJson = savedCfgRec && savedCfgRec.configValue ? String(savedCfgRec.configValue) : JSON.stringify(defaultCertConfig());
    const savedCfgObj = parseJsonSafe(certConfigJson, {});
    const savedEvNameEn = String(savedCfgObj?.eventNameEn || '').trim();

    const ev = {
      eventId: keyStr,
      isArchivedHistory: true,
      status: 'finished',
      nameZh: targetName || '歷屆活動',
      nameEn: savedEvNameEn || zhToEnEventName(targetName || ''),
      organizerZh: 'TUR 台灣超級跑者',
      organizerEn: 'Taiwan Ultra Runner',
      raceType: isLap ? 'lap_timed' : 'distance',
      raceStart: targetDate && targetDate !== '-' ? `${targetDate} 05:00:00` : '',
      certConfigJson
    };

    // 依組別彙整虛擬 categories（依最大距離降冪排序）
    const catInfoMap = new Map();
    matched.forEach((h) => {
      const dist = Number(h.distanceKm || 0);
      const cName = String(h.categoryName || '').trim() || (dist > 0 ? `${formatDistanceKm(dist)}K 組` : '完賽組');
      if (!catInfoMap.has(cName)) {
        catInfoMap.set(cName, {
          catId: `HIS-CAT-${catInfoMap.size + 1}`,
          eventId: keyStr,
          name: cName,
          distanceKm: dist,
          isWarrior800: resolveHistoryWarrior800(h)
        });
      } else {
        const c = catInfoMap.get(cName);
        if (dist > c.distanceKm) c.distanceKm = dist;
        if (resolveHistoryWarrior800(h)) c.isWarrior800 = true;
      }
    });
    const categories = [...catInfoMap.values()].sort((a, b) => Number(b.distanceKm || 0) - Number(a.distanceKm || 0));

    let enrichedCount = 0;
    let missingGender = 0;
    let missingDob = 0;
    const yearStr = (targetDate.match(/^(\d{4})/) || [])[1] || '2026';

    const rows = matched.map((h, idx) => {
      const dist = Number(h.distanceKm || 0);
      const cName = String(h.categoryName || '').trim() || (dist > 0 ? `${formatDistanceKm(dist)}K 組` : '完賽組');
      const cat = catInfoMap.get(cName) || { catId: 'HIS-CAT-0', name: cName, distanceKm: dist };
      const normTime = normalizeFinishTime(h.finishTime) || String(h.finishTime || '--:--:--');
      const sec = parseDurationToSec(normTime);
      const finishedOk = isFinishedStatus(h.status || 'FINISH');
      const isW800 = finishedOk && resolveHistoryWarrior800(h);
      const nk = String(h.name || '').trim().replace(/[\s\u3000]+/g, '').toUpperCase();
      const prof = profileByName.get(nk) || {};

      const ownGender = normalizeGenderCode(h.gender);
      const ownDob = normalizeExcelDate(h.birthday) || '';
      const ownCity = String(h.city || '').trim();
      const ownNat = String(h.nationality || '').trim().toUpperCase();

      const gender = ownGender || prof.gender || '';
      const birthday = ownDob || prof.birthday || '';
      const city = ownCity || prof.city || '';
      const nationality = ownNat || prof.nationality || 'TWN';

      const wasEnriched = (!ownGender && Boolean(prof.gender)) || (!ownDob && Boolean(prof.birthday)) || (!ownCity && Boolean(prof.city));
      if (finishedOk) {
        if (wasEnriched) enrichedCount += 1;
        if (!gender) missingGender += 1;
        if (!birthday) missingDob += 1;
      }

      const remStr = String(h.remark || '');
      const isUnranked = /non-competitive|降組不計|不計名次/i.test(remStr) || h.overallRank === '不計' || h.catRank === '不計';
      const split = splitFullName(h.name || '');
      const certNo = `TUR-${yearStr}-${String(h.bibNumber || idx + 1).replace(/[^A-Z0-9]/gi, '').slice(0, 8)}`;

      return {
        event: ev,
        participant: {
          participantId: h.historyId || `HIS-${idx}`,
          eventId: keyStr,
          catId: cat.catId,
          bibNumber: h.bibNumber || '',
          name: h.name || '-',
          lastName: split.lastName,
          firstName: split.firstName,
          idCard: '',
          gender,
          birthday,
          city,
          nationality,
          remark: remStr
        },
        category: cat,
        raceType: ev.raceType,
        lapCount: Number(h.lapCount || 0),
        totalDistanceKm: dist,
        elapsedSec: sec !== null ? sec : 0,
        finishTimeText: normTime,
        chipTimeText: normTime,
        gunTimeText: normTime,
        certNo,
        remark: remStr,
        avgPace: sec && dist > 0 ? formatPace(sec, dist) : '--:--',
        overallRank: isUnranked ? '不計' : (Number(h.overallRank) > 0 ? Number(h.overallRank) : '-'),
        catRank: isUnranked ? '不計' : (Number(h.catRank) > 0 ? Number(h.catRank) : '-'),
        isUnranked,
        downgrade: { isDowngraded: /降組/.test(remStr), excludeRanking: isUnranked, fromCatName: '' },
        splitDetails: [],
        isWarrior800: isW800,
        status: finishedOk ? 'finished' : 'dnf'
      };
    });

    const rankKey = (r) => {
      if (r.isUnranked) return 999998;
      if (typeof r.overallRank === 'number' && r.overallRank > 0) return r.overallRank;
      if (typeof r.catRank === 'number' && r.catRank > 0) return r.catRank;
      return 999999;
    };
    rows.sort((a, b) => {
      const af = a.status === 'finished' ? 0 : 1;
      const bf = b.status === 'finished' ? 0 : 1;
      if (af !== bf) return af - bf;
      if (Boolean(a.isUnranked) !== Boolean(b.isUnranked)) return a.isUnranked ? 1 : -1;
      if (b.totalDistanceKm !== a.totalDistanceKm) return b.totalDistanceKm - a.totalDistanceKm;
      const rk = rankKey(a) - rankKey(b);
      if (rk !== 0) return rk;
      return (a.elapsedSec || 99999999) - (b.elapsedSec || 99999999);
    });

    const certRows = rows.filter((r) => isCertEligible(ev, r).ok);
    return {
      ev,
      categories,
      rows,
      certRows,
      enrichStats: {
        total: matched.length,
        finishedCount: certRows.length,
        enrichedCount,
        missingGender,
        missingDob
      }
    };
  }

  function buildUnifiedHistoryRecords({ events = [], categories = [], stations = [], participants = [], timingLogs = [], historyResults = [], globalConfig = [], members = [] }) {
    const records = [];
    const dedup = new Set();
    const hisCertCfgMap = new Map();
    (globalConfig || []).forEach((g) => {
      if (g && String(g.configKey || '').startsWith('HIS_CERT_CFG::') && g.configValue) {
        hisCertCfgMap.set(String(g.configKey).slice('HIS_CERT_CFG::'.length), String(g.configValue));
      }
    });

    // 1. 納入歷屆 HistoryResults 歸併資料（自動正規化日期、時間與 FINISH/完賽 狀態）
    (historyResults || []).forEach((h, idx) => {
      const dateStr = normalizeExcelDate(h.eventDate) || String(h.eventDate || '').slice(0, 10);
      const yearMatch = dateStr.match(/^(\d{4})/);
      const year = yearMatch ? yearMatch[1] : '未知';
      const dist = Number(h.distanceKm || 0);
      const normTime = normalizeFinishTime(h.finishTime) || String(h.finishTime || '--:--:--');
      const sec = parseDurationToSec(normTime);
      const rawStatus = String(h.status || 'FINISH').trim();
      const finishedOk = isFinishedStatus(rawStatus);
      const statusNorm = finishedOk ? 'FINISH' : rawStatus.toUpperCase();
      const canCert = finishedOk;
      const isW800 = finishedOk && resolveHistoryWarrior800(h);
      const cleanEvName = String(h.eventName || '').trim();
      const key = `${dateStr}::${cleanEvName}::${String(h.name || '').trim()}::${h.bibNumber || idx}`;
      if (dedup.has(key)) return;
      dedup.add(key);

      const hisEvKey = `HIS::${dateStr || '-'}::${cleanEvName || '未命名活動'}`;
      const savedCertCfgJson = hisCertCfgMap.get(hisEvKey) || '';
      const savedCertCfgObj = savedCertCfgJson ? parseJsonSafe(savedCertCfgJson, {}) : {};
      const savedHisNameEn = String(savedCertCfgObj?.eventNameEn || '').trim();
      const certNo = `TUR-${year}-${String(h.bibNumber || idx + 1).replace(/[^A-Z0-9]/gi, '').slice(0, 8)}`;
      const certRow = {
        event: {
          eventId: `HIS-EV-${h.historyId || idx}`,
          status: 'finished',
          nameZh: h.eventName || 'TUR 歷屆經典賽事',
          nameEn: savedHisNameEn || zhToEnEventName(h.eventName || ''),
          organizerZh: 'TUR 台灣超級跑者',
          organizerEn: 'Taiwan Ultra Runner',
          raceType: Number(h.lapCount || 0) > 0 ? 'lap_timed' : 'distance',
          raceStart: dateStr ? `${dateStr} 05:00:00` : '',
          certConfigJson: savedCertCfgJson || undefined
        },
        participant: {
          participantId: h.historyId || `HIS-${idx}`,
          bibNumber: h.bibNumber || 'HIS',
          name: h.name || '-',
          gender: h.gender || '',
          nationality: h.nationality || 'TWN',
          remark: h.remark || ''
        },
        category: { name: h.categoryName || (dist > 0 ? `${formatDistanceKm(dist)}K 組` : '完賽組'), distanceKm: dist },
        raceType: Number(h.lapCount || 0) > 0 ? 'lap_timed' : 'distance',
        lapCount: Number(h.lapCount || 0),
        totalDistanceKm: dist,
        elapsedSec: sec !== null ? sec : 0,
        finishTimeText: normTime,
        chipTimeText: normTime,
        gunTimeText: normTime,
        certNo,
        remark: h.remark || '',
        avgPace: sec && dist > 0 ? formatPace(sec, dist) : '--:--',
        overallRank: h.overallRank || '-',
        catRank: h.catRank || '-',
        splitDetails: [],
        isWarrior800: isW800,
        status: canCert ? 'finished' : 'dnf'
      };

      records.push({
        recordId: h.historyId || `HIS-${idx}`,
        source: 'history',
        year,
        eventDate: dateStr || '-',
        eventName: h.eventName || '-',
        categoryName: h.categoryName || '-',
        bibNumber: h.bibNumber || '-',
        name: h.name || '-',
        idCardHash: String(h.idCardHash || '').trim().toLowerCase(),
        memberId: String(h.memberId || '').trim(),
        gender: normalizeGenderCode(h.gender) || '',
        birthday: normalizeExcelDate(h.birthday) || '',
        runnerKey: '', // 由 assignUnifiedRunnerKeys 統一歸戶
        nationality: h.nationality || 'TWN',
        distanceKm: dist,
        lapCount: Number(h.lapCount || 0),
        finishTime: normTime,
        elapsedSec: sec,
        avgPace: certRow.avgPace,
        overallRank: h.overallRank || '-',
        catRank: h.catRank || '-',
        status: statusNorm,
        canCert,
        isWarrior800: isW800,
        remark: h.remark || '',
        certRow
      });
    });

    // 2. 僅彙整系統內「已結案 (finished) 且具正式完賽成績」之選手紀錄
    (events || []).filter((ev) => ev && ev.status === 'finished').forEach((ev) => {
      const rs = computeLeaderboard({ event: ev, categories, stations, participants, timingLogs });
      const dateStr = normalizeExcelDate(ev.raceStart || ev.regStart) || String(ev.raceStart || ev.regStart || '').slice(0, 10);
      const year = (dateStr.match(/^(\d{4})/) || [])[1] || '2026';
      rs.filter((r) => isCertEligible(ev, r).ok).forEach((r) => {
        const key = `${dateStr}::${ev.nameZh}::${r.participant.name}::${r.participant.bibNumber}`;
        if (dedup.has(key)) return;
        dedup.add(key);
        const ft = formatDuration(r.elapsedSec);
        const enrichedRow = {
          ...r,
          finishTimeText: ft,
          chipTimeText: ft,
          gunTimeText: ft,
          certNo: `TUR-${year}-${String(r.participant.bibNumber || '001').replace(/[^A-Z0-9]/gi, '')}`,
          remark: r.participant.remark || ''
        };
        records.push({
          recordId: `LIVE-${ev.eventId}-${r.participant.participantId}`,
          source: 'live',
          year,
          eventDate: dateStr || '-',
          eventName: ev.nameZh,
          categoryName: r.category.name,
          bibNumber: r.participant.bibNumber || '-',
          name: r.participant.name,
          idCardHash: sha256HexSync(r.participant.idCard || ''),
          memberId: String(r.participant.memberId || '').trim(),
          gender: normalizeGenderCode(r.participant.gender) || inferGenderFromId(String(r.participant.idCard || '').trim().toUpperCase()) || '',
          birthday: normalizeExcelDate(r.participant.birthday) || '',
          runnerKey: '', // 由 assignUnifiedRunnerKeys 統一歸戶
          nationality: r.participant.nationality || 'TWN',
          distanceKm: Number(r.totalDistanceKm || 0),
          lapCount: Number(r.lapCount || 0),
          finishTime: ft,
          elapsedSec: r.elapsedSec,
          avgPace: r.avgPace || '--:--',
          overallRank: r.overallRank || '-',
          catRank: r.catRank || '-',
          downgrade: r.downgrade,
          isUnranked: Boolean(r.isUnranked),
          status: 'FINISH',
          canCert: true,
          isWarrior800: Boolean(r.isWarrior800),
          remark: r.participant.remark || '系統結案成績',
          certRow: enrichedRow
        });
      });
    });

    const histRankOrder = (rec) => {
      if (rec.isUnranked || rec.overallRank === '不計' || rec.catRank === '不計') return 999998;
      const ov = Number(rec.overallRank);
      if (isFinite(ov) && ov > 0) return ov;
      const ct = Number(rec.catRank);
      if (isFinite(ct) && ct > 0) return ct;
      return 999999;
    };
    records.sort((a, b) => {
      const dCmp = String(b.eventDate).localeCompare(String(a.eventDate));
      if (dCmp !== 0) return dCmp;
      const eCmp = String(a.eventName || '').localeCompare(String(b.eventName || ''));
      if (eCmp !== 0) return eCmp;
      if (b.distanceKm !== a.distanceKm) return b.distanceKm - a.distanceKm;
      const rCmp = histRankOrder(a) - histRankOrder(b);
      if (rCmp !== 0) return rCmp;
      const ea = (a.elapsedSec !== null && a.elapsedSec !== undefined) ? Number(a.elapsedSec) : 99999999;
      const eb = (b.elapsedSec !== null && b.elapsedSec !== undefined) ? Number(b.elapsedSec) : 99999999;
      return ea - eb;
    });
    assignUnifiedRunnerKeys(records, { members, participants });
    return records;
  }

  /* --------------------------------------------------------------------------
   * 6D-2. 統一跑者歸戶引擎（解決「會員前／會員後」同一人被拆成多人）
   *  1. 身分鍵一律正規化：H:<sha256(身分證)>、M:<memberId>
   *  2. 會員資料（若有）橋接 M ↔ H，以 Union-Find 合併任一鍵相同之紀錄
   *  3. 僅有姓名之紀錄：同名僅對應「唯一一位」身分群組且性別／生日不衝突時才併入，
   *     同名多位則維持以姓名分組（絕不錯併）
   * -------------------------------------------------------------------------- */
  function normalizePersonName(name) {
    return String(name || '').replace(/[\s\u3000]+/g, '').toUpperCase();
  }

  function normalizeIdCardHash(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^[0-9a-f]{64}$/i.test(s)) return s.toLowerCase();
    if (/^INDIV:[0-9a-z_-]{6,}$/i.test(s)) return `INDIV:${s.slice(6).toLowerCase()}`;
    return sha256HexSync(s.toUpperCase());
  }

  function makeIndividualHistoryHash(row) {
    const nk = normalizePersonName(row?.name || '');
    const seed = `${nk}|${String(row?.historyId || '')}|${String(row?.eventDate || '')}|${String(row?.eventName || '')}|${Date.now()}`;
    return `INDIV:${sha256HexSync(seed).slice(0, 16)}`;
  }

  function assignUnifiedRunnerKeys(records = [], { members = [], participants = [] } = {}) {
    const parent = new Map();
    const find = (x) => {
      if (!parent.has(x)) parent.set(x, x);
      let r = x;
      while (parent.get(r) !== r) r = parent.get(r);
      let c = x;
      while (parent.get(c) !== r) { const n = parent.get(c); parent.set(c, r); c = n; }
      return r;
    };
    const union = (a, b) => {
      const ra = find(a), rb = find(b);
      if (ra === rb) return;
      if (ra < rb) parent.set(rb, ra); else parent.set(ra, rb);
    };
    const keysOf = (rec) => {
      const ks = [];
      const h = normalizeIdCardHash(rec.idCardHash);
      if (h) ks.push(`H:${h}`);
      const m = String(rec.memberId || '').trim();
      if (m) ks.push(`M:${m}`);
      return ks;
    };

    // 會員＋報名表單節點（支援以現有會員與報名表單之身分證建置歸戶錨點）
    const memberNodes = [];
    const memberNameIdSet = new Map();
    const registerIdentityPerson = (person) => {
      if (!person) return;
      const ks = [];
      const mid = String(person.memberId || '').trim();
      if (mid) ks.push(`M:${mid}`);
      const idUp = String(person.idCard || '').trim().toUpperCase();
      if (idUp) ks.push(`H:${sha256HexSync(idUp)}`);
      const nk = normalizePersonName(person.name);
      if (nk && (idUp || mid)) {
        if (!memberNameIdSet.has(nk)) memberNameIdSet.set(nk, new Set());
        memberNameIdSet.get(nk).add(idUp || `M:${mid}`);
      }
      if (!ks.length) return;
      ks.forEach((k) => find(k));
      for (let i = 1; i < ks.length; i++) union(ks[0], ks[i]);
      memberNodes.push({
        anchor: ks[0], nameKey: nk,
        gender: normalizeGenderCode(person.gender) || inferGenderFromId(idUp) || '',
        birthday: normalizeExcelDate(person.birthday) || ''
      });
    };
    (members || []).forEach(registerIdentityPerson);
    (participants || []).forEach((p) => {
      if (p && String(p.idCard || '').trim()) registerIdentityPerson(p);
    });

    // 紀錄節點
    const idRecs = [];
    const nameOnly = [];
    (records || []).forEach((rec) => {
      if (!rec) return;
      rec.mergedByName = false;
      rec.hasHomonymWarning = false;
      const ks = keysOf(rec);
      if (!ks.length) { nameOnly.push(rec); return; }
      ks.forEach((k) => find(k));
      for (let i = 1; i < ks.length; i++) union(ks[0], ks[i]);
      idRecs.push({ rec, anchor: ks[0] });
    });

    // 姓名 → 身分群組資訊（性別／生日集合）
    const nameRoots = new Map();
    const putName = (nameKey, root, gender, birthday) => {
      if (!nameKey) return;
      if (!nameRoots.has(nameKey)) nameRoots.set(nameKey, new Map());
      const roots = nameRoots.get(nameKey);
      if (!roots.has(root)) roots.set(root, { genders: new Set(), birthdays: new Set() });
      const info = roots.get(root);
      if (gender) info.genders.add(gender);
      if (birthday) info.birthdays.add(birthday);
    };
    idRecs.forEach(({ rec, anchor }) => putName(normalizePersonName(rec.name), find(anchor), rec.gender, rec.birthday));
    memberNodes.forEach((mn) => putName(mn.nameKey, find(mn.anchor), mn.gender, mn.birthday));

    // 標記同名同姓之姓名集合（存在 2 位以上不同身分根節點）
    const homonymNames = new Set();
    nameRoots.forEach((roots, nk) => {
      if (roots.size > 1 || (memberNameIdSet.get(nk)?.size || 0) > 1) {
        homonymNames.add(nk);
      }
    });

    // 先處理無身分證紀錄，僅記錄「確實存在未歸戶衝突」的姓名（消除全部已有身分證時的假警報）
    const unresolvedHomonymNames = new Set();
    nameOnly.forEach((rec) => {
      const nk = normalizePersonName(rec.name);
      const fallback = `NM:${nk || String(rec.name || '-').trim()}`;
      const roots = nk ? nameRoots.get(nk) : null;
      // 同名 2 位以上 → 絕不自動併入，並標註同名同姓疑慮提示
      if (!roots || roots.size !== 1 || homonymNames.has(nk)) {
        rec.runnerKey = fallback;
        if (nk && homonymNames.has(nk)) {
          rec.hasHomonymWarning = true;
          unresolvedHomonymNames.add(nk);
        }
        return;
      }
      const [root, info] = [...roots.entries()][0];
      const g = normalizeGenderCode(rec.gender);
      const b = normalizeExcelDate(rec.birthday) || '';
      const genderConflict = g && info.genders.size && !info.genders.has(g);
      const birthdayConflict = b && info.birthdays.size && !info.birthdays.has(b);
      if (genderConflict || birthdayConflict) {
        rec.runnerKey = fallback;
        rec.hasHomonymWarning = true;
        if (nk) unresolvedHomonymNames.add(nk);
      } else {
        rec.runnerKey = `P:${root}`;
        rec.mergedByName = true;
      }
    });

    // 已有身分證之紀錄：僅在該姓名尚有未歸戶衝突紀錄時才顯示疑慮提示；若全員皆已補齊身分證則完全不亮警訊
    idRecs.forEach(({ rec, anchor }) => {
      rec.runnerKey = `P:${find(anchor)}`;
      const nk = normalizePersonName(rec.name);
      if (nk && unresolvedHomonymNames.has(nk)) rec.hasHomonymWarning = true;
    });
    return records;
  }

  /**
   * 歷年成績「無身分證整合歸戶」候選清單：
   * 掃描 HistoryResults 中 idCardHash 空白之紀錄，同時比對 Members（會員）與 Participants（報名表單）
   * 回傳依姓名分組：
   *  - mode 'auto'      ：唯一姓名相符且性別／生日不衝突 → 預設勾選
   *  - mode 'ambiguous' ：同名同姓多位 → 須管理員手動指定
   *  - mode 'conflict'  ：有同名但性別／生日衝突 → 預設不勾選，可手動指定
   */
  function buildHistoryMemberLinkCandidates(historyResults = [], members = [], participants = []) {
    const personByName = new Map();
    const seenHashByName = new Map();
    const addCandidatePerson = (raw, sourceLabel) => {
      if (!raw) return;
      const idUp = String(raw.idCard || '').trim().toUpperCase();
      const normHash = idUp ? normalizeIdCardHash(idUp) : normalizeIdCardHash(raw.idCardHash);
      if (!normHash) return;
      const nk = normalizePersonName(raw.name);
      if (!nk) return;
      if (!seenHashByName.has(nk)) seenHashByName.set(nk, new Set());
      if (seenHashByName.get(nk).has(normHash)) return;
      seenHashByName.get(nk).add(normHash);
      if (!personByName.has(nk)) personByName.set(nk, []);
      personByName.get(nk).push({
        memberId: String(raw.memberId || (idUp ? `REG:${idUp}` : `HIS:${normHash.slice(0, 12)}`)),
        idCard: idUp,
        idCardHash: normHash,
        name: String(raw.name || '').trim(),
        gender: normalizeGenderCode(raw.gender) || (idUp ? inferGenderFromId(idUp) : '') || '',
        birthday: normalizeExcelDate(raw.birthday) || '',
        city: String(raw.city || '').trim(),
        sampleEvent: String(raw.sampleEvent || '').trim(),
        sourceLabel
      });
    };
    (members || []).forEach((m) => addCandidatePerson(m, '會員'));
    (participants || []).forEach((p) => {
      if (p && String(p.payStatus || '').toUpperCase() !== 'CANCELLED') {
        addCandidatePerson(p, '報名表單');
      }
    });
    // 同步納入 HistoryResults 中已帶有有效 idCardHash 的跑者作為候選（支援非會員早期跑者歸戶）
    (historyResults || []).forEach((h) => {
      if (!h) return;
      const normHash = normalizeIdCardHash(h.idCardHash);
      if (!normHash) return;
      const evHint = [normalizeExcelDate(h.eventDate) || String(h.eventDate || '').slice(0, 10), String(h.eventName || '').trim()].filter(Boolean).join(' ');
      addCandidatePerson({
        name: h.name,
        idCardHash: normHash,
        gender: h.gender,
        birthday: h.birthday,
        city: h.city,
        sampleEvent: evHint
      }, '歷年已有識別碼');
    });

    const groups = new Map();
    (historyResults || []).forEach((h) => {
      if (!h || normalizeIdCardHash(h.idCardHash)) return;
      const nk = normalizePersonName(h.name);
      if (!nk || !personByName.has(nk)) return;
      if (!groups.has(nk)) groups.set(nk, { nameKey: nk, name: String(h.name || '').trim(), rows: [], members: personByName.get(nk) });
      groups.get(nk).rows.push(h);
    });
    const isCompatible = (m, rows) => {
      const mg = normalizeGenderCode(m.gender) || (m.idCard ? inferGenderFromId(String(m.idCard).trim().toUpperCase()) : '') || '';
      const mb = normalizeExcelDate(m.birthday) || '';
      return rows.every((h) => {
        const hg = normalizeGenderCode(h.gender);
        const hb = normalizeExcelDate(h.birthday) || '';
        if (hg && mg && hg !== mg) return false;
        if (hb && mb && hb !== mb) return false;
        return true;
      });
    };
    return [...groups.values()].map((g) => {
      const compatible = g.members.filter((m) => isCompatible(m, g.rows));
      const mode = compatible.length === 1 ? 'auto' : (compatible.length > 1 ? 'ambiguous' : 'conflict');
      return {
        ...g,
        compatible,
        mode,
        suggestedMemberId: mode === 'auto' ? String(compatible[0].memberId || '') : ''
      };
    }).sort((a, b) => {
      const order = { auto: 0, ambiguous: 1, conflict: 2 };
      return (order[a.mode] - order[b.mode]) || a.name.localeCompare(b.name);
    });
  }

  /** 依指定會員或識別碼回填歷年紀錄（idCardHash＋補空白性別／生日），回傳已修改之紀錄陣列 */
  function applyMemberToHistoryRows(rows = [], member = null) {
    if (!member) return [];
    const idUp = String(member.idCard || '').trim().toUpperCase();
    const hash = idUp ? normalizeIdCardHash(idUp) : normalizeIdCardHash(member.idCardHash);
    if (!hash) return [];
    const mg = normalizeGenderCode(member.gender) || (idUp ? inferGenderFromId(idUp) : '') || '';
    const mb = normalizeExcelDate(member.birthday) || '';
    const changed = [];
    (rows || []).forEach((h) => {
      if (!h || normalizeIdCardHash(h.idCardHash)) return;
      h.idCardHash = hash;
      if (!normalizeGenderCode(h.gender) && mg) h.gender = mg;
      if (!normalizeExcelDate(h.birthday) && mb) h.birthday = mb;
      changed.push(h);
    });
    return changed;
  }

  /* --------------------------------------------------------------------------
   * 6E. 外部已完成報名繳費名單 & 歷屆完賽成績標準匯入欄位順序規範
   * -------------------------------------------------------------------------- */
  const EXTERNAL_IMPORT_SPEC = [
    { order: 1, key: 'name', label: '姓名', required: true, aliases: ['姓名', '選手姓名', 'name', 'fullname', 'runner', '跑者姓名'], example: '林大為', desc: '選手完整姓名（必填）' },
    { order: 2, key: 'idCard', label: '身分證 / 護照', required: true, aliases: ['身分證', '身分證字號', '身分證/護照', '護照', 'id', 'idcard', 'passport'], example: 'A123456789', desc: '唯一識別碼，用於防重複與成績歸併（必填）' },
    { order: 3, key: 'gender', label: '性別 (M/F)', required: true, aliases: ['性別', 'gender', 'sex'], example: 'M', desc: '填 M/F 或 男/女（必填）' },
    { order: 4, key: 'category', label: '報名組別', required: true, aliases: ['組別', '報名組別', '參賽組別', 'category', 'cat', 'group'], example: '50K 超馬組', desc: '對應本活動已建立之組別名稱（必填）' },
    { order: 5, key: 'bibNumber', label: '號碼布 (留空自動配號)', required: false, aliases: ['號碼布', '參賽編號', 'bib', 'bibnumber', '編號'], example: 'A088', desc: '留空或撞號時由系統依組別接續配號' },
    { order: 6, key: 'nationality', label: '國籍 (預設 TWN)', required: false, aliases: ['國籍', 'nationality', 'country', 'nat'], example: 'TWN', desc: '3 碼 ISO 國碼，留空預設 TWN' },
    { order: 7, key: 'birthday', label: '出生年月日', required: false, aliases: ['生日', '出生日期', '出生年月日', 'birthday', 'dob'], example: '1989-06-15', desc: 'YYYY-MM-DD（用於 DUV 年齡分組）' },
    { order: 8, key: 'phone', label: '手機號碼', required: false, aliases: ['手機', '手機號碼', '電話', 'phone', 'mobile', 'tel'], example: '0912345678', desc: '緊急聯絡與查詢使用' },
    { order: 9, key: 'email', label: 'Email', required: false, aliases: ['email', '信箱', '電子信箱', 'mail'], example: 'runner@example.com', desc: '通知與證書寄發信箱' },
    { order: 10, key: 'chipUid', label: '晶片 UID', required: false, aliases: ['晶片', '晶片uid', 'chip', 'chipuid', 'uid'], example: '', desc: '若已預先配卡可填；否則留空由寫卡站燒錄' },
    { order: 11, key: 'groupName', label: '跑團 / 備註單位', required: false, aliases: ['跑團', '團報名稱', '單位', 'team', 'club', 'groupname'], example: '外場報名', desc: '外部來源或所屬跑團名稱' }
  ];

  const HISTORY_IMPORT_SPEC = [
    { order: 1, key: 'eventDate', label: '活動日期*', required: true, aliases: ['活動日期', '比賽日期', '日期', 'eventdate', 'date'], example: '2025-11-15', desc: 'YYYY-MM-DD（支援 Excel 日期與民國年自動轉換）' },
    { order: 2, key: 'eventName', label: '活動名稱*', required: true, aliases: ['活動名稱', '歷年活動名稱', '賽事名稱', '比賽名稱', '競賽名稱', '場次名稱', '活動全名', '活動主題', '賽事', 'eventname', 'racename'], exactAliases: ['活動', '場次', 'event'], example: '2025 台北超馬挑戰賽', desc: '該場歷史賽事完整名稱' },
    { order: 3, key: 'categoryName', label: '組別', required: false, aliases: ['組別', '組別名稱', '參賽組別', '分組', 'category', 'categoryname'], example: '100K組', desc: '參賽組別名稱（留空自動帶入工作表名或預設組別）' },
    { order: 4, key: 'bibNumber', label: '參賽編號', required: false, aliases: ['參賽編號', '號碼布', 'bib', 'bibnumber', '編號'], example: 'W001', desc: '選手號碼布編號（留空寫入時自動配號）' },
    { order: 5, key: 'name', label: '姓名*', required: true, aliases: ['姓名', '選手姓名', '跑者姓名', 'fullname', 'name'], example: '陳大文', desc: '選手完整姓名（支援相鄰「姓」「名」兩欄自動合併）' },
    { order: 6, key: 'idCard', label: '身份證字號', required: false, aliases: ['身份證字號', '身分證字號', '身分證', '身份證', '身分證護照', '護照號碼', 'idcard', 'passport'], example: 'A123456789', desc: '自動雜湊歸併；留空將自動比對會員庫或略過直接匯入' },
    { order: 7, key: 'finishTime', label: '完賽時間*', required: true, aliases: ['完賽時間', '完賽成績', '成績', 'finishtime', 'time'], example: '09:48:12', desc: 'HH:mm:ss 格式（完賽必填，支援超過 24 小時超馬時間）' },
    { order: 8, key: 'distanceKm', label: '完賽里程km', required: false, aliases: ['完賽里程km', '完賽里程', '完賽距離', '距離', '里程', 'distance', 'distancekm'], example: '100', desc: '支援至小數點後三位（如 42.195；留空依組別推算）' },
    { order: 9, key: 'lapCount', label: '圈數', required: false, aliases: ['圈數', '有效圈數', 'lapcount', 'laps', 'lap'], example: '0', desc: '繞圈賽填圈數，一般距離賽可留空或填 0' },
    { order: 10, key: 'overallRank', label: '總名次', required: false, aliases: ['總名次', '總排', '總排名', 'overallrank'], example: '1', desc: '總排名次（選填，留空略過）' },
    { order: 11, key: 'catRank', label: '組名次', required: false, aliases: ['組名次', '分組名次', '組排', 'catrank'], example: '1', desc: '分組名次（選填，留空略過）' },
    { order: 12, key: 'status', label: '完賽狀態', required: false, aliases: ['完賽狀態', '狀態', 'status'], example: 'FINISH', desc: '填 FINISH / 完賽即點亮證書；留空依完賽時間自動判定' },
    { order: 13, key: 'isWarrior800', label: '八百壯士', required: false, aliases: ['八百壯士', '800壯士', '八百壯士標註', '是否八百壯士', 'iswarrior800', 'warrior800'], example: '是', desc: '選填 是 / Y / 1 / 八百壯士 即標註；留空略過' },
    { order: 14, key: 'remark', label: '備註', required: false, aliases: ['備註', '說明', 'remark', 'note', 'remarks'], example: '超馬達標', desc: '選填備註（例如：Non-competitive；留空略過）' },
    { order: 15, key: 'gender', label: '性別', required: false, aliases: ['性別', 'gender', 'sex'], example: 'M', desc: '選填 M/F 或 男/女，供 DUV 匯出使用（留空略過）' },
    { order: 16, key: 'birthday', label: '出生日期', required: false, aliases: ['出生日期', '出生年月日', '生日', 'dob', 'birthday', 'birthdate'], example: '1985-05-15', desc: '選填 YYYY-MM-DD，供 DUV 匯出使用（留空略過）' },
    { order: 17, key: 'city', label: '城市', required: false, aliases: ['城市', '縣市', '住址', 'city'], example: 'Taipei', desc: '選填城市／縣市名，供 DUV 匯出使用（留空略過）' },
    { order: 18, key: 'nationality', label: '國籍', required: false, aliases: ['國籍', '國家', 'country', 'nationality', 'nat'], example: 'TWN', desc: '選填三碼國籍如 TWN，留空預設 TWN（供 DUV 使用）' }
  ];

  function parseDelimitedTextToMatrix(rawText = '') {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
    if (!lines.length) return [];
    // 若含 Tab（常見於 Excel 直接複製貼上），嚴格以 Tab 分欄，絕不因活動名稱含逗號而錯欄
    const isTsv = lines.slice(0, 5).some((l) => l.includes('\t'));
    if (isTsv) {
      return lines.map((ln) => ln.split('\t').map((cell) => cell.replace(/^"|"$/g, '').trim()));
    }
    // 標準 RFC-4180 CSV 解析：正確保留引號內的逗號
    const parseCsvLine = (ln) => {
      const cells = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < ln.length; i++) {
        const ch = ln[i];
        if (inQuotes) {
          if (ch === '"') {
            if (ln[i + 1] === '"') { cur += '"'; i++; }
            else inQuotes = false;
          } else {
            cur += ch;
          }
        } else if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };
    return lines.map(parseCsvLine);
  }

  function matchImportHeaderColumns(firstRow = [], specList = []) {
    const normHeader = (v) => String(v ?? '')
      .replace(/^\uFEFF/, '')
      .trim()
      .replace(/^[（(]?\d+[）).、\s]+/, '')
      .toLowerCase()
      .replace(/[\s*＊/()（）【】[\]:：、.\-_]+/g, '');
    const headers = (firstRow || []).map(normHeader);
    const colMap = {};
    const usedCols = new Set();
    let headerHits = 0;

    // 第一輪：完全相符（Exact Match）優先，確保每一欄與每一個規格嚴格一對一對應
    headers.forEach((h, idx) => {
      if (!h || usedCols.has(idx)) return;
      for (const spec of specList) {
        if (colMap[spec.key] !== undefined) continue;
        const exactList = [...(spec.aliases || []), ...(spec.exactAliases || [])];
        if (exactList.some((a) => h === normHeader(a))) {
          colMap[spec.key] = idx;
          usedCols.add(idx);
          headerHits++;
          break;
        }
      }
    });

    // 第二輪：剩餘未對應欄位改採部分包含（長別名優先，排除 exactAliases 與過短 ASCII 誤判）
    const candidates = [];
    specList.forEach((spec) => {
      if (colMap[spec.key] !== undefined) return;
      (spec.aliases || []).forEach((a) => {
        const al = normHeader(a);
        if (!al) return;
        if (/^[a-z0-9]+$/.test(al) && al.length <= 2) return;
        candidates.push({ spec, al });
      });
    });
    candidates.sort((a, b) => b.al.length - a.al.length);

    for (const { spec, al } of candidates) {
      if (colMap[spec.key] !== undefined) continue;
      for (let idx = 0; idx < headers.length; idx++) {
        if (usedCols.has(idx) || !headers[idx]) continue;
        if (headers[idx].includes(al)) {
          colMap[spec.key] = idx;
          usedCols.add(idx);
          headerHits++;
          break;
        }
      }
    }

    return { colMap, usedCols, headerHits };
  }

  async function parseHistory13Rows(rawRows = [], { markWarrior800 = false } = {}) {
    const cleanRows = (rawRows || [])
      .map((r) => (Array.isArray(r) ? r : []))
      .filter((r) => r.some((x) => String(x ?? '').trim() !== ''));
    if (!cleanRows.length) return { items: [], hasHeader: false, colMap: {}, headerRow: [] };

    // 掃描前 5 列尋找最佳表頭列（避免 Excel 第 1 列有合併標題列造成偏移）
    let bestRowIdx = 0;
    let bestMatch = { colMap: {}, usedCols: new Set(), headerHits: 0 };
    const scanLimit = Math.min(5, cleanRows.length);
    for (let r = 0; r < scanLimit; r++) {
      const m = matchImportHeaderColumns(cleanRows[r], HISTORY_IMPORT_SPEC);
      if (m.headerHits > bestMatch.headerHits) {
        bestMatch = m;
        bestRowIdx = r;
      }
    }

    const hasHeader = bestMatch.headerHits >= 3;
    const colMap = hasHeader ? { ...bestMatch.colMap } : {};
    const usedCols = hasHeader ? new Set(bestMatch.usedCols) : new Set();
    const headerRow = hasHeader ? cleanRows[bestRowIdx] : [];
    const dataRows = hasHeader ? cleanRows.slice(bestRowIdx + 1) : cleanRows;

    if (!hasHeader) {
      HISTORY_IMPORT_SPEC.forEach((spec, idx) => { colMap[spec.key] = idx; });
    } else {
      // 若有標準 13 欄檔案含自訂表頭文字未命中別名，且該標準順位欄尚未被佔用，自動依標準順位補齊
      HISTORY_IMPORT_SPEC.forEach((spec, idx) => {
        if (colMap[spec.key] === undefined && !usedCols.has(idx) && idx < headerRow.length) {
          colMap[spec.key] = idx;
          usedCols.add(idx);
        }
      });
    }

    const items = [];
    let lastEventDate = '';
    let lastEventName = '';
    for (let idx = 0; idx < dataRows.length; idx++) {
      const cols = dataRows[idx];
      const getRaw = (k) => (colMap[k] !== undefined && cols[colMap[k]] !== undefined) ? cols[colMap[k]] : '';
      const getStr = (k) => String(getRaw(k) ?? '').trim();

      let eventDate = normalizeExcelDate(getRaw('eventDate'));
      let eventName = getStr('eventName');
      const categoryName = getStr('categoryName');
      const bibNumber = getStr('bibNumber').toUpperCase() || `H${String(idx + 1).padStart(3, '0')}`;
      const name = getStr('name');
      // 支援 Excel 垂直合併儲存格（僅首列有填活動日期/活動名稱，下方列自動承接）
      if (!eventDate && lastEventDate && name) eventDate = lastEventDate;
      if (!eventName && lastEventName && name) eventName = lastEventName;
      if (eventDate) lastEventDate = eventDate;
      if (eventName) lastEventName = eventName;

      const idCardRaw = getStr('idCard').toUpperCase();
      const finishTime = normalizeFinishTime(getRaw('finishTime')) || getStr('finishTime');
      const distNum = Number(String(getStr('distanceKm')).replace(/[^\d.]/g, '')) || 0;
      const distanceKm = Number(distNum.toFixed(3));
      const lapCount = Number(String(getStr('lapCount')).replace(/[^\d]/g, '')) || 0;
      const overallRank = Number(String(getStr('overallRank')).replace(/[^\d]/g, '')) || 0;
      const catRank = Number(String(getStr('catRank')).replace(/[^\d]/g, '')) || 0;
      const statusRaw = getStr('status') || 'FINISH';
      const statusNorm = isFinishedStatus(statusRaw) ? 'FINISH' : statusRaw.toUpperCase();
      const remark = getStr('remark');
      const gender = normalizeGenderCode(getStr('gender')) || inferGenderFromId(idCardRaw) || '';
      const birthday = normalizeExcelDate(getRaw('birthday')) || '';
      const city = getStr('city');
      const nationality = getStr('nationality').toUpperCase();

      const warnings = [];
      if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) warnings.push('活動日期格式異常');
      if (!eventName) warnings.push('缺少活動名稱');
      if (!categoryName) warnings.push('缺少組別');
      if (!name) warnings.push('缺少姓名');
      if (!idCardRaw) warnings.push('缺少身分證字號');
      else if (!isValidIdCard10(idCardRaw)) warnings.push('身分證字號非10碼英數字');
      if (!finishTime) warnings.push('缺少完賽時間');

      // 僅在確實提供身分證/護照字號時才雜湊，避免以「姓名_號碼布」產生每場不同的假雜湊污染歸併
      const idCardHash = idCardRaw ? await sha256Hex(idCardRaw) : '';
      const isWarrior800 = Boolean(markWarrior800 || isEventNameWarrior800(eventName) || /八百壯士|800壯士/i.test(`${categoryName} ${remark}`));

      items.push({
        historyId: `HIS-${Date.now()}-${idx}-${Math.floor(Math.random() * 900 + 100)}`,
        eventDate: eventDate || '',
        eventName,
        categoryName,
        bibNumber,
        name,
        idCardHash,
        finishTime: finishTime || '--:--:--',
        distanceKm,
        lapCount,
        overallRank,
        catRank,
        status: statusNorm,
        isWarrior800,
        remark,
        gender,
        birthday,
        city,
        nationality,
        _warnings: warnings,
        _rowNum: idx + (hasHeader ? bestRowIdx + 2 : 1)
      });
    }
    return { items, hasHeader, colMap, headerRow };
  }

  /* --------------------------------------------------------------------------
   * 第 5 階段：專區 4 歷年成績智慧化外部 Excel 匯入與超馬清洗校對引擎
   * -------------------------------------------------------------------------- */
  function extractHistoryFileMeta(fileName = '') {
    let base = String(fileName || '').trim().replace(/\.[^.]+$/, '');
    let eventDate = '';

    // 1. 西元日期：2025-11-08 / 2025_11_08 / 2025.11.08 / 20251108 / 2025年11月8日
    const mWestSep = base.match(/(?:^|[^0-9])((?:19|20)\d{2})[\/\-_.年](\d{1,2})[\/\-_.月](\d{1,2})\s*日?(?=$|[^0-9])/);
    if (mWestSep) {
      const y = Number(mWestSep[1]), mo = Number(mWestSep[2]), d = Number(mWestSep[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        eventDate = `${y}-${pad2(mo)}-${pad2(d)}`;
        base = base.replace(mWestSep[0], ' ');
      }
    }
    if (!eventDate) {
      const mWest8 = base.match(/(?:^|[^0-9])((?:19|20)\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?=$|[^0-9])/);
      if (mWest8) {
        eventDate = `${mWest8[1]}-${mWest8[2]}-${mWest8[3]}`;
        base = base.replace(mWest8[0], ' ');
      }
    }
    // 2. 民國日期：1141108 / 114-11-08 / 民國114年11月8日
    if (!eventDate) {
      const mRocSep = base.match(/(?:民國)?\s*(1\d{2}|[89]\d)[\/\-_.年](\d{1,2})[\/\-_.月](\d{1,2})\s*日?/);
      if (mRocSep) {
        const y = Number(mRocSep[1]) + 1911, mo = Number(mRocSep[2]), d = Number(mRocSep[3]);
        if (y >= 1990 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
          eventDate = `${y}-${pad2(mo)}-${pad2(d)}`;
          base = base.replace(mRocSep[0], ' ');
        }
      }
    }
    if (!eventDate) {
      const mRoc7 = base.match(/(?:^|[^0-9])(1\d{2}|[89]\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?=$|[^0-9])/);
      if (mRoc7) {
        const y = Number(mRoc7[1]) + 1911;
        eventDate = `${y}-${mRoc7[2]}-${mRoc7[3]}`;
        base = base.replace(mRoc7[0], ' ');
      }
    }

    // 3. 去除雜訊字眼與多餘符號
    const cleaned = base
      .replace(/(成績總表|完賽成績|總成績|正式成績|最終版|正式版|定稿版|修正版|完賽名單|選手名單|參賽名單|成績名單|成績表|成績|總表|名單|完賽|匯入|報表|定稿|final|official|results?|v\d+(?:\.\d+)?)/gi, ' ')
      .replace(/[_\-—–·()（）\[\]【】]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return {
      eventDate,
      eventName: cleaned || String(fileName || '').replace(/\.[^.]+$/, '').trim()
    };
  }

  function inferDistanceKmFromCategory(catName = '', fallbackKm = 0) {
    const s = String(catName || '').trim();
    if (s) {
      const mKm = s.match(/(\d+(?:\.\d+)?)\s*(?:km|k|公里)/i);
      if (mKm) {
        const n = Number(mKm[1]);
        if (isFinite(n) && n > 0 && n <= 2000) return Number(n.toFixed(3));
      }
      if (/全馬|全程馬拉松|full\s*marathon/i.test(s)) return 42.195;
      if (/半馬|半程馬拉松|half\s*marathon/i.test(s)) return 21.0975;
    }
    const fb = Number(fallbackKm || 0);
    return isFinite(fb) && fb > 0 ? Number(fb.toFixed(3)) : 0;
  }

  function normalizeHistoryStatusSmart(rawStatus, finishTime = '') {
    const s = String(rawStatus || '').trim();
    const u = s.toUpperCase();
    if (!s) {
      return isValidFinishTimeStr(finishTime) ? 'FINISH' : 'DNF';
    }
    if (/^(DQ|DSQ|DISQUALIFIED|失格|取消資格)$/i.test(u) || /失格|取消資格/.test(s)) return 'DQ';
    if (/^(DNF|DNS|OTL|CUTOFF|QUIT|DROP|棄賽|未完賽|關門|未出發|未起跑|逾時)$/i.test(u) || /棄賽|未完賽|關門|逾時/.test(s)) return 'DNF';
    if (isFinishedStatus(s) || /^(FIN|完賽|已完成|完成|OK|PASS|成功)$/i.test(u) || /完賽/.test(s)) return 'FINISH';
    return isValidFinishTimeStr(finishTime) ? 'FINISH' : u;
  }

  function isValidFinishTimeStr(str) {
    const s = String(str || '').trim();
    if (!s || s === '--:--:--' || s === '-') return false;
    return /^\d{1,3}:\d{2}:\d{2}$/.test(s);
  }

  const HISTORY_WIZARD_SYNONYMS = {
    eventDate: { exact: ['活動日期', '比賽日期', '賽事日期', '日期', 'eventdate', 'racedate', 'date'], partial: ['日期', 'date'] },
    eventName: { exact: ['活動名稱', '賽事名稱', '比賽名稱', '活動', '賽事', 'eventname', 'event', 'race'], partial: ['活動名', '賽事名', '比賽名'] },
    categoryName: { exact: ['組別', '參賽組別', '報名組別', '競賽組別', '分組', '組別名稱', 'category', 'categoryname', 'group', 'distancegroup'], partial: ['組別', 'category'] },
    bibNumber: { exact: ['參賽編號', '號碼布', '選手編號', '晶片編號', '號碼', 'bib', 'bibnumber', 'bibno', 'no'], partial: ['號碼布', '參賽編號', '選手編號', 'bib'] },
    name: { exact: ['姓名', '選手姓名', '跑者姓名', '參賽者姓名', '中文姓名', '名字', 'name', 'runnername', 'fullname'], partial: ['姓名', 'name'] },
    idCard: { exact: ['身份證字號', '身分證字號', '身份證', '身分證', '證號', '護照號碼', 'id', 'idcard', 'idno', 'nid', 'passport'], partial: ['身分證', '身份證', '證號', 'idcard'] },
    finishTime: {
      priority: ['晶片時間', '晶片成績', '淨時間', '淨成績', 'chiptime', 'nettime', 'net', 'chip'],
      exact: ['完賽時間', '完賽成績', '正式成績', '成績', '大會時間', '槍響時間', '總時間', '用時', 'finishtime', 'guntime', 'clocktime', 'time', 'result'],
      partial: ['完賽時間', '晶片時間', '淨時間', '大會時間', '時間', '成績', 'time']
    },
    distanceKm: { exact: ['完賽里程km', '完賽里程', '累積里程', '總里程', '有效里程', '里程', '距離', '公里數', 'distancekm', 'distance', 'km'], partial: ['里程', '距離', '公里', 'km', 'distance'] },
    lapCount: { exact: ['圈數', '總圈數', '有效圈數', '繞圈數', '完成圈數', 'lapcount', 'laps', 'lap'], partial: ['圈數', 'lap'] },
    overallRank: { exact: ['總名次', '總排名', '總排', '全體名次', 'overallrank', 'overall', 'rank'], partial: ['總名', '總排', 'overall'] },
    catRank: { exact: ['組名次', '分組名次', '分組排名', '組排', '性別名次', 'catrank', 'categoryrank', 'divrank'], partial: ['組名', '分組名', '組排', 'catrank'] },
    status: { exact: ['完賽狀態', '狀態', '成績狀態', '完賽與否', 'status', 'racestatus', 'finishstatus'], partial: ['狀態', 'status'] },
    isWarrior800: { exact: ['八百壯士', '800壯士', '八百壯士標註', '是否八百壯士', 'iswarrior800', 'warrior800', 'w800'], partial: ['八百壯士', '800壯士', 'warrior800'] },
    remark: { exact: ['備註', '說明', '註記', '附註', '備註事項', 'remark', 'note', 'notes', 'memo'], partial: ['備註', '註記', 'remark', 'note'] },
    gender: { exact: ['性別', '男女', 'gender', 'sex'], partial: ['性別', 'gender'] },
    birthday: { exact: ['出生日期', '出生年月日', '生日', 'dob', 'birthday', 'birthdate', 'dateofbirth'], partial: ['出生', '生日', 'birthday', 'dob'] },
    city: { exact: ['城市', '縣市', '居住城市', '住址', '地區', 'city', 'county'], partial: ['城市', '縣市', 'city'] },
    nationality: { exact: ['國籍', '國家', 'nationality', 'country', 'nat'], partial: ['國籍', '國家', 'nationality', 'country'] }
  };

  function parseHistoryWarrior800Flag(raw) {
    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'number') return raw === 1;
    const s = String(raw ?? '').trim();
    if (!s) return false;
    return /^(是|y|yes|1|true|v|✓|✔|●|★|🏅|八百壯士|800壯士)$/i.test(s) || /八百壯士|800壯士/i.test(s);
  }

  function buildHistory18SampleRows() {
    return [
      ['活動日期*', '活動名稱*', '組別', '參賽編號', '姓名*', '身份證字號', '完賽時間*', '完賽里程km', '圈數', '總名次', '組名次', '完賽狀態', '八百壯士', '備註', '性別', '出生日期', '城市', '國籍'],
      ['2025-11-15', '2025 超馬挑戰邀請賽', '100K組', 'W001', '陳大文', 'A123456789', '09:48:12', 100, 0, 1, 1, 'FINISH', '是', '超馬達標', 'M', '1985-05-15', 'Taipei', 'TWN'],
      ['2025-11-15', '2025 超馬挑戰邀請賽', '42.195K全馬組', 'M012', '林小美', 'F223456786', '03:58:25', 42.195, 0, 3, 1, '完賽', '', '', 'F', '1990-08-20', 'Taichung', 'TWN'],
      ['2025-11-15', '2025 超馬挑戰邀請賽', '6小時繞圈賽', 'L005', '王志強', 'B123456780', '05:54:10', 56.4, 28, 2, 2, 'FINISH', '', '', 'M', '1982-12-01', 'Kaohsiung', 'TWN']
    ];
  }

  const HISTORY_LAST_NAME_HEADERS = new Set([
    '姓', '姓氏', '中文姓', '英文姓', '選手姓', '跑者姓',
    'lastname', 'surname', 'familyname', 'lname', 'last'
  ]);
  const HISTORY_FIRST_NAME_HEADERS = new Set([
    '名', '名字', '中文名', '英文名', '選手名', '跑者名',
    'firstname', '1stname', 'givenname', 'forename', 'fname', 'first'
  ]);
  const HISTORY_EXACT_FULL_NAME_HEADERS = new Set([
    '姓名', '選手姓名', '跑者姓名', '參賽者姓名', '中文姓名',
    'fullname', 'runnername', 'name'
  ]);
  const HISTORY_SPLIT_SURNAME_EXCLUDE = new Set(['男', '女', '組', '圈', '名', '第', '總', '無', '有', '是', '否', '完', '棄']);
  const HISTORY_SPLIT_GIVEN_EXCLUDE_RE = /^(男|女|男性|女性|完賽|未完賽|棄賽|失格|全馬|半馬|一般組|公開組|台灣|臺灣|台北|臺北|新北|桃園|台中|臺中|台南|臺南|高雄)$/;

  function normHistoryHeaderCell(cell) {
    return String(cell ?? '').trim().toLowerCase().replace(/[\s*()（）\-_:：.]/g, '');
  }

  function mergeHistoryNameCells(lastVal, firstVal) {
    const rawL = String(lastVal ?? '').trim();
    const rawF = String(firstVal ?? '').trim();
    if (!rawL) return rawF;
    if (!rawF) return rawL;
    if (/^[\u4e00-\u9fff\u3000\s]+$/.test(rawL) && /^[\u4e00-\u9fff\u3000\s]+$/.test(rawF)) {
      return `${rawL.replace(/[\u3000\s]+/g, '')}${rawF.replace(/[\u3000\s]+/g, '')}`;
    }
    return mergeNameParts(rawL, rawF);
  }

  function detectAdjacentSplitNamePair(normHeaders = [], usedCols = new Set()) {
    for (let c = 0; c < normHeaders.length - 1; c++) {
      if (usedCols.has(c) || usedCols.has(c + 1)) continue;
      const h1 = normHeaders[c];
      const h2 = normHeaders[c + 1];
      if (!h1 || !h2) continue;
      if (HISTORY_LAST_NAME_HEADERS.has(h1) && HISTORY_FIRST_NAME_HEADERS.has(h2)) {
        return { lastCol: c, firstCol: c + 1 };
      }
      if (HISTORY_FIRST_NAME_HEADERS.has(h1) && HISTORY_LAST_NAME_HEADERS.has(h2)) {
        return { lastCol: c + 1, firstCol: c };
      }
    }
    return null;
  }

  function isAdjacentSplitZhNameSamples(sampleRows = [], leftCol = -1, rightCol = -1) {
    if (leftCol < 0 || rightCol < 0) return false;
    const pairs = (sampleRows || [])
      .slice(0, 8)
      .map((r) => [
        Array.isArray(r) && r[leftCol] !== undefined && r[leftCol] !== null ? String(r[leftCol]).trim() : '',
        Array.isArray(r) && r[rightCol] !== undefined && r[rightCol] !== null ? String(r[rightCol]).trim() : ''
      ])
      .filter(([l, f]) => l !== '' && f !== '');
    if (!pairs.length) return false;
    const hits = pairs.filter(([l, f]) => {
      const lClean = l.replace(/[\u3000\s]+/g, '');
      const fClean = f.replace(/[\u3000\s]+/g, '');
      const isValidSurname = (/^[\u4e00-\u9fff]$/.test(lClean) && !HISTORY_SPLIT_SURNAME_EXCLUDE.has(lClean))
        || COMPOUND_SURNAMES_28.includes(lClean);
      const isValidGiven = /^[\u4e00-\u9fff]{1,3}$/.test(fClean) && !HISTORY_SPLIT_GIVEN_EXCLUDE_RE.test(fClean);
      return isValidSurname && isValidGiven;
    }).length;
    const threshold = pairs.length === 1 ? 1 : Math.ceil(pairs.length * 0.6);
    return hits >= threshold;
  }

  function detectHistoryHeaderRowIndex(matrix = []) {
    if (!Array.isArray(matrix) || !matrix.length) return 0;
    const limit = Math.min(12, matrix.length);
    let bestIdx = 0;
    let bestScore = -1;
    const allKw = Object.values(HISTORY_WIZARD_SYNONYMS).flatMap((v) => [...(v.priority || []), ...(v.exact || []), ...(v.partial || [])]);

    for (let r = 0; r < limit; r++) {
      const row = Array.isArray(matrix[r]) ? matrix[r] : [];
      const nonEmpty = row.map((x) => String(x ?? '').trim()).filter(Boolean);
      if (nonEmpty.length < 2) continue;
      const normRow = row.map(normHistoryHeaderCell);
      const splitPair = detectAdjacentSplitNamePair(normRow);
      const splitCols = new Set();
      let hits = 0;
      if (splitPair) {
        hits += 2;
        splitCols.add(splitPair.lastCol);
        splitCols.add(splitPair.firstCol);
      }
      normRow.forEach((norm, cIdx) => {
        if (!norm || splitCols.has(cIdx)) return;
        if (allKw.some((kw) => norm === kw.toLowerCase() || (kw.length >= 2 && norm.includes(kw.toLowerCase())))) {
          hits++;
        }
      });
      const score = hits * 10 + Math.min(5, nonEmpty.length);
      if (hits >= 2 && score > bestScore) {
        bestScore = score;
        bestIdx = r;
      }
    }
    return bestIdx;
  }

  function autoMapHistoryColumns(headers = [], sampleRows = []) {
    const colCount = Math.max(
      headers.length,
      ...(sampleRows || []).slice(0, 5).map((r) => (Array.isArray(r) ? r.length : 0)),
      0
    );
    const normHeaders = Array.from({ length: colCount }, (_, i) => normHistoryHeaderCell(headers[i]));
    const samplesByCol = Array.from({ length: colCount }, (_, c) =>
      (sampleRows || [])
        .slice(0, 8)
        .map((r) => (Array.isArray(r) && r[c] !== undefined && r[c] !== null ? String(r[c]).trim() : ''))
        .filter(Boolean)
        .slice(0, 3)
    );

    const mapping = {};
    const sources = {};
    const usedCols = new Set();
    const fieldKeys = (HISTORY_IMPORT_SPEC || []).map((s) => s.key);
    fieldKeys.forEach((k) => { mapping[k] = -1; sources[k] = 'none'; });
    mapping.nameFirst = -1;

    // Layer 1A: 完賽時間優先比對「晶片/淨時間」（優於大會/槍響時間）
    const ftSpec = HISTORY_WIZARD_SYNONYMS.finishTime;
    for (let c = 0; c < colCount; c++) {
      const h = normHeaders[c];
      if (!h) continue;
      if (ftSpec.priority.some((kw) => h === kw || h.includes(kw))) {
        mapping.finishTime = c;
        sources.finishTime = 'header';
        usedCols.add(c);
        break;
      }
    }

    // Layer 1A-Name: 姓名智慧對應（優先明確完整姓名，若無或為水平合併表頭拆分則自動偵測相鄰「姓」＋「名」兩欄合併）
    for (let c = 0; c < colCount; c++) {
      if (usedCols.has(c)) continue;
      if (HISTORY_EXACT_FULL_NAME_HEADERS.has(normHeaders[c])) {
        mapping.name = c;
        usedCols.add(c);
        if (
          c + 1 < colCount &&
          !usedCols.has(c + 1) &&
          !normHeaders[c + 1] &&
          isAdjacentSplitZhNameSamples(sampleRows, c, c + 1)
        ) {
          mapping.nameFirst = c + 1;
          sources.name = 'merged_sample';
          usedCols.add(c + 1);
        } else {
          sources.name = 'header';
        }
        break;
      }
    }
    if (mapping.name < 0) {
      const splitPair = detectAdjacentSplitNamePair(normHeaders, usedCols);
      if (splitPair) {
        mapping.name = splitPair.lastCol;
        mapping.nameFirst = splitPair.firstCol;
        sources.name = 'merged_header';
        usedCols.add(splitPair.lastCol);
        usedCols.add(splitPair.firstCol);
      }
    }

    // Layer 1B: 精準同義詞比對
    fieldKeys.forEach((k) => {
      if (mapping[k] >= 0) return;
      const spec = HISTORY_WIZARD_SYNONYMS[k];
      if (!spec) return;
      for (let c = 0; c < colCount; c++) {
        if (usedCols.has(c)) continue;
        const h = normHeaders[c];
        if (!h) continue;
        if (spec.exact.some((kw) => h === kw.toLowerCase())) {
          mapping[k] = c;
          sources[k] = 'header';
          usedCols.add(c);
          return;
        }
      }
    });

    // Layer 1C: 部分關鍵字比對
    fieldKeys.forEach((k) => {
      if (mapping[k] >= 0) return;
      const spec = HISTORY_WIZARD_SYNONYMS[k];
      if (!spec) return;
      for (let c = 0; c < colCount; c++) {
        if (usedCols.has(c)) continue;
        const h = normHeaders[c];
        if (!h) continue;
        if (spec.partial.some((kw) => h.includes(kw.toLowerCase()))) {
          mapping[k] = c;
          sources[k] = 'header';
          usedCols.add(c);
          return;
        }
      }
    });

    // Layer 2: 內容特徵抽樣判別（抽前 5 筆資料）
    const sample5 = (sampleRows || []).slice(0, 5);
    const colRawSamples = (c) => sample5.map((r) => (Array.isArray(r) ? r[c] : '')).filter((v) => v !== '' && v !== null && v !== undefined);

    if (mapping.idCard < 0) {
      for (let c = 0; c < colCount; c++) {
        if (usedCols.has(c)) continue;
        const vals = colRawSamples(c).map((v) => String(v).trim().toUpperCase());
        if (vals.length && vals.filter((v) => /^[A-Z][1289A-D]\d{8}$/.test(v)).length >= Math.ceil(vals.length * 0.6)) {
          mapping.idCard = c;
          sources.idCard = 'sample';
          usedCols.add(c);
          break;
        }
      }
    }

    if (mapping.finishTime < 0) {
      for (let c = 0; c < colCount; c++) {
        if (usedCols.has(c)) continue;
        const vals = colRawSamples(c);
        if (!vals.length) continue;
        const timeHits = vals.filter((v) => {
          if (typeof v === 'number' && v > 0.01 && v < 8) return true;
          const str = String(v).trim();
          return /^\d{1,3}:\d{2}(:\d{2})?(\.\d+)?$/.test(str) || /1899-12-3\d/.test(str) || /\d+\s*(小時|時)\s*\d+\s*分/.test(str);
        }).length;
        if (timeHits >= Math.ceil(vals.length * 0.6)) {
          mapping.finishTime = c;
          sources.finishTime = 'sample';
          usedCols.add(c);
          break;
        }
      }
    }

    if (mapping.eventDate < 0) {
      for (let c = 0; c < colCount; c++) {
        if (usedCols.has(c)) continue;
        const vals = colRawSamples(c);
        if (!vals.length) continue;
        const dateHits = vals.filter((v) => {
          if (typeof v === 'number' && v >= 35000 && v <= 55000) return true;
          const str = String(v).trim();
          return /^\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}/.test(str) || /^\d{3}[\/\-]\d{1,2}[\/\-]\d{1,2}$/.test(str);
        }).length;
        if (dateHits >= Math.ceil(vals.length * 0.6)) {
          mapping.eventDate = c;
          sources.eventDate = 'sample';
          usedCols.add(c);
          break;
        }
      }
    }

    if (mapping.name < 0) {
      for (let c = 0; c < colCount - 1; c++) {
        if (usedCols.has(c) || usedCols.has(c + 1)) continue;
        if (isAdjacentSplitZhNameSamples(sampleRows, c, c + 1)) {
          mapping.name = c;
          mapping.nameFirst = c + 1;
          sources.name = 'merged_sample';
          usedCols.add(c);
          usedCols.add(c + 1);
          break;
        }
      }
    }

    return { mapping, sources, samplesByCol, colCount };
  }

  function buildMemberNameIdIndex(members = []) {
    const idx = new Map();
    (members || []).forEach((m) => {
      const nm = String(m?.name || '').trim();
      const id = String(m?.idCard || '').trim().toUpperCase();
      if (!nm || !id) return;
      if (!idx.has(nm)) idx.set(nm, new Set());
      idx.get(nm).add(id);
    });
    return idx;
  }

  function buildExistingHistoryDupIndex(existingHistory = []) {
    const byName = new Set();
    const byBib = new Set();
    (existingHistory || []).forEach((h) => {
      const d = normalizeExcelDate(h?.eventDate) || String(h?.eventDate || '').trim().slice(0, 10);
      const ev = String(h?.eventName || '').trim().toLowerCase();
      const nm = String(h?.name || '').trim().toLowerCase();
      const bib = String(h?.bibNumber || '').trim().toUpperCase();
      if (d && ev && nm) byName.add(`${d}|${ev}|${nm}`);
      if (d && ev && bib) byBib.add(`${d}|${ev}|${bib}`);
    });
    return { byName, byBib };
  }

  function revalidateHistoryImportRow(item, { memberNameIndex = null, existingDupIndex = null } = {}) {
    const errors = [];
    const warnings = [];

    item.eventDate = normalizeExcelDate(item.eventDate);
    item.eventName = String(item.eventName || '').trim();
    item.categoryName = String(item.categoryName || '').trim();
    item.bibNumber = String(item.bibNumber || '').trim().toUpperCase();
    item.name = String(item.name || '').trim();
    item.idCard = String(item.idCard || '').trim().toUpperCase();
    item.finishTime = normalizeFinishTime(item.finishTime) || String(item.finishTime || '').trim();

    let distNum = Number(String(item.distanceKm ?? '').replace(/[^\d.]/g, ''));
    if (!isFinite(distNum) || distNum <= 0) {
      distNum = inferDistanceKmFromCategory(item.categoryName, 0);
    }
    item.distanceKm = isFinite(distNum) && distNum > 0 ? Number(distNum.toFixed(3)) : 0;
    item.lapCount = Math.max(0, Number(String(item.lapCount ?? '').replace(/[^\d]/g, '')) || 0);
    item.overallRank = Math.max(0, Number(String(item.overallRank ?? '').replace(/[^\d]/g, '')) || 0);
    item.catRank = Math.max(0, Number(String(item.catRank ?? '').replace(/[^\d]/g, '')) || 0);
    item.status = normalizeHistoryStatusSmart(item.status, item.finishTime);
    item.isWarrior800 = parseHistoryWarrior800Flag(item.isWarrior800);
    item.remark = String(item.remark || '').trim();
    item.gender = normalizeGenderCode(item.gender) || '';
    const rawDob = String(item.birthday ?? '').trim();
    const normDob = rawDob ? normalizeExcelDate(rawDob) : '';
    item.birthday = /^\d{4}-\d{2}-\d{2}$/.test(normDob) ? normDob : rawDob;
    item.city = String(item.city || '').trim();
    item.nationality = String(item.nationality || '').trim().toUpperCase();

    if (!item.eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(item.eventDate)) {
      errors.push('活動日期須為 YYYY-MM-DD');
    }
    if (!item.eventName) errors.push('缺少活動名稱');
    if (!item.name) errors.push('缺少選手姓名');
    if (item.status === 'FINISH' && !isValidFinishTimeStr(item.finishTime)) {
      errors.push('完賽時間格式異常（應為 HH:mm:ss）');
    }

    if (!item.categoryName) warnings.push('未填組別（可略過）');
    if (!item.bibNumber) warnings.push('未填號碼布（寫入時自動編號）');
    if (rawDob && !/^\d{4}-\d{2}-\d{2}$/.test(normDob)) {
      warnings.push('出生日期格式異常（建議 YYYY-MM-DD，可略過）');
    }

    // 缺失身分證字號之智慧補救與警告（絕不阻擋寫入）
    if (!item.idCard) {
      if (item.idRecoveryState === 'ambiguous') {
        warnings.push('會員庫有多位同名跑者，請手動確認身分證或留空匯入');
      } else {
        warnings.push('缺少身分證字號（可手動補填，或留空直接匯入）');
      }
    } else {
      if (item.idRecoveryState === 'auto_matched') {
        warnings.push('已自動比對會員身分證，請確認');
      }
      if (!isValidIdCard10(item.idCard)) {
        warnings.push('身分證／證號非標準 10 碼，請確認');
      }
    }

    // 重複紀錄比對
    let isDuplicate = false;
    if (existingDupIndex && item.eventDate && item.eventName) {
      const evLow = item.eventName.toLowerCase();
      const nmKey = item.name ? `${item.eventDate}|${evLow}|${item.name.toLowerCase()}` : '';
      const bibKey = item.bibNumber ? `${item.eventDate}|${evLow}|${item.bibNumber}` : '';
      if ((nmKey && existingDupIndex.byName.has(nmKey)) || (bibKey && existingDupIndex.byBib.has(bibKey))) {
        isDuplicate = true;
        warnings.push('資料庫已有相同場次與選手紀錄（重複）');
      }
    }
    item.isDuplicate = isDuplicate;
    item.errors = errors;
    item.warnings = warnings;
    item.level = errors.length > 0 ? 'error' : (warnings.length > 0 ? 'warn' : 'ok');
    return item;
  }

  function validateAndBuildHistoryImportRows({ rawRows = [], mapping = {}, defaults = {}, members = [], existingHistory = [] } = {}) {
    const memberIdx = buildMemberNameIdIndex(members);
    const dupIdx = buildExistingHistoryDupIndex(existingHistory);
    const defDate = normalizeExcelDate(defaults.eventDate || '');
    const defEvent = String(defaults.eventName || '').trim();
    const defCat = String(defaults.categoryName || '').trim();
    const defDist = Number(defaults.distanceKm || 0) || 0;

    const items = [];
    let lastDate = defDate;
    let lastEvent = defEvent;

    (rawRows || []).forEach((entry, idx) => {
      const cols = Array.isArray(entry) ? entry : (Array.isArray(entry?.cells) ? entry.cells : []);
      const sheetCatFallback = !Array.isArray(entry) ? String(entry?.sheetName || '').trim() : '';
      if (!cols.some((x) => String(x ?? '').trim() !== '')) return;

      const getRaw = (k) => {
        const ci = mapping[k];
        return (typeof ci === 'number' && ci >= 0 && cols[ci] !== undefined) ? cols[ci] : '';
      };
      const getStr = (k) => String(getRaw(k) ?? '').trim();

      let eventDate = normalizeExcelDate(getRaw('eventDate')) || defDate;
      let eventName = getStr('eventName') || defEvent;
      let categoryName = getStr('categoryName') || sheetCatFallback || defCat;
      const bibNumber = getStr('bibNumber').toUpperCase();
      const rawNameMain = getStr('name');
      const hasNameMerge = typeof mapping.nameFirst === 'number' && mapping.nameFirst >= 0 && mapping.nameFirst !== mapping.name;
      const rawNameFirst = hasNameMerge && cols[mapping.nameFirst] !== undefined ? String(cols[mapping.nameFirst] ?? '').trim() : '';
      const name = hasNameMerge ? mergeHistoryNameCells(rawNameMain, rawNameFirst) : rawNameMain;

      // 過濾疑似純頁尾合計列（無姓名、無號碼布、無時間）
      const rawTime = getRaw('finishTime');
      if (!name && !bibNumber && String(rawTime ?? '').trim() === '') return;

      if (!eventDate && lastDate) eventDate = lastDate;
      if (!eventName && lastEvent) eventName = lastEvent;
      if (eventDate && /^\d{4}-\d{2}-\d{2}$/.test(eventDate)) lastDate = eventDate;
      if (eventName) lastEvent = eventName;

      let idCard = getStr('idCard').toUpperCase();
      let idRecoveryState = idCard ? 'provided' : 'missing';
      if (!idCard && name && memberIdx.has(name)) {
        const matchedSet = memberIdx.get(name);
        if (matchedSet.size === 1) {
          idCard = [...matchedSet][0];
          idRecoveryState = 'auto_matched';
        } else if (matchedSet.size > 1) {
          idRecoveryState = 'ambiguous';
        }
      }

      const finishTime = normalizeFinishTime(rawTime) || getStr('finishTime');
      const rawDist = Number(String(getStr('distanceKm')).replace(/[^\d.]/g, '')) || 0;
      const distanceKm = rawDist > 0 ? Number(rawDist.toFixed(3)) : inferDistanceKmFromCategory(categoryName, defDist);

      const rawW800 = getRaw('isWarrior800');
      const remarkStr = getStr('remark');
      const isW800Flag = parseHistoryWarrior800Flag(rawW800) ||
        isEventNameWarrior800(eventName) ||
        /八百壯士|800壯士/i.test(`${categoryName} ${remarkStr}`);
      const rawDobVal = getRaw('birthday');
      const normDobVal = String(rawDobVal ?? '').trim() ? (normalizeExcelDate(rawDobVal) || String(rawDobVal).trim()) : '';

      const item = {
        _uid: `WIZ-${Date.now()}-${idx}`,
        _srcRow: idx + 1,
        _sheetName: sheetCatFallback,
        eventDate,
        eventName,
        categoryName,
        bibNumber,
        name,
        idCard,
        idRecoveryState,
        finishTime,
        distanceKm,
        lapCount: Number(String(getStr('lapCount')).replace(/[^\d]/g, '')) || 0,
        overallRank: Number(String(getStr('overallRank')).replace(/[^\d]/g, '')) || 0,
        catRank: Number(String(getStr('catRank')).replace(/[^\d]/g, '')) || 0,
        status: normalizeHistoryStatusSmart(getStr('status'), finishTime),
        isWarrior800: isW800Flag,
        remark: remarkStr,
        gender: normalizeGenderCode(getStr('gender')) || '',
        birthday: normDobVal,
        city: getStr('city'),
        nationality: getStr('nationality').toUpperCase()
      };

      revalidateHistoryImportRow(item, { memberNameIndex: memberIdx, existingDupIndex: dupIdx });
      items.push(item);
    });

    return {
      items,
      summary: summarizeHistoryImportItems(items),
      memberNameIndex: memberIdx,
      existingDupIndex: dupIdx
    };
  }

  function summarizeHistoryImportItems(items = []) {
    let ok = 0, warn = 0, error = 0, dup = 0;
    (items || []).forEach((it) => {
      if (it.level === 'error') error++;
      else if (it.level === 'warn') warn++;
      else ok++;
      if (it.isDuplicate) dup++;
    });
    return { total: (items || []).length, ok, warn, error, dup };
  }

  async function finalizeHistoryImportRows(items = [], { skipDuplicates = true, markWarrior800 = false } = {}) {
    const out = [];
    const now = Date.now();
    for (let i = 0; i < (items || []).length; i++) {
      const it = items[i];
      if (!it || it.level === 'error') continue;
      if (skipDuplicates && it.isDuplicate) continue;
      const idRaw = String(it.idCard || '').trim().toUpperCase();
      const idCardHash = idRaw ? await sha256Hex(idRaw) : '';
      const statusNorm = isFinishedStatus(it.status) ? 'FINISH' : String(it.status || 'DNF').toUpperCase();
      const bib = String(it.bibNumber || '').trim().toUpperCase() || `H${String(i + 1).padStart(3, '0')}`;
      const isWarrior800 = Boolean(
        markWarrior800 ||
        parseHistoryWarrior800Flag(it.isWarrior800) ||
        isEventNameWarrior800(it.eventName) ||
        /八百壯士|800壯士/i.test(`${it.categoryName || ''} ${it.remark || ''}`)
      );
      const normDob = normalizeExcelDate(it.birthday);
      const birthdayOut = /^\d{4}-\d{2}-\d{2}$/.test(normDob) ? normDob : '';
      out.push({
        historyId: `HIS-${now}-${i}-${Math.floor(Math.random() * 900 + 100)}`,
        eventDate: normalizeExcelDate(it.eventDate) || String(it.eventDate || '').slice(0, 10),
        eventName: String(it.eventName || '').trim(),
        categoryName: String(it.categoryName || '').trim() || '一般組',
        bibNumber: bib,
        name: String(it.name || '').trim(),
        idCardHash,
        finishTime: statusNorm === 'FINISH' ? (normalizeFinishTime(it.finishTime) || '--:--:--') : (normalizeFinishTime(it.finishTime) || '--:--:--'),
        distanceKm: Number(Number(it.distanceKm || 0).toFixed(3)),
        lapCount: Number(it.lapCount || 0) || 0,
        overallRank: Number(it.overallRank || 0) || 0,
        catRank: Number(it.catRank || 0) || 0,
        status: statusNorm,
        remark: String(it.remark || '').trim(),
        gender: normalizeGenderCode(it.gender) || inferGenderFromId(idRaw) || '',
        birthday: birthdayOut,
        city: String(it.city || '').trim(),
        nationality: String(it.nationality || '').trim().toUpperCase() || 'TWN',
        isWarrior800
      });
    }
    return out;
  }

  function filterHistoryResults(historyResults = [], filter = {}) {
    const year = filter?.year ?? 'all';
    const eventName = filter?.eventName ?? 'all';
    const onlyW800 = Boolean(filter?.onlyW800);
    const q = String(filter?.q || '').trim().toUpperCase();

    return (historyResults || []).filter((h) => {
      if (!h) return false;
      const dStr = normalizeExcelDate(h.eventDate) || String(h.eventDate || '').slice(0, 10);
      const y = (dStr.match(/^(\d{4})/) || [])[1] || '';
      if (year !== 'all' && y !== year) return false;
      if (eventName !== 'all' && (h.eventName || '') !== eventName) return false;
      if (onlyW800 && !resolveHistoryWarrior800(h)) return false;
      if (q) {
        const hay = `${h.name || ''} ${h.bibNumber || ''} ${h.categoryName || ''} ${h.eventName || ''} ${h.remark || ''}`.toUpperCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const da = normalizeExcelDate(a.eventDate) || String(a.eventDate || '');
      const db = normalizeExcelDate(b.eventDate) || String(b.eventDate || '');
      if (db !== da) return db.localeCompare(da);
      const ea = String(a.eventName || '');
      const eb = String(b.eventName || '');
      if (ea !== eb) return ea.localeCompare(eb);
      const ca = String(a.categoryName || '');
      const cb = String(b.categoryName || '');
      if (ca !== cb) return ca.localeCompare(cb);
      const ra = Number(a.overallRank || 0) || 999999;
      const rb = Number(b.overallRank || 0) || 999999;
      if (ra !== rb) return ra - rb;
      return String(a.bibNumber || '').localeCompare(String(b.bibNumber || ''));
    });
  }

  async function buildHistoryQueryExportData({ filteredRows = [], filter = {}, members = [], participants = [], exportDateStr = '' } = {}) {
    const rows = Array.isArray(filteredRows) ? filteredRows : [];
    const todayStr = exportDateStr || getTodayDateStr();
    const compactDate = String(todayStr).replace(/[^\d]/g, '').slice(0, 8) || 'export';

    // 1. 建立跨表反查索引：
    //    - profileByIdHash：以 idCardHash 精準比對還原身分證與補齊個資（零誤配）
    //    - uniqueProfileByName：僅針對唯一同名者補完非敏感 DUV 欄位（絕不猜測身分證）
    const idProfileSource = new Map(); // idUpper -> profile
    const nameProfiles = new Map(); // normName -> { count, profile }
    const ingestRec = (rec) => {
      if (!rec) return;
      const idUpper = String(rec.idCard || '').trim().toUpperCase();
      const gender = normalizeGenderCode(rec.gender) || inferGenderFromId(idUpper) || '';
      const birthday = normalizeExcelDate(rec.birthday) || '';
      const city = String(rec.city || '').trim();
      const nationality = String(rec.nationality || '').trim().toUpperCase();

      if (idUpper) {
        const prev = idProfileSource.get(idUpper) || {};
        idProfileSource.set(idUpper, {
          idCard: idUpper,
          gender: gender || prev.gender || '',
          birthday: birthday || prev.birthday || '',
          city: city || prev.city || '',
          nationality: nationality || prev.nationality || ''
        });
      }
      const nk = String(rec.name || '').trim().replace(/[\s\u3000]+/g, '').toUpperCase();
      if (nk) {
        const entry = nameProfiles.get(nk);
        if (!entry) {
          nameProfiles.set(nk, {
            idSet: new Set(idUpper ? [idUpper] : []),
            profile: { gender, birthday, city, nationality }
          });
        } else {
          if (idUpper) entry.idSet.add(idUpper);
          entry.profile = {
            gender: gender || entry.profile.gender || '',
            birthday: birthday || entry.profile.birthday || '',
            city: city || entry.profile.city || '',
            nationality: nationality || entry.profile.nationality || ''
          };
        }
      }
    };
    (participants || []).forEach(ingestRec);
    (members || []).forEach(ingestRec);

    const profileByIdHash = new Map();
    for (const [idUpper, prof] of idProfileSource.entries()) {
      const hash = await sha256Hex(idUpper);
      if (hash) profileByIdHash.set(hash, prof);
    }

    // 2. 建構 18 欄完整明細列（與標準 18 欄匯入範本完全同欄序）
    let finishCnt = 0;
    let warriorCnt = 0;
    let totalDistanceKm = 0;
    const eventStatsMap = new Map();

    const detailRows = rows.map((h) => {
      const dStr = normalizeExcelDate(h.eventDate) || String(h.eventDate || '').slice(0, 10);
      const evName = String(h.eventName || '').trim();
      const catName = String(h.categoryName || '').trim();
      const bib = String(h.bibNumber || '').trim();
      const nm = String(h.name || '').trim();
      const hash = String(h.idCardHash || '').trim().toLowerCase();
      const hashProf = hash ? profileByIdHash.get(hash) : null;
      const nk = nm.replace(/[\s\u3000]+/g, '').toUpperCase();
      const nameEntry = nk ? nameProfiles.get(nk) : null;
      const safeNameProf = (nameEntry && nameEntry.idSet.size <= 1) ? nameEntry.profile : null;

      const idCard = hashProf ? hashProf.idCard : '';
      const finishTime = normalizeFinishTime(h.finishTime) || String(h.finishTime || '').trim();
      const distNum = Number(Number(h.distanceKm || 0).toFixed(3));
      const lapNum = Number(h.lapCount || 0) || 0;
      const ovRank = Number(h.overallRank || 0) || '';
      const ctRank = Number(h.catRank || 0) || '';
      const statusNorm = isFinishedStatus(h.status) ? 'FINISH' : String(h.status || 'DNF').trim().toUpperCase();
      const isW800 = resolveHistoryWarrior800(h);
      const gender = normalizeGenderCode(h.gender) || hashProf?.gender || safeNameProf?.gender || inferGenderFromId(idCard) || '';
      const birthday = normalizeExcelDate(h.birthday) || hashProf?.birthday || safeNameProf?.birthday || '';
      const city = String(h.city || '').trim() || hashProf?.city || safeNameProf?.city || '';
      const nationality = String(h.nationality || '').trim().toUpperCase() || hashProf?.nationality || safeNameProf?.nationality || '';

      if (isFinishedStatus(statusNorm)) {
        finishCnt++;
        if (isFinite(distNum) && distNum > 0) totalDistanceKm += distNum;
      }
      if (isW800) warriorCnt++;

      const evKey = `${dStr || '-'}::${evName || '未命名活動'}`;
      if (!eventStatsMap.has(evKey)) {
        eventStatsMap.set(evKey, { eventDate: dStr || '-', eventName: evName || '未命名活動', total: 0, finishCnt: 0, warriorCnt: 0, totalKm: 0 });
      }
      const evStat = eventStatsMap.get(evKey);
      evStat.total++;
      if (isFinishedStatus(statusNorm)) {
        evStat.finishCnt++;
        if (isFinite(distNum) && distNum > 0) evStat.totalKm += distNum;
      }
      if (isW800) evStat.warriorCnt++;

      return {
        活動日期: dStr,
        活動名稱: evName,
        組別: catName,
        參賽編號: bib,
        姓名: nm,
        身份證字號: idCard,
        完賽時間: finishTime,
        完賽里程km: isFinite(distNum) ? distNum : 0,
        圈數: lapNum,
        總名次: ovRank,
        組名次: ctRank,
        完賽狀態: statusNorm,
        八百壯士: isW800 ? '是' : '',
        備註: String(h.remark || '').trim(),
        性別: gender,
        出生日期: birthday,
        城市: city,
        國籍: nationality
      };
    });

    // 3. 建構工作表 2：查詢條件與統計摘要
    const yearLabel = (!filter?.year || filter.year === 'all') ? '全部年度' : `${filter.year} 年度`;
    const eventLabel = (!filter?.eventName || filter.eventName === 'all') ? '全部活動名稱' : String(filter.eventName);
    const w800Label = filter?.onlyW800 ? '是（僅顯示八百壯士）' : '否（全部紀錄）';
    const qLabel = String(filter?.q || '').trim() || '（未輸入）';
    const eventStats = [...eventStatsMap.values()].sort((a, b) => String(b.eventDate).localeCompare(String(a.eventDate)));

    const summaryRows = [
      { 項目: '匯出時間', 數值: todayStr, 說明: '僅限最高權限管理員匯出（含完整 18 欄明細）' },
      { 項目: '篩選年度', 數值: yearLabel, 說明: '' },
      { 項目: '篩選活動名稱', 數值: eventLabel, 說明: '' },
      { 項目: '僅顯示八百壯士', 數值: w800Label, 說明: '' },
      { 項目: '搜尋關鍵字', 數值: qLabel, 說明: '' },
      { 項目: '符合查詢總筆數', 數值: rows.length, 說明: `涵蓋 ${eventStats.length} 場歷年活動` },
      { 項目: '完賽筆數 (FINISH)', 數值: finishCnt, 說明: `未完賽／其他：${rows.length - finishCnt} 筆` },
      { 項目: '八百壯士筆數', 數值: warriorCnt, 說明: '' },
      { 項目: '累計完賽總里程 (km)', 數值: Number(totalDistanceKm.toFixed(3)), 說明: '僅累計完賽狀態紀錄' },
      { 項目: '', 數值: '', 說明: '' },
      { 項目: '【分場次統計小計】', 數值: '總筆數 / 完賽 / 八百壯士', 說明: '累計完賽里程 (km)' },
      ...eventStats.map((es) => ({
        項目: `${es.eventDate} ${es.eventName}`,
        數值: `${es.total} / ${es.finishCnt} / ${es.warriorCnt}`,
        說明: Number(es.totalKm.toFixed(3))
      }))
    ];

    // 4. 智慧檔名（自動移除檔名非法字元）
    const sanitizeSeg = (s) => String(s || '').trim().replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
    const nameParts = [
      'TUR_歷年成績查詢',
      (!filter?.year || filter.year === 'all') ? '全部年度' : `${sanitizeSeg(filter.year)}年度`
    ];
    if (filter?.eventName && filter.eventName !== 'all') nameParts.push(sanitizeSeg(filter.eventName));
    if (filter?.onlyW800) nameParts.push('八百壯士');
    if (String(filter?.q || '').trim()) nameParts.push(`關鍵字_${sanitizeSeg(filter.q)}`);
    nameParts.push(`${rows.length}筆`);
    nameParts.push(compactDate);

    const detailColWidths = [
      { wch: 12 }, { wch: 28 }, { wch: 14 }, { wch: 11 }, { wch: 12 }, { wch: 14 },
      { wch: 11 }, { wch: 12 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 10 },
      { wch: 10 }, { wch: 18 }, { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 8 }
    ];
    const summaryColWidths = [{ wch: 36 }, { wch: 24 }, { wch: 38 }];

    return {
      detailRows,
      summaryRows,
      detailColWidths,
      summaryColWidths,
      fileBaseName: nameParts.filter(Boolean).join('_'),
      stats: { total: rows.length, events: eventStats.length, finishCnt, warriorCnt, totalDistanceKm: Number(totalDistanceKm.toFixed(3)) }
    };
  }

  function parseExternalRosterRows({ rawRows = [], event, categories = [], existingParticipants = [] }) {
    const evCats = categories.filter((c) => c.eventId === event.eventId);
    const availCatNames = evCats.map((c) => c.name).filter(Boolean).join('、');
    const existById = new Map();
    const existBibs = new Map();
    existingParticipants.filter((p) => p.eventId === event.eventId && String(p.payStatus || '').toUpperCase() !== 'CANCELLED').forEach((p) => {
      if (p.idCard) existById.set(String(p.idCard).toUpperCase(), p);
      if (p.bibNumber) existBibs.set(String(p.bibNumber).toUpperCase(), p);
    });

    const cleanRows = rawRows
      .map((r) => (Array.isArray(r) ? r : []))
      .filter((r) => r.some((x) => String(x ?? '').trim() !== ''));
    if (!cleanRows.length) return { items: [], summary: { total: 0, ready: 0, dupUpdate: 0, invalid: 0 } };

    // 偵測第一列是否為表頭列，並自動建立嚴格一對一欄位索引對照
    const { colMap, headerHits } = matchImportHeaderColumns(cleanRows[0], EXTERNAL_IMPORT_SPEC);
    const hasHeader = headerHits >= 2;
    const dataRows = hasHeader ? cleanRows.slice(1) : cleanRows;
    if (!hasHeader) {
      EXTERNAL_IMPORT_SPEC.forEach((spec, idx) => { colMap[spec.key] = idx; });
    }

    const seenInBatch = new Map(); // idCard -> firstRowNum
    const seenBibInBatch = new Map(); // bib -> firstRowNum
    const items = dataRows.map((cols, idx) => {
      const rowNum = idx + (hasHeader ? 2 : 1);
      const getRaw = (k) => (colMap[k] !== undefined && cols[colMap[k]] !== undefined) ? cols[colMap[k]] : '';
      const get = (k) => String(getRaw(k) ?? '').trim();
      const name = get('name');
      const idCard = get('idCard').toUpperCase();
      const rawGender = get('gender').toUpperCase();
      let gender = rawGender;
      if (gender === '男' || gender === 'MALE') gender = 'M';
      else if (gender === '女' || gender === 'FEMALE') gender = 'F';
      const catRaw = get('category');
      const exactCat = catRaw
        ? evCats.find((c) =>
            String(c.name || '').trim().toUpperCase() === catRaw.toUpperCase() ||
            String(c.catId || '').trim().toUpperCase() === catRaw.toUpperCase()
          )
        : null;
      const bibNumber = get('bibNumber').toUpperCase();
      const nationality = (get('nationality') || 'TWN').toUpperCase().slice(0, 3);
      const rawBirthday = getRaw('birthday');
      const normBirthday = normalizeExcelDate(rawBirthday);
      const hasBirthdayInput = String(rawBirthday ?? '').trim() !== '';
      const birthday = /^\d{4}-\d{2}-\d{2}$/.test(normBirthday) ? normBirthday : (hasBirthdayInput ? String(rawBirthday) : '1990-01-01');
      const phone = get('phone');
      const email = get('email');
      const chipUid = get('chipUid').toUpperCase();
      const groupName = get('groupName') || '外部名單匯入';

      const errors = [];
      const warnings = [];
      // 1. 必填：姓名
      if (!name) errors.push('缺少必填「姓名」');
      else if (!isValidRunnerName(name)) errors.push(`姓名「${name}」格式不符（須 2~40 字且不可含數字）`);

      // 2. 必填：身分證字號＋格式檢查
      if (!idCard) errors.push('缺少必填「身分證/護照」');
      else if (nationality === 'TWN' && !isValidIdCard10(idCard)) errors.push(`身分證「${idCard}」格式錯誤（須為 10 碼英數字）`);

      // 3. 必填：性別
      if (!rawGender) errors.push('缺少必填「性別」（請填 M 或 F）');
      else if (gender !== 'M' && gender !== 'F') errors.push(`性別「${rawGender}」不符（請改為 M 或 F）`);

      // 4. 必填：組別名稱須精準對應本活動組別
      if (!catRaw) errors.push(`缺少必填「組別」（可用組別：${availCatNames || '尚未建立分組'}）`);
      else if (!exactCat) errors.push(`組別「${catRaw}」與本活動組別不符（請改為：${availCatNames || '尚未建立分組'}）`);

      // 5. 選填欄位格式防呆：生日、Email
      if (hasBirthdayInput && !/^\d{4}-\d{2}-\d{2}$/.test(normBirthday)) {
        errors.push(`生日「${String(rawBirthday)}」格式錯誤（請改為 YYYY-MM-DD）`);
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        errors.push(`Email「${email}」格式錯誤`);
      }

      // 6. 批內重複報名防呆
      if (idCard) {
        if (seenInBatch.has(idCard)) {
          errors.push(`批內重複報名（與第 #${seenInBatch.get(idCard)} 列身分證相同，請移除重複列）`);
        } else {
          seenInBatch.set(idCard, rowNum);
        }
      }

      // 7. 與現有名單重複報名防呆（全批無誤模式：存在重複一律攔截，避免誤覆蓋或部分匯入）
      const existing = idCard ? existById.get(idCard) : null;
      if (existing) {
        errors.push(`與現有名單重複報名（系統已有 ${existing.name || idCard}／序號 ${existing.participantId}，請自匯入檔移除）`);
      }

      // 8. 號碼布衝突防呆
      if (bibNumber) {
        if (existBibs.has(bibNumber)) {
          errors.push(`號碼布「${bibNumber}」已被現有選手使用，請清空自動配號或改用他號`);
        } else if (seenBibInBatch.has(bibNumber)) {
          errors.push(`號碼布「${bibNumber}」與本批第 #${seenBibInBatch.get(bibNumber)} 列重複`);
        } else {
          seenBibInBatch.set(bibNumber, rowNum);
        }
      }

      const status = errors.length ? 'invalid' : 'ready';
      return {
        rowNum,
        status,
        errors,
        warnings,
        existingParticipantId: existing ? existing.participantId : '',
        data: {
          name, idCard, gender,
          catId: exactCat ? exactCat.catId : '',
          categoryName: exactCat ? exactCat.name : (catRaw || '-'),
          fee: Number(exactCat?.fee || 0),
          bibNumber,
          nationality, birthday, phone, email, chipUid, groupName,
          checkinStatus: 'pending',
          remark: '外部名單匯入'
        }
      };
    });

    return {
      hasHeader,
      items,
      summary: {
        total: items.length,
        ready: items.filter((x) => x.status === 'ready').length,
        dupUpdate: 0,
        invalid: items.filter((x) => x.status === 'invalid').length
      }
    };
  }

  /* --------------------------------------------------------------------------
   * 7. 動態完賽證書引擎（官方 6×6 橫/直式 + 自訂底圖拖曳 + 全自由開關）
   * -------------------------------------------------------------------------- */
  const CERT_LAYOUTS = [
    { id: 'classic', name: '1. 經典榮耀' },
    { id: 'diagonal', name: '2. 極速斜切' },
    { id: 'minimal', name: '3. 超馬極簡' },
    { id: 'trail', name: '4. 山水越野' },
    { id: 'neon', name: '5. 夜間霓虹' },
    { id: 'podium', name: '6. 金獎頒獎台' }
  ];

  const CERT_PALETTES = [
    { id: 'tur-gold', name: '1. TUR 藍金底圖', bg1: '#0f172a', bg2: '#1e293b', accent: '#f59e0b', accent2: '#38bdf8', text: '#ffffff', sub: '#cbd5e1' },
    { id: 'obsidian', name: '2. 冠軍黑金底圖', bg1: '#09090b', bg2: '#18181b', accent: '#eab308', accent2: '#fbbf24', text: '#fafafa', sub: '#a1a1aa' },
    { id: 'forest', name: '3. 越野森綠底圖', bg1: '#052e16', bg2: '#14532d', accent: '#4ade80', accent2: '#facc15', text: '#f0fdf4', sub: '#bbf7d0' },
    { id: 'lava', name: '4. 日出熔岩底圖', bg1: '#431407', bg2: '#7c2d12', accent: '#fb923c', accent2: '#fde047', text: '#fff7ed', sub: '#fed7aa' },
    { id: 'aurora', name: '5. 櫻花極光底圖', bg1: '#3b0764', bg2: '#831843', accent: '#f472b6', accent2: '#38bdf8', text: '#fdf2f8', sub: '#fbcfe8' },
    { id: 'royal', name: '6. 皇室白金底圖', bg1: '#f8fafc', bg2: '#e2e8f0', accent: '#0f172a', accent2: '#d97706', text: '#0f172a', sub: '#475569' }
  ];

  const CERT_FONTS = [
    { id: 'sans-modern', name: '1. ⚡ 現代競速黑體（推薦預設）', family: '"Noto Sans TC", "Microsoft JhengHei", sans-serif', numFamily: '"Oswald", "Bahnschrift Condensed", "Noto Sans TC", sans-serif' },
    { id: 'serif-classic', name: '2. 🏛️ 典雅榮耀明體（推薦）', family: '"Noto Serif TC", "PMingLiU", "MingLiU", Georgia, serif', numFamily: '"Noto Serif TC", Georgia, "PMingLiU", serif' },
    { id: 'kai-calligraphy', name: '3. 🖌️ 國風榮耀楷體（推薦）', family: '"DFKai-SB", "BiauKai", "標楷體", "Kaiti TC", serif', numFamily: 'Georgia, "DFKai-SB", "Noto Serif TC", serif' },
    { id: 'rounded-sport', name: '4. 動感圓體', family: '"Zen Maru Gothic", "Microsoft JhengHei UI", "Hiragino Maru Gothic ProN", sans-serif', numFamily: '"Zen Maru Gothic", sans-serif' },
    { id: 'condensed-race', name: '5. 競速窄體', family: '"Oswald", "Arial Narrow", "Microsoft JhengHei", sans-serif', numFamily: '"Oswald", "Arial Narrow", sans-serif' },
    { id: 'mono-tech', name: '6. 數位計時體', family: '"JetBrains Mono", Consolas, "Courier New", "Microsoft JhengHei", monospace', numFamily: '"JetBrains Mono", Consolas, monospace' }
  ];

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCoverImage(ctx, img, x, y, w, h) {
    const scale = Math.max(w / img.width, h / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function drawCustomBgImage(ctx, img, w, h, fitMode = 'cover', fallbackBg = '#ffffff') {
    if (!img || !img.width || !img.height) return;
    if (fitMode === 'stretch') {
      ctx.drawImage(img, 0, 0, w, h);
      return;
    }
    if (fitMode === 'contain') {
      ctx.save();
      ctx.fillStyle = fallbackBg || '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      const scale = Math.min(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      return;
    }
    drawCoverImage(ctx, img, 0, 0, w, h);
  }

  function drawBuiltinCertBackground(ctx, W, H, pal, layoutId, isPortrait) {
    const cx = W / 2;
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, pal.bg1);
    grad.addColorStop(1, pal.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 細緻底圖裝飾線條
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = 0.06;
    ctx.lineWidth = 2;
    for (let x = -H; x < W + H; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    if (layoutId === 'classic') {
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 10; ctx.strokeRect(40, 40, W - 80, H - 80);
      ctx.lineWidth = 2; ctx.strokeRect(58, 58, W - 116, H - 116);
    } else if (layoutId === 'diagonal') {
      ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.16;
      ctx.beginPath(); ctx.moveTo(W * 0.56, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(W * 0.36, H); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillRect(0, 0, 24, H);
    } else if (layoutId === 'minimal') {
      ctx.fillStyle = pal.accent; ctx.fillRect(cx - 100, 62, 200, 8); ctx.fillRect(90, H - 60, W - 180, 3);
    } else if (layoutId === 'trail') {
      ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.15;
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.72); ctx.lineTo(W * 0.25, H * 0.54);
      ctx.lineTo(W * 0.5, H * 0.74); ctx.lineTo(W * 0.75, H * 0.46); ctx.lineTo(W, H * 0.62); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    } else if (layoutId === 'neon') {
      ctx.shadowColor = pal.accent2; ctx.shadowBlur = 24;
      ctx.strokeStyle = pal.accent2; ctx.lineWidth = 6; ctx.strokeRect(46, 46, W - 92, H - 92);
      ctx.shadowBlur = 0;
    } else if (layoutId === 'podium') {
      const podiumH = isPortrait ? 268 : 254;
      ctx.fillStyle = pal.accent; ctx.fillRect(0, 0, W, podiumH);
      ctx.fillStyle = pal.accent2; ctx.fillRect(0, podiumH, W, 10);
    }
    ctx.restore();
  }

  function renderCertificateBackgroundOnlyCanvas(canvas, configInput, userOpts = {}) {
    const cfg = { ...defaultCertConfig(), ...(configInput || {}) };
    const isPortrait = cfg.orientation === 'portrait';
    const W = isPortrait ? 1131 : 1600;
    const H = isPortrait ? 1600 : 1131;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const ctx = canvas.getContext('2d');
    const pal = CERT_PALETTES.find((p) => p.id === cfg.paletteId) || CERT_PALETTES[0];
    ctx.clearRect(0, 0, W, H);
    if (userOpts.customBgImg) {
      drawCustomBgImage(ctx, userOpts.customBgImg, W, H, cfg.customBgFit || 'cover', '#ffffff');
      const ov = Math.max(0, Math.min(0.6, Number(cfg.customBgOverlayOpacity || 0)));
      if (ov > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(15, 23, 42, ${ov})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    } else {
      drawBuiltinCertBackground(ctx, W, H, pal, cfg.layoutId, isPortrait);
    }
    return { width: W, height: H, isCustomBg: Boolean(userOpts.customBgImg) };
  }

  function resolveRunnerPhotoBox(W, H, isPortrait, userOpts = {}) {
    const frameStyle = ['rounded', 'circle', 'polaroid'].includes(userOpts.photoFrame) ? userOpts.photoFrame : 'rounded';
    const rawAspect = ['3:4', '1:1', '4:3'].includes(userOpts.photoBoxAspect)
      ? userOpts.photoBoxAspect
      : (isPortrait ? '1:1' : '3:4');
    const aspect = frameStyle === 'circle' ? '1:1' : rawAspect;
    const scale = Math.max(0.55, Math.min(1.55, Number(userOpts.photoBoxScale || 1)));
    const baseDims = isPortrait
      ? ({ '3:4': [330, 440], '1:1': [370, 370], '4:3': [440, 330] }[aspect])
      : ({ '3:4': [420, 560], '1:1': [450, 450], '4:3': [520, 390] }[aspect]);
    let w = Math.round(baseDims[0] * scale);
    let h = Math.round(baseDims[1] * scale);
    const maxW = W - 64;
    const maxH = H - (frameStyle === 'polaroid' ? 140 : 90);
    if (w > maxW || h > maxH) {
      const k = Math.min(maxW / w, maxH / h);
      w = Math.max(120, Math.round(w * k));
      h = Math.max(120, Math.round(h * k));
    }
    const defNormX = isPortrait ? 0.50 : 0.80;
    const defNormY = isPortrait ? 0.28 : 0.46;
    const rawNormX = (userOpts.photoBoxX !== undefined && userOpts.photoBoxX !== null && isFinite(Number(userOpts.photoBoxX)))
      ? Number(userOpts.photoBoxX)
      : defNormX;
    const rawNormY = (userOpts.photoBoxY !== undefined && userOpts.photoBoxY !== null && isFinite(Number(userOpts.photoBoxY)))
      ? Number(userOpts.photoBoxY)
      : defNormY;
    const padX = frameStyle === 'polaroid' ? 32 : 24;
    const padTop = frameStyle === 'polaroid' ? 32 : 24;
    const padBot = frameStyle === 'polaroid' ? 88 : 24;
    let x = Math.round(W * rawNormX - w / 2);
    let y = Math.round(H * rawNormY - h / 2);
    x = Math.max(padX, Math.min(W - w - padX, x));
    y = Math.max(padTop, Math.min(H - h - padBot, y));
    return {
      x,
      y,
      w,
      h,
      cx: x + w / 2,
      cy: y + h / 2,
      normX: Number(((x + w / 2) / W).toFixed(4)),
      normY: Number(((y + h / 2) / H).toFixed(4)),
      scale,
      aspect
    };
  }

  function drawRotatedCoverPhoto(ctx, img, box, zoom = 1, offsetX = 0, offsetY = 0, rotateDeg = 0) {
    if (!img || !img.width || !img.height) return;
    const rot = (((Number(rotateDeg) || 0) % 360) + 360) % 360;
    const iw = img.width;
    const ih = img.height;
    const swapped = (rot === 90 || rot === 270);
    const effW = swapped ? ih : iw;
    const effH = swapped ? iw : ih;
    const z = Math.max(0.5, Math.min(3.5, Number(zoom || 1)));
    const scale = Math.max(box.w / effW, box.h / effH) * z;
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.save();
    ctx.translate(box.x + box.w / 2 + (Number(offsetX) || 0), box.y + box.h / 2 + (Number(offsetY) || 0));
    if (rot) ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  function drawRunnerPhotoFrame(ctx, photoBox, pal, userOpts) {
    const frameStyle = ['rounded', 'circle', 'polaroid'].includes(userOpts.photoFrame) ? userOpts.photoFrame : 'rounded';
    const fontDef = CERT_FONTS.find((f) => f.id === userOpts._fontId) || CERT_FONTS[0];
    ctx.save();
    if (frameStyle === 'polaroid') {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.42)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#ffffff';
      roundRectPath(ctx, photoBox.x - 16, photoBox.y - 16, photoBox.w + 32, photoBox.h + 76, 10);
      ctx.fill();
      ctx.restore();
    }
    if (frameStyle === 'circle') {
      const rad = Math.min(photoBox.w, photoBox.h) / 2;
      ctx.beginPath();
      ctx.arc(photoBox.x + photoBox.w / 2, photoBox.y + photoBox.h / 2, rad, 0, Math.PI * 2);
      ctx.clip();
    } else {
      roundRectPath(ctx, photoBox.x, photoBox.y, photoBox.w, photoBox.h, frameStyle === 'polaroid' ? 4 : 22);
      ctx.clip();
    }

    if (userOpts.photoImg) {
      drawRotatedCoverPhoto(
        ctx,
        userOpts.photoImg,
        photoBox,
        userOpts.photoZoom || 1,
        userOpts.photoOffsetX || 0,
        userOpts.photoOffsetY || 0,
        userOpts.photoRotate || 0
      );
    } else {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(photoBox.x, photoBox.y, photoBox.w, photoBox.h);
      ctx.fillStyle = '#f8fafc';
      ctx.font = `bold ${Math.max(18, Math.min(26, Math.round(photoBox.w * 0.062)))}px "Noto Sans TC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('📸 個人完賽照片區', photoBox.x + photoBox.w / 2, photoBox.y + photoBox.h / 2 - 14, photoBox.w - 24);
      ctx.fillStyle = '#fde68a';
      ctx.font = `600 ${Math.max(14, Math.min(18, Math.round(photoBox.w * 0.044)))}px "Noto Sans TC", sans-serif`;
      ctx.fillText('支援拖曳位置・縮放・旋轉', photoBox.x + photoBox.w / 2, photoBox.y + photoBox.h / 2 + 20, photoBox.w - 24);
    }
    ctx.restore();

    if (frameStyle === 'polaroid') {
      const cap = String(userOpts.polaroidCaption || '').trim();
      if (cap) {
        ctx.save();
        ctx.fillStyle = '#1e293b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `italic 700 ${Math.max(15, Math.min(22, Math.round(photoBox.w * 0.048)))}px ${fontDef.family}`;
        ctx.fillText(cap, photoBox.x + photoBox.w / 2, photoBox.y + photoBox.h + 30, photoBox.w + 8);
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 4;
      if (frameStyle === 'circle') {
        ctx.beginPath();
        ctx.arc(photoBox.x + photoBox.w / 2, photoBox.y + photoBox.h / 2, Math.min(photoBox.w, photoBox.h) / 2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        roundRectPath(ctx, photoBox.x, photoBox.y, photoBox.w, photoBox.h, 22);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 編輯預覽輔助框（僅預覽顯示；匯出 PNG / PDF 時 showPhotoGuide=false 自動隱藏）
    if (userOpts.showPhotoGuide) {
      const isBoxDrag = userOpts.photoDragTarget === 'box';
      ctx.save();
      ctx.strokeStyle = isBoxDrag ? '#38bdf8' : '#fbbf24';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      const gx = frameStyle === 'polaroid' ? photoBox.x - 18 : photoBox.x - 4;
      const gy = frameStyle === 'polaroid' ? photoBox.y - 18 : photoBox.y - 4;
      const gw = frameStyle === 'polaroid' ? photoBox.w + 36 : photoBox.w + 8;
      const gh = frameStyle === 'polaroid' ? photoBox.h + 80 : photoBox.h + 8;
      ctx.strokeRect(gx, gy, gw, gh);
      ctx.setLineDash([]);
      const badgeTxt = isBoxDrag
        ? `✋ 拖曳相框位置 (${Math.round((photoBox.x + photoBox.w / 2) / (userOpts._canvasW || 1600) * 100)}%, ${Math.round((photoBox.y + photoBox.h / 2) / (userOpts._canvasH || 1131) * 100)}%)`
        : '🔍 拖曳調整框內照片';
      ctx.font = '700 17px "Noto Sans TC", sans-serif';
      const bw = ctx.measureText(badgeTxt).width + 20;
      const bx = Math.max(8, Math.min((userOpts._canvasW || 1600) - bw - 8, gx));
      const by = Math.max(8, gy - 32);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      roundRectPath(ctx, bx, by, bw, 26, 6);
      ctx.fill();
      ctx.fillStyle = isBoxDrag ? '#38bdf8' : '#fde047';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeTxt, bx + 10, by + 13);
      ctx.restore();
    }
  }

  function renderCertificateCanvas(canvas, row, configInput, userOpts = {}) {
    const cfg = { ...defaultCertConfig(), ...(configInput || {}) };
    const isPortrait = cfg.orientation === 'portrait';
    const isCustomRunner = (userOpts.certMode || cfg.certMode) === 'custom_runner';
    const W = isPortrait ? 1131 : 1600;
    const H = isPortrait ? 1600 : 1131;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }

    const ctx = canvas.getContext('2d');
    const pal = CERT_PALETTES.find((p) => p.id === cfg.paletteId) || CERT_PALETTES[0];
    const fontDef = CERT_FONTS.find((f) => f.id === cfg.fontId) || CERT_FONTS[0];
    const FF = fontDef.family;
    const NF = fontDef.numFamily;

    const ev = row?.event || { nameZh: 'TUR 台灣超級馬拉松挑戰賽', nameEn: 'TUR Taiwan Ultra Marathon', raceStart: '2026-11-26', organizerZh: 'TUR 台灣超級跑者' };
    const p = row?.participant || { name: '示範選手', bibNumber: 'A001', nationality: 'TWN', gender: 'M' };
    const cat = row?.category || { name: '50K 超馬組', distanceKm: 50 };
    const directorName = String(cfg.raceDirectorName ?? ev.raceDirectorName ?? '').trim();
    const cx = W / 2;

    const isImportedHistory = Boolean(
      row?.isHistoryImport ||
      row?.source === 'history' ||
      String(ev?.eventId || '').startsWith('HIS-EV-')
    );
    const chipCfg = getMergedChipSplitsConfig(cfg);
    const sealCfg = getMergedOfficialSealConfig(cfg);

    // 篩選有效晶片分段明細（歷年匯入或無有效分段紀錄時回傳空陣列 → 嚴格完全隱藏）
    const getVisibleChipSplits = () => {
      if (isImportedHistory) return [];
      const rawSplits = Array.isArray(row?.splitDetails) ? row.splitDetails : [];
      if (!rawSplits.length) return [];
      const excl = new Set((chipCfg.excludedStations || []).map((x) => String(x || '').toUpperCase()));
      return rawSplits.filter((sp) => {
        if (!sp) return false;
        const code = String(sp.code || sp.stationCode || '').toUpperCase();
        if (code && excl.has(code)) return false;
        return Boolean(sp.time || (sp.cumSec !== null && sp.cumSec !== undefined));
      });
    };

    // 繪製彈性「晶片分段時間」元件（支援 compact / table / plain 三種格式；無資料自動完全隱藏）
    const drawChipSplitsBlock = ({ xPx, yPx, maxW, fontSize, color, align, format, isCustomBg, anchorTop = false }) => {
      const splits = getVisibleChipSplits();
      if (!splits.length) return null;
      const fmt = ['compact', 'table', 'plain'].includes(format) ? format : 'compact';
      const fs = Math.max(12, Math.min(38, Number(fontSize || 21)));
      const textClr = color || (isCustomBg ? '#ffffff' : pal.text);
      const subClr = isCustomBg ? '#fde68a' : pal.accent2;
      const blockW = Math.max(240, Math.min(W - 80, maxW));
      const textAlign = ['left', 'center', 'right'].includes(align) ? align : 'center';
      const boxLeft = textAlign === 'left' ? xPx : (textAlign === 'right' ? xPx - blockW : xPx - blockW / 2);
      const safeLeft = Math.max(40, Math.min(W - blockW - 40, boxLeft));
      const textAnchorX = textAlign === 'left' ? safeLeft + 18 : (textAlign === 'right' ? safeLeft + blockW - 18 : safeLeft + blockW / 2);

      const getSplitLabel = (sp) => {
        const nm = String(sp.name || sp.stationName || '').trim();
        const cd = String(sp.code || sp.stationCode || '').trim();
        if (nm && cd && nm !== cd) return `${cd} ${nm}`;
        return cd || nm || 'CP';
      };
      const getSplitTime = (sp) => {
        if (sp.cumSec !== null && sp.cumSec !== undefined && isFinite(Number(sp.cumSec)) && Number(sp.cumSec) > 0) {
          return formatDuration(Number(sp.cumSec));
        }
        return normalizeFinishTime(sp.time) || String(sp.time || '--:--:--');
      };

      ctx.save();
      if (isCustomBg) {
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 8;
      }

      let boxTop = yPx;
      let boxH = 60;

      if (fmt === 'compact' || fmt === 'plain') {
        const itemsTxt = splits.map((sp) => `${getSplitLabel(sp)} ${getSplitTime(sp)}`);
        ctx.font = `700 ${Math.round(fs)}px ${NF}`;
        const lines = [];
        let curLine = '';
        const availW = blockW - 36;
        itemsTxt.forEach((seg) => {
          const next = curLine ? `${curLine}  ｜  ${seg}` : seg;
          if (curLine && ctx.measureText(next).width > availW) {
            lines.push(curLine);
            curLine = seg;
          } else {
            curLine = next;
          }
        });
        if (curLine) lines.push(curLine);

        const lineStep = Math.round(fs * 1.48);
        const headerH = fmt === 'plain' ? 0 : Math.round(fs * 1.55);
        boxH = headerH + lines.length * lineStep + (fmt === 'plain' ? 16 : 24);
        boxTop = anchorTop ? yPx : Math.round(yPx - boxH / 2);

        if (fmt === 'compact') {
          ctx.fillStyle = isCustomBg
            ? 'rgba(15, 23, 42, 0.48)'
            : (pal.id === 'royal' ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.08)');
          roundRectPath(ctx, safeLeft, boxTop, blockW, boxH, 14);
          ctx.fill();
          ctx.strokeStyle = isCustomBg ? 'rgba(253,224,71,0.35)' : pal.accent;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1.5;
          roundRectPath(ctx, safeLeft, boxTop, blockW, boxH, 14);
          ctx.stroke();
          ctx.globalAlpha = 1;

          ctx.textAlign = textAlign;
          ctx.textBaseline = 'middle';
          ctx.fillStyle = subClr;
          ctx.font = `800 ${Math.max(13, Math.round(fs * 0.85))}px ${FF}`;
          ctx.fillText('CHIP SPLITS · 晶片分段時間', textAnchorX, boxTop + Math.round(headerH * 0.62), blockW - 32);
        }

        ctx.textAlign = textAlign;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = textClr;
        ctx.font = `700 ${Math.round(fs)}px ${NF}`;
        lines.forEach((ln, i) => {
          const ly = boxTop + headerH + 10 + Math.round(lineStep * (i + 0.45));
          ctx.fillText(ln, textAnchorX, ly, blockW - 32);
        });
      } else {
        // table: 多列明細表（站點／累積里程／通過時間）
        const maxRows = Math.min(splits.length, isPortrait ? 8 : 6);
        const showSplits = splits.slice(0, maxRows);
        const rowH = Math.round(fs * 1.58);
        const headH = Math.round(fs * 1.75);
        boxH = headH + showSplits.length * rowH + 16;
        boxTop = anchorTop ? yPx : Math.round(yPx - boxH / 2);

        ctx.fillStyle = isCustomBg
          ? 'rgba(15, 23, 42, 0.54)'
          : (pal.id === 'royal' ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.08)');
        roundRectPath(ctx, safeLeft, boxTop, blockW, boxH, 14);
        ctx.fill();

        const c1X = safeLeft + 22;
        const c2X = safeLeft + blockW * 0.48;
        const c3X = safeLeft + blockW - 22;
        const headY = boxTop + Math.round(headH * 0.56);

        ctx.textBaseline = 'middle';
        ctx.fillStyle = subClr;
        ctx.font = `800 ${Math.max(13, Math.round(fs * 0.86))}px ${FF}`;
        ctx.textAlign = 'left';
        ctx.fillText('計時站點', c1X, headY, blockW * 0.36);
        ctx.textAlign = 'center';
        ctx.fillText('累積里程 / 區段均速', c2X, headY, blockW * 0.32);
        ctx.textAlign = 'right';
        ctx.fillText('晶片分段時間', c3X, headY, blockW * 0.28);

        showSplits.forEach((sp, i) => {
          const ry = boxTop + headH + i * rowH;
          ctx.save();
          ctx.strokeStyle = isCustomBg ? 'rgba(255,255,255,0.2)' : (pal.id === 'royal' ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.14)');
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(safeLeft + 16, ry);
          ctx.lineTo(safeLeft + blockW - 16, ry);
          ctx.stroke();
          ctx.restore();

          const midY = ry + Math.round(rowH * 0.54);
          ctx.fillStyle = textClr;
          ctx.font = `700 ${Math.round(fs)}px ${NF}`;
          ctx.textAlign = 'left';
          ctx.fillText(getSplitLabel(sp), c1X, midY, blockW * 0.36);
          ctx.textAlign = 'center';
          const rawKm = sp.km !== undefined && sp.km !== null ? sp.km : sp.cumKm;
          const kmTxt = (rawKm !== undefined && rawKm !== null && Number(rawKm) > 0)
            ? `${formatDistanceKm(rawKm)} km${sp.segPace ? ` · ${sp.segPace}` : ''}`
            : (sp.segPace || sp.time || '-');
          ctx.fillText(kmTxt, c2X, midY, blockW * 0.34);
          ctx.textAlign = 'right';
          ctx.fillStyle = isCustomBg ? '#fde047' : pal.accent;
          ctx.font = `800 ${Math.round(fs)}px ${NF}`;
          ctx.fillText(getSplitTime(sp), c3X, midY, blockW * 0.28);
        });
      }

      ctx.restore();
      return {
        key: 'chipSplits',
        label: '晶片分段時間',
        x: safeLeft - 8,
        y: boxTop - 8,
        w: blockW + 16,
        h: boxH + 16,
        cx: safeLeft + blockW / 2,
        cy: boxTop + boxH / 2
      };
    };

    // 繪製高解析向量「官方認證章」元件（有承辦單位 → 5 種動態樣式；無承辦單位／歷年匯入 → 預設徽章絕不含承辦單位字樣）
    const drawOfficialSealLayer = ({ cxPx, cyPx, scale = 1, opacity = 1, radiusBase }) => {
      if (!sealCfg.enabled || cfg.showOfficialStamp === false) return null;
      if (!global.TurSeal || typeof global.TurSeal.drawOfficialCertSeal !== 'function') return null;
      const overrideOrg = String(sealCfg.organizerOverride || '').trim();
      const eventOrg = isImportedHistory ? '' : String(ev.organizerZh || ev.organizerEn || '').trim();
      const effectiveOrg = overrideOrg || eventOrg;
      const res = global.TurSeal.drawOfficialCertSeal(ctx, {
        cx: cxPx,
        cy: cyPx,
        radius: radiusBase || (isPortrait ? 78 : 82),
        scale: Number(scale || sealCfg.scale || 1),
        opacity: Number(opacity ?? sealCfg.opacity ?? 1),
        styleId: sealCfg.styleId || 'seal_royal_navy',
        organizerName: effectiveOrg,
        forceDefaultEmblem: !effectiveOrg
      });
      if (!res || !res.bounds) return null;
      return {
        key: 'officialSeal',
        label: '官方認證章',
        x: res.bounds.x - 8,
        y: res.bounds.y - 8,
        w: res.bounds.w + 16,
        h: res.bounds.h + 16,
        cx: cxPx,
        cy: cyPx
      };
    };

    // 共用頁尾繪製：新版去背 TUR 官方 LOGO 融合於下方置中 ＋ 最下列（比賽日期 / 主辦單位 / 賽事總監）平均置中對齊
    const drawBottomLogoAndFooter = (isCustomBg) => {
      const logoH = isPortrait ? 104 : 112;
      const logoW = Math.round(logoH * 3.02);
      const logoY = isPortrait ? (H - 266) : (H - 262);

      if (cfg.showOfficialStamp) {
        drawTurLogoBadge(ctx, Math.round(cx - logoW / 2), logoY, logoW, logoH, pal.accent, {
          lightBg: !isCustomBg && pal.id === 'royal'
        });
      }
      // 獨立高解析向量官方認證章（依 officialSealConfig 座標、縮放、透明度與 5 種風格繪製）
      drawOfficialSealLayer({
        cxPx: Math.round(W * sealCfg.x),
        cyPx: Math.round(H * sealCfg.y),
        scale: sealCfg.scale,
        opacity: sealCfg.opacity,
        radiusBase: isPortrait ? 78 : 82
      });

      const footerItems = [];
      if (cfg.showDate) {
        const effDateSrc = row?.effectiveStartStr || ev.raceStart;
        const dateStr = normalizeExcelDate(effDateSrc) || (effDateSrc || formatDateTime()).slice(0, 10);
        footerItems.push({ label: '比賽日期  DATE', value: dateStr, highlight: false });
      }
      footerItems.push({
        label: '主辦單位  ORGANIZER',
        value: ev.organizerZh || ev.organizerEn || 'TUR 台灣超級跑者',
        highlight: false
      });
      if (cfg.showRaceDirector !== false && directorName) {
        footerItems.push({
          label: '賽事總監  RACE DIRECTOR',
          value: directorName,
          highlight: true
        });
      }

      if (footerItems.length > 0) {
        const padX = isPortrait ? 84 : 100;
        const innerW = W - padX * 2;
        const dividerY = isPortrait ? (H - 152) : (H - 140);
        const labelY = isPortrait ? (H - 120) : (H - 110);
        const valY = isPortrait ? (H - 78) : (H - 70);

        ctx.save();
        ctx.strokeStyle = isCustomBg ? 'rgba(255,255,255,0.45)' : pal.accent;
        ctx.globalAlpha = isCustomBg ? 0.6 : 0.35;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(padX, dividerY);
        ctx.lineTo(W - padX, dividerY);
        ctx.stroke();

        const slotW = innerW / footerItems.length;
        ctx.textAlign = 'center';
        if (isCustomBg) {
          ctx.shadowColor = 'rgba(0,0,0,0.6)';
          ctx.shadowBlur = 8;
        }

        footerItems.forEach((it, idx) => {
          const itemCx = padX + slotW * (idx + 0.5);
          if (idx > 0) {
            ctx.save();
            ctx.strokeStyle = isCustomBg ? '#ffffff' : pal.sub;
            ctx.globalAlpha = 0.28;
            ctx.lineWidth = 1.5;
            const sepX = padX + slotW * idx;
            ctx.beginPath();
            ctx.moveTo(sepX, dividerY + 16);
            ctx.lineTo(sepX, H - 64);
            ctx.stroke();
            ctx.restore();
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = isCustomBg ? '#e2e8f0' : pal.sub;
          ctx.font = `700 ${isPortrait ? 20 : 21}px ${FF}`;
          ctx.fillText(it.label, itemCx, labelY, slotW - 24);

          ctx.fillStyle = it.highlight
            ? (isCustomBg ? '#fde047' : pal.accent)
            : (isCustomBg ? '#ffffff' : pal.text);
          ctx.font = `900 ${isPortrait ? 30 : 32}px ${FF}`;
          ctx.fillText(it.value, itemCx, valY, slotW - 24);
        });
        ctx.restore();
      }
    };

    ctx.clearRect(0, 0, W, H);
    canvas._runnerPhotoBox = null;

    const runnerPhotoMode = isCustomRunner
      ? (['frame', 'split', 'fullbg'].includes(userOpts.photoMode)
        ? userOpts.photoMode
        : (Boolean(userOpts.customBgImg || cfg.useFreeLayout) ? 'frame' : 'split'))
      : 'off';
    const quoteFontPx = ({ sm: 22, md: 28, lg: 35 }[userOpts.quoteSize] || 28);

    // 0. 選手「🌅 全版照片底圖」模式：照片鋪滿全畫布 ＋ 漸層遮罩保護 ＋ 4 區文字避讓排版
    if (isCustomRunner && runnerPhotoMode === 'fullbg') {
      canvas._customHitBoxes = [];
      const textPos = ['bottom', 'left', 'right', 'center'].includes(userOpts.fullBgTextPos) ? userOpts.fullBgTextPos : 'bottom';
      const themeKey = ['light', 'gold', 'dark'].includes(userOpts.fullBgTheme) ? userOpts.fullBgTheme : 'light';
      const ov = Math.max(0, Math.min(0.75, userOpts.fullBgOverlay !== undefined ? Number(userOpts.fullBgOverlay) : 0.36));
      const useCard = userOpts.fullBgCard !== false;

      // 0A. 底層全版個人照片（支援縮放、拖曳、90° 旋轉）
      if (userOpts.photoImg) {
        drawRotatedCoverPhoto(
          ctx,
          userOpts.photoImg,
          { x: 0, y: 0, w: W, h: H },
          userOpts.photoZoom || 1,
          userOpts.photoOffsetX || 0,
          userOpts.photoOffsetY || 0,
          userOpts.photoRotate || 0
        );
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, W, H);
        bgGrad.addColorStop(0, '#0f172a');
        bgGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${isPortrait ? 34 : 40}px ${FF}`;
        const phY = textPos === 'bottom' ? H * 0.30 : (textPos === 'center' ? H * 0.16 : H * 0.50);
        const phX = textPos === 'left' ? W * 0.72 : (textPos === 'right' ? W * 0.28 : cx);
        ctx.fillText('🌅 全版個人照片底圖區', phX, phY - 18, W * 0.6);
        ctx.fillStyle = '#fde68a';
        ctx.font = `600 ${isPortrait ? 22 : 24}px ${FF}`;
        ctx.fillText('請上傳完賽照片，可拖曳構圖、縮放並調整文字避讓區', phX, phY + 26, W * 0.68);
        ctx.restore();
      }

      // 0B. 方向性漸層遮罩（保護文字清晰同時不壓暗人像主體）
      const veilRgb = themeKey === 'dark' ? '255,255,255' : '15,23,42';
      if (ov > 0.01) {
        ctx.save();
        let grad;
        if (textPos === 'bottom') {
          grad = ctx.createLinearGradient(0, 0, 0, H);
          grad.addColorStop(0, `rgba(${veilRgb}, ${(ov * 0.32).toFixed(3)})`);
          grad.addColorStop(0.46, `rgba(${veilRgb}, ${(ov * 0.18).toFixed(3)})`);
          grad.addColorStop(0.68, `rgba(${veilRgb}, ${Math.min(0.86, ov + 0.18).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${veilRgb}, ${Math.min(0.92, ov + 0.30).toFixed(3)})`);
        } else if (textPos === 'left') {
          grad = ctx.createLinearGradient(0, 0, W, 0);
          grad.addColorStop(0, `rgba(${veilRgb}, ${Math.min(0.90, ov + 0.26).toFixed(3)})`);
          grad.addColorStop(0.46, `rgba(${veilRgb}, ${Math.min(0.82, ov + 0.14).toFixed(3)})`);
          grad.addColorStop(0.68, `rgba(${veilRgb}, ${(ov * 0.15).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${veilRgb}, 0)`);
        } else if (textPos === 'right') {
          grad = ctx.createLinearGradient(W, 0, 0, 0);
          grad.addColorStop(0, `rgba(${veilRgb}, ${Math.min(0.90, ov + 0.26).toFixed(3)})`);
          grad.addColorStop(0.46, `rgba(${veilRgb}, ${Math.min(0.82, ov + 0.14).toFixed(3)})`);
          grad.addColorStop(0.68, `rgba(${veilRgb}, ${(ov * 0.15).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${veilRgb}, 0)`);
        } else {
          grad = ctx.createLinearGradient(0, 0, W, H);
          grad.addColorStop(0, `rgba(${veilRgb}, ${ov.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${veilRgb}, ${Math.min(0.85, ov + 0.12).toFixed(3)})`);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      const th = themeKey === 'dark'
        ? { text: '#0f172a', accent: '#b45309', sub: '#334155', cardBg: 'rgba(255,255,255,0.80)', cardBorder: 'rgba(15,23,42,0.18)', innerCard: 'rgba(15,23,42,0.06)', shadow: 'rgba(255,255,255,0.65)', lightBg: true }
        : (themeKey === 'gold'
          ? { text: '#fef9c3', accent: '#f59e0b', sub: '#fde68a', cardBg: 'rgba(2,6,23,0.64)', cardBorder: 'rgba(250,204,21,0.48)', innerCard: 'rgba(250,204,21,0.12)', shadow: 'rgba(0,0,0,0.80)', lightBg: false }
          : { text: '#ffffff', accent: '#fbbf24', sub: '#e2e8f0', cardBg: 'rgba(15,23,42,0.56)', cardBorder: 'rgba(255,255,255,0.28)', innerCard: 'rgba(255,255,255,0.11)', shadow: 'rgba(0,0,0,0.72)', lightBg: false });

      const finishStrF = row?.finishTimeText || formatDuration(row?.elapsedSec);
      const dgF = row?.downgrade || getParticipantDowngrade(p);
      const isUnrankedF = Boolean(row?.isUnranked || row?.overallRank === '不計' || row?.catRank === '不計');
      const effDateF = row?.effectiveStartStr || ev.raceStart;
      const dateStrF = normalizeExcelDate(effDateF) || (effDateF || formatDateTime()).slice(0, 10);
      const certNoF = row?.certNo || `TUR-${dateStrF.slice(0, 4)}-${String(p.bibNumber || '001').replace(/[^A-Z0-9]/gi, '')}`;
      const metaF = [];
      if (cfg.showBib) metaF.push(`BIB ${p.bibNumber || '---'}`);
      if (cfg.showGender) metaF.push(p.gender === 'M' ? '男 (M)' : (p.gender === 'F' ? '女 (F)' : (p.gender || '-')));
      if (cfg.showCategory) metaF.push(cat.name);
      if (dgF.isDowngraded && dgF.fromCatName) metaF.push(`原 ${dgF.fromCatName} 降組`);
      if (cfg.enableWarrior800 && row?.isWarrior800) metaF.push('★ 八百壯士');

      const cardsF = [];
      if (cfg.showPrimaryResult) {
        cardsF.push(ev.raceType === 'lap_timed'
          ? { label: 'TOTAL DISTANCE 有效里程', val: `${formatDistanceKm(row?.totalDistanceKm || 0)} KM` }
          : { label: 'OFFICIAL TIME 完賽時間', val: finishStrF });
      }
      if (cfg.showSecondaryResult) {
        cardsF.push(ev.raceType === 'lap_timed'
          ? { label: 'LAPS / TIME 有效圈數', val: `${row?.lapCount || 0} 圈` }
          : { label: 'DISTANCE 完賽里程', val: `${formatDistanceKm(row?.totalDistanceKm ?? cat.distanceKm ?? 0)} KM` });
      }
      if (cfg.showOverallRank || cfg.showCatRank) {
        if (isUnrankedF) cardsF.push({ label: 'RANKING 名次', val: '—' });
        else {
          const rp = [];
          if (cfg.showOverallRank) rp.push(`總 #${row?.overallRank ?? '-'}`);
          if (cfg.showCatRank) rp.push(`組 #${row?.catRank ?? '-'}`);
          cardsF.push({ label: 'RANKING 名次', val: rp.join(' / ') });
        }
      }
      if (cfg.showPace) cardsF.push({ label: 'AVG PACE 均速', val: row?.avgPace || '--:--' });
      const quoteF = String(userOpts.quote || '').trim().slice(0, 40);
      const showQuoteF = Boolean(cfg.allowPublicPhotoQuote && quoteF);
      const footerLineF = [
        cfg.showDate ? `日期 ${dateStrF}` : '',
        `主辦 ${ev.organizerZh || ev.organizerEn || 'TUR 台灣超級跑者'}`,
        (cfg.showRaceDirector !== false && directorName) ? `總監 ${directorName}` : ''
      ].filter(Boolean).join('  ｜  ');

      // 依 textPos 決定面板邊界
      const panel = textPos === 'left'
        ? { x: 40, y: 40, w: Math.round(W * (isPortrait ? 0.56 : 0.44)), h: H - 80 }
        : (textPos === 'right'
          ? { x: W - Math.round(W * (isPortrait ? 0.56 : 0.44)) - 40, y: 40, w: Math.round(W * (isPortrait ? 0.56 : 0.44)), h: H - 80 }
          : (textPos === 'center'
            ? { x: Math.round(W * 0.08), y: Math.round(H * 0.09), w: Math.round(W * 0.84), h: Math.round(H * 0.82) }
            : { x: 44, y: Math.round(H * (isPortrait ? 0.56 : 0.52)), w: W - 88, h: Math.round(H * (isPortrait ? 0.41 : 0.44)) }));

      // 靠下橫幅模式：頂端顯示精簡賽事名稱條（不擋中段臉部）
      if (textPos === 'bottom') {
        ctx.save();
        ctx.shadowColor = th.shadow;
        ctx.shadowBlur = 12;
        ctx.textAlign = 'left';
        ctx.fillStyle = th.accent;
        ctx.font = `900 ${isPortrait ? 20 : 22}px ${FF}`;
        ctx.fillText('PERSONAL FINISHER CERTIFICATE · 個人客製化完賽證明', 48, 54, W - 260);
        if (cfg.showEventName) {
          ctx.fillStyle = th.text;
          ctx.font = `900 ${isPortrait ? 38 : 44}px ${FF}`;
          ctx.fillText(ev.nameZh || '', 48, isPortrait ? 102 : 104, W - 280);
        }
        if (cfg.showCertNo) {
          ctx.textAlign = 'right';
          ctx.fillStyle = th.sub;
          ctx.font = `700 18px ${NF}`;
          ctx.fillText(`證書字號：${certNoF}`, W - 48, 54);
        }
        ctx.restore();
      }

      // 繪製面板底卡（可切換開/關）
      if (useCard) {
        ctx.save();
        ctx.fillStyle = th.cardBg;
        roundRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 24);
        ctx.fill();
        ctx.strokeStyle = th.cardBorder;
        ctx.lineWidth = 2;
        roundRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 24);
        ctx.stroke();
        ctx.restore();
      }

      const pPad = isPortrait ? 28 : 34;
      const pCx = panel.x + panel.w / 2;
      const pInnerW = panel.w - pPad * 2;
      ctx.save();
      ctx.shadowColor = th.shadow;
      ctx.shadowBlur = useCard ? 4 : 14;
      ctx.textAlign = 'center';

      let cyPos = panel.y + pPad;
      if (textPos !== 'bottom') {
        ctx.fillStyle = th.accent;
        ctx.font = `900 ${isPortrait ? 20 : 22}px ${FF}`;
        cyPos += 22;
        ctx.fillText('FINISHER CERTIFICATE · 完賽證明', pCx, cyPos, pInnerW);
        if (cfg.showEventName) {
          cyPos += isPortrait ? 48 : 50;
          ctx.fillStyle = th.text;
          ctx.font = `900 ${textPos === 'center' ? (isPortrait ? 46 : 52) : (isPortrait ? 32 : 36)}px ${FF}`;
          ctx.fillText(ev.nameZh || '', pCx, cyPos, pInnerW);
        }
        if (cfg.showCertNo) {
          cyPos += 30;
          ctx.fillStyle = th.sub;
          ctx.font = `700 16px ${NF}`;
          ctx.fillText(`證書字號：${certNoF}`, pCx, cyPos, pInnerW);
        }
        cyPos += 22;
      }

      if (cfg.showRunnerName) {
        const nameFs = textPos === 'bottom'
          ? (isPortrait ? 64 : 74)
          : (textPos === 'center' ? (isPortrait ? 86 : 96) : (isPortrait ? 56 : 64));
        cyPos += Math.round(nameFs * 0.85);
        ctx.fillStyle = th.text;
        ctx.font = `900 ${nameFs}px ${FF}`;
        ctx.fillText(p.name || '-', pCx, cyPos, pInnerW);
      }

      if (metaF.length) {
        cyPos += textPos === 'bottom' ? 40 : 44;
        ctx.fillStyle = th.accent;
        ctx.font = `800 ${textPos === 'bottom' ? 24 : 22}px ${NF}`;
        ctx.fillText(metaF.join('  ·  '), pCx, cyPos, pInnerW);
      }

      if (cardsF.length) {
        cyPos += textPos === 'bottom' ? 22 : 28;
        const cCols = (textPos === 'bottom' || textPos === 'center') ? Math.min(4, cardsF.length) : Math.min(2, cardsF.length);
        const cGap = 14;
        const cW = (pInnerW - cGap * (cCols - 1)) / cCols;
        const cRows = Math.ceil(cardsF.length / cCols);
        const cH = textPos === 'bottom' ? (isPortrait ? 96 : 104) : (isPortrait ? 108 : 114);
        cardsF.forEach((c, idx) => {
          const col = idx % cCols;
          const r = Math.floor(idx / cCols);
          const x = panel.x + pPad + col * (cW + cGap);
          const y = cyPos + r * (cH + 12);
          ctx.save();
          ctx.shadowBlur = 0;
          ctx.fillStyle = th.innerCard;
          roundRectPath(ctx, x, y, cW, cH, 14);
          ctx.fill();
          ctx.strokeStyle = th.cardBorder;
          ctx.lineWidth = 1.5;
          roundRectPath(ctx, x, y, cW, cH, 14);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = th.sub;
          ctx.font = `700 ${cCols >= 3 ? 17 : 18}px ${FF}`;
          ctx.fillText(c.label, x + cW / 2, y + Math.round(cH * 0.30), cW - 14);
          ctx.fillStyle = th.accent;
          ctx.font = `900 ${cCols >= 3 ? 34 : 36}px ${NF}`;
          ctx.fillText(c.val, x + cW / 2, y + Math.round(cH * 0.74), cW - 14);
        });
        cyPos += cRows * cH + (cRows - 1) * 12;
      }

      if (showQuoteF) {
        cyPos += 36;
        ctx.fillStyle = th.text;
        ctx.font = `italic 700 ${Math.min(30, quoteFontPx)}px ${FF}`;
        ctx.fillText(`「${quoteF}」`, pCx, cyPos, pInnerW);
      }

      // 面板底部：官方 LOGO + 日期／主辦／總監
      const footBottomY = panel.y + panel.h - 24;
      if (cfg.showOfficialStamp) {
        const lgH = textPos === 'bottom' ? 54 : 68;
        const lgW = Math.round(lgH * 3.02);
        const lgY = Math.max(cyPos + 14, footBottomY - lgH - 34);
        if (lgY + lgH < footBottomY - 12) {
          drawTurLogoBadge(ctx, Math.round(pCx - lgW / 2), lgY, lgW, lgH, th.accent, { lightBg: th.lightBg });
        }
      }
      ctx.fillStyle = th.sub;
      ctx.font = `700 ${textPos === 'left' || textPos === 'right' ? 16 : 19}px ${FF}`;
      ctx.fillText(footerLineF, pCx, footBottomY, pInnerW);
      ctx.restore();

      // 官方認證章置於安全角落（不與文字衝突）
      const sealCornerX = textPos === 'right' ? 112 : (W - 112);
      const sealCornerY = textPos === 'bottom' ? 128 : (H - 118);
      drawOfficialSealLayer({
        cxPx: sealCornerX,
        cyPx: sealCornerY,
        scale: Math.min(1, Number(sealCfg.scale || 0.9)),
        opacity: sealCfg.opacity,
        radiusBase: 64
      });

      if (userOpts.showPhotoGuide) {
        ctx.save();
        const gTxt = '🔍 拖曳畫布調整全版背景照片構圖（下載時自動隱藏提示）';
        ctx.font = '700 17px "Noto Sans TC", sans-serif';
        const gw = ctx.measureText(gTxt).width + 24;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        roundRectPath(ctx, Math.round((W - gw) / 2), 14, gw, 30, 8);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gTxt, cx, 29);
        ctx.restore();
      }
      return [];
    }

    // 1. 自由拖曳排版 / 自訂上傳底圖模式（完整 15 項標準欄位 ＋ LOGO/主辦/總監，皆可開關並於畫布直接點選拖曳）
    const useDraggableEngine = Boolean(userOpts.customBgImg || cfg.useFreeLayout);
    if (useDraggableEngine) {
      if (userOpts.customBgImg) {
        drawCustomBgImage(ctx, userOpts.customBgImg, W, H, cfg.customBgFit || 'cover', '#ffffff');
        const ov = Math.max(0, Math.min(0.6, Number(cfg.customBgOverlayOpacity || 0)));
        if (ov > 0) {
          ctx.save();
          ctx.fillStyle = `rgba(15, 23, 42, ${ov})`;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }
      } else {
        drawBuiltinCertBackground(ctx, W, H, pal, cfg.layoutId, isPortrait);
      }
      const elems = getMergedCustomBgElements(cfg);
      const hitBoxes = [];

      const showRunnerCustomPhoto = isCustomRunner && (userOpts.photoImg || userOpts.showPhotoPlaceholder);
      const customRunnerPhotoBox = showRunnerCustomPhoto ? resolveRunnerPhotoBox(W, H, isPortrait, userOpts) : null;
      if (customRunnerPhotoBox) {
        canvas._runnerPhotoBox = customRunnerPhotoBox;
      }

      const finishStr = row?.finishTimeText || formatDuration(row?.elapsedSec);
      const primaryTxt = ev.raceType === 'lap_timed'
        ? `${formatDistanceKm(row?.totalDistanceKm || 0)} KM`
        : finishStr;
      const secondaryTxt = ev.raceType === 'lap_timed'
        ? `${row?.lapCount || 0} 圈 (${finishStr})`
        : `完賽里程 ${formatDistanceKm(row?.totalDistanceKm ?? cat.distanceKm ?? 0)} KM`;
      const genderTxt = p.gender === 'M' ? '男 (M)' : (p.gender === 'F' ? '女 (F)' : (p.gender || '-'));
      const effDateSrc = row?.effectiveStartStr || ev.raceStart;
      const dateVal = normalizeExcelDate(effDateSrc) || (effDateSrc || formatDateTime()).slice(0, 10);
      const certNoVal = row?.certNo || `TUR-${dateVal.slice(0, 4)}-${String(p.bibNumber || '001').replace(/[^A-Z0-9]/gi, '')}`;
      const chipVal = row?.chipTimeText || finishStr;
      const gunVal = row?.gunTimeText || finishStr;
      const dgCert = row?.downgrade || getParticipantDowngrade(p);
      const isUnrankedCert = Boolean(row?.isUnranked || row?.overallRank === '不計' || row?.catRank === '不計');
      const dgTag = dgCert.isDowngraded && dgCert.fromCatName
        ? `原 ${dgCert.fromCatName} 降組${isUnrankedCert ? '・不計名次' : ''}`
        : (isUnrankedCert ? '降組不計名次' : '');
      const baseRemarkVal = row?.remark || p.remark || (cfg.enableWarrior800 !== false && row?.isWarrior800 ? '★ 八百壯士 100K+ 完賽認證' : '');
      const remarkVal = dgTag && !String(baseRemarkVal).includes('降組')
        ? (baseRemarkVal ? `${baseRemarkVal}｜${dgTag}` : dgTag)
        : baseRemarkVal;

      const textValues = {
        eventName: { text: ev.nameZh || '', font: FF, weight: '900' },
        date: { text: `活動日期：${dateVal}`, font: FF, weight: '800' },
        runnerName: { text: p.name || '-', font: FF, weight: '900' },
        bib: { text: `號碼布 ${p.bibNumber || '---'}`, font: NF, weight: '800' },
        gender: { text: `性別：${genderTxt}`, font: FF, weight: '700' },
        category: { text: `${cat.name || ''}${dgTag ? ` (${dgTag})` : ''}${cfg.enableWarrior800 !== false && row?.isWarrior800 ? ' ★八百壯士' : ''}`, font: FF, weight: '800' },
        overallRank: { text: isUnrankedCert ? '總名次：降組不計' : `總名次 #${row?.overallRank ?? '-'}`, font: NF, weight: '800' },
        catRank: { text: isUnrankedCert ? '組名次：降組不計' : `組名次 #${row?.catRank ?? '-'}`, font: NF, weight: '800' },
        primaryResult: { text: primaryTxt, font: NF, weight: '900' },
        secondaryResult: { text: secondaryTxt, font: FF, weight: '800' },
        pace: { text: `均速 ${row?.avgPace || '--:--'}`, font: NF, weight: '700' },
        chipTime: { text: `晶片時間 ${chipVal}`, font: NF, weight: '700' },
        gunTime: { text: `大會時間 ${gunVal}`, font: NF, weight: '700' },
        certNo: { text: `證書字號：${certNoVal}`, font: NF, weight: '700' },
        remark: { text: remarkVal ? `備註：${remarkVal}` : '備註：完賽榮譽證明', font: FF, weight: '700' },
        organizer: { text: `主辦單位：${ev.organizerZh || 'TUR 台灣超級跑者'}`, font: FF, weight: '800' },
        director: { text: directorName ? `賽事總監：${directorName}` : '', font: FF, weight: '800' }
      };

      const selKey = userOpts.selectedElementKey || '';
      const selEl = selKey ? elems[selKey] : null;
      if (selEl && selEl.visible && Math.abs(Number(selEl.x) - 0.5) <= 0.012) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(cx, 24);
        ctx.lineTo(cx, H - 24);
        ctx.stroke();
        ctx.restore();
      }

      CERT_CUSTOM_ELEMENTS.forEach((meta) => {
        const el = elems[meta.key];
        if (!el || !el.visible) return;
        const px = W * Number(el.x ?? 0.5);
        const py = H * Number(el.y ?? 0.5);
        const sz = Math.max(meta.minSize, Math.min(meta.maxSize, Number(el.size || 32)));

        if (meta.isSeal) {
          if (!sealCfg.enabled) return;
          const sealCx = W * Number(el.x ?? sealCfg.x ?? 0.85);
          const sealCy = H * Number(el.y ?? sealCfg.y ?? 0.78);
          const sealRadius = Math.max(36, Math.min(180, Number(el.size || 84)));
          const hb = drawOfficialSealLayer({
            cxPx: sealCx,
            cyPx: sealCy,
            scale: sealCfg.scale,
            opacity: sealCfg.opacity,
            radiusBase: sealRadius
          });
          if (hb) hitBoxes.push(hb);
          return;
        }

        if (meta.isChipSplits) {
          if (!chipCfg.enabled) return;
          const hb = drawChipSplitsBlock({
            xPx: W * Number(el.x ?? chipCfg.x ?? 0.5),
            yPx: H * Number(el.y ?? chipCfg.y ?? 0.70),
            maxW: W * Number(chipCfg.widthPct || 0.80),
            fontSize: Number(chipCfg.fontSize || el.size || 21),
            color: chipCfg.color || el.color || '#ffffff',
            align: chipCfg.align || el.align || 'center',
            format: chipCfg.format || 'compact',
            isCustomBg: Boolean(userOpts.customBgImg),
            anchorTop: false
          });
          if (hb) hitBoxes.push(hb);
          return;
        }

        if (meta.isLogo) {
          const logoH = sz;
          const logoW = Math.round(logoH * 3.02);
          const lx = Math.round(px - logoW / 2);
          const ly = Math.round(py - logoH / 2);
          drawTurLogoBadge(ctx, lx, ly, logoW, logoH, el.color || pal.accent, {
            lightBg: userOpts.customBgImg ? (cfg.customBgTextShadow === false) : (pal.id === 'royal')
          });
          hitBoxes.push({ key: meta.key, label: meta.label, x: lx - 8, y: ly - 8, w: logoW + 16, h: logoH + 16, cx: px, cy: py });
          return;
        }

        const spec = textValues[meta.key];
        if (!spec || !spec.text) return;
        ctx.save();
        ctx.font = `${spec.weight} ${Math.round(sz)}px ${spec.font}`;
        ctx.textAlign = el.align || 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = el.color || '#ffffff';
        if (cfg.customBgTextShadow !== false) {
          ctx.shadowColor = 'rgba(0,0,0,0.52)';
          ctx.shadowBlur = 10;
        } else {
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
        }
        ctx.fillText(spec.text, px, py, W - 80);

        const tw = Math.min(W - 80, Math.max(80, ctx.measureText(spec.text).width));
        const th = Math.max(28, sz * 1.18);
        let bx = px - tw / 2;
        if (el.align === 'left') bx = px;
        else if (el.align === 'right') bx = px - tw;
        hitBoxes.push({ key: meta.key, label: meta.label, x: bx - 12, y: py - th / 2 - 6, w: tw + 24, h: th + 12, cx: px, cy: py });
        ctx.restore();
      });

      if (customRunnerPhotoBox) {
        const quoteTrim = String(userOpts.quote || '').trim().slice(0, 40);
        drawRunnerPhotoFrame(ctx, customRunnerPhotoBox, pal, {
          ...userOpts,
          _fontId: cfg.fontId,
          _canvasW: W,
          _canvasH: H,
          polaroidCaption: (userOpts.photoFrame === 'polaroid' && cfg.allowPublicPhotoQuote && quoteTrim) ? `「${quoteTrim}」` : ''
        });
      }

      if (isCustomRunner && cfg.allowPublicPhotoQuote && String(userOpts.quote || '').trim() && userOpts.photoFrame !== 'polaroid') {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fde68a';
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 8;
        ctx.font = `italic 700 ${quoteFontPx}px ${FF}`;
        ctx.fillText(`「${String(userOpts.quote).trim().slice(0, 40)}」`, cx, H * 0.74, W - 120);
        ctx.restore();
      }

      if (selKey) {
        const hb = hitBoxes.find((b) => b.key === selKey);
        if (hb && selEl) {
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.setLineDash([10, 6]);
          ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
          ctx.setLineDash([]);
          const tagTxt = `${hb.label} · X:${Math.round(selEl.x * 100)}% Y:${Math.round(selEl.y * 100)}% · ${Math.round(selEl.size)}px`;
          ctx.font = '700 18px "Noto Sans TC", sans-serif';
          const tagW = ctx.measureText(tagTxt).width + 20;
          const tagX = Math.max(12, Math.min(W - tagW - 12, hb.x));
          const tagY = Math.max(12, hb.y - 34);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          roundRectPath(ctx, tagX, tagY, tagW, 28, 6);
          ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(tagTxt, tagX + 10, tagY + 14);
          ctx.restore();
        }
      }

      canvas._customHitBoxes = hitBoxes;
      return hitBoxes;
    }

    canvas._customHitBoxes = [];

    // 2. 內建 6 種底圖（漸層＋質感紋理）與 6 種樣式（版型）
    drawBuiltinCertBackground(ctx, W, H, pal, cfg.layoutId, isPortrait);

    // 3. 置中標題與活動名稱（字體放大，留足上緣呼吸空間）
    const isPodium = cfg.layoutId === 'podium';
    const podiumH = isPortrait ? 268 : 254;
    const certKindStd = getCertKind(row);
    const isFunCert = certKindStd === 'dnf' || certKindStd === 'downgrade';
    const funQuoteText = isFunCert
      ? String(userOpts.funQuote || pickFunCertQuote(certKindStd)).trim()
      : '';
    ctx.textAlign = 'center';
    let headerY = isPortrait ? 132 : 122;

    ctx.fillStyle = isFunCert
      ? (certKindStd === 'dnf' ? '#fb7185' : '#a78bfa')
      : (isPodium ? '#0f172a' : pal.accent);
    ctx.font = `900 ${isPortrait ? 30 : 32}px ${FF}`;
    const certHeaderLabel = certKindStd === 'dnf'
      ? 'FUN COURAGE CERTIFICATE · 賽道勇者趣味鼓勵證書'
      : (certKindStd === 'downgrade'
        ? 'SMART FINISH CERTIFICATE · 策略降組趣味完賽證書'
        : (isCustomRunner ? 'PERSONAL FINISHER CERTIFICATE · 個人客製化完賽證明' : 'OFFICIAL FINISHER CERTIFICATE · 官方完賽證明'));
    ctx.fillText(certHeaderLabel, cx, headerY, W - 160);
    headerY += isPortrait ? 66 : 68;

    if (cfg.showEventName) {
      ctx.fillStyle = isPodium ? '#0f172a' : pal.text;
      ctx.font = `900 ${isPortrait ? 54 : 62}px ${FF}`;
      ctx.fillText(ev.nameZh || '', cx, headerY, W - 160);
      if (ev.nameEn) {
        headerY += isPortrait ? 46 : 46;
        ctx.fillStyle = isPodium ? '#334155' : pal.sub;
        ctx.font = `600 ${isPortrait ? 25 : 27}px ${FF}`;
        ctx.fillText(ev.nameEn || '', cx, headerY, W - 180);
        headerY += isPortrait ? 24 : 24;
      } else {
        headerY += isPortrait ? 24 : 22;
      }
    } else {
      headerY += 16;
    }

    // 置中金線分隔
    if (!isPodium) {
      ctx.save();
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(cx - 140, headerY, 280, 5);
      ctx.restore();
    }

    if (cfg.showCertNo) {
      const certDateSrc = row?.effectiveStartStr || ev.raceStart;
      const certNoVal = row?.certNo || `TUR-${String(certDateSrc || '').slice(0, 4) || '2026'}-${String(p.bibNumber || '001').replace(/[^A-Z0-9]/gi, '')}`;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = isPodium ? '#0f172a' : pal.sub;
      ctx.font = `700 18px ${NF}`;
      ctx.fillText(`證書字號：${certNoVal}`, isPortrait ? 72 : 84, 78);
      ctx.restore();
    }

    // 4. 計算中段垂直置中可用區間（Header 下緣 ～ 頁尾 LOGO 上緣）
    const headerBottomY = isPodium ? (podiumH + 14) : (headerY + 8);
    const zoneTop = headerBottomY + (isPortrait ? 24 : 20);
    const footerGuardY = isPortrait ? (H - 280) : (H - 270);
    const zoneH = Math.max(260, footerGuardY - zoneTop);

    // 5. 選手個人照片框：僅「選手客製化證書」顯示，官方證書絕對不加入個人照片
    const showPhoto = isCustomRunner && (userOpts.photoImg || userOpts.showPhotoPlaceholder);
    const isFreeFrameBuiltin = showPhoto && runnerPhotoMode === 'frame';
    const splitPos = ['right', 'left', 'top'].includes(userOpts.photoSplitPos)
      ? userOpts.photoSplitPos
      : (isPortrait ? 'top' : 'right');
    const isSplitSide = showPhoto && !isFreeFrameBuiltin && (splitPos === 'right' || splitPos === 'left') && !isPortrait;
    const isSplitTop = showPhoto && !isFreeFrameBuiltin && (splitPos === 'top' || isPortrait);

    let photoBox = null;
    if (showPhoto) {
      if (isFreeFrameBuiltin) {
        photoBox = resolveRunnerPhotoBox(W, H, isPortrait, userOpts);
      } else if (isSplitTop) {
        const aspect = (userOpts.photoFrame === 'circle') ? '1:1' : (['3:4', '1:1', '4:3'].includes(userOpts.photoBoxAspect) ? userOpts.photoBoxAspect : (isPortrait ? '1:1' : '4:3'));
        const pScale = Math.max(0.65, Math.min(1.25, Number(userOpts.photoBoxScale || 1)));
        const baseH = isPortrait ? 330 : 250;
        const h = Math.round(baseH * pScale);
        const w = aspect === '3:4' ? Math.round(h * 0.75) : (aspect === '4:3' ? Math.round(h * 1.33) : h);
        photoBox = { x: Math.round(cx - w / 2), y: zoneTop + 8, w, h };
      } else {
        const photoHLand = Math.min(540, Math.max(380, zoneH - 36));
        const pW = 465;
        const pX = splitPos === 'left' ? 92 : 1040;
        photoBox = { x: pX, y: Math.round(zoneTop + (zoneH - photoHLand) / 2), w: pW, h: photoHLand };
      }
      canvas._runnerPhotoBox = photoBox;
    }

    if (showPhoto && !isFreeFrameBuiltin && photoBox) {
      const qCap = String(userOpts.quote || '').trim().slice(0, 40);
      drawRunnerPhotoFrame(ctx, photoBox, pal, {
        ...userOpts,
        _fontId: cfg.fontId,
        _canvasW: W,
        _canvasH: H,
        photoDragTarget: 'photo',
        polaroidCaption: (userOpts.photoFrame === 'polaroid' && cfg.allowPublicPhotoQuote && qCap) ? `「${qCap}」` : ''
      });
    }

    // 6. 準備主內容區資料（選手姓名、基本資訊列、成績卡片、晶片分段、備註與感言）
    const contentLeft = isSplitSide
      ? (splitPos === 'left' ? (photoBox.x + photoBox.w + 48) : 92)
      : (isPortrait ? 80 : 92);
    const contentW = isSplitSide
      ? (splitPos === 'left' ? (W - contentLeft - 92) : 900)
      : (W - contentLeft * 2);
    const contentCx = contentLeft + contentW / 2;
    const bodyZoneTop = (isSplitTop && photoBox) ? (photoBox.y + photoBox.h + (userOpts.photoFrame === 'polaroid' ? 76 : 24)) : zoneTop;
    const bodyZoneH = Math.max(220, footerGuardY - bodyZoneTop);

    const dgStd = row?.downgrade || getParticipantDowngrade(p);
    const isUnrankedStd = Boolean(row?.isUnranked || row?.overallRank === '不計' || row?.catRank === '不計');
    const metaParts = [];
    if (cfg.showBib) metaParts.push(`BIB ${p.bibNumber || '---'}`);
    if (cfg.showGender) metaParts.push(p.gender === 'M' ? '男 (M)' : (p.gender === 'F' ? '女 (F)' : (p.gender || '-')));
    metaParts.push(p.nationality || 'TWN');
    if (cfg.showCategory) metaParts.push(cat.name);
    if (dgStd.isDowngraded && dgStd.fromCatName) metaParts.push(`原 ${dgStd.fromCatName} 降組${isUnrankedStd ? '・不計名次' : ''}`);
    if (cfg.enableWarrior800 && row?.isWarrior800) metaParts.push('★ 八百壯士 100K+ 完賽認證');

    const finishStrB = row?.finishTimeText || formatDuration(row?.elapsedSec);
    const cards = [];
    if (certKindStd === 'dnf') {
      cards.push({ label: 'RACE RECORD 參賽紀錄', val: '平安完撤 · 勇氣滿分' });
      const reachedKm = Number(row?.totalDistanceKm || 0);
      cards.push(ev.raceType === 'lap_timed'
        ? { label: 'LAPS REACHED 實際繞圈', val: `${row?.lapCount || 0} 圈 (${formatDistanceKm(reachedKm)} KM)` }
        : { label: 'DISTANCE REACHED 實際推進', val: reachedKm > 0 ? `${formatDistanceKm(reachedKm)} KM` : '已站上起跑線' });
    } else {
      if (cfg.showPrimaryResult) {
        cards.push(ev.raceType === 'lap_timed'
          ? { label: 'TOTAL DISTANCE 有效里程', val: `${formatDistanceKm(row?.totalDistanceKm || 0)} KM` }
          : { label: 'OFFICIAL TIME 完賽時間', val: finishStrB });
      }
      if (cfg.showSecondaryResult) {
        cards.push(ev.raceType === 'lap_timed'
          ? { label: 'LAPS / TIME 有效圈數與時間', val: `${row?.lapCount || 0} 圈 (${finishStrB})` }
          : { label: 'DISTANCE 完賽里程', val: `${formatDistanceKm(row?.totalDistanceKm ?? cat.distanceKm ?? 0)} KM` });
      }
      // 棄賽與逾期限／賽中降組一律不顯示名次欄
      if ((cfg.showOverallRank || cfg.showCatRank) && !isUnrankedStd && !isFunCert) {
        const rParts = [];
        if (cfg.showOverallRank) rParts.push(`總 #${row?.overallRank ?? '-'}`);
        if (cfg.showCatRank) rParts.push(`組 #${row?.catRank ?? '-'}`);
        cards.push({ label: 'RANKING 名次', val: rParts.join(' / ') });
      }
      if (cfg.showPace && !isFunCert) {
        cards.push({ label: 'AVG PACE 平均配速', val: row?.avgPace || '--:--' });
      }
      if (cfg.showChipTime && !isFunCert) {
        cards.push({ label: 'CHIP TIME 晶片時間', val: row?.chipTimeText || finishStrB });
      }
      if (cfg.showGunTime && !isFunCert) {
        cards.push({ label: 'GUN TIME 大會時間', val: row?.gunTimeText || finishStrB });
      }
    }

    const cols = (!isSplitSide && !isPortrait && cards.length === 4) ? 4 : Math.min(2, Math.max(1, cards.length));
    const gap = 22;
    const cardW = (contentW - gap * (cols - 1)) / cols;
    const cardsRows = cards.length ? Math.ceil(cards.length / cols) : 0;

    const visibleSplits = (chipCfg.enabled && cfg.showSplitAnalysis !== false) ? getVisibleChipSplits() : [];
    const defChip = defaultChipSplitsConfig(cfg.orientation);
    const hasCustomChipPos = Math.abs(chipCfg.x - defChip.x) > 0.02 || Math.abs(chipCfg.y - defChip.y) > 0.02;
    const autoFlowSplits = visibleSplits.length > 0 && !hasCustomChipPos;

    const chipFs = Math.max(12, Math.min(38, Number(chipCfg.fontSize || (isPortrait ? 25 : 24))));
    let estChipH = 0;
    if (autoFlowSplits) {
      if (chipCfg.format === 'table') {
        const maxRows = Math.min(visibleSplits.length, isPortrait ? 8 : 6);
        estChipH = Math.round(chipFs * 1.75) + maxRows * Math.round(chipFs * 1.58) + 20;
      } else {
        const estLines = Math.min(3, Math.max(1, Math.ceil(visibleSplits.length / (isPortrait ? 2 : 3))));
        const headerH = chipCfg.format === 'plain' ? 0 : Math.round(chipFs * 1.55);
        estChipH = headerH + estLines * Math.round(chipFs * 1.48) + 26;
      }
    }

    const certRemark = String(row?.remark || p.remark || '').trim();
    const hasRemark = Boolean(cfg.showRemark && certRemark);
    const quote = String(userOpts.quote || '').trim().slice(0, 40);
    const hasQuote = Boolean(isCustomRunner && cfg.allowPublicPhotoQuote && quote);

    // 7. 動態量測主內容區塊總高度，自動垂直置中於 [bodyZoneTop, footerGuardY]
    let nameSize = isSplitSide ? 104 : (isPortrait ? 118 : 132);
    let metaSize = isSplitSide ? 31 : (isPortrait ? 36 : 38);
    let cardH = isSplitSide ? 132 : (isPortrait ? 156 : 160);
    let cardGapY = 20;
    let nameGap = isPortrait ? 70 : 72;
    let metaGap = isPortrait ? 48 : 50;
    let splitsGap = autoFlowSplits ? 22 : 0;
    let cardLabelFs = cols === 4 ? 23 : 24;
    let cardValFs = isSplitSide ? 46 : (cols === 4 ? 56 : 58);

    const calcBlockH = () => {
      const nameAscent = cfg.showRunnerName ? Math.round(nameSize * 0.78) : 0;
      const metaH = metaParts.length ? (cfg.showRunnerName ? nameGap : Math.round(metaSize * 0.9)) : 0;
      const cardsTopGap = cardsRows ? (metaParts.length ? metaGap : (cfg.showRunnerName ? 54 : 0)) : 0;
      const cardsH = cardsRows ? (cardsRows * cardH + (cardsRows - 1) * cardGapY) : 0;
      const rH = hasRemark ? 38 : 0;
      const qH = hasQuote ? 42 : 0;
      return nameAscent + metaH + cardsTopGap + cardsH + splitsGap + estChipH + rH + qH;
    };

    let totalBodyH = calcBlockH();
    if (totalBodyH > bodyZoneH - 16) {
      const ratio = Math.max(0.72, (bodyZoneH - 20) / totalBodyH);
      nameSize = Math.max(76, Math.round(nameSize * Math.min(0.92, ratio + 0.08)));
      metaSize = Math.max(24, Math.round(metaSize * Math.min(0.94, ratio + 0.08)));
      cardH = Math.max(108, Math.round(cardH * ratio));
      cardGapY = Math.max(12, Math.round(cardGapY * ratio));
      nameGap = Math.max(46, Math.round(nameGap * ratio));
      metaGap = Math.max(30, Math.round(metaGap * ratio));
      splitsGap = autoFlowSplits ? Math.max(12, Math.round(splitsGap * ratio)) : 0;
      cardLabelFs = Math.max(18, Math.round(cardLabelFs * Math.min(0.95, ratio + 0.06)));
      cardValFs = Math.max(38, Math.round(cardValFs * Math.min(0.92, ratio + 0.06)));
      totalBodyH = calcBlockH();
    }

    const startTop = bodyZoneTop + Math.max(10, Math.round((bodyZoneH - totalBodyH) / 2));
    let curY = startTop;

    if (cfg.showRunnerName) {
      curY += Math.round(nameSize * 0.78);
      ctx.textAlign = 'center';
      ctx.fillStyle = pal.text;
      ctx.font = `900 ${nameSize}px ${FF}`;
      ctx.fillText(p.name || '-', contentCx, curY, contentW - 20);
    }

    if (metaParts.length) {
      curY += cfg.showRunnerName ? nameGap : Math.round(metaSize * 0.9);
      ctx.textAlign = 'center';
      ctx.fillStyle = pal.accent2;
      ctx.font = `800 ${metaSize}px ${NF}`;
      ctx.fillText(metaParts.join('  ·  '), contentCx, curY, contentW - 10);
    }

    if (cardsRows) {
      curY += metaParts.length ? metaGap : (cfg.showRunnerName ? 54 : 0);
      cards.forEach((c, idx) => {
        const col = idx % cols;
        const r = Math.floor(idx / cols);
        const x = contentLeft + col * (cardW + gap);
        const y = curY + r * (cardH + cardGapY);
        const cardCx = x + cardW / 2;
        ctx.fillStyle = pal.id === 'royal' ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.10)';
        roundRectPath(ctx, x, y, cardW, cardH, 18);
        ctx.fill();
        ctx.save();
        ctx.strokeStyle = pal.id === 'royal' ? 'rgba(15,23,42,0.16)' : pal.accent;
        ctx.globalAlpha = pal.id === 'royal' ? 0.5 : 0.28;
        ctx.lineWidth = 2;
        roundRectPath(ctx, x, y, cardW, cardH, 18);
        ctx.stroke();
        ctx.restore();
        ctx.textAlign = 'center';
        ctx.fillStyle = pal.sub;
        ctx.font = `700 ${cardLabelFs}px ${FF}`;
        ctx.fillText(c.label, cardCx, y + Math.round(cardH * 0.29), cardW - 20);
        ctx.fillStyle = pal.accent;
        ctx.font = `900 ${cardValFs}px ${NF}`;
        ctx.fillText(c.val, cardCx, y + Math.round(cardH * 0.76), cardW - 20);
      });
      curY += cardsRows * cardH + (cardsRows - 1) * cardGapY;
    }

    // 8. 彈性「晶片分段時間」元件（無有效晶片分段或歷年匯入成績時自動完全隱藏）
    if (visibleSplits.length > 0) {
      const chipHb = drawChipSplitsBlock({
        xPx: hasCustomChipPos ? Math.round(W * chipCfg.x) : contentCx,
        yPx: hasCustomChipPos ? Math.round(H * chipCfg.y) : (curY + splitsGap),
        maxW: hasCustomChipPos ? Math.round(W * chipCfg.widthPct) : Math.min(contentW, Math.round(W * chipCfg.widthPct)),
        fontSize: chipFs,
        color: chipCfg.color,
        align: chipCfg.align,
        format: chipCfg.format,
        isCustomBg: false,
        anchorTop: !hasCustomChipPos
      });
      if (!hasCustomChipPos && chipHb) {
        curY += splitsGap + chipHb.h;
      }
    }

    // 9. 備註欄位與選手 40 字完賽感言
    if (hasRemark && curY + 34 < footerGuardY) {
      ctx.textAlign = 'center';
      ctx.fillStyle = pal.sub;
      ctx.font = `700 23px ${FF}`;
      ctx.fillText(`備註：${certRemark}`, contentCx, curY + 26, contentW - 30);
      curY += 38;
    }
    if (hasQuote && userOpts.photoFrame !== 'polaroid' && curY + 38 < footerGuardY) {
      ctx.textAlign = 'center';
      ctx.fillStyle = pal.text;
      ctx.font = `italic 700 ${quoteFontPx}px ${FF}`;
      ctx.fillText(`「${quote}」`, contentCx, curY + 32, contentW - 30);
    }

    // 10. 下方官方 TUR LOGO ＋ 鋼印 ＋ 最下列（比賽日期 / 主辦單位 / 賽事總監姓名）平均置中
    drawBottomLogoAndFooter(false);

    // 10B. 棄賽 / 降組專屬趣味鼓勵證書：自動繪製大字幽默鼓勵語錄橫幅 ＋ 專屬向量官章
    if (isFunCert) {
      const bannerW = Math.min(contentW, isPortrait ? 920 : 1120);
      const bannerH = isPortrait ? 104 : 96;
      const bannerY = Math.min(footerGuardY - bannerH - 12, Math.max(curY + 18, footerGuardY - bannerH - 22));
      drawFunQuoteBanner(ctx, contentCx, bannerY, bannerW, bannerH, certKindStd, funQuoteText, FF);
      const stampRadius = isPortrait ? 92 : 98;
      const stampX = isPortrait ? (W - 156) : (W - 188);
      const stampY = isPortrait ? 278 : 232;
      drawFunCertStamp(ctx, stampX, stampY, certKindStd, stampRadius, FF);
    }

    // 11. 自由相框模式：相框疊於圖層最上方，方便選手自由拖曳與縮放避開文字
    if (isFreeFrameBuiltin && photoBox) {
      const qCap = String(userOpts.quote || '').trim().slice(0, 40);
      drawRunnerPhotoFrame(ctx, photoBox, pal, {
        ...userOpts,
        _fontId: cfg.fontId,
        _canvasW: W,
        _canvasH: H,
        polaroidCaption: (userOpts.photoFrame === 'polaroid' && cfg.allowPublicPhotoQuote && qCap) ? `「${qCap}」` : ''
      });
    }
  }

  function drawOfficialStamp(ctx, cx, cy, color, radius = 56) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.18);
    ctx.strokeStyle = color; ctx.globalAlpha = 0.8; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, radius - 9, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color; ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(radius * 0.31)}px "Noto Sans TC", sans-serif`;
    ctx.fillText('TUR 官方認證', 0, -2);
    ctx.font = `700 ${Math.round(radius * 0.21)}px monospace`;
    ctx.fillText('OFFICIAL TIMING', 0, Math.round(radius * 0.28));
    ctx.restore();
  }

  function drawFunCertStamp(ctx, cx, cy, certKind, radius = 96, FF = '"Noto Sans TC", sans-serif') {
    const isDnf = certKind === 'dnf';
    const mainColor = isDnf ? '#f43f5e' : '#8b5cf6';
    const subColor = isDnf ? '#fb923c' : '#10b981';
    const title = isDnf ? '棄賽官章' : '降組官章';
    const topArc = isDnf ? '★ TUR 認證・平安完撤 ★' : '★ TUR 認證・策略達陣 ★';
    const eng = isDnf ? 'DNF HERO' : 'SMART FINISH';

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.22);

    // 柔和半透明底圈讓官章在深淺底圖皆清楚醒目
    ctx.fillStyle = isDnf ? 'rgba(255, 241, 242, 0.90)' : 'rgba(245, 243, 255, 0.90)';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // 外粗環＋內細環＋虛線裝飾環
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = subColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 官章文字
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = subColor;
    ctx.font = `900 ${Math.round(radius * 0.16)}px ${FF}`;
    ctx.fillText(topArc, 0, -Math.round(radius * 0.44), radius * 1.65);

    ctx.fillStyle = mainColor;
    ctx.font = `900 ${Math.round(radius * 0.36)}px ${FF}`;
    ctx.fillText(title, 0, 2, radius * 1.65);

    ctx.fillStyle = subColor;
    ctx.font = `900 ${Math.round(radius * 0.17)}px monospace`;
    ctx.fillText(eng, 0, Math.round(radius * 0.44), radius * 1.5);

    ctx.restore();
  }

  function drawFunQuoteBanner(ctx, cx, topY, bannerW, bannerH, certKind, quoteText, FF = '"Noto Sans TC", sans-serif') {
    if (!quoteText) return;
    const isDnf = certKind === 'dnf';
    const x = Math.round(cx - bannerW / 2);
    ctx.save();
    const grad = ctx.createLinearGradient(x, topY, x + bannerW, topY + bannerH);
    if (isDnf) {
      grad.addColorStop(0, 'rgba(244, 63, 94, 0.90)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0.90)');
    } else {
      grad.addColorStop(0, 'rgba(124, 58, 237, 0.90)');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0.90)');
    }
    ctx.fillStyle = grad;
    roundRectPath(ctx, x, topY, bannerW, bannerH, 22);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 3;
    roundRectPath(ctx, x, topY, bannerW, bannerH, 22);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = `800 18px ${FF}`;
    ctx.fillText(isDnf ? '✨ 給賽道勇者的幽默鼓勵 ✨' : '✨ 給策略達陣跑者的幽默鼓勵 ✨', cx, topY + 24, bannerW - 48);

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
    ctx.shadowBlur = 8;
    ctx.font = `900 36px ${FF}`;
    ctx.fillText(`「${quoteText}」`, cx, topY + bannerH - 32, bannerW - 48);
    ctx.restore();
  }

  /* --------------------------------------------------------------------------
   * 6F. 全站字體縮放、雙賽制流程檢視、與現場站點管制 SOP 輔助引擎
   * -------------------------------------------------------------------------- */
  const FONT_SCALE_MODES = [
    { id: 'normal', label: '標準', btn: 'A', pct: '100%' },
    { id: 'large', label: '放大', btn: 'A+', pct: '114%' },
    { id: 'xlarge', label: '特大', btn: 'A++', pct: '128%' }
  ];

  function applyFontScale(mode) {
    const picked = FONT_SCALE_MODES.find((m) => m.id === mode) || FONT_SCALE_MODES[0];
    try {
      if (global.document && global.document.documentElement) {
        global.document.documentElement.style.fontSize = picked.pct;
      }
      if (global.localStorage) global.localStorage.setItem('TUR_FONT_SCALE', picked.id);
    } catch (_) {}
    return picked.id;
  }

  function getSavedFontScale() {
    try {
      const saved = global.localStorage ? global.localStorage.getItem('TUR_FONT_SCALE') : 'normal';
      return FONT_SCALE_MODES.some((m) => m.id === saved) ? saved : 'normal';
    } catch (_) {
      return 'normal';
    }
  }

  function getRaceTypeWorkflow(ev, stations = [], categories = []) {
    const isLap = ev?.raceType === 'lap_timed';
    const evSts = stations.filter((s) => s.eventId === ev?.eventId).sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));
    const evCats = categories.filter((c) => c.eventId === ev?.eventId);
    if (isLap) {
      return {
        raceType: 'lap_timed',
        badge: '🔁 繞圈賽',
        shortRule: `單圈 ${Number(ev?.lapDistanceKm || 1.0)} km · 限時累圈比總里程`,
        steps: [
          { no: 1, title: '分組設定', desc: `目前 ${evCats.length} 組，單圈 ${Number(ev?.lapDistanceKm || 1.0)} km`, ok: evCats.length > 0 && Number(ev?.lapDistanceKm || 0) > 0 },
          { no: 2, title: '對帳配號', desc: '入帳後配號與寫卡', ok: true },
          { no: 3, title: '報到檢錄', desc: '起跑前感應報到', ok: evSts.some((s) => String(s.stationCode).toUpperCase() === 'CHECKIN') },
          { no: 4, title: '繞圈感應', desc: 'LAP 拱門累圈，逾時自動過濾', ok: evSts.some((s) => String(s.stationCode).toUpperCase() === 'LAP') },
          { no: 5, title: '結案製證', desc: '依總里程排序並結案', ok: Boolean(ev?.raceStart) }
        ]
      };
    }
    const routeText = evSts.map((s) => s.stationCode).join(' → ') || 'CHECKIN → CP1 → FINISH';
    return {
      raceType: 'distance',
      badge: '🏃 距離賽',
      shortRule: `節點：${routeText} · 比完賽時間`,
      steps: [
        { no: 1, title: '分組設定', desc: `目前 ${evCats.length} 組`, ok: evCats.length > 0 },
        { no: 2, title: '對帳配號', desc: '入帳後配號與寫卡', ok: true },
        { no: 3, title: '報到檢錄', desc: '起跑前感應報到', ok: evSts.some((s) => String(s.stationCode).toUpperCase() === 'CHECKIN') },
        { no: 4, title: '各站計時', desc: `依序感應 ${routeText}`, ok: evSts.some((s) => String(s.stationCode).toUpperCase() === 'FINISH') },
        { no: 5, title: '結案製證', desc: '核對成績與罰時後結案', ok: Boolean(ev?.raceStart) }
      ]
    };
  }

  function getStationSopInfo(ev, stationCode, stations = []) {
    const code = String(stationCode || '').toUpperCase();
    const evSts = stations.filter((s) => s.eventId === ev?.eventId).sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));
    const stObj = evSts.find((s) => String(s.stationCode).toUpperCase() === code);
    const isLap = ev?.raceType === 'lap_timed';
    const map = {
      WRITER: {
        roleLabel: '發卡寫入站',
        action: '寫入 NDEF「姓名|身分證」、綁定 UID 或核准舊卡',
        guard: '攔截未繳費 / 未配號 / 已結案活動',
        fallback: '晶片異常請換新卡重新寫入'
      },
      CHECKIN: {
        roleLabel: stObj?.name || '報到檢錄站',
        action: '感應確認選手報到（不計入成績）',
        guard: '攔截未繳費與重複報到',
        fallback: '異常時用下方手動補登'
      },
      LAP: {
        roleLabel: `${stObj?.name || '繞圈主拱門'} (${Number(ev?.lapDistanceKm || 1.0)}km)`,
        action: '每圈刷卡累圈，逾限時標註超時圈',
        guard: '未鳴槍鎖定；防 15 秒連點',
        fallback: '漏感應請用下方手動補圈'
      },
      FINISH: {
        roleLabel: `${stObj?.name || '終點站'}${stObj?.distanceKm ? ` (${stObj.distanceKm}km)` : ''}`,
        action: '感應衝線計算完賽時間與配速',
        guard: '未鳴槍鎖定；不覆蓋首次衝線',
        fallback: '漏感應請用下方手動補登'
      }
    };
    const info = map[code] || {
      roleLabel: `${stObj ? stObj.name : code}${stObj?.distanceKm ? ` (${stObj.distanceKm}km)` : ''}`,
      action: '記錄通過時間與區段均速',
      guard: '未鳴槍鎖定；防 15 秒連點',
      fallback: '漏感應請用下方手動補登'
    };
    return {
      code,
      stationName: stObj ? stObj.name : code,
      distanceKm: stObj ? Number(stObj.distanceKm || 0) : 0,
      raceTypeLabel: isLap ? '🔁 計時繞圈賽' : '🏃 一般距離賽',
      routeNodes: evSts.map((s) => s.stationCode),
      ...info
    };
  }
    // Re-add section 8 header right after getStationSopInfo
  /* --------------------------------------------------------------------------
   * 6H. 多場活動聯合報名合併訂單引擎 (Multi-Event Bundle Engine)
   * -------------------------------------------------------------------------- */
  function isBundleOrderCode(code) {
    return /^TURM-[A-Z0-9-]+$/i.test(String(code || '').trim());
  }

  function generateBundleOrderCode() {
    const d = new Date();
    const yy = String(d.getFullYear()).slice(-2);
    const mm = pad2(d.getMonth() + 1);
    const dd = pad2(d.getDate());
    const rnd = Math.floor(1000 + Math.random() * 9000);
    return `TURM-${yy}${mm}${dd}-${rnd}`;
  }

  function summarizeBundleOrders({ participants = [], events = [], categories = [] }) {
    const evMap = new Map(events.map((e) => [e.eventId, e]));
    const catMap = new Map(categories.map((c) => [c.catId, c]));
    const map = new Map();

    participants.forEach((p) => {
      const code = String(p.merTradeNo || '').trim().toUpperCase();
      if (!isBundleOrderCode(code)) return;
      const st = String(p.payStatus || 'UNPAID').toUpperCase();
      if (st === 'CANCELLED') return;

      if (!map.has(code)) {
        map.set(code, {
          bundleCode: code,
          runnerName: p.name || '',
          idCard: p.idCard || '',
          phone: p.phone || '',
          email: p.email || '',
          payMethod: p.payMethod || 'MANUAL_ATM',
          remittanceLast5: p.remittanceLast5 || '',
          createdAt: p.createdAt || '',
          items: [],
          eventIds: [],
          totalAmount: 0,
          paidCount: 0,
          unpaidCount: 0,
          allPaid: false
        });
      }
      const b = map.get(code);
      const ev = evMap.get(p.eventId) || null;
      const cat = catMap.get(p.catId) || null;
      const amt = Number(p.totalAmount || 0);
      if (!b.remittanceLast5 && p.remittanceLast5) b.remittanceLast5 = p.remittanceLast5;
      if (!b.eventIds.includes(p.eventId)) b.eventIds.push(p.eventId);
      b.items.push({
        participant: p,
        event: ev,
        category: cat,
        eventId: p.eventId,
        eventName: ev?.nameZh || p.eventId,
        catName: cat?.name || p.catId,
        amount: amt,
        payStatus: st,
        bibNumber: p.bibNumber || ''
      });
      b.totalAmount += amt;
      if (st === 'PAID') b.paidCount++;
      else b.unpaidCount++;
    });

    const list = [...map.values()].map((b) => ({
      ...b,
      allPaid: b.items.length > 0 && b.unpaidCount === 0
    }));
    list.sort((a, b) => (b.unpaidCount > 0 ? 1 : 0) - (a.unpaidCount > 0 ? 1 : 0) || String(b.createdAt).localeCompare(String(a.createdAt)));
    return list;
  }

  /* --------------------------------------------------------------------------
   * 6G. 前端極速效能工具：中文組字防抖輸入 (bindFastInput) + 外部大套件/字型按需延遲載入
   * -------------------------------------------------------------------------- */
  function bindFastInput(el, handler, delay = 150) {
    if (!el || typeof handler !== 'function') return;
    let timer = null;
    let composing = false;
    const fire = (e) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timer = null; handler(e); }, delay);
    };
    el.addEventListener('compositionstart', () => { composing = true; });
    el.addEventListener('compositionend', (e) => { composing = false; fire(e); });
    el.addEventListener('input', (e) => { if (!composing) fire(e); });
  }

  const _extLibPromises = {};
  const EXT_LIB_URLS = {
    xlsx: { url: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', ready: () => Boolean(global.XLSX) },
    jszip: { url: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js', ready: () => Boolean(global.JSZip) },
    jspdf: { url: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', ready: () => Boolean(global.jspdf?.jsPDF) }
  };

  function ensureExternalLib(name) {
    const spec = EXT_LIB_URLS[name];
    if (!spec) return Promise.resolve(false);
    if (spec.ready()) return Promise.resolve(true);
    if (_extLibPromises[name]) return _extLibPromises[name];
    _extLibPromises[name] = new Promise((resolve) => {
      if (!global.document) { delete _extLibPromises[name]; return resolve(false); }
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!ok) delete _extLibPromises[name];
        resolve(ok);
      };
      const timer = setTimeout(() => done(spec.ready()), 15000);
      const s = global.document.createElement('script');
      s.src = spec.url;
      s.async = true;
      s.onload = () => done(spec.ready());
      s.onerror = () => done(false);
      global.document.head.appendChild(s);
    });
    return _extLibPromises[name];
  }

  const _appModPromises = {};
  const APP_MODULE_SPECS = {
    zones: { src: () => `js/tur-zones.js?v=${APP_ASSET_TAG}`, ready: () => Boolean(global.TurZones) },
    map: { src: () => `js/tur-map.js?v=${APP_ASSET_TAG}`, ready: () => Boolean(global.TurMap) },
    logo: { src: () => `js/tur-logo.js?v=${APP_ASSET_TAG}`, ready: () => Boolean(global.TUR_LOGO_DATA_URI) }
  };

  function ensureAppModule(name) {
    const spec = APP_MODULE_SPECS[name];
    if (!spec) return Promise.resolve(false);
    if (spec.ready()) return Promise.resolve(true);
    if (_appModPromises[name]) return _appModPromises[name];
    _appModPromises[name] = new Promise((resolve) => {
      if (!global.document) { delete _appModPromises[name]; return resolve(false); }
      const s = global.document.createElement('script');
      s.src = spec.src();
      s.async = true;
      s.onload = () => {
        const ok = spec.ready();
        if (!ok) {
          delete _appModPromises[name];
          try { s.remove(); } catch (_) {}
        }
        resolve(ok);
      };
      s.onerror = () => {
        delete _appModPromises[name];
        try { s.remove(); } catch (_) {}
        resolve(false);
      };
      global.document.head.appendChild(s);
    });
    return _appModPromises[name];
  }

  let _certFontsLoaded = false;
  function ensureCertFonts() {
    if (_certFontsLoaded || !global.document) return;
    _certFontsLoaded = true;
    const l = global.document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@600;800&family=Noto+Sans+TC:wght@700;900&family=Noto+Serif+TC:wght@600;900&family=Oswald:wght@600;700&family=Zen+Maru+Gothic:wght@500;700;900&display=swap';
    global.document.head.appendChild(l);
  }

  /* --------------------------------------------------------------------------
   * 8. 全情境 5 場豐富測試資料（38 位涵蓋報名→繳費→報到→各管制站進行中→完賽→DNF→取消）
   * -------------------------------------------------------------------------- */
  function buildFull5EventsSeed() {
    const now = formatDateTime();
    const mkCertJson = (director) => JSON.stringify({ ...defaultCertConfig(), raceDirectorName: director });
    const certJson = mkCertJson('林政宏');
    const formJson = JSON.stringify(defaultFormSchema('MANUAL_ATM'));
    const formJsonPayuni = JSON.stringify(defaultFormSchema('ONLINE_PAYUNi'));
    const formJsonWithCustom = JSON.stringify({
      paymentMode: 'MANUAL_ATM',
      addons: defaultFormSchema('MANUAL_ATM').addons,
      customFields: [
        { key: 'shirt_size', label: '紀念衣尺寸', type: 'select', required: true, options: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'], placeholder: '請選擇紀念衣尺寸' },
        { key: 'shuttle_wave', label: '接駁車搭乘梯次', type: 'radio', required: false, options: ['不需接駁', '04:00 台北車站東三門', '04:30 捷運新店站'], placeholder: '' },
        { key: 'past_formats', label: '曾參與賽制經驗', type: 'checkbox', required: false, options: ['全馬 42K', '50K 超馬', '100K 八百壯士', '12H/24H 繞圈'], placeholder: '' },
        { key: 'est_hours', label: '預估完賽小時數', type: 'number', required: false, options: [], placeholder: '例如：8' }
      ]
    });

    const users = [
      { username: 'superadmin', passwordHash: '1234', displayName: '管理員', role: 'super_admin', parentOrganizer: '', allowedEventId: 'ALL', allowedStation: 'ALL', enabled: 1 },
      { username: 'org_north', passwordHash: '1234', displayName: '北區承辦人', role: 'organizer', parentOrganizer: '', allowedEventId: 'ALL', allowedStation: 'ALL', enabled: 1 },
      { username: 'org_south', passwordHash: '1234', displayName: '南區承辦人', role: 'organizer', parentOrganizer: '', allowedEventId: 'ALL', allowedStation: 'ALL', enabled: 1 },
      { username: 'writer01', passwordHash: '1234', displayName: '晶片寫入發卡組 01', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'TUR-2026-50K', allowedStation: 'WRITER', enabled: 1 },
      { username: 'checkin01', passwordHash: '1234', displayName: '報到檢錄組 01', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'TUR-2026-50K', allowedStation: 'CHECKIN', enabled: 1 },
      { username: 'cp1', passwordHash: '1234', displayName: 'CP1 檢查站', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'TUR-2026-50K', allowedStation: 'CP1', enabled: 1 },
      { username: 'finish01', passwordHash: '1234', displayName: '終點衝線站', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'TUR-2026-50K', allowedStation: 'FINISH', enabled: 1 },
      { username: 'lap01', passwordHash: '1234', displayName: '12H 繞圈主拱門', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'TUR-2026-12H', allowedStation: 'LAP', enabled: 1 }
    ];

    const globalConfig = [
      { configKey: 'bankCode', configValue: '004', description: '大會收款銀行代碼', updatedAt: now },
      { configKey: 'bankName', configValue: '台灣銀行 台北分行', description: '大會收款銀行名稱', updatedAt: now },
      { configKey: 'bankAccount', configValue: '004-001-234567-8', description: '大會轉帳匯款帳號', updatedAt: now },
      { configKey: 'bankAccountName', configValue: 'TUR 台灣超級跑者', description: '收款戶名', updatedAt: now },
      { configKey: 'autoSendEmail', configValue: '1', description: '自動寄發報名與入帳通知信 (1=開/0=關)', updatedAt: now }
    ];

    const formJsonW800 = JSON.stringify({
      paymentMode: 'MANUAL_ATM',
      earlyBirdEnabled: true,
      earlyBirdEnd: '2026-12-31 23:59:59',
      addons: defaultFormSchema('MANUAL_ATM').addons,
      customFields: [
        { key: 'shirt_size', label: '百K 專屬紀念衣尺寸', type: 'select', required: true, options: ['XS', 'S', 'M', 'L', 'XL', '2XL'], placeholder: '請選擇尺寸' },
        { key: 'headlamp_check', label: '是否自備夜間強制頭燈', type: 'radio', required: true, options: ['已自備雙頭燈', '現場租借'], placeholder: '' },
        { key: 'dropbag_note', label: '轉換袋寄放需求', type: 'text', required: false, options: [], placeholder: '例如：CP2 需寄放替換跑鞋' }
      ]
    });

    const events = [
      {
        eventId: 'TUR-2026-50K', ownerUsername: 'org_north',
        nameZh: '2026 TUR 台灣超級馬拉松挑戰賽', nameEn: '2026 TUR Taiwan Ultra Marathon Challenge',
        organizerZh: 'TUR 台灣超級跑者', organizerEn: 'TUR Taiwan Ultra Runners', location: '新北市烏來區',
        raceType: 'distance', lapDistanceKm: 0, debounceSeconds: 15, status: 'open',
        regStart: '2026-10-01 00:00:00', regEnd: '2026-12-31 23:59:59', raceStart: '2026-11-26 05:00:00',
        maxQuota: 800, bannerUrl: 'dyn-trail', brochureText: '', formSchemaJson: formJsonWithCustom, certConfigJson: certJson
      },
      {
        eventId: 'TUR-2026-12H', ownerUsername: 'org_north',
        nameZh: '2026 TUR 台北 12H 繞圈超馬賽', nameEn: '2026 TUR Taipei 12H Lap Ultra',
        organizerZh: 'TUR 台灣超級跑者', organizerEn: 'TUR Taiwan Ultra Runners', location: '台北田徑暖身場',
        raceType: 'lap_timed', lapDistanceKm: 1.0, debounceSeconds: 15, status: 'open',
        regStart: '2026-11-01 00:00:00', regEnd: '2026-12-31 23:59:59', raceStart: '2026-11-26 06:00:00',
        maxQuota: 400, bannerUrl: 'dyn-track', brochureText: '', formSchemaJson: formJsonPayuni, certConfigJson: mkCertJson('郭志明'),
        payuniMerId: 'U00000001', payuniMode: 'sandbox', payuniConfigured: true
      },
      {
        eventId: 'TUR-2026-W800', ownerUsername: 'org_south',
        nameZh: '2026 高雄八百壯士 100K 超馬賽', nameEn: '2026 Kaohsiung 800 Warriors 100K Ultra',
        organizerZh: '南區超馬聯盟', organizerEn: 'South Taiwan Ultra Alliance', location: '高雄市旗山區',
        raceType: 'distance', lapDistanceKm: 0, debounceSeconds: 15, status: 'open',
        regStart: '2026-12-01 00:00:00', regEnd: '2027-01-31 23:59:59', raceStart: '',
        maxQuota: 300, bannerUrl: 'dyn-warrior', brochureText: '', formSchemaJson: formJsonW800, certConfigJson: mkCertJson('陳文龍')
      },
      {
        eventId: 'TUR-2026-EARLY6H', ownerUsername: 'org_south',
        nameZh: '2026 花蓮海濱 6H 體驗繞圈賽（賽前晶片整備）', nameEn: '2026 Hualien Coastal 6H Lap Ultra',
        organizerZh: '南區超馬聯盟', organizerEn: 'South Taiwan Ultra Alliance', location: '花蓮太平洋公園海濱環道',
        raceType: 'lap_timed', lapDistanceKm: 0.8, debounceSeconds: 15, status: 'closed',
        regStart: '2026-09-01 00:00:00', regEnd: '2026-11-20 23:59:59', raceStart: '2026-12-19 07:00:00',
        maxQuota: 200, bannerUrl: 'dyn-coast', brochureText: '', formSchemaJson: JSON.stringify({ ...defaultFormSchema('ONLINE_PAYUNi'), bibConfirmed: true, bibConfirmedAt: '2026-11-20 18:00:00', bibConfirmedBy: 'org_south' }), certConfigJson: mkCertJson('吳家豪'),
        payuniMerId: 'U00000002', payuniMode: 'sandbox', payuniConfigured: true
      },
      {
        eventId: 'TUR-2026-FIN100', ownerUsername: 'org_north',
        nameZh: '2026 TUR 春季陽明山 100K 八百壯士賽', nameEn: '2026 TUR Spring Yangmingshan 100K 800 Warriors',
        organizerZh: 'TUR 台灣超級跑者', organizerEn: 'TUR Taiwan Ultra Runners', location: '台北陽明山國家公園',
        raceType: 'distance', lapDistanceKm: 0, debounceSeconds: 15, status: 'finished',
        regStart: '2026-01-01 00:00:00', regEnd: '2026-03-31 23:59:59', raceStart: '2026-04-18 05:00:00',
        maxQuota: 500, bannerUrl: 'dyn-coast', brochureText: '', formSchemaJson: formJson, certConfigJson: mkCertJson('林政宏')
      },
      {
        eventId: 'TUR-2026-FIN24H', ownerUsername: 'org_south',
        nameZh: '2026 台南 24H 跨夜繞圈錦標賽', nameEn: '2026 Tainan 24H Overnight Lap Championship',
        organizerZh: '南區超馬聯盟', organizerEn: 'South Taiwan Ultra Alliance', location: '台南市立田徑場',
        raceType: 'lap_timed', lapDistanceKm: 1.0, debounceSeconds: 15, status: 'finished',
        regStart: '2026-02-01 00:00:00', regEnd: '2026-05-01 23:59:59', raceStart: '2026-05-23 18:00:00',
        maxQuota: 300, bannerUrl: 'dyn-night', brochureText: '', formSchemaJson: formJsonPayuni, certConfigJson: mkCertJson('黃建民'),
        payuniMerId: 'U00000002', payuniMode: 'sandbox', payuniConfigured: true
      }
    ];

    const categories = [
      { catId: 'CAT-50K', eventId: 'TUR-2026-50K', name: '50K 超馬組', distanceKm: 50, timeLimitHours: 8, fee: 1800, bibPrefix: 'A', bibStartNum: '001', quota: 300, customRaceStart: '', isWarrior800: false },
      { catId: 'CAT-100K', eventId: 'TUR-2026-50K', name: '100K 八百壯士組', distanceKm: 100, timeLimitHours: 16, fee: 2600, bibPrefix: 'U', bibStartNum: '001', quota: 200, customRaceStart: '', isWarrior800: true },
      { catId: 'CAT-12H', eventId: 'TUR-2026-12H', name: '12H 繞圈組', distanceKm: 1.0, timeLimitHours: 12, fee: 2200, bibPrefix: 'L', bibStartNum: '001', quota: 200, customRaceStart: '', isWarrior800: false },
      { catId: 'CAT-6H', eventId: 'TUR-2026-12H', name: '6H 繞圈組', distanceKm: 1.0, timeLimitHours: 6, fee: 1500, bibPrefix: 'S', bibStartNum: '001', quota: 200, customRaceStart: '', isWarrior800: false },
      { catId: 'CAT-W800', eventId: 'TUR-2026-W800', name: '100K 八百壯士菁英組', distanceKm: 100, timeLimitHours: 15, fee: 2500, earlyBirdFee: 2100, bibPrefix: 'W', bibStartNum: '001', quota: 200, customRaceStart: '', isWarrior800: true },
      { catId: 'CAT-W50', eventId: 'TUR-2026-W800', name: '50K 南區挑戰組', distanceKm: 50, timeLimitHours: 8, fee: 1700, earlyBirdFee: 1400, bibPrefix: 'G', bibStartNum: '001', quota: 100, customRaceStart: '', isWarrior800: false },
      { catId: 'CAT-E6H', eventId: 'TUR-2026-EARLY6H', name: '6H 海濱繞圈組', distanceKm: 0.8, timeLimitHours: 6, fee: 1400, bibPrefix: 'H', bibStartNum: '001', quota: 120, customRaceStart: '', isWarrior800: false },
      { catId: 'CAT-E3H', eventId: 'TUR-2026-EARLY6H', name: '3H 體驗繞圈組', distanceKm: 0.8, timeLimitHours: 3, fee: 950, bibPrefix: 'C', bibStartNum: '001', quota: 80, customRaceStart: '', isWarrior800: false },
      { catId: 'CAT-FIN100', eventId: 'TUR-2026-FIN100', name: '100K 八百壯士組', distanceKm: 100, timeLimitHours: 16, fee: 2600, bibPrefix: 'K', bibStartNum: '001', quota: 200, customRaceStart: '', isWarrior800: true },
      { catId: 'CAT-FIN50', eventId: 'TUR-2026-FIN100', name: '50K 挑戰組', distanceKm: 50, timeLimitHours: 8, fee: 1800, bibPrefix: 'F', bibStartNum: '001', quota: 300, customRaceStart: '', isWarrior800: false },
      { catId: 'CAT-FIN24H', eventId: 'TUR-2026-FIN24H', name: '24H 繞圈組', distanceKm: 1.0, timeLimitHours: 24, fee: 2800, bibPrefix: 'T', bibStartNum: '001', quota: 200, customRaceStart: '', isWarrior800: false },
      { catId: 'CAT-FIN12H', eventId: 'TUR-2026-FIN24H', name: '12H 夜間組', distanceKm: 1.0, timeLimitHours: 12, fee: 2100, bibPrefix: 'N', bibStartNum: '001', quota: 100, customRaceStart: '', isWarrior800: false }
    ];

    const stations = [
      { stationId: 'ST-50K-0', eventId: 'TUR-2026-50K', stationCode: 'CHECKIN', name: '起點報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'ST-50K-1', eventId: 'TUR-2026-50K', stationCode: 'CP1', name: 'CP1 水庫折返站', distanceKm: 25, stationType: 'checkpoint', orderIndex: 1 },
      { stationId: 'ST-50K-2', eventId: 'TUR-2026-50K', stationCode: 'CP2', name: 'CP2 山脊補給站', distanceKm: 50, stationType: 'checkpoint', orderIndex: 2 },
      { stationId: 'ST-50K-3', eventId: 'TUR-2026-50K', stationCode: 'FINISH', name: '終點衝線拱門', distanceKm: 100, stationType: 'finish', orderIndex: 3 },
      { stationId: 'ST-12H-0', eventId: 'TUR-2026-12H', stationCode: 'CHECKIN', name: '起點報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'ST-12H-1', eventId: 'TUR-2026-12H', stationCode: 'LAP', name: '主會場繞圈拱門', distanceKm: 1.0, stationType: 'lap', orderIndex: 1 },
      { stationId: 'ST-W800-0', eventId: 'TUR-2026-W800', stationCode: 'CHECKIN', name: '起點報到', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'ST-W800-1', eventId: 'TUR-2026-W800', stationCode: 'CP1', name: 'CP1 旗山溪橋', distanceKm: 35, stationType: 'checkpoint', orderIndex: 1 },
      { stationId: 'ST-W800-2', eventId: 'TUR-2026-W800', stationCode: 'CP2', name: 'CP2 美濃折返', distanceKm: 70, stationType: 'checkpoint', orderIndex: 2 },
      { stationId: 'ST-W800-3', eventId: 'TUR-2026-W800', stationCode: 'FINISH', name: '終點衝線', distanceKm: 100, stationType: 'finish', orderIndex: 3 },
      { stationId: 'ST-E6H-0', eventId: 'TUR-2026-EARLY6H', stationCode: 'CHECKIN', name: '海濱報到帳篷', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'ST-E6H-1', eventId: 'TUR-2026-EARLY6H', stationCode: 'LAP', name: '海濱繞圈感應門', distanceKm: 0.8, stationType: 'lap', orderIndex: 1 },
      { stationId: 'ST-F100-0', eventId: 'TUR-2026-FIN100', stationCode: 'CHECKIN', name: '報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'ST-F100-1', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', name: 'CP1 小油坑', distanceKm: 30, stationType: 'checkpoint', orderIndex: 1 },
      { stationId: 'ST-F100-2', eventId: 'TUR-2026-FIN100', stationCode: 'CP2', name: 'CP2 擎天崗', distanceKm: 65, stationType: 'checkpoint', orderIndex: 2 },
      { stationId: 'ST-F100-3', eventId: 'TUR-2026-FIN100', stationCode: 'FINISH', name: '終點拱門', distanceKm: 100, stationType: 'finish', orderIndex: 3 },
      { stationId: 'ST-F24-0', eventId: 'TUR-2026-FIN24H', stationCode: 'CHECKIN', name: '報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'ST-F24-1', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', name: '田徑場繞圈門', distanceKm: 1.0, stationType: 'lap', orderIndex: 1 }
    ];

    const mkP = (o) => {
      const sp = splitFullName(o.name);
      return {
        participantId: o.pid, eventId: o.ev, catId: o.cat, bibNumber: o.bib || '',
        groupCode: o.gc || '', groupName: o.gn || '',
        name: o.name, lastName: sp.lastName, firstName: sp.firstName,
        idCard: o.id, gender: o.g || 'M', birthday: o.dob || '1988-05-12', age: calcAge(o.dob || '1988-05-12') || 38,
        nationality: o.nat || 'TWN', phone: o.ph || '0912345678', email: o.em || 'runner@tur.tw',
        city: o.city || '台北市', emergencyName: o.eName || '家屬聯絡人', emergencyPhone: o.ePh || '0988111222',
        diet: normalizeDietValue(o.diet) || '葷', remark: o.rem || '', totalAmount: o.amt || 1800, addonsDetail: o.addons || '[]',
        customFieldsJson: o.cf ? JSON.stringify(o.cf) : '{}',
        payMethod: o.pm || 'MANUAL_ATM', remittanceLast5: o.l5 || '', merTradeNo: o.mtn || '',
        payStatus: o.ps || 'PAID', paymentType: o.pt || (o.pm === 'ONLINE_PAYUNi' ? 'CREDIT' : 'MANUAL'),
        tradeNo: o.tn || '', payInfo: o.pi || '', paidAt: o.ps === 'PAID' ? (o.paidAt || '2026-10-02 10:00:00') : '',
        chipUid: o.uid || '', checkinStatus: o.chk || 'pending', raceStatus: o.rs || 'dns',
        penaltySeconds: o.pen || 0, createdAt: o.ca || '2026-10-01 09:00:00'
      };
    };

    const participants = [
      // ========= 活動 1: TUR-2026-50K（進行中開賽，16 位涵蓋全階段） =========
      // 已完賽 (4 位：100K 2位 + 50K 2位)
      mkP({ pid: 'TUR-20260001', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: 'A001', name: '陳志明', id: 'A123456789', g: 'M', dob: '1988-05-12', nat: 'TWN', ph: '0912345678', em: 'chen@tur.tw', city: '台北市', eName: '陳美玲', amt: 2480, addons: '["紀念防風外套"]', l5: '88123', ps: 'PAID', uid: '04:A1:2B:99:10', chk: 'checked_in', rs: 'finished', cf: { shirt_size: 'L', shuttle_wave: '04:00 台北車站東三門', past_formats: ['全馬 42K', '50K 超馬'], est_hours: '5' } }),
      mkP({ pid: 'TUR-20260002', ev: 'TUR-2026-50K', cat: 'CAT-100K', bib: 'U001', name: '歐陽晴', id: 'F223456786', g: 'F', dob: '1991-09-20', nat: 'TWN', ph: '0922334455', em: 'ouyang@tur.tw', city: '新北市', eName: '歐陽明', diet: '素', rem: '素食便當', amt: 2750, addons: '["獎牌雷射刻字"]', pm: 'ONLINE_PAYUNi', mtn: 'PU2026100201', tn: '26100299182', ps: 'PAID', uid: '04:B2:3C:88:20', chk: 'checked_in', rs: 'finished', cf: { shirt_size: 'S', shuttle_wave: '04:30 捷運新店站', past_formats: ['50K 超馬', '100K 八百壯士'], est_hours: '10' } }),
      mkP({ pid: 'TUR-20260006', ev: 'TUR-2026-50K', cat: 'CAT-100K', bib: 'U002', gc: 'GRP26-7701', gn: '台北野跑聯隊', name: '司馬青雲', id: 'E121234565', g: 'M', dob: '1982-07-08', nat: 'TWN', ph: '0919888777', em: 'sima@tur.tw', city: '高雄市', amt: 2600, pm: 'ONLINE_PAYUNi', mtn: 'PU2026100302', ps: 'PAID', uid: '04:C3:4D:77:30', chk: 'checked_in', rs: 'finished', cf: { shirt_size: 'XL', shuttle_wave: '不需接駁', past_formats: ['100K 八百壯士', '12H/24H 繞圈'], est_hours: '11' } }),
      mkP({ pid: 'TUR-20260007', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: 'A002', gc: 'GRP26-7701', gn: '台北野跑聯隊', name: '林雅婷', id: 'A223456781', g: 'F', dob: '1993-04-15', nat: 'TWN', ph: '0932112233', em: 'linyt@tur.tw', city: '桃園市', amt: 1800, l5: '66102', ps: 'PAID', uid: '04:D4:5E:66:41', chk: 'checked_in', rs: 'finished', cf: { shirt_size: 'M', shuttle_wave: '04:00 台北車站東三門', past_formats: ['全馬 42K'], est_hours: '6' } }),
      // 賽道進行中 (4 位：2位已過CP2往終點，2位已過CP1往CP2)
      mkP({ pid: 'TUR-20260008', ev: 'TUR-2026-50K', cat: 'CAT-100K', bib: 'U003', gc: 'GRP26-7701', gn: '台北野跑聯隊', name: '黃冠宇', id: 'B123456780', g: 'M', dob: '1986-12-03', nat: 'TWN', ph: '0933556677', em: 'huang@tur.tw', city: '台中市', amt: 2850, addons: '["會場接駁專車"]', pm: 'ONLINE_PAYUNi', mtn: 'PU2026100405', ps: 'PAID', uid: '04:E5:6F:55:50', chk: 'checked_in', rs: 'on_track', cf: { shirt_size: 'L', shuttle_wave: '04:00 台北車站東三門', est_hours: '12' } }),
      mkP({ pid: 'TUR-20260009', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: 'A003', name: 'Sarah Miller', id: 'US44556677', g: 'F', dob: '1990-02-18', nat: 'USA', ph: '0988776655', em: 'sarah@ultra.us', city: '台北市', diet: '素', amt: 1800, pm: 'ONLINE_PAYUNi', mtn: 'PU2026100409', ps: 'PAID', uid: '04:F6:7A:44:60', chk: 'checked_in', rs: 'on_track', cf: { shirt_size: 'M', shuttle_wave: '04:30 捷運新店站', est_hours: '6' } }),
      mkP({ pid: 'TUR-20260010', ev: 'TUR-2026-50K', cat: 'CAT-100K', bib: 'U004', name: '吳承翰', id: 'H123456787', g: 'M', dob: '1989-08-22', nat: 'TWN', ph: '0918445566', em: 'wu@tur.tw', city: '新竹市', amt: 2600, l5: '33901', ps: 'PAID', uid: '04:11:22:33:70', chk: 'checked_in', rs: 'on_track', cf: { shirt_size: 'XL', shuttle_wave: '不需接駁', est_hours: '13' } }),
      mkP({ pid: 'TUR-20260011', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: 'A004', name: 'Kim Min-Jae', id: 'KR88221100', g: 'M', dob: '1992-01-30', nat: 'KOR', ph: '0972334411', em: 'minjae@kr-run.kr', city: '離島 / 海外', amt: 1950, addons: '["獎牌雷射刻字"]', pm: 'ONLINE_PAYUNi', mtn: 'PU2026100511', ps: 'PAID', uid: '04:22:33:44:80', chk: 'checked_in', rs: 'on_track', cf: { shirt_size: 'L', shuttle_wave: '04:00 台北車站東三門', est_hours: '7' } }),
      // 已報到待出發 / 尚未通過 CP1 (2 位)
      mkP({ pid: 'TUR-20260012', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: 'A005', name: '許佩珊', id: 'D223456788', g: 'F', dob: '1994-06-11', nat: 'TWN', ph: '0966221188', em: 'hsu@tur.tw', city: '台南市', amt: 1800, l5: '51234', ps: 'PAID', uid: '04:33:44:55:90', chk: 'checked_in', rs: 'dns', cf: { shirt_size: 'S', shuttle_wave: '04:30 捷運新店站', est_hours: '7' } }),
      mkP({ pid: 'TUR-20260013', ev: 'TUR-2026-50K', cat: 'CAT-100K', bib: 'U005', name: '蔡宗翰', id: 'E123456789', g: 'M', dob: '1984-10-05', nat: 'TWN', ph: '0911778899', em: 'tsai@tur.tw', city: '高雄市', amt: 2600, pm: 'ONLINE_PAYUNi', mtn: 'PU2026100612', ps: 'PAID', uid: '04:44:55:66:01', chk: 'checked_in', rs: 'dns', cf: { shirt_size: 'L', shuttle_wave: '不需接駁', est_hours: '14' } }),
      // 已繳費已配號、尚未現場報到 (2 位)
      mkP({ pid: 'TUR-20260014', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: 'A006', name: '鄭宇軒', id: 'C123456788', g: 'M', dob: '1996-03-19', nat: 'TWN', ph: '0928990011', em: 'cheng@tur.tw', city: '基隆市', amt: 1800, l5: '20498', ps: 'PAID', uid: '', chk: 'pending', rs: 'dns', cf: { shirt_size: 'M', shuttle_wave: '不需接駁' } }),
      mkP({ pid: 'TUR-20260015', ev: 'TUR-2026-50K', cat: 'CAT-100K', bib: 'U006', name: 'Wong Mei Ling', id: 'HK66778899', g: 'F', dob: '1987-11-28', nat: 'HKG', ph: '0987654321', em: 'meiling@hk.run', city: '離島 / 海外', amt: 2600, pm: 'ONLINE_PAYUNi', mtn: 'PU2026100715', ps: 'PAID', uid: '', chk: 'pending', rs: 'dns', cf: { shirt_size: 'S', shuttle_wave: '04:00 台北車站東三門' } }),
      // 已報名待繳費 (2 位：團體報名 GRP26-8801)
      mkP({ pid: 'TUR-20260003', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: '', gc: 'GRP26-8801', gn: '東京超馬團', name: 'Tanaka Kenji', id: 'JP99887766', g: 'M', dob: '1985-03-14', nat: 'JPN', ph: '0911223344', em: 'kenji@jp-run.jp', city: '離島 / 海外', eName: 'Tanaka Yuko', amt: 1800, l5: '77654', ps: 'UNPAID', chk: 'pending', rs: 'dns', ca: '2026-10-05 14:20:00', cf: { shirt_size: 'L', shuttle_wave: '04:00 台北車站東三門' } }),
      mkP({ pid: 'TUR-20260004', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: '', gc: 'GRP26-8801', gn: '東京超馬團', name: '張家豪', id: 'B120123453', g: 'M', dob: '1995-11-02', nat: 'TWN', ph: '0955667788', em: 'chang@tur.tw', city: '台中市', eName: '張媽媽', amt: 2050, l5: '77654', ps: 'UNPAID', chk: 'pending', rs: 'dns', ca: '2026-10-05 14:21:00', cf: { shirt_size: 'XL', shuttle_wave: '04:00 台北車站東三門' } }),
      // 中途棄賽 DNF (1 位：已過 CP1 後抽筋棄賽)
      mkP({ pid: 'TUR-20260016', ev: 'TUR-2026-50K', cat: 'CAT-100K', bib: 'U007', name: '周柏諺', id: 'F123456789', g: 'M', dob: '1983-07-14', nat: 'TWN', ph: '0939112244', em: 'chou@tur.tw', city: '新北市', rem: 'CP1 後右小腿拉傷申請棄賽', amt: 2600, l5: '90812', ps: 'PAID', uid: '04:55:66:77:11', chk: 'checked_in', rs: 'dnf', cf: { shirt_size: 'L', shuttle_wave: '不需接駁' } }),
      // 已取消報名 CANCELLED (1 位)
      mkP({ pid: 'TUR-20260017', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: '', name: '謝佳蓉', id: 'A221122334', g: 'F', dob: '1992-09-09', nat: 'TWN', ph: '0921556677', em: 'hsieh@tur.tw', city: '台北市', rem: '因行程衝突已申請退費取消', amt: 1800, ps: 'CANCELLED', chk: 'pending', rs: 'dns' }),
      // 外部名單匯入範例 (2 位：非系統報名、賽中匯入加入計時)
      mkP({ pid: 'EXT-20260018', ev: 'TUR-2026-50K', cat: 'CAT-50K', bib: 'A007', name: '林大為', id: 'A128877669', g: 'M', dob: '1986-04-22', nat: 'TWN', ph: '0916223344', em: 'dawei@ext.tw', city: '新竹市', rem: '外部報名平台匯入（中途加入執行）', amt: 0, pm: 'EXTERNAL_IMPORT', pt: 'EXTERNAL', ps: 'PAID', uid: '04:66:77:88:12', chk: 'checked_in', rs: 'on_track', cf: { shirt_size: 'L', shuttle_wave: '不需接駁' } }),
      mkP({ pid: 'EXT-20260019', ev: 'TUR-2026-50K', cat: 'CAT-100K', bib: 'U008', name: '端木晴', id: 'F229900112', g: 'F', dob: '1990-07-07', nat: 'TWN', ph: '0923445566', em: 'duanmu@ext.tw', city: '宜蘭縣', rem: '外部協會邀請選手匯入', amt: 0, pm: 'EXTERNAL_IMPORT', pt: 'EXTERNAL', ps: 'PAID', uid: '04:66:77:88:13', chk: 'checked_in', rs: 'finished', cf: { shirt_size: 'M', shuttle_wave: '不需接駁' } }),

      // ========= 活動 2: TUR-2026-12H（12H 繞圈進行中・PAYUNi 專屬管制，12 位全階段） =========
      mkP({ pid: 'TUR-20260005', ev: 'TUR-2026-12H', cat: 'CAT-12H', bib: 'L001', name: '王超馬', id: 'E121234565', g: 'M', dob: '1982-07-08', nat: 'TWN', ph: '0919888777', em: 'wang@tur.tw', city: '高雄市', amt: 2200, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110101', tn: '26110100101', ps: 'PAID', uid: '04:C3:4D:77:30', chk: 'checked_in', rs: 'on_track' }),
      mkP({ pid: 'TUR-12H-002', ev: 'TUR-2026-12H', cat: 'CAT-12H', bib: 'L002', name: '陳怡君', id: 'F221234561', g: 'F', dob: '1989-04-21', nat: 'TWN', ph: '0922113355', em: 'yichun@tur.tw', city: '新北市', amt: 2200, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110102', tn: '26110100102', ps: 'PAID', uid: '04:AA:11:22:33', chk: 'checked_in', rs: 'on_track' }),
      mkP({ pid: 'TUR-12H-003', ev: 'TUR-2026-12H', cat: 'CAT-6H', bib: 'S001', name: '劉哲維', id: 'A129876541', g: 'M', dob: '1991-01-12', nat: 'TWN', ph: '0936778899', em: 'liu@tur.tw', city: '台北市', amt: 1500, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110103', tn: '26110100103', ps: 'PAID', uid: '04:BB:22:33:44', chk: 'checked_in', rs: 'finished' }),
      mkP({ pid: 'TUR-12H-004', ev: 'TUR-2026-12H', cat: 'CAT-6H', bib: 'S002', name: 'Sato Yuki', id: 'JP55443322', g: 'F', dob: '1993-08-08', nat: 'JPN', ph: '0915223344', em: 'yuki@jp.run', city: '離島 / 海外', amt: 1500, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110104', tn: '26110100104', ps: 'PAID', uid: '04:CC:33:44:55', chk: 'checked_in', rs: 'finished' }),
      mkP({ pid: 'TUR-12H-005', ev: 'TUR-2026-12H', cat: 'CAT-12H', bib: 'L003', name: '郭俊宏', id: 'H121122338', g: 'M', dob: '1980-12-19', nat: 'TWN', ph: '0933887766', em: 'kuo@tur.tw', city: '桃園市', amt: 2200, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110105', ps: 'PAID', uid: '04:DD:44:55:66', chk: 'checked_in', rs: 'dns' }),
      mkP({ pid: 'TUR-12H-006', ev: 'TUR-2026-12H', cat: 'CAT-6H', bib: 'S003', name: '楊雅雯', id: 'B223344551', g: 'F', dob: '1995-05-03', nat: 'TWN', ph: '0955112233', em: 'yang@tur.tw', city: '台中市', amt: 1500, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110106', ps: 'PAID', chk: 'pending', rs: 'dns' }),
      mkP({ pid: 'TUR-12H-007', ev: 'TUR-2026-12H', cat: 'CAT-12H', bib: '', gc: 'GRP26-1209', gn: '大安晨跑團', name: '何宗霖', id: 'A125566773', g: 'M', dob: '1987-02-25', nat: 'TWN', ph: '0920445566', em: 'ho@tur.tw', city: '台北市', amt: 2200, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110107', ps: 'UNPAID', chk: 'pending', rs: 'dns' }),
      mkP({ pid: 'TUR-12H-008', ev: 'TUR-2026-12H', cat: 'CAT-12H', bib: 'L004', name: '徐國華', id: 'J123456786', g: 'M', dob: '1978-09-14', nat: 'TWN', ph: '0910998877', em: 'hsu2@tur.tw', city: '新竹縣', amt: 2200, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110108', ps: 'PAID', uid: '04:EE:55:66:77', chk: 'checked_in', rs: 'dnf' }),
      mkP({ pid: 'TUR-12H-009', ev: 'TUR-2026-12H', cat: 'CAT-12H', bib: 'L005', name: '馬克思', id: 'DE77112233', g: 'M', dob: '1984-11-11', nat: 'DEU', ph: '0971112233', em: 'markus@de.run', city: '離島 / 海外', amt: 2200, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110109', ps: 'PAID', uid: '04:FF:66:77:88', chk: 'checked_in', rs: 'on_track' }),
      mkP({ pid: 'TUR-12H-010', ev: 'TUR-2026-12H', cat: 'CAT-6H', bib: 'S004', name: '呂佩蓉', id: 'F224455667', g: 'F', dob: '1992-03-08', nat: 'TWN', ph: '0925667788', em: 'lupr@tur.tw', city: '新北市', amt: 1500, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110110', ps: 'PAID', uid: '04:10:20:30:40', chk: 'checked_in', rs: 'finished' }),
      mkP({ pid: 'TUR-12H-011', ev: 'TUR-2026-12H', cat: 'CAT-12H', bib: '', gc: 'GRP26-1209', gn: '大安晨跑團', name: '范姜宇', id: 'H124455661', g: 'M', dob: '1988-08-19', nat: 'TWN', ph: '0931223344', em: 'fanjiang@tur.tw', city: '桃園市', amt: 2200, pm: 'ONLINE_PAYUNi', mtn: 'PU2026110111', ps: 'PENDING_PAY', chk: 'pending', rs: 'dns' }),
      mkP({ pid: 'TUR-12H-012', ev: 'TUR-2026-12H', cat: 'CAT-6H', bib: '', name: '賴怡婷', id: 'B226677882', g: 'F', dob: '1996-06-30', nat: 'TWN', ph: '0952334455', em: 'lai@tur.tw', city: '台中市', rem: '線上申請取消退費', amt: 1500, pm: 'ONLINE_PAYUNi', ps: 'CANCELLED', chk: 'pending', rs: 'dns' }),

      // ========= 活動 3: TUR-2026-W800（高雄八百壯士 100K 報名階段・雙因子查改與對帳示範，8 位） =========
      mkP({ pid: 'TUR-W800-001', ev: 'TUR-2026-W800', cat: 'CAT-W800', bib: 'W001', name: '葉志豪', id: 'E123344552', g: 'M', dob: '1985-06-18', nat: 'TWN', ph: '0918776655', em: 'yeh@tur.tw', city: '高雄市', amt: 2500, l5: '10293', ps: 'PAID', chk: 'pending', rs: 'dns', cf: { shirt_size: 'L', headlamp_check: '已自備雙頭燈', dropbag_note: 'CP2 放能量膠' } }),
      mkP({ pid: 'TUR-W800-002', ev: 'TUR-2026-W800', cat: 'CAT-W800', bib: 'W002', name: '洪佳玲', id: 'S223456784', g: 'F', dob: '1990-10-10', nat: 'TWN', ph: '0927889900', em: 'hung@tur.tw', city: '屏東縣', amt: 2500, l5: '65432', ps: 'PAID', chk: 'pending', rs: 'dns', cf: { shirt_size: 'S', headlamp_check: '已自備雙頭燈' } }),
      mkP({ pid: 'TUR-W800-003', ev: 'TUR-2026-W800', cat: 'CAT-W800', bib: '', gc: 'GRP26-9901', gn: '高雄港都超馬隊', name: '潘威廷', id: 'E126677884', g: 'M', dob: '1988-03-03', nat: 'TWN', ph: '0938112299', em: 'pan@tur.tw', city: '高雄市', amt: 2500, l5: '77123', ps: 'UNPAID', chk: 'pending', rs: 'dns', cf: { shirt_size: 'XL', headlamp_check: '現場租借' } }),
      mkP({ pid: 'TUR-W800-004', ev: 'TUR-2026-W800', cat: 'CAT-W800', bib: '', gc: 'GRP26-9901', gn: '高雄港都超馬隊', name: '蘇婉瑜', id: 'E227788995', g: 'F', dob: '1992-07-29', nat: 'TWN', ph: '0963223344', em: 'su@tur.tw', city: '高雄市', amt: 2500, l5: '77123', ps: 'UNPAID', chk: 'pending', rs: 'dns', cf: { shirt_size: 'M', headlamp_check: '已自備雙頭燈' } }),
      mkP({ pid: 'TUR-W800-005', ev: 'TUR-2026-W800', cat: 'CAT-W50', bib: 'G001', name: '鍾明憲', id: 'D125544339', g: 'M', dob: '1983-01-15', nat: 'TWN', ph: '0911445566', em: 'chung@tur.tw', city: '台南市', amt: 1700, l5: '54329', ps: 'PAID', chk: 'pending', rs: 'dns', cf: { shirt_size: 'L', headlamp_check: '已自備雙頭燈' } }),
      mkP({ pid: 'TUR-W800-006', ev: 'TUR-2026-W800', cat: 'CAT-W50', bib: '', name: '江品潔', id: 'T221133557', g: 'F', dob: '1994-11-22', nat: 'TWN', ph: '0929334455', em: 'chiang@tur.tw', city: '屏東縣', amt: 1950, addons: '["會場接駁專車"]', l5: '88001', ps: 'UNPAID', chk: 'pending', rs: 'dns', cf: { shirt_size: 'S', headlamp_check: '現場租借' } }),
      mkP({ pid: 'TUR-W800-007', ev: 'TUR-2026-W800', cat: 'CAT-W800', bib: 'W003', name: '歐陽鋒', id: 'E129988771', g: 'M', dob: '1979-09-09', nat: 'TWN', ph: '0932889911', em: 'oyf@tur.tw', city: '高雄市', amt: 2650, addons: '["獎牌雷射刻字"]', l5: '33219', ps: 'PAID', chk: 'pending', rs: 'dns', cf: { shirt_size: '2XL', headlamp_check: '已自備雙頭燈' } }),
      mkP({ pid: 'TUR-W800-008', ev: 'TUR-2026-W800', cat: 'CAT-W50', bib: '', name: '蕭博仁', id: 'E124433221', g: 'M', dob: '1991-05-05', nat: 'TWN', ph: '0958112233', em: 'hsiao@tur.tw', city: '嘉義市', rem: '待轉帳填報末五碼', amt: 1700, l5: '', ps: 'UNPAID', chk: 'pending', rs: 'dns' }),

      // ========= 活動 4: TUR-2026-EARLY6H（花蓮 6H 報名截止・晶片發卡與報到整備示範，8 位） =========
      mkP({ pid: 'TUR-E6H-001', ev: 'TUR-2026-EARLY6H', cat: 'CAT-E6H', bib: 'H001', name: '游智翔', id: 'U123456781', g: 'M', dob: '1987-02-14', nat: 'TWN', ph: '0912111222', em: 'yu@tur.tw', city: '花蓮縣', amt: 1400, pm: 'ONLINE_PAYUNi', mtn: 'PU2026091001', ps: 'PAID', uid: '04:A0:01:02:03', chk: 'checked_in', rs: 'dns' }),
      mkP({ pid: 'TUR-E6H-002', ev: 'TUR-2026-EARLY6H', cat: 'CAT-E6H', bib: 'H002', name: '彭郁婷', id: 'U223456782', g: 'F', dob: '1992-08-25', nat: 'TWN', ph: '0922333444', em: 'peng@tur.tw', city: '花蓮縣', amt: 1400, pm: 'ONLINE_PAYUNi', mtn: 'PU2026091002', ps: 'PAID', uid: '04:A0:01:02:04', chk: 'checked_in', rs: 'dns' }),
      mkP({ pid: 'TUR-E6H-003', ev: 'TUR-2026-EARLY6H', cat: 'CAT-E6H', bib: 'H003', name: '林聖傑', id: 'V123456783', g: 'M', dob: '1985-11-30', nat: 'TWN', ph: '0933555666', em: 'linsj@tur.tw', city: '台東縣', amt: 1400, pm: 'ONLINE_PAYUNi', mtn: 'PU2026091003', ps: 'PAID', uid: '04:A0:01:02:05', chk: 'pending', rs: 'dns' }),
      mkP({ pid: 'TUR-E6H-004', ev: 'TUR-2026-EARLY6H', cat: 'CAT-E6H', bib: 'H004', name: '曾雅琪', id: 'G223456784', g: 'F', dob: '1993-04-12', nat: 'TWN', ph: '0955777888', em: 'tsengyq@tur.tw', city: '宜蘭縣', amt: 1400, pm: 'ONLINE_PAYUNi', mtn: 'PU2026091004', ps: 'PAID', uid: '', chk: 'pending', rs: 'dns' }),
      mkP({ pid: 'TUR-E6H-005', ev: 'TUR-2026-EARLY6H', cat: 'CAT-E3H', bib: 'C001', name: '柯宇倫', id: 'A127766554', g: 'M', dob: '1996-07-04', nat: 'TWN', ph: '0966888999', em: 'ko@tur.tw', city: '台北市', amt: 950, pm: 'ONLINE_PAYUNi', mtn: 'PU2026091005', ps: 'PAID', uid: '04:A0:01:02:06', chk: 'checked_in', rs: 'dns' }),
      mkP({ pid: 'TUR-E6H-006', ev: 'TUR-2026-EARLY6H', cat: 'CAT-E3H', bib: 'C002', name: '莊惠雯', id: 'F226655443', g: 'F', dob: '1990-12-20', nat: 'TWN', ph: '0977999000', em: 'chuang@tur.tw', city: '新北市', amt: 950, pm: 'ONLINE_PAYUNi', mtn: 'PU2026091006', ps: 'PAID', uid: '', chk: 'pending', rs: 'dns' }),
      mkP({ pid: 'TUR-E6H-007', ev: 'TUR-2026-EARLY6H', cat: 'CAT-E3H', bib: 'C003', name: 'David Chen', id: 'CA33445566', g: 'M', dob: '1988-09-18', nat: 'CAN', ph: '0988000111', em: 'david@ca.run', city: '離島 / 海外', amt: 950, pm: 'ONLINE_PAYUNi', mtn: 'PU2026091007', ps: 'PAID', uid: '', chk: 'pending', rs: 'dns' }),
      mkP({ pid: 'TUR-E6H-008', ev: 'TUR-2026-EARLY6H', cat: 'CAT-E6H', bib: '', name: '傅家豪', id: 'U128899776', g: 'M', dob: '1984-03-27', nat: 'TWN', ph: '0919001122', em: 'fu@tur.tw', city: '花蓮縣', rem: '逾期未付款', amt: 1400, pm: 'ONLINE_PAYUNi', ps: 'UNPAID', chk: 'pending', rs: 'dns' }),

      // ========= 活動 5: TUR-2026-FIN100（已結案陽明山 100K 八百壯士賽，10 位：7 完賽開放印證書 / 2 DNF / 1 DNS） =========
      mkP({ pid: 'TUR-FIN-001', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN100', bib: 'K001', name: '陳志明', id: 'A123456789', g: 'M', dob: '1988-05-12', nat: 'TWN', ph: '0912345678', em: 'chen@tur.tw', city: '台北市', amt: 2600, l5: '88123', ps: 'PAID', uid: '04:A1:2B:99:10', chk: 'checked_in', rs: 'finished', paidAt: '2026-02-01 12:00:00' }),
      mkP({ pid: 'TUR-FIN-002', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN100', bib: 'K002', name: '司馬青雲', id: 'E121234565', g: 'M', dob: '1982-07-08', nat: 'TWN', ph: '0919888777', em: 'sima@tur.tw', city: '高雄市', amt: 2600, l5: '45678', ps: 'PAID', uid: '04:C3:4D:77:30', chk: 'checked_in', rs: 'finished', pen: 120, paidAt: '2026-02-05 15:00:00' }),
      mkP({ pid: 'TUR-FIN-004', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN100', bib: 'K003', name: '諸葛明', id: 'A124455668', g: 'M', dob: '1986-08-18', nat: 'TWN', ph: '0912998811', em: 'zhuge@tur.tw', city: '新北市', amt: 2600, l5: '66778', ps: 'PAID', uid: '04:99:88:77:66', chk: 'checked_in', rs: 'finished', paidAt: '2026-02-08 10:00:00' }),
      mkP({ pid: 'TUR-FIN-007', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN100', bib: 'K005', name: '上官婉兒', id: 'A228877665', g: 'F', dob: '1990-06-06', nat: 'TWN', ph: '0928112233', em: 'shangguan@tur.tw', city: '台北市', amt: 2600, l5: '77889', ps: 'PAID', uid: '04:88:77:66:55', chk: 'checked_in', rs: 'finished', paidAt: '2026-02-09 09:00:00' }),
      mkP({ pid: 'TUR-FIN-003', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN50', bib: 'F001', name: '歐陽晴', id: 'F223456786', g: 'F', dob: '1991-09-20', nat: 'TWN', ph: '0922334455', em: 'ouyang@tur.tw', city: '新北市', diet: '素', amt: 1800, l5: '54321', ps: 'PAID', uid: '04:B2:3C:88:20', chk: 'checked_in', rs: 'finished', paidAt: '2026-02-06 09:30:00' }),
      mkP({ pid: 'TUR-FIN-008', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN50', bib: 'F003', name: '林雅婷', id: 'A223456781', g: 'F', dob: '1993-04-15', nat: 'TWN', ph: '0932112233', em: 'linyt@tur.tw', city: '桃園市', amt: 1800, l5: '33441', ps: 'PAID', uid: '04:B2:3C:88:21', chk: 'checked_in', rs: 'finished', paidAt: '2026-02-07 10:15:00' }),
      mkP({ pid: 'TUR-FIN-009', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN50', bib: 'F004', name: 'Tanaka Kenji', id: 'JP99887766', g: 'M', dob: '1985-03-14', nat: 'JPN', ph: '0911223344', em: 'kenji@jp-run.jp', city: '離島 / 海外', amt: 1800, l5: '99112', ps: 'PAID', uid: '04:B2:3C:88:22', chk: 'checked_in', rs: 'finished', paidAt: '2026-02-08 11:20:00' }),
      mkP({ pid: 'TUR-FIN-005', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN100', bib: 'K004', name: '高志強', id: 'B127788990', g: 'M', dob: '1981-04-04', nat: 'TWN', ph: '0931667788', em: 'kao@tur.tw', city: '台中市', amt: 2600, l5: '22334', ps: 'PAID', uid: '04:77:66:55:44', chk: 'checked_in', rs: 'dnf', paidAt: '2026-02-09 11:00:00' }),
      mkP({ pid: 'TUR-FIN-010', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN50', bib: 'F005', name: '吳俊傑', id: 'C126655442', g: 'M', dob: '1987-07-17', nat: 'TWN', ph: '0915667788', em: 'wujj@tur.tw', city: '基隆市', rem: 'CP1 扭傷退賽', amt: 1800, l5: '44332', ps: 'PAID', uid: '04:77:66:55:45', chk: 'checked_in', rs: 'dnf', paidAt: '2026-02-09 16:00:00' }),
      mkP({ pid: 'TUR-FIN-006', ev: 'TUR-2026-FIN100', cat: 'CAT-FIN50', bib: 'F002', name: '曾詩涵', id: 'F228899002', g: 'F', dob: '1994-12-01', nat: 'TWN', ph: '0926554433', em: 'tseng@tur.tw', city: '台北市', amt: 1800, l5: '88990', ps: 'PAID', chk: 'pending', rs: 'dns', paidAt: '2026-02-10 14:00:00' }),

      // ========= 活動 6: TUR-2026-FIN24H（已結案台南 24H 跨夜繞圈，8 位：6 完賽 / 1 DNF / 1 DNS） =========
      mkP({ pid: 'TUR-F24-001', ev: 'TUR-2026-FIN24H', cat: 'CAT-FIN24H', bib: 'T001', name: 'Sarah Miller', id: 'US44556677', g: 'F', dob: '1990-02-18', nat: 'USA', ph: '0988776655', em: 'sarah@ultra.us', city: '台北市', diet: '素', amt: 2800, pm: 'ONLINE_PAYUNi', mtn: 'PU20260401', ps: 'PAID', uid: '04:D4:5E:66:40', chk: 'checked_in', rs: 'finished', paidAt: '2026-04-01 08:00:00' }),
      mkP({ pid: 'TUR-F24-002', ev: 'TUR-2026-FIN24H', cat: 'CAT-FIN24H', bib: 'T002', name: '林宏達', id: 'D123456783', g: 'M', dob: '1983-05-20', nat: 'TWN', ph: '0917223344', em: 'linhd@tur.tw', city: '台南市', amt: 2800, pm: 'ONLINE_PAYUNi', mtn: 'PU20260402', ps: 'PAID', uid: '04:D4:5E:66:42', chk: 'checked_in', rs: 'finished', paidAt: '2026-04-02 09:00:00' }),
      mkP({ pid: 'TUR-F24-003', ev: 'TUR-2026-FIN24H', cat: 'CAT-FIN24H', bib: 'T003', name: '王淑芬', id: 'D224567891', g: 'F', dob: '1987-11-11', nat: 'TWN', ph: '0928334455', em: 'wangsf@tur.tw', city: '台南市', amt: 2800, pm: 'ONLINE_PAYUNi', mtn: 'PU20260403', ps: 'PAID', uid: '04:D4:5E:66:43', chk: 'checked_in', rs: 'finished', paidAt: '2026-04-03 10:00:00' }),
      mkP({ pid: 'TUR-F24-005', ev: 'TUR-2026-FIN24H', cat: 'CAT-FIN12H', bib: 'N001', name: '謝明哲', id: 'D129988112', g: 'M', dob: '1986-02-28', nat: 'TWN', ph: '0913445566', em: 'hsiehmz@tur.tw', city: '台南市', amt: 2100, pm: 'ONLINE_PAYUNi', mtn: 'PU20260405', ps: 'PAID', uid: '04:D4:5E:66:45', chk: 'checked_in', rs: 'finished', paidAt: '2026-04-05 10:00:00' }),
      mkP({ pid: 'TUR-F24-006', ev: 'TUR-2026-FIN24H', cat: 'CAT-FIN12H', bib: 'N002', name: '許芳瑜', id: 'E221122339', g: 'F', dob: '1991-07-19', nat: 'TWN', ph: '0924556677', em: 'hsufy@tur.tw', city: '高雄市', amt: 2100, pm: 'ONLINE_PAYUNi', mtn: 'PU20260406', ps: 'PAID', uid: '04:D4:5E:66:46', chk: 'checked_in', rs: 'finished', paidAt: '2026-04-06 11:00:00' }),
      mkP({ pid: 'TUR-F24-007', ev: 'TUR-2026-FIN24H', cat: 'CAT-FIN12H', bib: 'N003', name: 'Kim Min-Jae', id: 'KR88221100', g: 'M', dob: '1992-01-30', nat: 'KOR', ph: '0972334411', em: 'minjae@kr-run.kr', city: '離島 / 海外', amt: 2100, pm: 'ONLINE_PAYUNi', mtn: 'PU20260407', ps: 'PAID', uid: '04:D4:5E:66:47', chk: 'checked_in', rs: 'finished', paidAt: '2026-04-07 12:00:00' }),
      mkP({ pid: 'TUR-F24-004', ev: 'TUR-2026-FIN24H', cat: 'CAT-FIN24H', bib: 'T004', name: '張哲銘', id: 'E128899001', g: 'M', dob: '1979-03-27', nat: 'TWN', ph: '0937445566', em: 'changzm@tur.tw', city: '高雄市', amt: 2800, pm: 'ONLINE_PAYUNi', mtn: 'PU20260404', ps: 'PAID', uid: '04:D4:5E:66:44', chk: 'checked_in', rs: 'dnf', paidAt: '2026-04-04 11:00:00' }),
      mkP({ pid: 'TUR-F24-008', ev: 'TUR-2026-FIN24H', cat: 'CAT-FIN12H', bib: 'N004', name: '蔡宜蓁', id: 'D229900118', g: 'F', dob: '1995-09-02', nat: 'TWN', ph: '0961223344', em: 'tsaiyz@tur.tw', city: '台南市', amt: 2100, pm: 'ONLINE_PAYUNi', mtn: 'PU20260408', ps: 'PAID', chk: 'pending', rs: 'dns', paidAt: '2026-04-08 15:00:00' })
    ];

    const timingLogs = [
      // === 活動 1: TUR-2026-50K（2026-11-26 05:00:00 起跑，完整展現各管制節點動態進度） ===
      // A001 陳志明 (50K 已完賽)
      { logId: 'LOG-50K-01', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'A001', idCardHash: '', sensedTime: '2026-11-26 07:18:15', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-02', eventId: 'TUR-2026-50K', stationCode: 'FINISH', bibNumber: 'A001', idCardHash: '', sensedTime: '2026-11-26 09:42:30', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      // A002 林雅婷 (50K 已完賽)
      { logId: 'LOG-50K-03', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'A002', idCardHash: '', sensedTime: '2026-11-26 07:35:40', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-04', eventId: 'TUR-2026-50K', stationCode: 'FINISH', bibNumber: 'A002', idCardHash: '', sensedTime: '2026-11-26 10:28:12', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      // U001 歐陽晴 (100K 八百壯士 已完賽)
      { logId: 'LOG-50K-05', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'U001', idCardHash: '', sensedTime: '2026-11-26 07:22:08', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-06', eventId: 'TUR-2026-50K', stationCode: 'CP2', bibNumber: 'U001', idCardHash: '', sensedTime: '2026-11-26 10:05:45', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-07', eventId: 'TUR-2026-50K', stationCode: 'FINISH', bibNumber: 'U001', idCardHash: '', sensedTime: '2026-11-26 15:18:20', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      // U002 司馬青雲 (100K 八百壯士 已完賽)
      { logId: 'LOG-50K-08', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'U002', idCardHash: '', sensedTime: '2026-11-26 07:29:50', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-09', eventId: 'TUR-2026-50K', stationCode: 'CP2', bibNumber: 'U002', idCardHash: '', sensedTime: '2026-11-26 10:24:10', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-10', eventId: 'TUR-2026-50K', stationCode: 'FINISH', bibNumber: 'U002', idCardHash: '', sensedTime: '2026-11-26 15:54:05', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      // U003 黃冠宇 (100K 賽道進行中 — 已過 CP2 往終點)
      { logId: 'LOG-50K-11', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'U003', idCardHash: '', sensedTime: '2026-11-26 07:48:11', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-12', eventId: 'TUR-2026-50K', stationCode: 'CP2', bibNumber: 'U003', idCardHash: '', sensedTime: '2026-11-26 10:56:32', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      // A003 Sarah Miller (50K 賽道進行中 — 已過 CP1 往終點)
      { logId: 'LOG-50K-13', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'A003', idCardHash: '', sensedTime: '2026-11-26 07:52:44', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      // U004 吳承翰 (100K 賽道進行中 — 已過 CP2)
      { logId: 'LOG-50K-14', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'U004', idCardHash: '', sensedTime: '2026-11-26 08:04:19', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-15', eventId: 'TUR-2026-50K', stationCode: 'CP2', bibNumber: 'U004', idCardHash: '', sensedTime: '2026-11-26 11:31:05', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      // A004 Kim Min-Jae (50K 賽道進行中 — 剛過 CP1)
      { logId: 'LOG-50K-16', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'A004', idCardHash: '', sensedTime: '2026-11-26 08:19:02', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      // U007 周柏諺 (100K DNF — 過 CP1 後抽筋棄賽)
      { logId: 'LOG-50K-17', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'U007', idCardHash: '', sensedTime: '2026-11-26 08:28:40', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '於 CP1 後回報退賽' },
      // A007 林大為 (外部名單匯入中途加入，手動補登 CP1)
      { logId: 'LOG-50K-18', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'A007', idCardHash: '', sensedTime: '2026-11-26 08:11:25', lapCount: 0, operator: 'cp1', source: 'manual', isValid: true, note: '外部匯入選手・晶片異常由站長手動補登' },
      // U008 端木晴 (外部名單匯入已完賽)
      { logId: 'LOG-50K-19', eventId: 'TUR-2026-50K', stationCode: 'CP1', bibNumber: 'U008', idCardHash: '', sensedTime: '2026-11-26 07:38:00', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-20', eventId: 'TUR-2026-50K', stationCode: 'CP2', bibNumber: 'U008', idCardHash: '', sensedTime: '2026-11-26 10:42:15', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-50K-21', eventId: 'TUR-2026-50K', stationCode: 'FINISH', bibNumber: 'U008', idCardHash: '', sensedTime: '2026-11-26 16:12:30', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '外部匯入完賽' },

      // === 活動 2: TUR-2026-12H（2026-11-26 06:00:00 起跑，繞圈進行中、手動補登與超時圈範例） ===
      { logId: 'LOG-12H-01', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L001', idCardHash: '', sensedTime: '2026-11-26 06:06:12', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-02', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L001', idCardHash: '', sensedTime: '2026-11-26 06:12:30', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-03', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L001', idCardHash: '', sensedTime: '2026-11-26 06:18:55', lapCount: 3, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-04', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L001', idCardHash: '', sensedTime: '2026-11-26 06:25:18', lapCount: 4, operator: 'lap01', source: 'manual', isValid: true, note: '雨天晶片未感應手動補圈' },
      { logId: 'LOG-12H-05', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L001', idCardHash: '', sensedTime: '2026-11-26 06:31:40', lapCount: 5, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-06', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L002', idCardHash: '', sensedTime: '2026-11-26 06:07:05', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-07', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L002', idCardHash: '', sensedTime: '2026-11-26 06:14:15', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-08', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L002', idCardHash: '', sensedTime: '2026-11-26 06:21:30', lapCount: 3, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-15', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L005', idCardHash: '', sensedTime: '2026-11-26 06:06:50', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-16', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L005', idCardHash: '', sensedTime: '2026-11-26 06:13:40', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-09', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'S001', idCardHash: '', sensedTime: '2026-11-26 06:05:40', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-10', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'S001', idCardHash: '', sensedTime: '2026-11-26 09:12:15', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-11', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'S001', idCardHash: '', sensedTime: '2026-11-26 11:54:20', lapCount: 3, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-17', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'S001', idCardHash: '', sensedTime: '2026-11-26 12:04:10', lapCount: 4, operator: 'lap01', source: 'nfc', isValid: false, note: '6H 限時已過・超時圈不計入有效里程' },
      { logId: 'LOG-12H-12', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'S002', idCardHash: '', sensedTime: '2026-11-26 06:06:30', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-13', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'S002', idCardHash: '', sensedTime: '2026-11-26 11:48:10', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-18', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'S004', idCardHash: '', sensedTime: '2026-11-26 06:08:10', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-19', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'S004', idCardHash: '', sensedTime: '2026-11-26 11:50:45', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-12H-14', eventId: 'TUR-2026-12H', stationCode: 'LAP', bibNumber: 'L004', idCardHash: '', sensedTime: '2026-11-26 06:08:50', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '膝蓋不適申請退賽' },

      // === 活動 5: 已結案陽明山 100K 完整各站紀錄（7 完賽開放印證書 + 2 DNF） ===
      { logId: 'LOG-F100-1', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', bibNumber: 'K001', idCardHash: '', sensedTime: '2026-04-18 07:45:12', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-2', eventId: 'TUR-2026-FIN100', stationCode: 'CP2', bibNumber: 'K001', idCardHash: '', sensedTime: '2026-04-18 11:18:40', lapCount: 0, operator: 'cp2', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-3', eventId: 'TUR-2026-FIN100', stationCode: 'FINISH', bibNumber: 'K001', idCardHash: '', sensedTime: '2026-04-18 14:52:05', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-4', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', bibNumber: 'K002', idCardHash: '', sensedTime: '2026-04-18 08:02:10', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-5', eventId: 'TUR-2026-FIN100', stationCode: 'CP2', bibNumber: 'K002', idCardHash: '', sensedTime: '2026-04-18 11:55:20', lapCount: 0, operator: 'cp2', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-6', eventId: 'TUR-2026-FIN100', stationCode: 'FINISH', bibNumber: 'K002', idCardHash: '', sensedTime: '2026-04-18 16:10:33', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-9', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', bibNumber: 'K003', idCardHash: '', sensedTime: '2026-04-18 08:15:30', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-10', eventId: 'TUR-2026-FIN100', stationCode: 'CP2', bibNumber: 'K003', idCardHash: '', sensedTime: '2026-04-18 12:18:45', lapCount: 0, operator: 'cp2', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-11', eventId: 'TUR-2026-FIN100', stationCode: 'FINISH', bibNumber: 'K003', idCardHash: '', sensedTime: '2026-04-18 16:45:12', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-13', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', bibNumber: 'K005', idCardHash: '', sensedTime: '2026-04-18 08:22:00', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-14', eventId: 'TUR-2026-FIN100', stationCode: 'CP2', bibNumber: 'K005', idCardHash: '', sensedTime: '2026-04-18 12:40:18', lapCount: 0, operator: 'cp2', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-15', eventId: 'TUR-2026-FIN100', stationCode: 'FINISH', bibNumber: 'K005', idCardHash: '', sensedTime: '2026-04-18 17:20:44', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '女子百K 冠軍' },
      { logId: 'LOG-F100-7', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', bibNumber: 'F001', idCardHash: '', sensedTime: '2026-04-18 08:12:00', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-8', eventId: 'TUR-2026-FIN100', stationCode: 'FINISH', bibNumber: 'F001', idCardHash: '', sensedTime: '2026-04-18 10:14:22', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-16', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', bibNumber: 'F003', idCardHash: '', sensedTime: '2026-04-18 08:24:15', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-17', eventId: 'TUR-2026-FIN100', stationCode: 'FINISH', bibNumber: 'F003', idCardHash: '', sensedTime: '2026-04-18 10:42:09', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-18', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', bibNumber: 'F004', idCardHash: '', sensedTime: '2026-04-18 08:05:30', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-19', eventId: 'TUR-2026-FIN100', stationCode: 'FINISH', bibNumber: 'F004', idCardHash: '', sensedTime: '2026-04-18 09:58:40', lapCount: 0, operator: 'finish01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F100-12', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', bibNumber: 'K004', idCardHash: '', sensedTime: '2026-04-18 08:45:00', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: 'DNF 棄賽' },
      { logId: 'LOG-F100-20', eventId: 'TUR-2026-FIN100', stationCode: 'CP1', bibNumber: 'F005', idCardHash: '', sensedTime: '2026-04-18 08:52:10', lapCount: 0, operator: 'cp1', source: 'nfc', isValid: true, note: '扭傷棄賽' },

      // === 活動 6: 已結案台南 24H 跨夜（18:00 起跑 -> 隔日刷圈，6 完賽 + 1 DNF） ===
      { logId: 'LOG-F24-1', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'T001', idCardHash: '', sensedTime: '2026-05-23 18:06:10', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-2', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'T001', idCardHash: '', sensedTime: '2026-05-24 02:15:30', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '跨夜測試圈' },
      { logId: 'LOG-F24-3', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'T001', idCardHash: '', sensedTime: '2026-05-24 17:42:10', lapCount: 3, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-4', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'T002', idCardHash: '', sensedTime: '2026-05-23 18:05:50', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-5', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'T002', idCardHash: '', sensedTime: '2026-05-24 16:50:00', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-6', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'T003', idCardHash: '', sensedTime: '2026-05-23 18:07:30', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-8', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'N001', idCardHash: '', sensedTime: '2026-05-23 18:06:40', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-9', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'N001', idCardHash: '', sensedTime: '2026-05-24 05:32:10', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-10', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'N002', idCardHash: '', sensedTime: '2026-05-23 18:07:15', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-11', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'N002', idCardHash: '', sensedTime: '2026-05-24 05:45:20', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-12', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'N003', idCardHash: '', sensedTime: '2026-05-23 18:05:30', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-13', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'N003', idCardHash: '', sensedTime: '2026-05-24 05:18:55', lapCount: 2, operator: 'lap01', source: 'nfc', isValid: true, note: '' },
      { logId: 'LOG-F24-7', eventId: 'TUR-2026-FIN24H', stationCode: 'LAP', bibNumber: 'T004', idCardHash: '', sensedTime: '2026-05-23 21:10:00', lapCount: 1, operator: 'lap01', source: 'nfc', isValid: true, note: '夜間退賽' }
    ];

    const historyResults = [
      { historyId: 'HIS-2022-001', eventDate: '2022-11-19', eventName: '2022 TUR 東吳八百壯士 100K 超馬賽', categoryName: '100K 組', bibNumber: 'W005', name: '陳志明', nationality: 'TWN', idCardHash: 'demo-hash-chen', finishTime: '11:15:30', distanceKm: 100, lapCount: 0, overallRank: 9, catRank: 5, status: 'FINISHED', isWarrior800: true, remark: '首登百K 殿堂' },
      { historyId: 'HIS-2022-002', eventDate: '2022-11-19', eventName: '2022 TUR 東吳八百壯士 100K 超馬賽', categoryName: '100K 組', bibNumber: 'W008', name: '司馬青雲', nationality: 'TWN', idCardHash: 'demo-hash-sima', finishTime: '10:22:10', distanceKm: 100, lapCount: 0, overallRank: 3, catRank: 3, status: 'FINISHED', isWarrior800: true, remark: '男總三' },
      { historyId: 'HIS-2022-003', eventDate: '2022-06-12', eventName: '2022 TUR 花蓮 6H 海濱繞圈賽', categoryName: '6H 組', bibNumber: 'H015', name: '林宏達', nationality: 'TWN', idCardHash: 'demo-hash-linhd', finishTime: '05:54:20', distanceKm: 64.0, lapCount: 64, overallRank: 4, catRank: 2, status: 'FINISHED', isWarrior800: false, remark: '分組第二' },
      { historyId: 'HIS-2023-001', eventDate: '2023-11-18', eventName: '2023 TUR 東吳八百壯士 100K 超馬賽', categoryName: '100K 組', bibNumber: 'W012', name: '陳志明', nationality: 'TWN', idCardHash: 'demo-hash-chen', finishTime: '10:48:20', distanceKm: 100, lapCount: 0, overallRank: 5, catRank: 3, status: 'FINISHED', isWarrior800: true, remark: '二星達標' },
      { historyId: 'HIS-2023-002', eventDate: '2023-11-18', eventName: '2023 TUR 東吳八百壯士 100K 超馬賽', categoryName: '100K 組', bibNumber: 'W018', name: '司馬青雲', nationality: 'TWN', idCardHash: 'demo-hash-sima', finishTime: '09:58:15', distanceKm: 100, lapCount: 0, overallRank: 2, catRank: 2, status: 'FINISHED', isWarrior800: true, remark: '男總二' },
      { historyId: 'HIS-2023-003', eventDate: '2023-05-14', eventName: '2023 TUR 日月潭 50K 環湖超馬', categoryName: '50K 組', bibNumber: 'B022', name: '歐陽晴', nationality: 'TWN', idCardHash: 'demo-hash-ouyang', finishTime: '05:24:10', distanceKm: 50, lapCount: 0, overallRank: 8, catRank: 2, status: 'FINISHED', isWarrior800: false, remark: '女總二' },
      { historyId: 'HIS-2023-004', eventDate: '2023-11-18', eventName: '2023 TUR 東吳八百壯士 100K 超馬賽', categoryName: '100K 組', bibNumber: 'W031', name: '上官婉兒', nationality: 'TWN', idCardHash: 'demo-hash-shangguan', finishTime: '12:08:40', distanceKm: 100, lapCount: 0, overallRank: 11, catRank: 2, status: 'FINISHED', isWarrior800: true, remark: '女子百K 亞軍' },
      { historyId: 'HIS-2024-001', eventDate: '2024-11-16', eventName: '2024 TUR 東吳八百壯士 100K 超馬賽', categoryName: '100K 組', bibNumber: 'A101', name: '陳志明', nationality: 'TWN', idCardHash: 'demo-hash-chen', finishTime: '10:12:45', distanceKm: 100, lapCount: 0, overallRank: 3, catRank: 2, status: 'FINISHED', isWarrior800: true, remark: '個人 PB' },
      { historyId: 'HIS-2024-002', eventDate: '2024-11-16', eventName: '2024 TUR 東吳八百壯士 100K 超馬賽', categoryName: '100K 組', bibNumber: 'A109', name: 'Sarah Miller', nationality: 'USA', idCardHash: 'demo-hash-sarah', finishTime: '11:05:30', distanceKm: 100, lapCount: 0, overallRank: 7, catRank: 1, status: 'FINISHED', isWarrior800: true, remark: '女總一' },
      { historyId: 'HIS-2024-003', eventDate: '2024-03-24', eventName: '2024 TUR 台中 12H 繞圈超馬賽', categoryName: '12H 組', bibNumber: 'L044', name: '王超馬', nationality: 'TWN', idCardHash: 'demo-hash-wang', finishTime: '11:56:40', distanceKm: 112.0, lapCount: 112, overallRank: 2, catRank: 2, status: 'FINISHED', isWarrior800: true, remark: '繞圈破百K' },
      { historyId: 'HIS-2024-004', eventDate: '2024-09-08', eventName: '2024 TUR 墾丁 50K 海岸挑戰賽', categoryName: '50K 組', bibNumber: 'S088', name: '林雅婷', nationality: 'TWN', idCardHash: 'demo-hash-linyt', finishTime: '05:42:18', distanceKm: 50, lapCount: 0, overallRank: 12, catRank: 3, status: 'FINISHED', isWarrior800: false, remark: '分組前三' },
      { historyId: 'HIS-2024-005', eventDate: '2024-11-16', eventName: '2024 TUR 東吳八百壯士 100K 超馬賽', categoryName: '100K 組', bibNumber: 'A118', name: 'Tanaka Kenji', nationality: 'JPN', idCardHash: 'demo-hash-kenji', finishTime: '10:35:12', distanceKm: 100, lapCount: 0, overallRank: 4, catRank: 3, status: 'FINISHED', isWarrior800: true, remark: '日本國際跑者' },
      { historyId: 'HIS-2025-002', eventDate: '2025-04-20', eventName: '2025 台北 24H 超級馬拉松', categoryName: '24H 組', bibNumber: 'B208', name: '司馬青雲', nationality: 'TWN', idCardHash: 'demo-hash-sima', finishTime: '23:54:10', distanceKm: 148.5, lapCount: 148, overallRank: 1, catRank: 1, status: 'FINISHED', isWarrior800: true, remark: '破場地紀錄' },
      { historyId: 'HIS-2025-003', eventDate: '2025-10-12', eventName: '2025 TUR 宜蘭 50K 海岸超馬', categoryName: '50K 組', bibNumber: 'C055', name: '歐陽晴', nationality: 'TWN', idCardHash: 'demo-hash-ouyang', finishTime: '05:08:30', distanceKm: 50, lapCount: 0, overallRank: 5, catRank: 1, status: 'FINISHED', isWarrior800: false, remark: '女總一' },
      { historyId: 'HIS-2025-004', eventDate: '2025-12-07', eventName: '2025 TUR 花蓮太魯閣 100K 越野超馬', categoryName: '100K 組', bibNumber: 'W019', name: '諸葛明', nationality: 'TWN', idCardHash: 'demo-hash-zhuge', finishTime: '11:45:22', distanceKm: 100, lapCount: 0, overallRank: 6, catRank: 4, status: 'FINISHED', isWarrior800: true, remark: '八百壯士達標' },
      { historyId: 'HIS-2025-005', eventDate: '2025-12-07', eventName: '2025 TUR 花蓮太魯閣 100K 越野超馬', categoryName: '100K 組', bibNumber: 'W027', name: '歐陽晴', nationality: 'TWN', idCardHash: 'demo-hash-ouyang', finishTime: '11:20:05', distanceKm: 100, lapCount: 0, overallRank: 4, catRank: 1, status: 'FINISHED', isWarrior800: true, remark: '初百K 女總一' },
      { historyId: 'HIS-2025-006', eventDate: '2025-04-20', eventName: '2025 台北 24H 超級馬拉松', categoryName: '24H 組', bibNumber: 'B215', name: '林宏達', nationality: 'TWN', idCardHash: 'demo-hash-linhd', finishTime: '23:40:12', distanceKm: 126.0, lapCount: 126, overallRank: 4, catRank: 3, status: 'FINISHED', isWarrior800: true, remark: '跨夜百K' },
      { historyId: 'HIS-2025-007', eventDate: '2025-04-20', eventName: '2025 台北 24H 超級馬拉松', categoryName: '24H 組', bibNumber: 'B220', name: 'Sarah Miller', nationality: 'USA', idCardHash: 'demo-hash-sarah', finishTime: '23:51:00', distanceKm: 135.0, lapCount: 135, overallRank: 2, catRank: 1, status: 'FINISHED', isWarrior800: true, remark: '24H 女子冠軍' }
    ];

    return { users, globalConfig, events, categories, stations, participants, timingLogs, historyResults };
  }

  /* --------------------------------------------------------------------------
   * 8B. 6 場全生命週期隔離測試範本（距離賽 ×3＋計圈賽 ×3＝60 人；TEST-* 隔離前綴，一鍵建立／一鍵清除絕不影響承辦人正式資料）
   * -------------------------------------------------------------------------- */
  const TEST_SUITE_PREFIX = 'TEST-';

  function isTestSuiteId(val) {
    return /^TEST-/i.test(String(val || '').trim());
  }

  function isTestSuiteRecord(storeName, rec) {
    if (!rec || typeof rec !== 'object') return false;
    if (storeName === 'events') return isTestSuiteId(rec.eventId);
    if (storeName === 'categories') return isTestSuiteId(rec.catId) || isTestSuiteId(rec.eventId);
    if (storeName === 'stations') return isTestSuiteId(rec.stationId) || isTestSuiteId(rec.eventId);
    if (storeName === 'participants') {
      return isTestSuiteId(rec.participantId)
        || isTestSuiteId(rec.eventId)
        || /^(TURM-TEST-|BND-TEST-)/i.test(String(rec.merTradeNo || ''))
        || /^GRP-TEST-/i.test(String(rec.groupCode || ''));
    }
    if (storeName === 'timingLogs') return isTestSuiteId(rec.logId) || isTestSuiteId(rec.eventId);
    if (storeName === 'historyResults') return isTestSuiteId(rec.historyId) || isTestSuiteId(rec.eventId);
    if (storeName === 'users') return /^test_/i.test(String(rec.username || '')) || isTestSuiteId(rec.allowedEventId);
    return false;
  }

  function isTestSuiteSyncQueueItem(q) {
    if (!q || typeof q !== 'object') return false;
    const p = q.payload || {};
    if (isTestSuiteId(p.eventId) || isTestSuiteId(p.catId) || isTestSuiteId(p.stationId) || isTestSuiteId(p.participantId) || isTestSuiteId(p.logId) || isTestSuiteId(p.historyId)) {
      return true;
    }
    if (/^(TURM-TEST-|BND-TEST-)/i.test(String(p.merTradeNo || '')) || /^GRP-TEST-/i.test(String(p.groupCode || ''))) {
      return true;
    }
    if (/^test_/i.test(String(p.username || '')) || isTestSuiteId(p.allowedEventId)) return true;
    const rec = p.record || p.event || p.participant || p.log || p.user;
    if (rec && typeof rec === 'object') {
      if (isTestSuiteId(rec.eventId) || isTestSuiteId(rec.participantId) || isTestSuiteId(rec.logId) || /^test_/i.test(String(rec.username || ''))) return true;
    }
    if (Array.isArray(p.rows) && p.rows.length > 0 && p.rows.every((r) => (
      isTestSuiteId(r?.eventId) || isTestSuiteId(r?.catId) || isTestSuiteId(r?.stationId) ||
      isTestSuiteId(r?.participantId) || isTestSuiteId(r?.logId) || /^test_/i.test(String(r?.username || ''))
    ))) {
      return true;
    }
    return false;
  }

  function countTestSuiteStats(state) {
    const stores = ['events', 'categories', 'stations', 'participants', 'timingLogs', 'historyResults', 'users'];
    const counts = {};
    let total = 0;
    stores.forEach((s) => {
      const c = (state[s] || []).filter((r) => isTestSuiteRecord(s, r)).length;
      counts[s] = c;
      total += c;
    });
    return { ...counts, total };
  }

  function buildCleanBaseUsers() {
    return [
      { username: 'superadmin', passwordHash: 'Tur@2026', displayName: '管理員', role: 'super_admin', parentOrganizer: '', allowedEventId: 'ALL', allowedStation: 'ALL', enabled: 1 },
      { username: 'org_north', passwordHash: '1357', displayName: '北區承辦人', role: 'organizer', parentOrganizer: '', allowedEventId: 'ALL', allowedStation: 'ALL', enabled: 1 },
      { username: 'org_south', passwordHash: '1357', displayName: '南區承辦人', role: 'organizer', parentOrganizer: '', allowedEventId: 'ALL', allowedStation: 'ALL', enabled: 1 },
      { username: 'writer01', passwordHash: '1357', displayName: '晶片寫入發卡組 01', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'ALL', allowedStation: 'WRITER', enabled: 1 },
      { username: 'checkin01', passwordHash: '1357', displayName: '報到檢錄組 01', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'ALL', allowedStation: 'CHECKIN', enabled: 1 },
      { username: 'cp1', passwordHash: '1357', displayName: 'CP1 檢查站', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'ALL', allowedStation: 'CP1', enabled: 1 },
      { username: 'finish01', passwordHash: '1357', displayName: '終點衝線站', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'ALL', allowedStation: 'FINISH', enabled: 1 },
      { username: 'lap01', passwordHash: '1357', displayName: '繞圈主拱門站', role: 'operator', parentOrganizer: 'org_north', allowedEventId: 'ALL', allowedStation: 'LAP', enabled: 1 }
    ];
  }

  function buildTestSuite6Stages(nowRef) {
    const now = nowRef instanceof Date ? new Date(nowRef.getTime()) : new Date();
    const shiftTime = (baseDate, { days = 0, hours = 0, mins = 0, secs = 0 } = {}) => {
      const d = new Date(baseDate.getTime() + (((days * 24 + hours) * 60 + mins) * 60 + secs) * 1000);
      return formatDateTime(d);
    };
    const dateAt = (daysOffset, hh = 5, mm = 0, ss = 0) => {
      const d = new Date(now.getTime() + daysOffset * 86400000);
      d.setHours(hh, mm, ss, 0);
      return d;
    };

    // 產生符合台灣身分證／居留證檢核碼規則的合法 10 碼證號
    const makeValidTwId = (letter, genderDigit, serial7) => {
      const letters = 'ABCDEFGHJKLMNPQRSTUVXYWZIO';
      const n = letters.indexOf(String(letter || 'A').toUpperCase()) + 10;
      const body = String(genderDigit) + String(serial7).padStart(7, '0').slice(0, 7);
      const weights = [1, 9, 8, 7, 6, 5, 4, 3, 2, 1];
      const digits = [Math.floor(n / 10), n % 10, ...body.split('').map(Number)];
      const sum = digits.reduce((acc, d, i) => acc + d * weights[i], 0);
      const check = (10 - (sum % 10)) % 10;
      return `${String(letter || 'A').toUpperCase()}${body}${check}`;
    };

    const mkCert = (director, extra = {}) => JSON.stringify({ ...defaultCertConfig(), raceDirectorName: director, ...extra });
    const sampleCustomBgSvg = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1131"><defs><linearGradient id="tbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="50%" stop-color="#1e3a5f"/><stop offset="100%" stop-color="#0f766e"/></linearGradient></defs><rect width="1600" height="1131" fill="url(#tbg)"/><rect x="38" y="38" width="1524" height="1055" fill="none" stroke="#f59e0b" stroke-width="8"/><rect x="56" y="56" width="1488" height="1019" fill="none" stroke="#fde68a" stroke-width="2" stroke-opacity="0.6"/><path d="M0 900 Q400 780 800 880 T1600 820 L1600 1131 L0 1131 Z" fill="#020617" fill-opacity="0.35"/></svg>`);
    const certWithCustomBg = mkCert('林測試總監', {
      customBgDataUrl: sampleCustomBgSvg,
      customBgElements: defaultCustomBgElements('landscape')
    });

    const mkSchema = (paymentMode, opts = {}) => JSON.stringify({
      ...defaultFormSchema(paymentMode),
      earlyBirdEnabled: opts.ebOn !== undefined ? Boolean(opts.ebOn) : true,
      earlyBirdEnd: opts.ebEnd !== undefined ? opts.ebEnd : shiftTime(dateAt(14, 23, 59, 59)),
      bibConfirmed: Boolean(opts.bibConfirmed),
      bibConfirmedAt: opts.bibConfirmed ? shiftTime(dateAt(-2, 18, 0, 0)) : '',
      bibConfirmedBy: opts.bibConfirmed ? '測試承辦人' : '',
      customFields: [{ ...DEFAULT_ADDONS_NOTE_FIELD }, ...(opts.cf || [])]
    });

    // 動態基準時間點（確保任何日期建立範本皆即時吻合階段狀態）
    const distRegStart = dateAt(-10, 0, 0, 0);
    const distRegEnd = dateAt(25, 23, 59, 59);
    const distRegRace = dateAt(40, 5, 0, 0);
    const distEbEnd = dateAt(12, 23, 59, 59);

    const distLiveStart = new Date(now.getTime() - 6 * 3600 * 1000); // 6 小時前已鳴槍開跑
    const distLiveRegStart = dateAt(-45, 0, 0, 0);
    const distLiveRegEnd = dateAt(-5, 23, 59, 59);

    const distDoneStart = dateAt(-14, 5, 0, 0); // 14 天前完賽封存
    const distDoneRegStart = dateAt(-70, 0, 0, 0);
    const distDoneRegEnd = dateAt(-25, 23, 59, 59);

    const lapRegStart = dateAt(-9, 0, 0, 0);
    const lapRegEnd = dateAt(28, 23, 59, 59);
    const lapRegRace = dateAt(45, 6, 0, 0);
    const lapEbEnd = dateAt(15, 23, 59, 59);

    const lapLiveStart = new Date(now.getTime() - 4 * 3600 * 1000); // 4 小時前已鳴槍進行中
    const lapLiveRegStart = dateAt(-45, 0, 0, 0);
    const lapLiveRegEnd = dateAt(-4, 23, 59, 59);

    const lapDoneStart = dateAt(-15, 6, 0, 0); // 15 天前已結案封存
    const lapDoneRegStart = dateAt(-75, 0, 0, 0);
    const lapDoneRegEnd = dateAt(-28, 23, 59, 59);

    // 專屬隔離測試帳號（1 位測試承辦人＋4 位對應測試站點作業員）
    const users = [
      { username: 'test_org_demo', passwordHash: 'test1234', displayName: '🧪 測試示範承辦人（6 場全流程）', role: 'organizer', parentOrganizer: '', allowedEventId: 'ALL', allowedStation: 'ALL', enabled: 1 },
      { username: 'test_op_dist_writer', passwordHash: '1234', displayName: '🧪 距離賽② 晶片寫入組', role: 'operator', parentOrganizer: 'test_org_demo', allowedEventId: 'TEST-DIST-LIVE', allowedStation: 'WRITER', enabled: 1 },
      { username: 'test_op_dist_cp1', passwordHash: '1234', displayName: '🧪 距離賽② CP1 檢查站', role: 'operator', parentOrganizer: 'test_org_demo', allowedEventId: 'TEST-DIST-LIVE', allowedStation: 'CP1', enabled: 1 },
      { username: 'test_op_dist_fin', passwordHash: '1234', displayName: '🧪 距離賽② 終點衝線站', role: 'operator', parentOrganizer: 'test_org_demo', allowedEventId: 'TEST-DIST-LIVE', allowedStation: 'FINISH', enabled: 1 },
      { username: 'test_op_lap_main', passwordHash: '1234', displayName: '🧪 計圈賽② 繞圈主拱門', role: 'operator', parentOrganizer: 'test_org_demo', allowedEventId: 'TEST-LAP-LIVE', allowedStation: 'LAP', enabled: 1 }
    ];

    // 6 場測試活動（距離賽 × 3 階段 ＋ 計圈賽 × 3 階段）
    const events = [
      {
        eventId: 'TEST-DIST-REG', ownerUsername: 'test_org_demo',
        nameZh: '【測試範本】距離賽① 報名中・東海岸超馬賽', nameEn: 'TEST Template Distance Stage 1 Registration East Coast Ultra',
        organizerZh: 'TUR 台灣超級跑者（測試示範）', organizerEn: 'TUR Taiwan Ultra Runners Demo', location: '台東縣成功鎮海濱公園',
        raceType: 'distance', lapDistanceKm: 0, debounceSeconds: 15, status: 'open',
        regStart: formatDateTime(distRegStart), regEnd: formatDateTime(distRegEnd), raceStart: formatDateTime(distRegRace),
        maxQuota: 300, bannerUrl: 'photo-road',
        brochureText: '【測試階段① 報名中】涵蓋 100K 八百壯士組與 50K 組；內含個人已繳、團報 GRP-TEST-01（團長＋2 團員）、跨場聯合報名 BND-TEST-01、待繳費與已取消共 10 位示範選手，支援早鳥價、加購與自訂欄位測試。\n' + DEFAULT_BROCHURE_TEMPLATE,
        formSchemaJson: mkSchema('MANUAL_ATM', {
          ebOn: true, ebEnd: formatDateTime(distEbEnd), bibConfirmed: false,
          cf: [
            { key: 'shirt_size', label: '紀念衣尺寸', type: 'select', required: true, options: ['S', 'M', 'L', 'XL', '2XL'], placeholder: '請選尺寸' },
            { key: 'shuttle_wave', label: '接駁車梯次', type: 'radio', required: false, options: ['自行前往', '04:00 台東火車站'], placeholder: '' }
          ]
        }),
        certConfigJson: mkCert('林測試總監')
      },
      {
        eventId: 'TEST-DIST-LIVE', ownerUsername: 'test_org_demo',
        nameZh: '【測試範本】距離賽② 晶片進行中・陽明山百K超馬', nameEn: 'TEST Template Distance Stage 2 Live Timing Yangmingshan 100K',
        organizerZh: 'TUR 台灣超級跑者（測試示範）', organizerEn: 'TUR Taiwan Ultra Runners Demo', location: '台北市陽明山冷水坑',
        raceType: 'distance', lapDistanceKm: 0, debounceSeconds: 15, status: 'closed',
        regStart: formatDateTime(distLiveRegStart), regEnd: formatDateTime(distLiveRegEnd), raceStart: formatDateTime(distLiveStart),
        maxQuota: 200, bannerUrl: 'photo-trail',
        brochureText: '【測試階段② 鎖報名→晶片進行中】已完成鎖定報名與正式配號並鳴槍開跑（6 小時前起跑）。10 名選手涵蓋已完賽、賽中降組完賽、賽道進行中（過 CP2／CP1）、已報到待出發、棄賽回報 DNF 與未報到 DNS，適合驗證晶片站點感應、賽道戰情室與動態排名。\n' + DEFAULT_BROCHURE_TEMPLATE,
        formSchemaJson: mkSchema('MANUAL_ATM', { ebOn: false, bibConfirmed: true }),
        certConfigJson: mkCert('林測試總監')
      },
      {
        eventId: 'TEST-DIST-DONE', ownerUsername: 'test_org_demo',
        nameZh: '【測試範本】距離賽③ 已結案・太魯閣峽谷百K賽', nameEn: 'TEST Template Distance Stage 3 Finished Taroko Gorge 100K',
        organizerZh: 'TUR 台灣超級跑者（測試示範）', organizerEn: 'TUR Taiwan Ultra Runners Demo', location: '花蓮縣秀林鄉太魯閣',
        raceType: 'distance', lapDistanceKm: 0, debounceSeconds: 15, status: 'finished',
        regStart: formatDateTime(distDoneRegStart), regEnd: formatDateTime(distDoneRegEnd), raceStart: formatDateTime(distDoneStart),
        maxQuota: 200, bannerUrl: 'photo-coast',
        brochureText: '【測試階段③ 已結案封存】完整示範專區 2 成績封存、八百壯士 100K 認證、外籍選手（USA／JPN）DUV 國際標準匯出、降組不計名次（Non-competitive）及官方自訂底圖電子證書下載。\n' + DEFAULT_BROCHURE_TEMPLATE,
        formSchemaJson: mkSchema('MANUAL_ATM', { ebOn: false, bibConfirmed: true }),
        certConfigJson: certWithCustomBg
      },
      {
        eventId: 'TEST-LAP-REG', ownerUsername: 'test_org_demo',
        nameZh: '【測試範本】計圈賽① 報名中・河濱 12H 耐力繞圈賽', nameEn: 'TEST Template Lap Stage 1 Registration Riverside 12H Ultra',
        organizerZh: 'TUR 台灣超級跑者（測試示範）', organizerEn: 'TUR Taiwan Ultra Runners Demo', location: '台北市大佳河濱公園',
        raceType: 'lap_timed', lapDistanceKm: 2.0, debounceSeconds: 15, status: 'open',
        regStart: formatDateTime(lapRegStart), regEnd: formatDateTime(lapRegEnd), raceStart: formatDateTime(lapRegRace),
        maxQuota: 200, bannerUrl: 'photo-training',
        brochureText: '【測試階段① 計圈報名中】12H 與 6H 限時繞圈賽（每圈 2.0 km），開啟早鳥價並含團報 GRP-TEST-02 與聯合報名 BND-TEST-01（與距離賽①合併訂單），共 10 位示範選手。\n' + DEFAULT_BROCHURE_TEMPLATE,
        formSchemaJson: mkSchema('MANUAL_ATM', {
          ebOn: true, ebEnd: formatDateTime(lapEbEnd), bibConfirmed: false,
          cf: [{ key: 'tent_need', label: '休息帳篷需求', type: 'radio', required: false, options: ['不需要', '共用選手帳'], placeholder: '' }]
        }),
        certConfigJson: mkCert('林測試總監')
      },
      {
        eventId: 'TEST-LAP-LIVE', ownerUsername: 'test_org_demo',
        nameZh: '【測試範本】計圈賽② 晶片進行中・田徑場 12H 繞圈賽', nameEn: 'TEST Template Lap Stage 2 Live Timing Stadium 12H Ultra',
        organizerZh: 'TUR 台灣超級跑者（測試示範）', organizerEn: 'TUR Taiwan Ultra Runners Demo', location: '台北田徑場暖身區',
        raceType: 'lap_timed', lapDistanceKm: 2.0, debounceSeconds: 15, status: 'closed',
        regStart: formatDateTime(lapLiveRegStart), regEnd: formatDateTime(lapLiveRegEnd), raceStart: formatDateTime(lapLiveStart),
        maxQuota: 150, bannerUrl: 'photo-stadium',
        brochureText: '【測試階段② 計圈進行中】每圈 2.0 km、已鳴槍 4 小時進行中。10 名選手含高圈數領先群（15–22 圈）、中段群（8–12 圈）、已報到尚未起跑、中途棄賽保留 6 圈紀錄與未報到 DNS，適合測試 LAP 主拱門刷圈與即時戰情榜。\n' + DEFAULT_BROCHURE_TEMPLATE,
        formSchemaJson: mkSchema('MANUAL_ATM', { ebOn: false, bibConfirmed: true }),
        certConfigJson: mkCert('林測試總監')
      },
      {
        eventId: 'TEST-LAP-DONE', ownerUsername: 'test_org_demo',
        nameZh: '【測試範本】計圈賽③ 已結案・跨夜 12H 繞圈錦標賽', nameEn: 'TEST Template Lap Stage 3 Finished Overnight 12H Championship',
        organizerZh: 'TUR 台灣超級跑者（測試示範）', organizerEn: 'TUR Taiwan Ultra Runners Demo', location: '新北市板橋第一運動場',
        raceType: 'lap_timed', lapDistanceKm: 5.0, debounceSeconds: 15, status: 'finished',
        regStart: formatDateTime(lapDoneRegStart), regEnd: formatDateTime(lapDoneRegEnd), raceStart: formatDateTime(lapDoneStart),
        maxQuota: 150, bannerUrl: 'photo-night',
        brochureText: '【測試階段③ 計圈已結案】每圈 5.0 km，10 名選手含 12H 完賽破百 K 八百壯士（含 1 筆逾 12H 超時無效圈）、6H 完賽、原 12H 降 6H 降組完賽（Non-competitive）、DNF 與 DNS，完整示範計圈賽證書與 DUV 匯出。\n' + DEFAULT_BROCHURE_TEMPLATE,
        formSchemaJson: mkSchema('MANUAL_ATM', { ebOn: false, bibConfirmed: true }),
        certConfigJson: certWithCustomBg
      }
    ];

    // 12 個參賽組別（每場 2 組）
    const categories = [
      // 距離賽① 報名中
      { catId: 'TEST-CAT-DR-100', eventId: 'TEST-DIST-REG', name: '100K 八百壯士組', distanceKm: 100, timeLimitHours: 16, fee: 2600, earlyBirdFee: 2200, bibPrefix: 'A', bibStartNum: '001', quota: 150, customRaceStart: '', isWarrior800: true },
      { catId: 'TEST-CAT-DR-50', eventId: 'TEST-DIST-REG', name: '50K 海岸挑戰組', distanceKm: 50, timeLimitHours: 8, fee: 1800, earlyBirdFee: 1450, bibPrefix: 'B', bibStartNum: '001', quota: 150, customRaceStart: '', isWarrior800: false },
      // 距離賽② 進行中
      { catId: 'TEST-CAT-DL-100', eventId: 'TEST-DIST-LIVE', name: '100K 陽明山百K組', distanceKm: 100, timeLimitHours: 16, fee: 2600, earlyBirdFee: 0, bibPrefix: 'D', bibStartNum: '001', quota: 100, customRaceStart: '', isWarrior800: true },
      { catId: 'TEST-CAT-DL-50', eventId: 'TEST-DIST-LIVE', name: '50K 山徑挑戰組', distanceKm: 50, timeLimitHours: 8, fee: 1800, earlyBirdFee: 0, bibPrefix: 'E', bibStartNum: '001', quota: 100, customRaceStart: '', isWarrior800: false },
      // 距離賽③ 已結案
      { catId: 'TEST-CAT-DD-100', eventId: 'TEST-DIST-DONE', name: '100K 八百壯士組', distanceKm: 100, timeLimitHours: 16, fee: 2600, earlyBirdFee: 0, bibPrefix: 'F', bibStartNum: '001', quota: 100, customRaceStart: '', isWarrior800: true },
      { catId: 'TEST-CAT-DD-50', eventId: 'TEST-DIST-DONE', name: '50K 峽谷挑戰組', distanceKm: 50, timeLimitHours: 8, fee: 1800, earlyBirdFee: 0, bibPrefix: 'G', bibStartNum: '001', quota: 100, customRaceStart: '', isWarrior800: false },
      // 計圈賽① 報名中
      { catId: 'TEST-CAT-LR-12H', eventId: 'TEST-LAP-REG', name: '12H 繞圈耐力組', distanceKm: 2.0, timeLimitHours: 12, fee: 2200, earlyBirdFee: 1850, bibPrefix: 'L', bibStartNum: '001', quota: 100, customRaceStart: '', isWarrior800: true },
      { catId: 'TEST-CAT-LR-6H', eventId: 'TEST-LAP-REG', name: '6H 繞圈體驗組', distanceKm: 2.0, timeLimitHours: 6, fee: 1500, earlyBirdFee: 1200, bibPrefix: 'S', bibStartNum: '001', quota: 100, customRaceStart: '', isWarrior800: false },
      // 計圈賽② 進行中
      { catId: 'TEST-CAT-LL-12H', eventId: 'TEST-LAP-LIVE', name: '12H 田徑繞圈組', distanceKm: 2.0, timeLimitHours: 12, fee: 2200, earlyBirdFee: 0, bibPrefix: 'M', bibStartNum: '001', quota: 80, customRaceStart: '', isWarrior800: true },
      { catId: 'TEST-CAT-LL-6H', eventId: 'TEST-LAP-LIVE', name: '6H 田徑繞圈組', distanceKm: 2.0, timeLimitHours: 6, fee: 1500, earlyBirdFee: 0, bibPrefix: 'N', bibStartNum: '001', quota: 70, customRaceStart: '', isWarrior800: false },
      // 計圈賽③ 已結案
      { catId: 'TEST-CAT-LD-12H', eventId: 'TEST-LAP-DONE', name: '12H 跨夜百K組', distanceKm: 5.0, timeLimitHours: 12, fee: 2200, earlyBirdFee: 0, bibPrefix: 'P', bibStartNum: '001', quota: 80, customRaceStart: '', isWarrior800: true },
      { catId: 'TEST-CAT-LD-6H', eventId: 'TEST-LAP-DONE', name: '6H 跨夜繞圈組', distanceKm: 5.0, timeLimitHours: 6, fee: 1500, earlyBirdFee: 0, bibPrefix: 'Q', bibStartNum: '001', quota: 70, customRaceStart: '', isWarrior800: false }
    ];

    // 各場對應計時站點（距離賽：CHECKIN / CP1 / CP2 / FINISH；計圈賽：CHECKIN / LAP）
    const stations = [
      { stationId: 'TEST-ST-DR-0', eventId: 'TEST-DIST-REG', stationCode: 'CHECKIN', name: '起點報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'TEST-ST-DR-1', eventId: 'TEST-DIST-REG', stationCode: 'CP1', name: 'CP1 八仙洞站', distanceKm: 30, stationType: 'checkpoint', orderIndex: 1 },
      { stationId: 'TEST-ST-DR-2', eventId: 'TEST-DIST-REG', stationCode: 'CP2', name: 'CP2 三仙台折返', distanceKm: 65, stationType: 'checkpoint', orderIndex: 2 },
      { stationId: 'TEST-ST-DR-3', eventId: 'TEST-DIST-REG', stationCode: 'FINISH', name: '海濱終點拱門', distanceKm: 100, stationType: 'finish', orderIndex: 3 },

      { stationId: 'TEST-ST-DL-0', eventId: 'TEST-DIST-LIVE', stationCode: 'CHECKIN', name: '冷水坑報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'TEST-ST-DL-1', eventId: 'TEST-DIST-LIVE', stationCode: 'CP1', name: 'CP1 擎天崗站', distanceKm: 25, stationType: 'checkpoint', orderIndex: 1 },
      { stationId: 'TEST-ST-DL-2', eventId: 'TEST-DIST-LIVE', stationCode: 'CP2', name: 'CP2 風櫃嘴折返', distanceKm: 65, stationType: 'checkpoint', orderIndex: 2 },
      { stationId: 'TEST-ST-DL-3', eventId: 'TEST-DIST-LIVE', stationCode: 'FINISH', name: '冷水坑終點拱門', distanceKm: 100, stationType: 'finish', orderIndex: 3 },

      { stationId: 'TEST-ST-DD-0', eventId: 'TEST-DIST-DONE', stationCode: 'CHECKIN', name: '太魯閣報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'TEST-ST-DD-1', eventId: 'TEST-DIST-DONE', stationCode: 'CP1', name: 'CP1 長春祠站', distanceKm: 35, stationType: 'checkpoint', orderIndex: 1 },
      { stationId: 'TEST-ST-DD-2', eventId: 'TEST-DIST-DONE', stationCode: 'CP2', name: 'CP2 天祥折返站', distanceKm: 70, stationType: 'checkpoint', orderIndex: 2 },
      { stationId: 'TEST-ST-DD-3', eventId: 'TEST-DIST-DONE', stationCode: 'FINISH', name: '太魯閣終點拱門', distanceKm: 100, stationType: 'finish', orderIndex: 3 },

      { stationId: 'TEST-ST-LR-0', eventId: 'TEST-LAP-REG', stationCode: 'CHECKIN', name: '河濱報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'TEST-ST-LR-1', eventId: 'TEST-LAP-REG', stationCode: 'LAP', name: '河濱繞圈主拱門', distanceKm: 2.0, stationType: 'lap', orderIndex: 1 },

      { stationId: 'TEST-ST-LL-0', eventId: 'TEST-LAP-LIVE', stationCode: 'CHECKIN', name: '田徑場報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'TEST-ST-LL-1', eventId: 'TEST-LAP-LIVE', stationCode: 'LAP', name: '主會場繞圈計時門', distanceKm: 2.0, stationType: 'lap', orderIndex: 1 },

      { stationId: 'TEST-ST-LD-0', eventId: 'TEST-LAP-DONE', stationCode: 'CHECKIN', name: '板橋場報到檢錄', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
      { stationId: 'TEST-ST-LD-1', eventId: 'TEST-LAP-DONE', stationCode: 'LAP', name: '跨夜繞圈計時門', distanceKm: 5.0, stationType: 'lap', orderIndex: 1 }
    ];

    const mkTP = (o) => {
      const sp = splitFullName(o.name);
      return {
        participantId: o.pid, eventId: o.ev, catId: o.cat, bibNumber: o.bib || '',
        groupCode: o.gc || '', groupName: o.gn || '', groupRole: o.gr || '',
        name: o.name, lastName: sp.lastName, firstName: sp.firstName,
        idCard: o.id, gender: o.g || 'M', birthday: o.dob || '1988-06-15', age: calcAge(o.dob || '1988-06-15') || 38,
        nationality: o.nat || 'TWN', phone: o.ph || '0912345001', email: o.em || 'test.runner@tur.tw',
        city: o.city || '台北市', emergencyName: o.eName || '測試家屬', emergencyPhone: o.ePh || '0988111222',
        diet: normalizeDietValue(o.diet) || '葷', remark: o.rem || '', totalAmount: Number(o.amt ?? 1800), addonsDetail: o.addons || '[]',
        customFieldsJson: o.cf ? JSON.stringify(o.cf) : '{}',
        payMethod: o.pm || 'MANUAL_ATM', remittanceLast5: o.l5 || '', merTradeNo: o.mtn || '',
        payStatus: o.ps || 'PAID', paymentType: o.pt || 'MANUAL',
        tradeNo: o.tn || '', payInfo: o.pi || '', paidAt: o.ps === 'PAID' ? (o.paidAt || shiftTime(dateAt(-6, 10, 0, 0))) : '',
        chipUid: o.uid || '', checkinStatus: o.chk || 'pending', raceStatus: o.rs || 'dns',
        penaltySeconds: o.pen || 0, createdAt: o.ca || shiftTime(dateAt(-8, 9, 0, 0))
      };
    };

    const participants = [];
    const timingLogs = [];
    let logSeq = 1;
    const addLog = (ev, st, bib, dtStr, opts = {}) => {
      const id = `TEST-LOG-${String(logSeq++).padStart(4, '0')}`;
      timingLogs.push({
        logId: id, eventId: ev, stationCode: st, bibNumber: bib, idCardHash: '',
        sensedTime: dtStr, lapCount: Number(opts.lap || 0),
        operator: opts.op || 'test_org_demo', source: opts.src || 'nfc',
        isValid: opts.valid !== false, note: opts.note || ''
      });
    };

    // ------------------------------------------------------------------------
    // 1. TEST-DIST-REG（距離賽① 報名中 — 10 名選手）
    //    個人已繳×3、團報 GRP-TEST-01×3（團長＋2團員）、聯合報名 BND-TEST-01×1、未繳×2、取消×1
    // ------------------------------------------------------------------------
    const bundleRunnerId = makeValidTwId('A', 1, 7010007);
    const drList = [
      { idx: 1, cat: 'TEST-CAT-DR-100', bib: 'A001', name: '陳志明', g: 'M', dob: '1984-03-12', city: '台北市', diet: '葷', amt: 2780, addons: '["晶片採購","運動用品加購價"]', l5: '10101', ps: 'PAID', rem: '[早鳥價] 個人已繳含加購', cf: { addons_note: '紀念衣 L 號', shirt_size: 'L', shuttle_wave: '04:00 台東火車站' } },
      { idx: 2, cat: 'TEST-CAT-DR-100', bib: 'A002', name: '林雅婷', g: 'F', dob: '1990-07-22', city: '新北市', diet: '素', amt: 2200, l5: '10102', ps: 'PAID', rem: '[早鳥價] 個人已繳（素食）', cf: { shirt_size: 'S', shuttle_wave: '自行前往' } },
      { idx: 3, cat: 'TEST-CAT-DR-50', bib: 'B001', name: '張家豪', g: 'M', dob: '1987-11-05', city: '台中市', diet: '葷', amt: 1450, l5: '10103', ps: 'PAID', rem: '[早鳥價] 50K 個人已繳', cf: { shirt_size: 'M', shuttle_wave: '自行前往' } },
      // 團報 GRP-TEST-01（3 人：團長已繳，模擬整團已入帳，或留待測試團報查詢）
      { idx: 4, cat: 'TEST-CAT-DR-100', bib: 'A003', gc: 'GRP-TEST-01', gn: '東岸鐵腿測試團', gr: 'leader', name: '王建宏', g: 'M', dob: '1982-01-18', city: '桃園市', diet: '葷', amt: 2200, l5: '10104', ps: 'PAID', rem: '[早鳥價] 團報 GRP-TEST-01 團長', cf: { shirt_size: 'XL', shuttle_wave: '04:00 台東火車站' } },
      { idx: 5, cat: 'TEST-CAT-DR-50', bib: 'B002', gc: 'GRP-TEST-01', gn: '東岸鐵腿測試團', gr: 'member', name: '黃淑芬', g: 'F', dob: '1986-09-30', city: '桃園市', diet: '素', amt: 1450, l5: '10104', ps: 'PAID', rem: '[早鳥價] 團報 GRP-TEST-01 團員', cf: { shirt_size: 'M', shuttle_wave: '04:00 台東火車站' } },
      { idx: 6, cat: 'TEST-CAT-DR-50', bib: 'B003', gc: 'GRP-TEST-01', gn: '東岸鐵腿測試團', gr: 'member', name: '吳冠宇', g: 'M', dob: '1993-04-14', city: '桃園市', diet: '葷', amt: 1450, l5: '10104', ps: 'PAID', rem: '[早鳥價] 團報 GRP-TEST-01 團員', cf: { shirt_size: 'L', shuttle_wave: '04:00 台東火車站' } },
      // 聯合報名 BND-TEST-01（與 TEST-LAP-REG 合併結帳，待整單核對入帳）
      { idx: 7, cat: 'TEST-CAT-DR-100', bib: '', mtn: 'BND-TEST-01', id: bundleRunnerId, name: '劉承翰', g: 'M', dob: '1989-08-08', city: '高雄市', diet: '葷', amt: 2200, l5: '88520', ps: 'UNPAID', rem: '[合併單 BND-TEST-01｜共2場 總額NT$4050] [早鳥價]', cf: { shirt_size: 'L', shuttle_wave: '自行前往' } },
      // 未繳費（1 位已填末五碼待對帳、1 位尚未匯款）
      { idx: 8, cat: 'TEST-CAT-DR-50', bib: '', name: '蔡宜君', g: 'F', dob: '1992-05-19', city: '台南市', diet: '素', amt: 1450, l5: '55123', ps: 'UNPAID', rem: '[早鳥價] 已填末五碼待對帳', cf: { shirt_size: 'S', shuttle_wave: '自行前往' } },
      { idx: 9, cat: 'TEST-CAT-DR-100', bib: '', name: '許哲瑋', g: 'M', dob: '1985-12-03', city: '新竹市', diet: '葷', amt: 2200, l5: '', ps: 'UNPAID', rem: '[早鳥價] 尚未匯款未填末五碼', cf: { shirt_size: 'XL', shuttle_wave: '04:00 台東火車站' } },
      // 已取消
      { idx: 10, cat: 'TEST-CAT-DR-50', bib: '', name: '鄭佩珊', g: 'F', dob: '1991-02-27', city: '基隆市', diet: '葷', amt: 1450, l5: '', ps: 'CANCELLED', rem: '[早鳥價] 選手取消報名（不佔名額）', cf: { shirt_size: 'M', shuttle_wave: '自行前往' } }
    ];
    drList.forEach((r) => {
      const gd = r.g === 'F' ? 2 : 1;
      participants.push(mkTP({
        pid: `TEST-P-DR-${String(r.idx).padStart(2, '0')}`, ev: 'TEST-DIST-REG', cat: r.cat, bib: r.bib,
        gc: r.gc, gn: r.gn, gr: r.gr, mtn: r.mtn,
        name: r.name, id: r.id || makeValidTwId('A', gd, 7010000 + r.idx), g: r.g, dob: r.dob, city: r.city, diet: r.diet,
        ph: `09110100${String(r.idx).padStart(2, '0')}`, em: `dr${r.idx}@test.tur.tw`,
        amt: r.amt, addons: r.addons, l5: r.l5, ps: r.ps, rem: r.rem, cf: r.cf
      }));
    });

    // ------------------------------------------------------------------------
    // 2. TEST-DIST-LIVE（距離賽② 鎖報名→晶片進行中 — 10 名選手）
    //    6 小時前起跑：已完賽×2 (50K)、賽中降組完賽×1 (原100K降50K)、賽道進行中過CP2×2、過CP1×2、已報到×1、DNF棄賽×1、已繳未報到×1
    // ------------------------------------------------------------------------
    const dlList = [
      { idx: 1, cat: 'TEST-CAT-DL-50', bib: 'E001', name: '周柏宇', g: 'M', dob: '1986-04-11', city: '台北市', diet: '葷', chk: 'checked_in', rs: 'finished', cp1Min: 132, finishMin: 278, rem: '50K 領先完賽' },
      { idx: 2, cat: 'TEST-CAT-DL-50', bib: 'E002', name: '楊佩琪', g: 'F', dob: '1991-09-02', city: '新北市', diet: '素', chk: 'checked_in', rs: 'finished', cp1Min: 145, finishMin: 306, rem: '50K 女子組領先完賽' },
      {
        idx: 3, cat: 'TEST-CAT-DL-50', bib: 'D006', name: '謝宗翰', g: 'M', dob: '1983-06-21', city: '桃園市', diet: '葷', chk: 'checked_in', rs: 'finished', cp1Min: 152, finishMin: 332,
        rem: '賽中自 100K 降組至 50K 完賽（不計名次）',
        cf: {
          downgrade: {
            fromCatId: 'TEST-CAT-DL-100', fromCatName: '100K 陽明山百K組', fromDistanceKm: 100,
            toCatId: 'TEST-CAT-DL-50', toCatName: '50K 山徑挑戰組',
            stage: 'mid_race', excludeRanking: true, keepOriginalStart: true,
            originalBibNumber: 'D006', downgradedAt: shiftTime(distLiveStart, { mins: 165 }),
            operator: 'test_org_demo', reason: 'CP1 評估體能改跑 50K 完賽'
          }
        }
      },
      { idx: 4, cat: 'TEST-CAT-DL-100', bib: 'D001', name: '郭俊傑', g: 'M', dob: '1981-10-15', city: '台中市', diet: '葷', chk: 'checked_in', rs: 'on_track', cp1Min: 130, cp2Min: 318, rem: '100K 領先者（已過 CP2 65K）' },
      { idx: 5, cat: 'TEST-CAT-DL-100', bib: 'D002', name: '洪韻如', g: 'F', dob: '1988-12-08', city: '台北市', diet: '素', chk: 'checked_in', rs: 'on_track', cp1Min: 142, cp2Min: 342, rem: '100K 女子領先（已過 CP2 65K）' },
      { idx: 6, cat: 'TEST-CAT-DL-100', bib: 'D003', name: '邱明哲', g: 'M', dob: '1985-05-24', city: '彰化縣', diet: '葷', chk: 'checked_in', rs: 'on_track', cp1Min: 158, rem: '100K 賽道進行中（已過 CP1 25K）' },
      { idx: 7, cat: 'TEST-CAT-DL-50', bib: 'E003', name: '曾心怡', g: 'F', dob: '1993-07-17', city: '新竹市', diet: '葷', chk: 'checked_in', rs: 'on_track', cp1Min: 176, rem: '50K 賽道進行中（已過 CP1 25K）' },
      { idx: 8, cat: 'TEST-CAT-DL-100', bib: 'D004', name: '廖彥廷', g: 'M', dob: '1990-01-29', city: '宜蘭縣', diet: '葷', chk: 'checked_in', rs: 'on_track', rem: '已報到出發（尚未過 CP1）' },
      { idx: 9, cat: 'TEST-CAT-DL-100', bib: 'D005', name: '徐佳穎', g: 'F', dob: '1987-03-04', city: '苗栗縣', diet: '素', chk: 'checked_in', rs: 'dnf', cp1Min: 195, rem: '[選手棄賽回報] CP1 腳踝扭傷安全棄賽' },
      { idx: 10, cat: 'TEST-CAT-DL-50', bib: 'E004', name: '賴柏翰', g: 'M', dob: '1989-11-11', city: '高雄市', diet: '葷', chk: 'pending', rs: 'dns', rem: '已繳費配號但現場未報到（DNS）' }
    ];
    dlList.forEach((r) => {
      const gd = r.g === 'F' ? 2 : 1;
      const uid = r.chk === 'checked_in' ? `04:TD:02:00:${String(r.idx).padStart(2, '0')}` : '';
      participants.push(mkTP({
        pid: `TEST-P-DL-${String(r.idx).padStart(2, '0')}`, ev: 'TEST-DIST-LIVE', cat: r.cat, bib: r.bib,
        name: r.name, id: makeValidTwId('B', gd, 7020000 + r.idx), g: r.g, dob: r.dob, city: r.city, diet: r.diet,
        ph: `09110200${String(r.idx).padStart(2, '0')}`, em: `dl${r.idx}@test.tur.tw`,
        amt: r.cat.endsWith('100') ? 2600 : 1800, l5: `202${String(r.idx).padStart(2, '0')}`, ps: 'PAID',
        uid, chk: r.chk, rs: r.rs, rem: r.rem, cf: r.cf
      }));
      if (r.chk === 'checked_in') {
        addLog('TEST-DIST-LIVE', 'CHECKIN', r.bib, shiftTime(distLiveStart, { mins: -40 + r.idx * 2 }), { op: 'test_op_dist_writer', note: '晶片報到檢錄' });
      }
      if (r.cp1Min) {
        addLog('TEST-DIST-LIVE', 'CP1', r.bib, shiftTime(distLiveStart, { mins: r.cp1Min, secs: r.idx * 7 }), { op: 'test_op_dist_cp1', note: r.rs === 'dnf' ? '通過 CP1 後辦理棄賽回報' : '' });
      }
      if (r.cp2Min) {
        addLog('TEST-DIST-LIVE', 'CP2', r.bib, shiftTime(distLiveStart, { mins: r.cp2Min, secs: r.idx * 9 }), { op: 'test_op_dist_cp1' });
      }
      if (r.finishMin) {
        addLog('TEST-DIST-LIVE', 'FINISH', r.bib, shiftTime(distLiveStart, { mins: r.finishMin, secs: r.idx * 11 }), { op: 'test_op_dist_fin' });
      }
    });

    // ------------------------------------------------------------------------
    // 3. TEST-DIST-DONE（距離賽③ 已結案封存 — 10 名選手）
    //    100K 完賽八百壯士×4（含 USA/JPN 外籍）、50K 完賽×3、降組完賽(Non-competitive)×1、DNF×1、DNS×1
    // ------------------------------------------------------------------------
    const ddList = [
      { idx: 1, cat: 'TEST-CAT-DD-100', bib: 'F001', name: '諸葛明道', g: 'M', nat: 'TWN', dob: '1980-05-10', city: '台北市', diet: '葷', chk: 'checked_in', rs: 'finished', cp1Min: 185, cp2Min: 392, finishMin: 588, rem: '100K 總一・八百壯士達標' },
      { idx: 2, cat: 'TEST-CAT-DD-100', bib: 'F002', name: 'Miller, John', g: 'M', nat: 'USA', arc: true, dob: '1985-08-22', city: 'New York', diet: '葷', chk: 'checked_in', rs: 'finished', cp1Min: 196, cp2Min: 410, finishMin: 618, rem: '外籍跑者（USA）・100K 完賽' },
      { idx: 3, cat: 'TEST-CAT-DD-100', bib: 'F003', name: '歐陽晴雪', g: 'F', nat: 'TWN', dob: '1988-02-14', city: '花蓮縣', diet: '素', chk: 'checked_in', rs: 'finished', cp1Min: 205, cp2Min: 432, finishMin: 652, pen: 60, rem: '100K 女總一・含 60 秒罰時範例' },
      { idx: 4, cat: 'TEST-CAT-DD-100', bib: 'F004', name: 'Sato, Kenji', g: 'M', nat: 'JPN', arc: true, dob: '1979-11-30', city: 'Tokyo', diet: '葷', chk: 'checked_in', rs: 'finished', cp1Min: 214, cp2Min: 455, finishMin: 695, rem: '外籍跑者（JPN）・100K 完賽' },
      { idx: 5, cat: 'TEST-CAT-DD-50', bib: 'G001', name: '司馬長風', g: 'M', nat: 'TWN', dob: '1987-07-07', city: '台中市', diet: '葷', chk: 'checked_in', rs: 'finished', cp1Min: 188, finishMin: 286, rem: '50K 總一完賽' },
      { idx: 6, cat: 'TEST-CAT-DD-50', bib: 'G002', name: '上官芷若', g: 'F', nat: 'TWN', dob: '1992-04-03', city: '新北市', diet: '素', chk: 'checked_in', rs: 'finished', cp1Min: 204, finishMin: 312, rem: '50K 女總一完賽' },
      { idx: 7, cat: 'TEST-CAT-DD-50', bib: 'G003', name: '范姜志豪', g: 'M', nat: 'TWN', dob: '1983-09-18', city: '新竹縣', diet: '葷', chk: 'checked_in', rs: 'finished', cp1Min: 218, finishMin: 344, rem: '50K 複姓完賽示範' },
      {
        idx: 8, cat: 'TEST-CAT-DD-50', bib: 'F005', name: '鍾承恩', g: 'M', nat: 'TWN', dob: '1986-01-25', city: '桃園市', diet: '葷', chk: 'checked_in', rs: 'finished', cp1Min: 220, finishMin: 365,
        rem: '原 100K 降組 50K 完賽（DUV Non-competitive，Rank 留空）',
        cf: {
          downgrade: {
            fromCatId: 'TEST-CAT-DD-100', fromCatName: '100K 八百壯士組', fromDistanceKm: 100,
            toCatId: 'TEST-CAT-DD-50', toCatName: '50K 峽谷挑戰組',
            stage: 'mid_race', excludeRanking: true, keepOriginalStart: true,
            originalBibNumber: 'F005', downgradedAt: shiftTime(distDoneStart, { mins: 230 }),
            operator: 'test_org_demo', reason: '賽中降組完賽，核發完賽證書不計名次'
          }
        }
      },
      { idx: 9, cat: 'TEST-CAT-DD-100', bib: 'F006', name: '盧柏霖', g: 'M', nat: 'TWN', dob: '1984-10-09', city: '台南市', diet: '葷', chk: 'checked_in', rs: 'dnf', cp1Min: 245, rem: 'CP1 後棄賽（DNF）' },
      { idx: 10, cat: 'TEST-CAT-DD-50', bib: 'G004', name: '姜宜芳', g: 'F', nat: 'TWN', dob: '1994-06-16', city: '高雄市', diet: '素', chk: 'pending', rs: 'dns', rem: '已繳費未出賽（DNS）' }
    ];
    ddList.forEach((r) => {
      const gd = r.arc ? (r.g === 'F' ? 9 : 8) : (r.g === 'F' ? 2 : 1);
      const uid = r.chk === 'checked_in' ? `04:TD:03:00:${String(r.idx).padStart(2, '0')}` : '';
      participants.push(mkTP({
        pid: `TEST-P-DD-${String(r.idx).padStart(2, '0')}`, ev: 'TEST-DIST-DONE', cat: r.cat, bib: r.bib,
        name: r.name, id: makeValidTwId('C', gd, 7030000 + r.idx), g: r.g, nat: r.nat, dob: r.dob, city: r.city, diet: r.diet,
        ph: `09110300${String(r.idx).padStart(2, '0')}`, em: `dd${r.idx}@test.tur.tw`,
        amt: r.cat.endsWith('100') ? 2600 : 1800, l5: `303${String(r.idx).padStart(2, '0')}`, ps: 'PAID',
        uid, chk: r.chk, rs: r.rs, pen: r.pen || 0, rem: r.rem, cf: r.cf
      }));
      if (r.chk === 'checked_in') {
        addLog('TEST-DIST-DONE', 'CHECKIN', r.bib, shiftTime(distDoneStart, { mins: -45 + r.idx * 2 }), { op: 'test_org_demo', note: '報到檢錄完成' });
      }
      if (r.cp1Min) addLog('TEST-DIST-DONE', 'CP1', r.bib, shiftTime(distDoneStart, { mins: r.cp1Min, secs: r.idx * 5 }), { op: 'test_org_demo' });
      if (r.cp2Min) addLog('TEST-DIST-DONE', 'CP2', r.bib, shiftTime(distDoneStart, { mins: r.cp2Min, secs: r.idx * 6 }), { op: 'test_org_demo' });
      if (r.finishMin) addLog('TEST-DIST-DONE', 'FINISH', r.bib, shiftTime(distDoneStart, { mins: r.finishMin, secs: r.idx * 8 }), { op: 'test_org_demo' });
    });

    // ------------------------------------------------------------------------
    // 4. TEST-LAP-REG（計圈賽① 報名中 — 10 名選手）
    //    個人已繳×3、團報 GRP-TEST-02×3、聯合報名 BND-TEST-01×1（與距離賽①合單）、未繳×2、取消×1
    // ------------------------------------------------------------------------
    const lrList = [
      { idx: 1, cat: 'TEST-CAT-LR-12H', bib: 'L001', name: '葉志偉', g: 'M', dob: '1983-05-14', city: '台北市', diet: '葷', amt: 1850, l5: '40101', ps: 'PAID', rem: '[早鳥價] 12H 個人已繳', cf: { tent_need: '共用選手帳' } },
      { idx: 2, cat: 'TEST-CAT-LR-12H', bib: 'L002', name: '高雅雯', g: 'F', dob: '1989-10-21', city: '新北市', diet: '素', amt: 1850, l5: '40102', ps: 'PAID', rem: '[早鳥價] 12H 個人已繳（素食）', cf: { tent_need: '共用選手帳' } },
      { idx: 3, cat: 'TEST-CAT-LR-6H', bib: 'S001', name: '羅文傑', g: 'M', dob: '1991-01-09', city: '桃園市', diet: '葷', amt: 1200, l5: '40103', ps: 'PAID', rem: '[早鳥價] 6H 個人已繳', cf: { tent_need: '不需要' } },
      // 團報 GRP-TEST-02（3 人待繳費，可供承辦人測試「整團一鍵入帳」）
      { idx: 4, cat: 'TEST-CAT-LR-12H', bib: '', gc: 'GRP-TEST-02', gn: '河濱繞圈鐵人團', gr: 'leader', name: '蘇建宇', g: 'M', dob: '1985-06-30', city: '台北市', diet: '葷', amt: 1850, l5: '77889', ps: 'UNPAID', rem: '[早鳥價] 團報 GRP-TEST-02 團長（待整團入帳）', cf: { tent_need: '共用選手帳' } },
      { idx: 5, cat: 'TEST-CAT-LR-6H', bib: '', gc: 'GRP-TEST-02', gn: '河濱繞圈鐵人團', gr: 'member', name: '莊佳樺', g: 'F', dob: '1990-08-12', city: '台北市', diet: '素', amt: 1200, l5: '77889', ps: 'UNPAID', rem: '[早鳥價] 團報 GRP-TEST-02 團員（待整團入帳）', cf: { tent_need: '共用選手帳' } },
      { idx: 6, cat: 'TEST-CAT-LR-6H', bib: '', gc: 'GRP-TEST-02', gn: '河濱繞圈鐵人團', gr: 'member', name: '彭俊廷', g: 'M', dob: '1988-03-27', city: '新北市', diet: '葷', amt: 1200, l5: '77889', ps: 'UNPAID', rem: '[早鳥價] 團報 GRP-TEST-02 團員（待整團入帳）', cf: { tent_need: '不需要' } },
      // 聯合報名 BND-TEST-01（與 TEST-DIST-REG 同一位跑者劉承翰合單）
      { idx: 7, cat: 'TEST-CAT-LR-12H', bib: '', mtn: 'BND-TEST-01', id: bundleRunnerId, name: '劉承翰', g: 'M', dob: '1989-08-08', city: '高雄市', diet: '葷', amt: 1850, l5: '88520', ps: 'UNPAID', rem: '[合併單 BND-TEST-01｜共2場 總額NT$4050] [早鳥價]', cf: { tent_need: '共用選手帳' } },
      // 未繳×2
      { idx: 8, cat: 'TEST-CAT-LR-12H', bib: '', name: '戴怡靜', g: 'F', dob: '1992-11-04', city: '新竹市', diet: '葷', amt: 1850, l5: '66234', ps: 'UNPAID', rem: '[早鳥價] 已報末五碼待對帳', cf: { tent_need: '不需要' } },
      { idx: 9, cat: 'TEST-CAT-LR-6H', bib: '', name: '游宗霖', g: 'M', dob: '1987-07-19', city: '宜蘭縣', diet: '葷', amt: 1200, l5: '', ps: 'UNPAID', rem: '[早鳥價] 尚未匯款', cf: { tent_need: '不需要' } },
      // 取消×1
      { idx: 10, cat: 'TEST-CAT-LR-6H', bib: '', name: '江思穎', g: 'F', dob: '1993-09-15', city: '台中市', diet: '素', amt: 1200, l5: '', ps: 'CANCELLED', rem: '[早鳥價] 取消報名（不佔名額）', cf: { tent_need: '不需要' } }
    ];
    lrList.forEach((r) => {
      const gd = r.g === 'F' ? 2 : 1;
      participants.push(mkTP({
        pid: `TEST-P-LR-${String(r.idx).padStart(2, '0')}`, ev: 'TEST-LAP-REG', cat: r.cat, bib: r.bib,
        gc: r.gc, gn: r.gn, gr: r.gr, mtn: r.mtn,
        name: r.name, id: r.id || makeValidTwId('D', gd, 7040000 + r.idx), g: r.g, dob: r.dob, city: r.city, diet: r.diet,
        ph: `09110400${String(r.idx).padStart(2, '0')}`, em: `lr${r.idx}@test.tur.tw`,
        amt: r.amt, l5: r.l5, ps: r.ps, rem: r.rem, cf: r.cf
      }));
    });

    // ------------------------------------------------------------------------
    // 5. TEST-LAP-LIVE（計圈賽② 鎖報名→晶片進行中 — 10 名選手，每圈 2.0 km，4 小時前鳴槍）
    //    高圈數 15–22 圈進行中×5、中段 8–12 圈進行中×2、已報到 0 圈×1、中途棄賽保留 6 圈×1、已繳未報到×1
    // ------------------------------------------------------------------------
    const llList = [
      { idx: 1, cat: 'TEST-CAT-LL-12H', bib: 'M001', name: '沈建豪', g: 'M', dob: '1984-02-11', city: '台北市', diet: '葷', chk: 'checked_in', rs: 'on_track', laps: 22, paceMin: 10.2, rem: '12H 領先第 1（22 圈／44 km）' },
      { idx: 2, cat: 'TEST-CAT-LL-12H', bib: 'M002', name: '呂姿穎', g: 'F', dob: '1988-06-25', city: '新北市', diet: '素', chk: 'checked_in', rs: 'on_track', laps: 20, paceMin: 11.1, rem: '12H 女子領先（20 圈／40 km）' },
      { idx: 3, cat: 'TEST-CAT-LL-12H', bib: 'M003', name: '傅冠廷', g: 'M', dob: '1986-09-14', city: '桃園市', diet: '葷', chk: 'checked_in', rs: 'on_track', laps: 18, paceMin: 12.2, rem: '12H 進行中（18 圈／36 km）' },
      { idx: 4, cat: 'TEST-CAT-LL-6H', bib: 'N001', name: '柯佳蓉', g: 'F', dob: '1991-04-08', city: '台中市', diet: '葷', chk: 'checked_in', rs: 'on_track', laps: 17, paceMin: 12.8, rem: '6H 領先第 1（17 圈／34 km）' },
      { idx: 5, cat: 'TEST-CAT-LL-6H', bib: 'N002', name: '施明宏', g: 'M', dob: '1982-12-19', city: '高雄市', diet: '葷', chk: 'checked_in', rs: 'on_track', laps: 15, paceMin: 14.3, rem: '6H 進行中（15 圈／30 km）' },
      { idx: 6, cat: 'TEST-CAT-LL-12H', bib: 'M004', name: '魏佩玲', g: 'F', dob: '1990-07-03', city: '新竹市', diet: '素', chk: 'checked_in', rs: 'on_track', laps: 12, paceMin: 17.5, rem: '12H 中段配速（12 圈／24 km）' },
      { idx: 7, cat: 'TEST-CAT-LL-6H', bib: 'N003', name: '丁柏勳', g: 'M', dob: '1993-11-28', city: '台南市', diet: '葷', chk: 'checked_in', rs: 'on_track', laps: 9, paceMin: 21.0, rem: '6H 中段配速（9 圈／18 km）' },
      { idx: 8, cat: 'TEST-CAT-LL-12H', bib: 'M005', name: '余宛庭', g: 'F', dob: '1994-03-16', city: '基隆市', diet: '素', chk: 'checked_in', rs: 'on_track', laps: 0, paceMin: 0, rem: '已報到檢錄（尚未刷第 1 圈）' },
      { idx: 9, cat: 'TEST-CAT-LL-12H', bib: 'M006', name: '簡志宏', g: 'M', dob: '1985-08-05', city: '彰化縣', diet: '葷', chk: 'checked_in', rs: 'dnf', laps: 6, paceMin: 15.0, rem: '[選手棄賽回報] 跑滿 6 圈（12 km）後退賽' },
      { idx: 10, cat: 'TEST-CAT-LL-6H', bib: 'N004', name: '方品涵', g: 'F', dob: '1992-01-22', city: '屏東縣', diet: '葷', chk: 'pending', rs: 'dns', laps: 0, paceMin: 0, rem: '已繳費配號但現場未報到（DNS）' }
    ];
    llList.forEach((r) => {
      const gd = r.g === 'F' ? 2 : 1;
      const uid = r.chk === 'checked_in' ? `04:TL:02:00:${String(r.idx).padStart(2, '0')}` : '';
      participants.push(mkTP({
        pid: `TEST-P-LL-${String(r.idx).padStart(2, '0')}`, ev: 'TEST-LAP-LIVE', cat: r.cat, bib: r.bib,
        name: r.name, id: makeValidTwId('E', gd, 7050000 + r.idx), g: r.g, dob: r.dob, city: r.city, diet: r.diet,
        ph: `09110500${String(r.idx).padStart(2, '0')}`, em: `ll${r.idx}@test.tur.tw`,
        amt: r.cat.endsWith('12H') ? 2200 : 1500, l5: `505${String(r.idx).padStart(2, '0')}`, ps: 'PAID',
        uid, chk: r.chk, rs: r.rs, rem: r.rem
      }));
      if (r.chk === 'checked_in') {
        addLog('TEST-LAP-LIVE', 'CHECKIN', r.bib, shiftTime(lapLiveStart, { mins: -35 + r.idx * 2 }), { op: 'test_op_lap_main', note: '報到檢錄完成' });
      }
      for (let lap = 1; lap <= r.laps; lap++) {
        const cumSec = Math.round(lap * r.paceMin * 60 + r.idx * 3);
        const isManualSample = (r.idx === 1 && lap === 5);
        addLog('TEST-LAP-LIVE', 'LAP', r.bib, shiftTime(lapLiveStart, { secs: cumSec }), {
          lap, op: 'test_op_lap_main', src: isManualSample ? 'manual' : 'nfc',
          note: isManualSample ? '測試手動補圈' : ''
        });
      }
    });

    // ------------------------------------------------------------------------
    // 6. TEST-LAP-DONE（計圈賽③ 已結案封存 — 10 名選手，每圈 5.0 km，15 天前已結案）
    //    12H 完賽×4（20–22 圈＝100–110 km 達八百壯士＋第 1 人附帶 1 筆逾 12H 超時無效圈）、
    //    6H 完賽×3（10–12 圈＝50–60 km）、原 12H 降 6H 降組完賽×1（Non-competitive）、DNF×1、DNS×1
    // ------------------------------------------------------------------------
    const ldList = [
      { idx: 1, cat: 'TEST-CAT-LD-12H', bib: 'P001', name: '潘威廷', g: 'M', dob: '1981-03-19', city: '台北市', diet: '葷', chk: 'checked_in', rs: 'finished', laps: 22, paceMin: 32.0, overtimeMin: 731, rem: '12H 總一 110 km（含 1 筆逾時超時圈示範）' },
      { idx: 2, cat: 'TEST-CAT-LD-12H', bib: 'P002', name: '宋怡萱', g: 'F', dob: '1987-10-08', city: '新北市', diet: '素', chk: 'checked_in', rs: 'finished', laps: 21, paceMin: 33.4, rem: '12H 女總一 105 km・八百壯士達標' },
      { idx: 3, cat: 'TEST-CAT-LD-12H', bib: 'P003', name: '胡承恩', g: 'M', dob: '1984-07-26', city: '台中市', diet: '葷', chk: 'checked_in', rs: 'finished', laps: 20, paceMin: 35.2, rem: '12H 完賽 100 km・八百壯士達標' },
      { idx: 4, cat: 'TEST-CAT-LD-12H', bib: 'P004', name: '唐郁婷', g: 'F', dob: '1989-12-14', city: '桃園市', diet: '葷', chk: 'checked_in', rs: 'finished', laps: 20, paceMin: 35.6, rem: '12H 完賽 100 km・八百壯士達標' },
      { idx: 5, cat: 'TEST-CAT-LD-6H', bib: 'Q001', name: '康智偉', g: 'M', dob: '1986-05-02', city: '高雄市', diet: '葷', chk: 'checked_in', rs: 'finished', laps: 12, paceMin: 29.2, rem: '6H 總一完賽 60 km' },
      { idx: 6, cat: 'TEST-CAT-LD-6H', bib: 'Q002', name: '詹雅筑', g: 'F', dob: '1991-09-29', city: '台南市', diet: '素', chk: 'checked_in', rs: 'finished', laps: 11, paceMin: 31.8, rem: '6H 女總一完賽 55 km' },
      { idx: 7, cat: 'TEST-CAT-LD-6H', bib: 'Q003', name: '侯宇軒', g: 'M', dob: '1993-02-17', city: '新竹市', diet: '葷', chk: 'checked_in', rs: 'finished', laps: 10, paceMin: 34.5, rem: '6H 完賽 50 km' },
      {
        idx: 8, cat: 'TEST-CAT-LD-6H', bib: 'P005', name: '温明達', g: 'M', dob: '1985-04-06', city: '新北市', diet: '葷', chk: 'checked_in', rs: 'finished', laps: 9, paceMin: 36.2,
        rem: '原 12H 降組 6H 完賽 45 km（DUV Non-competitive）',
        cf: {
          downgrade: {
            fromCatId: 'TEST-CAT-LD-12H', fromCatName: '12H 跨夜百K組', fromDistanceKm: 5.0,
            toCatId: 'TEST-CAT-LD-6H', toCatName: '6H 跨夜繞圈組',
            stage: 'mid_race', excludeRanking: true, keepOriginalStart: true,
            originalBibNumber: 'P005', downgradedAt: shiftTime(lapDoneStart, { mins: 335 }),
            operator: 'test_org_demo', reason: '原 12H 賽中改報 6H 結算完賽，不計名次'
          }
        }
      },
      { idx: 9, cat: 'TEST-CAT-LD-12H', bib: 'P006', name: '連冠宇', g: 'M', dob: '1988-08-20', city: '宜蘭縣', diet: '葷', chk: 'checked_in', rs: 'dnf', laps: 5, paceMin: 34.0, rem: '跑完 5 圈（25 km）退賽（DNF）' },
      { idx: 10, cat: 'TEST-CAT-LD-6H', bib: 'Q004', name: '倪思涵', g: 'F', dob: '1995-01-13', city: '花蓮縣', diet: '素', chk: 'pending', rs: 'dns', laps: 0, paceMin: 0, rem: '已繳費未出賽（DNS）' }
    ];
    ldList.forEach((r) => {
      const gd = r.g === 'F' ? 2 : 1;
      const uid = r.chk === 'checked_in' ? `04:TL:03:00:${String(r.idx).padStart(2, '0')}` : '';
      participants.push(mkTP({
        pid: `TEST-P-LD-${String(r.idx).padStart(2, '0')}`, ev: 'TEST-LAP-DONE', cat: r.cat, bib: r.bib,
        name: r.name, id: makeValidTwId('F', gd, 7060000 + r.idx), g: r.g, dob: r.dob, city: r.city, diet: r.diet,
        ph: `09110600${String(r.idx).padStart(2, '0')}`, em: `ld${r.idx}@test.tur.tw`,
        amt: r.cat.endsWith('12H') ? 2200 : 1500, l5: `606${String(r.idx).padStart(2, '0')}`, ps: 'PAID',
        uid, chk: r.chk, rs: r.rs, rem: r.rem, cf: r.cf
      }));
      if (r.chk === 'checked_in') {
        addLog('TEST-LAP-DONE', 'CHECKIN', r.bib, shiftTime(lapDoneStart, { mins: -40 + r.idx * 2 }), { op: 'test_org_demo', note: '報到檢錄完成' });
      }
      for (let lap = 1; lap <= r.laps; lap++) {
        const cumSec = Math.round(lap * r.paceMin * 60 + r.idx * 4);
        addLog('TEST-LAP-DONE', 'LAP', r.bib, shiftTime(lapDoneStart, { secs: cumSec }), { lap, op: 'test_org_demo', src: 'nfc' });
      }
      if (r.overtimeMin) {
        addLog('TEST-LAP-DONE', 'LAP', r.bib, shiftTime(lapDoneStart, { mins: r.overtimeMin, secs: 25 }), {
          lap: r.laps + 1, op: 'test_org_demo', src: 'nfc', valid: true,
          note: '逾 12H 限時之超時圈（系統自動標示不計有效圈）'
        });
      }
    });

    // 不寫入正式歷屆成績表，避免干擾真實歷屆資料庫
    const historyResults = [];

    return { users, events, categories, stations, participants, timingLogs, historyResults };
  }

  // 向下相容舊匯出名稱
  const buildTestSuite10Scenarios = buildTestSuite6Stages;

  function mergeTestSuiteIntoState(state) {
    const suite = buildTestSuite6Stages();
    const kfMap = {
      events: 'eventId', categories: 'catId', stations: 'stationId',
      participants: 'participantId', timingLogs: 'logId', historyResults: 'historyId', users: 'username'
    };
    const merged = {};
    Object.keys(kfMap).forEach((store) => {
      const kf = kfMap[store];
      // 先保留全部非測試資料，再以最新的 TEST-* 測試套件覆寫對應鍵，確保不重複也不影響正式資料
      const map = new Map();
      (state[store] || []).forEach((item) => {
        if (!isTestSuiteRecord(store, item) && item && item[kf]) {
          map.set(String(item[kf]), item);
        }
      });
      (suite[store] || []).forEach((item) => {
        if (item && item[kf]) map.set(String(item[kf]), item);
      });
      merged[store] = [...map.values()];
    });
    return { suite, merged };
  }

  function stripTestSuiteFromState(state) {
    const stores = ['events', 'categories', 'stations', 'participants', 'timingLogs', 'historyResults', 'users'];
    const cleaned = {};
    const removedCounts = {};
    let totalRemoved = 0;
    stores.forEach((store) => {
      const before = Array.isArray(state[store]) ? state[store] : [];
      const after = before.filter((item) => !isTestSuiteRecord(store, item));
      cleaned[store] = after;
      removedCounts[store] = before.length - after.length;
      totalRemoved += removedCounts[store];
    });
    const beforeQueue = Array.isArray(state.syncQueue) ? state.syncQueue : [];
    const afterQueue = beforeQueue.filter((q) => !isTestSuiteSyncQueueItem(q));
    cleaned.syncQueue = afterQueue;
    removedCounts.syncQueue = beforeQueue.length - afterQueue.length;
    totalRemoved += removedCounts.syncQueue;
    return { cleaned, removedCounts, totalRemoved };
  }

  /* --------------------------------------------------------------------------
   * Group Registration Helpers (第 1 位為團長、其餘為組員，統一匯款與單一管理窗口)
   * -------------------------------------------------------------------------- */
  function getGroupMembers(participants, groupCode, eventId = '') {
    const gc = String(groupCode || '').trim().toUpperCase();
    if (!gc) return [];
    return (participants || []).filter((p) => {
      if (!p) return false;
      if (String(p.groupCode || '').trim().toUpperCase() !== gc) return false;
      if (eventId && String(p.eventId || '') !== String(eventId)) return false;
      return String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
    });
  }

  function getGroupLeader(participants, groupCode, eventId = '') {
    const members = getGroupMembers(participants, groupCode, eventId);
    if (!members.length) return null;
    const explicit = members.find((p) => String(p.groupRole || '').toLowerCase() === 'leader');
    return explicit || members[0];
  }

  function getParticipantGroupRole(p, participants) {
    if (!p || !String(p.groupCode || '').trim()) return '';
    const explicit = String(p.groupRole || '').toLowerCase();
    if (explicit === 'leader' || explicit === 'member') return explicit;
    const leader = getGroupLeader(participants, p.groupCode, p.eventId);
    if (!leader) return '';
    return leader.participantId === p.participantId ? 'leader' : 'member';
  }

  function summarizeGroupOrders({ participants = [], categories = [], eventId = '' }) {
    const catMap = new Map((categories || []).map((c) => [c.catId, c.name]));
    const scoped = (participants || []).filter((p) => {
      if (!p || !String(p.groupCode || '').trim()) return false;
      if (eventId && String(p.eventId || '') !== String(eventId)) return false;
      return String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
    });
    const map = new Map();
    scoped.forEach((p) => {
      const gc = String(p.groupCode).trim().toUpperCase();
      const key = `${p.eventId}::${gc}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    });
    const out = [];
    map.forEach((members) => {
      const leader = members.find((m) => String(m.groupRole || '').toLowerCase() === 'leader') || members[0];
      const ordered = [leader, ...members.filter((m) => m.participantId !== leader.participantId)];
      const unpaid = ordered.filter((m) => ['UNPAID', 'PENDING_PAY'].includes(String(m.payStatus || '').toUpperCase()));
      const paid = ordered.filter((m) => String(m.payStatus || '').toUpperCase() === 'PAID');
      const totalAmount = ordered.reduce((s, m) => s + Number(m.totalAmount || 0), 0);
      const last5 = leader.remittanceLast5 || (ordered.find((m) => m.remittanceLast5)?.remittanceLast5 || '');
      out.push({
        eventId: leader.eventId,
        groupCode: String(leader.groupCode || '').trim().toUpperCase(),
        groupName: leader.groupName || '團體報名',
        leader,
        members: ordered.map((m) => ({
          ...m,
          role: m.participantId === leader.participantId ? 'leader' : 'member',
          catName: catMap.get(m.catId) || m.catId
        })),
        memberCount: ordered.length,
        totalAmount,
        paidCount: paid.length,
        unpaidCount: unpaid.length,
        allPaid: unpaid.length === 0 && paid.length > 0,
        payMethod: leader.payMethod || 'MANUAL_ATM',
        remittanceLast5: last5
      });
    });
    return out.sort((a, b) => Number(a.allPaid) - Number(b.allPaid) || a.groupCode.localeCompare(b.groupCode));
  }

  function buildGroupShareUrl(groupCode) {
    const gc = String(groupCode || '').trim().toUpperCase();
    if (!gc) return '';
    try {
      const origin = (global.location && global.location.origin && global.location.origin !== 'null')
        ? global.location.origin
        : '';
      const pathname = (global.location && global.location.pathname) ? global.location.pathname : '/';
      return `${origin}${pathname}#group/${encodeURIComponent(gc)}`;
    } catch (_) {
      return `#group/${encodeURIComponent(gc)}`;
    }
  }

  function buildGroupLineInviteText({ eventName = '', groupName = '', groupCode = '', leaderName = '', shareUrl = '' }) {
    const url = shareUrl || buildGroupShareUrl(groupCode);
    return [
      `🏃【${groupName || '團體報名'}】揪團報名囉！`,
      eventName ? `📌 賽事：${eventName}` : '',
      leaderName ? `👑 團長：${leaderName}` : '',
      `🔑 團報碼：${groupCode}`,
      `👉 請點此連結填寫您的個人報名資料（費用由團長彙整後統一匯款，免填末五碼）：`,
      url
    ].filter(Boolean).join('\n');
  }

  function recalcDraftMemberAmount(ev, cat, member) {
    const pr = getEffectiveCategoryPrice(ev, cat);
    const sc = parseJsonSafe(ev?.formSchemaJson, defaultFormSchema());
    const addonDefs = Array.isArray(sc?.addons) ? sc.addons : [];
    const chosen = parseJsonSafe(member?.addonsDetail, []);
    const cf = parseJsonSafe(member?.customFieldsJson, {});
    let addonSum = 0;
    if (Array.isArray(chosen)) {
      chosen.forEach((label) => {
        const s = String(label || '').trim();
        if (!s) return;
        const def = addonDefs.find((a) => a && (s === a.name || s.startsWith(a.name)));
        const isLodg = Boolean((def && (def.code === 'lodging' || /住宿/.test(String(def.name || '')))) || /住宿/.test(s));
        const isGear = Boolean((def && (def.code === 'sport_gear' || /運動用品|體育用品/.test(String(def.name || '')))) || /運動用品|體育用品/.test(s));
        if (isLodg) addonSum += Math.max(0, Number(cf?.lodging_amount ?? def?.price ?? 0));
        else if (isGear) addonSum += Math.max(0, Number(cf?.gear_amount ?? def?.price ?? 0));
        else if (def) addonSum += Math.max(0, Number(def.price || 0));
      });
    }
    return {
      totalAmount: pr.fee + addonSum,
      catFee: pr.fee,
      regularFee: pr.regularFee,
      isEarlyBird: pr.isEarlyBird,
      addonSum
    };
  }

  /* --------------------------------------------------------------------------
   * 10. Web NFC v3.2 雙模讀寫、防重入防抖與 UID 碰撞防護核心
   * -------------------------------------------------------------------------- */
  const PLACEHOLDER_CHIP_UIDS = new Set(['', 'NDEF-WRITTEN', 'NDEF-VERIFIED', 'NDEF', 'NONE', '-', 'NULL', 'UNDEFINED']);

  function isPlaceholderChipUid(uid) {
    const s = String(uid || '').trim().toUpperCase();
    return PLACEHOLDER_CHIP_UIDS.has(s) || s.startsWith('SELF-NFC-');
  }

  function normalizeChipUid(uid) {
    const s = String(uid || '').trim().toUpperCase();
    return isPlaceholderChipUid(s) ? '' : s;
  }

  function findChipUidOwner(participants, eventId, uid, excludeParticipantId = '') {
    const cleanUid = normalizeChipUid(uid);
    if (!cleanUid) return null;
    const evId = String(eventId || '').trim();
    const excl = String(excludeParticipantId || '').trim();
    return (participants || []).find((p) =>
      p &&
      (!evId || String(p.eventId || '').trim() === evId) &&
      String(p.participantId || '').trim() !== excl &&
      normalizeChipUid(p.chipUid) === cleanUid
    ) || null;
  }

  function utf8ByteLength(str) {
    try { return new TextEncoder().encode(String(str || '')).length; }
    catch (_) { return unescape(encodeURIComponent(String(str || ''))).length; }
  }

  const TurNFC = (() => {
    class SoundFX {
      constructor() { this.ctx = null; this.enabled = true; }
      _ensureCtx() {
        if (!this.enabled) return null;
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!this.ctx) this.ctx = new AudioCtx();
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return this.ctx;
      }
      _tone(freq, durationMs, type = 'sine', gainVal = 0.25, delaySec = 0) {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const now = ctx.currentTime + delaySec;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(gainVal, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + durationMs / 1000 + 0.02);
      }
      beepSuccess() { this._tone(1046.5, 90, 'sine', 0.28, 0); this._tone(1568.0, 140, 'sine', 0.30, 0.09); this.vibrate([80]); }
      beepWriteVerified() { this._tone(880, 80, 'triangle', 0.25, 0); this._tone(1174.6, 80, 'triangle', 0.25, 0.09); this._tone(1760, 180, 'triangle', 0.30, 0.18); this.vibrate([60, 50, 120]); }
      beepWarning() { this._tone(520, 110, 'square', 0.18, 0); this._tone(420, 160, 'square', 0.18, 0.13); this.vibrate([120, 60, 120]); }
      beepError() { this._tone(260, 260, 'sawtooth', 0.22, 0); this.vibrate([220]); }
      beepGun() { this._tone(180, 180, 'sawtooth', 0.35, 0); this._tone(900, 320, 'triangle', 0.32, 0.05); this.vibrate([200, 80, 200]); }
      vibrate(pattern) { if (global.navigator?.vibrate) { try { global.navigator.vibrate(pattern); } catch (_) {} } }
    }

    function translateError(err) {
      if (!err) return '未知的 NFC 錯誤';
      const name = err.name || 'Error';
      const rawMsg = err.message || String(err);
      const rawTag = ` [${name}: ${rawMsg}]`;
      if (name === 'NotAllowedError') return 'NFC 權限遭拒或未開啟：請開啟手機 NFC 並允許 Chrome 使用 NFC 裝置。' + rawTag;
      if (name === 'NotSupportedError') return '此晶片不支援標準 NDEF 寫入（可能為唯讀卡或 MIFARE Classic），請改點「🔗 僅綁定晶片 UID」。' + rawTag;
      if (name === 'NetworkError' || name === 'IOError') return '晶片傳輸中斷：請緊貼手機背面 NFC 天線靜止 1～2 秒；若反覆失敗請改用「🔗 僅綁定晶片 UID」。' + rawTag;
      if (name === 'NotReadableError') return '無法讀取晶片（移開太快或晶片損壞），請緊貼天線停留 1 秒重試。' + rawTag;
      if (name === 'AbortError') return '已取消或等待逾時，請重新點擊按鈕後再貼近晶片。';
      if (name === 'InvalidStateError') return '手機 NFC 正忙線中，請稍候 1 秒重試。' + rawTag;
      return rawMsg + rawTag;
    }

    class NFCManager {
      constructor() {
        this.reader = null;
        this.scanAbortController = null;
        this.opAbortController = null;
        this.isScanning = false;
        this.isBusy = false;
        this._handlingReading = false;
        this._lastTagSeenMap = new Map();
        this._lastOpEndedAt = 0;
        this.sound = new SoundFX();
      }
      async _waitSettle(minGapMs = 180) {
        const elapsed = Date.now() - (this._lastOpEndedAt || 0);
        if (elapsed < minGapMs) {
          await new Promise((r) => setTimeout(r, minGapMs - elapsed));
        }
      }
      getDiagnostics() {
        const isSecure = Boolean(global.isSecureContext || global.location?.hostname === 'localhost' || global.location?.hostname === '127.0.0.1');
        const hasNDEF = 'NDEFReader' in global;
        const ua = global.navigator?.userAgent || '';
        const isAndroid = /Android/i.test(ua);
        let statusMessage = '🟢 Web NFC 就緒（支援寫入、回讀驗證與真實 UID 綁定）';
        if (!isSecure) statusMessage = '🔴 非 HTTPS 連線，Web NFC 已停用';
        else if (!hasNDEF) statusMessage = isAndroid ? '🟡 請改用 Android Chrome 開啟（勿用 LINE/FB 內建瀏覽器）' : '🟡 電腦／iPhone 模擬模式（實機寫卡請用 Android Chrome）';
        return { supported: isSecure && hasNDEF, isSecure, hasNDEF, isAndroid, statusMessage };
      }
      encodeChipPayload({ name, idNumber, bib }) {
        let cleanName = String(name || '').replace(/\|/g, ' ').trim();
        const cleanId = String(idNumber || '').replace(/\|/g, '').trim().toUpperCase();
        const cleanBib = String(bib || '').replace(/\|/g, '').trim().toUpperCase();
        const suffix = cleanId || (cleanBib ? `BIB:${cleanBib}` : '');
        // NTAG213 可用空間約 137~144 bytes，扣除 NDEF 標頭保留上限 116 bytes 避免寫入溢位 IOError
        const maxBytes = 116;
        let payload = `${cleanName}|${suffix}`;
        while (cleanName.length > 1 && utf8ByteLength(payload) > maxBytes) {
          cleanName = cleanName.slice(0, -1);
          payload = `${cleanName}|${suffix}`;
        }
        return payload;
      }
      decodeNdefMessage(message) {
        const records = (message && message.records) || [];
        for (const record of records) {
          if (!record || !record.data || record.data.byteLength === 0) continue;
          let text = '';
          try { text = new TextDecoder(record.encoding || 'utf-8').decode(record.data).trim(); }
          catch (_) { try { text = new TextDecoder('utf-8').decode(record.data).trim(); } catch (_) { continue; } }
          if (!text) continue;
          if (text.startsWith('{')) {
            try {
              const obj = JSON.parse(text);
              const idNumber = String(obj.id || obj.idNumber || '').trim().toUpperCase();
              const name = String(obj.name || '').trim();
              if (idNumber || name) return { name, idNumber, bib: String(obj.bib || '').trim().toUpperCase(), raw: text, recordType: record.recordType };
            } catch (_) {}
          }
          if (text.includes('|')) {
            const parts = text.split('|').map((s) => s.trim());
            if (parts.length === 2) {
              const second = parts[1].toUpperCase();
              if (second.startsWith('BIB:')) {
                return { name: parts[0], idNumber: '', bib: second.slice(4).trim(), raw: text, recordType: record.recordType };
              }
              return { name: parts[0], idNumber: second, bib: '', raw: text, recordType: record.recordType };
            }
            if (parts.length >= 3) return { bib: parts[0].toUpperCase(), name: parts[1], idNumber: parts[2].toUpperCase(), raw: text, recordType: record.recordType };
          }
          if (record.recordType === 'text' || record.recordType === 'mime' || record.recordType === 'unknown') {
            if (/^BIB:/i.test(text)) {
              return { name: '', idNumber: '', bib: text.slice(4).trim().toUpperCase(), raw: text, recordType: record.recordType };
            }
            const looksLikeId = /^[A-Z][0-9A-Z]{6,12}$/i.test(text);
            return { name: looksLikeId ? '' : text, idNumber: looksLikeId ? text.toUpperCase() : '', bib: '', raw: text, recordType: record.recordType };
          }
        }
        return null;
      }
      cancelActiveOperation() {
        if (this.opAbortController) {
          try { this.opAbortController.abort(); } catch (_) {}
          this.opAbortController = null;
          this._lastOpEndedAt = Date.now();
        }
        this.isBusy = false;
      }
      stopScanning() {
        if (this.scanAbortController) {
          try { this.scanAbortController.abort(); } catch (_) {}
          this.scanAbortController = null;
          this._lastOpEndedAt = Date.now();
        }
        this.reader = null;
        this.isScanning = false;
        this.isBusy = false;
        this._handlingReading = false;
        this._readingQueue = [];
      }
      async startScanning(onTagRead, onError, opts = {}) {
        const diag = this.getDiagnostics();
        if (!diag.supported) throw new Error(diag.statusMessage);
        this.cancelActiveOperation();
        this.stopScanning();
        await this._waitSettle(150);
        const hwDebounceMs = Number(opts.hwDebounceMs) || 1200;
        this._lastTagSeenMap.clear();
        this._readingQueue = [];
        this.scanAbortController = new AbortController();
        const ndef = new global.NDEFReader();
        this.reader = ndef;
        const drainQueue = () => {
          if (this._handlingReading || !this._readingQueue || !this._readingQueue.length) return;
          this._handlingReading = true;
          const nextTag = this._readingQueue.shift();
          Promise.resolve(onTagRead(nextTag))
            .catch((err) => { if (onError) onError(err); })
            .finally(() => {
              this._handlingReading = false;
              if (this.isScanning && this._readingQueue && this._readingQueue.length) {
                drainQueue();
              }
            });
        };
        ndef.addEventListener('readingerror', () => {
          this.sound.beepError();
          if (onError) onError(new Error('無法讀取晶片，請緊貼手機背面 NFC 天線 1 秒重試'));
        });
        ndef.addEventListener('reading', (event) => {
          const uid = normalizeChipUid(event.serialNumber);
          const parsed = this.decodeNdefMessage(event.message);
          const dedupeKey = uid || (parsed && (parsed.idNumber || parsed.bib || parsed.raw)) || '';
          const now = Date.now();
          if (dedupeKey) {
            const lastSeen = this._lastTagSeenMap.get(dedupeKey) || 0;
            if (now - lastSeen < hwDebounceMs) return; // 硬體層 1.2 秒防連觸，避免同卡靠太近連發兩筆
            this._lastTagSeenMap.set(dedupeKey, now);
          }
          // 定期清理超過 30 秒之舊鍵
          if (this._lastTagSeenMap.size > 120) {
            for (const [k, ts] of this._lastTagSeenMap.entries()) {
              if (now - ts > 30000) this._lastTagSeenMap.delete(k);
            }
          }
          let tagObj = null;
          if (parsed && (parsed.idNumber || parsed.name || parsed.bib)) {
            tagObj = { ...parsed, nfcUid: uid, uidOnly: false, source: 'nfc', sensedAtMs: now };
          } else if (uid) {
            tagObj = { name: '', idNumber: '', bib: '', raw: '', nfcUid: uid, uidOnly: true, source: 'nfc', sensedAtMs: now };
          } else {
            this.sound.beepError();
            if (onError) onError(new Error('感應到空白晶片且無可辨識 UID，請先寫入晶片或綁定 UID'));
            return;
          }
          // FIFO 緩衝佇列：即使終點集團連刷 (<100ms)，立即鎖定精確時間戳並依序處理，絕不靜默掉單
          if (this._readingQueue.length < 64) {
            this._readingQueue.push(tagObj);
          }
          drainQueue();
        });
        try {
          await ndef.scan({ signal: this.scanAbortController.signal });
          this.isScanning = true;
          this.isBusy = true;
        } catch (err) {
          this.stopScanning();
          throw new Error(translateError(err));
        }
      }
      async writeChip({ name, idNumber, bib }, { onStep, maxRetries = 1 } = {}) {
        const diag = this.getDiagnostics();
        if (!diag.supported) throw new Error(diag.statusMessage);
        this.stopScanning();
        this.cancelActiveOperation();
        await this._waitSettle(180);
        const targetId = String(idNumber || '').trim().toUpperCase();
        const targetName = String(name || '').trim();
        const targetBib = String(bib || '').trim().toUpperCase();
        const payloadStr = this.encodeChipPayload({ name: targetName, idNumber: targetId, bib: targetBib });
        if (!targetId && !targetBib) {
          throw new Error('該選手缺少身分證與號碼布，無法寫入有效識別晶片資料。');
        }
        let lastErr = null;
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          const ac = new AbortController();
          this.opAbortController = ac;
          this.isBusy = true;
          const ndef = new global.NDEFReader();
          this.reader = ndef;
          if (onStep) {
            onStep(attempt === 0
              ? `📡 請將晶片緊貼手機背面靜止 1～2 秒…（寫入：${maskNdefPayload(payloadStr)}）`
              : `🔁 偵測到瞬斷，自動重試中！請重新將晶片緊貼天線靜止 1.5 秒…`);
          }
          const timer = setTimeout(() => ac.abort(), 30000);
          try {
            await ndef.write(
              { records: [{ recordType: 'text', encoding: 'utf-8', lang: 'zh', data: payloadStr }] },
              { overwrite: true, signal: ac.signal }
            );
            clearTimeout(timer);
            this.opAbortController = null; this.reader = null; this.isBusy = false; this._lastOpEndedAt = Date.now();
            this.sound.beepWriteVerified();
            return { written: true, name: targetName, idNumber: targetId, bib: targetBib, raw: payloadStr };
          } catch (err) {
            clearTimeout(timer);
            this.opAbortController = null; this.reader = null; this.isBusy = false; this._lastOpEndedAt = Date.now();
            lastErr = err;
            const retryable = err && (err.name === 'IOError' || err.name === 'NetworkError' || err.name === 'InvalidStateError');
            if (attempt < maxRetries && retryable) {
              await new Promise((r) => setTimeout(r, 450));
              continue;
            }
            const translated = new Error(translateError(err));
            translated.originalName = err?.name || '';
            throw translated;
          }
        }
        const translated = new Error(translateError(lastErr));
        translated.originalName = lastErr?.name || '';
        throw translated;
      }
      async readSingleTag(onStep, timeoutMs = 25000) {
        const diag = this.getDiagnostics();
        if (!diag.supported) throw new Error(diag.statusMessage);
        this.stopScanning();
        this.cancelActiveOperation();
        await this._waitSettle(200);
        const ac = new AbortController();
        this.opAbortController = ac;
        this.isBusy = true;
        if (onStep) onStep('📡 請將 NFC 晶片緊貼手機背面感應區…');
        const ndef = new global.NDEFReader();
        this.reader = ndef;
        return new Promise((resolve, reject) => {
          let settled = false;
          const finish = (fn, arg) => {
            if (settled) return;
            settled = true;
            cleanup();
            fn(arg);
          };
          const timer = setTimeout(() => finish(reject, new Error('等待讀取逾時（25 秒），請重試。')), timeoutMs);
          const cleanup = () => {
            clearTimeout(timer);
            if (!ac.signal.aborted) { try { ac.abort(); } catch (_) {} }
            this.opAbortController = null; this.reader = null; this.isBusy = false; this._lastOpEndedAt = Date.now();
          };
          ac.signal.addEventListener('abort', () => {
            finish(reject, new Error('已取消晶片讀取操作'));
          }, { once: true });
          ndef.addEventListener('reading', (event) => {
            const uid = normalizeChipUid(event.serialNumber);
            const parsed = this.decodeNdefMessage(event.message);
            const recordTypes = ((event.message && event.message.records) || []).map((r) => r.recordType);
            this.sound.beepSuccess();
            finish(resolve, { nfcUid: uid, parsed, recordTypes, raw: parsed ? parsed.raw : '' });
          }, { once: true });
          ndef.addEventListener('readingerror', () => {
            this.sound.beepError();
            finish(reject, new Error('讀取晶片失敗：請緊貼天線停留 1 秒重試。'));
          }, { once: true });
          ndef.scan({ signal: ac.signal }).catch((err) => finish(reject, new Error(translateError(err))));
        });
      }
      async writeAndVerifyChip({ name, idNumber, bib }, { onStep, verifyTimeoutMs = 15000 } = {}) {
        const res = await this.writeChip({ name, idNumber, bib }, { onStep });
        if (onStep) onStep('✅ NDEF 寫入完成！請稍微移開晶片 0.5 秒後「再次貼靠」完成回讀驗證與真實 UID 綁定…');
        await new Promise((r) => setTimeout(r, 450));
        try {
          const readBack = await this.readSingleTag(onStep, verifyTimeoutMs);
          const expId = String(idNumber || '').trim().toUpperCase();
          const expBib = String(bib || '').trim().toUpperCase();
          const gotId = String(readBack.parsed?.idNumber || '').trim().toUpperCase();
          const gotBib = String(readBack.parsed?.bib || '').trim().toUpperCase();
          const matched = (expId && gotId === expId) || (!expId && expBib && gotBib === expBib);
          return {
            ...res,
            verified: Boolean(matched),
            readBack,
            nfcUid: normalizeChipUid(readBack.nfcUid)
          };
        } catch (verifyErr) {
          return {
            ...res,
            verified: false,
            verifyWarning: verifyErr?.message || '回讀逾時（NDEF 已寫入，稍後可點回讀驗證綁定 UID）',
            nfcUid: ''
          };
        }
      }
      async mockWriteChip({ name, idNumber, bib }, { onStep } = {}) {
        const targetId = String(idNumber || '').trim().toUpperCase();
        const targetName = String(name || '').trim();
        const targetBib = String(bib || '').trim().toUpperCase();
        const payloadStr = this.encodeChipPayload({ name: targetName, idNumber: targetId, bib: targetBib });
        if (onStep) onStep(`[模擬] 寫入並回讀驗證中：${maskNdefPayload(payloadStr)}…`);
        await new Promise((r) => setTimeout(r, 200));
        this.sound.beepWriteVerified();
        return {
          written: true,
          verified: true,
          nfcUid: '04:' + Math.random().toString(16).slice(2, 4).toUpperCase() + ':' + Math.random().toString(16).slice(2, 4).toUpperCase() + ':88',
          name: targetName,
          idNumber: targetId,
          bib: targetBib,
          raw: payloadStr
        };
      }
    }

    return new NFCManager();
  })();

  global.getSyncedNow = getSyncedNow;
  global.getSyncedDate = getSyncedDate;

  global.TurCore = {
    APP_VERSION,
    APP_UPDATED_AT,
    APP_VERSION_LABEL,
    DIET_OPTIONS,
    normalizeDietValue,
    isWeakSequentialPassword,
    getParticipantDowngrade,
    parseDnfCoords,
    getParticipantDnfInfo,
    getEventDowngradeConfig,
    evaluateDowngradeType,
    getDowngradeTargetCategories,
    isLapRaceLockedForRunner,
    haversineDistanceKm,
    normalizeTrackPoints,
    compressTrackPoints,
    computeTrackDistances,
    getPointByKm,
    pickHighestCategory,
    sanitizeCommentText,
    getEventPhotoAlbum,
    getEffectiveParticipantRaceStart,
    calcCutoffFromStartAndHours,
    calcHoursBetweenStartAndCutoff,
    splitDateTime24,
    combineDateTime24,
    renderDateTime24Html,
    bindDateTime24,
    setDateTime24Value,
    sortEventStationsDefault,
    parseCategoryStationOrder,
    parseCategoryStationRouteCodes,
    getCategoryStations,
    getCategoryStationRoute,
    hasCategoryCustomStationOrder,
    isCategoryExpectedAtStation,
    checkCategoryStationSequence,
    validateTimingSequence,
    appendTimingNoteTags,
    getExpectedCategoriesForStation,
    suggestCategoryStationOrder,
    suggestCategoryStationRoute,
    getCategorySchedule,
    getEventScheduleSummary,
    isUserEnabled,
    normalizeUserRecord,
    isValidRunnerName,
    DEFAULT_GAS_URL,
    PAYUNi_FEATURE_ENABLED,
    isPlaceholderChipUid,
    normalizeChipUid,
    findChipUidOwner,
    NFC: TurNFC,
    onLogoReady,
    getSyncedNow, getSyncedDate, getClockOffsetMs, getClockDriftStatus, updateClockOffsetFromResponse, setClockOffsetListener,
    pad2, formatDateTime, parseDateTime, formatDuration, parseDurationToSec, formatPace, escapeHtml, maskIdCard, maskPhone, maskNdefPayload,
    formatDistanceKm, normalizeExcelDate, normalizeFinishTime, isFinishedStatus, isValidIdCard10, getNextOperatorUsername, buildAutoStationOperatorUser,
    COMPOUND_SURNAMES_28, splitFullName, mergeNameParts, zhToEnEventName, zhToEnEventNameDetailed, translateEventNameCloud, attachSmartEventNameTranslator, formatEnglishLongDate, iso3ToCountryName, toEnglishCityName,
    verifyTaiwanIdChecksum, inferGenderFromId, calcAge, validateRunnerBaseFields, sha256Hex,
    CURATED_BANNERS, HERO_BANNER_SLIDES, DEFAULT_BROCHURE_TEMPLATE, buildStandardBrochureTemplate, getEffectiveEventQuota, maskRunnerNameCircle, buildEventShareUrl, copyOrShareEventLink, DEFAULT_TUR_ADDONS, DEFAULT_ADDONS_NOTE_FIELD, CUSTOM_FIELD_TYPES, CUSTOM_FIELD_PRESETS, DEFAULT_REG_FIELDS, getEffectiveRegFieldOrder, HISTORY_IMPORT_SPEC, EXTERNAL_IMPORT_SPEC, PAYMENT_MODES,
    getBannerStyle, resolveBannerAsset, renderBannerVisualLayersHtml, sanitizeSafeUrl, linkifyPlainText, sanitizeBrochureText, sanitizeBrochureHtml, renderBrochureHtml, getTodayDateStr, addDaysDateStr, getAnnouncementStatus, isAnnouncementPinned, sortAnnouncements, getActiveAnnouncements, sanitizeEventForStorage, sanitizeGlobalConfigForExport, normalizeEventData, defaultFormSchema, getEventBankInfo, validateEventDateChain, getEventRegistrationWindowStatus, hasEarlyBirdRegistrations, getEventBibConfirmInfo, isEventBibConfirmed, getEventPaymentMode, getEventPayuniConfig, getPayuniNotifyUrl, checkMultiEventPayuniMerIdConsistency, normalizeEarlyBirdEnd, getEventEarlyBirdConfig, isEarlyBirdActive, getEffectiveCategoryPrice, evaluateEventDeleteEligibility, formatRemainDurationZh, evaluateChipEventStatus, formatChipEventOptionLabel, evaluateStationTimeGuard, defaultCertConfig, parseJsonSafe,
    TurDB, validateGasUrl, isValidGasUrl, buildGasQueryUrl, gasGet, gasPost, setAuthTokenProvider,
    isEventNameWarrior800, resolveHistoryWarrior800, isCategoryWarrior800, isWarrior800Eligible, computeLeaderboard, computeEventProgressAnalytics, evaluateEventStageGates,
    FUN_CERT_QUOTES_DNF, FUN_CERT_QUOTES_DOWNGRADE, getCertKind, pickFunCertQuote,
    isCertEligible, getHistoryEventSummaries, buildHistoryEventContext, buildUnifiedHistoryRecords, assignUnifiedRunnerKeys, normalizePersonName, normalizeGenderCode, normalizeIdCardHash, makeIndividualHistoryHash, sha256HexSync, buildHistoryMemberLinkCandidates, applyMemberToHistoryRows, parseDelimitedTextToMatrix, parseHistory13Rows, parseExternalRosterRows,
    extractHistoryFileMeta, inferDistanceKmFromCategory, normalizeHistoryStatusSmart, isValidFinishTimeStr, parseHistoryWarrior800Flag, buildHistory18SampleRows, mergeHistoryNameCells, detectHistoryHeaderRowIndex, autoMapHistoryColumns, revalidateHistoryImportRow, validateAndBuildHistoryImportRows, summarizeHistoryImportItems, finalizeHistoryImportRows, filterHistoryResults, buildHistoryQueryExportData,
    isBundleOrderCode, generateBundleOrderCode, summarizeBundleOrders,
    getGroupMembers, getGroupLeader, getParticipantGroupRole, summarizeGroupOrders,
    buildGroupShareUrl, buildGroupLineInviteText, recalcDraftMemberAmount,
    FONT_SCALE_MODES, applyFontScale, getSavedFontScale, getRaceTypeWorkflow, getStationSopInfo,
    bindFastInput, ensureExternalLib, ensureAppModule, ensureCertFonts,
    CERT_LAYOUTS, CERT_PALETTES, CERT_FONTS, CERT_CUSTOM_ELEMENTS, CHIP_SPLIT_FORMATS, defaultChipSplitsConfig, defaultOfficialSealConfig, getMergedChipSplitsConfig, getMergedOfficialSealConfig, defaultCustomBgElements, getMergedCustomBgElements, compressCustomBgImage, resolveRunnerPhotoBox, renderCertificateCanvas, renderCertificateBackgroundOnlyCanvas,
    buildFull5EventsSeed, buildCleanBaseUsers,
    TEST_SUITE_PREFIX, isTestSuiteId, isTestSuiteRecord, isTestSuiteSyncQueueItem, countTestSuiteStats, buildTestSuite6Stages, buildTestSuite10Scenarios, mergeTestSuiteIntoState, stripTestSuiteFromState
  };
})(window);
