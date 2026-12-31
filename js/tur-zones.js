/**
 * ============================================================================
 * TUR v3.0 Governance Zones Module (專區 1 ~ 專區 5 + 報表/DUV/動態證書/直通控制台)
 * ============================================================================
 */
(function (global) {
  'use strict';

  const C = global.TurCore;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  // 防呆補丁：避免瀏覽器殘留舊快取 tur-core.js 時，延遲載入新版 tur-zones.js 出現函式未定義錯誤
  if (C && typeof C.renderDateTime24Html !== 'function') {
    C.splitDateTime24 = C.splitDateTime24 || function (str, defaultHour = '05', defaultMin = '00') {
      const s = String(str || '').trim();
      const p2 = (n) => String(n).padStart(2, '0');
      if (!s) return { date: '', hour: p2(Number(defaultHour) || 0), minute: p2(Number(defaultMin) || 0), second: '00' };
      const m = s.match(/^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
      if (m) {
        return {
          date: m[1],
          hour: p2(m[2] !== undefined ? Math.max(0, Math.min(23, Number(m[2]))) : (Number(defaultHour) || 0)),
          minute: p2(m[3] !== undefined ? Math.max(0, Math.min(59, Number(m[3]))) : (Number(defaultMin) || 0)),
          second: p2(m[4] !== undefined ? Math.max(0, Math.min(59, Number(m[4]))) : 0)
        };
      }
      return { date: '', hour: p2(Number(defaultHour) || 0), minute: p2(Number(defaultMin) || 0), second: '00' };
    };
    C.combineDateTime24 = C.combineDateTime24 || function (dateStr, hourStr = '00', minStr = '00', secStr = '00') {
      const d = String(dateStr || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
      const p2 = (n) => String(n).padStart(2, '0');
      return `${d} ${p2(Math.max(0, Math.min(23, Number(hourStr) || 0)))}:${p2(Math.max(0, Math.min(59, Number(minStr) || 0)))}:${p2(Math.max(0, Math.min(59, Number(secStr) || 0)))}`;
    };
    C.renderDateTime24Html = function ({ id = '', value = '', dataAttr = '', required = false, compact = false, borderClass = 'border-amber-400', defaultHour = '05', defaultMin = '00' } = {}) {
      const parts = C.splitDateTime24(value, defaultHour, defaultMin);
      const normVal = parts.date ? C.combineDateTime24(parts.date, parts.hour, parts.minute, parts.second) : '';
      const padCls = compact ? 'px-1.5 py-1 text-[11px]' : 'px-2 py-1.5 text-xs';
      const p2 = (n) => String(n).padStart(2, '0');
      const hrsOpts = Array.from({ length: 24 }, (_, h) => `<option value="${p2(h)}" ${parts.hour === p2(h) ? 'selected' : ''}>${p2(h)}時</option>`).join('');
      const minOpts = Array.from({ length: 60 }, (_, m) => `<option value="${p2(m)}" ${parts.minute === p2(m) ? 'selected' : ''}>${p2(m)}分</option>`).join('');
      return `
        <div class="tur-dt24-wrap flex flex-wrap items-center gap-1" ${id ? `data-dt24-for="${C.escapeHtml(id)}"` : ''} ${dataAttr}>
          <input type="hidden" ${id ? `id="${C.escapeHtml(id)}"` : ''} data-dt24-val="1" value="${C.escapeHtml(normVal)}" />
          <input type="date" data-dt24-date="1" value="${C.escapeHtml(parts.date)}" ${required ? 'required' : ''} class="flex-1 min-w-[122px] ${padCls} border ${borderClass} rounded-lg bg-white mono font-bold" />
          <div class="inline-flex items-center gap-0.5 shrink-0">
            <select data-dt24-hour="1" aria-label="小時(24小時制)" class="${padCls} border ${borderClass} rounded-lg bg-white mono font-bold">${hrsOpts}</select>
            <span class="font-black text-slate-500">:</span>
            <select data-dt24-min="1" aria-label="分鐘" class="${padCls} border ${borderClass} rounded-lg bg-white mono font-bold">${minOpts}</select>
          </div>
        </div>`;
    };
    C.bindDateTime24 = C.bindDateTime24 || function (wrapOrHiddenEl, onChange) {
      if (!wrapOrHiddenEl) return;
      const wrap = wrapOrHiddenEl.classList?.contains('tur-dt24-wrap') ? wrapOrHiddenEl : wrapOrHiddenEl.closest?.('.tur-dt24-wrap');
      if (!wrap) return;
      const hiddenEl = wrap.querySelector('[data-dt24-val]');
      const dateEl = wrap.querySelector('[data-dt24-date]');
      const hourEl = wrap.querySelector('[data-dt24-hour]');
      const minEl = wrap.querySelector('[data-dt24-min]');
      const sync = () => {
        const next = C.combineDateTime24(dateEl?.value || '', hourEl?.value || '00', minEl?.value || '00', '00');
        if (hiddenEl) hiddenEl.value = next;
        if (typeof onChange === 'function') onChange(next, wrap);
      };
      [dateEl, hourEl, minEl].forEach((el) => { if (el) el.onchange = sync; });
    };
    C.setDateTime24Value = C.setDateTime24Value || function (wrapOrHiddenEl, valueStr, defaultHour = '05', defaultMin = '00') {
      if (!wrapOrHiddenEl) return;
      const wrap = wrapOrHiddenEl.classList?.contains('tur-dt24-wrap') ? wrapOrHiddenEl : wrapOrHiddenEl.closest?.('.tur-dt24-wrap');
      if (!wrap) return;
      const parts = C.splitDateTime24(valueStr, defaultHour, defaultMin);
      const normVal = parts.date ? C.combineDateTime24(parts.date, parts.hour, parts.minute, parts.second) : '';
      const hiddenEl = wrap.querySelector('[data-dt24-val]');
      const dateEl = wrap.querySelector('[data-dt24-date]');
      const hourEl = wrap.querySelector('[data-dt24-hour]');
      const minEl = wrap.querySelector('[data-dt24-min]');
      if (hiddenEl) hiddenEl.value = normVal;
      if (dateEl) dateEl.value = parts.date;
      if (hourEl) hourEl.value = parts.hour;
      if (minEl) minEl.value = parts.minute;
    };
  }

  function downloadBlob(filename, blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  function downloadText(filename, text, mime = 'text/plain;charset=utf-8') {
    downloadBlob(filename, new Blob([text], { type: mime }));
  }

  function csvCell(v) {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function maskName(n) {
    const s = String(n || '');
    if (s.length <= 1) return s;
    if (s.length === 2) return s[0] + '○';
    return s[0] + '○'.repeat(s.length - 2) + s[s.length - 1];
  }

  function maskId(id) {
    return C.maskIdCard(id);
  }

  /* --------------------------------------------------------------------------
   * Role-Scoped Event Access Helpers (嚴格權責隔離)
   * -------------------------------------------------------------------------- */
  function getManagedEvents(App, includeFinished = false) {
    const u = App.State.currentUser;
    if (!u || u.role === 'public' || u.role === 'operator') return [];
    const normDate = (ev) => {
      const s = String(ev?.raceStart || '').trim();
      return /^\d{4}-\d{2}-\d{2}/.test(s) ? s : '';
    };
    return App.State.events
      .filter((ev) => {
        const ownerOk = u.role === 'super_admin' || ev.ownerUsername === u.username;
        const statusOk = includeFinished ? ev.status === 'finished' : ev.status !== 'finished';
        return ownerOk && statusOk;
      })
      .sort((a, b) => {
        const da = normDate(a);
        const db = normDate(b);
        if (da !== db) {
          if (!da) return 1;
          if (!db) return -1;
          return includeFinished ? db.localeCompare(da) : da.localeCompare(db);
        }
        return String(a?.regStart || '').localeCompare(String(b?.regStart || ''));
      });
  }

  async function exportPaidRoster(App, ev, format = 'xlsx') {
    const cats = App.State.categories.filter((c) => c.eventId === ev.eventId);
    const catById = new Map(cats.map((c) => [c.catId, c]));
    const evSchema = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
    const customFieldDefs = Array.isArray(evSchema.customFields) ? evSchema.customFields : [];
    const paidParts = App.State.participants
      .filter((p) => p.eventId === ev.eventId && String(p.payStatus || '').toUpperCase() === 'PAID')
      .sort((a, b) => String(a.bibNumber || 'ZZZ').localeCompare(String(b.bibNumber || 'ZZZ')) || String(a.participantId).localeCompare(String(b.participantId)));

    if (!paidParts.length) {
      return App.toast('本場活動尚無「已完成報名繳費 (PAID)」選手可匯出', 'warn');
    }

    const rows = paidParts.map((p, idx) => {
      const cat = catById.get(p.catId) || {};
      const cfVals = C.parseJsonSafe(p.customFieldsJson, {});
      const obj = {
        序號: idx + 1,
        報名序號: p.participantId || '',
        號碼布: p.bibNumber || '',
        組別: cat.name || p.catId || '',
        是否八百壯士組: C.isCategoryWarrior800(cat) ? '是' : '否',
        姓名: p.name || '',
        '身分證/護照': p.idCard || '',
        性別: p.gender || '',
        出生年月日: p.birthday || '',
        年齡: p.age || '',
        國籍: p.nationality || 'TWN',
        手機: p.phone || '',
        Email: p.email || '',
        通訊住址: p.city || '',
        飲食: C.normalizeDietValue(p.diet) || '',
        緊急聯絡人: p.emergencyName || '',
        緊急聯絡電話: p.emergencyPhone || '',
        團報代碼: p.groupCode || '',
        跑團名稱: p.groupName || '',
        實繳金額: Number(p.totalAmount || 0),
        繳費管道: p.payMethod || '',
        入帳時間: p.paidAt || '',
        末五碼或單號: p.remittanceLast5 || p.merTradeNo || '',
        備註: p.remark || ''
      };
      customFieldDefs.forEach((f) => {
        const val = cfVals[f.key];
        obj[`[自訂] ${f.label}`] = Array.isArray(val) ? val.join('、') : (val ?? '');
      });
      return obj;
    });

    if (format === 'xlsx') {
      await C.ensureExternalLib('xlsx');
      if (global.XLSX) {
        const wb = global.XLSX.utils.book_new();
        global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(rows), '已完成報名繳費名單');
        global.XLSX.writeFile(wb, `${ev.nameZh}_已完成報名繳費名單_${paidParts.length}人.xlsx`);
        return App.toast(`📋 已匯出已完成報名繳費名單 Excel（共 ${paidParts.length} 人）`, 'success');
      }
    }
    const headers = Object.keys(rows[0]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\r\n');
    downloadText(`${ev.eventId}_已完成報名繳費名單_${paidParts.length}人.csv`, csv, 'text/csv;charset=utf-8');
    App.toast(`📄 已匯出已完成報名繳費名單 CSV（共 ${paidParts.length} 人）`, 'success');
  }

  /* --------------------------------------------------------------------------
   * Official 3-Sheet Excel (.xlsx), Chip CSV, DUV & 800-Warriors Export
   * -------------------------------------------------------------------------- */
  function safeExportFileName(raw, fallback = 'TUR_Export') {
    const cleaned = String(raw || '').replace(/[:\\/?*"<>|]+/g, '_').replace(/\s+/g, ' ').trim();
    return cleaned || fallback;
  }

  async function export3SheetExcel(App, ev, masked = false, precomputedCtx = null) {
    await C.ensureExternalLib('xlsx');
    const isHistory = Boolean(ev?.isArchivedHistory || precomputedCtx);
    const rows = precomputedCtx?.rows || C.computeLeaderboard({
      event: ev,
      categories: App.State.categories,
      stations: App.State.stations,
      participants: App.State.participants,
      timingLogs: App.State.timingLogs
    });

    const summaryData = rows.map((r) => {
      const p = r.participant;
      const dg = r.downgrade || C.getParticipantDowngrade(p);
      const base = {
        總名次: r.isUnranked ? '降組不計' : r.overallRank,
        組名次: r.isUnranked ? '降組不計' : r.catRank,
        號碼布: p.bibNumber,
        姓名: masked ? maskName(p.name) : p.name,
        性別: p.gender || '',
        國籍: p.nationality || 'TWN',
        組別: r.category.name,
        降組紀錄: dg.isDowngraded ? `原 ${dg.fromCatName || ''} 降組${r.isUnranked ? '（不計名次）' : ''}` : '',
        狀態: r.status,
        有效圈數: r.lapCount,
        '有效距離(km)': r.totalDistanceKm,
        '罰時(秒)': p.penaltySeconds || 0,
        總成績: r.finishTimeText || C.formatDuration(r.elapsedSec),
        平均配速: r.avgPace,
        八百壯士: r.isWarrior800 ? '是' : ''
      };
      if (!masked && !isHistory) {
        base['身分證/護照'] = p.idCard;
        base['生日'] = p.birthday;
        base['手機'] = p.phone;
        base['Email'] = p.email;
      } else if (!masked && isHistory) {
        base['生日'] = p.birthday || '';
        base['城市'] = p.city || '';
      }
      return base;
    });

    const safeBase = safeExportFileName(ev.nameZh || ev.eventId);
    if (isHistory) {
      if (global.XLSX) {
        const wb = global.XLSX.utils.book_new();
        global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(summaryData.length ? summaryData : [{ 提示: '尚無成績' }]), '歷屆完賽成績');
        global.XLSX.writeFile(wb, `${safeBase}_${masked ? '隱碼公開版' : '歷屆成績版'}.xlsx`);
        App.toast(`📊 已匯出歷屆成績 Excel（共 ${summaryData.length} 筆）`, 'success');
      } else {
        const headers = Object.keys(summaryData[0] || { 號碼布: '' });
        const csv = '\uFEFF' + [headers.join(','), ...summaryData.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\r\n');
        downloadText(`${safeBase}_歷屆成績.csv`, csv, 'text/csv;charset=utf-8');
      }
      return;
    }

    const splitData = [];
    rows.forEach((r) => {
      (r.splitDetails || []).forEach((sp) => {
        splitData.push({
          號碼布: r.participant.bibNumber,
          姓名: masked ? maskName(r.participant.name) : r.participant.name,
          站點: sp.code,
          站名: sp.name,
          通過時間: sp.time,
          累計時間: C.formatDuration(sp.cumSec),
          區段均速: sp.segPace
        });
      });
    });

    const evSchema = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
    const customFieldDefs = Array.isArray(evSchema.customFields) ? evSchema.customFields : [];
    const rosterData = App.State.participants
      .filter((p) => p.eventId === ev.eventId)
      .map((p) => {
        const cfVals = C.parseJsonSafe(p.customFieldsJson, {});
        const rowObj = {
          報名序號: p.participantId,
          團報代碼: p.groupCode || '',
          號碼布: p.bibNumber || '',
          姓名: masked ? maskName(p.name) : p.name,
          身分證: masked ? maskId(p.idCard) : p.idCard,
          國籍: p.nationality || 'TWN',
          付款管道: p.payMethod,
          繳費狀態: p.payStatus,
          報到狀態: p.checkinStatus === 'checked_in' ? '已報到' : '未報到',
          出賽狀態: p.raceStatus || 'dns',
          應繳金額: p.totalAmount,
          晶片UID: p.chipUid || ''
        };
        customFieldDefs.forEach((f) => {
          const val = cfVals[f.key];
          rowObj[`[自訂] ${f.label}`] = Array.isArray(val) ? val.join('、') : (val ?? '');
        });
        return rowObj;
      });

    if (global.XLSX) {
      const an = C.computeEventProgressAnalytics({
        event: ev, categories: App.State.categories, stations: App.State.stations,
        participants: App.State.participants, timingLogs: App.State.timingLogs
      });
      const S = an.summary;
      const finOfReg = S.activeTotal > 0 ? Math.round((S.finished / S.activeTotal) * 100) : 0;
      const chkOfReg = S.activeTotal > 0 ? Math.round((S.checkedIn / S.activeTotal) * 100) : 0;
      const dnfRate = S.checkedIn > 0 ? Math.round((S.dnf / S.checkedIn) * 100) : 0;
      const statsSheetData = [
        { 指標項目: '活動名稱', 數值: ev.nameZh, 比例與說明: `起跑時間：${ev.raceStart || '-'}` },
        { 指標項目: '總報名人數（含取消）', 數值: S.total, 比例與說明: `有效報名 ${S.activeTotal} 人｜已取消 ${S.cancelled} 人` },
        { 指標項目: '已繳費人數 (PAID)', 數值: S.paid, 比例與說明: `繳費率 ${S.payRate}%（佔有效報名）` },
        { 指標項目: '實際報到人數', 數值: S.checkedIn, 比例與說明: `報到率 ${S.checkinRate}%（佔已繳費）｜${chkOfReg}%（佔有效報名）` },
        { 指標項目: '完賽人數 (FINISHED)', 數值: S.finished, 比例與說明: `完賽率 ${S.finishRate}%（佔已報到）｜${finOfReg}%（佔有效報名）` },
        { 指標項目: '未完賽 (DNF)', 數值: S.dnf, 比例與說明: `DNF 率 ${dnfRate}%（佔已報到）` },
        { 指標項目: '八百壯士 100K+ 達標人數', 數值: S.warriors800, 比例與說明: `全場累計有效距離 ${S.totalKmAll} km` },
        ...an.byCategory.map((c) => ({
          指標項目: `[分組] ${c.name}`,
          數值: `報名 ${c.active} / 報到 ${c.checkedIn} / 完賽 ${c.finished}`,
          比例與說明: `報到率 ${c.paid > 0 ? Math.round((c.checkedIn / c.paid) * 100) : 0}%｜完賽率(報到) ${c.finishRate}%｜完賽率(報名) ${c.active > 0 ? Math.round((c.finished / c.active) * 100) : 0}%`
        }))
      ];
      const wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(statsSheetData), '活動統計與比例總覽');
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(summaryData.length ? summaryData : [{ 提示: '尚無成績' }]), '總成績');
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(splitData.length ? splitData : [{ 提示: '尚無感應明細' }]), '各站與逐圈明細');
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(rosterData.length ? rosterData : [{ 提示: '尚無名冊' }]), '選手名冊');
      global.XLSX.writeFile(wb, `${ev.nameZh}_${masked ? '隱碼公開版' : '完整存檔版'}.xlsx`);
      App.toast(`📊 已匯出含統計總覽 Excel（${masked ? '隱碼公開版' : '完整存檔版'}）`, 'success');
    } else {
      const headers = Object.keys(summaryData[0] || { 號碼布: '' });
      const csv = '\uFEFF' + [headers.join(','), ...summaryData.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\r\n');
      downloadText(`${ev.eventId}_${masked ? '隱碼公開版' : '完整存檔版'}.csv`, csv, 'text/csv;charset=utf-8');
    }
  }

  async function export800WarriorsExcel(App, ev, precomputedCtx = null) {
    await C.ensureExternalLib('xlsx');
    const allRows = precomputedCtx?.rows || C.computeLeaderboard({
      event: ev, categories: App.State.categories, stations: App.State.stations,
      participants: App.State.participants, timingLogs: App.State.timingLogs
    });
    const rows = allRows.filter((r) => r.isWarrior800);

    if (rows.length === 0) {
      return App.toast('本場尚無達 100K+ 八百壯士資格之完賽選手', 'warn');
    }
    const data = rows.map((r, i) => ({
      榮譽序號: i + 1,
      號碼布: r.participant.bibNumber,
      姓名: r.participant.name,
      性別: r.participant.gender || '',
      國籍: r.participant.nationality || 'TWN',
      組別: r.category.name,
      '有效里程(km)': r.totalDistanceKm,
      完賽時間: r.finishTimeText || C.formatDuration(r.elapsedSec),
      總名次: r.isUnranked ? '降組不計' : r.overallRank
    }));

    const safeBase = safeExportFileName(ev.nameZh || ev.eventId);
    if (global.XLSX) {
      const wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(data), '八百壯士100K+');
      global.XLSX.writeFile(wb, `${safeBase}_800壯士超馬.xlsx`);
      App.toast(`🏅 已獨立匯出 ${rows.length} 位八百壯士名單！`, 'success');
    } else {
      const hs = Object.keys(data[0]);
      const csv = '\uFEFF' + [hs.join(','), ...data.map((r) => hs.map((h) => csvCell(r[h])).join(','))].join('\r\n');
      downloadText(`${safeBase}_800壯士超馬.csv`, csv, 'text/csv;charset=utf-8');
    }
  }

  function exportChipCsv(App, ev) {
    const parts = App.State.participants.filter((p) => p.eventId === ev.eventId && String(p.payStatus).toUpperCase() === 'PAID');
    const catMap = new Map(App.State.categories.map((c) => [c.catId, c.name]));
    const headers = ['bibNumber', 'name', 'idCard', 'gender', 'birthday', 'nationality', 'category', 'chipUid', 'ndefPayload'];
    const lines = [headers.join(',')];
    parts.forEach((p) => {
      lines.push([
        p.bibNumber || '', p.name, p.idCard, p.gender, p.birthday, p.nationality || 'TWN',
        catMap.get(p.catId) || p.catId, p.chipUid || '', `${p.name}|${p.idCard}`
      ].map(csvCell).join(','));
    });
    downloadText(`${ev.eventId}_晶片專用名單.csv`, '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    App.toast(`📡 已匯出晶片專用 CSV（${parts.length} 位已繳費選手）`, 'success');
  }

  function sanitizeExcelSheetName(raw, usedNames) {
    let base = String(raw || 'DUV').replace(/[:\\/?*\[\]]/g, '').trim();
    if (!base) base = 'DUV';
    base = base.slice(0, 31);
    let cand = base;
    let seq = 2;
    while (usedNames.has(cand.toLowerCase())) {
      const suf = `_${seq++}`;
      cand = base.slice(0, Math.max(1, 31 - suf.length)) + suf;
    }
    usedNames.add(cand.toLowerCase());
    return cand;
  }

  function buildDuvWorkbookData(App, ev, precomputedCtx = null) {
    const rows = precomputedCtx?.rows || C.computeLeaderboard({
      event: ev, categories: App.State.categories, stations: App.State.stations,
      participants: App.State.participants, timingLogs: App.State.timingLogs
    });
    const finishers = rows.filter((r) => C.isFinishedStatus(r.status));
    const isLap = ev.raceType === 'lap_timed';
    const orgName = String(ev.organizerEn || '').trim() || 'Taiwan Ultra Runner';
    const evNameEn = String(ev.nameEn || '').trim() || C.zhToEnEventName(ev.nameZh || '') || ev.nameZh || 'TUR Ultra Marathon';
    const engDate = C.formatEnglishLongDate(ev.raceStart || ev.regStart || C.formatDateTime());
    const evNameAndDate = engDate ? `${evNameEn}\n${engDate}` : evNameEn;

    const evCats = precomputedCtx?.categories
      ? [...precomputedCtx.categories].sort((a, b) => Number(b.distanceKm || 0) - Number(a.distanceKm || 0))
      : (App.State.categories || [])
        .filter((c) => c.eventId === ev.eventId)
        .sort((a, b) => Number(b.distanceKm || 0) - Number(a.distanceKm || 0));

    // 按組別歸類完賽者（保留未對應到組別之孤兒紀錄以防遺漏）
    const catGroups = [];
    const seenCatIds = new Set();
    evCats.forEach((cat) => {
      seenCatIds.add(cat.catId);
      const list = finishers.filter((r) => r.participant.catId === cat.catId);
      if (list.length > 0) catGroups.push({ cat, list });
    });
    const orphans = finishers.filter((r) => !seenCatIds.has(r.participant.catId));
    if (orphans.length > 0) {
      catGroups.push({ cat: orphans[0].category || { catId: 'OTHER', name: 'Other', distanceKm: 0 }, list: orphans });
    }
    if (catGroups.length === 0) {
      const fallbackCat = evCats[0] || { catId: 'EMPTY', name: 'Results', distanceKm: 0 };
      catGroups.push({ cat: fallbackCat, list: [] });
    }

    const usedSheetNames = new Set();
    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },  // A1:B1
      { s: { r: 0, c: 2 }, e: { r: 0, c: 10 } }, // C1:K1
      { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } },  // A2:B2
      { s: { r: 1, c: 2 }, e: { r: 1, c: 10 } }, // C2:K2
      { s: { r: 2, c: 0 }, e: { r: 2, c: 10 } }  // A3:K3
    ];
    const colWidths = [
      { wch: 9 },  // A: Sr. No.
      { wch: 12 }, // B: Last Name
      { wch: 12 }, // C: 1st Name
      { wch: 8 },  // D: Gender
      { wch: 10 }, // E: BIB No.
      { wch: 12 }, // F: DOB
      { wch: 12 }, // G: City
      { wch: 12 }, // H: Country
      { wch: 16 }, // I: Total Time / Total Distance (km)
      { wch: 8 },  // J: Rank
      { wch: 18 }  // K: Remarks
    ];

    const colIHeader = isLap ? 'Total Distance (km)' : 'Total Time';
    const sheets = catGroups.map(({ cat, list }) => {
      const distNum = Number(cat.distanceKm || 0);
      const rawSheetName = (!isLap && distNum > 0) ? `${C.formatDistanceKm(distNum)}k` : (cat.name || 'DUV');
      const sheetName = sanitizeExcelSheetName(rawSheetName, usedSheetNames);
      const catTitle = (!isLap && distNum > 0) ? `Category ${C.formatDistanceKm(distNum)} KM` : `Category ${cat.name || ''}`;
      const headerMeta = [
        ['Event organization', '', orgName, '', '', '', '', '', '', '', ''],
        ['Event name and date', '', evNameAndDate, '', '', '', '', '', '', '', ''],
        [catTitle, '', '', '', '', '', '', '', '', '', ''],
        ['Sr. No.', 'Last Name', '1st Name', 'Gender', 'BIB No.', 'DOB', 'City', 'Country', colIHeader, 'Rank', 'Remarks']
      ];

      let rankedSeq = 0;
      const dataRows = list.map((r, idx) => {
        const p = r.participant;
        const isUnranked = Boolean(r.isUnranked);
        if (!isUnranked) rankedSeq += 1;
        const duvRank = isUnranked ? '' : rankedSeq;
        const split = (p.lastName || p.firstName) ? { lastName: p.lastName, firstName: p.firstName } : C.splitFullName(p.name);
        const gender = p.gender || C.inferGenderFromId(p.idCard) || (ev.isArchivedHistory ? '' : 'M');
        const dob = C.normalizeExcelDate(p.birthday) || p.birthday || '';
        const city = C.toEnglishCityName(p.city, 'Taipei');
        const country = C.iso3ToCountryName(p.nationality || 'TWN');
        const netTime = r.finishTimeText || C.formatDuration(r.elapsedSec);
        const colIVal = isLap ? Number(r.totalDistanceKm || 0).toFixed(3) : netTime;
        let remarks = '';
        if (isLap) {
          const validTime = netTime && netTime !== '--:--:--' ? netTime : '';
          remarks = isUnranked ? (validTime ? `Non-competitive; ${validTime}` : 'Non-competitive') : validTime;
        } else {
          remarks = isUnranked ? 'Non-competitive' : '';
        }
        return [
          idx + 1,
          split.lastName || '',
          split.firstName || '',
          gender,
          p.bibNumber || '',
          dob,
          city,
          country,
          colIVal,
          duvRank,
          remarks
        ];
      });

      return {
        sheetName,
        catId: cat.catId,
        catName: cat.name,
        catTitle,
        headerMeta,
        dataRows,
        aoa: [...headerMeta, ...dataRows],
        merges,
        colWidths
      };
    });

    const totalFinishers = sheets.reduce((s, sh) => s + sh.dataRows.length, 0);
    return { sheets, totalFinishers, enrichStats: precomputedCtx?.enrichStats || null };
  }

  function buildDuvRows(App, ev, precomputedCtx = null) {
    const wbData = buildDuvWorkbookData(App, ev, precomputedCtx);
    const first = wbData.sheets[0] || { headerMeta: [], dataRows: [] };
    return {
      sheets: wbData.sheets,
      totalFinishers: wbData.totalFinishers,
      enrichStats: wbData.enrichStats,
      headerMeta: first.headerMeta,
      dataRows: wbData.sheets.flatMap((sh) => sh.dataRows)
    };
  }

  function buildDuvText(App, ev, delimiter = '\t', precomputedCtx = null) {
    const { sheets } = buildDuvWorkbookData(App, ev, precomputedCtx);
    const join = (arr) => delimiter === ','
      ? arr.map(csvCell).join(',')
      : arr.map((v) => String(v ?? '').replace(/\t|\r|\n/g, ' ')).join('\t');
    return sheets.map((sh) => {
      const titleLine = `=== [Sheet: ${sh.sheetName}] ${sh.catTitle} (${sh.dataRows.length} finishers) ===`;
      return [titleLine, ...sh.aoa.map(join)].join('\r\n');
    }).join('\r\n\r\n');
  }

  async function exportDuvExcel(App, ev, precomputedCtx = null) {
    await C.ensureExternalLib('xlsx');
    const { sheets, totalFinishers, enrichStats } = buildDuvWorkbookData(App, ev, precomputedCtx);
    const filePrefix = safeExportFileName(ev.isArchivedHistory ? `${(ev.raceStart || '').slice(0, 10)}_${ev.nameZh}` : (ev.eventId || ev.nameZh));
    if (!global.XLSX) {
      downloadText(`${filePrefix}_DUV.csv`, '\uFEFF' + buildDuvText(App, ev, ',', precomputedCtx), 'text/csv;charset=utf-8');
      return App.toast('已降級下載 DUV 標準 CSV', 'info');
    }
    const wb = global.XLSX.utils.book_new();
    sheets.forEach((sh) => {
      const ws = global.XLSX.utils.aoa_to_sheet(sh.aoa);
      ws['!merges'] = sh.merges;
      ws['!cols'] = sh.colWidths;
      global.XLSX.utils.book_append_sheet(wb, ws, sh.sheetName);
    });
    global.XLSX.writeFile(wb, `${filePrefix}_DUV_Standard.xlsx`);
    let enrichHint = '';
    if (enrichStats) {
      const missParts = [];
      if (enrichStats.missingDob > 0) missParts.push(`缺生日 ${enrichStats.missingDob} 位`);
      if (enrichStats.missingGender > 0) missParts.push(`缺性別 ${enrichStats.missingGender} 位`);
      enrichHint = `｜跨表補齊 ${enrichStats.enrichedCount} 位${missParts.length ? `（${missParts.join('、')}已留白供補填）` : '（個資完整）'}`;
    }
    App.toast(`🌍 已匯出 DUV 多組分表 Excel（共 ${sheets.length} 張工作表、${totalFinishers} 位完賽${enrichHint}）`, 'success');
  }

  /* --------------------------------------------------------------------------
   * 共用完賽統計總覽元件（報名人數 / 報到人數 / 完賽人數及各比例資料）
   * -------------------------------------------------------------------------- */
  function buildEventRatioStatsHtml(App, ev, title = '📊 本活動完賽統計與各階段比例總覽') {
    const an = C.computeEventProgressAnalytics({
      event: ev, categories: App.State.categories, stations: App.State.stations,
      participants: App.State.participants, timingLogs: App.State.timingLogs
    });
    const S = an.summary;
    const chkOfReg = S.activeTotal > 0 ? Math.round((S.checkedIn / S.activeTotal) * 100) : 0;
    const finOfReg = S.activeTotal > 0 ? Math.round((S.finished / S.activeTotal) * 100) : 0;
    const dnfOfChk = S.checkedIn > 0 ? Math.round((S.dnf / S.checkedIn) * 100) : 0;

    return `
      <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <h3 class="font-black text-sm text-slate-900">${C.escapeHtml(title)}</h3>
          <span class="mono text-[11px] text-slate-500">起跑時間：<b>${ev.raceStart || '尚未設定'}</b> ｜ 全場累計距離：<b>${S.totalKmAll.toLocaleString()} km</b></span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div class="p-3 rounded-xl bg-slate-50 border">
            <div class="text-slate-500 font-bold">📋 有效報名</div>
            <div class="text-2xl font-black mono text-slate-900 mt-0.5">${S.activeTotal}</div>
            <div class="text-[10px] text-slate-500">總報名 ${S.total}｜取消 ${S.cancelled}</div>
          </div>
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
            <div class="text-amber-800 font-bold">💳 已繳費</div>
            <div class="text-2xl font-black mono text-amber-900 mt-0.5">${S.paid} <span class="text-xs">(${S.payRate}%)</span></div>
            <div class="text-[10px] text-amber-800">繳費率</div>
          </div>
          <div class="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
            <div class="text-indigo-800 font-bold">✅ 已報到</div>
            <div class="text-2xl font-black mono text-indigo-900 mt-0.5">${S.checkedIn} <span class="text-xs">(${S.checkinRate}%)</span></div>
            <div class="text-[10px] text-indigo-800">佔已繳 ${S.checkinRate}%｜佔報名 ${chkOfReg}%</div>
          </div>
          <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <div class="text-emerald-800 font-bold">🏁 已完賽</div>
            <div class="text-2xl font-black mono text-emerald-800 mt-0.5">${S.finished} <span class="text-xs">(${S.finishRate}%)</span></div>
            <div class="text-[10px] text-emerald-800">佔報到 ${S.finishRate}%｜佔報名 ${finOfReg}%</div>
          </div>
          <div class="p-3 rounded-xl bg-rose-50 border border-rose-200">
            <div class="text-rose-800 font-bold">🛑 退賽 DNF</div>
            <div class="text-2xl font-black mono text-rose-800 mt-0.5">${S.dnf} <span class="text-xs">(${dnfOfChk}%)</span></div>
            <div class="text-[10px] text-rose-700">★百K ${S.warriors800} 人</div>
          </div>
        </div>
        <div class="overflow-x-auto -mx-1 px-1">
          <table class="w-full min-w-[540px] text-[11px] text-left">
            <thead class="bg-slate-100 text-slate-700">
              <tr>
                <th class="px-2.5 py-2 whitespace-nowrap">分組名稱</th>
                <th class="px-2 py-2 text-right whitespace-nowrap">報名</th>
                <th class="px-2 py-2 text-right whitespace-nowrap">已繳</th>
                <th class="px-2 py-2 text-right whitespace-nowrap">報到</th>
                <th class="px-2 py-2 text-right whitespace-nowrap">報到率</th>
                <th class="px-2 py-2 text-right whitespace-nowrap">完賽</th>
                <th class="px-2 py-2 text-right whitespace-nowrap">完賽率(報到)</th>
                <th class="px-2 py-2 text-right whitespace-nowrap">完賽率(報名)</th>
              </tr>
            </thead>
            <tbody class="divide-y mono">
              ${an.byCategory.map((c) => {
                const cChkRate = c.paid > 0 ? Math.round((c.checkedIn / c.paid) * 100) : 0;
                const cFinReg = c.active > 0 ? Math.round((c.finished / c.active) * 100) : 0;
                return `
                  <tr>
                    <td class="px-2.5 py-2 font-sans font-bold text-slate-900 whitespace-nowrap">${C.escapeHtml(c.name)}</td>
                    <td class="px-2 py-2 text-right whitespace-nowrap">${c.active}</td>
                    <td class="px-2 py-2 text-right text-amber-800 whitespace-nowrap">${c.paid}</td>
                    <td class="px-2 py-2 text-right text-indigo-800 font-bold whitespace-nowrap">${c.checkedIn}</td>
                    <td class="px-2 py-2 text-right text-indigo-700 whitespace-nowrap">${cChkRate}%</td>
                    <td class="px-2 py-2 text-right text-emerald-700 font-black whitespace-nowrap">${c.finished}</td>
                    <td class="px-2 py-2 text-right font-bold text-emerald-700 whitespace-nowrap">${c.finishRate}%</td>
                    <td class="px-2 py-2 text-right text-slate-600 whitespace-nowrap">${cFinReg}%</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  /* --------------------------------------------------------------------------
   * 後台第 1 層：⚙️ 雙角色分層入口大廳（承辦人 4 區塊 ／ 最高管理員 2 群組）
   * -------------------------------------------------------------------------- */
  function renderAdminLobby(App) {
    const box = $('#view-admin-lobby');
    if (!box) return;
    const u = App.State.currentUser;
    if (!u || (u.role !== 'super_admin' && u.role !== 'organizer')) {
      box.innerHTML = '<div class="bg-rose-50 text-rose-700 p-6 rounded-xl font-bold text-center">⛔ 權限不足：請先登入承辦人或管理員帳號。</div>';
      return;
    }
    const isSuper = u.role === 'super_admin';
    const activeCount = getManagedEvents(App, false).length;
    const finishedCount = getManagedEvents(App, true).length;
    const curUn = String(u.username || '').trim().toLowerCase();
    const allNews = Array.isArray(App.State.announcements) ? App.State.announcements : [];
    const newsCount = isSuper
      ? allNews.length
      : allNews.filter((a) => String(a.publisherUsername || '').trim().toLowerCase() === curUn).length;
    const historyCount = (App.State.historyResults || []).length;
    const usersCount = (App.State.users || []).length;
    const membersCount = (App.State.members || []).length;

    const buildCard = ({ view, icon, title, subtitle, countText, countCls = 'bg-amber-400/20 border-amber-400/45 text-amber-300' }) => `
      <button type="button" data-admin-enter="${view}" class="portal-card group rounded-xl sm:rounded-2xl p-2.5 sm:p-4 text-left text-white flex flex-col justify-between gap-1.5 sm:gap-2.5 cursor-pointer w-full min-w-0">
        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span class="text-xl sm:text-2xl icon-motion shrink-0" aria-hidden="true">${icon}</span>
            <span class="font-black text-xs sm:text-base text-white leading-tight truncate">${title}</span>
          </div>
          <span class="text-sky-300/80 font-black text-xs sm:text-sm shrink-0 group-hover:translate-x-0.5 transition-transform">→</span>
        </div>
        <div class="text-[11px] sm:text-xs text-sky-200/85 leading-tight truncate">${subtitle}</div>
        ${countText ? `<div class="pt-1.5 border-t border-sky-400/20 flex items-center justify-between gap-1">
          <span class="px-1.5 py-0.5 rounded-full border mono font-black text-[10px] sm:text-[11px] whitespace-nowrap ${countCls}">${countText}</span>
        </div>` : ''}
      </button>`;

    if (!isSuper) {
      // 承辦人（organizer）專屬 4 區塊（手機 2×2 一頁完整顯示）
      box.innerHTML = `
        <div class="grid grid-cols-2 gap-2 sm:gap-3.5">
          ${buildCard({
            view: 'zone1',
            icon: '🏟️',
            title: '活動設定',
            subtitle: '籌備・計時・結案',
            countText: `進行中 ${activeCount} 場`,
            countCls: 'bg-amber-400/20 border-amber-400/45 text-amber-300'
          })}
          ${buildCard({
            view: 'zone2',
            icon: '📦',
            title: '結案區',
            subtitle: '報表・證書・相簿',
            countText: `已結案 ${finishedCount} 場`,
            countCls: 'bg-emerald-400/20 border-emerald-400/45 text-emerald-200'
          })}
          ${buildCard({
            view: 'zone-news',
            icon: '📢',
            title: '最新消息',
            subtitle: '公告發布・置頂',
            countText: `公告 ${newsCount} 則`,
            countCls: 'bg-sky-400/20 border-sky-400/45 text-sky-200'
          })}
          ${buildCard({
            view: 'zone5',
            icon: '🗄️',
            title: '資料庫',
            subtitle: '同步・單場備份',
            countText: `本人 ${activeCount + finishedCount} 場`,
            countCls: 'bg-sky-400/20 border-sky-400/45 text-sky-200'
          })}
        </div>`;
    } else {
      // 最高管理員（super_admin）上下兩群組（手機 2×2 ＋ 2×1 一頁完整顯示免翻頁）
      box.innerHTML = `
        <div class="space-y-3 sm:space-y-4">
          <div class="space-y-1.5 sm:space-y-2">
            <div class="flex items-center gap-1.5 px-0.5">
              <span class="w-1.5 h-4 rounded-full bg-sky-500"></span>
              <h2 class="font-black text-xs sm:text-sm text-slate-900">全站賽務流程</h2>
            </div>
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
              ${buildCard({
                view: 'zone1',
                icon: '🏟️',
                title: '活動設定',
                subtitle: '全站籌備・計時・結案',
                countText: `進行中 ${activeCount} 場`,
                countCls: 'bg-amber-400/20 border-amber-400/45 text-amber-300'
              })}
              ${buildCard({
                view: 'zone2',
                icon: '📦',
                title: '結案區',
                subtitle: '全站報表・證書・相簿',
                countText: `已結案 ${finishedCount} 場`,
                countCls: 'bg-emerald-400/20 border-emerald-400/45 text-emerald-200'
              })}
              ${buildCard({
                view: 'zone4',
                icon: '📚',
                title: '歷年成績',
                subtitle: '智慧匯入・查詢匯出',
                countText: `${historyCount.toLocaleString()} 筆`,
                countCls: 'bg-indigo-400/20 border-indigo-400/45 text-indigo-200'
              })}
              ${buildCard({
                view: 'zone-news',
                icon: '📢',
                title: '最新消息',
                subtitle: '全站公告・置頂排程',
                countText: `公告 ${newsCount} 則`,
                countCls: 'bg-sky-400/20 border-sky-400/45 text-sky-200'
              })}
            </div>
          </div>

          <div class="space-y-1.5 sm:space-y-2">
            <div class="flex items-center gap-1.5 px-0.5">
              <span class="w-1.5 h-4 rounded-full bg-amber-500"></span>
              <h2 class="font-black text-xs sm:text-sm text-slate-900">平台建置與維運</h2>
            </div>
            <div class="grid grid-cols-2 gap-2 sm:gap-3">
              ${buildCard({
                view: 'zone3',
                icon: '👥',
                title: '帳號與會員',
                subtitle: '管理員・承辦・作業・會員',
                countText: `帳號 ${usersCount}｜會員 ${membersCount}`,
                countCls: 'bg-rose-400/20 border-rose-400/45 text-rose-200'
              })}
              ${buildCard({
                view: 'zone5',
                icon: '🗄️',
                title: '資料庫控制台',
                subtitle: '連線・備份還原・重置',
                countText: `待同步 ${(App.State.syncQueue || []).length} 筆`,
                countCls: 'bg-amber-400/20 border-amber-400/45 text-amber-300'
              })}
            </div>
          </div>
        </div>`;
    }

    $$('[data-admin-enter]').forEach((btn) => {
      btn.onclick = () => {
        const targetView = btn.dataset.adminEnter;
        if (targetView === 'zone1') App.State.z1ViewMode = 'lobby';
        if (targetView === 'zone2') App.State.z2ViewMode = 'lobby';
        App.switchView(targetView);
      };
    });
  }

  /* --------------------------------------------------------------------------
   * 專區 1：🏟️ 活動設定（第 2 層精簡清單 → 第 3 層鎖定本活動 ＋ 單行頁籤）
   * -------------------------------------------------------------------------- */
  let z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'track', 'score', 'comments']);
  let z1RenderedEventId = '';

  function invalidateZ1Cache() {
    z1RenderedEventId = '';
    z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'track', 'score', 'comments']);
  }

  function getActiveZ1Tab() {
    const activeBtn = document.querySelector('[data-z1tab].active');
    return activeBtn ? activeBtn.dataset.z1tab : 'setup';
  }

  function renderZone1Tab(App, tabName, force = false) {
    const managed = getManagedEvents(App, false);
    const ev = managed.find((e) => e.eventId === App.State.z1EventId);
    if (!ev) return;
    if (tabName === 'gun' || tabName === 'ops') { tabName = 'chip'; App.State.z1ChipSub = 'start'; }
    if (tabName !== 'chip' && C.NFC?.isScanning) C.NFC.stopScanning();
    if (tabName !== 'track' && tabName !== 'setup' && global.TurMap?.unmountAll) {
      try { global.TurMap.unmountAll(); } catch (_) {}
    }
    if (!force && z1RenderedEventId === ev.eventId && !z1DirtyTabs.has(tabName)) return;
    if (tabName === 'setup') renderZ1Setup(App, ev);
    else if (tabName === 'recon') renderZ1Recon(App, ev);
    else if (tabName === 'chip') renderZ1ChipControl(App, ev);
    else if (tabName === 'track') {
      const body = $('#z1-track');
      if (body) {
        const lbRows = C.computeLeaderboard({
          event: ev, categories: App.State.categories, stations: App.State.stations,
          participants: App.State.participants, timingLogs: App.State.timingLogs
        });
        renderZ1ChipSubTrack(App, ev, body, lbRows);
      }
    }
    else if (tabName === 'score') renderZ1Score(App, ev);
    else if (tabName === 'comments') {
      const cmtBody = $('#z1-comments');
      if (cmtBody) renderInlineEventComments(App, ev, cmtBody);
    }
    z1RenderedEventId = ev.eventId;
    z1DirtyTabs.delete(tabName);
  }

  function selectZ1TabUi(tabName, App = null) {
    const mapped = (tabName === 'ops' || tabName === 'gun') ? 'chip' : tabName;
    if (App?.State) App.State.z1ActiveTab = mapped;
    $$('[data-z1tab]').forEach((x) => x.classList.toggle('active', x.dataset.z1tab === mapped));
    $$('.z1-panel').forEach((p) => p.classList.add('hidden'));
    const panel = $(`#z1-${mapped}`);
    if (panel) panel.classList.remove('hidden');
  }

  function enterZ1EventDetail(App, eventId, tabName = 'setup') {
    App.State.z1EventId = eventId;
    App.State.z1ViewMode = 'detail';
    if (tabName === 'ops' || tabName === 'gun' || tabName === 'chip') {
      tabName = 'chip';
      if (!['start', 'write', 'checkin'].includes(App.State.z1ChipSub)) App.State.z1ChipSub = 'start';
    }
    selectZ1TabUi(tabName, App);
    renderZone1(App);
  }

  function renderZone1Lobby(App, managed, isSuper) {
    const lobby = $('#z1EventLobby');
    if (!lobby) return;

    const ownerNameMap = new Map(App.State.users.map((x) => [x.username, x.displayName || x.username]));
    const owners = [...new Set(managed.map((e) => e.ownerUsername || '').filter(Boolean))];
    let ownerFlt = isSuper ? (App.State.z1LobbyOwnerFilter || 'all') : 'all';
    if (ownerFlt !== 'all' && !owners.includes(ownerFlt)) ownerFlt = 'all';
    App.State.z1LobbyOwnerFilter = ownerFlt;

    // 依比賽日期由近到遠排序（未設日期置後）
    const visibleActive = managed
      .filter((e) => ownerFlt === 'all' || e.ownerUsername === ownerFlt)
      .sort((a, b) => {
        const da = C.normalizeExcelDate(a.raceStart) || '9999-12-31';
        const db = C.normalizeExcelDate(b.raceStart) || '9999-12-31';
        return da.localeCompare(db) || String(a.nameZh || '').localeCompare(String(b.nameZh || ''), 'zh-Hant-TW');
      });

    const statusMeta = {
      open: { label: '開放報名', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
      auto: { label: '自動開放', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
      draft: { label: '草稿籌備', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
      closed: { label: '已停報', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
      finished: { label: '已結案', cls: 'bg-rose-100 text-rose-800 border-rose-300' }
    };

    lobby.innerHTML = `
      <div class="bg-white p-3.5 sm:p-4 rounded-2xl border shadow-sm space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="font-black text-base text-slate-900">進行中活動</h2>
            <span class="px-2 py-0.5 rounded-full font-black bg-sky-100 text-sky-800 mono">${visibleActive.length} 場</span>
            ${isSuper ? `
              <select id="z1LobbyOwnerSelect" class="px-2.5 py-1 border rounded-lg bg-slate-50 font-bold text-xs">
                <option value="all" ${ownerFlt === 'all' ? 'selected' : ''}>全部承辦人 (${managed.length})</option>
                ${owners.map((ow) => `<option value="${C.escapeHtml(ow)}" ${ownerFlt === ow ? 'selected' : ''}>${C.escapeHtml(ownerNameMap.get(ow) || ow)} (${C.escapeHtml(ow)})</option>`).join('')}
              </select>` : ''}
          </div>
          <button type="button" id="btnZ1LobbyNewEvent" class="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black shadow-sm">➕ 建立新活動</button>
        </div>

        ${visibleActive.length ? `
          <div class="divide-y border rounded-xl overflow-hidden bg-white">
            ${visibleActive.map((ev) => {
              const sm = statusMeta[ev.status] || statusMeta.open;
              const raceDate = (C.normalizeExcelDate(ev.raceStart) || '').slice(0, 10) || '未設日期';
              const activeCnt = App.State.participants.filter((p) => p.eventId === ev.eventId && String(p.payStatus).toUpperCase() !== 'CANCELLED').length;
              const ownerLabel = ownerNameMap.get(ev.ownerUsername) || ev.ownerUsername || '-';
              return `
                <button type="button" data-lobby-enter="${C.escapeHtml(ev.eventId)}" data-lobby-tab="setup" class="w-full text-left px-3.5 py-3 hover:bg-sky-50/70 transition flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 cursor-pointer">
                  <div class="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 min-w-0 flex-1">
                    <span class="mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded shrink-0">${C.escapeHtml(raceDate)}</span>
                    <span class="font-black text-sm text-slate-900 truncate">${C.escapeHtml(ev.nameZh)}</span>
                    <span class="px-2 py-0.5 rounded-full border font-bold text-[11px] shrink-0 ${sm.cls}">${sm.label}</span>
                    ${isSuper ? `<span class="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-950 font-bold text-[11px] shrink-0">👤 ${C.escapeHtml(ownerLabel)}</span>` : ''}
                  </div>
                  <div class="flex items-center gap-2.5 shrink-0 ml-auto">
                    <span class="mono font-black text-slate-800">${activeCnt} 人</span>
                    <span class="text-sky-700 font-black">→</span>
                  </div>
                </button>`;
            }).join('')}
          </div>
        ` : `
          <div class="p-8 rounded-xl border border-dashed text-center space-y-1.5 text-slate-500">
            <div class="font-bold text-sm text-slate-700">目前尚無進行中的活動</div>
            <div class="text-xs">請點右上角「➕ 建立新活動」開始籌備。</div>
          </div>
        `}
      </div>`;

    if ($('#z1LobbyOwnerSelect')) {
      $('#z1LobbyOwnerSelect').onchange = (e) => {
        App.State.z1LobbyOwnerFilter = e.target.value;
        renderZone1Lobby(App, managed, isSuper);
      };
    }
    if ($('#btnZ1LobbyNewEvent')) {
      $('#btnZ1LobbyNewEvent').onclick = () => $('#btnZ1NewEvent')?.click();
    }
    $$('[data-lobby-enter]').forEach((b) => {
      b.onclick = () => enterZ1EventDetail(App, b.dataset.lobbyEnter, b.dataset.lobbyTab || 'setup');
    });
  }

  function downloadSingleEventBackup(App, ev) {
    if (!ev) return null;
    const safeEvent = C.sanitizeEventForStorage(ev);
    const dump = {
      backupScope: 'single_event',
      version: 'v6.3',
      exportedAt: C.formatDateTime(),
      exportedBy: App.State.currentUser?.username || '',
      eventId: safeEvent.eventId,
      event: safeEvent,
      categories: App.State.categories.filter((c) => c.eventId === safeEvent.eventId),
      stations: App.State.stations.filter((s) => s.eventId === safeEvent.eventId),
      participants: App.State.participants.filter((p) => p.eventId === safeEvent.eventId),
      timingLogs: App.State.timingLogs.filter((l) => l.eventId === safeEvent.eventId)
    };
    const safeName = String(safeEvent.nameZh || safeEvent.eventId).replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
    downloadText(`TUR_EventBackup_${safeName}_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(dump, null, 2), 'application/json');
    App.toast(`💾 已下載單一活動「${safeEvent.nameZh}」隔離備份（組別 ${dump.categories.length} / 站點 ${dump.stations.length} / 選手 ${dump.participants.length} / 計時 ${dump.timingLogs.length}；已自動排除金流金鑰）`, 'success');
    return dump;
  }

  function openDeleteEventModal(App, ev) {
    const modal = $('#deleteEventModal');
    if (!modal || !ev) return;
    const elig = C.evaluateEventDeleteEligibility(ev, {
      participants: App.State.participants,
      timingLogs: App.State.timingLogs,
      user: App.State.currentUser
    });
    const catCnt = App.State.categories.filter((c) => c.eventId === ev.eventId).length;
    const stCnt = App.State.stations.filter((s) => s.eventId === ev.eventId).length;
    const allowAction = elig.isOwnerOrSuper && (elig.canDelete || elig.canForceDelete);

    const titleEl = $('#delEvModalTitle');
    const bodyEl = $('#delEvModalBody');
    const backupBar = $('#delEvBackupBar');
    const backupStatus = $('#delEvBackupStatus');
    const btnBackup = $('#btnDelEvBackupFirst');
    const confirmBox = $('#delEvConfirmBox');
    const refundWrap = $('#delEvRefundAckWrap');
    const refundAck = $('#delEvRefundAck');
    const refundText = $('#delEvRefundAckText');
    const forceWrap = $('#delEvForceAckWrap');
    const forceAck = $('#delEvForceAck');
    const forceText = $('#delEvForceAckText');
    const confirmInp = $('#delEvConfirmInput');
    const btnGoRecon = $('#btnDelEvGoRecon');
    const btnConfirm = $('#btnConfirmDelEv');
    const closeModal = () => modal.classList.add('hidden');

    if (titleEl) {
      if (!elig.isOwnerOrSuper) {
        titleEl.textContent = '⛔ 無權限刪除此活動';
        titleEl.className = 'font-black text-base text-rose-800';
      } else if (elig.canForceDelete) {
        titleEl.textContent = '⚠️ 活動刪除警示（可先備份並依權責全部刪除）';
        titleEl.className = 'font-black text-base text-amber-900';
      } else {
        titleEl.textContent = '🗑️ 確認永久刪除活動';
        titleEl.className = 'font-black text-base text-rose-800';
      }
    }

    const chkRow = (ok, label, detail, warnOnly = false) => `
      <div class="p-2.5 rounded-xl border ${ok ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950' : (warnOnly ? 'bg-amber-50/90 border-amber-300 text-amber-950' : 'bg-rose-50/80 border-rose-300 text-rose-950')} flex items-start gap-2">
        <span class="font-black shrink-0">${ok ? '✅' : (warnOnly ? '⚠️' : '⛔')}</span>
        <div class="min-w-0">
          <div class="font-black">${label}</div>
          <div class="text-[11px] opacity-90 mt-0.5 leading-relaxed">${detail}</div>
        </div>
      </div>`;

    const statusOk = !elig.isFinished && !elig.isPastRaceStart && elig.timingLogCount === 0;
    const statusDetail = statusOk
      ? `尚未開賽（起跑：${C.escapeHtml(ev.raceStart || '未設定')}）且無感應計時紀錄`
      : [
          elig.isFinished ? '本活動已結案' : '',
          elig.isPastRaceStart ? `已超過比賽起跑時間（${C.escapeHtml(ev.raceStart)}）` : '',
          elig.timingLogCount > 0 ? `已有 ${elig.timingLogCount} 筆感應計時紀錄` : ''
        ].filter(Boolean).join('；');

    const regOk = elig.activeCount === 0;
    const regDetail = regOk
      ? (elig.cancelledCount > 0
        ? `有效報名 0 人（原有 ${elig.cancelledCount} 筆皆已取消／退款）`
        : '目前無人報名（0 人）')
      : `尚有 <b>${elig.activeCount} 位有效報名者</b>（已繳費 ${elig.paidCount} 人、未繳費 ${elig.unpaidCount} 人）。若屬正式賽事退賽，建議先至名單頁協調退款或先下載單案備份；若屬老案／測試案／臨時取消案，仍可由管理員或承辦人依權責執行全部刪除。`;

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="p-3 rounded-xl bg-slate-50 border space-y-1">
          <div class="font-black text-sm text-slate-900">${C.escapeHtml(ev.nameZh)}</div>
          <div class="text-[11px] text-slate-600 mono">代碼：${C.escapeHtml(ev.eventId)} · 分組 ${catCnt} · 站點 ${stCnt} · 選手 ${elig.totalParticipants} · 計時 ${elig.timingLogCount} · 承辦：${C.escapeHtml(ev.ownerUsername || '-')}</div>
        </div>
        <div class="space-y-2">
          ${chkRow(elig.isOwnerOrSuper, '1. 身份權限檢核', elig.isOwnerOrSuper ? '符合（最高管理員或活動承辦人本人）' : '僅最高管理員或活動承辦人本人可刪除', false)}
          ${chkRow(statusOk, '2. 開賽與計時狀態', statusDetail, true)}
          ${chkRow(regOk, '3. 報名名單狀態', regDetail, true)}
        </div>
        ${allowAction ? `
          <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-[11px] leading-relaxed">
            ⚠️ 執行刪除將永久清除本活動所有資料：<b>${catCnt} 個分組</b>、<b>${stCnt} 個站點</b>、<b>${elig.totalParticipants} 筆選手資料</b>、<b>${elig.timingLogCount} 筆計時紀錄</b>與協作團報草稿，且<b>無法復原</b>（不影響會員庫與其他活動）。
          </div>` : ''}`;
    }

    if (backupBar) backupBar.classList.toggle('hidden', !allowAction);
    if (backupStatus) backupStatus.classList.add('hidden');
    if (btnBackup) {
      btnBackup.onclick = () => {
        downloadSingleEventBackup(App, ev);
        if (backupStatus) backupStatus.classList.remove('hidden');
      };
    }

    if (confirmBox) confirmBox.classList.toggle('hidden', !allowAction);
    if (btnConfirm) {
      btnConfirm.classList.toggle('hidden', !allowAction);
      btnConfirm.textContent = elig.canForceDelete ? '⚠️ 依權責全部刪除' : '🗑️ 確認永久刪除';
    }
    if (btnGoRecon) {
      const showRecon = allowAction && !elig.isFinished && elig.activeCount > 0;
      btnGoRecon.classList.toggle('hidden', !showRecon);
      btnGoRecon.onclick = () => {
        closeModal();
        enterZ1EventDetail(App, ev.eventId, 'recon');
      };
    }

    if (allowAction) {
      if (refundWrap) refundWrap.classList.toggle('hidden', !elig.needsRefundAck);
      if (refundAck) refundAck.checked = false;
      if (refundText && elig.needsRefundAck) {
        refundText.textContent = `我已確認與所有原報名者（共 ${elig.cancelledCount} 筆已取消紀錄）完成協調退款，同意永久刪除此活動。`;
      }
      if (forceWrap) forceWrap.classList.toggle('hidden', !elig.canForceDelete);
      if (forceAck) forceAck.checked = false;
      if (forceText && elig.canForceDelete) {
        const roleLabel = elig.isSuper ? '最高管理員' : '承辦人';
        forceText.textContent = `我已知悉上述警示（老案／測試案／臨時取消案），以「${roleLabel}」權責指示永久刪除此活動之全部資料（無法復原）。`;
      }
      if (confirmInp) confirmInp.value = '';
      const syncConfirmBtn = () => {
        if (!btnConfirm) return;
        const txtOk = (confirmInp?.value || '').trim() === '確認刪除';
        const ackOk = !elig.needsRefundAck || Boolean(refundAck?.checked);
        const forceOk = !elig.canForceDelete || Boolean(forceAck?.checked);
        btnConfirm.disabled = !(txtOk && ackOk && forceOk);
      };
      if (confirmInp) confirmInp.oninput = syncConfirmBtn;
      if (refundAck) refundAck.onchange = syncConfirmBtn;
      if (forceAck) forceAck.onchange = syncConfirmBtn;
      syncConfirmBtn();
      if (btnConfirm) {
        btnConfirm.onclick = () => executeDeleteEvent(App, ev, elig);
      }
    }

    if ($('#btnCloseDelEvModal')) $('#btnCloseDelEvModal').onclick = closeModal;
    if ($('#btnCancelDelEvModal')) $('#btnCancelDelEvModal').onclick = closeModal;
    modal.classList.remove('hidden');
    if (allowAction && confirmInp) confirmInp.focus();
  }

  async function executeDeleteEvent(App, ev, elig) {
    const btnConfirm = $('#btnConfirmDelEv');
    const prevTxt = btnConfirm ? btnConfirm.textContent : '';
    if (btnConfirm) {
      btnConfirm.disabled = true;
      btnConfirm.textContent = '⏳ 刪除中…';
    }
    try {
      const latestElig = C.evaluateEventDeleteEligibility(ev, {
        participants: App.State.participants,
        timingLogs: App.State.timingLogs,
        user: App.State.currentUser
      });
      if (!latestElig.isOwnerOrSuper) {
        App.toast('⛔ 權限不足：僅最高管理員或活動承辦人本人可刪除此活動', 'error');
        openDeleteEventModal(App, ev);
        return;
      }

      const isForced = Boolean(latestElig.requiresForce || elig?.canForceDelete);
      const deletePayload = {
        eventId: ev.eventId,
        operatorUsername: App.State.currentUser?.username || '',
        operatorRole: App.State.currentUser?.role || '',
        refundConfirmed: Boolean(latestElig.needsRefundAck || isForced),
        forceDelete: isForced
      };
      const hasValidGas = C.isValidGasUrl(App.State.gasUrl);
      const isCloudOnline = App.State.syncMode === 'cloud' && hasValidGas && navigator.onLine;
      if (isCloudOnline) {
        const res = await C.gasPost(App.State.gasUrl, {
          action: 'deleteEvent',
          ...deletePayload
        });
        if (!res?.ok) {
          const rawErr = String(res?.error || '');
          const friendlyErr = /Unknown POST action/i.test(rawErr)
            ? '雲端 Google Apps Script 尚未更新為新版 Code.gs！請先貼上最新 Code.gs 並「部署 → 管理部署作業 → 建立新版本」後再刪除。'
            : (isForced && /禁止刪除/.test(rawErr)
              ? '雲端 Code.gs 尚未更新為支援「權責強制刪除」之新版！請先於 Apps Script 更新 Code.gs 並重新部署新版本後再執行。'
              : (rawErr || '伺服器拒絕刪除'));
          App.toast(`🔒 雲端驗證阻擋刪除：${friendlyErr}`, 'error');
          if (btnConfirm) {
            btnConfirm.disabled = false;
            btnConfirm.textContent = prevTxt;
          }
          return;
        }
      }

      const evId = ev.eventId;
      const catIds = App.State.categories.filter((c) => c.eventId === evId).map((c) => c.catId);
      const stIds = App.State.stations.filter((s) => s.eventId === evId).map((s) => s.stationId);
      const partIds = App.State.participants.filter((p) => p.eventId === evId).map((p) => p.participantId);
      const logIds = App.State.timingLogs.filter((l) => l.eventId === evId).map((l) => l.logId);
      const staleQids = (App.State.syncQueue || []).filter((q) => {
        const p = q?.payload || {};
        return p.eventId === evId || p.event?.eventId === evId || p.category?.eventId === evId || p.station?.eventId === evId || p.participant?.eventId === evId;
      }).map((q) => q.qid);

      App.State.events = App.State.events.filter((e) => e.eventId !== evId);
      App.State.categories = App.State.categories.filter((c) => c.eventId !== evId);
      App.State.stations = App.State.stations.filter((s) => s.eventId !== evId);
      App.State.participants = App.State.participants.filter((p) => p.eventId !== evId);
      App.State.timingLogs = App.State.timingLogs.filter((l) => l.eventId !== evId);
      if (staleQids.length) {
        const qSet = new Set(staleQids);
        App.State.syncQueue = App.State.syncQueue.filter((q) => !qSet.has(q.qid));
      }

      // 清理本機暫存之該活動協作團報草稿
      try {
        const rawDrafts = JSON.parse(localStorage.getItem('TUR_LOCAL_GROUP_DRAFTS_V1') || 'null');
        if (rawDrafts && Array.isArray(rawDrafts.drafts)) {
          rawDrafts.drafts = rawDrafts.drafts.filter((d) => d.eventId !== evId);
          rawDrafts.members = (rawDrafts.members || []).filter((m) => m.eventId !== evId);
          localStorage.setItem('TUR_LOCAL_GROUP_DRAFTS_V1', JSON.stringify(rawDrafts));
        }
      } catch (_) {}

      // 專屬綁定此活動的作業員解除綁定（保留帳號不誤刪）
      const boundOps = App.State.users.filter((u) => u.role === 'operator' && String(u.allowedEventId || '') === evId);
      for (const op of boundOps) {
        op.allowedEventId = '';
        op.allowedStation = '';
        op.enabled = false;
        await C.TurDB.put('users', op);
      }

      await C.TurDB.remove('events', evId);
      await C.TurDB.bulkRemove('categories', catIds);
      await C.TurDB.bulkRemove('stations', stIds);
      await C.TurDB.bulkRemove('participants', partIds);
      await C.TurDB.bulkRemove('timingLogs', logIds);
      await C.TurDB.bulkRemove('syncQueue', staleQids);

      // 標記已由承辦人操作過清空/刪除，避免刪光所有活動重整頁面時被還原預設測試活動
      try { localStorage.setItem('TUR_CLEAN_RESET', '1'); } catch (_) {}

      // 若目前為離線/斷網模式但已綁定雲端 GAS，將 deleteEvent 排入待同步佇列，恢復連線時自動同步刪除雲端資料（防止復活）
      if (!isCloudOnline && hasValidGas) {
        await App.enqueueSync('deleteEvent', deletePayload);
      }

      if (App.State.z1EventId === evId) {
        App.State.z1EventId = '';
        App.State.z1ViewMode = 'lobby';
      }
      if (App.State.regEventId === evId) App.State.regEventId = '';
      if (App.State.opEventId === evId) App.State.opEventId = '';
      if (App.State.z2EventId === evId) App.State.z2EventId = '';
      if (App.State.publicScoreEventId === evId) App.State.publicScoreEventId = '';

      if ($('#deleteEventModal')) $('#deleteEventModal').classList.add('hidden');
      if (App.rebuildIndices) App.rebuildIndices();
      App.renderAll();
      const syncHint = isCloudOnline
        ? '，並已同步自 Google 試算表永久刪除'
        : (hasValidGas ? '（離線模式：已排入待同步佇列，連線後將同步刪除雲端）' : '');
      App.toast(`🗑️ 已${isForced ? '依權責' : ''}永久刪除活動「${ev.nameZh}」（分組 ${catIds.length} / 站點 ${stIds.length} / 選手 ${partIds.length} / 計時 ${logIds.length}）${syncHint}`, 'success');
    } catch (err) {
      App.toast(`❌ 刪除失敗：${err?.message || err}`, 'error');
    } finally {
      if (btnConfirm) {
        btnConfirm.disabled = false;
        btnConfirm.textContent = prevTxt || '🗑️ 確認永久刪除';
      }
    }
  }

  function renderZone1(App) {
    const u = App.State.currentUser;
    const lobby = $('#z1EventLobby');
    const detail = $('#z1EventDetail');
    if (!u || (u.role !== 'super_admin' && u.role !== 'organizer')) {
      if (lobby) {
        lobby.classList.remove('hidden');
        lobby.innerHTML = '<div class="bg-rose-50 text-rose-700 p-6 rounded-xl font-bold text-center">⛔ 權限不足：僅限管理員與承辦人存取。</div>';
      }
      if (detail) detail.classList.add('hidden');
      return;
    }
    const isSuper = u.role === 'super_admin';
    const managed = getManagedEvents(App, false);
    const sel = $('#z1EventSelect');
    const badge = $('#z1RoleScopeBadge');
    if (badge) {
      badge.className = `px-2 py-0.5 rounded-full text-[11px] font-bold ${isSuper ? 'bg-rose-100 text-rose-800' : 'bg-sky-100 text-sky-800'}`;
      badge.textContent = isSuper ? `🛡️ 全平台 ${managed.length} 場` : `👤 本人承辦 ${managed.length} 場`;
    }

    if (!managed.length || App.State.z1ViewMode !== 'detail') {
      App.State.z1ViewMode = 'lobby';
      if (C.NFC?.isScanning) C.NFC.stopScanning();
      if (lobby) lobby.classList.remove('hidden');
      if (detail) detail.classList.add('hidden');
      renderZone1Lobby(App, managed, isSuper);
      return;
    }

    if (lobby) lobby.classList.add('hidden');
    if (detail) detail.classList.remove('hidden');

    if (!managed.some((e) => e.eventId === App.State.z1EventId)) {
      App.State.z1EventId = managed[0].eventId;
    }
    if (sel) {
      sel.innerHTML = managed.map((e) => `<option value="${e.eventId}" ${e.eventId === App.State.z1EventId ? 'selected' : ''}>${C.escapeHtml(e.nameZh)}${isSuper ? `（承辦：${C.escapeHtml(e.ownerUsername || '-')}）` : ''}</option>`).join('');
    }
    const ev = managed.find((e) => e.eventId === App.State.z1EventId);
    const lockedTitle = $('#z1LockedEventTitle');
    const lockedDate = $('#z1LockedEventDate');
    if (lockedTitle) lockedTitle.textContent = ev.nameZh || ev.eventId;
    if (lockedDate) lockedDate.textContent = (C.normalizeExcelDate(ev.raceStart) || '').slice(0, 10) || '未設日期';

    z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'track', 'score', 'comments']);
    z1RenderedEventId = ev.eventId;
    renderZ1StageGateBar(App, ev);
    renderZone1Tab(App, getActiveZ1Tab(), true);
  }

  function renderZ1StageGateBar(App, ev) {
    const bar = $('#z1StageGateBar');
    if (bar) {
      bar.innerHTML = '';
      bar.classList.add('hidden');
    }
    if (!ev) return;
    const ccDetail = getCommentCountsForEvent(App, ev.eventId);
    const tabCmtBtn = $('#btnZ1TabComments');
    if (tabCmtBtn) {
      tabCmtBtn.textContent = ccDetail.pending > 0 ? `💬留言(${ccDetail.pending})` : `💬留言(${ccDetail.total})`;
    }
    const cmtBtn = $('#btnZ1DetailComments');
    if (cmtBtn) {
      cmtBtn.onclick = () => openAdminCommentModal(App, ev);
    }
    const copyLinkBtn = $('#btnZ1CopyEventLink');
    if (copyLinkBtn && C.copyOrShareEventLink) {
      copyLinkBtn.onclick = () => C.copyOrShareEventLink(ev, {
        mode: 'copy',
        baseUrl: App.getPublicSiteUrl ? App.getPublicSiteUrl() : '',
        onFeedback: (msg, tone) => App.toast(msg, tone)
      });
    }
    const shareEvBtn = $('#btnZ1ShareEvent');
    if (shareEvBtn && C.copyOrShareEventLink) {
      shareEvBtn.onclick = () => C.copyOrShareEventLink(ev, {
        mode: 'share',
        baseUrl: App.getPublicSiteUrl ? App.getPublicSiteUrl() : '',
        onFeedback: (msg, tone) => App.toast(msg, tone)
      });
    }
  }

  const _z1RawBannerCache = new Map();

  function renderZ1BannerLayers2x1Html(bannerUrl, altText = '') {
    const asset = C.resolveBannerAsset ? C.resolveBannerAsset(bannerUrl) : { kind: 'gradient', css: 'linear-gradient(135deg,#0f172a,#1e3a8a)' };
    if (asset.kind === 'custom' || asset.kind === 'photo') {
      const safeSrc = C.escapeHtml(asset.img);
      const safeAlt = C.escapeHtml(altText || '活動橫幅');
      const pos = asset.kind === 'photo' && asset.pos ? C.escapeHtml(asset.pos) : 'center center';
      return `
        <img src="${safeSrc}" alt="${safeAlt}" class="tur-banner-img absolute inset-0 pointer-events-none select-none" style="width:100%;height:100%;object-fit:cover;display:block;object-position:${pos};" />
        <div class="absolute inset-0 bg-gradient-to-b from-slate-950/25 via-transparent to-slate-950/60 pointer-events-none"></div>`;
    }
    return `<div class="absolute inset-0 pointer-events-none" style="background:${asset.css};"></div>`;
  }

  function exportCroppedBannerDataUrl(imgEl, cropRect, maxChars = 46000) {
    const { sx, sy, sw, sh } = cropRect;
    const attempts = [
      { w: 1200, h: 600, qualities: [0.85, 0.78, 0.70, 0.62, 0.55] },
      { w: 1000, h: 500, qualities: [0.75, 0.65, 0.55, 0.45] },
      { w: 800, h: 400, qualities: [0.60, 0.50, 0.40] }
    ];
    const canvas = document.createElement('canvas');
    // 優先使用 WebP（同畫質體積更小，保留 1200x600 高解析度），不支援時自動降級 JPEG
    let mimeType = 'image/jpeg';
    try {
      canvas.width = 2;
      canvas.height = 2;
      if (canvas.toDataURL('image/webp', 0.85).startsWith('data:image/webp')) {
        mimeType = 'image/webp';
      }
    } catch (_) {
      mimeType = 'image/jpeg';
    }
    let best = { dataUrl: '', width: 1200, height: 600, quality: 0.85, mimeType };
    for (let a = 0; a < attempts.length; a++) {
      const { w, h, qualities } = attempts[a];
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d');
      if (!g) break;
      g.fillStyle = '#040d1d';
      g.fillRect(0, 0, w, h);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(imgEl, sx, sy, sw, sh, 0, 0, w, h);
      for (let qIdx = 0; qIdx < qualities.length; qIdx++) {
        const q = qualities[qIdx];
        const out = canvas.toDataURL(mimeType, q);
        best = { dataUrl: out, width: w, height: h, quality: q, mimeType };
        if (out.length <= maxChars) return best;
      }
    }
    return best;
  }

  function openBannerCropperModal(App, rawSrc, { onApply, onPickAnother } = {}) {
    const existing = document.getElementById('z1BannerCropperModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'z1BannerCropperModal';
    modal.className = 'fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4';
    modal.innerHTML = `
      <div class="bg-slate-900 text-slate-100 border border-sky-400/40 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div class="hud-banner px-4 py-3 flex items-center justify-between gap-2 border-b border-sky-400/30">
          <div class="min-w-0">
            <div class="text-[11px] text-amber-300 font-black tracking-wide">✂️ 活動橫幅 2:1 拖曳裁切器</div>
            <div class="text-xs text-sky-100/85 truncate">拖曳圖片調整位置・拉動滑桿縮放・輸出 1200×600 高解析 WebP/JPEG 防爆格壓縮</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${onPickAnother ? '<button type="button" id="btnZ1CropPickAnother" class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs">📂 換圖</button>' : ''}
            <button type="button" id="btnZ1CropClose" class="px-2 py-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 text-base font-bold">✕</button>
          </div>
        </div>
        <div class="p-3.5 sm:p-4 space-y-3 overflow-y-auto">
          <div id="z1CropStage" class="tur-crop-stage rounded-xl border-2 border-sky-400/50 shadow-inner">
            <img id="z1CropImg" alt="裁切預覽" draggable="false" class="absolute max-w-none pointer-events-none select-none" />
            <div class="tur-crop-grid"></div>
            <div class="tur-crop-safe">
              <span class="absolute top-1 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/70 text-amber-300 text-[10px] font-bold">80% 安全區</span>
            </div>
            <div class="absolute bottom-1.5 right-2 px-2 py-0.5 rounded-full bg-slate-950/75 border border-sky-400/30 text-[10px] text-sky-200 font-bold pointer-events-none">🖐️ 拖曳移動位置</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-700/80 space-y-2 text-xs">
            <div class="flex items-center gap-2">
              <button type="button" id="btnZ1CropZoomOut" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-black" title="縮小">－</button>
              <input id="z1CropZoomRange" type="range" min="1" max="2.5" step="0.02" value="1" class="flex-1 accent-amber-400 cursor-pointer" />
              <button type="button" id="btnZ1CropZoomIn" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-black" title="放大">＋</button>
              <span id="z1CropZoomVal" class="mono font-black text-amber-300 w-12 text-right">1.00x</span>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
              <span>提示：圖片會自動鎖定填滿 2:1 框，絕不產生黑邊。</span>
              <button type="button" id="btnZ1CropReset" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-200 font-bold">🔄 重置置中</button>
            </div>
          </div>
          <div class="flex items-center justify-end gap-2 pt-1">
            <button type="button" id="btnZ1CropCancel" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs">取消</button>
            <button type="button" id="btnZ1CropApply" class="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow">✅ 套用裁切</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const stage = modal.querySelector('#z1CropStage');
    const imgEl = modal.querySelector('#z1CropImg');
    const zoomRange = modal.querySelector('#z1CropZoomRange');
    const zoomVal = modal.querySelector('#z1CropZoomVal');
    const btnApply = modal.querySelector('#btnZ1CropApply');
    const closeModal = () => modal.remove();

    const st = { iw: 0, ih: 0, zoom: 1, panX: 0, panY: 0, dragging: false, ptrId: null, startX: 0, startY: 0, origPanX: 0, origPanY: 0 };

    const getStageSize = () => {
      const rect = stage.getBoundingClientRect();
      const sw = Math.max(200, rect.width || 600);
      const sh = Math.max(100, rect.height || sw / 2);
      return { sw, sh };
    };

    const clampAndDraw = () => {
      if (!st.iw || !st.ih) return;
      const { sw, sh } = getStageSize();
      const baseScale = Math.max(sw / st.iw, sh / st.ih);
      const effScale = baseScale * st.zoom;
      const dw = st.iw * effScale;
      const dh = st.ih * effScale;
      const maxPanX = Math.max(0, (dw - sw) / 2);
      const maxPanY = Math.max(0, (dh - sh) / 2);
      st.panX = Math.max(-maxPanX, Math.min(maxPanX, st.panX));
      st.panY = Math.max(-maxPanY, Math.min(maxPanY, st.panY));
      const left = (sw - dw) / 2 + st.panX;
      const top = (sh - dh) / 2 + st.panY;
      imgEl.style.width = `${dw}px`;
      imgEl.style.height = `${dh}px`;
      imgEl.style.left = `${left}px`;
      imgEl.style.top = `${top}px`;
      zoomRange.value = String(st.zoom.toFixed(2));
      zoomVal.textContent = `${st.zoom.toFixed(2)}x`;
    };

    const setZoom = (nextZoom) => {
      const prevZoom = st.zoom || 1;
      const clamped = Math.max(1, Math.min(2.5, Number(nextZoom) || 1));
      const ratio = clamped / prevZoom;
      st.zoom = clamped;
      st.panX *= ratio;
      st.panY *= ratio;
      clampAndDraw();
    };

    imgEl.onload = () => {
      st.iw = imgEl.naturalWidth || 800;
      st.ih = imgEl.naturalHeight || 400;
      st.zoom = 1;
      st.panX = 0;
      st.panY = 0;
      clampAndDraw();
    };
    imgEl.onerror = () => {
      closeModal();
      App.toast('⚠️ 無法載入此圖片（若是外部網址可能受跨域限制，請改用本機圖片上傳）', 'error');
    };
    imgEl.src = rawSrc;

    stage.addEventListener('pointerdown', (e) => {
      if (!st.iw) return;
      st.dragging = true;
      st.ptrId = e.pointerId;
      st.startX = e.clientX;
      st.startY = e.clientY;
      st.origPanX = st.panX;
      st.origPanY = st.panY;
      stage.classList.add('is-dragging');
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    });
    stage.addEventListener('pointermove', (e) => {
      if (!st.dragging || e.pointerId !== st.ptrId) return;
      st.panX = st.origPanX + (e.clientX - st.startX);
      st.panY = st.origPanY + (e.clientY - st.startY);
      clampAndDraw();
      e.preventDefault();
    });
    const endDrag = (e) => {
      if (!st.dragging || (e && e.pointerId !== undefined && e.pointerId !== st.ptrId)) return;
      st.dragging = false;
      st.ptrId = null;
      stage.classList.remove('is-dragging');
    };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      setZoom(st.zoom + (e.deltaY < 0 ? 0.08 : -0.08));
    }, { passive: false });

    zoomRange.oninput = () => setZoom(parseFloat(zoomRange.value));
    modal.querySelector('#btnZ1CropZoomOut').onclick = () => setZoom(st.zoom - 0.12);
    modal.querySelector('#btnZ1CropZoomIn').onclick = () => setZoom(st.zoom + 0.12);
    modal.querySelector('#btnZ1CropReset').onclick = () => {
      st.zoom = 1;
      st.panX = 0;
      st.panY = 0;
      clampAndDraw();
    };
    modal.querySelector('#btnZ1CropClose').onclick = closeModal;
    modal.querySelector('#btnZ1CropCancel').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    const pickBtn = modal.querySelector('#btnZ1CropPickAnother');
    if (pickBtn && onPickAnother) {
      pickBtn.onclick = () => { closeModal(); onPickAnother(); };
    }

    const onResize = () => clampAndDraw();
    window.addEventListener('resize', onResize);
    const origClose = closeModal;
    const safeClose = () => {
      window.removeEventListener('resize', onResize);
      origClose();
    };
    modal.querySelector('#btnZ1CropClose').onclick = safeClose;
    modal.querySelector('#btnZ1CropCancel').onclick = safeClose;
    modal.onclick = (e) => { if (e.target === modal) safeClose(); };
    if (pickBtn && onPickAnother) {
      pickBtn.onclick = () => { safeClose(); onPickAnother(); };
    }

    btnApply.onclick = () => {
      if (!st.iw || !st.ih) return;
      const { sw, sh } = getStageSize();
      const baseScale = Math.max(sw / st.iw, sh / st.ih);
      const effScale = baseScale * st.zoom;
      const dw = st.iw * effScale;
      const dh = st.ih * effScale;
      const left = (sw - dw) / 2 + st.panX;
      const top = (sh - dh) / 2 + st.panY;
      const sx = Math.max(0, Math.min(st.iw - 1, (-left) / effScale));
      const sy = Math.max(0, Math.min(st.ih - 1, (-top) / effScale));
      const sWidth = Math.max(1, Math.min(st.iw - sx, sw / effScale));
      const sHeight = Math.max(1, Math.min(st.ih - sy, sh / effScale));
      try {
        const result = exportCroppedBannerDataUrl(imgEl, { sx, sy, sw: sWidth, sh: sHeight }, 45000);
        safeClose();
        if (onApply) onApply(result);
      } catch (err) {
        App.toast(`⚠️ 裁切失敗：${err?.message || '請改用本機圖片上傳'}`, 'error');
      }
    };
  }

  const _openCatStationOrderIds = new Set();

  function buildCatStationOrderDetailsHtml(cat, allEventStations, scopePrefix = 'z1') {
    const chipSts = (C.sortEventStationsDefault
      ? C.sortEventStationsDefault(allEventStations, cat.eventId)
      : (allEventStations || []).slice().sort((a, b) => Number(a.distanceKm || 0) - Number(b.distanceKm || 0) || Number(a.orderIndex || 0) - Number(b.orderIndex || 0))
    ).filter((s) => String(s.stationCode || '').toUpperCase() !== 'WRITER' && String(s.stationType || '').toLowerCase() !== 'writer');
    if (!chipSts.length) return '';

    const hasCustom = C.hasCategoryCustomStationOrder ? C.hasCategoryCustomStationOrder(cat) : false;
    const activeList = C.getCategoryStations
      ? C.getCategoryStations(cat.eventId, cat, chipSts, [], { includeCheckin: true })
      : chipSts;
    const activeIdSet = new Set(activeList.map((s) => String(s.stationId || s.stationCode)));
    const uncheckedList = chipSts.filter((s) => !activeIdSet.has(String(s.stationId || s.stationCode)));
    const orderedSummary = activeList.map((s, i) => `第 ${i + 1} 站 ${s.stationCode}`).join(' → ');
    const openKey = `${scopePrefix}::${cat.catId}`;
    const isOpen = _openCatStationOrderIds.has(openKey);

    return `
      <details data-cso-details="${C.escapeHtml(openKey)}" ${isOpen ? 'open' : ''} class="mt-1.5 rounded-lg border ${hasCustom ? 'border-indigo-300 bg-indigo-50/60' : 'border-slate-200 bg-white'}">
        <summary class="px-2.5 py-1.5 cursor-pointer select-none flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold ${hasCustom ? 'text-indigo-950' : 'text-slate-700'} hover:bg-slate-50/80 rounded-lg">
          <span class="truncate">📍 專屬晶片管制站與過站順序：${hasCustom
            ? `<span class="text-indigo-700 font-black">自訂順序 (共 ${activeList.length} 站)</span>`
            : `<span class="text-slate-600">預設全部站點 (共 ${chipSts.length} 站)</span>`}</span>
          <span class="text-[10px] text-sky-700 font-black shrink-0">點擊展開微調 ▾</span>
        </summary>
        <div class="px-2.5 pb-2.5 pt-1.5 border-t border-slate-200/80 space-y-2 text-[11px]">
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <div class="text-[10px] mono font-bold ${hasCustom ? 'text-indigo-800' : 'text-slate-500'}">${C.escapeHtml(orderedSummary)}</div>
            ${hasCustom ? `<button type="button" data-cso-reset="${C.escapeHtml(cat.catId)}" class="px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-[10px]">↺ 回復預設全部站點</button>` : ''}
          </div>
          <div class="space-y-1">
            ${activeList.map((s, idx) => `
              <div class="px-2 py-1.5 rounded-lg bg-white border border-indigo-200 flex flex-wrap items-center justify-between gap-1.5">
                <label class="inline-flex items-center gap-1.5 cursor-pointer min-w-0 flex-1">
                  <input type="checkbox" checked data-cso-cb="${C.escapeHtml(cat.catId)}" data-cso-sid="${C.escapeHtml(s.stationId)}" class="w-3.5 h-3.5 accent-indigo-600 cursor-pointer shrink-0" />
                  <span class="px-1.5 py-0.5 rounded bg-indigo-600 text-white font-black text-[10px] shrink-0">第 ${idx + 1} 站</span>
                  <span class="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 font-black mono text-[10px] shrink-0">${C.escapeHtml(s.stationCode)}</span>
                  <span class="font-bold text-slate-900 truncate">${C.escapeHtml(s.name)}</span>
                  <span class="text-slate-500 mono text-[10px] shrink-0">(${Number(s.distanceKm || 0)} km)</span>
                </label>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" data-cso-move="${C.escapeHtml(cat.catId)}" data-cso-idx="${idx}" data-cso-dir="-1" ${idx === 0 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-indigo-100 border border-slate-300 text-slate-700 font-bold text-[10px] disabled:opacity-35" title="上移">▲ 上移</button>
                  <button type="button" data-cso-move="${C.escapeHtml(cat.catId)}" data-cso-idx="${idx}" data-cso-dir="1" ${idx === activeList.length - 1 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-indigo-100 border border-slate-300 text-slate-700 font-bold text-[10px] disabled:opacity-35" title="下移">▼ 下移</button>
                </div>
              </div>`).join('')}
            ${uncheckedList.map((s) => `
              <div class="px-2 py-1.5 rounded-lg bg-slate-50 border border-dashed border-slate-300 flex flex-wrap items-center justify-between gap-1.5 opacity-75">
                <label class="inline-flex items-center gap-1.5 cursor-pointer min-w-0 flex-1">
                  <input type="checkbox" data-cso-cb="${C.escapeHtml(cat.catId)}" data-cso-sid="${C.escapeHtml(s.stationId)}" class="w-3.5 h-3.5 accent-indigo-600 cursor-pointer shrink-0" />
                  <span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-500 font-bold text-[10px] shrink-0">未經過</span>
                  <span class="px-1.5 py-0.5 rounded bg-slate-300 text-slate-700 font-bold mono text-[10px] shrink-0">${C.escapeHtml(s.stationCode)}</span>
                  <span class="font-bold text-slate-600 line-through truncate">${C.escapeHtml(s.name)}</span>
                  <span class="text-slate-400 mono text-[10px] shrink-0">(${Number(s.distanceKm || 0)} km)</span>
                </label>
              </div>`).join('')}
          </div>
        </div>
      </details>`;
  }

  function bindCatStationOrderControls(App, containerEl, ev, evCats, allEventStations, onSaved) {
    if (!containerEl) return;
    const chipSts = (C.sortEventStationsDefault
      ? C.sortEventStationsDefault(allEventStations, ev.eventId)
      : (allEventStations || []).slice().sort((a, b) => Number(a.distanceKm || 0) - Number(b.distanceKm || 0))
    ).filter((s) => String(s.stationCode || '').toUpperCase() !== 'WRITER' && String(s.stationType || '').toLowerCase() !== 'writer');
    const defaultIds = chipSts.map((s) => String(s.stationId));
    const stById = new Map(chipSts.map((s) => [String(s.stationId), s]));

    const persistCatOrder = async (catObj, nextStations) => {
      const nextIds = nextStations.map((s) => String(s.stationId));
      const nextCodes = nextStations.map((s) => String(s.stationCode || '').trim().toUpperCase());
      const isDefault = nextIds.length === defaultIds.length && nextIds.every((id, i) => id === defaultIds[i]);
      catObj.stationOrder = isDefault ? '' : JSON.stringify(nextIds);
      catObj.stationRoute = isDefault ? '' : nextCodes.join(',');
      await C.TurDB.put('categories', catObj);
      await App.enqueueSync('saveCategory', { category: catObj });
      App.toast(
        isDefault
          ? `↺ 「${catObj.name}」已回復預設全部站點（共 ${chipSts.length} 站）`
          : `✅ 已儲存「${catObj.name}」過站順序：${nextCodes.join(' → ')}`,
        'success'
      );
      if (onSaved) onSaved();
    };

    Array.from(containerEl.querySelectorAll('[data-cso-details]')).forEach((det) => {
      det.ontoggle = () => {
        const key = det.dataset.csoDetails;
        if (det.open) _openCatStationOrderIds.add(key);
        else _openCatStationOrderIds.delete(key);
      };
    });

    Array.from(containerEl.querySelectorAll('[data-cso-cb]')).forEach((cb) => {
      cb.onchange = async () => {
        const catObj = evCats.find((c) => c.catId === cb.dataset.csoCb);
        const sid = String(cb.dataset.csoSid || '');
        if (!catObj || !stById.has(sid)) return;
        const curList = C.getCategoryStations
          ? C.getCategoryStations(ev.eventId, catObj, chipSts, [], { includeCheckin: true })
          : chipSts;
        let nextList;
        if (cb.checked) {
          if (curList.some((s) => String(s.stationId) === sid)) return;
          const addedSt = stById.get(sid);
          // 依預設位置插入，方便承辦人後續用上移／下移微調
          const defIdx = defaultIds.indexOf(sid);
          nextList = curList.slice();
          let insertAt = nextList.length;
          for (let i = 0; i < nextList.length; i++) {
            const curDefIdx = defaultIds.indexOf(String(nextList[i].stationId));
            if (curDefIdx > defIdx) { insertAt = i; break; }
          }
          nextList.splice(insertAt, 0, addedSt);
        } else {
          nextList = curList.filter((s) => String(s.stationId) !== sid);
          if (!nextList.length) {
            cb.checked = true;
            return App.toast('⚠️ 每個組別至少須保留 1 個站點', 'warn');
          }
        }
        await persistCatOrder(catObj, nextList);
      };
    });

    Array.from(containerEl.querySelectorAll('[data-cso-move]')).forEach((btn) => {
      btn.onclick = async () => {
        const catObj = evCats.find((c) => c.catId === btn.dataset.csoMove);
        const idx = Number(btn.dataset.csoIdx);
        const dir = Number(btn.dataset.csoDir);
        if (!catObj || isNaN(idx) || isNaN(dir)) return;
        const curList = (C.getCategoryStations
          ? C.getCategoryStations(ev.eventId, catObj, chipSts, [], { includeCheckin: true })
          : chipSts).slice();
        const targetIdx = idx + dir;
        if (idx < 0 || targetIdx < 0 || targetIdx >= curList.length) return;
        const [moved] = curList.splice(idx, 1);
        curList.splice(targetIdx, 0, moved);
        await persistCatOrder(catObj, curList);
      };
    });

    Array.from(containerEl.querySelectorAll('[data-cso-reset]')).forEach((btn) => {
      btn.onclick = async () => {
        const catObj = evCats.find((c) => c.catId === btn.dataset.csoReset);
        if (!catObj) return;
        await persistCatOrder(catObj, chipSts);
      };
    });
  }

  function getDetailsOpenAttr(App, key, defaultOpen = false) {
    const map = App.State.z1DetailsOpenMap || (App.State.z1DetailsOpenMap = {});
    const isOpen = Object.prototype.hasOwnProperty.call(map, key) ? Boolean(map[key]) : Boolean(defaultOpen);
    return `data-persist-details="${C.escapeHtml(key)}"${isOpen ? ' open' : ''}`;
  }

  function bindPersistentDetails(App, rootEl) {
    if (!rootEl) return;
    const map = App.State.z1DetailsOpenMap || (App.State.z1DetailsOpenMap = {});
    rootEl.querySelectorAll('details[data-persist-details]').forEach((det) => {
      const key = det.getAttribute('data-persist-details');
      if (!key) return;
      det.addEventListener('toggle', () => {
        map[key] = Boolean(det.open);
      });
    });
  }

  function renderZ1Setup(App, ev) {
    const prevScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    const cats = App.State.categories.filter((c) => c.eventId === ev.eventId);
    const evStationsForSetup = App.State.stations.filter((s) => s.eventId === ev.eventId);
    const schema = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
    const isLap = ev.raceType === 'lap_timed';
    const payMode = C.getEventPaymentMode(ev);
    const regWin = C.getEventRegistrationWindowStatus(ev);
    const activeRegCount = App.State.participants.filter((p) => p.eventId === ev.eventId && String(p.payStatus).toUpperCase() !== 'CANCELLED').length;
    const payLocked = activeRegCount > 0 || ev.status === 'closed' || ev.status === 'finished';
    const box = $('#z1-setup');

    // 基本設定改採 4 個依開辦順序排列之摺疊區（記憶各區開合狀態，儲存重繪後不自動收折）
    box.innerHTML = `
      <div class="space-y-3 text-xs">
        <!-- 摺疊區：基本資訊、賽制與橫幅（預設展開） -->
        <details ${getDetailsOpenAttr(App, `${ev.eventId}:setup:basic`, true)} class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <summary class="px-4 py-3 cursor-pointer flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white font-black text-sm select-none">
            <span class="flex items-center gap-2"><span class="acc-arrow inline-block text-amber-300">▶</span><span>基本資訊、賽制與橫幅</span></span>
            <span class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${regWin.open ? 'bg-emerald-400 text-slate-950' : 'bg-rose-600 text-white'}">${regWin.open ? '🟢 前台報名中' : `🔴 前台未開放：${C.escapeHtml(regWin.label || ev.status || 'closed')}`}</span>
              <span class="text-[11px] font-bold text-sky-200">${isLap ? '🔁 繞圈賽' : '🏃 距離賽'} · ${C.escapeHtml(ev.status || 'open')}</span>
            </span>
          </summary>
          <div class="p-4 space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div class="sm:col-span-2">
                <label class="font-bold">活動名稱</label>
                <input id="z1NameZh" value="${C.escapeHtml(ev.nameZh)}" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5" />
              </div>
              <div class="sm:col-span-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <label class="font-bold">英文名稱（DUV 用）</label>
                  <div class="flex items-center gap-1">
                    <button type="button" id="btnZ1LocalEn" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px]">✨ 辭典翻譯</button>
                    <button type="button" id="btnZ1CloudEn" class="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-bold text-[10px]">🌐 雲端精準翻譯</button>
                  </div>
                </div>
                <input id="z1NameEn" value="${C.escapeHtml(ev.nameEn)}" placeholder="輸入中文自動翻譯，或點上方按鈕精準翻譯" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5" />
                <div id="z1NameEnHint" class="text-[10px] text-slate-500 mt-0.5"></div>
              </div>
              <div class="sm:col-span-2 space-y-1">
                <label class="font-bold block">賽制類型</label>
                <input type="hidden" id="z1RaceType" value="${ev.raceType}" />
                <div class="grid grid-cols-2 gap-2">
                  <button type="button" data-z1-racetype="distance" class="p-2.5 rounded-xl border-2 text-left transition ${!isLap ? 'border-sky-600 bg-sky-50 text-sky-950' : 'border-slate-200 bg-white text-slate-600'}">
                    <div class="font-black">🏃 距離賽</div>
                    <div class="text-[10px] opacity-80 mt-0.5">固定里程・比完賽時間</div>
                  </button>
                  <button type="button" data-z1-racetype="lap_timed" class="p-2.5 rounded-xl border-2 text-left transition ${isLap ? 'border-indigo-600 bg-indigo-50 text-indigo-950' : 'border-slate-200 bg-white text-slate-600'}">
                    <div class="font-black">🔁 繞圈賽</div>
                    <div class="text-[10px] opacity-80 mt-0.5">固定限時・比累計里程</div>
                  </button>
                </div>
              </div>
              <div>
                <label class="font-bold">📅 報名開始 (年/月/日) *</label>
                <input id="z1RegStart" type="date" value="${C.escapeHtml(C.normalizeExcelDate(ev.regStart) || '')}" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5 mono font-bold" />
              </div>
              <div>
                <label class="font-bold">📅 報名截止 (年/月/日) *</label>
                <input id="z1RegEnd" type="date" value="${C.escapeHtml(C.normalizeExcelDate(ev.regEnd) || '')}" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5 mono font-bold" />
              </div>
              <div class="sm:col-span-2 p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1">
                <label class="font-black text-amber-950 block">🏁 比賽日期與起跑時間（24小時制）*</label>
                ${C.renderDateTime24Html({ id: 'z1RaceStart', value: ev.raceStart || '', required: true, borderClass: 'border-amber-400' })}
              </div>
              <div>
                <label class="font-bold">活動狀態</label>
                ${(() => {
                  const stLabels = {
                    open: 'open（開放報名中）',
                    closed: 'closed（停止報名）',
                    draft: 'draft（草稿／前台隱藏）',
                    auto: 'auto（依日期自動開放）'
                  };
                  const normRe = C.normalizeExcelDate(ev.regEnd);
                  const closedWarn = String(ev.status || '').toLowerCase() === 'closed' && !C.isEventBibConfirmed(ev) && (!normRe || C.getTodayDateStr() <= normRe);
                  return `
                    <select id="z1Status" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5 font-bold ${closedWarn ? 'border-amber-500 bg-amber-50 text-amber-950' : ''}">
                      ${['open', 'draft', 'closed', 'auto'].map((st) => `<option value="${st}" ${ev.status === st ? 'selected' : ''}>${stLabels[st] || st}</option>`).join('')}
                    </select>
                    ${closedWarn ? '<div class="mt-1 p-1.5 rounded-lg bg-amber-100 border border-amber-400 text-amber-950 text-[11px] font-bold">⚠️ 目前為「停止報名 (closed)」，前台無法報名；若要重開請改選 <b>open</b> 並儲存。</div>' : ''}`;
                })()}
              </div>
              <div id="z1LapDistWrap" class="${isLap ? '' : 'opacity-45'}">
                <label class="font-bold">${isLap ? '單圈里程 (km) *' : '單圈里程（免填）'}</label>
                <input id="z1LapDist" type="number" step="0.05" value="${ev.lapDistanceKm || 0}" ${isLap ? '' : 'disabled'} class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5 mono ${isLap ? 'bg-indigo-50/50 border-indigo-300' : 'bg-slate-100'}" />
              </div>
              <div>
                <label class="font-bold">總名額 (0=不限)</label>
                <input id="z1MaxQuota" type="number" value="${C.getEffectiveEventQuota ? C.getEffectiveEventQuota(ev, App.State.categories).totalQuota : (ev.maxQuota || 0)}" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5 mono" />
              </div>
              <div>
                <label class="font-bold">主辦單位</label>
                <input id="z1OrgZh" value="${C.escapeHtml(ev.organizerZh || '')}" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5" />
              </div>
              <div>
                <label class="font-bold">🎖️ 賽事總監</label>
                <input id="z1Director" value="${C.escapeHtml(C.parseJsonSafe(ev.certConfigJson, C.defaultCertConfig()).raceDirectorName || '')}" placeholder="選填（留空則證書不顯示）" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5" />
              </div>
              <div>
                <label class="font-bold">👤 負責承辦人</label>
                ${App.State.currentUser?.role === 'super_admin'
                  ? `<select id="z1OwnerUser" class="w-full px-2.5 py-1.5 border border-rose-300 bg-rose-50/40 rounded-lg mt-0.5 font-bold">
                      ${App.State.users.filter((x) => x.role === 'organizer' || x.role === 'super_admin').map((x) => `<option value="${C.escapeHtml(x.username)}" ${x.username === ev.ownerUsername ? 'selected' : ''}>${C.escapeHtml(x.displayName)} (${C.escapeHtml(x.username)})</option>`).join('')}
                    </select>`
                  : `<input disabled value="${C.escapeHtml(ev.ownerUsername || '')}" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5 bg-slate-100 mono text-slate-600" />`}
              </div>
            </div>

            <div class="space-y-2 pt-2 border-t">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <label class="font-bold block">🎨 活動橫幅（2:1 比例）</label>
                <div class="flex items-center gap-1.5">
                  <button type="button" id="btnZ1BannerRecrop" class="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-bold text-[11px]">✂️ 重新裁切／更換</button>
                  <button type="button" id="btnZ1BannerRemove" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[11px]">🗑️ 移除橫幅</button>
                </div>
              </div>
              <div class="tur-banner-2x1 rounded-xl bg-slate-900 flex items-end shadow-inner max-w-2xl" id="z1BannerPreview">
                <div id="z1BannerPreviewVisual" class="absolute inset-0 overflow-hidden pointer-events-none">${renderZ1BannerLayers2x1Html(ev.bannerUrl, ev.nameZh)}</div>
                <div class="relative z-10 w-full px-3 py-2 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent text-white font-black text-sm drop-shadow">${C.escapeHtml(ev.nameZh)}</div>
              </div>
              <details ${getDetailsOpenAttr(App, `${ev.eventId}:setup:banner`, false)} class="rounded-xl bg-slate-50 border p-2.5">
                <summary class="cursor-pointer font-bold text-slate-700 flex items-center justify-between">
                  <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-slate-400">▶</span><span>更換橫幅（上傳裁切 / 外部網址 / 6 款實景 / 漸層）</span></span>
                  <span class="text-[11px] text-sky-700">展開</span>
                </summary>
                <div class="mt-2.5 space-y-2.5">
                  <div class="p-2.5 rounded-lg bg-white border border-sky-200 space-y-2">
                    <input id="z1BannerUpload" type="file" accept="image/*" class="text-[11px] w-full" />
                    <div class="pt-1.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                      <input id="z1BannerUrlInput" type="url" value="${/^https?:\/\//i.test(String(ev.bannerUrl || '')) ? C.escapeHtml(ev.bannerUrl) : ''}" placeholder="或貼上外部圖片網址 https://..." class="flex-1 min-w-[160px] px-2.5 py-1.5 border rounded-lg bg-slate-50 text-[11px] mono" />
                      <button type="button" id="btnZ1ApplyBannerUrl" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] shrink-0">套用網址</button>
                    </div>
                  </div>
                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    ${C.CURATED_BANNERS.filter((b) => b.isDynamic).map((b) => `
                      <button type="button" data-pick-banner="${b.id}" class="h-20 rounded-lg border text-white font-bold text-[11px] flex items-end p-1.5 shadow-sm transition ${ev.bannerUrl === b.id ? 'ring-2 ring-amber-400 scale-[1.01]' : 'opacity-95 hover:opacity-100'}" style="${C.getBannerStyle(b.id)}">
                        <span class="bg-black/50 px-1.5 py-0.5 rounded">${b.name}</span>
                      </button>`).join('')}
                  </div>
                  <div class="grid grid-cols-5 gap-1">
                    ${C.CURATED_BANNERS.filter((b) => !b.isDynamic).map((b) => `<button type="button" data-pick-banner="${b.id}" class="h-6 rounded border ${ev.bannerUrl === b.id ? 'ring-2 ring-amber-400' : ''}" style="background:${b.css};" title="${b.name}"></button>`).join('')}
                  </div>
                </div>
              </details>
            </div>
            <button type="button" id="btnZ1SaveEvent" class="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black">💾 儲存設定</button>
          </div>
        </details>

        <!-- 摺疊區：分組、早鳥價與 GPX 路線站點 -->
        <details ${getDetailsOpenAttr(App, `${ev.eventId}:setup:cats`, false)} class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <summary class="px-4 py-3 cursor-pointer flex items-center justify-between gap-2 bg-slate-800 text-white font-black text-sm select-none">
            <span class="flex items-center gap-2"><span class="acc-arrow inline-block text-amber-300">▶</span><span>分組、早鳥價與 GPX 路線站點</span></span>
            <span class="text-[11px] font-bold text-sky-200">${cats.length} 組${ev.routeConfigJson ? ' · ✅ 含軌跡' : ''}</span>
          </summary>
          <div class="p-4 space-y-4">
            ${(() => {
              const ebCfg = C.getEventEarlyBirdConfig(ev);
              const ebAct = C.isEarlyBirdActive(ev);
              const ebLock = C.hasEarlyBirdRegistrations(ev, App.State.participants, App.State.categories);
              return `
                <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-2">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <label class="inline-flex items-center gap-1.5 font-black text-emerald-950 ${ebLock.locked ? 'cursor-not-allowed' : 'cursor-pointer'}">
                      <input id="z1EarlyBirdEnabled" type="checkbox" ${ebCfg.enabled ? 'checked' : ''} ${ebLock.locked ? 'disabled' : ''} class="accent-emerald-600" />
                      <span>🐤 啟用早鳥價${ebLock.locked ? `（🔒 已有 ${ebLock.count} 人早鳥報名）` : ''}</span>
                    </label>
                    <div class="flex items-center gap-2">
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${!ebCfg.enabled ? 'bg-slate-200 text-slate-600' : (ebAct ? 'bg-emerald-600 text-white' : 'bg-amber-200 text-amber-950')}">${!ebCfg.enabled ? '未啟用' : (ebAct ? '🟢 進行中' : '⏰ 已截止')}</span>
                      <button type="button" data-z1-save-proxy="1" class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px]">💾 儲存早鳥設定</button>
                    </div>
                  </div>
                  <div id="z1EarlyBirdEndWrap" class="${ebCfg.enabled ? '' : 'hidden'}">
                    <label class="text-[11px] font-bold text-emerald-900">早鳥截止日（介於報名起訖日之間）*</label>
                    <input id="z1EarlyBirdEnd" type="date" value="${C.escapeHtml(C.normalizeExcelDate(ebCfg.endTime) || '')}" ${ebCfg.enabled ? '' : 'disabled'} class="w-full sm:w-64 px-2.5 py-1.5 border border-emerald-400 rounded-lg bg-white mt-0.5 mono font-bold" />
                  </div>
                </div>`;
            })()}

            <div class="space-y-2.5">
              <div class="flex items-center justify-between border-b pb-2">
                <h3 class="font-black text-sm">🏷️ 分組設定</h3>
                <button type="button" id="btnZ1AddCat" class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold shrink-0">+ 新增分組</button>
              </div>

              <div id="z1CatEditorBox" class="hidden p-3 rounded-xl bg-sky-50/80 border-2 border-sky-300 space-y-2.5">
                <div class="flex items-center justify-between border-b border-sky-200 pb-1.5">
                  <div id="z1CatEditorTitle" class="font-black text-sky-950">➕ 新增分組</div>
                  <button type="button" id="btnZ1CancelCatEdit" class="text-xs text-slate-500 hover:text-slate-800 font-bold">✕ 關閉</button>
                </div>
                <input type="hidden" id="z1CatEditId" value="" />
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div class="col-span-2">
                    <label class="font-bold text-[11px]">組別名稱 <span class="text-rose-600">*</span></label>
                    <input id="z1CatName" type="text" value="" placeholder="例：50K 超馬組" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
                  </div>
                  <div id="z1CatDistWrap" class="${isLap ? 'hidden' : ''}">
                    <label class="font-bold text-[11px]">距離 (km，至小數 3 位) <span class="text-rose-600">*</span></label>
                    <input id="z1CatDist" type="number" step="0.001" min="0.001" value="" placeholder="42.195" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
                  </div>
                  <div>
                    <label class="font-bold text-[11px]">${isLap ? '比賽時長 (小時 hours)' : '限時 (小時)'} <span class="text-rose-600">*</span></label>
                    <input id="z1CatHrs" type="number" step="0.5" min="0.5" value="" placeholder="${isLap ? '12' : '8'}" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
                  </div>
                  <div>
                    <label class="font-bold text-[11px]">報名費 <span class="text-rose-600">*</span></label>
                    <input id="z1CatFee" type="number" min="0" value="" placeholder="1800" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
                  </div>
                  <div id="z1CatEarlyFeeWrap" class="${C.getEventEarlyBirdConfig(ev).enabled ? '' : 'hidden'}">
                    <label class="font-bold text-[11px]">早鳥價 <span class="text-rose-600">*</span> <span id="z1CatEarlyLockHint" class="text-amber-700"></span></label>
                    <input id="z1CatEarlyFee" type="number" min="1" value="" ${C.getEventEarlyBirdConfig(ev).enabled ? '' : 'disabled'} placeholder="必填早鳥金額" class="w-full px-2.5 py-1.5 border border-emerald-400 rounded-lg bg-white mt-0.5 mono" />
                  </div>
                  <div>
                    <label class="font-bold text-[11px]">配號前綴 <span class="text-rose-600">*</span></label>
                    <input id="z1CatPrefix" type="text" maxlength="4" value="" placeholder="A" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono uppercase" />
                  </div>
                  <div>
                    <label class="font-bold text-[11px]">起始號</label>
                    <input id="z1CatStartNum" type="text" maxlength="5" value="" placeholder="001" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
                  </div>
                  <div>
                    <label class="font-bold text-[11px]">限額</label>
                    <input id="z1CatQuota" type="number" min="1" value="" placeholder="300" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
                  </div>
                  <div class="col-span-2 sm:col-span-3 flex items-end pb-1">
                    <label class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-amber-300 cursor-pointer font-bold text-amber-950 hover:bg-amber-50">
                      <input id="z1CatW800" type="checkbox" class="accent-amber-600" />
                      <span>🏅 八百壯士組</span>
                    </label>
                  </div>
                  <div class="col-span-2 sm:col-span-4 pt-1 border-t border-indigo-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div class="p-2 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-1">
                      <div class="flex flex-wrap items-center justify-between gap-1">
                        <label class="font-bold text-[11px] text-indigo-950">🏁 本組起跑時間（24小時制）</label>
                        <div class="flex items-center gap-1.5">
                          <span id="z1CatStartModeBadge" class="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">🟢 跟隨統一時間</span>
                          <button type="button" id="btnZ1CatClrStart" class="hidden text-[10px] font-bold text-indigo-700 hover:underline">↩️ 改回統一時間</button>
                        </div>
                      </div>
                      ${C.renderDateTime24Html({ id: 'z1CatCustomStart', value: ev.raceStart || '', compact: true, borderClass: 'border-indigo-300' })}
                    </div>
                    <div class="p-2 rounded-lg bg-slate-100 border border-slate-300">
                      <label class="font-bold text-[11px] text-slate-700 block">🔒 本組關門時間（依限時自動推算）</label>
                      <input id="z1CatCutoffTime" type="text" readonly tabindex="-1" value="" placeholder="請先設定起跑時間與限時" class="w-full px-2 py-1 border border-slate-200 rounded-lg bg-slate-50 text-amber-900 font-bold mt-0.5 mono text-xs cursor-not-allowed select-all" />
                    </div>
                  </div>
                  <div class="col-span-2 sm:col-span-4 pt-1 border-t border-sky-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label class="font-bold text-[11px] text-sky-950">🗺️ 活動路線說明（選填）</label>
                      <input id="z1CatRouteDesc" type="text" value="" placeholder="例：會場起跑 → 河濱自行車道 → 折返點 → 返回終點" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
                    </div>
                    <div>
                      <label class="font-bold text-[11px] text-sky-950">🔗 軌跡圖連結 URL（選填）</label>
                      <input id="z1CatRouteUrl" type="url" value="" placeholder="https://ridewithgps.com/... 或 Google Map 連結" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
                    </div>
                  </div>
                </div>
                <div class="flex justify-end gap-2 pt-1">
                  <button type="button" id="btnZ1SaveCat" class="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black shadow">💾 儲存分組</button>
                </div>
              </div>

              <div class="space-y-1.5">
                ${cats.map((c) => {
                  const isW800 = C.isCategoryWarrior800(c);
                  const pr = C.getEffectiveCategoryPrice(ev, c);
                  const ebTag = Number(c.earlyBirdFee || 0) > 0
                    ? (pr.isEarlyBird
                      ? `<span class="ml-1 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[10px]">🐤 早鳥中 NT$${c.earlyBirdFee}</span>`
                      : `<span class="ml-1 px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600 font-bold text-[10px]">🐤 早鳥價 NT$${c.earlyBirdFee}</span>`)
                    : '';
                  const safeRouteUrl = C.sanitizeSafeUrl(c.routeUrl);
                  const cs = C.getCategorySchedule(ev, c);
                  return `
                  <div class="p-2 rounded-lg ${isW800 ? 'bg-amber-50/80 border-amber-300' : 'bg-slate-50 border-slate-200'} border flex flex-wrap items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div>
                        <b>${C.escapeHtml(c.name)}</b>
                        ${isW800 ? '<span class="ml-1 px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px]">🏅 八百壯士</span>' : ''}
                        ${ebTag}
                        ${(!isLap && Number(c.distanceKm || 0) <= 0) ? '<span class="ml-1 px-1.5 py-0.5 rounded-full bg-rose-600 text-white font-black text-[10px]">⚠️ 未設距離 (0km)</span>' : ''}
                        <span class="text-slate-600"> · ${c.distanceKm}km / ${c.timeLimitHours}H · 一般 NT$${c.fee} · 前綴 <code>${c.bibPrefix}${c.bibStartNum}</code> · 限額 ${c.quota}</span>
                      </div>
                      <div class="text-[11px] mt-0.5 flex flex-wrap items-center gap-2 mono">
                        <span class="${cs.isCustomStart ? 'px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-bold' : 'text-slate-500'}">🏁 ${cs.isCustomStart ? '獨立起跑' : '起跑'}：${C.escapeHtml(cs.startStr ? cs.startStr.slice(0, 16) : '未設')}</span>
                        ${cs.cutoffStr ? `<span class="text-amber-800 font-bold">⏰ 關門：${C.escapeHtml(cs.cutoffStr.slice(0, 16))}${cs.isCrossDayCutoff ? ' (跨日)' : ''}</span>` : ''}
                      </div>
                      ${(c.routeDesc || safeRouteUrl) ? `
                        <div class="text-[11px] text-sky-800 mt-0.5 flex flex-wrap items-center gap-1.5">
                          ${c.routeDesc ? `<span>🗺️ ${C.escapeHtml(c.routeDesc)}</span>` : ''}
                          ${safeRouteUrl ? `<a href="${C.escapeHtml(safeRouteUrl)}" target="_blank" rel="noopener noreferrer" class="underline font-bold text-sky-700 hover:text-sky-900">🔗 軌跡圖</a>` : ''}
                        </div>` : ''}
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <label class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border bg-white border-amber-300 text-[11px] font-bold text-amber-950 cursor-pointer hover:bg-amber-50">
                        <input type="checkbox" data-toggle-cat-w800="${c.catId}" ${isW800 ? 'checked' : ''} class="accent-amber-600" />
                        <span>🏅 八百壯士</span>
                      </label>
                      <button type="button" data-edit-cat="${c.catId}" class="px-2 py-0.5 rounded-lg font-bold text-[11px] border bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100">✏️ 修改</button>
                      <button type="button" data-del-cat="${c.catId}" class="text-rose-600 font-bold px-1.5">刪</button>
                    </div>
                    ${(!isLap && evStationsForSetup.length > 0) ? `<div class="w-full basis-full">${buildCatStationOrderDetailsHtml(c, evStationsForSetup, 'setup')}</div>` : ''}
                  </div>`;
                }).join('')}
              </div>
            </div>

            <!-- GPX / KML 軌跡與里程插值標點編輯器 -->
            <details id="z1SetupRouteMapDetails" ${getDetailsOpenAttr(App, `${ev.eventId}:setup:route`, false)} class="bg-slate-50 rounded-xl border border-sky-200 overflow-hidden text-xs">
              <summary class="px-3.5 py-2.5 cursor-pointer flex flex-wrap items-center justify-between gap-2 bg-sky-50/70 font-black text-sky-950">
                <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-sky-600">▶</span><span>🗺️ GPX / KML 軌跡與里程插值標點（含輔助標示點）</span></span>
                <span class="text-[11px] font-bold text-sky-700">${ev.routeConfigJson ? '✅ 已載入軌跡' : '點擊展開'}</span>
              </summary>
              <div id="z1SetupRouteEditorHost" class="p-3 border-t border-sky-200 bg-white"></div>
            </details>
          </div>
        </details>

        <!-- 摺疊區：收款金流、降組開關、簡章與自訂欄位 -->
        <details ${getDetailsOpenAttr(App, `${ev.eventId}:setup:pay`, false)} class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <summary class="px-4 py-3 cursor-pointer flex items-center justify-between gap-2 bg-slate-800 text-white font-black text-sm select-none">
            <span class="flex items-center gap-2"><span class="acc-arrow inline-block text-amber-300">▶</span><span>收款金流、降組開關、簡章與自訂欄位</span></span>
            <span class="text-[11px] font-bold text-sky-200">${payMode === 'ONLINE_PAYUNi' ? '💳 統一金流' : '🏦 銀行轉帳'}</span>
          </summary>
          <div class="p-4 space-y-4">
            <!-- 繳費方式 -->
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <label class="font-bold">💰 繳費方式</label>
                ${payLocked
                  ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 font-black text-[10px]">🔒 已鎖定（已有 ${activeRegCount} 人報名）</span>`
                  : '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">可變更</span>'}
              </div>
              <input type="hidden" id="z1PayMode" value="${payMode}" />
              <div class="grid grid-cols-2 gap-2">
                ${(C.PAYMENT_MODES || []).map((pm) => {
                  const isPayuniDisabled = pm.id === 'ONLINE_PAYUNi' && !C.PAYUNi_FEATURE_ENABLED;
                  const sel = payMode === pm.id;
                  const disabledBtn = payLocked || isPayuniDisabled;
                  const actCls = pm.id === 'ONLINE_PAYUNi' ? 'border-emerald-600 bg-emerald-50 text-emerald-950' : 'border-amber-500 bg-amber-50 text-amber-950';
                  return `
                    <button type="button" data-z1-paymode="${pm.id}" ${disabledBtn ? 'disabled' : ''} class="p-2.5 rounded-xl border-2 text-left transition ${isPayuniDisabled && !sel ? 'border-slate-200 bg-slate-100 text-slate-400 opacity-60 cursor-not-allowed' : (sel ? actCls : 'border-slate-200 bg-white text-slate-500')} ${disabledBtn ? 'cursor-not-allowed' : 'hover:shadow-sm'}">
                      <div class="font-black">${pm.short}${sel ? ' ✓' : ''}${isPayuniDisabled ? ' <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">未開通</span>' : ''}</div>
                      <div class="text-[10px] opacity-85 mt-0.5">${isPayuniDisabled ? '尚未串接金流' : C.escapeHtml(pm.desc)}</div>
                    </button>`;
                }).join('')}
              </div>
            </div>

            <div id="z1BankFieldsBox" class="p-2.5 rounded-xl bg-amber-50/70 border border-amber-300 space-y-2 ${payMode === 'ONLINE_PAYUNi' ? 'hidden' : ''}">
              <div class="font-black text-amber-950">🏦 指定匯款帳號（銀行轉帳以下四欄皆必填）*</div>
              ${(() => {
                const bi = C.getEventBankInfo(ev, App.State.globalConfig);
                const rawBi = bi.raw || { bankCode: '', bankName: '', bankAccount: '', bankAccountName: '' };
                return `
                <div class="grid grid-cols-2 gap-1.5">
                  <div>
                    <label class="text-[11px] font-bold text-amber-950">銀行代碼 <span class="text-rose-600">*</span></label>
                    <input id="z1BankCode" value="${C.escapeHtml(rawBi.bankCode)}" placeholder="例：004" class="w-full px-2 py-1.5 border border-amber-400 rounded-lg bg-white mt-0.5 mono" />
                  </div>
                  <div>
                    <label class="text-[11px] font-bold text-amber-950">銀行名稱 <span class="text-rose-600">*</span></label>
                    <input id="z1BankName" value="${C.escapeHtml(rawBi.bankName)}" placeholder="例：台灣銀行" class="w-full px-2 py-1.5 border border-amber-400 rounded-lg bg-white mt-0.5" />
                  </div>
                  <div class="col-span-2">
                    <label class="text-[11px] font-bold text-amber-950">匯款帳號 <span class="text-rose-600">*</span></label>
                    <input id="z1BankAccount" value="${C.escapeHtml(rawBi.bankAccount)}" placeholder="必填：指定匯款帳號" class="w-full px-2 py-1.5 border border-amber-400 rounded-lg bg-white mt-0.5 mono font-bold" />
                  </div>
                  <div class="col-span-2">
                    <label class="text-[11px] font-bold text-amber-950">收款戶名 <span class="text-rose-600">*</span></label>
                    <input id="z1BankAccountName" value="${C.escapeHtml(rawBi.bankAccountName)}" placeholder="必填：收款戶名" class="w-full px-2 py-1.5 border border-amber-400 rounded-lg bg-white mt-0.5" />
                  </div>
                </div>`;
              })()}
            </div>

            <div id="z1PayuniFieldsBox" class="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-300 space-y-2 ${payMode === 'ONLINE_PAYUNi' ? '' : 'hidden'}">
              ${(() => {
                const pu = C.getEventPayuniConfig(ev);
                const notifyUrl = C.getPayuniNotifyUrl(App.getPublicSiteUrl());
                const keyBadge = pu.configured
                  ? `<div class="mt-0.5 px-2 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10px] font-bold">✅ 已安全加密儲存${pu.keyMask ? `（${C.escapeHtml(pu.keyMask)}）` : ''}（留空沿用原金鑰）</div>`
                  : `<div class="mt-0.5 px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-bold">⚠️ 尚未設定金鑰（必填 32 碼 Hash Key）</div>`;
                const ivBadge = pu.configured
                  ? `<div class="mt-0.5 px-2 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10px] font-bold">✅ 已安全加密儲存${pu.ivMask ? `（${C.escapeHtml(pu.ivMask)}）` : ''}（留空沿用原金鑰）</div>`
                  : `<div class="mt-0.5 px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-bold">⚠️ 尚未設定金鑰（必填 16 碼 Hash IV）</div>`;
                return `
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <div class="font-black text-emerald-950">💳 統一金流（PAYUNi）獨立商戶設定 *</div>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${pu.isReady ? 'bg-emerald-700 text-white' : 'bg-amber-200 text-amber-950'}">${pu.isReady ? (pu.isProduction ? '🚀 正式環境就緒' : '🧪 測試環境就緒') : '⏳ 待補齊金鑰'}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <div>
                    <label class="text-[11px] font-bold text-emerald-950">商店代號（MerID）<span class="text-rose-600">*</span></label>
                    <input id="z1PayuniMerId" value="${C.escapeHtml(pu.merId)}" autocomplete="off" placeholder="例：U01234567" class="w-full px-2 py-1.5 border border-emerald-400 rounded-lg bg-white mt-0.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="text-[11px] font-bold text-emerald-950">金流環境模式 <span class="text-rose-600">*</span></label>
                    <select id="z1PayuniMode" class="w-full px-2 py-1.5 border border-emerald-400 rounded-lg bg-white mt-0.5 font-bold">
                      <option value="sandbox" ${!pu.isProduction ? 'selected' : ''}>🧪 測試環境（Sandbox）</option>
                      <option value="production" ${pu.isProduction ? 'selected' : ''}>🚀 正式收款環境（Production）</option>
                    </select>
                  </div>
                  <div class="sm:col-span-2">
                    <label class="text-[11px] font-bold text-emerald-950">Hash Key（32 碼）${pu.configured ? '' : '<span class="text-rose-600">*</span>'}</label>
                    ${keyBadge}
                    <div class="flex gap-1.5 mt-1">
                      <input id="z1PayuniHashKey" type="password" autocomplete="new-password" maxlength="32" value="" placeholder="${pu.configured ? '留空沿用原金鑰；欲更換請輸入新 32 碼' : '必填：32 碼 PAYUNi Hash Key'}" class="flex-1 px-2 py-1.5 border border-emerald-400 rounded-lg bg-white mono" />
                      <button type="button" id="btnZ1TogglePayuniKey" class="px-2.5 py-1 rounded-lg border border-emerald-400 bg-white hover:bg-emerald-100 text-emerald-900 font-bold text-[10px] shrink-0">👁️ 顯示</button>
                    </div>
                  </div>
                  <div class="sm:col-span-2">
                    <label class="text-[11px] font-bold text-emerald-950">Hash IV（16 碼）${pu.configured ? '' : '<span class="text-rose-600">*</span>'}</label>
                    ${ivBadge}
                    <div class="flex gap-1.5 mt-1">
                      <input id="z1PayuniHashIv" type="password" autocomplete="new-password" maxlength="16" value="" placeholder="${pu.configured ? '留空沿用原金鑰；欲更換請輸入新 16 碼' : '必填：16 碼 PAYUNi Hash IV'}" class="flex-1 px-2 py-1.5 border border-emerald-400 rounded-lg bg-white mono" />
                      <button type="button" id="btnZ1TogglePayuniIv" class="px-2.5 py-1 rounded-lg border border-emerald-400 bg-white hover:bg-emerald-100 text-emerald-900 font-bold text-[10px] shrink-0">👁️ 顯示</button>
                    </div>
                  </div>
                </div>
                <div class="p-2 rounded-lg bg-white/90 border border-emerald-200 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <code id="z1PayuniNotifyUrlCode" class="px-1.5 py-0.5 rounded bg-slate-100 border mono text-slate-800 break-all">${C.escapeHtml(notifyUrl)}</code>
                  <button type="button" id="btnZ1CopyNotifyUrl" data-notify-url="${C.escapeHtml(notifyUrl)}" class="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-black text-[10px] shrink-0">📋 一鍵複製 Notify URL</button>
                  <a href="https://www.payuni.com.tw/" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-sky-800 font-bold text-[10px] underline">📖 PAYUNi 後台</a>
                </div>`;
              })()}
            </div>

            <!-- 雙軌降組開關 -->
            ${(() => {
              const dgCfg = C.getEventDowngradeConfig(ev);
              const anyOn = dgCfg.allowPreRaceDowngrade || dgCfg.allowLateDowngrade;
              const statusTxt = dgCfg.allowPreRaceDowngrade && dgCfg.allowLateDowngrade
                ? '🟢 雙軌全開放'
                : (dgCfg.allowPreRaceDowngrade ? '🟢 僅開賽前降組' : (dgCfg.allowLateDowngrade ? '🟡 僅開賽中／逾期降組' : '未開放'));
              return `
                <div class="p-2.5 rounded-xl bg-purple-50 border border-purple-300 space-y-2">
                  <div class="flex flex-wrap items-center justify-between gap-1">
                    <div class="font-black text-purple-950">⬇️ 雙軌自助降組設定</div>
                    <span id="z1DowngradeStatusBadge" class="px-2 py-0.5 rounded-full text-[10px] font-black ${anyOn ? 'bg-purple-700 text-white' : 'bg-slate-200 text-slate-600'}">${statusTxt}</span>
                  </div>
                  <div class="space-y-1.5 pl-0.5">
                    <label class="flex items-start gap-1.5 font-bold text-purple-950 cursor-pointer">
                      <input id="z1AllowPreRaceDowngrade" type="checkbox" ${dgCfg.allowPreRaceDowngrade ? 'checked' : ''} class="accent-emerald-600 mt-0.5" />
                      <span>🟢 開放「賽前降組（期限內）」<span class="text-[11px] font-normal text-purple-800">（納入新組別計名次）</span></span>
                    </label>
                    <div id="z1DowngradeDeadlineWrap" class="${dgCfg.allowPreRaceDowngrade ? '' : 'hidden'} flex flex-wrap items-center gap-2 pl-5">
                      <label class="text-[11px] font-bold text-purple-900">賽前截止天數（活動日前 N 天）：</label>
                      <input id="z1DowngradeDeadlineDays" type="number" min="0" max="90" value="${dgCfg.downgradeDeadlineDays}" class="w-20 px-2 py-1 border border-purple-400 rounded-lg bg-white mono font-black text-center" />
                      <span class="text-[11px] text-purple-800">天</span>
                    </div>
                    <label class="flex items-start gap-1.5 font-bold text-purple-950 cursor-pointer">
                      <input id="z1AllowLateDowngrade" type="checkbox" ${dgCfg.allowLateDowngrade ? 'checked' : ''} class="accent-amber-600 mt-0.5" />
                      <span>🟡 開放「規定時間後降組（含賽中臨時降組）」<span class="text-[11px] font-normal text-purple-800">（不計名次，核發鼓勵證書）</span></span>
                    </label>
                  </div>
                </div>`;
            })()}

            <!-- 簡章編輯器 -->
            <div class="space-y-1.5 pt-2 border-t">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label class="font-bold">📜 活動簡章內容</label>
                <button type="button" id="btnZ1ApplyBrochureTemplate" class="px-2.5 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-300 text-sky-900 font-black text-[11px] transition">📄 套用通用簡章範例</button>
              </div>
              <div class="rounded-xl border border-slate-300 overflow-hidden bg-white">
                <div id="z1BrochureToolbar" class="flex flex-wrap items-center gap-1 p-1.5 bg-slate-100 border-b border-slate-200 text-[11px]">
                  <select id="z1RtSize" title="字級大小" class="px-1.5 py-1 border rounded bg-white font-bold text-slate-700">
                    <option value="">字級</option>
                    <option value="2">小字</option>
                    <option value="3">標準</option>
                    <option value="4">較大</option>
                    <option value="5">大標題</option>
                    <option value="6">特大</option>
                  </select>
                  <button type="button" data-rt-cmd="bold" title="粗體" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 font-black">B</button>
                  <button type="button" data-rt-cmd="underline" title="底線" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 underline font-bold">U</button>
                  <button type="button" data-rt-cmd="italic" title="斜體" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 italic font-bold">I</button>
                  <span class="w-px h-4 bg-slate-300 mx-0.5"></span>
                  <button type="button" data-rt-color="#0f172a" title="黑色文字" class="w-5 h-5 rounded-full border border-slate-400" style="background:#0f172a;"></button>
                  <button type="button" data-rt-color="#dc2626" title="紅色強調" class="w-5 h-5 rounded-full border border-slate-400" style="background:#dc2626;"></button>
                  <button type="button" data-rt-color="#2563eb" title="藍色強調" class="w-5 h-5 rounded-full border border-slate-400" style="background:#2563eb;"></button>
                  <button type="button" data-rt-color="#15803d" title="綠色強調" class="w-5 h-5 rounded-full border border-slate-400" style="background:#15803d;"></button>
                  <button type="button" data-rt-color="#d97706" title="橘金強調" class="w-5 h-5 rounded-full border border-slate-400" style="background:#d97706;"></button>
                  <label title="自訂文字顏色" class="inline-flex items-center px-1.5 py-0.5 rounded bg-white border cursor-pointer hover:bg-slate-200">
                    <span>🎨</span>
                    <input id="z1RtColorPicker" type="color" value="#dc2626" class="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer ml-0.5" />
                  </label>
                  <span class="w-px h-4 bg-slate-300 mx-0.5"></span>
                  <button type="button" data-rt-cmd="insertUnorderedList" title="項目符號條列" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 font-bold">• 條列</button>
                  <button type="button" data-rt-cmd="insertOrderedList" title="編號條列" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 font-bold">1. 編號</button>
                  <button type="button" data-rt-cmd="removeFormat" title="清除格式" class="px-2 py-1 rounded bg-white border hover:bg-rose-50 text-slate-600 font-bold ml-auto">清除格式</button>
                </div>
                <div id="z1BrochureEditor" contenteditable="true" data-placeholder="請輸入活動簡章內容（留空則前台不顯示）…" class="brochure-rich min-h-[120px] max-h-[280px] overflow-y-auto p-3 text-xs leading-relaxed text-slate-800 focus:outline-none">${C.renderBrochureHtml(ev.brochureText)}</div>
              </div>
            </div>

            <button type="button" data-z1-save-proxy="1" class="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black">💾 儲存金流、降組與簡章設定</button>

            <!-- 加購服務 -->
            <div class="pt-3 border-t space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="font-black text-sm">🛍️ 加購服務</h3>
                <div class="flex gap-1.5 shrink-0">
                  <button type="button" id="btnZ1ResetTurAddons" class="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-[11px]">↺ 預設 3 項</button>
                  <button type="button" id="btnZ1AddAddon" class="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold">+ 新增</button>
                </div>
              </div>
              <div class="space-y-1.5">
                ${(schema.addons || []).map((a, idx) => {
                  const isOn = a.enabled !== false;
                  return `
                  <div class="p-2 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${isOn ? 'bg-slate-50 border-slate-200' : 'bg-slate-100/70 border-slate-200 opacity-65'}">
                    <label class="inline-flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" data-toggle-addon="${idx}" ${isOn ? 'checked' : ''} class="accent-amber-600" />
                      <span class="${isOn ? '' : 'line-through text-slate-500'}"><b>${C.escapeHtml(a.name)}</b> +NT$${Number(a.price || 0).toLocaleString()}</span>
                    </label>
                    <div class="flex items-center gap-1.5">
                      <button type="button" data-edit-addon="${idx}" class="px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-amber-50 text-slate-700 font-bold text-[11px]">✏️ 修改</button>
                      <button type="button" data-del-addon="${idx}" class="text-rose-600 font-bold px-1.5">刪</button>
                    </div>
                  </div>`;
                }).join('') || '<div class="text-slate-400 text-center py-2">尚無加購項目</div>'}
              </div>
            </div>

            <!-- 報名表欄位順序與自訂欄位 -->
            <div class="pt-3 border-t space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="font-black text-sm text-indigo-950">↕️ 報名表欄位順序與自訂欄位</h3>
                <button type="button" id="btnZ1ResetFieldOrder" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] shrink-0">↺ 重設順序</button>
              </div>
              <div class="space-y-1.5">
                <div class="p-2 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                  <div><b>報名組別</b> <span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">必填</span></div>
                  <span class="text-[10px] text-slate-400 font-bold">固定首位</span>
                </div>
                ${(() => {
                  const orderedFields = C.getEffectiveRegFieldOrder(schema);
                  return orderedFields.map((item, idx) => {
                    const typeObj = item.isCustom ? (C.CUSTOM_FIELD_TYPES || []).find((t) => t.id === item.cfDef?.type) : null;
                    return `
                      <div class="p-2 rounded-lg border flex items-center justify-between gap-2 ${item.isCustom ? 'bg-indigo-50/70 border-indigo-200' : 'bg-white border-slate-200'}">
                        <div class="min-w-0">
                          <div class="font-bold text-slate-900">
                            ${C.escapeHtml(item.label)}
                            ${item.isCustom
                              ? `<span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">自訂 · ${C.escapeHtml(typeObj ? typeObj.label : item.cfDef?.type)}</span>`
                              : '<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">預設</span>'}
                            ${item.required
                              ? '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">必填</span>'
                              : '<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px]">選填</span>'}
                          </div>
                          ${item.isCustom && Array.isArray(item.cfDef?.options) && item.cfDef.options.length ? `<div class="text-[10px] text-slate-500 truncate mt-0.5">選項：${C.escapeHtml(item.cfDef.options.join(' / '))}</div>` : ''}
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                          <button type="button" data-move-reg-field="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded bg-white border hover:bg-slate-100 disabled:opacity-35" title="上移">↑</button>
                          <button type="button" data-move-reg-field="${idx}" data-dir="1" ${idx === orderedFields.length - 1 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded bg-white border hover:bg-slate-100 disabled:opacity-35" title="下移">↓</button>
                          ${item.isCustom ? `
                            <button type="button" data-toggle-req-cf="${item.cfIndex}" class="px-1.5 py-0.5 rounded bg-white border hover:bg-amber-50 text-[10px] font-bold">${item.required ? '改選填' : '改必填'}</button>
                            <button type="button" data-del-cf="${item.cfIndex}" class="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 font-bold">刪</button>
                          ` : ''}
                        </div>
                      </div>`;
                  }).join('');
                })()}
              </div>
              <div class="pt-2 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h4 class="font-black text-xs text-indigo-950">📝 新增自訂欄位</h4>
                  <div class="flex flex-wrap gap-1.5">
                    ${(C.CUSTOM_FIELD_PRESETS || []).map((pr, idx) => `
                      <button type="button" data-preset-cf="${idx}" class="px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-[11px] border border-indigo-200">+ ${C.escapeHtml(pr.label)}</button>
                    `).join('')}
                  </div>
                </div>
                <div class="p-3 rounded-xl bg-slate-50 border space-y-2">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label class="font-bold text-[11px]">欄位名稱 *</label>
                      <input id="z1CfLabel" type="text" placeholder="例：紀念衣尺寸" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
                    </div>
                    <div>
                      <label class="font-bold text-[11px]">類型</label>
                      <select id="z1CfType" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5">
                        ${(C.CUSTOM_FIELD_TYPES || []).map((t) => `<option value="${t.id}">${C.escapeHtml(t.label)}</option>`).join('')}
                      </select>
                    </div>
                  </div>
                  <div id="z1CfOptionsRow" class="hidden">
                    <label class="font-bold text-[11px]">選項（逗號分隔）*</label>
                    <input id="z1CfOptions" type="text" placeholder="S, M, L, XL" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                    <div class="sm:col-span-2">
                      <label class="font-bold text-[11px]">提示文字</label>
                      <input id="z1CfPlaceholder" type="text" placeholder="選填" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
                    </div>
                    <label class="flex items-center gap-1.5 py-1.5 font-bold cursor-pointer">
                      <input id="z1CfReq" type="checkbox" /> 必填
                    </label>
                  </div>
                  <div class="flex gap-2">
                    <button type="button" id="btnZ1AddCustomField" class="flex-1 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black">+ 加入欄位</button>
                    <button type="button" id="btnZ1SaveCustomFields" class="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow">💾 儲存自訂欄位</button>
                  </div>
                </div>
              </div>
            </div>

            <!-- 刪除活動管制區（收合） -->
            ${(() => {
              const delElig = C.evaluateEventDeleteEligibility(ev, {
                participants: App.State.participants,
                timingLogs: App.State.timingLogs,
                user: App.State.currentUser
              });
              if (!delElig.isOwnerOrSuper) return '';
              return `
                <details ${getDetailsOpenAttr(App, `${ev.eventId}:setup:delete`, false)} class="rounded-xl border ${delElig.canDelete ? 'border-rose-300 bg-rose-50/40' : 'border-amber-300 bg-amber-50/40'} overflow-hidden">
                  <summary class="px-3.5 py-2 cursor-pointer flex items-center justify-between font-black ${delElig.canDelete ? 'text-rose-800' : 'text-amber-900'}">
                    <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block">▶</span><span>🗑️ 刪除活動管制區</span></span>
                    <span class="text-[11px]">${delElig.activeCount ? `有效 ${delElig.activeCount} 人` : '無人報名'}</span>
                  </summary>
                  <div class="p-3 border-t bg-white flex flex-wrap items-center justify-between gap-2">
                    <div class="text-[11px] text-slate-600">承辦：${C.escapeHtml(ev.ownerUsername || '-')} ｜ 有效報名 ${delElig.activeCount} 人 ｜ 計時 ${delElig.timingLogCount} 筆</div>
                    <div class="flex flex-wrap items-center gap-2">
                      ${!delElig.canDelete && delElig.activeCount > 0 ? '<button type="button" id="btnZ1DelEvGoRecon" class="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950 font-black">📋 前往名單頁</button>' : ''}
                      <button type="button" id="btnZ1DeleteEvent" class="px-3.5 py-1.5 rounded-lg font-black shadow-sm ${delElig.canDelete ? 'bg-rose-600 hover:bg-rose-500 text-white' : 'bg-amber-500 hover:bg-rose-600 text-slate-950 hover:text-white'}">${delElig.canDelete ? '🗑️ 永久刪除此活動' : '⚠️ 警示／依權責刪除此活動'}</button>
                    </div>
                  </div>
                </details>`;
            })()}
          </div>
        </details>

        <!-- 摺疊區：賽前注意事項（單一編輯入口，同步顯示於前台公開名單公告） -->
        <details ${getDetailsOpenAttr(App, `${ev.eventId}:setup:notice`, false)} class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <summary class="px-4 py-3 cursor-pointer flex items-center justify-between gap-2 bg-slate-800 text-white font-black text-sm select-none">
            <span class="flex items-center gap-2"><span class="acc-arrow inline-block text-amber-300">▶</span><span>賽前注意事項</span></span>
            <span class="text-[11px] font-bold text-sky-200">${String(schema.preRaceNotice || '').trim() ? '✅ 已自訂' : '預設精簡版'}</span>
          </summary>
          <div class="p-4 space-y-2.5">
            <textarea id="z1PreRaceNotice" rows="5" placeholder="建議精簡於 100 字內（僅列開跑、報到、環保與安全）" class="w-full p-3 border rounded-xl text-xs leading-relaxed bg-slate-50 focus:bg-white">${C.escapeHtml(schema.preRaceNotice || '')}</textarea>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <button type="button" id="btnZ1ApplyDefaultPreNotice" class="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-bold text-xs">📄 套用預設注意事項範本</button>
              <button type="button" id="btnZ1SavePreRaceNotice" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black shadow-sm">💾 儲存賽前注意事項</button>
            </div>
          </div>
        </details>
      </div>`;

    $$('[data-z1-save-proxy]').forEach((b) => {
      b.onclick = () => $('#btnZ1SaveEvent')?.click();
    });
    if ($('#btnZ1ApplyDefaultPreNotice')) {
      $('#btnZ1ApplyDefaultPreNotice').onclick = () => {
        const ta = $('#z1PreRaceNotice');
        if (!ta) return;
        ta.value = '1.開跑前30分鐘完成報到（Android自助寫卡，iPhone至櫃檯）。\n2.響應環保，請自備環保杯。\n3.注意賽道安全，若棄賽請於選手專區回報或通知志工。';
        App.toast('📄 已套用精簡版預設注意事項範本（請按儲存生效）', 'info');
      };
    }
    if ($('#btnZ1SavePreRaceNotice')) {
      $('#btnZ1SavePreRaceNotice').onclick = async () => {
        const curSchema = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
        curSchema.preRaceNotice = String($('#z1PreRaceNotice')?.value || '').trim();
        ev.formSchemaJson = JSON.stringify(curSchema);
        const saveRes = await App.saveEventSecurely(ev, {});
        if (!saveRes || !saveRes.ok) return App.toast(saveRes?.error || '儲存賽前注意事項失敗', 'error');
        App.toast('✅ 賽前注意事項已儲存（同步套用於前台公開名單）', 'success');
      };
    }

    if ($('#btnZ1DeleteEvent')) {
      $('#btnZ1DeleteEvent').onclick = () => openDeleteEventModal(App, ev);
    }
    bindPersistentDetails(App, box);
    if (prevScrollY > 0 && typeof window !== 'undefined') {
      requestAnimationFrame(() => window.scrollTo(0, prevScrollY));
    }
    const routeDetailsEl = $('#z1SetupRouteMapDetails');
    const routeHostEl = $('#z1SetupRouteEditorHost');
    if (routeDetailsEl && routeHostEl) {
      let mounted = false;
      const mountRouteIfOpen = async () => {
        if (routeDetailsEl.open && !mounted) {
          mounted = true;
          if (!global.TurMap?.mountAdminRouteEditor) {
            routeHostEl.innerHTML = '<div class="p-4 text-center text-xs text-sky-700 font-bold">🗺️ 正在按需載入賽道地圖引擎…</div>';
            const ok = await C.ensureAppModule('map');
            if (!ok || !global.TurMap?.mountAdminRouteEditor) {
              mounted = false;
              routeHostEl.innerHTML = '<div class="p-4 text-center text-xs text-rose-700 font-bold">⚠️ 地圖模組載入失敗，請確認網路後重新展開。</div>';
              return;
            }
          }
          global.TurMap.mountAdminRouteEditor(App, ev, routeHostEl, () => {
            renderZ1StageGateBar(App, ev);
          });
        }
      };
      routeDetailsEl.addEventListener('toggle', mountRouteIfOpen);
      if (routeDetailsEl.open) mountRouteIfOpen();
    }
    if ($('#btnZ1DelEvGoRecon')) {
      $('#btnZ1DelEvGoRecon').onclick = () => enterZ1EventDetail(App, ev.eventId, 'recon');
    }

    if ($('#z1EarlyBirdEnabled')) {
      $('#z1EarlyBirdEnabled').onchange = (e) => {
        const on = e.target.checked;
        if ($('#z1EarlyBirdEndWrap')) $('#z1EarlyBirdEndWrap').classList.toggle('hidden', !on);
        if ($('#z1EarlyBirdEnd')) $('#z1EarlyBirdEnd').disabled = !on;
        if ($('#z1CatEarlyFeeWrap')) $('#z1CatEarlyFeeWrap').classList.toggle('hidden', !on);
        if ($('#z1CatEarlyFee')) $('#z1CatEarlyFee').disabled = !on;
      };
    }
    const syncDowngradeUi = () => {
      const preOn = Boolean($('#z1AllowPreRaceDowngrade')?.checked);
      const lateOn = Boolean($('#z1AllowLateDowngrade')?.checked);
      if ($('#z1DowngradeDeadlineWrap')) $('#z1DowngradeDeadlineWrap').classList.toggle('hidden', !preOn);
      const b = $('#z1DowngradeStatusBadge');
      if (b) {
        const anyOn = preOn || lateOn;
        b.className = `px-2 py-0.5 rounded-full text-[10px] font-black ${anyOn ? 'bg-purple-700 text-white' : 'bg-slate-200 text-slate-600'}`;
        b.textContent = preOn && lateOn ? '🟢 雙軌全開放' : (preOn ? '🟢 僅開賽前降組' : (lateOn ? '🟡 僅開賽中／逾期降組' : '未開放'));
      }
    };
    if ($('#z1AllowPreRaceDowngrade')) $('#z1AllowPreRaceDowngrade').onchange = syncDowngradeUi;
    if ($('#z1AllowLateDowngrade')) $('#z1AllowLateDowngrade').onchange = syncDowngradeUi;

    C.attachSmartEventNameTranslator($('#z1NameZh'), $('#z1NameEn'), {
      statusEl: $('#z1NameEnHint'),
      localBtn: $('#btnZ1LocalEn'),
      cloudBtn: $('#btnZ1CloudEn'),
      getCloudCfg: () => ({ gasUrl: App.State.gasUrl, syncMode: App.State.syncMode })
    });
    $$('[data-z1-racetype]').forEach((b) => {
      b.onclick = () => {
        ev.raceType = b.dataset.z1Racetype;
        if (ev.raceType === 'lap_timed' && !Number(ev.lapDistanceKm)) ev.lapDistanceKm = 1.0;
        if (ev.raceType === 'distance') {
          ev.lapDistanceKm = 0;
          const zeroDistCats = App.State.categories.filter((c) => c.eventId === ev.eventId && Number(c.distanceKm || 0) <= 0);
          if (zeroDistCats.length) {
            App.toast(`⚠️ 已切換為距離賽：${zeroDistCats.map((c) => c.name).join('、')} 目前距離為 0 km，請點「✏️ 修改」補填正確公里數，避免影響降組與成績計算！`, 'warn');
          }
        }
        renderZ1Setup(App, ev);
      };
    });
    $$('[data-z1-paymode]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.z1Paymode === 'ONLINE_PAYUNi' && !C.PAYUNi_FEATURE_ENABLED) {
          return App.toast('🔒 目前尚未開通線上金流，一律預設使用「實體銀行轉帳（核對末五碼）」', 'warn');
        }
        if (payLocked) return App.toast('🔒 本活動已有選手報名，金流模式已鎖定至報名結束，不可中途切換！', 'warn');
        const nextMode = b.dataset.z1Paymode === 'ONLINE_PAYUNi' ? 'ONLINE_PAYUNi' : 'MANUAL_ATM';
        const isPayuniNext = nextMode === 'ONLINE_PAYUNi';
        if ($('#z1PayMode')) $('#z1PayMode').value = nextMode;
        if ($('#z1BankFieldsBox')) $('#z1BankFieldsBox').classList.toggle('hidden', isPayuniNext);
        if ($('#z1PayuniFieldsBox')) $('#z1PayuniFieldsBox').classList.toggle('hidden', !isPayuniNext);
        $$('[data-z1-paymode]').forEach((btn) => {
          const id = btn.dataset.z1Paymode;
          const active = id === nextMode;
          const actCls = id === 'ONLINE_PAYUNi'
            ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
            : 'border-amber-500 bg-amber-50 text-amber-950';
          btn.className = `p-2.5 rounded-xl border-2 text-left transition ${active ? actCls : 'border-slate-200 bg-white text-slate-500'} hover:shadow-sm`;
        });
        App.toast(
          isPayuniNext
            ? '💳 已切換為統一金流（PAYUNi），請填寫商店代號與金鑰後點擊下方「💾 儲存設定」'
            : '🏦 已切換為銀行轉帳模式，請確認匯款帳號後點擊下方「💾 儲存設定」',
          'info'
        );
      };
    });
    const bindPayuniSecretToggle = (btnSel, inpSel) => {
      const btn = $(btnSel);
      const inp = $(inpSel);
      if (!btn || !inp) return;
      btn.onclick = () => {
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.textContent = show ? '🙈 隱藏' : '👁️ 顯示';
      };
    };
    bindPayuniSecretToggle('#btnZ1TogglePayuniKey', '#z1PayuniHashKey');
    bindPayuniSecretToggle('#btnZ1TogglePayuniIv', '#z1PayuniHashIv');
    if ($('#btnZ1CopyNotifyUrl')) {
      $('#btnZ1CopyNotifyUrl').onclick = async () => {
        const url = $('#btnZ1CopyNotifyUrl').dataset.notifyUrl || C.getPayuniNotifyUrl(App.getPublicSiteUrl());
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(url);
            return App.toast(`📋 已複製 Notify URL：${url}`, 'success');
          }
        } catch (_) {}
        try {
          const ta = document.createElement('textarea');
          ta.value = url;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          App.toast(`📋 已複製 Notify URL：${url}`, 'success');
        } catch (_) {
          App.toast(`請手動複製 Notify URL：${url}`, 'info');
        }
      };
    }
    const syncZ1BannerPreview = () => {
      const vis = $('#z1BannerPreviewVisual');
      if (vis) {
        vis.innerHTML = renderZ1BannerLayers2x1Html(ev.bannerUrl, ev.nameZh);
      } else if ($('#z1BannerPreview')) {
        $('#z1BannerPreview').setAttribute('style', C.getBannerStyle(ev.bannerUrl));
      }
      if ($('#z1BannerUrlInput')) {
        $('#z1BannerUrlInput').value = /^https?:\/\//i.test(String(ev.bannerUrl || '')) ? ev.bannerUrl : '';
      }
    };
    const launchBannerCropperWithSrc = (rawSrc) => {
      openBannerCropperModal(App, rawSrc, {
        onApply: (res) => {
          if (!res || !res.dataUrl) return;
          ev.bannerUrl = res.dataUrl;
          syncZ1BannerPreview();
          $$('[data-pick-banner]').forEach((x) => x.classList.remove('ring-2', 'ring-amber-400'));
          App.toast(`✅ 已套用 2:1 橫幅（${res.width}×${res.height}・${res.dataUrl.length.toLocaleString()} 字元），請按下方「💾 儲存設定」寫入雲端`, 'success');
        },
        onPickAnother: () => {
          const inp = $('#z1BannerUpload');
          if (inp) { inp.value = ''; inp.click(); }
        }
      });
    };
    $$('[data-pick-banner]').forEach((b) => {
      b.onclick = () => {
        ev.bannerUrl = b.dataset.pickBanner;
        syncZ1BannerPreview();
        $$('[data-pick-banner]').forEach((x) => x.classList.remove('ring-2', 'ring-amber-400'));
        b.classList.add('ring-2', 'ring-amber-400');
      };
    });
    $('#z1BannerUpload').onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (f.size > 10 * 1024 * 1024) return App.toast('橫幅原圖上限為 10MB！', 'error');
      const reader = new FileReader();
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        if (!rawDataUrl) return;
        _z1RawBannerCache.set(ev.eventId, rawDataUrl);
        launchBannerCropperWithSrc(rawDataUrl);
      };
      reader.readAsDataURL(f);
    };
    if ($('#btnZ1BannerRecrop')) {
      $('#btnZ1BannerRecrop').onclick = () => {
        const cachedRaw = _z1RawBannerCache.get(ev.eventId);
        if (cachedRaw) return launchBannerCropperWithSrc(cachedRaw);
        const curUrl = String(ev.bannerUrl || '').trim();
        if (curUrl.startsWith('data:image/')) return launchBannerCropperWithSrc(curUrl);
        const inp = $('#z1BannerUpload');
        if (inp) { inp.value = ''; inp.click(); }
      };
    }
    if ($('#btnZ1BannerRemove')) {
      $('#btnZ1BannerRemove').onclick = () => {
        _z1RawBannerCache.delete(ev.eventId);
        ev.bannerUrl = ev.raceType === 'lap_timed' ? 'photo-stadium' : 'photo-road';
        syncZ1BannerPreview();
        $$('[data-pick-banner]').forEach((x) => x.classList.toggle('ring-2', x.dataset.pickBanner === ev.bannerUrl));
        $$('[data-pick-banner]').forEach((x) => x.classList.toggle('ring-amber-400', x.dataset.pickBanner === ev.bannerUrl));
        App.toast('🗑️ 已移除自訂橫幅並回復預設實景，請按「💾 儲存設定」生效', 'info');
      };
    }
    if ($('#btnZ1ApplyBannerUrl')) {
      $('#btnZ1ApplyBannerUrl').onclick = () => {
        const rawUrl = String($('#z1BannerUrlInput')?.value || '').trim();
        if (!rawUrl) return App.toast('請輸入外部圖片網址（https:// 開頭）', 'warn');
        const safe = C.sanitizeSafeUrl(rawUrl);
        if (!safe) return App.toast('⚠️ 網址格式不正確，須為 https:// 或 http:// 開頭', 'error');
        _z1RawBannerCache.delete(ev.eventId);
        ev.bannerUrl = safe;
        syncZ1BannerPreview();
        $$('[data-pick-banner]').forEach((x) => x.classList.remove('ring-2', 'ring-amber-400'));
        App.toast('🌐 已套用外部圖片網址預覽，請按「💾 儲存設定」寫入雲端', 'success');
      };
    }
    $('#btnZ1SaveEvent').onclick = async () => {
      const bibLock = C.getEventBibConfirmInfo(ev);
      if (bibLock.confirmed && ev.status !== 'finished') {
        return App.toast('🔒 本場已完成最終配號鎖定，如需修改設定請先於「名單對帳」點擊「🔓 臨時解鎖補登」', 'error');
      }
      const rs = ($('#z1RaceStart')?.value || '').trim();
      if (rs && !/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/.test(rs)) {
        return App.toast('起跑時間格式須為 YYYY-MM-DD HH:mm:ss', 'error');
      }
      const regStartRaw = ($('#z1RegStart')?.value || '').trim();
      const regEndRaw = ($('#z1RegEnd')?.value || '').trim();
      const ebOn = Boolean($('#z1EarlyBirdEnabled')?.checked);
      const ebEndRaw = ebOn ? ($('#z1EarlyBirdEnd')?.value || '').trim() : '';
      const chain = C.validateEventDateChain({
        regStart: regStartRaw, regEnd: regEndRaw, raceStart: rs,
        earlyBirdEnabled: ebOn, earlyBirdEnd: ebEndRaw
      });
      if (!chain.ok) return App.toast(`🔒 時間鏈防呆：${chain.reason}`, 'error');

      const curPayMode = $('#z1PayMode')?.value === 'ONLINE_PAYUNi' ? 'ONLINE_PAYUNi' : 'MANUAL_ATM';
      const bankCode = ($('#z1BankCode')?.value || '').trim();
      const bankName = ($('#z1BankName')?.value || '').trim();
      const bankAccount = ($('#z1BankAccount')?.value || '').trim();
      const bankAccountName = ($('#z1BankAccountName')?.value || '').trim();
      const payuniMerId = ($('#z1PayuniMerId')?.value || '').trim();
      const payuniMode = ($('#z1PayuniMode')?.value || 'sandbox').trim() === 'production' ? 'production' : 'sandbox';
      const payuniHashKey = ($('#z1PayuniHashKey')?.value || '').trim();
      const payuniHashIv = ($('#z1PayuniHashIv')?.value || '').trim();
      const existingPayuniCfg = C.getEventPayuniConfig(ev);

      if (curPayMode === 'MANUAL_ATM') {
        if (!bankCode) { $('#z1BankCode')?.focus(); return App.toast('🏦 銀行轉帳模式必填「銀行代碼」', 'error'); }
        if (!bankName) { $('#z1BankName')?.focus(); return App.toast('🏦 銀行轉帳模式必填「銀行名稱」', 'error'); }
        if (!bankAccount) { $('#z1BankAccount')?.focus(); return App.toast('🏦 銀行轉帳模式必填「匯款帳號」', 'error'); }
        if (!bankAccountName) { $('#z1BankAccountName')?.focus(); return App.toast('🏦 銀行轉帳模式必填「收款戶名」', 'error'); }
      } else {
        if (!payuniMerId) { $('#z1PayuniMerId')?.focus(); return App.toast('💳 統一金流模式必填「商店代號 (MerID)」', 'error'); }
        if (!existingPayuniCfg.configured && (!payuniHashKey || !payuniHashIv)) {
          if (!payuniHashKey) $('#z1PayuniHashKey')?.focus();
          else $('#z1PayuniHashIv')?.focus();
          return App.toast('💳 首次設定統一金流須填妥「Hash Key（32 碼）」與「Hash IV（16 碼）」', 'error');
        }
        if (payuniHashKey && payuniHashKey.length !== 32) {
          $('#z1PayuniHashKey')?.focus();
          return App.toast(`💳 PAYUNi Hash Key 須為 32 碼（目前 ${payuniHashKey.length} 碼）`, 'error');
        }
        if (payuniHashIv && payuniHashIv.length !== 16) {
          $('#z1PayuniHashIv')?.focus();
          return App.toast(`💳 PAYUNi Hash IV 須為 16 碼（目前 ${payuniHashIv.length} 碼）`, 'error');
        }
      }

      const ebEndNorm = ebOn ? C.normalizeEarlyBirdEnd(ebEndRaw) : '';
      schema.paymentMode = curPayMode;
      schema.earlyBirdEnabled = ebOn;
      schema.earlyBirdEnd = ebEndNorm;
      const allowPreDg = Boolean($('#z1AllowPreRaceDowngrade')?.checked);
      const allowLateDg = Boolean($('#z1AllowLateDowngrade')?.checked);
      schema.allowPreRaceDowngrade = allowPreDg;
      schema.allowLateDowngrade = allowLateDg;
      schema.allowDowngradeAfterPaid = Boolean(allowPreDg || allowLateDg);
      const rawDgDays = Number($('#z1DowngradeDeadlineDays')?.value);
      schema.downgradeDeadlineDays = (!isNaN(rawDgDays) && rawDgDays >= 0) ? Math.min(90, Math.round(rawDgDays)) : 5;
      schema.bankInfo = {
        bankCode,
        bankName,
        bankAccount,
        bankAccountName
      };
      if ($('#z1PreRaceNotice')) {
        schema.preRaceNotice = String($('#z1PreRaceNotice').value || '').trim();
      }
      ev.formSchemaJson = JSON.stringify(schema);
      ev.payuniMerId = payuniMerId;
      ev.payuniMode = payuniMode;
      ev.nameZh = $('#z1NameZh').value.trim() || ev.nameZh;
      ev.nameEn = $('#z1NameEn').value.trim() || C.zhToEnEventName(ev.nameZh);
      ev.raceType = $('#z1RaceType').value;
      let nextStatus = $('#z1Status').value;
      const todayForReopen = C.getTodayDateStr();
      if (
        nextStatus === 'closed' &&
        !C.isEventBibConfirmed(ev) &&
        chain.regEnd &&
        todayForReopen <= chain.regEnd
      ) {
        if (confirm(`📢 偵測到報名截止日為 ${chain.regEnd} 且配號未鎖定，但活動狀態仍為「closed（停止報名）」。\n\n是否一併將狀態切換為「open（開放報名中）」，讓前台立即恢復接收報名？`)) {
          nextStatus = 'open';
        }
      }
      ev.status = nextStatus;
      ev.regStart = `${chain.regStart} 00:00:00`;
      ev.regEnd = `${chain.regEnd} 23:59:59`;
      ev.raceStart = rs.length === 10 ? `${rs} 05:00:00` : rs;
      ev.lapDistanceKm = Number($('#z1LapDist').value || 0);
      const effQ = C.getEffectiveEventQuota ? C.getEffectiveEventQuota(ev, App.State.categories) : { hasCategoryQuotas: false, catSum: 0 };
      ev.maxQuota = effQ.hasCategoryQuotas ? effQ.catSum : Number($('#z1MaxQuota').value || 0);
      ev.organizerZh = $('#z1OrgZh').value.trim();
      if (App.State.currentUser?.role === 'super_admin' && $('#z1OwnerUser')?.value) {
        ev.ownerUsername = $('#z1OwnerUser').value.trim();
      }
      const edEl = $('#z1BrochureEditor');
      const rawBrochureHtml = edEl ? edEl.innerHTML : '';
      const hasVisibleText = edEl ? Boolean((edEl.textContent || '').trim()) : false;
      ev.brochureText = hasVisibleText ? C.sanitizeBrochureHtml(rawBrochureHtml) : '';
      const certCfg = C.parseJsonSafe(ev.certConfigJson, C.defaultCertConfig());
      certCfg.raceDirectorName = ($('#z1Director')?.value || '').trim();
      ev.certConfigJson = JSON.stringify(certCfg);

      const saveRes = await App.saveEventSecurely(ev, { hashKey: payuniHashKey, hashIv: payuniHashIv });
      if (!saveRes || !saveRes.ok) {
        return App.toast(saveRes?.error || '儲存活動設定失敗', 'error');
      }
      if ($('#z1PayuniHashKey')) $('#z1PayuniHashKey').value = '';
      if ($('#z1PayuniHashIv')) $('#z1PayuniHashIv').value = '';
      App.renderAll();
      App.toast(
        curPayMode === 'ONLINE_PAYUNi'
          ? `✅ 活動設定與統一金流（MerID：${payuniMerId}・${payuniMode === 'production' ? '正式環境' : '測試環境'}）已安全儲存`
          : '✅ 活動時間鏈、匯款帳號、早鳥時段與設定已儲存',
        'success'
      );
    };
    // 綁定「套用通用簡章範例」按鈕與富文本簡章編輯器工具列
    const rtEd = $('#z1BrochureEditor');
    if ($('#btnZ1ApplyBrochureTemplate') && rtEd) {
      $('#btnZ1ApplyBrochureTemplate').onclick = () => {
        const hasExisting = Boolean((rtEd.textContent || '').trim());
        if (hasExisting && !confirm('目前簡章編輯器已有內容，確定要套用通用簡章範例並覆蓋嗎？')) return;
        const previewEv = {
          ...ev,
          nameZh: ($('#z1NameZh')?.value || '').trim() || ev.nameZh,
          nameEn: ($('#z1NameEn')?.value || '').trim() || ev.nameEn,
          organizerZh: ($('#z1OrgZh')?.value || '').trim() || ev.organizerZh || 'TUR台灣超級跑者-跑管家',
          ownerUsername: ($('#z1OwnerUser')?.value || '').trim() || ev.ownerUsername,
          raceStart: ($('#z1RaceStart')?.value || '').trim() || ev.raceStart,
          regStart: ($('#z1RegStart')?.value || '').trim() || ev.regStart,
          regEnd: ($('#z1RegEnd')?.value || '').trim() || ev.regEnd,
          raceType: $('#z1RaceType')?.value || ev.raceType,
          lapDistanceKm: Number($('#z1LapDist')?.value || ev.lapDistanceKm || 0)
        };
        rtEd.innerHTML = C.buildStandardBrochureTemplate(previewEv, App.State.categories, {
          stations: App.State.stations,
          users: App.State.users
        });
        rtEd.focus();
        App.toast('📄 已套用通用簡章範例！請修改【請填寫...】處後按下方「💾 儲存設定」', 'success');
      };
    }
    if (rtEd) {
      $$('#z1BrochureToolbar [data-rt-cmd]').forEach((btn) => {
        btn.onmousedown = (e) => e.preventDefault();
        btn.onclick = () => {
          rtEd.focus();
          document.execCommand(btn.dataset.rtCmd, false, null);
        };
      });
      $$('#z1BrochureToolbar [data-rt-color]').forEach((btn) => {
        btn.onmousedown = (e) => e.preventDefault();
        btn.onclick = () => {
          rtEd.focus();
          document.execCommand('foreColor', false, btn.dataset.rtColor);
        };
      });
      const rtSizeSel = $('#z1RtSize');
      if (rtSizeSel) {
        rtSizeSel.onchange = () => {
          if (!rtSizeSel.value) return;
          rtEd.focus();
          document.execCommand('fontSize', false, rtSizeSel.value);
          rtSizeSel.value = '';
        };
      }
      const rtColorPicker = $('#z1RtColorPicker');
      if (rtColorPicker) {
        rtColorPicker.oninput = () => {
          rtEd.focus();
          document.execCommand('foreColor', false, rtColorPicker.value);
        };
      }
    }
    const getZ1BaseRaceStart = () => String($('#z1RaceStart')?.value || ev.raceStart || '').trim();
    const isSameDt24Minute = (a, b) => {
      const sa = String(a || '').trim().replace('T', ' ').slice(0, 16);
      const sb = String(b || '').trim().replace('T', ' ').slice(0, 16);
      return Boolean(sa && sb && sa === sb);
    };
    let lastZ1BaseStart = getZ1BaseRaceStart();
    const updateZ1CatStartBadge = () => {
      const baseS = getZ1BaseRaceStart();
      const curS = String($('#z1CatCustomStart')?.value || '').trim();
      const isCustom = Boolean(curS && (!baseS || !isSameDt24Minute(curS, baseS)));
      const badge = $('#z1CatStartModeBadge');
      const clrBtn = $('#btnZ1CatClrStart');
      if (badge) {
        badge.className = isCustom
          ? 'px-1.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-600 text-white'
          : 'px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800';
        badge.textContent = isCustom ? '🟣 本組獨立起跑' : '🟢 跟隨統一時間';
      }
      if (clrBtn) clrBtn.classList.toggle('hidden', !isCustom);
    };
    const syncZ1CatCutoffFromHrs = () => {
      const effS = String($('#z1CatCustomStart')?.value || '').trim() || getZ1BaseRaceStart();
      const hrs = Number($('#z1CatHrs')?.value || 0);
      const cut = C.calcCutoffFromStartAndHours(effS, hrs);
      const crossDay = Boolean(effS && cut && effS.slice(0, 10) !== cut.slice(0, 10));
      if ($('#z1CatCutoffTime')) {
        $('#z1CatCutoffTime').value = cut ? `${cut.slice(0, 16)}${crossDay ? '（跨日）' : ''}` : '';
      }
      updateZ1CatStartBadge();
    };
    if ($('#z1CatHrs')) $('#z1CatHrs').oninput = syncZ1CatCutoffFromHrs;
    C.bindDateTime24($('#z1CatCustomStart'), syncZ1CatCutoffFromHrs);
    C.bindDateTime24($('#z1RaceStart'), (nextBase) => {
      const curCatVal = String($('#z1CatCustomStart')?.value || '').trim();
      if (!curCatVal || isSameDt24Minute(curCatVal, lastZ1BaseStart)) {
        C.setDateTime24Value($('#z1CatCustomStart'), nextBase || ev.raceStart || '');
      }
      lastZ1BaseStart = String(nextBase || '').trim();
      syncZ1CatCutoffFromHrs();
    });
    if ($('#btnZ1CatClrStart')) {
      $('#btnZ1CatClrStart').onclick = () => {
        C.setDateTime24Value($('#z1CatCustomStart'), getZ1BaseRaceStart());
        syncZ1CatCutoffFromHrs();
      };
    }

    const resetCatEditor = () => {
      $('#z1CatEditId').value = '';
      $('#z1CatName').value = '';
      $('#z1CatDist').value = '';
      $('#z1CatHrs').value = '';
      $('#z1CatFee').value = '';
      $('#z1CatEarlyFee').value = '';
      $('#z1CatEarlyFee').disabled = !Boolean($('#z1EarlyBirdEnabled')?.checked);
      if ($('#z1CatEarlyLockHint')) $('#z1CatEarlyLockHint').textContent = '';
      $('#z1CatPrefix').value = '';
      $('#z1CatStartNum').value = '';
      $('#z1CatQuota').value = '';
      $('#z1CatW800').checked = false;
      C.setDateTime24Value($('#z1CatCustomStart'), getZ1BaseRaceStart());
      syncZ1CatCutoffFromHrs();
      if ($('#z1CatRouteDesc')) $('#z1CatRouteDesc').value = '';
      if ($('#z1CatRouteUrl')) $('#z1CatRouteUrl').value = '';
      $('#z1CatEditorTitle').textContent = '➕ 新增分組';
      $('#btnZ1SaveCat').textContent = '💾 新增並儲存分組';
    };
    $('#btnZ1AddCat').onclick = () => {
      if (C.isEventBibConfirmed(ev) && ev.status !== 'finished') {
        return App.toast('🔒 本場已完成最終配號鎖定，禁止異動組別架構', 'error');
      }
      resetCatEditor();
      $('#z1CatEditorBox').classList.remove('hidden');
      $('#z1CatName').focus();
    };
    $('#btnZ1CancelCatEdit').onclick = () => {
      resetCatEditor();
      $('#z1CatEditorBox').classList.add('hidden');
    };
    $$('[data-edit-cat]').forEach((b) => {
      b.onclick = () => {
        if (C.isEventBibConfirmed(ev) && ev.status !== 'finished') {
          return App.toast('🔒 本場已完成最終配號鎖定，請先「臨時解鎖補登」後再編輯組別', 'error');
        }
        const cat = App.State.categories.find((c) => c.catId === b.dataset.editCat);
        if (!cat) return;
        const ebLockCat = C.hasEarlyBirdRegistrations(ev, App.State.participants, App.State.categories, cat.catId);
        const ebEnabledNow = Boolean($('#z1EarlyBirdEnabled')?.checked);
        $('#z1CatEditId').value = cat.catId;
        $('#z1CatName').value = cat.name || '';
        $('#z1CatDist').value = cat.distanceKm !== undefined ? String(cat.distanceKm) : '';
        $('#z1CatHrs').value = cat.timeLimitHours !== undefined ? String(cat.timeLimitHours) : '';
        $('#z1CatFee').value = cat.fee !== undefined ? String(cat.fee) : '';
        $('#z1CatEarlyFee').value = Number(cat.earlyBirdFee || 0) > 0 ? String(cat.earlyBirdFee) : '';
        $('#z1CatEarlyFee').disabled = !ebEnabledNow || ebLockCat.locked;
        if ($('#z1CatEarlyLockHint')) {
          $('#z1CatEarlyLockHint').textContent = ebLockCat.locked ? `🔒 已有 ${ebLockCat.count} 人早鳥報名已鎖死` : '';
        }
        $('#z1CatPrefix').value = cat.bibPrefix || '';
        $('#z1CatStartNum').value = cat.bibStartNum || '';
        $('#z1CatQuota').value = cat.quota !== undefined ? String(cat.quota) : '';
        $('#z1CatW800').checked = C.isCategoryWarrior800(cat);
        C.setDateTime24Value($('#z1CatCustomStart'), cat.customRaceStart || getZ1BaseRaceStart());
        syncZ1CatCutoffFromHrs();
        if ($('#z1CatRouteDesc')) $('#z1CatRouteDesc').value = cat.routeDesc || '';
        if ($('#z1CatRouteUrl')) $('#z1CatRouteUrl').value = cat.routeUrl || '';
        $('#z1CatEditorTitle').textContent = `✏️ 修改分組：${cat.name}`;
        $('#btnZ1SaveCat').textContent = '💾 儲存分組修改';
        $('#z1CatEditorBox').classList.remove('hidden');
        $('#z1CatName').focus();
      };
    });
    $('#btnZ1SaveCat').onclick = async () => {
      const editId = $('#z1CatEditId').value.trim();
      const name = $('#z1CatName').value.trim();
      const distRaw = $('#z1CatDist').value.trim();
      const hrsRaw = $('#z1CatHrs').value.trim();
      const feeRaw = $('#z1CatFee').value.trim();
      const ebRaw = $('#z1CatEarlyFee').value.trim();
      const prefix = $('#z1CatPrefix').value.trim().toUpperCase();
      const startNum = $('#z1CatStartNum').value.trim() || '001';
      const quotaRaw = $('#z1CatQuota').value.trim();
      const isWarrior800 = Boolean($('#z1CatW800').checked);
      const pickedStart = String($('#z1CatCustomStart')?.value || '').trim();
      const baseStartNow = getZ1BaseRaceStart();
      const customRaceStart = (pickedStart && (!baseStartNow || !isSameDt24Minute(pickedStart, baseStartNow))) ? pickedStart : '';
      const routeDesc = String($('#z1CatRouteDesc')?.value || '').trim();
      const rawRouteUrl = String($('#z1CatRouteUrl')?.value || '').trim();
      const routeUrl = rawRouteUrl ? C.sanitizeSafeUrl(rawRouteUrl) : '';
      if (rawRouteUrl && !routeUrl) return App.toast('⚠️ 軌跡圖連結須為 https:// 或 http:// 開頭之有效網址', 'error');
      const ebEnabledNow = Boolean($('#z1EarlyBirdEnabled')?.checked);

      if (!name) return App.toast('請填寫分組名稱', 'error');
      if (!isLap && (!distRaw || isNaN(Number(distRaw)) || Number(distRaw) <= 0)) return App.toast('一般距離賽請填寫距離 (km，支援至小數點後三位)', 'error');
      if (!hrsRaw || isNaN(Number(hrsRaw)) || Number(hrsRaw) <= 0) return App.toast('請填寫正確之比賽時長 / 限時 (小時)', 'error');
      if (feeRaw === '' || isNaN(Number(feeRaw)) || Number(feeRaw) < 0) return App.toast('請填寫正確之一般報名費 (NT$)', 'error');
      if (!prefix) return App.toast('請填寫號碼布前綴（如 A、B）', 'error');

      const fee = Number(feeRaw);
      let earlyBirdFee = ebEnabledNow ? (ebRaw === '' ? 0 : Math.max(0, Number(ebRaw))) : 0;
      if (ebEnabledNow && (!earlyBirdFee || earlyBirdFee <= 0 || earlyBirdFee >= fee)) {
        return App.toast(`🐤 啟用早鳥價時，早鳥金額為必填且必須低於一般報名費 (NT$${fee})！`, 'error');
      }
      const quota = quotaRaw === '' ? 300 : Math.max(1, Number(quotaRaw));
      const distFinal = isLap ? 0 : Number(Number(distRaw).toFixed(3));
      if (customRaceStart) {
        const regEndStr = String(ev.regEnd || '').slice(0, 10);
        const regStartStr = String(ev.regStart || '').slice(0, 10);
        if (regStartStr && regEndStr) {
          const chk = C.validateEventDateChain({ regStart: regStartStr, regEnd: regEndStr, raceStart: customRaceStart });
          if (!chk.ok) return App.toast(`🔒 本組起跑時間防呆：${chk.reason}`, 'error');
        }
      }

      const syncEarliestEventStartIfNeeded = async () => {
        let evChanged = false;
        const sched = C.getEventScheduleSummary(ev, App.State.categories);
        if (sched.earliestStartStr && sched.earliestStartStr !== ev.raceStart && sched.isStaggered) {
          const curMs = C.parseDateTime(ev.raceStart)?.getTime();
          if (!curMs || (sched.earliestStartMs !== null && sched.earliestStartMs < curMs)) {
            ev.raceStart = sched.earliestStartStr;
            evChanged = true;
          }
        }
        // 嚴格連動活動總名額上限＝各組別名額加總
        const effQ = C.getEffectiveEventQuota ? C.getEffectiveEventQuota(ev, App.State.categories) : null;
        if (effQ && effQ.hasCategoryQuotas && Number(ev.maxQuota || 0) !== effQ.catSum) {
          ev.maxQuota = effQ.catSum;
          evChanged = true;
        }
        if (evChanged) {
          await C.TurDB.put('events', ev);
          await App.enqueueSync('saveEvent', { event: ev });
        }
      };

      if (editId) {
        const cat = App.State.categories.find((c) => c.catId === editId);
        if (!cat) return App.toast('找不到要修改的分組', 'error');
        const ebLockCat = C.hasEarlyBirdRegistrations(ev, App.State.participants, App.State.categories, cat.catId);
        if (ebLockCat.locked && Number(cat.earlyBirdFee || 0) !== earlyBirdFee) {
          return App.toast(`🔒 已有 ${ebLockCat.count} 位跑者以早鳥價報名本組，早鳥金額已鎖死不得修改！`, 'error');
        }
        cat.name = name;
        cat.distanceKm = distFinal;
        cat.timeLimitHours = Number(hrsRaw);
        cat.fee = fee;
        cat.earlyBirdFee = ebLockCat.locked ? Number(cat.earlyBirdFee || 0) : earlyBirdFee;
        cat.bibPrefix = prefix;
        cat.bibStartNum = startNum;
        cat.quota = quota;
        cat.customRaceStart = customRaceStart;
        cat.isWarrior800 = isWarrior800;
        cat.routeDesc = routeDesc;
        cat.routeUrl = routeUrl;
        await C.TurDB.put('categories', cat);
        await App.enqueueSync('saveCategory', { category: cat });
        await syncEarliestEventStartIfNeeded();
        resetCatEditor();
        renderZone1(App);
        App.toast(`✅ 已更新分組「${name}」${customRaceStart ? `（🏁 起跑 ${customRaceStart.slice(0, 16)}）` : ''}${earlyBirdFee ? `（🐤 早鳥 NT$${earlyBirdFee}）` : ''}`, 'success');
      } else {
        const cat = {
          catId: `CAT-${Date.now().toString().slice(-5)}`,
          eventId: ev.eventId,
          name,
          distanceKm: distFinal,
          timeLimitHours: Number(hrsRaw),
          fee,
          earlyBirdFee,
          bibPrefix: prefix,
          bibStartNum: startNum,
          quota,
          customRaceStart,
          isWarrior800,
          routeDesc,
          routeUrl
        };
        App.State.categories.push(cat);
        await C.TurDB.put('categories', cat);
        await App.enqueueSync('saveCategory', { category: cat });
        await syncEarliestEventStartIfNeeded();
        resetCatEditor();
        renderZone1(App);
        App.toast(`✅ 已新增分組「${name}」${customRaceStart ? `（🏁 起跑 ${customRaceStart.slice(0, 16)}）` : ''}${earlyBirdFee ? `（🐤 早鳥 NT$${earlyBirdFee}）` : ''}${isWarrior800 ? '（🏅 八百壯士）' : ''}`, 'success');
      }
    };
    if (!isLap && evStationsForSetup.length > 0) {
      bindCatStationOrderControls(App, box, ev, cats, evStationsForSetup, () => renderZ1Setup(App, ev));
    }
    $$('[data-toggle-cat-w800]').forEach((cb) => {
      cb.onchange = async () => {
        const cat = App.State.categories.find((c) => c.catId === cb.dataset.toggleCatW800);
        if (!cat) return;
        cat.isWarrior800 = Boolean(cb.checked);
        await C.TurDB.put('categories', cat);
        await App.enqueueSync('saveCategory', { category: cat });
        renderZone1(App);
        App.toast(cat.isWarrior800 ? `🏅 已勾選「${cat.name}」歸類為八百壯士組` : `已取消「${cat.name}」的八百壯士勾選`, 'info');
      };
    });
    $$('[data-del-cat]').forEach((b) => {
      b.onclick = async () => {
        const cid = b.dataset.delCat;
        const evCats = App.State.categories.filter((c) => c.eventId === ev.eventId);
        if (evCats.length <= 1) {
          return App.toast('🔒 防呆攔截：活動至少須保留 1 個報名分組，不可全部刪除！', 'error');
        }
        const inUseCnt = App.State.participants.filter((p) => p.eventId === ev.eventId && p.catId === cid && String(p.payStatus || '').toUpperCase() !== 'CANCELLED').length;
        if (inUseCnt > 0) {
          return App.toast(`🔒 防呆攔截：此分組已有 ${inUseCnt} 位報名選手，禁止刪除以免造成資料錯亂！`, 'error');
        }
        const target = evCats.find((c) => c.catId === cid);
        if (!confirm(`確定要刪除分組「${target?.name || cid}」並同步雲端嗎？`)) return;
        App.State.categories = App.State.categories.filter((c) => c.catId !== cid);
        await C.TurDB.remove('categories', cid);
        await App.enqueueSync('deleteCategory', { catId: cid });
        renderZone1(App);
        App.toast(`🗑️ 已安全刪除分組「${target?.name || cid}」並同步雲端`, 'info');
      };
    });
    $('#btnZ1ResetTurAddons').onclick = async () => {
      if (!Array.isArray(schema.addons)) schema.addons = [];
      let added = 0;
      (C.DEFAULT_TUR_ADDONS || []).forEach((def) => {
        if (!schema.addons.some((x) => x.code === def.code || x.name === def.name)) {
          schema.addons.push({ ...def });
          added++;
        }
      });
      if (!Array.isArray(schema.customFields)) schema.customFields = [];
      if (C.DEFAULT_ADDONS_NOTE_FIELD && !schema.customFields.some((f) => f.key === C.DEFAULT_ADDONS_NOTE_FIELD.key)) {
        schema.customFields.unshift({ ...C.DEFAULT_ADDONS_NOTE_FIELD });
      }
      ev.formSchemaJson = JSON.stringify(schema);
      await C.TurDB.put('events', ev);
      await App.enqueueSync('saveEvent', { event: ev });
      renderZone1(App);
      App.toast(added ? `✅ 已補齊 ${added} 項 TUR 預設加購與備註欄位` : '✅ 本活動已具備完整 TUR 預設加購項目與備註欄位', 'success');
    };
    $('#btnZ1AddAddon').onclick = async () => {
      const name = prompt('加購項目名稱（如 賽事機能襪、接駁專車）：');
      if (!name) return;
      const price = Math.max(0, Number(prompt('加購金額 (NT$)：', '250') || 250));
      if (!Array.isArray(schema.addons)) schema.addons = [];
      schema.addons.push({ code: 'addon_' + Date.now(), name: name.trim(), price, enabled: true });
      ev.formSchemaJson = JSON.stringify(schema);
      await C.TurDB.put('events', ev);
      await App.enqueueSync('saveEvent', { event: ev });
      renderZone1(App);
      App.toast(`✅ 已新增加購項「${name.trim()}」(+NT$${price})`, 'success');
    };
    $$('[data-toggle-addon]').forEach((cb) => {
      cb.onchange = async () => {
        const a = schema.addons?.[Number(cb.dataset.toggleAddon)];
        if (!a) return;
        a.enabled = cb.checked;
        ev.formSchemaJson = JSON.stringify(schema);
        await C.TurDB.put('events', ev);
        await App.enqueueSync('saveEvent', { event: ev });
        renderZone1(App);
        App.toast(`${a.enabled ? '✅ 已啟用' : '⏸️ 已暫停'}加購項「${a.name}」`, 'info');
      };
    });
    $$('[data-edit-addon]').forEach((b) => {
      b.onclick = async () => {
        const a = schema.addons?.[Number(b.dataset.editAddon)];
        if (!a) return;
        const nm = prompt('修改加購項目名稱：', a.name);
        if (nm === null || !nm.trim()) return;
        const prStr = prompt(`修改「${nm.trim()}」加購金額 (NT$)：`, String(a.price ?? 0));
        if (prStr === null) return;
        a.name = nm.trim();
        a.price = Math.max(0, Number(prStr || 0));
        ev.formSchemaJson = JSON.stringify(schema);
        await C.TurDB.put('events', ev);
        await App.enqueueSync('saveEvent', { event: ev });
        renderZone1(App);
        App.toast(`✅ 已更新加購項「${a.name}」(+NT$${a.price})`, 'success');
      };
    });
    $$('[data-del-addon]').forEach((b) => {
      b.onclick = async () => {
        schema.addons.splice(Number(b.dataset.delAddon), 1);
        ev.formSchemaJson = JSON.stringify(schema);
        await C.TurDB.put('events', ev);
        await App.enqueueSync('saveEvent', { event: ev });
        renderZone1(App);
      };
    });

    // 自訂擴充報名欄位事件綁定
    if (!Array.isArray(schema.customFields)) schema.customFields = [];
    const saveSchema = async (msg) => {
      ev.formSchemaJson = JSON.stringify(schema);
      await C.TurDB.put('events', ev);
      await App.enqueueSync('saveEvent', { event: ev });
      renderZone1(App);
      if (msg) App.toast(msg, 'success');
    };
    const updateCfOptionsVisibility = () => {
      const t = (C.CUSTOM_FIELD_TYPES || []).find((x) => x.id === $('#z1CfType').value);
      $('#z1CfOptionsRow').classList.toggle('hidden', !(t && t.needsOptions));
    };
    $('#z1CfType').onchange = updateCfOptionsVisibility;
    updateCfOptionsVisibility();

    $$('[data-preset-cf]').forEach((b) => {
      b.onclick = async () => {
        const pr = (C.CUSTOM_FIELD_PRESETS || [])[Number(b.dataset.presetCf)];
        if (!pr) return;
        if (schema.customFields.some((f) => f.key === pr.key)) {
          return App.toast(`欄位「${pr.label}」已存在於本活動報名表`, 'warn');
        }
        schema.customFields.push({ ...pr, options: [...(pr.options || [])] });
        await saveSchema(`✅ 已一鍵加入自訂欄位「${pr.label}」`);
      };
    });

    $('#btnZ1AddCustomField').onclick = async () => {
      const label = $('#z1CfLabel').value.trim();
      const type = $('#z1CfType').value;
      const typeObj = (C.CUSTOM_FIELD_TYPES || []).find((x) => x.id === type);
      const rawOpts = $('#z1CfOptions').value.trim();
      const options = rawOpts ? rawOpts.split(/[,，、\n]/).map((s) => s.trim()).filter(Boolean) : [];
      const placeholder = $('#z1CfPlaceholder').value.trim();
      const required = $('#z1CfReq').checked;
      if (!label) return App.toast('請輸入自訂欄位名稱', 'warn');
      if (typeObj && typeObj.needsOptions && options.length < 2) {
        return App.toast('下拉 / 單選 / 多選欄位請至少填寫 2 個選項（以逗號分隔）', 'warn');
      }
      const key = 'cf_' + Date.now().toString(36);
      schema.customFields.push({ key, label, type, required, options, placeholder });
      await saveSchema(`✅ 已新增自訂欄位「${label}」(${type})`);
    };
    if ($('#btnZ1SaveCustomFields')) {
      $('#btnZ1SaveCustomFields').onclick = async () => {
        await saveSchema(`💾 已儲存本活動全部 ${schema.customFields.length} 項自訂欄位並同步雲端`);
      };
    }

    $$('[data-move-reg-field]').forEach((b) => {
      b.onclick = async () => {
        const ordered = C.getEffectiveRegFieldOrder(schema).map((x) => x.id);
        const i = Number(b.dataset.moveRegField);
        const j = i + Number(b.dataset.dir);
        if (j < 0 || j >= ordered.length) return;
        const tmp = ordered[i];
        ordered[i] = ordered[j];
        ordered[j] = tmp;
        schema.fieldOrder = ordered;
        // 同步更新 customFields 陣列順序，讓多場聯報與 Excel 匯出順序一致
        const cfById = new Map(schema.customFields.map((f) => [`cf:${f.key}`, f]));
        const reorderedCfs = ordered.filter((id) => cfById.has(id)).map((id) => cfById.get(id));
        if (reorderedCfs.length === schema.customFields.length) schema.customFields = reorderedCfs;
        await saveSchema('✅ 已調整報名表欄位順序並同步雲端');
      };
    });
    const resetOrderBtn = document.getElementById('btnZ1ResetFieldOrder');
    if (resetOrderBtn) {
      resetOrderBtn.onclick = async () => {
        delete schema.fieldOrder;
        await saveSchema('↺ 已恢復報名表預設欄位順序');
      };
    }
    $$('[data-toggle-req-cf]').forEach((b) => {
      b.onclick = async () => {
        const f = schema.customFields[Number(b.dataset.toggleReqCf)];
        if (!f) return;
        f.required = !f.required;
        await saveSchema(`已將「${f.label}」改為${f.required ? '必填' : '選填'}`);
      };
    });
    $$('[data-del-cf]').forEach((b) => {
      b.onclick = async () => {
        const idx = Number(b.dataset.delCf);
        const removed = schema.customFields.splice(idx, 1)[0];
        if (removed && Array.isArray(schema.fieldOrder)) {
          schema.fieldOrder = schema.fieldOrder.filter((id) => id !== `cf:${removed.key}`);
        }
        await saveSchema(`已移除自訂欄位「${removed?.label || ''}」`);
      };
    });
  }

  /* 共用分頁控制工具（專區 1 千人以上大表防 DOM 爆炸） */
  function buildZ1PagerHtml(idPrefix, total, page, pageSize) {
    const safeSize = Math.max(20, Number(pageSize) || 50);
    const totalPages = Math.max(1, Math.ceil(total / safeSize));
    const curPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const startIdx = total ? ((curPage - 1) * safeSize + 1) : 0;
    const endIdx = Math.min(total, curPage * safeSize);
    return `
      <div class="px-3 py-2 bg-slate-50 border-t flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="text-slate-600 mono">
          顯示 <b>${startIdx}–${endIdx}</b> / 共 <b>${total}</b> 筆（第 ${curPage} / ${totalPages} 頁）
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <select id="${idPrefix}Size" class="px-2 py-1 border rounded-lg bg-white font-bold">
            ${[50, 100, 200].map((n) => `<option value="${n}" ${safeSize === n ? 'selected' : ''}>每頁 ${n} 筆</option>`).join('')}
          </select>
          <button type="button" id="${idPrefix}Prev" ${curPage <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg border font-bold ${curPage <= 1 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white hover:bg-slate-100 text-slate-800'}">◀ 上頁</button>
          <button type="button" id="${idPrefix}Next" ${curPage >= totalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg border font-bold ${curPage >= totalPages ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white hover:bg-slate-100 text-slate-800'}">下頁 ▶</button>
        </div>
      </div>`;
  }

  function bindZ1Pager(idPrefix, total, page, pageSize, onChange) {
    const safeSize = Math.max(20, Number(pageSize) || 50);
    const totalPages = Math.max(1, Math.ceil(total / safeSize));
    const curPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const sel = $(`#${idPrefix}Size`);
    const prev = $(`#${idPrefix}Prev`);
    const next = $(`#${idPrefix}Next`);
    if (sel) sel.onchange = (e) => onChange(1, Number(e.target.value) || 50);
    if (prev) prev.onclick = () => { if (curPage > 1) onChange(curPage - 1, safeSize); };
    if (next) next.onclick = () => { if (curPage < totalPages) onChange(curPage + 1, safeSize); };
  }

  /* 銀行對帳單（CSV / Excel）解析與自動比對（人工入帳千人加速核心） */
  function parseBankCsvText(text) {
    const rawLines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!rawLines.length) return [];
    const parseLine = (line) => {
      const cells = [];
      let cur = '';
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
          else inQ = !inQ;
        } else if ((ch === ',' || ch === '\t') && !inQ) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };
    const rows = rawLines.map(parseLine);
    const headers = rows[0] || [];
    const isHeaderRow = headers.some((h) => /末五|帳號|後五|金額|存入|貸方|摘要|備註|last5|amount/i.test(String(h)));
    const dataRows = isHeaderRow ? rows.slice(1) : rows;
    const last5Idx = isHeaderRow
      ? headers.findIndex((h) => /末五|後五|last5|帳號|附言|摘要|備註/i.test(String(h)))
      : 0;
    const amtIdx = isHeaderRow
      ? headers.findIndex((h) => /金額|存入|貸方|入帳|amount/i.test(String(h)))
      : 1;
    const noteIdx = isHeaderRow
      ? headers.findIndex((h) => /備註|摘要|附言|日期|時間|note/i.test(String(h)))
      : 2;

    const parsed = [];
    dataRows.forEach((cols, idx) => {
      const rawL5 = String(cols[last5Idx >= 0 ? last5Idx : 0] || '').trim();
      const digits = rawL5.replace(/\D/g, '');
      const last5 = digits.length >= 5 ? digits.slice(-5) : '';
      const rawAmt = String(cols[amtIdx >= 0 ? amtIdx : 1] || '').replace(/[^\d.-]/g, '');
      const amount = Math.round(Number(rawAmt || 0));
      const note = String(cols[noteIdx >= 0 ? noteIdx : 2] || '').trim();
      if (last5 && amount > 0) {
        parsed.push({ rowNo: idx + (isHeaderRow ? 2 : 1), last5, amount, note, rawLine: cols.join(' | ') });
      }
    });
    return parsed;
  }

  function matchBankRowsToUnpaid(bankRows, unpaidParts) {
    // 區分個人未繳與團報未繳
    const indivByLast5 = new Map();
    const groupMap = new Map();
    unpaidParts.forEach((p) => {
      const l5 = String(p.remittanceLast5 || p.last5 || '').replace(/\D/g, '').slice(-5);
      if (p.groupCode) {
        if (!groupMap.has(p.groupCode)) {
          groupMap.set(p.groupCode, { groupCode: p.groupCode, groupName: p.groupName || p.groupCode, members: [], totalAmount: 0, last5Set: new Set() });
        }
        const g = groupMap.get(p.groupCode);
        g.members.push(p);
        g.totalAmount += Math.round(Number(p.totalAmount || p.amount || 0));
        if (l5.length === 5) g.last5Set.add(l5);
      } else if (l5.length === 5) {
        if (!indivByLast5.has(l5)) indivByLast5.set(l5, []);
        indivByLast5.get(l5).push(p);
      }
    });

    const exactMatches = [];
    const groupMatches = [];
    const conflicts = [];
    const unmatched = [];
    const usedParticipantIds = new Set();

    bankRows.forEach((row) => {
      // 1) 先檢查整團命中（末五碼符合且總金額相符）
      const hitGroups = [];
      groupMap.forEach((g) => {
        if (g.last5Set.has(row.last5) && g.totalAmount === row.amount && g.members.every((m) => !usedParticipantIds.has(m.participantId))) {
          hitGroups.push(g);
        }
      });
      if (hitGroups.length === 1) {
        const g = hitGroups[0];
        g.members.forEach((m) => usedParticipantIds.add(m.participantId));
        groupMatches.push({ row, group: g, participantIds: g.members.map((m) => m.participantId), amount: g.totalAmount });
        return;
      }

      // 2) 檢查個人末五碼
      const indivCands = (indivByLast5.get(row.last5) || []).filter((p) => !usedParticipantIds.has(p.participantId));
      const amtExact = indivCands.filter((p) => Math.round(Number(p.totalAmount || p.amount || 0)) === row.amount);
      if (amtExact.length === 1 && hitGroups.length === 0) {
        const p = amtExact[0];
        usedParticipantIds.add(p.participantId);
        exactMatches.push({ row, participant: p, participantIds: [p.participantId], amount: Math.round(Number(p.totalAmount || p.amount || 0)) });
      } else if (indivCands.length > 0 || hitGroups.length > 0) {
        conflicts.push({
          row,
          reason: hitGroups.length > 1
            ? `多團撞號（${hitGroups.length} 團）`
            : (amtExact.length > 1 ? `多筆個人撞號（${amtExact.length} 人金額皆相同）` : `末五碼命中 ${indivCands.length} 筆但金額不符`),
          candidates: indivCands
        });
      } else {
        unmatched.push({ row });
      }
    });

    return { exactMatches, groupMatches, conflicts, unmatched };
  }

  function renderZ1Recon(App, ev, targetSelector = '#z1-recon') {
    const parts = App.State.participants.filter((p) => p.eventId === ev.eventId);
    const catMap = new Map(App.State.categories.map((c) => [c.catId, c.name]));
    const unpaid = parts.filter((p) => String(p.payStatus).toUpperCase() === 'UNPAID' || String(p.payStatus).toUpperCase() === 'PENDING_PAY');
    const paid = parts.filter((p) => String(p.payStatus).toUpperCase() === 'PAID');
    const groupsUnpaid = [...new Set(unpaid.map((p) => p.groupCode).filter(Boolean))];

    const sorted = [...parts].sort((a, b) => {
      const rank = (s) => (s === 'UNPAID' || s === 'PENDING_PAY') ? 0 : (s === 'PAID' ? 1 : 2);
      const ra = rank(String(a.payStatus).toUpperCase()), rb = rank(String(b.payStatus).toUpperCase());
      if (ra !== rb) return ra - rb;
      return String(a.bibNumber || 'ZZZ').localeCompare(String(b.bibNumber || 'ZZZ'));
    });

    const payMode = C.getEventPaymentMode(ev);
    const isPayuniEv = payMode === 'ONLINE_PAYUNi';
    const bibInfo = C.getEventBibConfirmInfo(ev);
    const paidWithBib = paid.filter((p) => Boolean(String(p.bibNumber || '').trim()));
    const paidNoBib = paid.filter((p) => !String(p.bibNumber || '').trim());
    const chippedCnt = parts.filter((p) => Boolean(String(p.chipUid || '').trim())).length;
    const isFinishedEv = ev.status === 'finished';
    const lastSyncMs = Number(App.State.lastCloudSyncAt || 0);
    const syncAgeSec = lastSyncMs > 0 ? Math.floor((Date.now() - lastSyncMs) / 1000) : -1;
    const isSyncStale = App.isCloudSyncEnabled && App.isCloudSyncEnabled() && (syncAgeSec < 0 || syncAgeSec > 60);
    const lastSyncText = lastSyncMs > 0
      ? new Date(lastSyncMs).toLocaleTimeString('zh-TW', { hour12: false })
      : '尚未與雲端同步';
    const box = $(targetSelector);
    if (!box) return;
    box.innerHTML = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div class="bg-white p-3 rounded-xl border"><div class="text-slate-500">總報名</div><div class="text-2xl font-black mono">${parts.length}</div></div>
        <div class="bg-rose-50 p-3 rounded-xl border border-rose-200"><div class="text-rose-700 font-bold">待對帳</div><div class="text-2xl font-black mono text-rose-700">${unpaid.length}</div></div>
        <div class="bg-emerald-50 p-3 rounded-xl border border-emerald-200"><div class="text-emerald-700 font-bold">已繳費</div><div class="text-2xl font-black mono text-emerald-700">${paid.length}</div></div>
        <div class="bg-sky-50 p-3 rounded-xl border border-sky-200"><div class="text-sky-700 font-bold">已配號</div><div class="text-2xl font-black mono text-sky-700">${paidWithBib.length} / ${paid.length}</div></div>
      </div>

      <!-- 🏷️ 最終配號與交棒作業 -->
      <div class="p-3.5 rounded-2xl border-2 shadow-sm space-y-2 text-xs ${bibInfo.confirmed ? 'bg-emerald-50/80 border-emerald-400' : 'bg-amber-50/80 border-amber-400'}">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="font-black text-sm ${bibInfo.confirmed ? 'text-emerald-950' : 'text-amber-950'}">🏷️ 最終配號交棒</span>
            ${bibInfo.confirmed
              ? '<span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[11px]">✅ 已交棒</span>'
              : '<span class="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[11px]">⏳ 未交棒</span>'}
            <button type="button" id="btnZ1BibInfoToggle" class="w-5 h-5 rounded-full bg-white/90 border border-slate-300 text-slate-700 font-black text-[11px] inline-flex items-center justify-center hover:bg-sky-100" title="檢視配號交棒規則">ℹ️</button>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" id="btnZ1CopyPublicRosterLink" class="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-black">🔗 複製公開名單連結</button>
            <button type="button" id="btnZ1AutoBib" ${bibInfo.confirmed || isFinishedEv ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg font-bold ${bibInfo.confirmed || isFinishedEv ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800 text-white'}">🏷️ 補缺配號</button>
            <button type="button" id="btnZ1ReassignAllBib" ${bibInfo.confirmed || isFinishedEv ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg font-bold border ${bibInfo.confirmed || isFinishedEv ? 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed' : 'bg-white hover:bg-indigo-50 border-indigo-400 text-indigo-900'}">
              ${chippedCnt > 0 ? `🔢 全組連號（鎖 ${chippedCnt} 卡）` : '🔢 全組重新連號'}
            </button>
            ${!bibInfo.confirmed && unpaid.length > 0 && !isFinishedEv ? `<button type="button" id="btnZ1CancelUnpaid" class="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 border border-rose-300 text-rose-900 font-bold">🧹 未繳轉取消 (${unpaid.length})</button>` : ''}
            ${!isFinishedEv ? (bibInfo.confirmed
              ? '<button type="button" id="btnZ1UnlockFinalBib" class="px-3 py-1.5 rounded-lg bg-white hover:bg-amber-100 border-2 border-amber-500 text-amber-950 font-black">🔓 臨時解鎖</button>'
              : '<button type="button" id="btnZ1ConfirmFinalBib" class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow">✅ 確認最終配號</button>') : ''}
          </div>
        </div>
        <div id="z1BibRulePopover" class="hidden tur-info-pop p-2.5 rounded-lg bg-white/95 border border-slate-300 text-[11px] text-slate-700 leading-relaxed">
          ${bibInfo.confirmed
            ? `已截止報名並鎖定交棒${bibInfo.confirmedAt ? `（${C.escapeHtml(bibInfo.confirmedAt)}${bibInfo.confirmedBy ? ` · ${C.escapeHtml(bibInfo.confirmedBy)}` : ''}）` : ''}｜正式參賽 ${paidWithBib.length} 人。賽前如需補登可點「🔓 臨時解鎖」。`
            : `待補配號 <b>${paidNoBib.length}</b> 人 ｜ 已寫晶片 <b>${chippedCnt}</b> 人 ｜ 待繳費 <b>${unpaid.length}</b> 人。確認最終配號後將自動截止報名，並交付「晶片計時」與「即時賽事」開賽作業；已寫入晶片 UID 之選手號碼布於重新連號時自動防呆鎖定。`}
        </div>
      </div>

      <div class="bg-white p-3 rounded-xl border shadow-sm space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">
            ${!bibInfo.confirmed && !isFinishedEv ? groupsUnpaid.map((gc) => `<button data-group-paid="${gc}" class="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black">👥 入帳 ${gc}</button>`).join('') : ''}
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button id="btnZ1ExportPaidXlsx" class="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-black">📋 繳費名單 .xlsx</button>
            <button id="btnZ1ExportPaidCsv" class="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold border border-emerald-300">📄 CSV</button>
            <button id="btnZ1ExportXlsx" class="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold">📊 全場 Excel</button>
            <button id="btnZ1ExportChipCsv" class="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold">📡 晶片 CSV</button>
            <button id="btnZ1ToggleExtCsv" ${bibInfo.confirmed || isFinishedEv ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg font-black border ${bibInfo.confirmed || isFinishedEv ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-300'}">📥 匯入外部已繳費名單</button>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
          <div class="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
            <input id="z1ReconSearch" type="text" value="${C.escapeHtml(App.State.z1ReconSearch || '')}" placeholder="🔎 搜尋姓名 / 號碼布 / 跑團 / 末五碼" class="w-full sm:w-72 px-3 py-1.5 border rounded-lg text-xs" />
            ${!bibInfo.confirmed && !isFinishedEv ? '<button type="button" id="btnZ1ToggleBankRecon" class="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black whitespace-nowrap shadow-sm">🏦 銀行對帳單自動比對</button>' : ''}
          </div>
          <span class="px-2 py-0.5 rounded-full font-bold ${isPayuniEv ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}">${isPayuniEv ? '💳 線上金流' : '🏦 銀行轉帳'}</span>
        </div>
        <!-- 狀態快速篩選膠囊（人工入帳千人對帳加速） -->
        ${(() => {
          const curF = App.State.z1ReconFilter || 'all';
          const cntHas5 = unpaid.filter((p) => String(p.remittanceLast5 || p.last5 || '').replace(/\D/g, '').length >= 5).length;
          const cntNo5 = unpaid.length - cntHas5;
          const cntCancel = parts.filter((p) => String(p.payStatus).toUpperCase() === 'CANCELLED').length;
          const cntGrp = parts.filter((p) => Boolean(p.groupCode)).length;
          const cntBnd = parts.filter((p) => C.isBundleOrderCode(p.merTradeNo)).length;
          const pill = (k, label, cnt, activeCls) => `<button type="button" data-recon-filter="${k}" class="px-2.5 py-1 rounded-full border font-bold text-[11px] transition ${curF === k ? activeCls : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'}">${label} <span class="mono">(${cnt})</span></button>`;
          return `
            <div class="flex flex-wrap items-center gap-1.5 pt-1">
              ${pill('all', '全部', parts.length, 'bg-slate-900 text-white border-slate-900')}
              ${pill('unpaid_has5', '🔥 已填末五碼待核', cntHas5, 'bg-rose-600 text-white border-rose-600')}
              ${pill('unpaid_no5', '⏳ 未填末五碼待繳', cntNo5, 'bg-amber-500 text-slate-950 border-amber-500')}
              ${pill('paid', '✅ 已入帳', paid.length, 'bg-emerald-600 text-white border-emerald-600')}
              ${pill('cancelled', '已取消', cntCancel, 'bg-slate-600 text-white border-slate-600')}
              ${pill('group', '👥 團報', cntGrp, 'bg-indigo-600 text-white border-indigo-600')}
              ${cntBnd > 0 ? pill('bundle', '📦 聯報', cntBnd, 'bg-teal-600 text-white border-teal-600') : ''}
            </div>`;
        })()}
      </div>

      <!-- 🏦 銀行對帳單自動比對核銷面板（人工入帳千人加速） -->
      <div id="z1BankReconBox" class="hidden bg-amber-50/90 p-4 rounded-2xl border-2 border-amber-300 space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-2">
          <div>
            <div class="font-black text-sm text-amber-950">🏦 銀行對帳單自動比對核銷（末五碼 ＋ 入帳金額雙重核對）</div>
            <div class="text-[11px] text-amber-900 mt-0.5">支援上傳銀行匯出之 CSV / Excel，或直接貼上「末五碼,金額,備註」文字，系統自動比對個人與整團待繳單。</div>
          </div>
          <button type="button" id="btnZ1CloseBankRecon" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-bold text-amber-950">✕ 收合</button>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div class="lg:col-span-5 bg-white p-3 rounded-xl border border-amber-200 space-y-2">
            <label class="font-bold block text-slate-800">1. 上傳銀行明細檔（.csv / .xlsx / .xls）</label>
            <input id="z1BankFileInput" type="file" accept=".csv,.txt,.xlsx,.xls" class="w-full text-[11px]" />
            <label class="font-bold block text-slate-800 pt-1">或直接貼上明細（每行：末五碼,金額,備註）</label>
            <textarea id="z1BankPasteInput" rows="4" placeholder="12345,2800,王小明&#10;02019,36000,模擬跑團第19隊" class="w-full p-2 border rounded-lg mono text-[11px]"></textarea>
            <div class="flex gap-2">
              <button type="button" id="btnZ1RunBankMatch" class="flex-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow">🔍 開始自動比對</button>
              <button type="button" id="btnZ1CommitBankMatch" disabled class="flex-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-black shadow">✅ 一鍵批次入帳</button>
            </div>
          </div>
          <div id="z1BankMatchPreview" class="lg:col-span-7 bg-white p-3 rounded-xl border border-amber-200 max-h-64 overflow-y-auto text-[11px] text-slate-500">
            請上傳銀行對帳單或貼上明細後點擊「🔍 開始自動比對」，此處將即時顯示唯一命中、整團命中與撞號衝突清單。
          </div>
        </div>
      </div>

      <!-- 匯入外部已繳費名單（緊湊輸入對應區 ＋ 大幅放寬下方說明與預覽區） -->
      <div id="z1ExtImportBox" class="hidden bg-indigo-50/90 p-4 rounded-2xl border-2 border-indigo-300 space-y-4 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 pb-2.5">
          <div class="font-black text-sm text-indigo-950">📥 匯入外部已繳費名單</div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" id="btnZ1DlExtXlsx" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold">📥 Excel 範本</button>
            <button type="button" id="btnZ1DlExtCsv" class="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-indigo-300 text-indigo-900 font-bold">📄 CSV 範本</button>
          </div>
        </div>

        <!-- 精簡對應與來源輸入列（縮小對應欄寬度，釋放下方空間） -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div class="lg:col-span-4 bg-white p-3 rounded-xl border border-indigo-200 space-y-2 flex flex-col justify-between">
            <div class="space-y-1.5">
              <label class="font-bold block text-indigo-950">上傳 Excel / CSV（標準 11 欄）</label>
              <input id="z1ExtCsvFile" type="file" accept=".xlsx,.xls,.csv,.txt" class="w-full text-[11px]" />
            </div>
            <div class="space-y-1 pt-2 border-t border-slate-100">
              <div class="text-[11px] font-bold text-indigo-800">📌 匯入報到狀態一律預設「未報到」</div>
              <div class="text-[11px] font-bold text-rose-700">🛡️ 全批防呆：任一列異常即鎖定禁止存檔，須全批 0 錯誤才可一次寫入</div>
              <label class="flex items-center gap-1.5 font-bold cursor-pointer"><input id="z1ExtAutoBib" type="checkbox" checked /> 自動補配號碼布</label>
            </div>
            <div class="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
              <button type="button" id="btnZ1PreviewExtImport" class="flex-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black">🔍 預檢名單</button>
              <button type="button" id="btnZ1RunExtImport" disabled class="flex-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-950 font-black shadow">✅ 全批無誤匯入</button>
            </div>
          </div>

          <div class="lg:col-span-8 bg-white p-3 rounded-xl border border-indigo-200 flex flex-col">
            <label class="font-bold text-indigo-950 block mb-1">或直接貼上外部已繳費名單（CSV / Tab 分隔，生日自動轉 YYYY-MM-DD）：</label>
            <textarea id="z1ExtCsvText" rows="5" placeholder="姓名,身分證,性別,組別,號碼布,國籍,生日,手機,Email,晶片UID,跑團" class="w-full flex-1 p-2.5 border rounded-xl mono text-xs bg-slate-50/50 focus:bg-white"></textarea>
          </div>
        </div>

        <!-- 大幅放寬下方預覽區域 -->
        <div id="z1ExtPreviewBox" class="hidden bg-white rounded-xl border-2 border-indigo-300 p-4 space-y-2.5 shadow-sm"></div>

        <!-- 大幅放寬下方欄位說明區域 -->
        <details open class="bg-white rounded-xl border border-indigo-200 overflow-hidden">
          <summary class="px-4 py-2.5 bg-indigo-950 text-white font-bold cursor-pointer flex items-center justify-between">
            <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-amber-300">▶</span><span>📋 匯入欄位對照與格式說明（前 4 欄必填）</span></span>
            <span class="text-[11px] text-amber-300">收合 / 展開</span>
          </summary>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-100 border-b">
                <tr>
                  <th class="p-2.5 text-center w-14">序</th>
                  <th class="p-2.5 whitespace-nowrap">欄位名稱</th>
                  <th class="p-2.5 w-20 whitespace-nowrap">必填</th>
                  <th class="p-2.5 whitespace-nowrap">範例值</th>
                  <th class="p-2.5 min-w-[280px]">格式與轉譯說明</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                ${(C.EXTERNAL_IMPORT_SPEC || []).map((s, idx) => `
                  <tr class="${s.required ? 'bg-rose-50/40' : ''}">
                    <td class="p-2 text-center mono font-black text-indigo-700">${s.order || idx + 1}</td>
                    <td class="p-2 font-bold whitespace-nowrap">${C.escapeHtml(s.label)}</td>
                    <td class="p-2 whitespace-nowrap">${s.required ? '<span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">必填*</span>' : '<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-600">選填</span>'}</td>
                    <td class="p-2 mono text-slate-700 whitespace-nowrap">${C.escapeHtml(s.example || '(留空)')}</td>
                    <td class="p-2 text-slate-600 leading-relaxed">${C.escapeHtml(s.desc || '')}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </details>
      </div>

      ${(() => {
        const evGroups = C.summarizeGroupOrders({
          participants: parts,
          categories: App.State.categories,
          eventId: ev.eventId
        });
        if (!evGroups.length) return '';
        return `
          <div class="bg-amber-50/90 p-4 rounded-2xl border-2 border-amber-400 space-y-2.5 text-xs">
            <div class="border-b border-amber-200 pb-2">
              <div class="font-black text-sm text-amber-950">👥 團報對帳（${evGroups.length} 團）</div>
            </div>
            <div class="space-y-2">
              ${evGroups.map((g) => `
                <div class="p-3 rounded-xl bg-white border ${g.allPaid ? 'border-emerald-200' : 'border-amber-400'} flex flex-wrap items-center justify-between gap-3">
                  <div class="space-y-1 min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black mono">${C.escapeHtml(g.groupCode)}</span>
                      <span class="font-black text-slate-900">${C.escapeHtml(g.groupName)}</span>
                      <span class="px-2 py-0.5 rounded bg-slate-900 text-amber-300 font-bold">👑 團長：${C.escapeHtml(g.leader.name)}</span>
                      <span class="px-2 py-0.5 rounded-full font-bold ${g.allPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">${g.allPaid ? `✅ 全團 ${g.memberCount} 人已入帳` : `待對帳 ${g.unpaidCount}/${g.memberCount} 人`}</span>
                      ${g.remittanceLast5 ? `<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-950 mono font-bold">統一末五碼 ${C.escapeHtml(g.remittanceLast5)}</span>` : '<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-500">尚未填報末五碼</span>'}
                    </div>
                    <div class="text-[11px] text-slate-600">
                      團長信箱：<span class="mono">${C.escapeHtml(g.leader.email || '-')}</span> ｜ 成員：${g.members.map((m) => `<span class="inline-block mr-2">${m.role === 'leader' ? '<b>👑 ' : ''}${C.escapeHtml(m.name)}(${C.escapeHtml(m.catName)}${m.bibNumber ? `・${m.bibNumber}` : ''})${m.role === 'leader' ? '</b>' : ''}</span>`).join('')}
                    </div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <div class="text-right">
                      <div class="text-[10px] text-slate-500">共 ${g.memberCount} 人統一匯款</div>
                      <div class="font-black text-sm mono text-amber-700">整團總額 NT$${g.totalAmount.toLocaleString()}</div>
                    </div>
                    ${!g.allPaid && !bibInfo.confirmed && !isFinishedEv ? `<button type="button" data-group-paid="${C.escapeHtml(g.groupCode)}" class="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow">💰 整團一次入帳 (${g.unpaidCount} 人)</button>` : ''}
                  </div>
                </div>`).join('')}
            </div>
          </div>`;
      })()}

      ${(() => {
        const allBundles = C.summarizeBundleOrders({
          participants: App.State.participants,
          events: App.State.events,
          categories: App.State.categories
        });
        const evBundles = allBundles.filter((b) => b.eventIds.includes(ev.eventId));
        if (!evBundles.length) return '';
        const u = App.State.currentUser;
        return `
          <div class="bg-emerald-50/90 p-4 rounded-2xl border-2 border-emerald-400 space-y-2.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
              <div class="font-black text-sm text-emerald-950">📦 聯合報名合併單（${evBundles.length} 筆）</div>
              <button type="button" id="btnZ1ExportBundleXlsx" class="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold">📊 匯出對帳表</button>
            </div>
            <div class="space-y-2">
              ${evBundles.map((b) => {
                const canCrossConfirm = u?.role === 'super_admin' || b.items.every((it) => it.event?.ownerUsername === u?.username);
                const thisEvItem = b.items.find((it) => it.eventId === ev.eventId);
                return `
                  <div class="p-3 rounded-xl bg-white border ${b.allPaid ? 'border-emerald-200' : 'border-amber-400'} flex flex-wrap items-center justify-between gap-3">
                    <div class="space-y-1 min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="px-2 py-0.5 rounded bg-slate-900 text-amber-300 font-black mono">${C.escapeHtml(b.bundleCode)}</span>
                        <span class="font-black text-slate-900">${C.escapeHtml(b.runnerName)}</span>
                        <span class="px-2 py-0.5 rounded-full font-bold ${b.allPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">${b.allPaid ? '✅ 已全數入帳' : `待對帳 ${b.unpaidCount}/${b.items.length} 場`}</span>
                        ${b.remittanceLast5 ? `<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-950 mono font-bold">末五碼 ${C.escapeHtml(b.remittanceLast5)}</span>` : ''}
                      </div>
                      <div class="text-[11px] text-slate-600">
                        包含場次：${b.items.map((it) => `<span class="inline-block mr-2">${it.eventId === ev.eventId ? '<b>★ ' : ''}${C.escapeHtml(it.eventName)} (${C.escapeHtml(it.catName)}・NT$${it.amount.toLocaleString()}${it.bibNumber ? `・${C.escapeHtml(it.bibNumber)}` : ''})${it.eventId === ev.eventId ? '</b>' : ''}</span>`).join('')}
                      </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <div class="text-right">
                        <div class="text-[10px] text-slate-500">本場 NT$${Number(thisEvItem?.amount || 0).toLocaleString()}</div>
                        <div class="font-black text-sm mono text-emerald-700">合併總額 NT$${b.totalAmount.toLocaleString()}</div>
                      </div>
                      ${!b.allPaid && !bibInfo.confirmed && !isFinishedEv
                        ? (canCrossConfirm
                          ? `<button type="button" data-bundle-paid="${C.escapeHtml(b.bundleCode)}" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow">💰 合併整單入帳 (${b.unpaidCount} 場)</button>`
                          : `<span class="text-[10px] text-amber-800 font-bold max-w-[140px]">跨承辦人單，請由管理員整單入帳或於下方單場入帳</span>`)
                        : ''}
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>`;
      })()}

      <div class="bg-white rounded-xl border shadow-sm overflow-hidden">
        <!-- 繳費明細列表上方操作列：置頂「批次確認入帳」鍵 -->
        <div class="px-3.5 py-2.5 bg-slate-50 border-b flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-black text-slate-800">📋 繳費明細列表</span>
            <span class="text-slate-500 mono">共 ${sorted.length} 筆（待核帳 ${unpaid.length} 筆）</span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button id="btnZ1BatchPaid" ${bibInfo.confirmed || isFinishedEv ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg font-black shadow-sm transition ${bibInfo.confirmed || isFinishedEv ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}">✅ 批次確認入帳</button>
          </div>
        </div>
        <!-- 單版面條件渲染 ＋ 分頁（防止 1,000 人同時輸出手機＋桌機雙份 DOM 造成卡頓） -->
        ${(() => {
          const curF = App.State.z1ReconFilter || 'all';
          const q = String(App.State.z1ReconSearch || '').trim().toUpperCase();
          const reconFiltered = sorted.filter((p) => {
            const st = String(p.payStatus).toUpperCase();
            const isUn = st === 'UNPAID' || st === 'PENDING_PAY';
            const has5 = String(p.remittanceLast5 || p.last5 || '').replace(/\D/g, '').length >= 5;
            if (curF === 'unpaid_has5' && !(isUn && has5)) return false;
            if (curF === 'unpaid_no5' && !(isUn && !has5)) return false;
            if (curF === 'paid' && st !== 'PAID') return false;
            if (curF === 'cancelled' && st !== 'CANCELLED') return false;
            if (curF === 'group' && !p.groupCode) return false;
            if (curF === 'bundle' && !C.isBundleOrderCode(p.merTradeNo)) return false;
            if (!q) return true;
            return `${p.name} ${p.idCard} ${p.bibNumber} ${p.phone} ${p.groupCode} ${p.groupName} ${p.remittanceLast5} ${p.merTradeNo}`.toUpperCase().includes(q);
          });
          const pageSize = Number(App.State.z1ReconPageSize) || 50;
          const totalPages = Math.max(1, Math.ceil(reconFiltered.length / pageSize));
          const curPage = Math.min(Math.max(1, Number(App.State.z1ReconPage) || 1), totalPages);
          App.State.z1ReconPage = curPage;
          App.State._z1ReconFilteredCount = reconFiltered.length;
          const pageSlice = reconFiltered.slice((curPage - 1) * pageSize, curPage * pageSize);
          const isMobileView = typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth < 640;

          if (isMobileView) {
            return `
        <div class="divide-y">
          ${pageSlice.map((p) => {
            const st = String(p.payStatus).toUpperCase();
            const isUn = st === 'UNPAID' || st === 'PENDING_PAY';
            const isPaidRow = st === 'PAID';
            const isPayuniRow = String(p.payMethod || '') === 'ONLINE_PAYUNi';
            const rowLocked = bibInfo.confirmed || isFinishedEv;
            const grpRole = p.groupCode ? C.getParticipantGroupRole(p, parts) : '';
            return `
              <div class="p-3 space-y-2 text-xs ${isUn ? 'bg-rose-50/90' : 'bg-white'}">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
                    <input type="checkbox" class="z1-cb z1-cb-mobile" value="${C.escapeHtml(p.participantId)}" ${isUn && !rowLocked ? '' : 'disabled'} />
                    <span class="font-black text-sm text-slate-900 whitespace-nowrap">${C.escapeHtml(p.name)}</span>
                    ${grpRole === 'leader' ? '<span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">👑 團長</span>' : (grpRole === 'member' ? '<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">👥 組員</span>' : '')}
                    <span class="px-1.5 py-0.5 rounded-full font-bold text-[10px] ${isUn ? 'bg-rose-600 text-white' : (isPaidRow ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600')}">${C.escapeHtml(st)}</span>
                  </div>
                  <span class="mono font-black text-slate-900 shrink-0">${p.bibNumber ? C.escapeHtml(p.bibNumber) : '<span class="text-slate-400 font-normal">未配</span>'}</span>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-600">
                  <span>組別：<b class="text-slate-800">${C.escapeHtml(catMap.get(p.catId) || p.catId)}</b></span>
                  <span class="mono font-bold text-slate-900">NT$${Number(p.totalAmount).toLocaleString()}</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px] mono text-slate-600">
                  <span>末五碼/單號：<b>${C.escapeHtml(p.remittanceLast5 || p.merTradeNo || '-')}</b></span>
                  ${p.groupName ? `<span class="text-slate-500 font-sans">· ${C.escapeHtml(p.groupName)}</span>` : ''}
                  ${String(p.remark || '').includes('[早鳥價]') ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] font-sans">🐤 早鳥價</span>' : ''}
                </div>
                <div class="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/70">
                  ${!rowLocked && isUn
                    ? (p.groupCode
                      ? `<button data-group-paid="${C.escapeHtml(p.groupCode)}" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black">👥 整團入帳</button>`
                      : `<button data-mark-paid="${p.participantId}" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold">✅ 入帳</button>`)
                    : ''}
                  ${!rowLocked && isPaidRow && !isPayuniRow
                    ? `<button data-revert-unpaid="${p.participantId}" class="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold">↩️ 退回未入帳</button>`
                    : ''}
                  <button data-edit-part="${p.participantId}" ${rowLocked ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg font-bold ${rowLocked ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-sky-600 hover:bg-sky-500 text-white'}">✏️ 修改</button>
                  <button data-del-part="${p.participantId}" ${rowLocked ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg font-bold ${rowLocked ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-rose-100 hover:bg-rose-200 text-rose-700'}">🗑️ 刪除</button>
                </div>
              </div>`;
          }).join('') || '<div class="p-6 text-center text-slate-400 text-xs">尚無符合條件之已報名選手</div>'}
        </div>
        ${buildZ1PagerHtml('z1ReconPager', reconFiltered.length, curPage, pageSize)}`;
          }

          return `
        <!-- 桌機／平板版：寬表＋水平捲動保護（分頁渲染） -->
        <div class="overflow-x-auto">
        <table class="min-w-[760px] w-full text-xs text-left">
          <thead class="bg-slate-100 border-b">
            <tr>
              <th class="p-2 w-8"><input type="checkbox" id="z1CheckAll" /></th>
              <th class="p-2 whitespace-nowrap">區分</th><th class="p-2 whitespace-nowrap">號碼布</th><th class="p-2 min-w-[130px] whitespace-nowrap">姓名</th>
              <th class="p-2 whitespace-nowrap">組別</th><th class="p-2 whitespace-nowrap">金額</th><th class="p-2 whitespace-nowrap">匯款／單號</th><th class="p-2 whitespace-nowrap">操作</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            ${pageSlice.map((p) => {
              const st = String(p.payStatus).toUpperCase();
              const isUn = st === 'UNPAID' || st === 'PENDING_PAY';
              const isPaidRow = st === 'PAID';
              const isPayuniRow = String(p.payMethod || '') === 'ONLINE_PAYUNi';
              const rowLocked = bibInfo.confirmed || isFinishedEv;
              const grpRole = p.groupCode ? C.getParticipantGroupRole(p, parts) : '';
              return `
                <tr class="${isUn ? 'bg-rose-50/90' : ''}">
                  <td class="p-2"><input type="checkbox" class="z1-cb z1-cb-desktop" value="${C.escapeHtml(p.participantId)}" ${isUn && !rowLocked ? '' : 'disabled'} /></td>
                  <td class="p-2 whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded-full font-bold ${isUn ? 'bg-rose-600 text-white' : (isPaidRow ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600')}">${C.escapeHtml(st)}</span>
                    <div class="text-[10px] text-slate-500 mt-0.5">${C.escapeHtml(p.payMethod || 'MANUAL_ATM')}</div>
                  </td>
                  <td class="p-2 mono font-black whitespace-nowrap">${p.bibNumber ? C.escapeHtml(p.bibNumber) : '<span class="text-slate-400 font-normal">未配</span>'}</td>
                  <td class="p-2 min-w-[130px]">
                    <div class="font-bold flex items-center gap-1 whitespace-nowrap">
                      <span>${C.escapeHtml(p.name)}</span>
                      ${grpRole === 'leader' ? '<span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">👑 團長</span>' : (grpRole === 'member' ? '<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">👥 組員</span>' : '')}
                    </div>
                    ${p.groupName ? `<div class="text-[10px] text-slate-500 whitespace-nowrap">${C.escapeHtml(p.groupName)}</div>` : ''}
                  </td>
                  <td class="p-2 whitespace-nowrap">${C.escapeHtml(catMap.get(p.catId) || p.catId)}</td>
                  <td class="p-2 mono font-bold whitespace-nowrap">
                    <div>NT$${Number(p.totalAmount).toLocaleString()}</div>
                    ${String(p.remark || '').includes('[早鳥價]') ? '<div class="mt-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] inline-block">🐤 早鳥價</div>' : ''}
                  </td>
                  <td class="p-2 mono text-[11px] whitespace-nowrap">
                    <div>${C.escapeHtml(p.remittanceLast5 || p.merTradeNo || '-')}</div>
                    ${p.groupCode ? `<div class="mt-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 font-bold text-[10px] inline-block">👥 團報統一匯款</div>` : ''}
                    ${C.isBundleOrderCode(p.merTradeNo) ? `<div class="mt-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold text-[10px] inline-block">📦 合併單 ${C.escapeHtml(p.merTradeNo)}</div>` : ''}
                  </td>
                  <td class="p-2 whitespace-nowrap">
                    <div class="flex flex-wrap gap-1">
                      ${!rowLocked && isUn
                        ? (p.groupCode
                          ? `<button data-group-paid="${C.escapeHtml(p.groupCode)}" class="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-black">👥 整團入帳</button>`
                          : `<button data-mark-paid="${p.participantId}" class="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold">✅ 入帳</button>`)
                        : ''}
                      ${!rowLocked && isPaidRow && !isPayuniRow
                        ? `<button data-revert-unpaid="${p.participantId}" class="px-2 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold" title="退回未入帳狀態">↩️ 退回未入帳</button>`
                        : ''}
                      <button data-edit-part="${p.participantId}" ${rowLocked ? 'disabled' : ''} class="px-2 py-1 rounded font-bold ${rowLocked ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-sky-600 hover:bg-sky-500 text-white'}">✏️ 修改</button>
                      <button data-del-part="${p.participantId}" ${rowLocked ? 'disabled' : ''} class="px-2 py-1 rounded font-bold ${rowLocked ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-rose-100 hover:bg-rose-200 text-rose-700'}">🗑️ 刪除</button>
                    </div>
                  </td>
                </tr>`;
            }).join('') || '<tr><td colspan="8" class="p-6 text-center text-slate-400">尚無符合條件之已報名選手</td></tr>'}
          </tbody>
        </table>
        </div>
        ${buildZ1PagerHtml('z1ReconPager', reconFiltered.length, curPage, pageSize)}`;
        })()}
      </div>`;

    const btnRefreshRecon = $('#btnZ1RefreshRecon');
    if (btnRefreshRecon) {
      btnRefreshRecon.onclick = async () => {
        btnRefreshRecon.disabled = true;
        btnRefreshRecon.textContent = '⏳ 同步中…';
        try {
          if (typeof App.syncBidirectional === 'function') {
            await App.syncBidirectional(false);
          }
        } finally {
          if (btnRefreshRecon.isConnected) {
            btnRefreshRecon.disabled = false;
            btnRefreshRecon.textContent = '🔄 刷新最新雲端名單';
          }
        }
      };
    }
    const reconSearchEl = $('#z1ReconSearch');
    if (reconSearchEl) {
      C.bindFastInput(reconSearchEl, (e) => {
        App.State.z1ReconSearch = e.target.value;
        App.State.z1ReconPage = 1;
        const pos = e.target.selectionStart;
        renderZ1Recon(App, ev, targetSelector);
        const inp = $('#z1ReconSearch');
        if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (_) {} }
      }, 220);
    }
    $$('[data-recon-filter]').forEach((b) => {
      b.onclick = () => {
        App.State.z1ReconFilter = b.dataset.reconFilter || 'all';
        App.State.z1ReconPage = 1;
        renderZ1Recon(App, ev, targetSelector);
      };
    });
    bindZ1Pager('z1ReconPager', App.State._z1ReconFilteredCount || sorted.length, App.State.z1ReconPage || 1, App.State.z1ReconPageSize || 50, (p, sz) => {
      App.State.z1ReconPage = p;
      App.State.z1ReconPageSize = sz;
      renderZ1Recon(App, ev, targetSelector);
    });

    // 🏦 銀行對帳單自動比對核銷互動綁定
    let bankMatchCache = null;
    if ($('#btnZ1ToggleBankRecon')) {
      $('#btnZ1ToggleBankRecon').onclick = () => $('#z1BankReconBox')?.classList.toggle('hidden');
    }
    if ($('#btnZ1CloseBankRecon')) {
      $('#btnZ1CloseBankRecon').onclick = () => $('#z1BankReconBox')?.classList.add('hidden');
    }
    if ($('#z1BankFileInput')) {
      $('#z1BankFileInput').onchange = async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          let csvText = '';
          if (/\.xlsx?$/i.test(f.name) && global.XLSX) {
            const wb = global.XLSX.read(await f.arrayBuffer(), { type: 'array' });
            const ws = wb.Sheets[wb.SheetNames[0]];
            csvText = global.XLSX.utils.sheet_to_csv(ws);
          } else {
            csvText = await f.text();
          }
          const ta = $('#z1BankPasteInput');
          if (ta) ta.value = csvText;
          App.toast(`📄 已載入銀行明細檔（${f.name}），請點擊「🔍 開始自動比對」`, 'info');
        } catch (err) {
          App.toast(`❌ 讀取對帳單失敗：${err.message || err}`, 'error');
        }
      };
    }
    if ($('#btnZ1RunBankMatch')) {
      $('#btnZ1RunBankMatch').onclick = () => {
        const raw = $('#z1BankPasteInput')?.value || '';
        const bankRows = parseBankCsvText(raw);
        const prev = $('#z1BankMatchPreview');
        const commitBtn = $('#btnZ1CommitBankMatch');
        if (!bankRows.length) {
          bankMatchCache = null;
          if (commitBtn) commitBtn.disabled = true;
          if (prev) prev.innerHTML = '<div class="text-rose-700 font-bold">⚠️ 未解析出有效匯款列，請確認每列至少包含「5 碼帳號末五碼」與「大於 0 之入帳金額」。</div>';
          return;
        }
        const res = matchBankRowsToUnpaid(bankRows, unpaid);
        bankMatchCache = res;
        const hitIds = [
          ...res.exactMatches.flatMap((m) => m.participantIds),
          ...res.groupMatches.flatMap((m) => m.participantIds)
        ];
        const hitAmount = res.exactMatches.reduce((s, m) => s + m.amount, 0) + res.groupMatches.reduce((s, m) => s + m.amount, 0);
        if (commitBtn) {
          commitBtn.disabled = hitIds.length === 0;
          commitBtn.textContent = hitIds.length ? `✅ 一鍵入帳 ${hitIds.length} 人 (NT$${hitAmount.toLocaleString()})` : '✅ 一鍵批次入帳';
        }
        if (prev) {
          prev.innerHTML = `
            <div class="space-y-2">
              <div class="flex flex-wrap gap-2 font-black">
                <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">✅ 個人唯一命中：${res.exactMatches.length} 筆</span>
                <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-950">👥 整團命中：${res.groupMatches.length} 團</span>
                <span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800">⚠️ 撞號/金額不符：${res.conflicts.length} 筆</span>
                <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700">未對應：${res.unmatched.length} 筆</span>
              </div>
              ${res.groupMatches.length ? `<div class="p-2 rounded bg-amber-50 border border-amber-200"><div class="font-black text-amber-950 mb-1">👥 整團命中明細</div>${res.groupMatches.map((m) => `<div>・<b>${C.escapeHtml(m.group.groupName)}</b> (${m.group.groupCode}) · ${m.participantIds.length} 人 · 末五碼 <b class="mono">${m.row.last5}</b> · <b class="mono">NT$${m.amount.toLocaleString()}</b></div>`).join('')}</div>` : ''}
              ${res.exactMatches.length ? `<div class="p-2 rounded bg-emerald-50 border border-emerald-200"><div class="font-black text-emerald-900 mb-1">✅ 個人唯一命中明細（前 20 筆）</div>${res.exactMatches.slice(0, 20).map((m) => `<div>・<b>${C.escapeHtml(m.participant.name)}</b> · 末五碼 <b class="mono">${m.row.last5}</b> · <b class="mono">NT$${m.amount.toLocaleString()}</b></div>`).join('')}${res.exactMatches.length > 20 ? `<div class="text-slate-500 mt-1">…其餘 ${res.exactMatches.length - 20} 筆皆已完全吻合</div>` : ''}</div>` : ''}
              ${res.conflicts.length ? `<div class="p-2 rounded bg-rose-50 border border-rose-200"><div class="font-black text-rose-800 mb-1">⚠️ 需人工確認（不自動入帳）</div>${res.conflicts.map((c) => `<div>・第 ${c.row.rowNo} 列 末五碼 <b class="mono">${c.row.last5}</b> NT$${c.row.amount.toLocaleString()} → ${C.escapeHtml(c.reason)}</div>`).join('')}</div>` : ''}
            </div>`;
        }
      };
    }
    if ($('#btnZ1CommitBankMatch')) {
      $('#btnZ1CommitBankMatch').onclick = async () => {
        if (!bankMatchCache) return;
        const hitIds = [
          ...bankMatchCache.exactMatches.flatMap((m) => m.participantIds),
          ...bankMatchCache.groupMatches.flatMap((m) => m.participantIds)
        ];
        if (!hitIds.length) return App.toast('無可自動入帳之唯一命中項目', 'warn');
        await markParticipantsPaid(App, hitIds, `銀行對帳單自動核銷 ${hitIds.length} 人`, { requireConfirm: true });
        bankMatchCache = null;
      };
    }
    // 同步桌機／手機雙視圖 Checkbox，防止全選後取消勾選時隱藏版本仍勾選造成未繳費誤入帳
    $$('.z1-cb').forEach((cb) => {
      cb.onchange = () => {
        const val = cb.value;
        const state = cb.checked;
        $$('.z1-cb').forEach((other) => {
          if (other !== cb && other.value === val && !other.disabled) other.checked = state;
        });
      };
    });
    if ($('#z1CheckAll')) {
      $('#z1CheckAll').onchange = (e) => $$('.z1-cb:not(:disabled)').forEach((c) => { c.checked = e.target.checked; });
    }
    $$('[data-bundle-paid]').forEach((b) => {
      b.onclick = () => markBundlePaid(App, b.dataset.bundlePaid);
    });
    const expBundleBtn = document.getElementById('btnZ1ExportBundleXlsx');
    if (expBundleBtn) {
      expBundleBtn.onclick = () => {
        const allB = C.summarizeBundleOrders({ participants: App.State.participants, events: App.State.events, categories: App.State.categories });
        exportBundleReconExcel(App, ev, allB.filter((x) => x.eventIds.includes(ev.eventId)));
      };
    }
    $$('[data-mark-paid]').forEach((b) => {
      b.onclick = () => markParticipantsPaid(App, [b.dataset.markPaid]);
    });
    $$('[data-revert-unpaid]').forEach((b) => {
      b.onclick = async () => {
        if (C.isEventBibConfirmed(ev) || ev.status === 'finished') {
          return App.toast('🔒 本場已完成最終配號鎖定，請先「臨時解鎖補登」', 'error');
        }
        const pid = b.dataset.revertUnpaid;
        const p = App.State.participants.find((x) => x.participantId === pid);
        if (!p) return;
        if (String(p.payMethod || '') === 'ONLINE_PAYUNi') {
          return App.toast('🔒 線上金流已成功入帳之紀錄不可退回未入帳', 'error');
        }
        if (!confirm(`確定要將選手「${p.name}」退回「未入帳 (UNPAID)」狀態嗎？`)) return;
        p.payStatus = 'UNPAID';
        p.paidAt = '';
        await C.TurDB.put('participants', p);
        await App.enqueueSync('updateParticipant', { participantId: p.participantId, payStatus: 'UNPAID', paidAt: '' });
        z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
        App.rebuildIndices(ev.eventId);
        App.renderAll();
        App.toast(`↩️ 已將 ${p.name} 退回未入帳狀態`, 'warn');
      };
    });
    $$('[data-edit-part]').forEach((b) => {
      b.onclick = () => {
        if (C.isEventBibConfirmed(ev) || ev.status === 'finished') {
          return App.toast('🔒 本場已完成最終配號鎖定，請先點擊「🔓 臨時解鎖補登」再編輯選手資料', 'error');
        }
        openEditParticipantModal(App, ev, b.dataset.editPart);
      };
    });
    $$('[data-del-part]').forEach((b) => {
      b.onclick = async () => {
        if (C.isEventBibConfirmed(ev) || ev.status === 'finished') {
          return App.toast('🔒 本場已完成最終配號鎖定，請先點擊「🔓 臨時解鎖補登」再刪除選手', 'error');
        }
        const pid = b.dataset.delPart;
        const target = App.State.participants.find((x) => x.participantId === pid);
        if (!target) return;
        const isPaid = String(target.payStatus).toUpperCase() === 'PAID';
        const hasLogs = target.bibNumber && App.State.timingLogs.some((l) => l.eventId === ev.eventId && l.bibNumber === target.bibNumber && l.isValid !== false);
        if (isPaid || hasLogs) {
          const typed = prompt(`🔒 階段 2/4 資料防呆保護！\n選手「${target.name}」${isPaid ? '【已繳費 PAID】' : ''}${hasLogs ? '【已有賽道感應紀錄】' : ''}。\n為避免誤刪帳務與成績，請輸入選手完整姓名「${target.name}」以確認永久刪除：`);
          if (typed !== target.name) return App.toast('姓名輸入不符，已安全取消刪除', 'info');
        } else {
          if (!confirm(`⚠️ 確定要永久刪除待繳費選手「${target.name} (${target.participantId})」嗎？此動作將同步刪除雲端該筆紀錄並釋出唯一鍵，允許重新報名。`)) return;
        }
        // 效能優化：按鈕上鎖＋立即移除本機資料與畫面重繪，採精準單筆 deleteParticipant API 直寫，不阻塞畫面亦不觸發全表同步
        const origTxt = b.textContent;
        b.disabled = true;
        b.textContent = '⏳ 刪除中…';
        App.State.participants = App.State.participants.filter((x) => x.participantId !== pid);
        await C.TurDB.remove('participants', pid);
        const staleQids = [];
        for (const q of (App.State.syncQueue || [])) {
          if (q.action === 'updateParticipant' && q.payload?.participantId === pid) {
            staleQids.push(q.qid);
          } else if (q.action === 'registerRunner' && Array.isArray(q.payload?.runners)) {
            const remaining = q.payload.runners.filter((r) => r && r.participantId !== pid);
            if (remaining.length === 0) {
              staleQids.push(q.qid);
            } else if (remaining.length !== q.payload.runners.length) {
              q.payload.runners = remaining;
              await C.TurDB.put('syncQueue', q);
            }
          }
        }
        if (staleQids.length) {
          await C.TurDB.bulkRemove('syncQueue', staleQids);
          const staleSet = new Set(staleQids);
          App.State.syncQueue = App.State.syncQueue.filter((x) => !staleSet.has(x.qid));
        }
        z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
        App.rebuildIndices(ev.eventId);
        renderZ1Recon(App, ev, targetSelector);

        let cloudNote = '';
        if (App.State.syncMode === 'cloud' && C.isValidGasUrl(App.State.gasUrl) && navigator.onLine) {
          try {
            const delRes = await C.gasPost(App.State.gasUrl, { action: 'deleteParticipant', participantId: pid }, { timeoutMs: 18000 });
            if (delRes && delRes.ok) {
              cloudNote = '（☁️ 雲端已即時刪除）';
            } else {
              await App.enqueueSync('deleteParticipant', { participantId: pid }, false);
              cloudNote = '（⚠️ 已排入雲端待刪佇列）';
            }
          } catch (_) {
            await App.enqueueSync('deleteParticipant', { participantId: pid }, false);
            cloudNote = '（⚠️ 已排入雲端待刪佇列）';
          }
        } else {
          await App.enqueueSync('deleteParticipant', { participantId: pid }, false);
          cloudNote = '（📴 離線暫存待同步刪除）';
        }
        App.toast(`🗑️ 已刪除選手 ${target.name}，已釋出有效唯一鍵並可重新報名${cloudNote}`, 'warn');
      };
    });
    $('#btnZ1BatchPaid').onclick = () => {
      const visibleSelector = (typeof window !== 'undefined' && window.innerWidth < 640) ? '.z1-cb-mobile:checked' : '.z1-cb-desktop:checked';
      let checkedEls = $$(visibleSelector);
      if (!checkedEls.length) checkedEls = $$('.z1-cb:checked');
      const ids = [...new Set(checkedEls.map((c) => c.value))];
      if (!ids.length) return App.toast('請先勾選未繳費選手', 'warn');
      markParticipantsPaid(App, ids);
    };
    $$('[data-group-paid]').forEach((b) => {
      b.onclick = () => {
        if (C.isEventBibConfirmed(ev) || ev.status === 'finished') {
          return App.toast('🔒 本場已完成最終配號鎖定或結案，請先「臨時解鎖補登」', 'error');
        }
        const gc = b.dataset.groupPaid;
        const ids = parts.filter((p) => p.groupCode === gc && ['UNPAID', 'PENDING_PAY'].includes(String(p.payStatus).toUpperCase())).map((p) => p.participantId);
        if (!ids.length) return App.toast(`團報 ${gc} 目前無待對帳之未繳費成員`, 'info');
        markParticipantsPaid(App, ids, `整團 ${gc} 共 ${ids.length} 人`);
      };
    });
    $('#btnZ1AutoBib').onclick = () => App.autoAssignBibsForEvent(ev.eventId);
    if ($('#btnZ1ReassignAllBib')) $('#btnZ1ReassignAllBib').onclick = () => App.reassignAllBibsForEvent(ev.eventId);
    if ($('#btnZ1ConfirmFinalBib')) $('#btnZ1ConfirmFinalBib').onclick = () => App.confirmFinalBibsForEvent(ev.eventId);
    if ($('#btnZ1UnlockFinalBib')) $('#btnZ1UnlockFinalBib').onclick = () => App.unlockBibConfirmation(ev.eventId);
    if ($('#btnZ1CancelUnpaid')) {
      $('#btnZ1CancelUnpaid').onclick = async () => {
        if (!unpaid.length) return;
        if (!confirm(`⚠️ 確定將本場尚未繳費的 ${unpaid.length} 筆報名全數轉列為「CANCELLED（逾期取消）」嗎？\n\n已繳費選手不受影響，取消後可乾淨執行最終配號確認。`)) return;
        for (const p of unpaid) {
          p.payStatus = 'CANCELLED';
          await App.enqueueSync('updateParticipant', { participantId: p.participantId, payStatus: 'CANCELLED' }, false);
        }
        await C.TurDB.bulkPut('participants', unpaid);
        if (App.isCloudSyncEnabled?.()) App.syncPushNow(true);
        App.rebuildIndices(ev.eventId);
        App.renderAll();
        App.toast(`🧹 已將 ${unpaid.length} 筆逾期未繳費名單轉列取消`, 'warn');
      };
    }
    $('#btnZ1ExportPaidXlsx').onclick = () => exportPaidRoster(App, ev, 'xlsx');
    $('#btnZ1ExportPaidCsv').onclick = () => exportPaidRoster(App, ev, 'csv');
    if ($('#btnZ1BibInfoToggle')) {
      $('#btnZ1BibInfoToggle').onclick = () => $('#z1BibRulePopover')?.classList.toggle('hidden');
    }
    if ($('#btnZ1CopyPublicRosterLink')) {
      $('#btnZ1CopyPublicRosterLink').onclick = async () => {
        const base = (App.getPublicSiteUrl ? App.getPublicSiteUrl() : `${location.origin}${location.pathname}`).replace(/\/?$/, '/');
        const rosterUrl = `${base}?event=${encodeURIComponent(ev.eventId)}&roster=1`;
        try {
          await navigator.clipboard.writeText(rosterUrl);
          App.toast(`🔗 已複製公開名單連結：${rosterUrl}`, 'success');
        } catch (_) {
          prompt('請複製公開名單連結：', rosterUrl);
        }
      };
    }
    $('#btnZ1ExportXlsx').onclick = () => export3SheetExcel(App, ev, false);
    $('#btnZ1ExportChipCsv').onclick = () => exportChipCsv(App, ev);
    $('#btnZ1ToggleExtCsv').onclick = () => $('#z1ExtImportBox').classList.toggle('hidden');

    // 下載標準 Excel / CSV 外部匯入範本
    const buildExtSampleRows = () => {
      const evCats = App.State.categories.filter((c) => c.eventId === ev.eventId);
      const c1 = evCats[0]?.name || '50K 超馬組';
      const c2 = evCats[1]?.name || c1;
      return [
        ['姓名', '身分證', '性別', '組別', '號碼布', '國籍', '出生年月日', '手機', 'Email', '晶片UID', '跑團'],
        ['林大為', 'A128877661', 'M', c1, '', 'TWN', '1988-06-15', '0912345678', 'lin@example.com', '', '外場報名'],
        ['陳小美', 'F229988772', 'F', c2, '', 'TWN', '1992-03-20', '0922334455', 'mei@example.com', '', '外場報名']
      ];
    };
    $('#btnZ1DlExtXlsx').onclick = async () => {
      const rows = buildExtSampleRows();
      await C.ensureExternalLib('xlsx');
      if (global.XLSX) {
        const wb = global.XLSX.utils.book_new();
        global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.aoa_to_sheet(rows), '外部選手名單範本');
        global.XLSX.writeFile(wb, `TUR_外部名單匯入範本_${ev.eventId}.xlsx`);
        App.toast('📥 已下載標準 Excel 匯入範本 (.xlsx)', 'success');
      } else {
        $('#btnZ1DlExtCsv').click();
      }
    };
    $('#btnZ1DlExtCsv').onclick = () => {
      const rows = buildExtSampleRows();
      const csv = '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
      downloadText(`TUR_外部名單匯入範本_${ev.eventId}.csv`, csv, 'text/csv;charset=utf-8');
      App.toast('📄 已下載標準 CSV 匯入範本 (.csv)', 'success');
    };

    let extRawMatrix = null;
    let extParsedResult = null;
    const parseRawTextToMatrix = (raw) => raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/,|\t/).map((s) => s.trim()));

    const runExtPreview = () => {
      const raw = $('#z1ExtCsvText').value.trim();
      const matrix = extRawMatrix || (raw ? parseRawTextToMatrix(raw) : []);
      if (!matrix.length) {
        App.toast('請先上傳 Excel/CSV 檔，或於文字框貼上名單內容', 'warn');
        return null;
      }
      extParsedResult = C.parseExternalRosterRows({
        rawRows: matrix, event: ev, categories: App.State.categories, existingParticipants: App.State.participants
      });
      const sm = extParsedResult.summary;
      const allClean = sm.total > 0 && sm.invalid === 0;
      const runBtn = $('#btnZ1RunExtImport');
      if (runBtn) {
        runBtn.disabled = !allClean;
        runBtn.textContent = allClean ? `✅ 全批無誤匯入 (${sm.ready} 筆)` : `🔒 有 ${sm.invalid} 筆異常（禁止匯入）`;
      }
      const box = $('#z1ExtPreviewBox');
      box.classList.remove('hidden');
      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="font-black text-indigo-950">🔍 全批檢核結果（共 ${sm.total} 列｜${extParsedResult.hasHeader ? '已自動對應表頭欄位' : '採標準欄位順序解析'}）</div>
          <div class="flex flex-wrap gap-1.5 mono font-bold text-[11px]">
            <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">✅ 驗證通過 ${sm.ready}</span>
            <span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800">❌ 異常須修正 ${sm.invalid}</span>
          </div>
        </div>
        ${sm.invalid > 0
          ? `<div class="p-2.5 rounded-xl bg-rose-50 border-2 border-rose-400 text-rose-900 font-black text-xs">🚫 本批名單共有 ${sm.invalid} 筆異常，已鎖定禁止存檔（不可部分匯入）！請依下方「備註／檢核結果」修正原檔後重新上傳，待全批 0 錯誤始可一次性寫入。</div>`
          : `<div class="p-2.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-emerald-900 font-black text-xs">✅ 全批 ${sm.ready} 筆資料驗證 100% 無誤！請點選上方「✅ 全批無誤匯入」一次性原子寫入系統。</div>`}
        <div class="max-h-[420px] overflow-auto border rounded-xl">
          <table class="min-w-[680px] w-full text-xs text-left">
            <thead class="bg-slate-100 sticky top-0 z-10 border-b">
              <tr>
                <th class="p-2.5 whitespace-nowrap">列</th>
                <th class="p-2.5 whitespace-nowrap">檢核狀態</th>
                <th class="p-2.5 min-w-[110px] whitespace-nowrap">姓名</th>
                <th class="p-2.5 whitespace-nowrap">身分證</th>
                <th class="p-2.5 whitespace-nowrap">性別</th>
                <th class="p-2.5 whitespace-nowrap">生日</th>
                <th class="p-2.5 whitespace-nowrap">對應組別</th>
                <th class="p-2.5 whitespace-nowrap">號碼布</th>
                <th class="p-2.5 min-w-[260px]">備註 / 檢核結果（具體需修改項目）</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${extParsedResult.items.map((it) => `
                <tr class="${it.status === 'invalid' ? 'bg-rose-50' : ''}">
                  <td class="p-2 mono text-slate-400 whitespace-nowrap">#${it.rowNum}</td>
                  <td class="p-2 font-bold whitespace-nowrap">${it.status === 'ready' ? '<span class="text-emerald-700">✅ 通過</span>' : '<span class="text-rose-700">❌ 異常</span>'}</td>
                  <td class="p-2 font-bold min-w-[110px] whitespace-nowrap">${C.escapeHtml(it.data.name || '-')}</td>
                  <td class="p-2 mono whitespace-nowrap">${C.escapeHtml(it.data.idCard || '-')}</td>
                  <td class="p-2 mono whitespace-nowrap">${C.escapeHtml(it.data.gender || '-')}</td>
                  <td class="p-2 mono whitespace-nowrap">${C.escapeHtml(it.data.birthday || '-')}</td>
                  <td class="p-2 whitespace-nowrap">${C.escapeHtml(it.data.categoryName)}</td>
                  <td class="p-2 mono whitespace-nowrap">${it.data.bibNumber ? C.escapeHtml(it.data.bibNumber) : '<span class="text-indigo-600">(自動配號)</span>'}</td>
                  <td class="p-2 text-[11px] leading-relaxed ${it.errors.length ? 'text-rose-700 font-bold' : 'text-emerald-700 font-semibold'}">${C.escapeHtml(it.errors.join('；') || '驗證無誤')}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
      return extParsedResult;
    };

    $('#z1ExtCsvText').oninput = () => {
      extRawMatrix = null;
      if ($('#btnZ1RunExtImport')) $('#btnZ1RunExtImport').disabled = true;
    };
    $('#z1ExtCsvFile').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        if (/\.(xlsx|xls)$/i.test(f.name)) await C.ensureExternalLib('xlsx');
        if (/\.(xlsx|xls)$/i.test(f.name) && global.XLSX) {
          const buf = await f.arrayBuffer();
          const wb = global.XLSX.read(buf, { type: 'array' });
          const sheet = wb.Sheets[wb.SheetNames[0]];
          extRawMatrix = global.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
          $('#z1ExtCsvText').value = extRawMatrix.map((r) => r.join(',')).join('\n');
        } else {
          const txt = await f.text();
          extRawMatrix = typeof C.parseDelimitedTextToMatrix === 'function' ? C.parseDelimitedTextToMatrix(txt) : null;
          $('#z1ExtCsvText').value = txt;
        }
        runExtPreview();
      } catch (err) {
        extRawMatrix = null;
        App.toast(`⚠️ 檔案解析失敗：${err?.message || '請確認檔案未加密或損毀'}`, 'error');
      }
    };
    $('#btnZ1PreviewExtImport').onclick = () => runExtPreview();

    $('#btnZ1RunExtImport').onclick = async () => {
      const parsed = runExtPreview();
      if (!parsed || !parsed.items.length) return;
      if (parsed.summary.invalid > 0) {
        return App.toast(`🚫 禁止存檔：尚有 ${parsed.summary.invalid} 筆資料異常，須全批 0 錯誤才可一次性寫入！`, 'error');
      }
      const runBtn = $('#btnZ1RunExtImport');
      if (runBtn) { runBtn.disabled = true; runBtn.textContent = '⏳ 全批原子寫入中…'; }
      const autoBib = $('#z1ExtAutoBib').checked;
      // 狀態一致性：匯入名單一律預設為「未報到」
      const checkinStatus = 'pending';
      const raceStatus = 'dns';

      const added = [];
      const needBibIds = [];
      const now = C.formatDateTime();

      for (let i = 0; i < parsed.items.length; i++) {
        const it = parsed.items[i];
        const d = it.data;
        const split = C.splitFullName(d.name);
        const rec = {
          participantId: `EXT-${Date.now().toString().slice(-6)}-${i}`,
          eventId: ev.eventId, catId: d.catId, bibNumber: d.bibNumber,
          groupCode: '', groupName: d.groupName || '外部名單匯入',
          name: d.name, lastName: split.lastName, firstName: split.firstName,
          idCard: d.idCard, gender: d.gender, birthday: d.birthday, age: C.calcAge(d.birthday) || 35,
          nationality: d.nationality || 'TWN', phone: d.phone, email: d.email, city: '',
          emergencyName: '', emergencyPhone: '', diet: '葷',
          remark: d.remark || '外部名單匯入',
          totalAmount: d.fee, addonsDetail: '[]', customFieldsJson: '{}',
          payMethod: 'EXTERNAL_IMPORT', remittanceLast5: '', merTradeNo: '',
          payStatus: 'PAID', paymentType: 'EXTERNAL', tradeNo: '', payInfo: '外部名單匯入', paidAt: now,
          chipUid: d.chipUid, checkinStatus, raceStatus, penaltySeconds: 0, createdAt: now
        };
        App.State.participants.push(rec);
        added.push(rec);
        if (autoBib && !rec.bibNumber) needBibIds.push(rec.participantId);
      }

      if (added.length) {
        await C.TurDB.bulkPut('participants', added);
        await App.enqueueSync('registerRunner', { runners: added, skipMail: true });
      }
      if (needBibIds.length) await App.autoAssignBibsForEvent(ev.eventId, needBibIds);
      z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
      App.rebuildIndices(ev.eventId);
      App.renderAll();
      App.toast(`📥 全批防呆匯入完成！已一次性寫入 ${added.length} 位選手（報到狀態一律預設未報到）`, 'success');
    };
  }

  function openEditParticipantModal(App, ev, pid) {
    const p = App.State.participants.find((x) => x.participantId === pid);
    if (!p) return;
    const cats = App.State.categories.filter((c) => c.eventId === ev.eventId);
    $('#epId').value = p.participantId;
    $('#epSubtitle').textContent = `報名序號：${p.participantId} · 所屬活動：${ev.nameZh}`;
    $('#epName').value = p.name || '';
    $('#epCatId').innerHTML = cats.map((c) => `<option value="${c.catId}" ${c.catId === p.catId ? 'selected' : ''}>${C.escapeHtml(c.name)} ($${c.fee})</option>`).join('');
    $('#epBib').value = p.bibNumber || '';
    // 僅在單筆編輯/修改視窗顯示明文身分證與電話
    $('#epIdCard').value = String(p.idCard || '').toUpperCase();
    $('#epIdCard').placeholder = '10 碼英數字（明文編輯）';
    $('#epGender').value = p.gender || 'M';
    $('#epBirthday').value = C.normalizeExcelDate(p.birthday) || p.birthday || '';
    $('#epNat').value = p.nationality || 'TWN';
    $('#epPhone').value = p.phone || '';
    $('#epEmail').value = p.email || '';
    $('#epCity').value = p.city || '';
    $('#epDiet').value = C.normalizeDietValue(p.diet) || '葷';
    $('#epGroupName').value = p.groupName || '';
    if ($('#epGroupCode')) $('#epGroupCode').value = p.groupCode || '';
    if ($('#epAddonsDetail')) {
      const adArr = C.parseJsonSafe(p.addonsDetail, []);
      $('#epAddonsDetail').value = Array.isArray(adArr) && adArr.length ? adArr.join('、') : '';
    }
    $('#epEmergName').value = p.emergencyName || '';
    $('#epEmergPhone').value = p.emergencyPhone || '';
    $('#epChipUid').value = p.chipUid || '';
    $('#epAmount').value = Number(p.totalAmount || 0);
    $('#epLast5').value = p.remittanceLast5 || '';
    const wasPaid = String(p.payStatus || '').toUpperCase() === 'PAID';
    const isPayuniPaid = wasPaid && String(p.payMethod || '') === 'ONLINE_PAYUNi';
    const isSuper = App.State.currentUser?.role === 'super_admin';
    $('#epPayStatus').value = String(p.payStatus || 'UNPAID').toUpperCase();
    $('#epRemark').value = p.remark || '';

    // 線上金流成功者金額與入帳狀態維持鎖定；ATM 轉帳在解鎖狀態下恢復可自由修改
    const setFeeLock = (locked) => {
      ['#epCatId', '#epAmount', '#epLast5', '#epPayStatus'].forEach((sel) => {
        const el = $(sel);
        if (el) {
          el.disabled = locked;
          el.classList.toggle('bg-slate-100', locked);
          el.classList.toggle('cursor-not-allowed', locked);
        }
      });
    };
    setFeeLock(isPayuniPaid);

    const schema = C.parseJsonSafe(ev.formSchemaJson, C.defaultFormSchema());
    const cfDefs = Array.isArray(schema.customFields) ? schema.customFields : [];
    const cfVals = C.parseJsonSafe(p.customFieldsJson, {});
    const cfBox = $('#epCustomFieldsBox');
    if (cfBox) {
      const lockBanner = isPayuniPaid
        ? `<div class="mb-2.5 p-2.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 text-[11px] flex flex-wrap items-center justify-between gap-2">
            <span>🔒 <b>線上金流已入帳保護</b>：金額與入帳狀態已鎖定（ATM 轉帳於未鎖定前均可自由調整）。</span>
            ${isSuper ? '<label class="flex items-center gap-1 font-black cursor-pointer text-rose-800"><input type="checkbox" id="epAdminUnlockFee" /> 🔓 管理員緊急解鎖</label>' : ''}
          </div>`
        : '';
      if (!cfDefs.length && !isPayuniPaid) {
        cfBox.classList.add('hidden');
        cfBox.innerHTML = '';
      } else {
        cfBox.classList.remove('hidden');
        cfBox.innerHTML = lockBanner + (cfDefs.length ? `
          <div class="text-[11px] font-black text-indigo-900 mb-1.5">📝 活動自訂擴充欄位填答內容</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${cfDefs.map((f) => {
              const val = cfVals[f.key];
              const strVal = Array.isArray(val) ? val.join(', ') : String(val ?? '');
              return `
                <div>
                  <label class="font-bold text-[11px]">${C.escapeHtml(f.label)} <span class="text-slate-400 font-normal">(${f.type})</span></label>
                  <input data-ep-cf="${C.escapeHtml(f.key)}" data-ep-cftype="${f.type}" value="${C.escapeHtml(strVal)}" class="w-full px-2.5 py-1.5 border rounded-lg mt-0.5 bg-white" />
                </div>`;
            }).join('')}
          </div>` : '');
        if ($('#epAdminUnlockFee')) {
          $('#epAdminUnlockFee').onchange = (e) => setFeeLock(!e.target.checked);
        }
      }
    }

    const closeModal = () => $('#editParticipantModal').classList.add('hidden');
    $('#btnCloseEditPart').onclick = closeModal;
    $('#btnCancelEditPart').onclick = closeModal;
    const epDgBtn = $('#btnEpOpenDowngrade');
    if (epDgBtn) {
      const curDg = C.getParticipantDowngrade(p);
      epDgBtn.textContent = curDg.isDowngraded ? `⬇️ 已降組（原 ${curDg.fromCatName}）· 調整/還原` : '⬇️ 辦理降組／還原原組';
      epDgBtn.onclick = () => {
        closeModal();
        openDowngradeRunnerModal(App, ev, p.participantId, 'pre_race');
      };
    }
    $('#editParticipantForm').onsubmit = async (e) => {
      e.preventDefault();
      const newName = $('#epName').value.trim();
      if (!newName) return App.toast('姓名不可為空', 'error');
      const split = C.splitFullName(newName);
      const feeAllowed = !isPayuniPaid || Boolean($('#epAdminUnlockFee')?.checked);
      p.name = newName;
      p.lastName = split.lastName;
      p.firstName = split.firstName;
      if (feeAllowed) p.catId = $('#epCatId').value;
      p.bibNumber = $('#epBib').value.trim().toUpperCase();
      const newIdRaw = $('#epIdCard').value.trim().toUpperCase();
      if (newIdRaw && !newIdRaw.includes('*')) p.idCard = newIdRaw;
      p.gender = $('#epGender').value;
      p.birthday = $('#epBirthday').value;
      p.age = C.calcAge(p.birthday) || p.age;
      p.nationality = ($('#epNat').value.trim() || 'TWN').toUpperCase();
      p.phone = $('#epPhone').value.trim();
      p.email = $('#epEmail').value.trim();
      p.city = $('#epCity').value.trim();
      p.diet = $('#epDiet').value;
      p.groupName = $('#epGroupName').value.trim();
      p.emergencyName = $('#epEmergName').value.trim();
      p.emergencyPhone = $('#epEmergPhone').value.trim();
      p.chipUid = $('#epChipUid').value.trim().toUpperCase();
      if (feeAllowed) {
        p.totalAmount = Number($('#epAmount').value || 0);
        p.remittanceLast5 = $('#epLast5').value.trim();
        p.payStatus = $('#epPayStatus').value;
      }
      const becamePaid = !wasPaid && p.payStatus === 'PAID';
      if (p.payStatus === 'PAID' && !p.paidAt) p.paidAt = C.formatDateTime();
      p.remark = $('#epRemark').value.trim();
      if (cfDefs.length) {
        const nextCf = { ...cfVals };
        $$('[data-ep-cf]').forEach((inp) => {
          const k = inp.dataset.epCf;
          const t = inp.dataset.epCftype;
          nextCf[k] = t === 'checkbox'
            ? inp.value.split(/[,，、]/).map((s) => s.trim()).filter(Boolean)
            : inp.value.trim();
        });
        p.customFieldsJson = JSON.stringify(nextCf);
      }

      await C.TurDB.put('participants', p);
      await App.enqueueSync('updateParticipant', p);
      if (becamePaid && !p.bibNumber) await App.autoAssignBibsForEvent(ev.eventId, [p.participantId]);
      App.rebuildIndices(ev.eventId);
      closeModal();
      App.renderAll();
      App.toast(`✅ 已更新選手「${p.name}」資料${becamePaid ? '｜✉️ 已自動寄發入帳確認信' : ''}並同步雲端！`, 'success');
    };

    $('#editParticipantModal').classList.remove('hidden');
  }

  function stripDowngradeRemarkTag(remarkStr) {
    return String(remarkStr || '')
      .replace(/\s*\[(?:賽前)?降組[（(:：][^\]]*\]/g, '')
      .trim();
  }

  function openDowngradeRunnerModal(App, ev, pid, defaultStage = '') {
    if (!ev) return;
    if (ev.status === 'finished') {
      return App.toast('🔒 本活動已結案鎖定，請先至專區 2 解鎖退回專區 1 後再辦理降組', 'warn');
    }
    const p = App.State.participants.find((x) => x.participantId === pid);
    if (!p) return;
    const isLap = String(ev.raceType || '').toLowerCase() === 'lap_timed';
    const evCats = App.State.categories
      .filter((c) => String(c.eventId || '').trim() === String(ev.eventId || '').trim())
      .sort((a, b) => isLap
        ? (Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0))
        : (C.getEffectiveCategoryDistanceKm(b) - C.getEffectiveCategoryDistanceKm(a) || Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0)));
    if (evCats.length < 2) {
      return App.toast('本活動僅有單一組別，無法辦理降組', 'warn');
    }
    const catMap = new Map(evCats.map((c) => [c.catId, c]));
    const curCat = catMap.get(p.catId) || evCats[0];
    const dg = C.getParticipantDowngrade(p);
    const hasTrackLogs = Boolean(p.bibNumber) && App.State.timingLogs.some((l) => {
      if (!l || l.eventId !== ev.eventId || l.isValid === false) return false;
      if (String(l.bibNumber || '').toUpperCase() !== String(p.bibNumber || '').toUpperCase()) return false;
      const sc = String(l.stationCode || '').trim().toUpperCase();
      return sc && sc !== 'CHECKIN' && sc !== 'WRITER';
    });
    const hasLogs = hasTrackLogs;
    const origCatForStart = dg.isDowngraded ? (catMap.get(dg.fromCatId) || curCat) : curCat;
    const origStartDt = C.parseDateTime(origCatForStart?.customRaceStart || ev.raceStart || '');
    const isOrigRaceStarted = Boolean(origStartDt && C.getSyncedNow() >= origStartDt.getTime());
    const isInRace = hasTrackLogs || isOrigRaceStarted || p.raceStatus === 'on_track' || p.raceStatus === 'finished';

    $('#dgParticipantId').value = p.participantId;
    $('#dgSubtitle').textContent = `活動：${ev.nameZh}｜報名序號：${p.participantId}`;
    $('#dgRunnerName').textContent = p.name || '-';
    $('#dgRunnerBib').textContent = p.bibNumber ? `BIB ${p.bibNumber}` : '尚未配號';
    const curStartStr = C.getEffectiveParticipantRaceStart(ev, p, App.State.categories) || ev.raceStart || '-';
    $('#dgCurrentCatInfo').innerHTML = `目前組別：<b>${C.escapeHtml(curCat.name)}</b>（${C.formatDistanceKm(curCat.distanceKm)} km · 限時 ${curCat.timeLimitHours || '-'}h · 起跑 ${C.escapeHtml(curStartStr)}）`;

    const existBanner = $('#dgExistingBanner');
    if (dg.isDowngraded) {
      existBanner.classList.remove('hidden');
      const srcLabel = dg.source === 'self' ? '選手自助申請' : `後台經辦 (${dg.operator || 'admin'})`;
      $('#dgExistingTitle').textContent = `⬇️ 已辦理降組：原「${dg.originalCategory || dg.fromCatName}」→「${curCat.name}」${dg.excludeFromRank ? '（🟡 不計名次）' : '（🟢 計名次）'}`;
      $('#dgExistingDesc').textContent = `類型：${dg.downgradeType === 'pre_race' ? '賽前降組（計名次）' : '逾期／賽中降組（不計名次）'}｜來源：${srcLabel} @ ${dg.downgradedAt || '-'}${dg.notes ? `｜備註：${dg.notes}` : ''}`;
    } else {
      existBanner.classList.add('hidden');
    }

    // 若已辦理降組，允許維持目前目標組別以修改「賽前計名次 vs 逾期不計名次」類型
    const candidates = dg.isDowngraded ? evCats : evCats.filter((c) => c.catId !== p.catId);
    const curEffDist = C.getEffectiveCategoryDistanceKm(curCat);
    const curHrs = Number(curCat.timeLimitHours || 0);
    const isShorterCat = (c) => {
      if (c.catId === p.catId) return false;
      if (isLap) return Number(c.timeLimitHours || 0) > 0 && curHrs > 0 && Number(c.timeLimitHours || 0) < curHrs;
      const d = C.getEffectiveCategoryDistanceKm(c);
      return (curEffDist > 0 && d > 0 && d < curEffDist) || (curEffDist > 0 && d === curEffDist && curHrs > 0 && Number(c.timeLimitHours || 0) > 0 && Number(c.timeLimitHours || 0) < curHrs);
    };
    const shorter = candidates.filter(isShorterCat);
    const recommendedCat = dg.isDowngraded ? curCat : (shorter[0] || candidates[0]);
    $('#dgTargetCatId').innerHTML = candidates.map((c) => {
      const isCur = c.catId === p.catId;
      const isShorter = isShorterCat(c);
      const specDisp = isLap
        ? `限時 ${c.timeLimitHours || '-'}h`
        : `${C.formatDistanceKm(C.getEffectiveCategoryDistanceKm(c))} km · 限時 ${c.timeLimitHours || '-'}h`;
      return `<option value="${c.catId}" ${recommendedCat && c.catId === recommendedCat.catId ? 'selected' : ''}>${isCur ? '📌 [維持目前組別僅調整類型] ' : (isShorter ? '⬇️ ' : '')}${C.escapeHtml(c.name)}（${specDisp} · 起跑 ${C.escapeHtml(c.customRaceStart || ev.raceStart || '-')}）</option>`;
    }).join('');

    const initType = dg.isDowngraded
      ? (dg.downgradeType === 'pre_race' ? 'pre_race' : 'late')
      : (defaultStage === 'pre_race' ? 'pre_race' : (isInRace ? 'late' : C.evaluateDowngradeType(ev).downgradeType));
    const stageRadios = $$('input[name="dgStage"]');
    stageRadios.forEach((r) => { r.checked = r.value === initType; });
    $('#dgReason').value = dg.notes || dg.reason || '';

    const syncStageGuards = () => {
      const stg = ($('input[name="dgStage"]:checked')?.value || 'late');
      const exCb = $('#dgExcludeRanking');
      const keepCb = $('#dgKeepOriginalStart');
      const reBibCb = $('#dgReassignBib');
      if (stg === 'pre_race') {
        exCb.checked = false;
        exCb.disabled = false;
        keepCb.checked = false;
        keepCb.disabled = false;
        if (hasLogs) {
          reBibCb.checked = false;
          reBibCb.disabled = true;
        } else {
          reBibCb.checked = false;
          reBibCb.disabled = false;
        }
      } else {
        exCb.checked = true;
        exCb.disabled = true;
        keepCb.checked = isInRace;
        keepCb.disabled = isInRace;
        reBibCb.checked = false;
        reBibCb.disabled = true;
      }
    };
    const updateTargetCpPreview = () => {
      const box = $('#dgTargetCpPreview');
      if (!box) return;
      const tCat = catMap.get($('#dgTargetCatId')?.value || '');
      if (!tCat) {
        box.innerHTML = '';
        return;
      }
      if (isLap) {
        box.innerHTML = `<div class="font-black text-sky-900">⏱️ 降組後計圈限時：${C.escapeHtml(String(tCat.timeLimitHours || '-'))} 小時（一律依目標組別限時管制）</div>`;
        return;
      }
      const routeTxt = C.formatCategoryCpRouteText
        ? C.formatCategoryCpRouteText(tCat, App.State.stations, { includeCheckin: false })
        : '-';
      const dryRec = C.reconcileTimingLogsForCategoryChange
        ? C.reconcileTimingLogsForCategoryChange(ev, p, tCat, App.State.categories, App.State.stations, App.State.timingLogs, { mode: 'downgrade', dryRun: true })
        : { restoredCount: 0, archivedCount: 0, restoredCodes: [], archivedCodes: [] };
      const recLine = (dryRec.restoredCount > 0 || dryRec.archivedCount > 0)
        ? `<div class="text-purple-900 font-bold">🔄 確認後將自動重算既有 CP 紀錄：${dryRec.restoredCount > 0 ? `恢復新組有效 ${dryRec.restoredCount} 筆（${C.escapeHtml(dryRec.restoredCodes.join('、'))}）` : ''}${dryRec.restoredCount > 0 && dryRec.archivedCount > 0 ? '；' : ''}${dryRec.archivedCount > 0 ? `封存原組專屬站點 ${dryRec.archivedCount} 筆（${C.escapeHtml(dryRec.archivedCodes.join('、'))}）` : ''}</div>`
        : '';
      box.innerHTML = `
        <div class="font-black text-sky-900">📍 降組後 CP 管制路線（一律按「${C.escapeHtml(tCat.name)}」管制）：</div>
        <div class="mono font-bold text-slate-800">${C.escapeHtml(routeTxt)}</div>
        ${recLine}`;
    };
    stageRadios.forEach((r) => { r.onchange = syncStageGuards; });
    if ($('#dgTargetCatId')) $('#dgTargetCatId').onchange = updateTargetCpPreview;
    syncStageGuards();
    updateTargetCpPreview();

    const closeDgModal = () => $('#downgradeRunnerModal').classList.add('hidden');
    $('#btnCloseDowngradeModal').onclick = closeDgModal;
    $('#btnCancelDowngrade').onclick = closeDgModal;

    $('#btnDgRestoreOriginal').onclick = async () => {
      if (!dg.isDowngraded || !dg.fromCatId) return;
      if (!confirm(`確定將「${p.name}」還原回原報名組別「${dg.originalCategory || dg.fromCatName}」並恢復正式排名資格嗎？`)) return;
      const cf = C.parseJsonSafe(p.customFieldsJson, {});
      delete cf.downgrade;
      p.catId = dg.fromCatId;
      p.customFieldsJson = JSON.stringify(cf);
      p.remark = stripDowngradeRemarkTag(p.remark);
      if (dg.originalBibNumber && !hasLogs && p.bibNumber !== dg.originalBibNumber) {
        const dupBib = App.State.participants.some((x) =>
          x.eventId === ev.eventId &&
          x.participantId !== p.participantId &&
          String(x.bibNumber || '').toUpperCase() === String(dg.originalBibNumber).toUpperCase()
        );
        if (!dupBib) p.bibNumber = dg.originalBibNumber;
      }
      await C.TurDB.put('participants', p);
      await App.enqueueSync('updateParticipant', p);
      const restoreCat = catMap.get(dg.fromCatId) || null;
      const recRestore = (restoreCat && C.reconcileTimingLogsForCategoryChange)
        ? C.reconcileTimingLogsForCategoryChange(ev, p, restoreCat, App.State.categories, App.State.stations, App.State.timingLogs, { mode: 'restore', dryRun: false })
        : { restoredCount: 0, archivedCount: 0, updatedLogs: [] };
      for (const ul of recRestore.updatedLogs) {
        await C.TurDB.put('timingLogs', ul);
        await App.enqueueSync('addTimingLog', ul, false);
      }
      invalidateZ1Cache();
      App.rebuildIndices(ev.eventId);
      closeDgModal();
      App.renderAll();
      const recRestoreMsg = (recRestore.restoredCount > 0 || recRestore.archivedCount > 0)
        ? `（已重算 CP 紀錄：恢復 ${recRestore.restoredCount} 筆／標記 ${recRestore.archivedCount} 筆）`
        : '';
      App.toast(`↩️ 已將「${p.name}」還原回原組別「${dg.originalCategory || dg.fromCatName}」並恢復正式排名！${recRestoreMsg}`, 'success');
    };

    $('#downgradeRunnerForm').onsubmit = async (e) => {
      e.preventDefault();
      const targetCatId = $('#dgTargetCatId').value;
      const targetCat = catMap.get(targetCatId);
      if (!targetCat || (!dg.isDowngraded && targetCat.catId === p.catId)) {
        return App.toast('請選擇與目前不同的目標組別', 'error');
      }
      const selectedType = $('input[name="dgStage"]:checked')?.value === 'pre_race' ? 'pre_race' : 'late';
      const excludeFromRank = selectedType === 'late' ? true : Boolean($('#dgExcludeRanking').checked);
      const downgradeType = excludeFromRank ? 'late' : 'pre_race';
      const keepOriginalStart = Boolean($('#dgKeepOriginalStart').checked);
      const reassignBib = downgradeType === 'pre_race' && !hasLogs && Boolean($('#dgReassignBib').checked);
      const notes = ($('#dgReason').value || '').trim();

      const origCat = dg.isDowngraded ? (catMap.get(dg.fromCatId) || curCat) : curCat;
      const origCatName = dg.isDowngraded ? (dg.originalCategory || dg.fromCatName || origCat.name) : origCat.name;
      const origBib = dg.originalBibNumber || p.bibNumber || '';
      const cf = C.parseJsonSafe(p.customFieldsJson, {});
      cf.downgrade = {
        downgradeType,
        excludeFromRank,
        originalCategory: origCatName,
        downgradedAt: C.formatDateTime(),
        notes,
        fromCatId: origCat.catId,
        fromCatName: origCatName,
        fromDistanceKm: Number(origCat.distanceKm || 0),
        toCatId: targetCat.catId,
        toCatName: targetCat.name,
        stage: downgradeType === 'pre_race' ? 'pre_race' : 'mid_race',
        excludeRanking: excludeFromRank,
        keepOriginalStart,
        originalBibNumber: origBib,
        source: 'admin',
        operator: App.State.currentUser?.username || 'admin',
        reason: notes
      };
      p.catId = targetCat.catId;
      p.customFieldsJson = JSON.stringify(cf);
      const cleanRem = stripDowngradeRemarkTag(p.remark);
      const prefixLbl = downgradeType === 'pre_race' ? '賽前降組' : '降組';
      const dgTag = `[${prefixLbl}（原：${origCatName} → ${targetCat.name}）${notes ? `｜${notes}` : ''}]`;
      p.remark = cleanRem ? `${cleanRem} ${dgTag}` : dgTag;

      let reBibMsg = '';
      if (reassignBib && String(p.payStatus || '').toUpperCase() === 'PAID') {
        p.bibNumber = '';
        await C.TurDB.put('participants', p);
        await App.enqueueSync('updateParticipant', p);
        await App.autoAssignBibsForEvent(ev.eventId, [p.participantId]);
        reBibMsg = p.bibNumber ? `｜已重配新組號碼布 ${p.bibNumber}` : '';
      } else {
        await C.TurDB.put('participants', p);
        await App.enqueueSync('updateParticipant', p);
      }

      // 依降組後目標組別自動重算既有 CP 站點感應紀錄（恢復新組有效站點、封存原組專屬站點）
      const recDg = C.reconcileTimingLogsForCategoryChange
        ? C.reconcileTimingLogsForCategoryChange(ev, p, targetCat, App.State.categories, App.State.stations, App.State.timingLogs, { mode: 'downgrade', dryRun: false })
        : { restoredCount: 0, archivedCount: 0, updatedLogs: [] };
      for (const ul of recDg.updatedLogs) {
        await C.TurDB.put('timingLogs', ul);
        await App.enqueueSync('addTimingLog', ul, false);
      }

      invalidateZ1Cache();
      App.rebuildIndices(ev.eventId);
      closeDgModal();
      App.renderAll();
      const recDgMsg = (recDg.restoredCount > 0 || recDg.archivedCount > 0)
        ? `｜CP 紀錄已重算（恢復 ${recDg.restoredCount} 筆／封存原組 ${recDg.archivedCount} 筆）`
        : '';
      App.toast(`⬇️ 已更新降組：${p.name}（${origCatName} → ${targetCat.name}）｜依「${targetCat.name}」管制 CP｜${excludeFromRank ? '🟡 不計名次' : '🟢 賽前降組計名次'}${reBibMsg}${recDgMsg}`, 'success');
    };

    $('#downgradeRunnerModal').classList.remove('hidden');
  }

  async function exportBundleReconExcel(App, ev, bundles) {
    if (!bundles || !bundles.length) return App.toast('目前尚無多場合併訂單可匯出', 'warn');
    const rows = bundles.map((b, i) => ({
      序號: i + 1,
      合併單號: b.bundleCode,
      選手姓名: b.runnerName,
      '身分證/護照': b.idCard,
      手機: b.phone,
      Email: b.email,
      付款管道: b.payMethod,
      匯款末五碼: b.remittanceLast5 || '',
      合併場次數: b.items.length,
      合併總金額: b.totalAmount,
      狀態: b.allPaid ? '已全數入帳' : `待對帳 (${b.unpaidCount}/${b.items.length}場)`,
      包含場次與各場明細: b.items.map((it) => `${it.eventName}[${it.catName}] NT$${it.amount}(${it.payStatus}${it.bibNumber ? '/' + it.bibNumber : ''})`).join('；')
    }));
    await C.ensureExternalLib('xlsx');
    if (global.XLSX) {
      const wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(rows), '多場合併繳費對帳總表');
      global.XLSX.writeFile(wb, `TUR_合併繳費對帳總表_${ev.eventId}.xlsx`);
      return App.toast(`📊 已匯出合併繳費對帳總表 Excel（共 ${rows.length} 筆合併單）`, 'success');
    }
    const headers = Object.keys(rows[0]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\r\n');
    downloadText(`TUR_合併繳費對帳總表_${ev.eventId}.csv`, csv, 'text/csv;charset=utf-8');
  }

  async function markBundlePaid(App, bundleCode) {
    const code = String(bundleCode || '').trim().toUpperCase();
    const targets = App.State.participants.filter((p) => {
      const st = String(p.payStatus || '').toUpperCase();
      return String(p.merTradeNo || '').toUpperCase() === code && st !== 'PAID' && st !== 'CANCELLED';
    });
    if (!targets.length) return App.toast(`合併單 ${code} 已無待入帳場次`, 'info');
    for (const p of targets) {
      const ev = App.State.events.find((e) => e.eventId === p.eventId);
      if (ev && (C.isEventBibConfirmed(ev) || ev.status === 'finished')) {
        return App.toast(`🔒 合併單包含已配號鎖定或結案之活動（${ev.nameZh || ev.eventId}），請先解鎖再入帳`, 'error');
      }
    }
    const now = C.formatDateTime();
    const byEvent = new Map();
    const bibMap = {};
    for (const p of targets) {
      p.payStatus = 'PAID';
      p.paidAt = now;
      if (!p.bibNumber) {
        const usedBibs = new Set(App.State.participants.filter((x) => x.eventId === p.eventId && x.bibNumber).map((x) => String(x.bibNumber).toUpperCase()));
        const cat = App.State.categories.find((c) => c.catId === p.catId);
        const prefix = String(cat?.bibPrefix || 'R').toUpperCase();
        const startStr = String(cat?.bibStartNum || '001');
        const width = Math.max(3, startStr.length);
        const parsedStart = parseInt(startStr, 10);
        let num = isNaN(parsedStart) ? 1 : parsedStart;
        let bib = `${prefix}${String(num).padStart(width, '0')}`;
        while (usedBibs.has(bib)) { num++; bib = `${prefix}${String(num).padStart(width, '0')}`; }
        p.bibNumber = bib;
      }
      bibMap[p.participantId] = p.bibNumber;
      if (!byEvent.has(p.eventId)) byEvent.set(p.eventId, []);
      byEvent.get(p.eventId).push(p.participantId);
    }
    await C.TurDB.bulkPut('participants', targets);
    await App.enqueueSync('markBundlePaid', { bundleCode: code, paidAt: now, bibMap });
    App.rebuildIndices();
    App.renderAll();
    App.toast(`✅ 合併單 ${code} 已整單跨場入帳（共 ${targets.length} 場同步 PAID＋各自自動配號）！`, 'success');
  }

  async function markParticipantsPaid(App, ids, label = '', opts = {}) {
    const uniqueIds = [...new Set((ids || []).filter(Boolean))];
    if (!uniqueIds.length) return;
    const targets = uniqueIds
      .map((pid) => App.State.participants.find((x) => x.participantId === pid))
      .filter(Boolean);
    if (!targets.length) return;

    for (const p of targets) {
      const ev = App.State.events.find((e) => e.eventId === p.eventId);
      if (ev && (C.isEventBibConfirmed(ev) || ev.status === 'finished')) {
        return App.toast(`🔒 活動「${ev.nameZh || ev.eventId}」已完成最終配號鎖定或結案，請先「臨時解鎖補登」再入帳`, 'error');
      }
    }

    // P1 金額覆核確認：批次或整團入帳時顯示總人數、應收總金額加總與末五碼，方便與銀行存摺核對
    if (targets.length > 1 || opts.requireConfirm) {
      const sumAmt = targets.reduce((s, p) => s + Math.round(Number(p.totalAmount || p.amount || 0)), 0);
      const last5List = [...new Set(targets.map((p) => String(p.remittanceLast5 || p.last5 || '').trim()).filter(Boolean))];
      const l5Preview = last5List.length ? `\n涵蓋末五碼：${last5List.slice(0, 8).join(', ')}${last5List.length > 8 ? ` 等共 ${last5List.length} 組` : ''}` : '';
      if (!confirm(`🏦 人工入帳覆核確認\n\n本次核銷對象：${label || `${targets.length} 位選手`}\n核銷人數：${targets.length} 人\n應收總金額合計：NT$${sumAmt.toLocaleString()}${l5Preview}\n\n請確認銀行入帳總額相符後按「確定」執行入帳並自動補配號碼布。`)) {
        return;
      }
    }

    const now = C.formatDateTime();
    const operatorName = String(App.State.currentUser?.username || '').trim();
    let targetEventId = '';
    const updatedParts = [];
    for (const p of targets) {
      targetEventId = p.eventId;
      p.payStatus = 'PAID';
      p.paidAt = now;
      if (operatorName) p.paidBy = operatorName;
      updatedParts.push(p);
      await App.enqueueSync('updateParticipant', { participantId: p.participantId, payStatus: 'PAID', paidAt: now }, false);
    }
    if (updatedParts.length) {
      await C.TurDB.bulkPut('participants', updatedParts);
    }
    if (targetEventId) {
      await App.autoAssignBibsForEvent(targetEventId, uniqueIds);
    }
    App.rebuildIndices(targetEventId);
    App.renderAll();
    const totalSum = updatedParts.reduce((s, p) => s + Math.round(Number(p.totalAmount || p.amount || 0)), 0);
    App.toast(`✅ 已確認入帳（${label || updatedParts.length + ' 筆'} · NT$${totalSum.toLocaleString()}）並自動補配號碼布！`, 'success');
  }

  /* --------------------------------------------------------------------------
   * 專區 1 分頁 3：📡 晶片管制（寫卡讀取 → 報到管制 → 起跑與站點 → 賽道即時管制到終點）
   * 完整比照「路跑晶片計時系統」運作流程
   * -------------------------------------------------------------------------- */
  const adminScanDebounceMap = new Map();
  let z1ChipRefreshTimer = null;
  function scheduleZ1ChipRefresh(App, ev) {
    if (z1ChipRefreshTimer) clearTimeout(z1ChipRefreshTimer);
    z1ChipRefreshTimer = setTimeout(() => {
      z1ChipRefreshTimer = null;
      if (App.State.activeView === 'zone1' && App.State.z1ActiveTab === 'chip') {
        renderZ1StageGateBar(App, ev);
        renderZ1ChipControl(App, ev);
      }
    }, 1000);
  }

  async function adminSenseRunner(App, ev, stCodeRaw, tokenRaw, source = 'manual', opts = {}) {
    const stCode = String(stCodeRaw || '').trim().toUpperCase();
    if (!ev || !stCode || !tokenRaw) return { ok: false, level: 'warn', msg: '請輸入或感應有效資料' };
    if (ev.status === 'finished') {
      C.NFC.sound.beepError();
      return { ok: false, level: 'error', msg: '🔒 本活動已結案鎖定，禁止寫入感應紀錄' };
    }

    const evParts = App.State.participants.filter((p) => p.eventId === ev.eventId && String(p.payStatus || '').toUpperCase() !== 'CANCELLED');
    let candId = '', candUid = '', candBib = '', rawStr = '', displayToken = '';
    if (tokenRaw && typeof tokenRaw === 'object') {
      candId = String(tokenRaw.idNumber || '').trim().toUpperCase();
      candUid = C.normalizeChipUid(tokenRaw.nfcUid);
      candBib = String(tokenRaw.bib || '').trim().toUpperCase();
      rawStr = String(tokenRaw.raw || '').trim().toUpperCase();
      displayToken = candBib || candUid || (tokenRaw.name ? `${tokenRaw.name}|${C.maskIdCard(candId)}` : candId) || rawStr;
    } else {
      rawStr = String(tokenRaw || '').trim().toUpperCase();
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
    if (!candId && !candUid && !candBib && !rawStr) return { ok: false, level: 'warn', msg: '請輸入或感應有效資料' };

    // 三段級聯比對：① 身分證字號 → ② 實體晶片 UID（忽略假字串）→ ③ 號碼布
    let runner = null;
    if (candId) runner = evParts.find((p) => String(p.idCard || '').trim().toUpperCase() === candId) || null;
    if (!runner && candUid) runner = evParts.find((p) => C.normalizeChipUid(p.chipUid) === candUid) || null;
    if (!runner && candBib) runner = evParts.find((p) => String(p.bibNumber || '').trim().toUpperCase() === candBib) || null;
    if (!runner && rawStr) {
      const normRawUid = C.normalizeChipUid(rawStr);
      runner = evParts.find((p) =>
        String(p.bibNumber || '').trim().toUpperCase() === rawStr ||
        (normRawUid && C.normalizeChipUid(p.chipUid) === normRawUid) ||
        String(p.idCard || '').trim().toUpperCase() === rawStr
      ) || null;
    }

    if (!runner || String(runner.payStatus || '').toUpperCase() !== 'PAID' || !runner.bibNumber) {
      C.NFC.sound.beepError();
      return { ok: false, level: 'error', msg: `🚫 攔截：查無本場已繳費且配號選手（${displayToken || '-'}）` };
    }

    const cat = App.State.categories.find((c) => c.catId === runner.catId) || null;
    const effStart = C.getEffectiveParticipantRaceStart(ev, runner, App.State.categories) || '';
    const preSenseMs = (() => {
      if (opts.customTime) {
        const parsedPre = C.parseDateTime(String(opts.customTime).trim());
        if (parsedPre) return parsedPre.getTime();
      }
      return C.getSyncedNow();
    })();
    const tGuard = C.evaluateStationTimeGuard(ev, stCode, {
      participant: runner,
      categories: App.State.categories,
      senseMs: preSenseMs,
      isCustomTime: Boolean(opts.customTime)
    });
    if (!tGuard.allowed) {
      C.NFC.sound.beepError();
      return { ok: false, level: 'error', msg: `🔒 開賽時間防呆：${tGuard.reason}` };
    }

    const bibU = String(runner.bibNumber).toUpperCase();
    const evValidLogs = App.State.timingLogs.filter((l) => l.eventId === ev.eventId && l.isValid !== false);

    if (stCode === 'CHECKIN') {
      const existingChk = evValidLogs.find((l) => String(l.bibNumber).toUpperCase() === bibU && String(l.stationCode).toUpperCase() === 'CHECKIN');
      if (runner.checkinStatus === 'checked_in' || existingChk) {
        C.NFC.sound.beepWarning();
        return {
          ok: false, level: 'warn', duplicate: true, runner,
          msg: `⚠️ ${runner.bibNumber} ${runner.name} 已完成報到${existingChk ? `（${String(existingChk.sensedTime).slice(11)}）` : ''}，無須重複感應`
        };
      }
    }

    if (stCode === 'FINISH' && !opts.allowDuplicateFinish) {
      const existingFin = evValidLogs.find((l) => String(l.bibNumber).toUpperCase() === bibU && String(l.stationCode).toUpperCase() === 'FINISH');
      if (existingFin) {
        C.NFC.sound.beepWarning();
        return {
          ok: false, level: 'warn', duplicate: true, runner,
          msg: `⚠️ ${runner.bibNumber} ${runner.name} 已於 ${String(existingFin.sensedTime).slice(11)} 完賽，保留首次衝線紀錄`
        };
      }
    }

    const nowMs = C.getSyncedNow();
    const dKey = `${ev.eventId}::${stCode}::${bibU}`;
    const needDebounce = !opts.bypassDebounce && !opts.customTime && source === 'nfc' && stCode !== 'CHECKIN';
    if (needDebounce) {
      const cdMs = Math.max(1, Number(ev.debounceSeconds || 15)) * 1000;
      const lastMs = adminScanDebounceMap.get(dKey) || 0;
      if (nowMs - lastMs < cdMs) {
        const waitSec = Math.ceil((cdMs - (nowMs - lastMs)) / 1000);
        C.NFC.sound.beepWarning();
        return { ok: false, level: 'warn', duplicate: true, runner, msg: `⚠️ 防連點略過：${runner.bibNumber} ${runner.name} 剛感應過（剩 ${waitSec} 秒）` };
      }
    }

    let senseMs = nowMs;
    if (opts.customTime) {
      const ct = String(opts.customTime).trim();
      if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(ct)) {
        return { ok: false, level: 'error', msg: '時間格式須為 YYYY-MM-DD HH:mm:ss' };
      }
      const parsed = C.parseDateTime(ct);
      if (!parsed) return { ok: false, level: 'error', msg: '無效的日期時間' };
      senseMs = parsed.getTime();
    }

    const timeStr = C.formatDateTime(new Date(senseMs));
    // 共用順序邏輯提示與嚴格時間防呆檢核（早於鳴槍／時間倒流 → 硬性攔截；未報到／跑錯站／漏刷前站 → 軟性提示）
    const seqRes = C.validateTimingSequence({
      event: ev,
      participant: runner,
      category: cat,
      categories: App.State.categories,
      stations: App.State.stations,
      timingLogs: App.State.timingLogs,
      stationCode: stCode,
      sensedTime: timeStr
    });
    if (!seqRes.ok) {
      C.NFC.sound.beepError();
      return { ok: false, level: 'error', runner, msg: `🔴 ${seqRes.blockReason}` };
    }
    if (seqRes.needsSkippedConfirm && !opts.allowSkippedOverride) {
      C.NFC.sound.beepError();
      const skipTxt = seqRes.skippedSummary || (seqRes.skippedStations || []).map((s) => s.displayLabel || s.name || s.stationCode).join('、');
      return {
        ok: false,
        level: 'warn',
        needsSkippedConfirm: true,
        skippedSummary: skipTxt,
        lockedTime: timeStr,
        stationCode: stCode,
        runner,
        msg: `🛑 前站未感應攔截（尚未寫入）：${runner.bibNumber} ${runner.name} 尚有「${skipTxt}」未感應`
      };
    }
    if (needDebounce) adminScanDebounceMap.set(dKey, nowMs);

    let lapCount = 0;
    let isValid = !seqRes.isOffRoute;
    let note = opts.note || '';
    let participantPatch = null;

    if (seqRes.isOffRoute) {
      note = note || `🟡 非本站應經組別（此選手為 ${cat?.name || '-'}）`;
    } else if (stCode === 'CHECKIN') {
      runner.checkinStatus = 'checked_in';
      participantPatch = { participantId: runner.participantId, checkinStatus: 'checked_in' };
      note = note || '晶片管制報到完成';
    } else if (stCode === 'LAP') {
      // 計圈賽鎖定防呆：若選手已標記 FINISH 完賽或比賽限時已到，禁止再新增圈數
      const lapLock = C.isLapRaceLockedForRunner(ev, runner, cat, App.State.timingLogs, senseMs, App.State.categories);
      if (lapLock.locked) {
        C.NFC.sound.beepError();
        return { ok: false, level: 'error', runner, msg: `🔒 ${lapLock.reason}` };
      }
      const prevLaps = evValidLogs.filter((l) => String(l.bibNumber).toUpperCase() === bibU && String(l.stationCode).toUpperCase() === 'LAP').length;
      lapCount = prevLaps + 1;
      const lapKm = Number(ev.lapDistanceKm || cat?.distanceKm || 1.0);
      note = note || `第 ${lapCount} 圈（累計 ${(lapCount * lapKm).toFixed(2)} km）`;
      // 計圈賽限時內計圈一律維持進行中 (on_track)
      if (runner.raceStatus !== 'on_track') {
        runner.raceStatus = 'on_track';
        participantPatch = { participantId: runner.participantId, raceStatus: 'on_track' };
      }
    } else if (stCode === 'FINISH') {
      runner.raceStatus = 'finished';
      participantPatch = { participantId: runner.participantId, raceStatus: 'finished' };
      const startDt = C.parseDateTime(effStart);
      const sec = startDt ? Math.max(0, Math.round((senseMs - startDt.getTime()) / 1000) + Number(runner.penaltySeconds || 0)) : null;
      note = note || `🏁 終點完賽 ${C.formatDuration(sec)}`;
    } else {
      if (runner.raceStatus === 'dns') {
        runner.raceStatus = 'on_track';
        participantPatch = { participantId: runner.participantId, raceStatus: 'on_track' };
      }
      note = note || `通過 ${stCode}`;
    }
    if (seqRes.noteTags && seqRes.noteTags.length) {
      note = C.appendTimingNoteTags(note, seqRes.noteTags);
    }

    const log = {
      logId: `LOG-${nowMs}-${Math.random().toString(36).slice(2, 5)}-${bibU}-${stCode}`,
      eventId: ev.eventId,
      stationCode: stCode,
      bibNumber: runner.bibNumber,
      idCardHash: await C.sha256Hex(runner.idCard || ''),
      sensedTime: timeStr,
      lapCount,
      operator: App.State.currentUser?.username || 'admin',
      source,
      isValid,
      note
    };
    App.State.timingLogs.push(log);
    App.State._dataRev = (App.State._dataRev || 0) + 1;
    z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
    if (participantPatch) {
      await C.TurDB.put('participants', runner);
      await App.enqueueSync('updateParticipant', participantPatch, false);
    }
    await C.TurDB.put('timingLogs', log);
    // 後台補登／矩陣補登／快刷一律立即寫入雲端資料庫（避免等待背景同步造成補登未入庫）
    const shouldImmediate = source !== 'nfc' || Boolean(participantPatch);
    await App.enqueueSync('addTimingLog', log, shouldImmediate);
    const hasWarn = Boolean(seqRes.warnings && seqRes.warnings.length > 0);
    if (isValid && !hasWarn) C.NFC.sound.beepSuccess();
    else C.NFC.sound.beepWarning();

    return {
      ok: true,
      level: (isValid && !hasWarn) ? 'success' : 'warn',
      runner,
      log,
      warnings: seqRes.warnings || [],
      msg: `${(isValid && !hasWarn) ? '✅' : '🟡'} ${runner.bibNumber} ${runner.name} @ ${stCode}（${timeStr.slice(11)}）${hasWarn ? ` · ${seqRes.warningText}` : (note ? ' · ' + note : '')}`
    };
  }

  function renderZ1ChipControl(App, ev) {
    if (App.State.z1ActiveTab === 'track') {
      const trackBody = $('#z1-track');
      if (trackBody && ev) {
        const lbRows = C.computeLeaderboard({
          event: ev, categories: App.State.categories, stations: App.State.stations,
          participants: App.State.participants, timingLogs: App.State.timingLogs
        });
        renderZ1ChipSubTrack(App, ev, trackBody, lbRows);
      }
      return;
    }
    const box = $('#z1-chip');
    if (!box || !ev) return;

    const sub = ['start', 'write', 'checkin'].includes(App.State.z1ChipSub) ? App.State.z1ChipSub : 'start';
    App.State.z1ChipSub = sub;

    const paid = App.State.participants.filter((p) => p.eventId === ev.eventId && String(p.payStatus).toUpperCase() === 'PAID');
    const chippedCnt = paid.filter((p) => Boolean(C.normalizeChipUid(p.chipUid) || p.chipWrittenAt)).length;
    const checkedCnt = paid.filter((p) => p.checkinStatus === 'checked_in').length;
    const lbRows = C.computeLeaderboard({
      event: ev, categories: App.State.categories, stations: App.State.stations,
      participants: App.State.participants, timingLogs: App.State.timingLogs
    });
    const evStCnt = App.State.stations.filter((s) => s.eventId === ev.eventId).length;

    const subMeta = [
      { id: 'start', icon: '🏁', title: '站點與鳴槍起跑', badge: `${evStCnt} 站` },
      { id: 'write', icon: '✍️', title: 'NFC 寫卡整備', badge: `${chippedCnt}/${paid.length}` },
      { id: 'checkin', icon: '📋', title: '報到管制', badge: `${checkedCnt}/${paid.length}` }
    ];

    box.innerHTML = `
      <div class="bg-white p-2 rounded-xl border shadow-sm">
        <div class="tur-single-row-tabs text-xs">
          ${subMeta.map((m) => `
            <button type="button" data-z1-chip-sub="${m.id}" class="px-3 py-1.5 rounded-lg border font-black transition inline-flex items-center gap-1.5 ${sub === m.id ? 'bg-slate-900 border-slate-900 text-amber-300 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'}">
              <span>${m.icon} ${m.title}</span>
              <span class="px-1.5 py-0.5 rounded-full text-[10px] mono ${sub === m.id ? 'bg-amber-400 text-slate-950' : 'bg-white border text-slate-600'}">${m.badge}</span>
            </button>
          `).join('')}
        </div>
      </div>
      <div id="z1ChipSubBody" class="space-y-4"></div>`;

    $$('[data-z1-chip-sub]').forEach((b) => {
      b.onclick = () => {
        if (C.NFC.isScanning) C.NFC.stopScanning();
        App.State.z1ChipSub = b.dataset.z1ChipSub;
        renderZ1ChipControl(App, ev);
      };
    });

    const body = $('#z1ChipSubBody');
    if (sub === 'write') renderZ1ChipSubWrite(App, ev, body, paid, chippedCnt, checkedCnt);
    else if (sub === 'checkin') renderZ1ChipSubCheckin(App, ev, body, paid, checkedCnt, lbRows);
    else renderZ1ChipSubStart(App, ev, body);
  }

  /* ---- 子分頁 1：✍️ 晶片寫入與讀取（移植晶片計時系統 NFC v3.1 核心） ---- */
  function renderZ1ChipSubWrite(App, ev, body, paid, chippedCnt, checkedCnt) {
    const catMap = new Map(App.State.categories.map((c) => [c.catId, c.name]));
    const evNameMap = new Map(App.State.events.map((e) => [e.eventId, e.nameZh]));
    const diag = C.NFC.getDiagnostics();
    const q = String(App.State.z1ChipSearch || '').trim().toUpperCase();
    const flt = App.State.z1ChipFilter || 'all';
    const autoChk = App.State.z1ChipAutoCheckin !== false;
    const chipPct = paid.length ? Math.round((chippedCnt / paid.length) * 100) : 0;

    const list = paid.filter((p) => {
      if (flt === 'no_chip' && p.chipUid) return false;
      if (flt === 'has_chip' && !p.chipUid) return false;
      if (flt === 'unchecked' && p.checkinStatus === 'checked_in') return false;
      if (flt === 'checked' && p.checkinStatus !== 'checked_in') return false;
      if (!q) return true;
      return `${p.bibNumber} ${p.name} ${p.idCard} ${p.chipUid || ''} ${catMap.get(p.catId) || ''}`.toUpperCase().includes(q);
    });

    if (App.State.z1ChipSelectedPid && !paid.some((p) => p.participantId === App.State.z1ChipSelectedPid)) {
      App.State.z1ChipSelectedPid = '';
    }
    const selRunner = paid.find((p) => p.participantId === App.State.z1ChipSelectedPid) || null;

    body.innerHTML = `
      <div class="bg-white p-3.5 rounded-xl border shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-2.5 py-1 rounded-lg font-bold ${diag.supported ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'}">${diag.statusMessage}</span>
          <span class="px-2 py-1 rounded-lg bg-slate-100 font-bold mono">已寫卡 ${chippedCnt}/${paid.length} (${chipPct}%)</span>
        </div>
        <span class="text-[11px] text-slate-500 font-bold">卡片寫入姓名與身分證後即可跨場通用</span>
      </div>

      <div id="z1ChipTapResult" class="hidden p-3.5 rounded-xl border-2 text-xs space-y-1"></div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
        <!-- 左：已繳費選手清單 -->
        <div class="lg:col-span-5 bg-white p-3.5 rounded-xl border shadow-sm space-y-2.5">
          <div class="flex flex-wrap gap-2">
            <input id="z1ChipSearch" value="${C.escapeHtml(App.State.z1ChipSearch || '')}" placeholder="🔎 號碼布 / 姓名 / UID" class="flex-1 min-w-[140px] px-2.5 py-1.5 border rounded-lg" />
            <select id="z1ChipFilter" class="px-2 py-1.5 border rounded-lg bg-slate-50 font-bold">
              <option value="all" ${flt === 'all' ? 'selected' : ''}>全部 (${paid.length})</option>
              <option value="no_chip" ${flt === 'no_chip' ? 'selected' : ''}>⏳ 未寫卡 (${paid.length - chippedCnt})</option>
              <option value="has_chip" ${flt === 'has_chip' ? 'selected' : ''}>✅ 已寫卡 (${chippedCnt})</option>
              <option value="unchecked" ${flt === 'unchecked' ? 'selected' : ''}>📋 未報到 (${paid.length - checkedCnt})</option>
              <option value="checked" ${flt === 'checked' ? 'selected' : ''}>🟢 已報到 (${checkedCnt})</option>
            </select>
          </div>
          <div class="divide-y max-h-[460px] overflow-y-auto">
            ${list.map((p) => {
              const isPicked = p.participantId === App.State.z1ChipSelectedPid;
              const isChk = p.checkinStatus === 'checked_in';
              return `
                <div class="py-2 px-1.5 flex items-center justify-between gap-2 ${isPicked ? 'bg-sky-50 rounded-lg ring-1 ring-sky-300' : ''}">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-1 font-bold">
                      <span class="mono font-black text-slate-900">${p.bibNumber || '<span class="text-rose-600">未配號</span>'}</span>
                      <span>${C.escapeHtml(p.name)}</span>
                      <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">${C.escapeHtml(catMap.get(p.catId) || '')}</span>
                    </div>
                    <div class="text-[10px] mono mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span class="${p.chipUid ? 'text-sky-800 font-bold' : 'text-slate-400'}">${p.chipUid ? `✅ ${C.escapeHtml(p.chipUid)}` : '⏳ 未寫卡'}</span>
                      <span class="px-1 py-0.5 rounded font-sans font-bold ${isChk ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${isChk ? '已報到' : '未報到'}</span>
                    </div>
                  </div>
                  <button type="button" data-z1-pick-chip="${p.participantId}" class="px-2.5 py-1 rounded-lg font-bold shrink-0 ${isPicked ? 'bg-sky-600 text-white' : 'bg-slate-900 hover:bg-slate-800 text-white'}">帶入寫卡</button>
                </div>`;
            }).join('') || '<div class="py-8 text-center text-slate-400">查無符合條件之已繳費選手</div>'}
          </div>
        </div>

        <!-- 右：共用晶片寫入與回讀驗證控制台 -->
        <div class="lg:col-span-7 bg-white p-4 rounded-xl border shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <h3 class="font-black text-sm">✍️ 晶片寫入與回讀驗證</h3>
            <label class="inline-flex items-center gap-1.5 font-bold text-emerald-900 cursor-pointer">
              <input id="z1ChipAutoChk" type="checkbox" ${autoChk ? 'checked' : ''} class="accent-emerald-600" />
              <span>寫卡同步報到</span>
            </label>
          </div>

          ${selRunner ? `
            <div class="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-300 space-y-1">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="font-black text-sm text-slate-900">
                  <span class="mono text-indigo-800">${C.escapeHtml(selRunner.bibNumber || '未配號')}</span> · ${C.escapeHtml(selRunner.name)}
                  <span class="text-xs font-bold text-slate-600">(${C.escapeHtml(catMap.get(selRunner.catId) || '-')})</span>
                </div>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-black ${selRunner.checkinStatus === 'checked_in' ? 'bg-emerald-600 text-white' : 'bg-amber-200 text-amber-950'}">${selRunner.checkinStatus === 'checked_in' ? '✅ 已報到' : '⏳ 未報到'}</span>
              </div>
              <div class="mono text-[11px] text-slate-700">寫入字串：<b>${C.escapeHtml(selRunner.name)}|${C.escapeHtml(C.maskIdCard(selRunner.idCard))}</b> ｜ 晶片 UID：<b>${C.escapeHtml(selRunner.chipUid || '尚未綁定')}</b></div>
            </div>
          ` : `
            <div class="p-4 rounded-xl bg-slate-50 border border-dashed text-center text-slate-500">請從左側點選一位選手「帶入寫卡」</div>
          `}

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button type="button" id="btnZ1WriteNtag" ${selRunner ? '' : 'disabled'} class="z1-nfc-btn nfc-sense-btn nfc-tone-emerald p-2.5 rounded-xl disabled:opacity-40 font-black ${App.State.z1ActiveNfcBtn === 'write' ? 'nfc-btn-active' : ''}">${App.State.z1ActiveNfcBtn === 'write' ? '📡 請感應晶片<div class="text-[10px] font-bold mt-0.5">寫入 NTAG 中</div>' : '✍️ 寫入 NTAG<div class="text-[10px] font-bold opacity-85 mt-0.5">請先按此鈕啟動感應</div>'}</button>
            <button type="button" id="btnZ1VerifyChip" ${selRunner ? '' : 'disabled'} class="z1-nfc-btn nfc-sense-btn nfc-tone-teal p-2.5 rounded-xl disabled:opacity-40 font-black ${App.State.z1ActiveNfcBtn === 'verify' ? 'nfc-btn-active' : ''}">${App.State.z1ActiveNfcBtn === 'verify' ? '📡 請感應晶片<div class="text-[10px] font-bold mt-0.5">回讀驗證中</div>' : '✅ 回讀驗證<div class="text-[10px] font-bold opacity-85 mt-0.5">請先按此鈕啟動感應</div>'}</button>
            <button type="button" id="btnZ1BindUid" ${selRunner ? '' : 'disabled'} class="z1-nfc-btn nfc-sense-btn nfc-tone-sky p-2.5 rounded-xl disabled:opacity-40 font-black ${App.State.z1ActiveNfcBtn === 'uid' ? 'nfc-btn-active' : ''}">${App.State.z1ActiveNfcBtn === 'uid' ? '📡 請感應晶片<div class="text-[10px] font-bold mt-0.5">讀取 UID 中</div>' : '🔗 綁定 UID<div class="text-[10px] font-bold opacity-85 mt-0.5">請先按此鈕啟動感應</div>'}</button>
            <button type="button" id="btnZ1SimWrite" ${selRunner ? '' : 'disabled'} class="p-2.5 rounded-xl bg-indigo-100 hover:bg-indigo-200 border border-indigo-300 disabled:opacity-40 text-indigo-900 font-bold transition">🧪 模擬寫卡</button>
          </div>

          <div id="z1ChipVerifyBox" class="hidden p-3.5 rounded-xl border-2 text-xs space-y-2">
            <div id="z1ChipVerifyTitle" class="font-black text-sm"></div>
            <div id="z1ChipVerifyDetail" class="leading-relaxed"></div>
            <div class="flex flex-wrap gap-2">
              <button type="button" id="btnZ1CancelNfc" class="hidden px-3 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 font-bold text-slate-800">✕ 取消等待</button>
              <button type="button" id="btnZ1PostVerify" class="hidden px-3 py-1 rounded-lg bg-teal-600 text-white font-black">✅ 回讀驗證</button>
              <button type="button" id="btnZ1FallbackUid" class="hidden px-3 py-1 rounded-lg bg-sky-600 text-white font-black">🔗 改用僅綁定 UID</button>
            </div>
          </div>
        </div>
      </div>`;

    const setVerifyBox = (status, title, detail, { showCancel = false, showVerify = false, showUidFallback = false } = {}) => {
      const vb = $('#z1ChipVerifyBox');
      if (!vb) return;
      const styles = {
        working: 'p-3.5 rounded-xl border-2 border-sky-400 bg-sky-50 text-sky-950 text-xs space-y-2',
        success: 'p-3.5 rounded-xl border-2 border-emerald-400 bg-emerald-50 text-emerald-950 text-xs space-y-2',
        error: 'p-3.5 rounded-xl border-2 border-rose-400 bg-rose-50 text-rose-950 text-xs space-y-2'
      };
      vb.className = styles[status] || styles.working;
      $('#z1ChipVerifyTitle').textContent = title;
      $('#z1ChipVerifyDetail').textContent = detail;
      $('#btnZ1CancelNfc').classList.toggle('hidden', !showCancel);
      $('#btnZ1PostVerify').classList.toggle('hidden', !showVerify);
      $('#btnZ1FallbackUid').classList.toggle('hidden', !showUidFallback);
    };

    const showTapCard = (matched, uid, rawTxt) => {
      const boxEl = $('#z1ChipTapResult');
      if (!boxEl) return;
      boxEl.classList.remove('hidden');
      if (!matched) {
        boxEl.className = 'p-3.5 rounded-xl border-2 border-rose-400 bg-rose-50 text-rose-950 text-xs space-y-1';
        boxEl.innerHTML = `<div class="font-black">🔴 讀卡結果：查無本場對應選手</div><div class="mono">UID：${C.escapeHtml(uid || '-')} ｜ NDEF：${C.escapeHtml(C.maskNdefPayload(rawTxt) || '（空）')}</div>`;
        return;
      }
      const idU = String(matched.idCard || '').toUpperCase();
      const joined = App.State.participants
        .filter((x) => String(x.idCard || '').toUpperCase() === idU && String(x.payStatus).toUpperCase() !== 'CANCELLED')
        .map((x) => `${evNameMap.get(x.eventId) || x.eventId} [${x.bibNumber || '未配號'}]`);
      const logs = App.State.timingLogs.filter((l) => l.eventId === ev.eventId && l.bibNumber === matched.bibNumber && l.isValid !== false);
      boxEl.className = 'p-3.5 rounded-xl border-2 border-sky-400 bg-sky-50 text-sky-950 text-xs space-y-1';
      boxEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-black text-sm">🔍 貼卡讀取成功：${C.escapeHtml(matched.bibNumber || '未配號')} ${C.escapeHtml(matched.name)}（${C.escapeHtml(catMap.get(matched.catId) || '-')}）</span>
          <span class="px-2 py-0.5 rounded-full font-bold ${matched.checkinStatus === 'checked_in' ? 'bg-emerald-600 text-white' : 'bg-amber-200 text-amber-950'}">${matched.checkinStatus === 'checked_in' ? '✅ 已報到' : '⏳ 未報到'}</span>
        </div>
        <div class="mono text-slate-700">UID：<b>${C.escapeHtml(uid || matched.chipUid || '-')}</b> ｜ NDEF：<b>${C.escapeHtml(C.maskNdefPayload(rawTxt || `${matched.name}|${matched.idCard}`))}</b></div>
        <div class="text-slate-600">已報名場次：${C.escapeHtml(joined.join('、') || ev.nameZh)} ｜ 本場通過：${logs.length ? logs.map((l) => `${l.stationCode}(${String(l.sensedTime).slice(11)})`).join(' → ') : '尚無紀錄'}</div>`;
    };

    const saveRunnerChip = async (runner, rawUidVal, { markWritten = false } = {}) => {
      const cleanUid = C.normalizeChipUid(rawUidVal);
      if (cleanUid) {
        const owner = C.findChipUidOwner(App.State.participants, ev.eventId, cleanUid, runner.participantId);
        if (owner) {
          C.NFC.sound.beepWarning();
          const okOverride = confirm(
            `⚠️ 重複綁卡防呆警示！\n\n晶片 UID「${cleanUid}」目前已被綁定給本場次另一位選手：\n` +
            `• 原持卡選手：${owner.bibNumber || '未配號'} ${owner.name}\n\n` +
            `是否解除原選手的 UID 綁定，改綁給「${runner.bibNumber} ${runner.name}」？`
          );
          if (!okOverride) return { saved: false, cancelled: true };
          owner.chipUid = '';
          await C.TurDB.put('participants', owner);
          await App.enqueueSync('updateParticipant', { participantId: owner.participantId, chipUid: '' });
        }
        runner.chipUid = cleanUid;
      } else if (C.isPlaceholderChipUid(runner.chipUid)) {
        runner.chipUid = '';
      }
      if (markWritten) runner.chipWrittenAt = C.formatDateTime();
      const shouldAutoChk = App.State.z1ChipAutoCheckin !== false;
      if (shouldAutoChk && runner.checkinStatus !== 'checked_in') {
        runner.checkinStatus = 'checked_in';
        const hasChkLog = App.State.timingLogs.some((l) => l.eventId === ev.eventId && l.bibNumber === runner.bibNumber && l.stationCode === 'CHECKIN' && l.isValid !== false);
        if (!hasChkLog && runner.bibNumber) {
          const chkLog = {
            logId: `LOG-${Date.now()}-${runner.bibNumber}-CHECKIN`, eventId: ev.eventId, stationCode: 'CHECKIN',
            bibNumber: runner.bibNumber, idCardHash: await C.sha256Hex(runner.idCard || ''),
            sensedTime: C.formatDateTime(), lapCount: 0, operator: App.State.currentUser?.username || 'admin',
            source: 'write_auto', isValid: true, note: '寫卡同步報到'
          };
          App.State.timingLogs.push(chkLog);
          await C.TurDB.put('timingLogs', chkLog);
          await App.enqueueSync('addTimingLog', chkLog, false);
        }
      }
      await C.TurDB.put('participants', runner);
      await App.enqueueSync('updateParticipant', { participantId: runner.participantId, chipUid: runner.chipUid, checkinStatus: runner.checkinStatus });
      z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
      App.rebuildIndices(ev.eventId);
      renderZ1StageGateBar(App, ev);
      return { saved: true, cleanUid: runner.chipUid };
    };

    $('#z1ChipSearch').oninput = (e) => {
      App.State.z1ChipSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderZ1ChipControl(App, ev);
      const inp = $('#z1ChipSearch'); if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    };
    $('#z1ChipFilter').onchange = (e) => { App.State.z1ChipFilter = e.target.value; renderZ1ChipControl(App, ev); };
    $('#z1ChipAutoChk').onchange = (e) => { App.State.z1ChipAutoCheckin = e.target.checked; };
    $$('[data-z1-pick-chip]').forEach((b) => {
      b.onclick = () => { App.State.z1ChipSelectedPid = b.dataset.z1PickChip; renderZ1ChipControl(App, ev); };
    });

    $('#btnZ1CancelNfc').onclick = () => {
      C.NFC.cancelActiveOperation();
      markZ1NfcActive('');
      setVerifyBox('error', '已取消等待感應', '可重新點擊上方淡色按鈕啟動感應。');
    };

    const runWrite = async (isSim) => {
      if (!selRunner) return App.toast('請先帶入選手', 'warn');
      if (!selRunner.bibNumber) return App.toast('請先於「2. 對帳配號」配發號碼布後再寫卡', 'warn');
      if (ev.status === 'finished') return App.toast('🔒 本活動已結案，禁止寫入晶片', 'error');
      if (C.NFC.isBusy && !isSim) return App.toast('⏳ NFC 正在等待感應貼靠中，請先完成或點取消', 'warn');
      setVerifyBox('working', isSim ? '🧪 模擬寫入晶片中…' : '📡 等待貼近 NFC 晶片寫入（含自動回讀驗證）…', `對象：${selRunner.bibNumber} ${selRunner.name}`, { showCancel: !isSim });
      try {
        const res = isSim
          ? await C.NFC.mockWriteChip({ name: selRunner.name, idNumber: selRunner.idCard, bib: selRunner.bibNumber }, { onStep: (s) => setVerifyBox('working', '🧪 模擬寫卡…', s) })
          : await C.NFC.writeAndVerifyChip({ name: selRunner.name, idNumber: selRunner.idCard, bib: selRunner.bibNumber }, { onStep: (s) => setVerifyBox('working', '📡 請依提示貼近手機背面感應區…', s, { showCancel: true }) });
        const saveRes = await saveRunnerChip(selRunner, res.nfcUid || C.normalizeChipUid(selRunner.chipUid), { markWritten: true });
        if (saveRes.cancelled) {
          setVerifyBox('error', '⚠️ 已取消覆寫重複晶片 UID', '原持卡選手綁定已保留。');
          return;
        }
        renderZ1ChipControl(App, ev);
        const realUid = C.normalizeChipUid(selRunner.chipUid);
        setVerifyBox('success',
          `✅ ${res.verified ? '寫入並回讀驗證完成' : 'NDEF 寫入完成'}（${selRunner.bibNumber} ${selRunner.name}）`,
          isSim
            ? `模擬 UID：${realUid}，可直接使用於各站點感應。`
            : (realUid ? `真實硬體 UID：${realUid}（已同步綁定完成）` : '已寫入 NDEF（尚未擷取硬體 UID，未寫假值）。可按「立即回讀驗證」補綁定 UID。'),
          { showVerify: !isSim && !realUid });
        App.toast(`✅ 已寫入晶片：${selRunner.bibNumber} ${selRunner.name}${realUid ? ` (UID:${realUid})` : ''}`, 'success');
      } catch (err) {
        C.NFC.sound.beepError();
        setVerifyBox('error', '❌ 晶片寫入失敗', err.message, { showUidFallback: true });
        App.toast(err.message, 'error');
      } finally {
        markZ1NfcActive('');
      }
    };

    const runVerify = async () => {
      if (!selRunner) return;
      if (C.NFC.isBusy) return App.toast('⏳ NFC 正忙線中，請先取消再重試', 'warn');
      setVerifyBox('working', '🔍 回讀驗證中：請將剛寫入的晶片貼近背面…', `核對 ${selRunner.name}|${C.maskIdCard(selRunner.idCard)} 並擷取真實 UID`, { showCancel: true });
      try {
        const tag = await C.NFC.readSingleTag((s) => setVerifyBox('working', '🔍 等待貼卡回讀…', s, { showCancel: true }));
        const rId = String(tag.parsed?.idNumber || '').trim().toUpperCase();
        const rBib = String(tag.parsed?.bib || '').trim().toUpperCase();
        const expId = String(selRunner.idCard || '').trim().toUpperCase();
        const expBib = String(selRunner.bibNumber || '').trim().toUpperCase();
        const matched = (expId && rId === expId) || (!expId && expBib && rBib === expBib);
        if (!matched) {
          throw new Error(`回讀不符！卡片內容「${C.maskNdefPayload(tag.raw) || '空'}」與選手 ${selRunner.bibNumber} ${selRunner.name} 不一致`);
        }
        const saveRes = await saveRunnerChip(selRunner, tag.nfcUid || C.normalizeChipUid(selRunner.chipUid), { markWritten: true });
        if (saveRes.cancelled) {
          setVerifyBox('error', '⚠️ 已取消覆寫重複晶片 UID', '原持卡選手綁定已保留。');
          return;
        }
        C.NFC.sound.beepWriteVerified();
        renderZ1ChipControl(App, ev);
        setVerifyBox('success', `✅ 回讀驗證 100% 一致！（UID: ${tag.nfcUid || '無硬體 UID，已核對 NDEF'}）`, `讀回：${C.maskNdefPayload(tag.raw)}`);
        App.toast(`✅ 回讀驗證通過！${tag.nfcUid ? `UID=${tag.nfcUid}` : 'NDEF 一致'}`, 'success');
      } catch (err) {
        C.NFC.sound.beepError();
        setVerifyBox('error', '❌ 回讀驗證失敗', err.message, { showVerify: true, showUidFallback: true });
      } finally {
        markZ1NfcActive('');
      }
    };

    const runBindUid = async () => {
      if (!selRunner) return;
      if (!selRunner.bibNumber) return App.toast('請先配發號碼布', 'warn');
      if (C.NFC.isBusy) return App.toast('⏳ NFC 正忙線中，請先取消再重試', 'warn');
      setVerifyBox('working', '🔗 UID 綁定模式：請貼近唯讀晶片…', '直接擷取晶片硬體 UID 並綁定至此選手（免寫入記憶體）。', { showCancel: true });
      try {
        const tag = await C.NFC.readSingleTag((s) => setVerifyBox('working', '🔗 讀取 UID 中…', s, { showCancel: true }));
        if (!tag.nfcUid) throw new Error('此晶片未回傳硬體 UID');
        const saveRes = await saveRunnerChip(selRunner, tag.nfcUid);
        if (saveRes.cancelled) {
          setVerifyBox('error', '⚠️ 已取消覆寫重複晶片 UID', '原持卡選手綁定已保留。');
          return;
        }
        C.NFC.sound.beepWriteVerified();
        renderZ1ChipControl(App, ev);
        setVerifyBox('success', `✅ UID 綁定成功（${tag.nfcUid}）`, `${selRunner.bibNumber} ${selRunner.name} 已完成晶片綁定`);
        App.toast(`🔗 已綁定 UID：${tag.nfcUid}`, 'success');
      } catch (err) {
        C.NFC.sound.beepError();
        setVerifyBox('error', '❌ UID 綁定失敗', err.message);
      } finally {
        markZ1NfcActive('');
      }
    };

    const z1NfcBtnCfg = {
      write: {
        sel: '#btnZ1WriteNtag',
        idle: '✍️ 寫入 NTAG<div class="text-[10px] font-bold opacity-85 mt-0.5">請先按此鈕啟動感應</div>',
        active: '📡 請感應晶片<div class="text-[10px] font-bold mt-0.5">寫入 NTAG 中</div>'
      },
      verify: {
        sel: '#btnZ1VerifyChip',
        idle: '✅ 回讀驗證<div class="text-[10px] font-bold opacity-85 mt-0.5">請先按此鈕啟動感應</div>',
        active: '📡 請感應晶片<div class="text-[10px] font-bold mt-0.5">回讀驗證中</div>'
      },
      uid: {
        sel: '#btnZ1BindUid',
        idle: '🔗 綁定 UID<div class="text-[10px] font-bold opacity-85 mt-0.5">請先按此鈕啟動感應</div>',
        active: '📡 請感應晶片<div class="text-[10px] font-bold mt-0.5">讀取 UID 中</div>'
      }
    };
    const markZ1NfcActive = (key) => {
      App.State.z1ActiveNfcBtn = key;
      Object.entries(z1NfcBtnCfg).forEach(([k, cfg]) => {
        const el = $(cfg.sel);
        if (!el) return;
        const on = k === key;
        el.classList.toggle('nfc-btn-active', on);
        el.innerHTML = on ? cfg.active : cfg.idle;
      });
    };
    $('#btnZ1WriteNtag').onclick = () => { markZ1NfcActive('write'); runWrite(false); };
    $('#btnZ1SimWrite').onclick = () => { runWrite(true); };
    $('#btnZ1VerifyChip').onclick = () => { markZ1NfcActive('verify'); runVerify(); };
    $('#btnZ1PostVerify').onclick = () => { markZ1NfcActive('verify'); runVerify(); };
    $('#btnZ1BindUid').onclick = () => { markZ1NfcActive('uid'); runBindUid(); };
    $('#btnZ1FallbackUid').onclick = () => { markZ1NfcActive('uid'); runBindUid(); };
  }

  /* ---- 子分頁 2：📋 報到管制（含即時 NFC 感應報到、報到時間紀錄與防重複） ---- */
  function renderZ1ChipSubCheckin(App, ev, body, paid, checkedCnt, lbRows) {
    const catMap = new Map(App.State.categories.map((c) => [c.catId, c.name]));
    const chkTimeMap = new Map();
    lbRows.forEach((r) => { if (r.checkInTime) chkTimeMap.set(r.participant.participantId, r.checkInTime); });
    const chkPct = paid.length ? Math.round((checkedCnt / paid.length) * 100) : 0;
    const q = String(App.State.z1ChkSearch || '').trim().toUpperCase();
    const flt = App.State.z1ChkFilter || 'all';

    const list = paid.filter((p) => {
      const isChk = p.checkinStatus === 'checked_in';
      if (flt === 'checked' && !isChk) return false;
      if (flt === 'unchecked' && isChk) return false;
      if (!q) return true;
      return `${p.bibNumber} ${p.name} ${p.idCard} ${p.chipUid || ''} ${catMap.get(p.catId) || ''}`.toUpperCase().includes(q);
    });

    body.innerHTML = `
      <div class="grid grid-cols-3 gap-3 text-xs">
        <div class="bg-white p-3 rounded-xl border"><div class="text-slate-500">已繳費人數</div><div class="text-2xl font-black mono">${paid.length}</div></div>
        <div class="bg-emerald-50 p-3 rounded-xl border border-emerald-200"><div class="text-emerald-800 font-bold">✅ 已報到</div><div class="text-2xl font-black mono text-emerald-800">${checkedCnt} <span class="text-xs">(${chkPct}%)</span></div></div>
        <div class="bg-amber-50 p-3 rounded-xl border border-amber-200"><div class="text-amber-900 font-bold">⏳ 未報到</div><div class="text-2xl font-black mono text-amber-900">${paid.length - checkedCnt}</div></div>
      </div>

      <!-- 即時報到感應與快刷列 -->
      <div class="bg-white p-3.5 rounded-xl border shadow-sm space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="font-black text-sm">📡 現場晶片報到感應（不計成績與圈數）</div>
          <button type="button" id="btnZ1ChkToggleNfc" class="nfc-sense-btn nfc-tone-emerald px-3.5 py-1.5 rounded-lg font-black ${C.NFC.isScanning ? 'nfc-btn-active' : ''}">
            ${C.NFC.isScanning ? '📡 請感應晶片（點擊停止）' : '👆 請先按此鈕啟動感應'}
          </button>
        </div>
        <form id="z1ChkManualForm" class="flex flex-wrap gap-2">
          <input id="z1ChkManualInput" placeholder="輸入號碼布 / 身分證 / UID 按 Enter 快速報到" autocomplete="off" class="flex-1 min-w-[200px] px-3 py-2 border-2 rounded-lg font-bold mono uppercase" />
          <button type="submit" class="px-4 py-2 rounded-lg bg-slate-900 text-white font-black">✅ 報到</button>
        </form>
        <div id="z1ChkBanner" class="hidden p-2.5 rounded-lg border font-bold"></div>
      </div>

      <div class="bg-white p-3.5 rounded-xl border shadow-sm space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center gap-2">
          <input id="z1ChkSearch" value="${C.escapeHtml(App.State.z1ChkSearch || '')}" placeholder="🔎 搜尋號碼布 / 姓名 / UID" class="flex-1 min-w-[180px] px-2.5 py-1.5 border rounded-lg" />
          <select id="z1ChkFilter" class="px-2.5 py-1.5 border rounded-lg bg-slate-50 font-bold">
            <option value="all" ${flt === 'all' ? 'selected' : ''}>全部 (${paid.length})</option>
            <option value="unchecked" ${flt === 'unchecked' ? 'selected' : ''}>⏳ 未報到 (${paid.length - checkedCnt})</option>
            <option value="checked" ${flt === 'checked' ? 'selected' : ''}>✅ 已報到 (${checkedCnt})</option>
          </select>
        </div>
        <div class="overflow-x-auto max-h-[460px]">
          <table class="w-full text-left">
            <thead class="bg-slate-100 sticky top-0">
              <tr><th class="p-2">號碼布</th><th class="p-2">選手 / 組別</th><th class="p-2">晶片 UID</th><th class="p-2">報到時間</th><th class="p-2">操作</th></tr>
            </thead>
            <tbody class="divide-y">
              ${list.map((p) => {
                const isChk = p.checkinStatus === 'checked_in';
                const cTime = chkTimeMap.get(p.participantId) || (isChk ? '已報到' : '-');
                return `
                  <tr class="${isChk ? 'bg-emerald-50/40' : ''}">
                    <td class="p-2 mono font-black">${p.bibNumber || '<span class="text-rose-500">未配號</span>'}</td>
                    <td class="p-2"><b>${C.escapeHtml(p.name)}</b> <span class="text-slate-500 text-[11px]">${C.escapeHtml(catMap.get(p.catId) || '')}</span></td>
                    <td class="p-2 mono text-[11px]">${p.chipUid ? `<span class="text-sky-800 font-bold">${C.escapeHtml(p.chipUid)}</span>` : '<span class="text-slate-400">未寫卡</span>'}</td>
                    <td class="p-2 mono font-bold ${isChk ? 'text-emerald-800' : 'text-slate-400'}">${C.escapeHtml(cTime)}</td>
                    <td class="p-2">
                      <button type="button" data-z1-toggle-chk="${p.participantId}" class="px-2.5 py-1 rounded-lg font-bold ${isChk ? 'bg-emerald-600 text-white' : 'bg-amber-100 hover:bg-emerald-600 hover:text-white text-amber-950'}">
                        ${isChk ? '✅ 已報到（點取消）' : '📋 辦理報到'}
                      </button>
                    </td>
                  </tr>`;
              }).join('') || '<tr><td colspan="5" class="p-6 text-center text-slate-400">查無符合條件之選手</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;

    const showBanner = (res) => {
      const bn = $('#z1ChkBanner');
      if (!bn) return;
      bn.classList.remove('hidden');
      const cls = res.level === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : (res.level === 'warn' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-rose-50 border-rose-300 text-rose-900');
      bn.className = `p-2.5 rounded-lg border font-bold ${cls}`;
      if (res.needsSkippedConfirm && res.runner) {
        bn.className = 'p-3 rounded-xl border-2 border-amber-500 bg-rose-50 text-rose-950 text-xs font-bold space-y-2';
        bn.innerHTML = `
          <div class="font-black text-rose-800">🛑 前站未感應攔截（尚未寫入・防順序錯亂／違規）</div>
          <div>跑者：<b class="mono">${C.escapeHtml(res.runner.bibNumber)}</b> <b>${C.escapeHtml(res.runner.name)}</b> ｜ 鎖定時間：<span class="mono">${C.escapeHtml(String(res.lockedTime || '').slice(11))}</span></div>
          <div class="p-2 rounded-lg bg-amber-100 border border-amber-400 text-amber-950 font-black">⚠️ 未感應前站：${C.escapeHtml(res.skippedSummary || '')}</div>
          <div class="text-[11px] text-slate-700">請人工判斷是否走錯路或超前違規；僅於確認為「前站漏登」時才放行寫入（事後再補登前站時間）。</div>
          <div class="flex flex-wrap gap-2">
            <button type="button" id="btnZ1AllowSkippedPass" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs">✅ 確認為前站漏登・放行寫入（保留 ${C.escapeHtml(String(res.lockedTime || '').slice(11))}）</button>
            <button type="button" id="btnZ1CancelSkippedPass" class="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 font-black text-xs">✕ 攔截取消（不寫入）</button>
          </div>`;
        const allowB = $('#btnZ1AllowSkippedPass');
        if (allowB) {
          allowB.onclick = async () => {
            const r2 = await adminSenseRunner(App, ev, res.stationCode || flt.senseSt, res.runner.bibNumber, 'manual', {
              customTime: res.lockedTime,
              bypassDebounce: true,
              allowSkippedOverride: true,
              note: '後台確認前站漏登放行'
            });
            renderZ1StageGateBar(App, ev);
            renderZ1ChipControl(App, ev);
            showSenseBanner(r2);
          };
        }
        const cancelB = $('#btnZ1CancelSkippedPass');
        if (cancelB) {
          cancelB.onclick = () => {
            bn.className = 'p-2.5 rounded-xl border border-slate-300 bg-slate-100 text-slate-700 text-xs font-bold';
            bn.textContent = `🚫 已取消寫入 ${res.runner.bibNumber} ${res.runner.name}（未留存紀錄）。`;
          };
        }
        return;
      }
      bn.textContent = res.msg;
    };

    $('#z1ChkManualForm').onsubmit = async (e) => {
      e.preventDefault();
      const inp = $('#z1ChkManualInput');
      const val = inp.value.trim();
      if (!val) return;
      const res = await adminSenseRunner(App, ev, 'CHECKIN', val, 'manual', { bypassDebounce: true });
      inp.value = '';
      renderZ1StageGateBar(App, ev);
      renderZ1ChipControl(App, ev);
      showBanner(res);
      const nextInp = $('#z1ChkManualInput'); if (nextInp) nextInp.focus();
    };

    $('#btnZ1ChkToggleNfc').onclick = async () => {
      if (C.NFC.isScanning) {
        C.NFC.stopScanning();
        renderZ1ChipControl(App, ev);
        return App.toast('已停止 NFC 報到感應', 'info');
      }
      try {
        await C.NFC.startScanning(async (tag) => {
          const res = await adminSenseRunner(App, ev, 'CHECKIN', tag, 'nfc', { bypassDebounce: true });
          showBanner(res);
          scheduleZ1ChipRefresh(App, ev);
        }, (err) => App.toast(err.message, 'error'));
        renderZ1ChipControl(App, ev);
        App.toast('📡 已啟動 NFC 報到感應（三段級聯比對＋1.2秒防連觸）', 'success');
      } catch (err) {
        App.toast(err.message, 'warn');
      }
    };

    $('#z1ChkSearch').oninput = (e) => {
      App.State.z1ChkSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderZ1ChipControl(App, ev);
      const inp = $('#z1ChkSearch'); if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    };
    $('#z1ChkFilter').onchange = (e) => { App.State.z1ChkFilter = e.target.value; renderZ1ChipControl(App, ev); };

    $$('[data-z1-toggle-chk]').forEach((b) => {
      b.onclick = async () => {
        const p = App.State.participants.find((x) => x.participantId === b.dataset.z1ToggleChk);
        if (!p) return;
        const willCheck = p.checkinStatus !== 'checked_in';
        if (willCheck) {
          if (p.bibNumber) {
            await adminSenseRunner(App, ev, 'CHECKIN', p.bibNumber, 'manual', { bypassDebounce: true });
          } else {
            p.checkinStatus = 'checked_in';
            await C.TurDB.put('participants', p);
            await App.enqueueSync('updateParticipant', { participantId: p.participantId, checkinStatus: 'checked_in' });
          }
        } else {
          p.checkinStatus = 'pending';
          await C.TurDB.put('participants', p);
          await App.enqueueSync('updateParticipant', { participantId: p.participantId, checkinStatus: 'pending' });
          for (const l of App.State.timingLogs) {
            if (l.eventId === ev.eventId && String(l.bibNumber).toUpperCase() === String(p.bibNumber || '').toUpperCase() && String(l.stationCode).toUpperCase() === 'CHECKIN' && l.isValid !== false) {
              l.isValid = false;
              await C.TurDB.put('timingLogs', l);
              await App.enqueueSync('adjustTimingLog', { log: l });
            }
          }
        }
        renderZ1StageGateBar(App, ev);
        renderZ1ChipControl(App, ev);
        App.toast(`${willCheck ? '✅ 已辦理報到' : '↩️ 已取消報到'}：${p.bibNumber || ''} ${p.name}`, 'success');
      };
    });
  }

  /* ---- 子分頁：🏁 起跑與站點（站點帳號整備防呆＋套用設定起跑時間與微調同步＋站點配置） ---- */
  function renderZ1ChipSubStart(App, ev, body) {
    const cats = App.State.categories.filter((c) => c.eventId === ev.eventId);
    const isLap = ev.raceType === 'lap_timed';
    const gate = C.evaluateEventStageGates({
      event: ev, categories: App.State.categories, stations: App.State.stations,
      participants: App.State.participants, timingLogs: App.State.timingLogs,
      users: App.State.users,
      syncQueue: App.State.syncQueue, hasCloudGas: Boolean(App.State.gasUrl)
    });
    const stReadyList = gate.stationReadiness || [];
    const allStBound = Boolean(gate.metrics?.allStationsBound);

    body.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div class="space-y-3">
          <div class="bg-slate-900 text-white p-5 rounded-2xl space-y-3 shadow">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="text-amber-400 font-black text-sm">🏁 起跑基準時間控制（套用設定之起跑時間）</div>
              <span class="px-2 py-0.5 rounded-full bg-slate-800 border border-amber-400/40 text-amber-300 text-[10px] font-bold">同步全場站點</span>
            </div>
            <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-700">
              <div class="text-[11px] text-slate-400">目前套用之起跑基準</div>
              <div class="text-2xl sm:text-3xl font-black mono text-amber-300 mt-0.5" id="z1GunDisplay">${ev.raceStart || '尚未設定'}</div>
            </div>
            <div class="space-y-2 pt-1">
              <label class="block text-[11px] font-bold text-slate-300">預設帶入活動設定之起跑時間（可依現場實際發令微調並同步全場站點）：</label>
              <div class="flex flex-col sm:flex-row gap-2">
                <input id="z1CustomGunTime" value="${C.escapeHtml(ev.raceStart || C.formatDateTime())}" placeholder="YYYY-MM-DD HH:mm:ss" class="flex-1 px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-600 focus:border-amber-400 mono text-white font-bold" />
                <button type="button" id="btnZ1ApplyGunTime" class="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow whitespace-nowrap">✅ 套用設定之起跑時間</button>
              </div>
              <div class="text-[11px] text-slate-400">套用後將立即更新本機與雲端起跑時間，並將所有已繳費未起跑選手同步切換為「進行中 (on_track)」。</div>
            </div>
          </div>

          <!-- 分組獨立起跑與關門控制台（分時／跨日活動自動展開） -->
          ${(() => {
            const evSched = C.getEventScheduleSummary(ev, App.State.categories);
            const nowMs = Date.now();
            return `
          <details ${getDetailsOpenAttr(App, `${ev.eventId}:chip:stagger`, evSched.isStaggered)} class="bg-white rounded-xl border ${evSched.isStaggered ? 'border-indigo-300' : ''} shadow-sm overflow-hidden">
            <summary class="px-4 py-3 cursor-pointer font-black text-slate-800 flex items-center justify-between">
              <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-slate-400">▶</span><span>⏱️ 分組獨立起跑與關門控制（${cats.length} 組${evSched.isMultiDay ? ' · 跨日賽程' : (evSched.isStaggered ? ' · 分時開跑' : '')}）</span></span>
              <span class="text-[11px] ${evSched.isStaggered ? 'text-indigo-700 font-bold' : 'text-sky-700'}">${evSched.isStaggered ? '各組獨立開跑' : '展開微調'}</span>
            </summary>
            <div class="px-4 pb-4 pt-2 border-t space-y-2">
              ${evSched.isStaggered ? `<div class="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900 font-bold">🔀 本活動含不同組別起跑時間（最早 ${C.escapeHtml(evSched.earliestStartStr)} ～ 最晚關門 ${C.escapeHtml(evSched.latestCutoffStr || '-')}）；請使用下方各組按鈕獨立發令，僅會切換該組選手為進行中，不影響隔日或其他未開跑組別。</div>` : ''}
              ${cats.map((c) => {
                const cs = C.getCategorySchedule(ev, c);
                const statusBadge = (cs.cutoffMs !== null && nowMs >= cs.cutoffMs)
                  ? '<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">🔒 已過關門</span>'
                  : ((cs.startMs !== null && nowMs >= cs.startMs)
                    ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">🟢 進行中</span>'
                    : '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">⏳ 未開跑</span>');
                const catPaidDns = App.State.participants.filter((p) => p.eventId === ev.eventId && p.catId === c.catId && String(p.payStatus).toUpperCase() === 'PAID' && p.raceStatus === 'dns').length;
                return `
                  <div class="p-2.5 rounded-xl bg-slate-50 border space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-1">
                      <span class="font-black text-slate-900 flex items-center gap-1.5">${C.escapeHtml(c.name)} ${statusBadge}</span>
                      <span class="mono text-[11px] ${cs.hasCustomField ? 'text-indigo-700 font-bold' : 'text-slate-500'}">
                        ${cs.hasCustomField ? `獨立起跑：${cs.startStr}` : `跟隨統一 (${ev.raceStart || '未設'})`}${cs.cutoffStr ? ` · ⏰ 關門 ${cs.cutoffStr.slice(5, 16)}` : ''}
                      </span>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                      <input type="text" data-cat-gun-inp="${c.catId}" value="${C.escapeHtml(c.customRaceStart || ev.raceStart || '')}" placeholder="YYYY-MM-DD HH:mm:ss" class="flex-1 min-w-[155px] px-2 py-1 border rounded-lg bg-white mono" />
                      <button type="button" data-cat-gun-set="${c.catId}" class="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold">🏁 本組起跑同步${catPaidDns > 0 ? ` (${catPaidDns}人)` : ''}</button>
                      ${c.customRaceStart ? `<button type="button" data-cat-gun-clr="${c.catId}" class="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 font-bold">重設</button>` : ''}
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </details>`;
          })()}
        </div>

        <div id="z1ChipStationsHost"></div>
      </div>

      ${(App.getMapSettings && App.getMapSettings().enableLiveMap) ? `
        <div class="mt-4 bg-white border-2 border-sky-200 rounded-2xl p-3.5 shadow-sm text-xs space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="font-black text-sm text-slate-900">🗺️ 賽道軌跡與管制站點地圖佈置（免費台灣 / OSM 圖資）</div>
              <div class="text-[11px] text-slate-500 mt-0.5">
                ${ev.routeConfigJson ? '✅ 本活動已設定賽道軌跡，民眾可於即時成績觀看選手動態' : '尚未匯入賽道軌跡（點右側按鈕展開匯入 GPX / KML 或手動繪製並擺放各站座標）'}
              </div>
            </div>
            <button type="button" id="btnZ1ToggleRouteMapEditor" class="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black shadow">
              🗺️ 展開地圖佈置器
            </button>
          </div>
          <div id="z1ChipMapEditorHost" class="hidden"></div>
        </div>
      ` : ''}`;

    const jumpToOpsForStation = (stationCode = '', editUsername = '') => {
      const opsBtn = document.querySelector('[data-z1tab="ops"]');
      if (opsBtn) opsBtn.click();
      if (editUsername) {
        setTimeout(() => {
          const edBtn = document.querySelector(`[data-edit-op="${CSS.escape ? CSS.escape(editUsername) : editUsername}"]`);
          if (edBtn) {
            edBtn.click();
            if ($('#opNewPass')) { $('#opNewPass').focus(); $('#opNewPass').select(); }
          }
        }, 70);
        return;
      }
      if (stationCode) {
        setTimeout(() => {
          const sel = $('#opNewStation');
          if (sel) {
            if ([...sel.options].some((o) => o.value === stationCode)) sel.value = stationCode;
            sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          if ($('#opNewName')) $('#opNewName').focus();
        }, 60);
      }
    };

    if ($('#btnZ1JumpToOpsAccount')) $('#btnZ1JumpToOpsAccount').onclick = () => jumpToOpsForStation('');
    $$('[data-quick-bind-op]').forEach((b) => {
      b.onclick = () => jumpToOpsForStation(b.dataset.quickBindOp);
    });
    if ($('#btnZ1GunFixBib')) $('#btnZ1GunFixBib').onclick = () => App.autoAssignBibsForEvent(ev.eventId);

    const applyGun = async (timeStr) => {
      if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(timeStr)) {
        return App.toast('起跑時間強制包含完整日期與整數秒：YYYY-MM-DD HH:mm:ss', 'error');
      }
      if (!gate.metrics.hasTimingStation) {
        return App.toast('🔒 請先於右側建立 FINISH 或 LAP 站點後再套用起跑時間！', 'error');
      }
      if (!allStBound) {
        const missingTxt = stReadyList.filter((s) => !s.ready).map((s) => `${s.stationCode}(${s.name})`).join('、');
        if (!confirm(`⚠️ 提醒：尚有站點未設定站點密碼（${missingTxt}，預設將使用 1234）。\n\n確定套用起跑時間 ${timeStr} 並同步全場站點嗎？`)) return;
      } else if (ev.raceStart && ev.raceStart !== timeStr) {
        if (!confirm(`⚠️ 確定將起跑基準時間微調更新為 ${timeStr} 並同步至全場站點嗎？`)) return;
      } else if (gate.gunWarnings.length) {
        if (!confirm(`⚠️ 尚有 ${gate.gunWarnings.length} 項整備提醒：\n- ${gate.gunWarnings.join('\n- ')}\n\n確定套用起跑時間 ${timeStr} 並同步全場站點？`)) return;
      }
      const evSchedApply = C.getEventScheduleSummary(ev, App.State.categories);
      const staggeredCatIds = new Set(
        cats
          .filter((c) => c.customRaceStart && c.customRaceStart !== timeStr)
          .map((c) => c.catId)
      );
      if (evSchedApply.isStaggered && staggeredCatIds.size > 0) {
        if (!confirm(`🔀 本活動含不同起跑時間之分組！\n\n套用統一基準 ${timeStr} 將只把「跟隨統一基準」之組別選手切為進行中；已有獨立起跑時間的組別請於下方個別按「🏁 本組起跑同步」。\n\n確定繼續嗎？`)) return;
      }
      ev.raceStart = timeStr;
      if (ev.status === 'open' && confirm('套用起跑時間後，是否一併將本活動切換為「停止報名 (closed)」？')) {
        ev.status = 'closed';
      }
      await C.TurDB.put('events', ev);
      const gunUpdates = [];
      for (const p of App.State.participants) {
        if (p.eventId === ev.eventId && String(p.payStatus).toUpperCase() === 'PAID' && p.raceStatus === 'dns' && !staggeredCatIds.has(p.catId)) {
          p.raceStatus = 'on_track';
          await C.TurDB.put('participants', p);
          gunUpdates.push({ participantId: p.participantId, raceStatus: 'on_track' });
        }
      }
      await App.enqueueSync('saveEvent', { event: ev });
      await App.enqueueSync('triggerGunStart', {
        eventId: ev.eventId,
        raceStart: timeStr,
        excludeCatIds: [...staggeredCatIds]
      });
      if (staggeredCatIds.size > 0 && gunUpdates.length > 0) {
        // 向下相容舊版尚未支援 excludeCatIds 之 Code.gs：同步於本機快取更新，雲端由 triggerGunStart 處理
        for (const uItem of gunUpdates) {
          await App.enqueueSync('updateParticipant', uItem, false);
        }
      }
      C.NFC.sound.beepGun();
      App.renderAll();
      App.toast(`✅ 已套用起跑基準時間並同步站點：${timeStr}`, 'success');
    };
    $('#btnZ1ApplyGunTime').onclick = () => applyGun($('#z1CustomGunTime').value.trim());

    const saveCatStart = async (catId, timeVal) => {
      const cat = App.State.categories.find((c) => c.catId === catId);
      if (!cat) return;
      if (timeVal && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(timeVal)) {
        return App.toast('分組起跑時間格式須為 YYYY-MM-DD HH:mm:ss', 'error');
      }
      cat.customRaceStart = timeVal;
      await C.TurDB.put('categories', cat);
      await App.enqueueSync('saveCategory', { category: cat });

      let transitioned = 0;
      if (timeVal) {
        // 僅將本組已繳費未起跑選手轉為 on_track，絕不誤觸發其他組別（並於雲端單次批次同步）
        const catGunUpdates = [];
        for (const p of App.State.participants) {
          if (p.eventId === ev.eventId && p.catId === cat.catId && String(p.payStatus).toUpperCase() === 'PAID' && p.raceStatus === 'dns') {
            p.raceStatus = 'on_track';
            transitioned++;
            await C.TurDB.put('participants', p);
            catGunUpdates.push({ participantId: p.participantId, raceStatus: 'on_track' });
          }
        }
        if (catGunUpdates.length > 0) {
          for (const uItem of catGunUpdates) {
            await App.enqueueSync('updateParticipant', uItem, false);
          }
          await App.enqueueSync('triggerGunStart', {
            eventId: ev.eventId,
            catId: cat.catId,
            raceStart: timeVal,
            updateEventStart: false
          });
        }
        // 若本組成為全活動最早起跑組別，同步 ev.raceStart 讓開站防呆一致
        const sched = C.getEventScheduleSummary(ev, App.State.categories);
        const curMs = C.parseDateTime(ev.raceStart)?.getTime();
        if (sched.earliestStartStr && (!curMs || (sched.earliestStartMs !== null && sched.earliestStartMs < curMs))) {
          ev.raceStart = sched.earliestStartStr;
          await C.TurDB.put('events', ev);
          await App.enqueueSync('saveEvent', { event: ev });
        }
        C.NFC.sound.beepGun();
      }
      renderZ1ChipControl(App, ev);
      App.toast(
        timeVal
          ? `✅ 分組「${cat.name}」起跑已同步為 ${timeVal}${transitioned ? `（已將本組 ${transitioned} 人轉為進行中）` : ''}`
          : `↩️ 分組「${cat.name}」已改回跟隨統一基準`,
        'success'
      );
    };
    $$('[data-cat-gun-set]').forEach((b) => {
      b.onclick = () => {
        const inp = document.querySelector(`[data-cat-gun-inp="${b.dataset.catGunSet}"]`);
        saveCatStart(b.dataset.catGunSet, (inp?.value || '').trim());
      };
    });
    $$('[data-cat-gun-clr]').forEach((b) => { b.onclick = () => saveCatStart(b.dataset.catGunClr, ''); });

    renderEventStationsManager(App, ev, $('#z1ChipStationsHost'), () => {
      z1DirtyTabs.add('setup');
      renderZ1StageGateBar(App, ev);
      renderZ1ChipControl(App, ev);
    });

    bindPersistentDetails(App, body);
    if ($('#btnZ1ToggleRouteMapEditor')) {
      let mapMounted = false;
      $('#btnZ1ToggleRouteMapEditor').onclick = async () => {
        const host = $('#z1ChipMapEditorHost');
        const btn = $('#btnZ1ToggleRouteMapEditor');
        if (!host) return;
        const willOpen = host.classList.contains('hidden');
        host.classList.toggle('hidden', !willOpen);
        if (btn) btn.textContent = willOpen ? '🔼 收合地圖佈置器' : '🗺️ 展開地圖佈置器';
        if (willOpen && !mapMounted) {
          mapMounted = true;
          if (!global.TurMap?.mountAdminRouteEditor) {
            host.innerHTML = '<div class="p-4 text-center text-xs text-sky-700 font-bold">🗺️ 正在按需載入賽道地圖引擎…</div>';
            const ok = await C.ensureAppModule('map');
            if (!ok || !global.TurMap?.mountAdminRouteEditor) {
              mapMounted = false;
              host.innerHTML = '<div class="p-4 text-center text-xs text-rose-700 font-bold">⚠️ 地圖模組載入失敗，請確認網路後重試。</div>';
              return;
            }
          }
          global.TurMap.mountAdminRouteEditor(App, ev, host, () => {
            z1DirtyTabs.add('setup');
            renderEventStationsManager(App, ev, $('#z1ChipStationsHost'), () => {
              z1DirtyTabs.add('setup');
              renderZ1StageGateBar(App, ev);
              renderZ1ChipControl(App, ev);
            });
          });
        }
      };
    }
  }

  /* ---- 子分頁 4：📡 賽道即時管制（各站通過進度 → 終點／繞圈全矩陣點擊補登） ---- */
  function renderZ1ChipSubTrack(App, ev, body, lbRows) {
    const isLap = ev.raceType === 'lap_timed';
    const cats = App.State.categories.filter((c) => c.eventId === ev.eventId);
    const raceStations = App.State.stations
      .filter((s) => s.eventId === ev.eventId && String(s.stationCode).toUpperCase() !== 'CHECKIN')
      .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));

    const totalPaid = lbRows.length;
    const checkedCnt = lbRows.filter((r) => String(r.participant?.checkinStatus || '').toLowerCase() === 'checked_in').length;
    const finishedCnt = lbRows.filter((r) => r.status === 'finished').length;
    const onTrackCnt = lbRows.filter((r) => r.status === 'on_track').length;
    const dnfCnt = lbRows.filter((r) => r.status === 'dnf').length;
    const totalLapsAll = lbRows.reduce((s, r) => s + Number(r.lapCount || 0), 0);
    const totalKmAll = lbRows.reduce((s, r) => s + Number(r.totalDistanceKm || 0), 0);
    const topKm = lbRows.length ? Math.max(...lbRows.map((r) => Number(r.totalDistanceKm || 0))) : 0;

    const flt = App.State.z1TrackFilter || { q: '', catId: 'all', status: 'all', senseSt: raceStations[0]?.stationCode || 'FINISH' };
    if (raceStations.length && !raceStations.some((s) => s.stationCode === flt.senseSt) && flt.senseSt !== 'CHECKIN') {
      flt.senseSt = raceStations[0].stationCode;
    }
    App.State.z1TrackFilter = flt;

    const ui = App.State.z1TrackUi || { stationsOpen: true, senseOpen: true, cardsOpen: false };
    App.State.z1TrackUi = ui;

    const q = String(flt.q || '').trim().toUpperCase();
    const filtered = lbRows.filter((r) => {
      if (flt.catId !== 'all' && r.participant.catId !== flt.catId) return false;
      if (flt.status === 'finished' && r.status !== 'finished') return false;
      if (flt.status === 'on_track' && r.status !== 'on_track') return false;
      if (flt.status === 'checked_in' && !r.checkedIn) return false;
      if (flt.status === 'not_checked_in' && r.checkedIn) return false;
      if (flt.status === 'dnf' && r.status !== 'dnf') return false;
      if (!q) return true;
      return `${r.participant.bibNumber} ${r.participant.name} ${r.participant.idCard} ${r.category.name}`.toUpperCase().includes(q);
    });

    const trackPageSize = Number(App.State.z1TrackPageSize) || 50;
    const trackTotalPages = Math.max(1, Math.ceil(filtered.length / trackPageSize));
    const trackPage = Math.min(Math.max(1, Number(App.State.z1TrackPage) || 1), trackTotalPages);
    App.State.z1TrackPage = trackPage;
    const trackSlice = filtered.slice((trackPage - 1) * trackPageSize, trackPage * trackPageSize);

    const statusBadge = {
      finished: '<span class="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">已完賽</span>',
      on_track: '<span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">賽道上</span>',
      dnf: '<span class="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">DNF</span>',
      dns: '<span class="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px]">未起跑</span>'
    };

    const kpiBtn = (stKey, label, val, toneCls) => {
      const active = flt.status === stKey;
      return `<button type="button" data-kpi-status="${stKey}" class="px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${toneCls} ${active ? 'ring-2 ring-amber-400 border-amber-400 shadow-sm' : 'opacity-90 hover:opacity-100'}"><span>${label}</span><span class="mono font-black text-xs">${val}</span></button>`;
    };

    const lastRefreshTxt = App.State.z1TrackLastRefresh || (App.State.lastCloudSyncAt ? String(App.State.lastCloudSyncAt).slice(11) : '');
    body.innerHTML = `
      <!-- 頂部更新列 ＋ 單行緊湊 KPI 快篩膠囊 -->
      <div class="bg-slate-900 text-white px-3 py-2 rounded-xl border border-sky-500/40 shadow-sm space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-black text-amber-300">📡 賽道即時管制</span>
            <span class="text-[11px] text-slate-300 mono">${lastRefreshTxt ? `更新 ${C.escapeHtml(lastRefreshTxt)}` : '即時就緒'}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" id="btnZ1TrackClearLogs" title="僅供賽前測試清除本場晶片感應紀錄（需雙重確認）" class="px-2.5 py-1 rounded-lg bg-rose-900 hover:bg-rose-600 border border-rose-500 text-rose-200 font-black whitespace-nowrap">🧹 清除感應資料</button>
            <button type="button" id="btnZ1TrackRefresh" class="px-3 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black shadow flex items-center gap-1 whitespace-nowrap">🔄 更新最新進度</button>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          ${isLap ? `
            ${kpiBtn('all', '已配號', totalPaid, 'bg-slate-800 border-slate-600 text-white')}
            ${kpiBtn('checked_in', '已報到', checkedCnt, 'bg-sky-900 border-sky-500 text-sky-200')}
            <span class="px-2.5 py-1 rounded-lg border border-indigo-500 bg-indigo-900 text-indigo-300 text-[11px] font-bold">總圈數 <b class="mono text-xs text-white">${totalLapsAll}</b></span>
            <span class="px-2.5 py-1 rounded-lg border border-emerald-500 bg-slate-800 text-emerald-300 text-[11px] font-bold">總里程 <b class="mono text-xs text-white">${totalKmAll.toFixed(1)}km</b></span>
            <span class="px-2.5 py-1 rounded-lg border border-amber-500 bg-slate-800 text-amber-300 text-[11px] font-bold">最高 <b class="mono text-xs text-white">${topKm.toFixed(2)}km</b></span>
            ${dnfCnt > 0 ? kpiBtn('dnf', 'DNF', dnfCnt, 'bg-rose-900 border-rose-500 text-rose-200') : ''}
          ` : `
            ${kpiBtn('all', '已配號', totalPaid, 'bg-slate-800 border-slate-600 text-white')}
            ${kpiBtn('checked_in', '已報到', checkedCnt, 'bg-sky-900 border-sky-500 text-sky-200')}
            ${kpiBtn('on_track', '賽道上', onTrackCnt, 'bg-slate-800 border-amber-500 text-amber-300')}
            ${kpiBtn('finished', '已完賽', finishedCnt, 'bg-slate-800 border-emerald-500 text-emerald-300')}
            ${kpiBtn('not_checked_in', '未報到', totalPaid - checkedCnt, 'bg-slate-800/80 border-slate-600 text-slate-300')}
            ${dnfCnt > 0 ? kpiBtn('dnf', 'DNF', dnfCnt, 'bg-rose-900 border-rose-500 text-rose-200') : ''}
          `}
        </div>
      </div>

      <!-- 各管制點即時通過進度（精簡膠囊列 ＋ 可收折） -->
      <div class="bg-white px-3 py-2 rounded-xl border shadow-sm space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" id="btnZ1TrackToggleStations" class="flex items-center gap-1.5 font-black text-slate-800 hover:text-sky-700 cursor-pointer">
            <span class="text-[10px] text-slate-500">${ui.stationsOpen ? '▼' : '▶'}</span>
            <span>📍 各管制點進度</span>
            <span class="text-[11px] font-normal text-slate-500">(${raceStations.length} 站)</span>
          </button>
          ${(App.getMapSettings && App.getMapSettings().enableLiveMap) ? '<button type="button" id="btnZ1TrackToggleWarMap" class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black text-[11px] shadow">🗺️ 賽道地圖</button>' : ''}
        </div>
        <div id="z1TrackWarMapHost" class="hidden pt-1"></div>
        <div class="${ui.stationsOpen ? 'flex flex-wrap gap-1.5' : 'hidden'}">
          ${raceStations.map((st) => {
            const passed = isLap
              ? lbRows.filter((r) => r.lapCount > 0).length
              : lbRows.filter((r) => Boolean(r.splits[st.stationCode])).length;
            const pct = totalPaid ? Math.round((passed / totalPaid) * 100) : 0;
            return `
              <div title="${C.escapeHtml(st.name)}（${Number(st.distanceKm || 0)}km）" class="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-1.5">
                <span class="font-black mono text-slate-900">${C.escapeHtml(st.stationCode)}</span>
                <span class="text-[10px] text-slate-500 hidden sm:inline truncate" style="max-width:84px">${C.escapeHtml(st.name)}</span>
                <span class="mono font-black text-indigo-800">${passed}/${totalPaid}</span>
                <span class="text-[10px] text-slate-500 mono">(${pct}%)</span>
              </div>`;
          }).join('')}
        </div>
      </div>

      <!-- 總部即時站點感應／快刷（精簡單列 ＋ 可收折） -->
      <div class="bg-white px-3 py-2 rounded-xl border shadow-sm space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" id="btnZ1TrackToggleSense" class="flex items-center gap-1.5 font-black text-slate-800 hover:text-sky-700 cursor-pointer">
            <span class="text-[10px] text-slate-500">${ui.senseOpen ? '▼' : '▶'}</span>
            <span>📡 總部快刷／NFC 感應</span>
            ${C.NFC.isScanning ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">感應中</span>' : ''}
          </button>
          <button type="button" id="btnZ1TrackToggleNfc" class="nfc-sense-btn nfc-tone-emerald px-3 py-1 rounded-lg font-black text-[11px] ${C.NFC.isScanning ? 'nfc-btn-active' : ''}">
            ${C.NFC.isScanning ? '📡 感應中（點擊停止）' : '👆 啟動 NFC 感應'}
          </button>
        </div>
        <div class="${ui.senseOpen ? 'space-y-2' : 'hidden'}">
          <form id="z1TrackSenseForm" class="flex flex-wrap items-center gap-1.5">
            <select id="z1TrackSenseSt" class="px-2 py-1.5 border-2 border-indigo-300 rounded-lg bg-indigo-50/50 font-black">
              <option value="CHECKIN" ${flt.senseSt === 'CHECKIN' ? 'selected' : ''}>CHECKIN（報到）</option>
              ${raceStations.map((s) => `<option value="${C.escapeHtml(s.stationCode)}" ${flt.senseSt === s.stationCode ? 'selected' : ''}>${C.escapeHtml(s.stationCode)}（${C.escapeHtml(s.name)}）</option>`).join('')}
            </select>
            <input id="z1TrackQuickInput" placeholder="輸入號碼布 / 身分證 / UID 按 Enter 立即記錄" autocomplete="off" class="flex-1 min-w-[180px] px-2.5 py-1.5 border-2 rounded-lg font-bold mono uppercase" />
            <button type="submit" class="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-black whitespace-nowrap">⚡ 記錄通過</button>
          </form>
          <div id="z1TrackSenseBanner" class="hidden p-2 rounded-lg border font-bold"></div>
        </div>
      </div>

      <!-- 賽事進度選手卡片摘要（預設收折，點擊標題展開） -->
      <div class="bg-white px-3 py-2 rounded-xl border shadow-sm space-y-2 text-xs">
        <button type="button" id="btnZ1TrackToggleCards" class="w-full flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer">
          <div class="flex items-center gap-1.5 font-black text-slate-800 hover:text-sky-700">
            <span class="text-[10px] text-slate-500">${ui.cardsOpen ? '▼' : '▶'}</span>
            <span>🏃 賽事進度卡片（號碼布＋最新通過站點黃框）</span>
          </div>
          <span class="text-[11px] text-slate-500">共 ${filtered.length} 位 · ${ui.cardsOpen ? '點擊收合' : '點擊展開'}</span>
        </button>
        <div class="${ui.cardsOpen ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-[260px] overflow-y-auto pr-0.5 pt-1' : 'hidden'}">
          ${ui.cardsOpen ? (filtered.slice(0, 24).map((r) => {
            let latestLabel = '未報到';
            let latestTime = '';
            let hasPassed = false;
            if (isLap) {
              if (r.lapCount > 0) {
                hasPassed = true;
                latestLabel = `LAP 第 ${r.lapCount} 圈`;
                latestTime = r.elapsedSec !== null ? C.formatDuration(r.elapsedSec) : '';
              } else if (r.checkedIn) {
                hasPassed = true;
                latestLabel = 'CHECKIN 已報到';
                latestTime = r.checkInTime || '';
              }
            } else {
              let bestTimeStr = '';
              raceStations.forEach((st) => {
                const sp = r.splits[st.stationCode];
                if (sp && (!bestTimeStr || String(sp.time || '') >= bestTimeStr)) {
                  bestTimeStr = String(sp.time || '');
                  latestLabel = `${st.stationCode} ${st.name}`;
                  latestTime = sp.time || '';
                  hasPassed = true;
                }
              });
              if (!hasPassed && r.checkedIn) {
                hasPassed = true;
                latestLabel = 'CHECKIN 已報到';
                latestTime = r.checkInTime || '';
              }
            }
            return `
              <div class="p-2 rounded-xl border bg-slate-50/70 flex flex-col justify-between gap-1">
                <div class="flex items-center justify-between gap-1.5">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 mono font-black text-[11px] shrink-0">${C.escapeHtml(r.participant.bibNumber || '未配號')}</span>
                    <span class="font-black text-slate-900 truncate">${C.escapeHtml(r.participant.name)}</span>
                  </div>
                  ${statusBadge[r.status] || statusBadge.dns}
                </div>
                <div class="flex items-center justify-between gap-1.5 text-[11px]">
                  <span class="text-slate-500 truncate">${C.escapeHtml(r.category.name)}</span>
                  <span class="px-2 py-0.5 rounded-lg mono text-[11px] shrink-0 ${hasPassed ? 'station-latest-highlight' : 'bg-white border border-slate-200 text-slate-400'}">
                    ${C.escapeHtml(latestLabel)}${latestTime ? ` · ${C.escapeHtml(latestTime)}` : ''}
                  </span>
                </div>
              </div>`;
          }).join('') || '<div class="col-span-full text-center text-slate-400 py-3">尚無符合條件之選手進度卡片</div>') : ''}
        </div>
      </div>

      <!-- 全賽道跑者管制矩陣總表（無配速、緊湊列高、凍結選手欄） -->
      <div class="bg-white p-3 rounded-xl border shadow-sm space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5 flex-1">
            <input id="z1TrackSearch" value="${C.escapeHtml(flt.q)}" placeholder="🔎 號碼布 / 姓名 / 身分證" class="min-w-[150px] flex-1 max-w-xs px-2.5 py-1 border rounded-lg" />
            <select id="z1TrackCatFilter" class="px-2 py-1 border rounded-lg bg-slate-50 font-bold">
              <option value="all" ${flt.catId === 'all' ? 'selected' : ''}>全部組別</option>
              ${cats.map((c) => `<option value="${c.catId}" ${flt.catId === c.catId ? 'selected' : ''}>${C.escapeHtml(c.name)}</option>`).join('')}
            </select>
            <select id="z1TrackStatusFilter" class="px-2 py-1 border rounded-lg bg-slate-50 font-bold">
              <option value="all" ${flt.status === 'all' ? 'selected' : ''}>全部狀態</option>
              <option value="finished" ${flt.status === 'finished' ? 'selected' : ''}>已完賽</option>
              <option value="on_track" ${flt.status === 'on_track' ? 'selected' : ''}>賽道上</option>
              <option value="checked_in" ${flt.status === 'checked_in' ? 'selected' : ''}>已報到</option>
              <option value="not_checked_in" ${flt.status === 'not_checked_in' ? 'selected' : ''}>未報到</option>
              <option value="dnf" ${flt.status === 'dnf' ? 'selected' : ''}>DNF</option>
            </select>
          </div>
          <span class="text-[11px] text-slate-500 font-bold">顯示 ${filtered.length} 人 · 點擊站點格即可彈窗補登</span>
        </div>

        <div class="overflow-x-auto overflow-y-auto" style="max-height:62vh">
          <table class="w-full text-left border-collapse">
            <thead class="bg-slate-100 sticky top-0 z-10">
              ${isLap ? `
                <tr>
                  <th class="px-2 py-1.5 whitespace-nowrap">總/組名次</th>
                  <th class="px-2 py-1.5 whitespace-nowrap sticky left-0 z-20 bg-slate-100" style="box-shadow:2px 0 4px -2px rgba(0,0,0,0.12)">選手</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">組別</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">報到時間</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">有效圈數</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">累積里程</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">累積耗時</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">最速 / 均圈</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">操作</th>
                </tr>
              ` : `
                <tr>
                  <th class="px-2 py-1.5 whitespace-nowrap">名次</th>
                  <th class="px-2 py-1.5 whitespace-nowrap sticky left-0 z-20 bg-slate-100" style="box-shadow:2px 0 4px -2px rgba(0,0,0,0.12)">選手</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">組別</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">狀態／降組</th>
                  <th class="px-2 py-1.5 whitespace-nowrap">報到</th>
                  ${raceStations.map((st) => `<th class="px-2 py-1.5 whitespace-nowrap">${C.escapeHtml(st.stationCode)}<div class="text-[10px] font-normal text-slate-500 truncate" style="max-width:72px">${C.escapeHtml(st.name)}</div></th>`).join('')}
                  <th class="px-2 py-1.5 whitespace-nowrap">完賽成績</th>
                </tr>
              `}
            </thead>
            <tbody class="divide-y">
              ${isLap ? (trackSlice.map((r) => `
                <tr class="hover:bg-slate-50">
                  <td class="px-2 py-1.5 mono font-black whitespace-nowrap">${r.isUnranked ? '<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300 text-[10px]">⬇️ 降組不計</span>' : `<span class="text-amber-700">${r.overallRank}</span> <span class="text-slate-400 font-normal">/ ${r.catRank}</span>`}</td>
                  <td class="px-2 py-1.5 whitespace-nowrap sticky left-0 z-10 bg-white" style="box-shadow:2px 0 4px -2px rgba(0,0,0,0.08)"><span class="inline-block px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 mono font-black text-[11px] mr-1">${C.escapeHtml(r.participant.bibNumber || '未配號')}</span><span class="font-bold">${C.escapeHtml(r.participant.name)}</span></td>
                  <td class="px-2 py-1.5 whitespace-nowrap text-slate-600">
                    <span>${C.escapeHtml(r.category.name)}</span>
                    ${r.downgrade?.isDowngraded ? `<div class="text-[10px] text-purple-700 font-bold">⬇️ 原 ${C.escapeHtml(r.downgrade.fromCatName)}</div>` : ''}
                  </td>
                  <td class="px-2 py-1.5 mono whitespace-nowrap">
                    <button type="button" data-cell-edit="${r.participant.participantId}" data-cell-st="CHECKIN" data-cell-log="${C.escapeHtml(r.checkInLog?.logId || '')}" class="px-2 py-0.5 rounded border ${r.checkedIn && r.lapCount === 0 ? 'station-latest-highlight' : (r.checkedIn ? 'border-emerald-400 bg-emerald-50 text-emerald-800 font-bold' : 'border-dashed border-slate-300 text-slate-400 hover:border-sky-400')}">
                      ${r.checkInTime ? `✅ ${r.checkInTime}` : (r.checkedIn ? '✅ 已報到' : '+ 報到')}
                    </button>
                  </td>
                  <td class="px-2 py-1.5 mono whitespace-nowrap">
                    <span class="inline-block px-2 py-0.5 rounded font-black ${r.lapCount > 0 ? 'station-latest-highlight' : 'text-indigo-800'}">${r.lapCount} 圈</span>${r.overtimeCount ? ` <span class="text-[10px] text-rose-600">(+${r.overtimeCount}超時)</span>` : ''}
                  </td>
                  <td class="px-2 py-1.5 mono font-black text-emerald-700 whitespace-nowrap">${C.formatDistanceKm(r.totalDistanceKm)} km</td>
                  <td class="px-2 py-1.5 mono whitespace-nowrap">${r.elapsedSec !== null ? C.formatDuration(r.elapsedSec) : '--'}</td>
                  <td class="px-2 py-1.5 mono text-[11px] whitespace-nowrap">${r.bestLapSec !== null ? C.formatDuration(r.bestLapSec) : '--'} / ${r.avgLapSec !== null ? C.formatDuration(r.avgLapSec) : '--'}</td>
                  <td class="px-2 py-1.5 whitespace-nowrap">
                    <div class="flex items-center gap-1">
                      <button type="button" data-open-lap-mgr="${r.participant.participantId}" class="px-2 py-0.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-900 font-bold">🔁 逐圈 (${r.lapDetails.length})</button>
                      <button type="button" data-track-downgrade="${r.participant.participantId}" class="px-1.5 py-0.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold">${r.downgrade?.isDowngraded ? '↩️ 降組' : '⬇️ 降組'}</button>
                      <select data-track-race-status="${r.participant.participantId}" class="px-1.5 py-0.5 border rounded-lg text-[11px] font-bold ${r.status === 'dnf' ? 'bg-rose-100 border-rose-400 text-rose-800' : 'bg-white'}">
                        <option value="dns" ${r.participant.raceStatus === 'dns' ? 'selected' : ''}>未起跑</option>
                        <option value="on_track" ${r.participant.raceStatus === 'on_track' ? 'selected' : ''}>進行中</option>
                        <option value="finished" ${r.participant.raceStatus === 'finished' ? 'selected' : ''}>已完賽</option>
                        <option value="dnf" ${r.participant.raceStatus === 'dnf' ? 'selected' : ''}>🛑 DNF</option>
                      </select>
                      ${(() => {
                        const dInfo = r.status === 'dnf' ? C.getParticipantDnfInfo(r.participant) : null;
                        return dInfo?.gps?.valid
                          ? `<a href="${C.escapeHtml(dInfo.gps.navUrl || dInfo.gps.mapsUrl)}" target="_blank" rel="noopener noreferrer" title="一鍵 Google Maps 路線導航：${C.escapeHtml(dInfo.dnfCoords)}" class="px-1.5 py-0.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black text-[10px] whitespace-nowrap">📍 導航</a>`
                          : '';
                      })()}
                    </div>
                  </td>
                </tr>`).join('') || '<tr><td colspan="9" class="p-6 text-center text-slate-400">查無符合條件之選手</td></tr>'
              ) : (trackSlice.map((r) => {
                // 依實際通過時間戳找出該選手最新通過之站點，強制以「黃框加強顯色」標示
                let latestStCode = '';
                let latestTimeStr = '';
                raceStations.forEach((st) => {
                  const sp = r.splits[st.stationCode];
                  if (sp && (!latestTimeStr || String(sp.time || '') >= latestTimeStr)) {
                    latestTimeStr = String(sp.time || '');
                    latestStCode = st.stationCode;
                  }
                });
                const isCheckinLatest = Boolean(r.checkedIn && !latestStCode);
                return `
                <tr class="hover:bg-slate-50 align-middle">
                  <td class="px-2 py-1.5 mono font-black whitespace-nowrap">${r.isUnranked ? '<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300 text-[10px]">⬇️ 降組不計</span>' : `<span class="text-amber-700">${r.overallRank}</span> <span class="text-slate-400 font-normal">/ ${r.catRank}</span>`}</td>
                  <td class="px-2 py-1.5 whitespace-nowrap sticky left-0 z-10 bg-white" style="box-shadow:2px 0 4px -2px rgba(0,0,0,0.08)"><span class="inline-block px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 mono font-black text-[11px] mr-1">${C.escapeHtml(r.participant.bibNumber || '未配號')}</span><span class="font-bold">${C.escapeHtml(r.participant.name)}</span></td>
                  <td class="px-2 py-1.5 whitespace-nowrap text-slate-600">
                    <span>${C.escapeHtml(r.category.name)}</span>
                    ${r.downgrade?.isDowngraded ? `<div class="text-[10px] text-purple-700 font-bold">⬇️ 原 ${C.escapeHtml(r.downgrade.fromCatName)}</div>` : ''}
                  </td>
                  <td class="px-2 py-1.5 whitespace-nowrap">
                    <div class="flex items-center gap-1">
                      <select data-track-race-status="${r.participant.participantId}" class="px-1.5 py-0.5 border rounded-lg text-[11px] font-bold ${r.status === 'dnf' ? 'bg-rose-100 border-rose-400 text-rose-800' : (r.status === 'finished' ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : 'bg-white')}">
                        <option value="dns" ${r.participant.raceStatus === 'dns' ? 'selected' : ''}>未起跑</option>
                        <option value="on_track" ${r.participant.raceStatus === 'on_track' ? 'selected' : ''}>賽道上</option>
                        <option value="finished" ${r.participant.raceStatus === 'finished' ? 'selected' : ''}>已完賽</option>
                        <option value="dnf" ${r.participant.raceStatus === 'dnf' ? 'selected' : ''}>🛑 DNF</option>
                      </select>
                      <button type="button" data-track-downgrade="${r.participant.participantId}" title="${r.downgrade?.isDowngraded ? '調整/還原降組' : '賽中降組'}" class="px-1.5 py-0.5 rounded bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-[10px]">${r.downgrade?.isDowngraded ? '↩️ 降組' : '⬇️ 降組'}</button>
                      ${(() => {
                        const dInfo = r.status === 'dnf' ? C.getParticipantDnfInfo(r.participant) : null;
                        return dInfo?.gps?.valid
                          ? `<a href="${C.escapeHtml(dInfo.gps.navUrl || dInfo.gps.mapsUrl)}" target="_blank" rel="noopener noreferrer" title="一鍵 Google Maps 路線導航：${C.escapeHtml(dInfo.dnfCoords)}" class="inline-block px-1.5 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-black text-[10px] whitespace-nowrap">📍 導航</a>`
                          : '';
                      })()}
                    </div>
                  </td>
                  <td class="px-2 py-1.5 mono whitespace-nowrap">
                    <button type="button" data-cell-edit="${r.participant.participantId}" data-cell-st="CHECKIN" data-cell-log="${C.escapeHtml(r.checkInLog?.logId || '')}" class="px-2 py-0.5 rounded border ${isCheckinLatest ? 'station-latest-highlight' : (r.checkedIn ? 'border-emerald-400 bg-emerald-50 text-emerald-800 font-bold' : 'border-dashed border-slate-300 text-slate-400 hover:border-sky-400')}">
                      ${r.checkInTime ? `✅ ${r.checkInTime}` : (r.checkedIn ? '✅ 已報到' : '+ 報到')}
                    </button>
                  </td>
                  ${raceStations.map((st) => {
                    const isExpectedSt = C.isCategoryExpectedAtStation
                      ? C.isCategoryExpectedAtStation(r.category, st, raceStations)
                      : true;
                    const sp = r.splits[st.stationCode];
                    if (!isExpectedSt && !sp) {
                      const bibU = String(r.participant.bibNumber || '').trim().toUpperCase();
                      const stU = String(st.stationCode || '').trim().toUpperCase();
                      const archivedLog = bibU ? App.State.timingLogs.find((l) =>
                        l && l.eventId === ev.eventId &&
                        String(l.bibNumber || '').trim().toUpperCase() === bibU &&
                        String(l.stationCode || '').trim().toUpperCase() === stU
                      ) : null;
                      const archTime = archivedLog ? String(archivedLog.sensedTime || '').slice(11, 16) : '';
                      return `
                        <td class="px-2 py-1.5 mono whitespace-nowrap text-center">
                          <button type="button" data-cell-edit="${r.participant.participantId}" data-cell-st="${C.escapeHtml(st.stationCode)}" data-cell-log="${C.escapeHtml(archivedLog?.logId || '')}" title="${archTime ? `非目前組別（${C.escapeHtml(r.category.name)}）應經 CP；保留歷史紀錄 ${C.escapeHtml(archivedLog.sensedTime)}` : `非目前組別（${C.escapeHtml(r.category.name)}）應經 CP，免經過此站`}" class="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-400 text-[10px] hover:border-slate-300">
                            ${archTime ? `— 免經 (${C.escapeHtml(archTime)})` : '— 免經'}
                          </button>
                        </td>`;
                    }
                    const isLatest = Boolean(sp && st.stationCode === latestStCode);
                    const btnCls = isLatest
                      ? 'station-latest-highlight'
                      : (sp ? 'border-sky-400 bg-sky-50 text-sky-900 font-bold' : 'border-slate-300 text-slate-400 hover:border-amber-400 hover:text-amber-700');
                    return `
                      <td class="px-2 py-1.5 mono whitespace-nowrap">
                        <button type="button" data-cell-edit="${r.participant.participantId}" data-cell-st="${C.escapeHtml(st.stationCode)}" data-cell-log="${C.escapeHtml(sp?.logId || '')}" class="px-2 py-0.5 rounded border ${isLatest ? '' : 'border-dashed'} ${btnCls}">
                          ${sp ? sp.time : '+ 補登'}
                        </button>
                      </td>`;
                  }).join('')}
                  <td class="px-2 py-1.5 mono font-black whitespace-nowrap ${r.elapsedSec !== null ? 'text-emerald-700' : 'text-slate-400'}">
                    ${r.elapsedSec !== null ? C.formatDuration(r.elapsedSec) : (r.etaTimeStr ? `<span class="text-[11px] font-bold text-indigo-700">預計 ${C.escapeHtml(r.etaTimeStr)}</span>` : '--')}
                  </td>
                </tr>`;
              }).join('') || `<tr><td colspan="${6 + raceStations.length}" class="p-6 text-center text-slate-400">查無符合條件之選手</td></tr>`)}
            </tbody>
          </table>
        </div>
        ${buildZ1PagerHtml('z1TrackPager', filtered.length, trackPage, trackPageSize)}
      </div>

      <!-- 單格補登 / 修訂彈出視窗（點擊任一站點格原地彈出） -->
      <div id="z1TrackCellEditor" class="hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 text-xs"></div>

      <!-- 逐圈明細管理彈出視窗（繞圈賽點擊彈出） -->
      <div id="z1TrackLapEditor" class="hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 text-xs"></div>

      <!-- 清除晶片感應資料防呆確認視窗（事前測試專用） -->
      <div id="z1TrackClearModal" class="hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 text-xs"></div>`;

    const showSenseBanner = (res) => {
      const bn = $('#z1TrackSenseBanner');
      if (!bn) return;
      bn.classList.remove('hidden');
      const cls = res.level === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : (res.level === 'warn' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-rose-50 border-rose-300 text-rose-900');
      bn.className = `p-2.5 rounded-lg border font-bold ${cls}`;
      if (res.needsSkippedConfirm && res.runner) {
        bn.className = 'p-3 rounded-xl border-2 border-amber-500 bg-rose-50 text-rose-950 text-xs font-bold space-y-2';
        bn.innerHTML = `
          <div class="font-black text-rose-800">🛑 前站未感應攔截（尚未寫入・防順序錯亂／違規）</div>
          <div>跑者：<b class="mono">${C.escapeHtml(res.runner.bibNumber)}</b> <b>${C.escapeHtml(res.runner.name)}</b> ｜ 鎖定時間：<span class="mono">${C.escapeHtml(String(res.lockedTime || '').slice(11))}</span></div>
          <div class="p-2 rounded-lg bg-amber-100 border border-amber-400 text-amber-950 font-black">⚠️ 未感應前站：${C.escapeHtml(res.skippedSummary || '')}</div>
          <div class="text-[11px] text-slate-700">請人工判斷是否走錯路或超前違規；僅於確認為「前站漏登」時才放行寫入（事後再補登前站時間）。</div>
          <div class="flex flex-wrap gap-2">
            <button type="button" id="btnZ1AllowSkippedPass" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs">✅ 確認為前站漏登・放行寫入（保留 ${C.escapeHtml(String(res.lockedTime || '').slice(11))}）</button>
            <button type="button" id="btnZ1CancelSkippedPass" class="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 font-black text-xs">✕ 攔截取消（不寫入）</button>
          </div>`;
        const allowB = $('#btnZ1AllowSkippedPass');
        if (allowB) {
          allowB.onclick = async () => {
            const r2 = await adminSenseRunner(App, ev, res.stationCode || flt.senseSt, res.runner.bibNumber, 'manual', {
              customTime: res.lockedTime,
              bypassDebounce: true,
              allowSkippedOverride: true,
              note: '後台確認前站漏登放行'
            });
            renderZ1StageGateBar(App, ev);
            renderZ1ChipControl(App, ev);
            showSenseBanner(r2);
          };
        }
        const cancelB = $('#btnZ1CancelSkippedPass');
        if (cancelB) {
          cancelB.onclick = () => {
            bn.className = 'p-2.5 rounded-xl border border-slate-300 bg-slate-100 text-slate-700 text-xs font-bold';
            bn.textContent = `🚫 已取消寫入 ${res.runner.bibNumber} ${res.runner.name}（未留存紀錄）。`;
          };
        }
        return;
      }
      bn.textContent = res.msg;
    };

    if ($('#btnZ1TrackRefresh')) {
      $('#btnZ1TrackRefresh').onclick = async () => {
        const btn = $('#btnZ1TrackRefresh');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ 更新中…'; }
        try {
          if (App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine && App.syncBidirectional) {
            await App.syncBidirectional(true, { forceNoCache: true, liteMode: true });
          }
          App.State.z1TrackLastRefresh = C.formatDateTime(C.getSyncedDate()).slice(11);
          z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
          const freshEv = App.State.events.find((e) => e.eventId === ev.eventId) || ev;
          renderZ1StageGateBar(App, freshEv);
          renderZ1ChipControl(App, freshEv);
          App.toast(`🔄 已更新賽道管制最新進度（${App.State.z1TrackLastRefresh}）`, 'success');
        } catch (err) {
          App.toast(`⚠️ 更新最新進度失敗：${err?.message || '請檢查網路連線'}`, 'warn');
        } finally {
          if ($('#btnZ1TrackRefresh')) {
            $('#btnZ1TrackRefresh').disabled = false;
            $('#btnZ1TrackRefresh').textContent = '🔄 更新最新進度';
          }
        }
      };
    }

    // 清除本場晶片感應資料（事前測試專用・雙重防呆確認 Modal）
    if ($('#btnZ1TrackClearLogs')) {
      $('#btnZ1TrackClearLogs').onclick = () => {
        const evLogsAll = App.State.timingLogs.filter((l) => l && l.eventId === ev.eventId);
        const evLogsValid = evLogsAll.filter((l) => l.isValid !== false);
        const checkinLogCnt = evLogsValid.filter((l) => String(l.stationCode || '').trim().toUpperCase() === 'CHECKIN').length;
        const trackLogCnt = evLogsValid.length - checkinLogCnt;
        const activeTrackCnt = onTrackCnt + finishedCnt + dnfCnt;

        if (!evLogsAll.length && checkedCnt === 0 && activeTrackCnt === 0) {
          return App.toast('本場目前尚無任何晶片感應或報到紀錄可清除', 'info');
        }

        const modal = $('#z1TrackClearModal');
        if (!modal) return;
        modal.classList.remove('hidden');
        modal.innerHTML = `
          <div class="bg-white border-2 border-rose-400 p-4 rounded-2xl shadow-2xl w-full max-w-md space-y-3">
            <div class="flex items-center justify-between gap-2 border-b border-rose-200 pb-2">
              <div class="font-black text-sm text-rose-800">🧹 清除本場晶片感應資料（測試重置）</div>
              <button type="button" id="btnCloseClearLogsModal" class="px-2 py-0.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 font-bold">✕ 關閉</button>
            </div>

            <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1">
              <div class="font-black">⚠️ 警告：此操作將同步清除本機與雲端感應紀錄且無法復原！</div>
              <div class="text-[11px]">賽事：<b>${C.escapeHtml(ev.name)}</b></div>
              <div class="text-[11px] mono">有效感應：共 <b>${evLogsValid.length}</b> 筆（報到 ${checkinLogCnt} 筆／賽道・終點・繞圈 ${trackLogCnt} 筆）</div>
              <div class="text-[11px] mono">目前人數：已報到 <b>${checkedCnt}</b> 人｜賽道上／完賽／DNF <b>${activeTrackCnt}</b> 人</div>
            </div>

            <div class="space-y-1.5">
              <div class="font-black text-slate-800">請選擇清除範圍：</div>
              <label class="flex items-start gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                <input type="radio" name="z1ClearScope" value="all" checked class="mt-0.5" />
                <div>
                  <div class="font-black text-slate-900">全部清除（含報到檢錄 ＋ 各管制點 ＋ 終點／繞圈）</div>
                  <div class="text-[11px] text-slate-500">清空本場全部感應紀錄，並將選手重置為「未報到／未起跑」。</div>
                </div>
              </label>
              <label class="flex items-start gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                <input type="radio" name="z1ClearScope" value="track_only" class="mt-0.5" />
                <div>
                  <div class="font-black text-slate-900">僅清除賽道感應（保留報到紀錄與已報到狀態）</div>
                  <div class="text-[11px] text-slate-500">僅刪除各管制點／終點／繞圈紀錄，保留 CHECKIN 報到狀態。</div>
                </div>
              </label>
              <div class="text-[11px] text-emerald-700 font-bold">✅ 絕不影響：選手報名資料、號碼布、已綁定晶片 UID 與繳費狀態。</div>
            </div>

            <div class="space-y-2 pt-1 border-t">
              <label class="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input type="checkbox" id="chkZ1ClearConfirm" />
                <span>我已確認僅為賽前測試重置，且不會影響正式賽事成績</span>
              </label>
              <div>
                <label class="block text-[11px] font-bold text-slate-700 mb-1">請輸入「<span class="text-rose-700 font-black">清除</span>」兩字以啟用按鈕：</label>
                <input id="inpZ1ClearConfirmWord" placeholder="請輸入：清除" autocomplete="off" class="w-full px-2.5 py-1.5 border-2 border-slate-300 rounded-lg font-bold" />
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-1 border-t">
              <button type="button" id="btnCancelClearLogs" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">取消</button>
              <button type="button" id="btnExecClearLogs" disabled class="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black opacity-50 cursor-not-allowed">🗑️ 確認清除</button>
            </div>
          </div>`;

        const closeClearModal = () => {
          modal.classList.add('hidden');
          document.removeEventListener('keydown', onClearEsc);
        };
        const onClearEsc = (evKey) => {
          if (evKey.key === 'Escape') closeClearModal();
        };
        document.addEventListener('keydown', onClearEsc);
        modal.onclick = (evClick) => { if (evClick.target === modal) closeClearModal(); };
        $('#btnCloseClearLogsModal').onclick = closeClearModal;
        $('#btnCancelClearLogs').onclick = closeClearModal;

        const chkEl = $('#chkZ1ClearConfirm');
        const wordEl = $('#inpZ1ClearConfirmWord');
        const execBtn = $('#btnExecClearLogs');
        const updateExecBtn = () => {
          const ok = Boolean(chkEl?.checked) && String(wordEl?.value || '').trim() === '清除';
          if (execBtn) {
            execBtn.disabled = !ok;
            execBtn.classList.toggle('opacity-50', !ok);
            execBtn.classList.toggle('cursor-not-allowed', !ok);
          }
        };
        if (chkEl) chkEl.onchange = updateExecBtn;
        if (wordEl) wordEl.oninput = updateExecBtn;

        if (execBtn) {
          execBtn.onclick = async () => {
            const scopeEl = modal.querySelector('input[name="z1ClearScope"]:checked');
            const includeCheckin = !scopeEl || scopeEl.value === 'all';
            execBtn.disabled = true;
            execBtn.textContent = '⏳ 清除中…';
            try {
              let cloudRes = null;
              if (App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine) {
                cloudRes = await C.gasPost(App.State.gasUrl, {
                  action: 'clearEventTimingLogs',
                  eventId: ev.eventId,
                  includeCheckin
                }, { timeoutMs: 45000 });
                if (!cloudRes || !cloudRes.ok) {
                  throw new Error((cloudRes && cloudRes.error) || '雲端清除失敗（請確認已重新部署新版 Code.gs）');
                }
              }

              // 1. 清除本機 timingLogs
              const shouldRemoveLog = (l) => {
                if (!l || l.eventId !== ev.eventId) return false;
                if (includeCheckin) return true;
                return String(l.stationCode || '').trim().toUpperCase() !== 'CHECKIN';
              };
              const rmLogIds = App.State.timingLogs.filter(shouldRemoveLog).map((l) => l.logId).filter(Boolean);
              App.State.timingLogs = App.State.timingLogs.filter((l) => !shouldRemoveLog(l));
              if (rmLogIds.length) await C.TurDB.bulkRemove('timingLogs', rmLogIds);

              // 2. 清理待同步佇列中尚未上傳之本場舊感應資料（避免事後被補上傳）
              const rmQueueIds = [];
              const nextQueue = [];
              for (const qItem of (App.State.syncQueue || [])) {
                const act = qItem?.action;
                const pl = qItem?.payload || {};
                let drop = false;
                if (act === 'addTimingLog' && pl.log && shouldRemoveLog(pl.log)) drop = true;
                else if (act === 'adjustTimingLog' && pl.log && shouldRemoveLog(pl.log)) drop = true;
                else if (act === 'batchTimingLogs' && Array.isArray(pl.logs)) {
                  const keptSub = pl.logs.filter((lg) => !shouldRemoveLog(lg));
                  if (keptSub.length === 0) drop = true;
                  else if (keptSub.length !== pl.logs.length) {
                    qItem.payload = { ...pl, logs: keptSub };
                    await C.TurDB.put('syncQueue', qItem);
                  }
                }
                if (drop && qItem?.qid) rmQueueIds.push(qItem.qid);
                else nextQueue.push(qItem);
              }
              if (rmQueueIds.length) {
                App.State.syncQueue = nextQueue;
                await C.TurDB.bulkRemove('syncQueue', rmQueueIds);
              }

              // 3. 重置本場選手賽道狀態（及全部清除模式之報到狀態），保留配號／晶片 UID／繳費狀態
              const changedParts = [];
              for (const p of App.State.participants) {
                if (!p || p.eventId !== ev.eventId) continue;
                let dirty = false;
                if (String(p.raceStatus || '').trim().toLowerCase() !== 'dns') {
                  p.raceStatus = 'dns';
                  dirty = true;
                }
                if (includeCheckin && String(p.checkinStatus || '').trim().toLowerCase() !== 'pending') {
                  p.checkinStatus = 'pending';
                  dirty = true;
                }
                if (dirty) changedParts.push(p);
              }
              if (changedParts.length) await C.TurDB.bulkPut('participants', changedParts);

              App.State._dataRev = (App.State._dataRev || 0) + 1;
              z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
              closeClearModal();
              renderZ1StageGateBar(App, ev);
              renderZ1ChipControl(App, ev);

              const scopeTxt = includeCheckin ? '全部感應與報到狀態' : '賽道管制點感應（已保留報到）';
              const cntTxt = cloudRes
                ? `雲端刪除 ${cloudRes.deletedLogs || 0} 筆、本機清除 ${rmLogIds.length} 筆、重置 ${Math.max(changedParts.length, cloudRes.resetParticipants || 0)} 位選手`
                : `本機清除 ${rmLogIds.length} 筆、重置 ${changedParts.length} 位選手`;
              App.toast(`🧹 已清除${scopeTxt}！${cntTxt}`, 'success');
            } catch (err) {
              App.toast(`⚠️ 清除感應資料失敗：${err?.message || String(err)}`, 'error');
              execBtn.disabled = false;
              execBtn.textContent = '🗑️ 確認清除';
              updateExecBtn();
            }
          };
        }
      };
    }

    // KPI 單行膠囊快篩點擊
    $$('[data-kpi-status]').forEach((btn) => {
      btn.onclick = () => {
        const nextSt = btn.dataset.kpiStatus || 'all';
        flt.status = (flt.status === nextSt && nextSt !== 'all') ? 'all' : nextSt;
        renderZ1ChipControl(App, ev);
      };
    });

    // 各區塊收折開關（記憶於 App.State.z1TrackUi）
    if ($('#btnZ1TrackToggleStations')) {
      $('#btnZ1TrackToggleStations').onclick = () => {
        ui.stationsOpen = !ui.stationsOpen;
        renderZ1ChipControl(App, ev);
      };
    }
    if ($('#btnZ1TrackToggleSense')) {
      $('#btnZ1TrackToggleSense').onclick = () => {
        ui.senseOpen = !ui.senseOpen;
        renderZ1ChipControl(App, ev);
      };
    }
    if ($('#btnZ1TrackToggleCards')) {
      $('#btnZ1TrackToggleCards').onclick = () => {
        ui.cardsOpen = !ui.cardsOpen;
        renderZ1ChipControl(App, ev);
      };
    }

    $('#z1TrackSenseSt').onchange = (e) => {
      flt.senseSt = e.target.value;
      if (C.NFC.isScanning) { C.NFC.stopScanning(); renderZ1ChipControl(App, ev); }
    };

    $('#z1TrackSenseForm').onsubmit = async (e) => {
      e.preventDefault();
      const inp = $('#z1TrackQuickInput');
      const val = inp.value.trim();
      if (!val) return;
      const res = await adminSenseRunner(App, ev, flt.senseSt, val, 'manual', { bypassDebounce: true });
      inp.value = '';
      renderZ1StageGateBar(App, ev);
      renderZ1ChipControl(App, ev);
      showSenseBanner(res);
      const nextInp = $('#z1TrackQuickInput'); if (nextInp) nextInp.focus();
    };

    if ($('#btnZ1TrackToggleWarMap')) {
      let warMapMounted = false;
      $('#btnZ1TrackToggleWarMap').onclick = async () => {
        const host = $('#z1TrackWarMapHost');
        const btn = $('#btnZ1TrackToggleWarMap');
        if (!host) return;
        const willOpen = host.classList.contains('hidden');
        host.classList.toggle('hidden', !willOpen);
        if (btn) btn.textContent = willOpen ? '🔼 收合賽道地圖' : '🗺️ 賽道地圖';
        if (willOpen && !warMapMounted) {
          warMapMounted = true;
          if (!global.TurMap?.mountPublicLiveMap) {
            host.innerHTML = '<div class="p-4 text-center text-xs text-sky-700 font-bold">🗺️ 正在按需載入即時賽道戰情地圖…</div>';
            const ok = await C.ensureAppModule('map');
            if (!ok || !global.TurMap?.mountPublicLiveMap) {
              warMapMounted = false;
              host.innerHTML = '<div class="p-4 text-center text-xs text-rose-700 font-bold">⚠️ 地圖模組載入失敗，請確認網路後重試。</div>';
              return;
            }
          }
          global.TurMap.mountPublicLiveMap(App, host, {
            event: ev,
            categories: App.State.categories,
            stations: App.State.stations,
            participants: App.State.participants,
            timingLogs: App.State.timingLogs,
            warRoom: true
          });
        }
      };
    }

    $('#btnZ1TrackToggleNfc').onclick = async () => {
      if (C.NFC.isScanning) {
        C.NFC.stopScanning();
        renderZ1ChipControl(App, ev);
        return App.toast('已停止 NFC 感應', 'info');
      }
      try {
        await C.NFC.startScanning(async (tag) => {
          const res = await adminSenseRunner(App, ev, flt.senseSt, tag, 'nfc');
          showSenseBanner(res);
          scheduleZ1ChipRefresh(App, ev);
        }, (err) => App.toast(err.message, 'error'));
        renderZ1ChipControl(App, ev);
        App.toast(`📡 已啟動 ${flt.senseSt} 站 NFC 感應（三段級聯比對＋1.2秒防連觸）`, 'success');
      } catch (err) {
        App.toast(err.message, 'warn');
      }
    };

    $('#z1TrackSearch').oninput = (e) => {
      flt.q = e.target.value;
      App.State.z1TrackPage = 1;
      const pos = e.target.selectionStart;
      renderZ1ChipSubTrack(App, ev, body, lbRows);
      const inp = $('#z1TrackSearch'); if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    };
    $('#z1TrackCatFilter').onchange = (e) => { flt.catId = e.target.value; App.State.z1TrackPage = 1; renderZ1ChipSubTrack(App, ev, body, lbRows); };
    $('#z1TrackStatusFilter').onchange = (e) => { flt.status = e.target.value; App.State.z1TrackPage = 1; renderZ1ChipSubTrack(App, ev, body, lbRows); };
    bindZ1Pager('z1TrackPager', filtered.length, trackPage, trackPageSize, (p, sz) => {
      App.State.z1TrackPage = p;
      App.State.z1TrackPageSize = sz;
      renderZ1ChipSubTrack(App, ev, body, lbRows);
    });

    // 賽道管制明細即時辦理降組／還原原組
    $$('[data-track-downgrade]').forEach((btn) => {
      btn.onclick = () => openDowngradeRunnerModal(App, ev, btn.dataset.trackDowngrade, 'mid_race');
    });

    // 賽道管制明細即時切換棄賽 (DNF) / 賽道狀態
    $$('[data-track-race-status]').forEach((sel) => {
      sel.onchange = async () => {
        const pid = sel.dataset.trackRaceStatus;
        const p = App.State.participants.find((x) => x.participantId === pid);
        if (!p) return;
        p.raceStatus = sel.value;
        await C.TurDB.put('participants', p);
        await App.enqueueSync('updateParticipant', { participantId: pid, raceStatus: p.raceStatus });
        z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
        renderZ1StageGateBar(App, ev);
        renderZ1ChipControl(App, ev);
        App.toast(`已更新 ${p.bibNumber} ${p.name} 賽道狀態為「${p.raceStatus === 'dnf' ? '🛑 棄賽 (DNF)' : p.raceStatus}」`, p.raceStatus === 'dnf' ? 'warn' : 'success');
      };
    });

    // 點擊任一站點時間格 → 原地彈出輕量補登 / 修訂 / 作廢 Modal
    $$('[data-cell-edit]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.dataset.cellEdit;
        const stCode = btn.dataset.cellSt;
        const logId = btn.dataset.cellLog;
        const p = App.State.participants.find((x) => x.participantId === pid);
        if (!p) return;
        const existLog = logId ? App.State.timingLogs.find((l) => l.logId === logId) : null;
        const stObj = App.State.stations.find((s) => s.eventId === ev.eventId && String(s.stationCode).toUpperCase() === stCode);
        const stLabel = stCode === 'CHECKIN' ? 'CHECKIN（報到檢錄）' : `${stCode}${stObj ? `（${stObj.name}）` : ''}`;
        const ed = $('#z1TrackCellEditor');
        ed.classList.remove('hidden');
        ed.innerHTML = `
          <div class="bg-white border-2 border-sky-400 p-4 rounded-2xl shadow-2xl w-full max-w-md space-y-3">
            <div class="flex items-center justify-between gap-2 border-b border-sky-200 pb-2">
              <div class="font-black text-sm text-sky-950">⏱️ ${existLog ? '修訂' : '補登'}站點時間</div>
              <button type="button" id="btnCloseCellEd" class="px-2 py-0.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 font-bold">✕ 關閉</button>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 text-xs bg-slate-50 px-2.5 py-1.5 rounded-lg border">
              <span class="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 mono font-black">${C.escapeHtml(p.bibNumber || '未配號')}</span>
              <span class="font-black text-slate-900">${C.escapeHtml(p.name)}</span>
              <span class="text-slate-400">@</span>
              <span class="font-bold text-sky-800">${C.escapeHtml(stLabel)}</span>
            </div>
            <div class="space-y-1.5">
              <label class="font-bold text-[11px] text-slate-700 block">通過日期與時間 (YYYY-MM-DD HH:mm:ss，按 Enter 儲存)</label>
              <div class="flex gap-1.5">
                <input id="cellEdTime" value="${C.escapeHtml(existLog ? existLog.sensedTime : C.formatDateTime())}" class="flex-1 px-2.5 py-2 border-2 border-slate-300 focus:border-sky-500 rounded-lg bg-white mono font-bold outline-none" />
                <button type="button" id="btnCellEdNow" class="px-2.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 border font-bold whitespace-nowrap">現在時間</button>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t">
              <div>${existLog ? '<button type="button" id="btnCellEdVoid" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold">🗑️ 作廢此筆</button>' : ''}</div>
              <div class="flex items-center gap-2">
                <button type="button" id="btnCancelCellEd" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">取消</button>
                <button type="button" id="btnCellEdSave" class="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black shadow">💾 儲存</button>
              </div>
            </div>
          </div>`;

        const closeCellEd = () => {
          ed.classList.add('hidden');
          document.removeEventListener('keydown', onCellEsc);
        };
        const onCellEsc = (evKey) => {
          if (evKey.key === 'Escape') closeCellEd();
        };
        document.addEventListener('keydown', onCellEsc);
        ed.onclick = (evClick) => { if (evClick.target === ed) closeCellEd(); };
        $('#btnCloseCellEd').onclick = closeCellEd;
        $('#btnCancelCellEd').onclick = closeCellEd;
        $('#btnCellEdNow').onclick = () => { $('#cellEdTime').value = C.formatDateTime(C.getSyncedDate()); $('#cellEdTime').focus(); };

        const timeInp = $('#cellEdTime');
        if (timeInp) {
          timeInp.focus();
          timeInp.select();
          timeInp.onkeydown = (evKey) => {
            if (evKey.key === 'Enter') {
              evKey.preventDefault();
              $('#btnCellEdSave')?.click();
            }
          };
        }

        $('#btnCellEdSave').onclick = async () => {
          const tm = $('#cellEdTime').value.trim();
          if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(tm)) return App.toast('格式須為 YYYY-MM-DD HH:mm:ss', 'error');
          if (existLog) {
            const pCat = App.State.categories.find((c) => c.catId === p.catId) || null;
            const seqRes = C.validateTimingSequence({
              event: ev,
              participant: p,
              category: pCat,
              categories: App.State.categories,
              stations: App.State.stations,
              timingLogs: App.State.timingLogs,
              stationCode: stCode,
              sensedTime: tm,
              excludeLogId: existLog.logId
            });
            if (!seqRes.ok) {
              C.NFC.sound.beepError();
              return App.toast(`🔴 ${seqRes.blockReason}`, 'error');
            }
            existLog.sensedTime = tm;
            existLog.source = 'manual';
            existLog.note = C.appendTimingNoteTags('後台修訂時間', seqRes.noteTags);
            App.State._dataRev = (App.State._dataRev || 0) + 1;
            z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
            await C.TurDB.put('timingLogs', existLog);
            await App.enqueueSync('adjustTimingLog', { log: existLog }, true);
            App.toast(
              seqRes.warnings?.length
                ? `🟡 已更新 ${p.bibNumber} @ ${stCode}（${tm}）· ${seqRes.warningText}`
                : `✅ 已更新 ${p.bibNumber} @ ${stCode} 時間為 ${tm}`,
              seqRes.warnings?.length ? 'warn' : 'success'
            );
          } else {
            let res = await adminSenseRunner(App, ev, stCode, p.bibNumber, 'manual', { customTime: tm, bypassDebounce: true, allowDuplicateFinish: true, note: '矩陣補登' });
            if (!res.ok && res.needsSkippedConfirm) {
              const okSkip = confirm(
                `🛑 前站未感應防呆攔截（尚未寫入）\n\n` +
                `跑者：${p.bibNumber} ${p.name}\n` +
                `未感應前站：${res.skippedSummary}\n\n` +
                `請確認是否屬「前站漏登」（非走錯路或抄近路違規）？\n` +
                `按「確定」將放行寫入本站時間 ${tm}（事後請補登前站時間）；按「取消」不寫入。`
              );
              if (!okSkip) return;
              res = await adminSenseRunner(App, ev, stCode, p.bibNumber, 'manual', {
                customTime: tm,
                bypassDebounce: true,
                allowDuplicateFinish: true,
                allowSkippedOverride: true,
                note: '矩陣補登 [後台確認前站漏登放行]'
              });
            }
            if (!res.ok) return App.toast(res.msg, 'error');
            App.toast(res.msg, res.level === 'warn' ? 'warn' : 'success');
          }
          closeCellEd();
          renderZ1StageGateBar(App, ev);
          renderZ1ChipControl(App, ev);
        };
        if ($('#btnCellEdVoid')) {
          $('#btnCellEdVoid').onclick = async () => {
            if (!confirm(`確定作廢 ${p.bibNumber} @ ${stCode}（${existLog.sensedTime}）這筆感應紀錄嗎？`)) return;
            existLog.isValid = false;
            await C.TurDB.put('timingLogs', existLog);
            await App.enqueueSync('adjustTimingLog', { log: existLog });
            if (stCode === 'CHECKIN') {
              p.checkinStatus = 'pending';
              await C.TurDB.put('participants', p);
              await App.enqueueSync('updateParticipant', { participantId: p.participantId, checkinStatus: 'pending' });
            } else if (stCode === 'FINISH') {
              const hasOtherFin = App.State.timingLogs.some((l) => l.eventId === ev.eventId && String(l.bibNumber).toUpperCase() === String(p.bibNumber).toUpperCase() && String(l.stationCode).toUpperCase() === 'FINISH' && l.isValid !== false);
              if (!hasOtherFin) {
                p.raceStatus = 'on_track';
                await C.TurDB.put('participants', p);
                await App.enqueueSync('updateParticipant', { participantId: p.participantId, raceStatus: 'on_track' });
              }
            }
            closeCellEd();
            renderZ1StageGateBar(App, ev);
            renderZ1ChipControl(App, ev);
            App.toast(`🗑️ 已作廢 ${p.bibNumber} @ ${stCode}`, 'info');
          };
        }
      };
    });

    // 繞圈賽：彈出逐圈明細與補刪圈 Modal（移除單圈配速）
    $$('[data-open-lap-mgr]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.dataset.openLapMgr;
        const row = lbRows.find((r) => r.participant.participantId === pid);
        if (!row) return;
        const p = row.participant;
        const lapBox = $('#z1TrackLapEditor');
        lapBox.classList.remove('hidden');
        lapBox.innerHTML = `
          <div class="bg-white border-2 border-indigo-400 p-4 rounded-2xl shadow-2xl w-full max-w-xl space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 pb-2">
              <div class="font-black text-sm text-indigo-950">🔁 逐圈明細管理：${C.escapeHtml(p.bibNumber)} ${C.escapeHtml(p.name)}（有效 ${row.lapCount} 圈 / ${row.totalDistanceKm.toFixed(2)} km）</div>
              <button type="button" id="btnCloseLapEd" class="px-2 py-0.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 font-bold">✕ 關閉</button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <input id="lapAddTime" value="${C.formatDateTime()}" placeholder="YYYY-MM-DD HH:mm:ss" class="px-2.5 py-1.5 border rounded-lg bg-white mono font-bold w-52" />
              <button type="button" id="btnLapAddSubmit" class="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black">+ 補登一圈</button>
            </div>
            <div class="max-h-56 overflow-y-auto bg-white rounded-lg border">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-100 sticky top-0">
                  <tr><th class="p-1.5">圈次</th><th class="p-1.5">通過時間</th><th class="p-1.5">單圈耗時</th><th class="p-1.5">累積里程</th><th class="p-1.5">操作</th></tr>
                </thead>
                <tbody class="divide-y mono">
                  ${row.lapDetails.map((ld) => `
                    <tr class="${ld.overtime ? 'bg-rose-50 text-rose-700' : ''}">
                      <td class="p-1.5 font-black">${ld.overtime ? '超時' : `#${ld.lapNumber}`}</td>
                      <td class="p-1.5">${C.escapeHtml(ld.fullTime)}</td>
                      <td class="p-1.5">${ld.segSec !== null ? C.formatDuration(ld.segSec) : '--'}</td>
                      <td class="p-1.5">${ld.cumKm !== null ? `${ld.cumKm.toFixed(2)} km` : '不計入'}</td>
                      <td class="p-1.5"><button type="button" data-void-lap="${C.escapeHtml(ld.logId)}" class="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-sans font-bold">作廢</button></td>
                    </tr>`).join('') || '<tr><td colspan="5" class="p-4 text-center text-slate-400 font-sans">尚無繞圈紀錄</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>`;

        const closeLapEd = () => {
          lapBox.classList.add('hidden');
          document.removeEventListener('keydown', onLapEsc);
        };
        const onLapEsc = (evKey) => {
          if (evKey.key === 'Escape') closeLapEd();
        };
        document.addEventListener('keydown', onLapEsc);
        lapBox.onclick = (evClick) => { if (evClick.target === lapBox) closeLapEd(); };
        $('#btnCloseLapEd').onclick = closeLapEd;
        $('#btnLapAddSubmit').onclick = async () => {
          const tm = $('#lapAddTime').value.trim();
          const res = await adminSenseRunner(App, ev, 'LAP', p.bibNumber, 'manual', { customTime: tm, bypassDebounce: true, note: '後台補圈' });
          if (!res.ok) return App.toast(res.msg, 'error');
          closeLapEd();
          renderZ1StageGateBar(App, ev);
          renderZ1ChipControl(App, ev);
          App.toast(res.msg, 'success');
        };
        $$('[data-void-lap]').forEach((vb) => {
          vb.onclick = async () => {
            const lg = App.State.timingLogs.find((x) => x.logId === vb.dataset.voidLap);
            if (!lg) return;
            lg.isValid = false;
            await C.TurDB.put('timingLogs', lg);
            await App.enqueueSync('adjustTimingLog', { log: lg });
            closeLapEd();
            renderZ1StageGateBar(App, ev);
            renderZ1ChipControl(App, ev);
            App.toast('🗑️ 已作廢該圈紀錄', 'info');
          };
        });
      };
    });
  }

  function renderEventStationsManager(App, ev, hostEl, onChanged, opts = {}) {
    if (!hostEl || !ev) return;
    const sts = App.State.stations
      .filter((s) => s.eventId === ev.eventId)
      .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));
    const stTypeMeta = {
      writer: { label: '發卡寫入站', badge: 'bg-violet-100 text-violet-800' },
      checkin: { label: '報到檢錄', badge: 'bg-emerald-100 text-emerald-800' },
      checkpoint: { label: '中繼管制點', badge: 'bg-sky-100 text-sky-800' },
      finish: { label: '終點衝線', badge: 'bg-rose-100 text-rose-800' },
      lap: { label: '繞圈主拱門', badge: 'bg-indigo-100 text-indigo-800' }
    };
    const evCats = App.State.categories
      .filter((c) => c.eventId === ev.eventId)
      .sort((a, b) => Number(b.distanceKm || 0) - Number(a.distanceKm || 0) || Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0));
    const isLapEvent = ev.raceType === 'lap_timed';
    const hasCustomCatRoutes = evCats.some((c) => C.hasCategoryCustomStationOrder ? C.hasCategoryCustomStationOrder(c) : Boolean(c.stationOrder || c.stationRoute));
    const defaultChipSts = (C.sortEventStationsDefault ? C.sortEventStationsDefault(sts, ev.eventId) : sts)
      .filter((s) => String(s.stationCode || '').toUpperCase() !== 'WRITER' && String(s.stationType || '').toLowerCase() !== 'writer');
    const defaultChipIds = defaultChipSts.map((s) => String(s.stationId));
    const defaultCpDefs = C.DEFAULT_CHECKPOINT_STATIONS || [
      { stationCode: 'CP1', name: 'CP1 檢查站' },
      { stationCode: 'CP2', name: 'CP2 檢查站' },
      { stationCode: 'CP3', name: 'CP3 檢查站' },
      { stationCode: 'CP4', name: 'CP4 檢查站' },
      { stationCode: 'CP5', name: 'CP5 檢查站' }
    ];
    const existingStCodes = new Set(sts.map((s) => String(s.stationCode || '').trim().toUpperCase()));
    const missingDefaultCps = isLapEvent ? [] : defaultCpDefs.filter((cp) => !existingStCodes.has(cp.stationCode));
    const unsetPassCount = sts.filter((s) => !String(s.passcode || '').trim() && !s.hasPasscode).length;

    hostEl.innerHTML = `
      <div class="bg-white p-4 rounded-xl border shadow-sm space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="font-black text-sm">📍 站點與專屬密碼設定</h3>
            <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold mono">${sts.length} 站</span>
            ${unsetPassCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 font-black">⚠️ ${unsetPassCount} 站尚未設定密碼</span>` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${sts.length > 0 ? `<button type="button" data-st-batch-pass class="px-2.5 py-1 rounded-lg ${unsetPassCount > 0 ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 font-black shadow-sm' : 'bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold'}">🔑 一鍵統一密碼</button>` : ''}
            ${sts.length > 0 ? '<button type="button" data-st-random-pass class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-900 font-bold" title="為每個站點產生不同 4 碼非連續數字，防止志工誤登別站">🎲 各站獨立隨機密碼</button>' : ''}
            ${sts.length > 0 ? '<button type="button" data-st-copy-card class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold" title="複製各站執勤密碼清單貼給志工 LINE 群組">📋 複製派發小卡</button>' : ''}
            ${missingDefaultCps.length > 0 ? '<button type="button" data-st-fill-default-cps class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold">✨ 補齊預設五站 (CP1～CP5)</button>' : ''}
            <button type="button" data-st-open-add class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold">+ 新增站點</button>
          </div>
        </div>
        <div class="px-2.5 py-1.5 rounded-lg ${unsetPassCount > 0 ? 'bg-rose-50 border border-rose-200 text-rose-900' : 'bg-slate-50 border border-slate-200 text-slate-600'} text-[11px] font-bold">
          ${unsetPassCount > 0
            ? '⚠️ 未設定密碼之站點將無法從「站點執勤」登入！請點上方「🔑 一鍵設定全站密碼」或各站「🔑 改密碼」補齊並同步雲端；發卡寫入站（WRITER）共用起點報到站（CHECKIN）密碼。'
            : '💡 志工由首頁「站點執勤」點選站點並輸入下列密碼即可進站；發卡寫入站（WRITER）共用起點報到站（CHECKIN）密碼。'}
        </div>

        <div data-st-editor class="hidden p-3 rounded-xl bg-sky-50/80 border-2 border-sky-300 space-y-2.5">
          <div class="flex items-center justify-between border-b border-sky-200 pb-1.5">
            <div data-st-ed-title class="font-black text-sky-950">➕ 新增站點</div>
            <button type="button" data-st-cancel class="text-slate-500 hover:text-slate-800 font-bold">✕ 關閉</button>
          </div>
          <input type="hidden" data-st-field="stationId" value="" />
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div>
              <label class="font-bold text-[11px]">站點代碼 *</label>
              <input data-st-field="stationCode" type="text" placeholder="CP1 / FINISH / LAP" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono uppercase font-bold" />
            </div>
            <div>
              <label class="font-bold text-[11px]">站名 *</label>
              <input data-st-field="name" type="text" placeholder="例：水庫折返站" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
            </div>
            <div>
              <label class="font-bold text-[11px]">類型</label>
              <select data-st-field="stationType" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 font-bold">
                <option value="checkin">報到檢錄</option>
                <option value="checkpoint">中繼管制點</option>
                <option value="finish">終點衝線</option>
                <option value="lap">繞圈主拱門</option>
                <option value="writer">發卡寫入站</option>
              </select>
            </div>
            <div>
              <label class="font-bold text-[11px]">里程 (km)</label>
              <input data-st-field="distanceKm" type="text" inputmode="decimal" autocomplete="off" value="" placeholder="例：10 / 42.195" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono font-bold" />
            </div>
            <div class="col-span-2 sm:col-span-1">
              <label class="font-bold text-[11px] text-emerald-900">🔑 站點密碼 *（4～6 碼非連續數字）</label>
              <input data-st-field="passcode" type="text" inputmode="numeric" maxlength="6" autocomplete="off" value="" placeholder="例：8392" class="w-full px-2.5 py-1.5 border-2 border-emerald-400 rounded-lg bg-white mt-0.5 mono font-black" />
            </div>
          </div>
          <div data-st-lock-hint class="hidden text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5"></div>
          <div class="flex justify-end gap-2">
            <button type="button" data-st-cancel class="px-3 py-1.5 rounded-lg bg-white border font-bold text-slate-600">取消</button>
            <button type="button" data-st-save class="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black shadow">💾 儲存站點</button>
          </div>
        </div>

        <div class="space-y-1.5">
          ${sts.map((s, idx) => {
            const tm = stTypeMeta[s.stationType] || stTypeMeta.checkpoint;
            const rawPass = String(s.passcode || '').trim();
            const passBadgeHtml = rawPass
              ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-black bg-emerald-100 text-emerald-900 mono">🔑 ${C.escapeHtml(rawPass)}</span>`
              : (s.hasPasscode
                ? '<span class="px-1.5 py-0.5 rounded text-[10px] font-black bg-sky-100 text-sky-900">🔑 已設定</span>'
                : '<span class="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300">⚠️ 未設密碼</span>');
            const expInfo = (!isLapEvent && evCats.length > 1 && C.getExpectedCategoriesForStation)
              ? C.getExpectedCategoriesForStation(s.stationCode, evCats, sts)
              : null;
            const catScopeBadge = expInfo && !expInfo.isAllCategories && expInfo.expectedCats.length
              ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-black bg-indigo-100 text-indigo-900">🎯 ${C.escapeHtml(expInfo.expectedCats.map((c) => c.name).join('、'))}</span>`
              : '';
            return `
              <div class="p-2 rounded-lg bg-slate-50 border flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold mono text-[10px]">#${idx + 1}</span>
                  <span class="px-2 py-0.5 rounded bg-slate-900 text-amber-300 font-black mono">${C.escapeHtml(s.stationCode)}</span>
                  <b class="text-slate-900">${C.escapeHtml(s.name)}</b>
                  <span class="px-1.5 py-0.5 rounded font-bold text-[10px] ${tm.badge}">${tm.label}</span>
                  <span class="text-slate-500 mono">${Number(s.distanceKm || 0)} km</span>
                  ${passBadgeHtml}
                  ${catScopeBadge}
                </div>
                <div class="flex flex-wrap items-center gap-1 shrink-0">
                  <button type="button" data-st-quick-pass="${s.stationId}" class="px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 font-bold text-[11px]">🔑 改密碼</button>
                  <button type="button" data-move-st="${s.stationId}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded bg-white border hover:bg-slate-100 disabled:opacity-35" title="上移">↑</button>
                  <button type="button" data-move-st="${s.stationId}" data-dir="1" ${idx === sts.length - 1 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded bg-white border hover:bg-slate-100 disabled:opacity-35" title="下移">↓</button>
                  <button type="button" data-edit-st="${s.stationId}" class="px-2 py-0.5 rounded bg-sky-50 border border-sky-300 text-sky-900 hover:bg-sky-100 font-bold text-[11px]">✏️ 修改</button>
                  <button type="button" data-del-st="${s.stationId}" class="px-2 py-0.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold text-[11px]">刪</button>
                </div>
              </div>`;
          }).join('') || '<div class="text-slate-400 text-center py-4 border border-dashed rounded-lg">本活動尚未建立站點，請點右上「+ 新增站點」</div>'}
        </div>

        ${(!isLapEvent && evCats.length >= 1 && defaultChipSts.length > 0) ? `
          <div class="pt-3 border-t border-indigo-200 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="font-black text-indigo-950 text-xs sm:text-sm">📍 各組別專屬晶片管制站與過站順序</div>
                <div class="text-[11px] text-slate-500">預設為全部站點（依里程排序）；若不同組別經過不同管制站或折返順序，展開組別即可勾選與上下調整順序。</div>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                ${evCats.length > 1 ? '<button type="button" data-st-auto-route class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black shadow-xs">🪄 依里程一鍵自動勾選</button>' : ''}
                ${hasCustomCatRoutes ? '<button type="button" data-st-reset-route class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold">↺ 全部回復預設全部站點</button>' : ''}
              </div>
            </div>
            <div class="space-y-2">
              ${evCats.map((cat) => `
                <div class="p-2.5 rounded-xl bg-slate-50/90 border border-slate-200">
                  <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <div class="font-black text-slate-900 text-xs">${C.escapeHtml(cat.name)} <span class="mono font-normal text-slate-500">(${Number(cat.distanceKm || 0)} km)</span></div>
                  </div>
                  ${buildCatStationOrderDetailsHtml(cat, sts, 'st')}
                </div>`).join('')}
            </div>
          </div>` : ''}
      </div>`;

    const q = (sel) => hostEl.querySelector(sel);
    const qAll = (sel) => Array.from(hostEl.querySelectorAll(sel));
    const edBox = q('[data-st-editor]');
    const fId = q('[data-st-field="stationId"]');
    const fCode = q('[data-st-field="stationCode"]');
    const fName = q('[data-st-field="name"]');
    const fType = q('[data-st-field="stationType"]');
    const fKm = q('[data-st-field="distanceKm"]');
    const fPass = q('[data-st-field="passcode"]');
    const lockHint = q('[data-st-lock-hint]');
    const edTitle = q('[data-st-ed-title]');

    const normalizeKmInput = (raw) => {
      // 支援全形數字與全形小數點自動轉半形，並僅保留單一小數點與數字（可自由輸入整數或小數公里數）
      const half = String(raw ?? '')
        .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
        .replace(/[．。]/g, '.')
        .replace(/[^0-9.]/g, '');
      const parts = half.split('.');
      if (parts.length <= 1) return parts[0];
      return `${parts[0] || '0'}.${parts.slice(1).join('').slice(0, 3)}`;
    };

    const resetEditor = () => {
      fId.value = '';
      fCode.value = '';
      fCode.disabled = false;
      fName.value = '';
      fType.value = ev.raceType === 'lap_timed' ? 'lap' : 'checkpoint';
      fKm.value = '';
      if (fPass) fPass.value = '1234';
      lockHint.classList.add('hidden');
      lockHint.textContent = '';
      edTitle.textContent = '➕ 新增站點';
      edBox.classList.add('hidden');
    };

    fKm.oninput = () => {
      const cleaned = normalizeKmInput(fKm.value);
      if (fKm.value !== cleaned) fKm.value = cleaned;
    };

    fCode.oninput = () => {
      if (fId.value) return;
      const c = fCode.value.trim().toUpperCase();
      if (c === 'CHECKIN') fType.value = 'checkin';
      else if (c === 'FINISH') fType.value = 'finish';
      else if (c === 'LAP') fType.value = 'lap';
      else if (c === 'WRITER') fType.value = 'writer';
      else if (c.startsWith('CP')) fType.value = 'checkpoint';
    };

    if (q('[data-st-fill-default-cps]')) {
      q('[data-st-fill-default-cps]').onclick = async () => {
        if (!missingDefaultCps.length) return;
        const maxDistKm = Math.max(
          1,
          ...evCats.map((c) => Number(c.distanceKm || 0)),
          ...sts.map((s) => Number(s.distanceKm || 0)),
          42.195
        );
        const templateSts = C.buildDefaultEventStations
          ? C.buildDefaultEventStations({ eventId: ev.eventId, raceType: 'distance', maxDistKm, defaultPasscode: '1234' })
          : [];
        const usedIds = new Set(App.State.stations.map((s) => String(s.stationId)));
        const tsSuffix = Date.now().toString().slice(-4);
        const added = [];
        for (const cpDef of missingDefaultCps) {
          const tpl = templateSts.find((t) => String(t.stationCode).toUpperCase() === cpDef.stationCode);
          let nextId = tpl ? tpl.stationId : `ST-${ev.eventId}-${cpDef.stationCode}`;
          if (usedIds.has(nextId)) nextId = `ST-${ev.eventId}-${cpDef.stationCode}-${tsSuffix}`;
          usedIds.add(nextId);
          const newSt = {
            stationId: nextId,
            eventId: ev.eventId,
            stationCode: cpDef.stationCode,
            name: cpDef.name,
            distanceKm: tpl ? tpl.distanceKm : 0,
            stationType: 'checkpoint',
            orderIndex: sts.length + added.length,
            passcode: '1234'
          };
          App.State.stations.push(newSt);
          added.push(newSt);
        }
        const merged = C.sortEventStationsDefault
          ? C.sortEventStationsDefault(App.State.stations.filter((s) => s.eventId === ev.eventId), ev.eventId)
          : App.State.stations.filter((s) => s.eventId === ev.eventId);
        for (let i = 0; i < merged.length; i++) {
          merged[i].orderIndex = i;
          await C.TurDB.put('stations', merged[i]);
          await App.enqueueSync('saveStation', { station: merged[i] }, false);
        }
        if (App.syncPushNow && App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine) {
          App.syncPushNow(true);
        }
        App.toast(`✨ 已補齊 ${added.length} 站預設檢查站（${added.map((s) => s.stationCode).join('、')}，預設密碼 1234）`, 'success');
        if (onChanged) onChanged();
      };
    }

    q('[data-st-open-add]').onclick = () => {
      resetEditor();
      const nextCp = sts.filter((s) => /^CP\d+$/i.test(s.stationCode)).length + 1;
      fCode.value = ev.raceType === 'lap_timed' && !sts.some((s) => s.stationCode === 'LAP') ? 'LAP' : `CP${nextCp}`;
      fName.value = fCode.value === 'LAP' ? '主會場繞圈拱門' : `CP${nextCp} 檢查站`;
      fType.value = fCode.value === 'LAP' ? 'lap' : 'checkpoint';
      if (fPass) fPass.value = '1234';
      edBox.classList.remove('hidden');
      fName.focus();
    };
    qAll('[data-st-cancel]').forEach((b) => { b.onclick = resetEditor; });

    qAll('[data-edit-st]').forEach((b) => {
      b.onclick = () => {
        const stObj = sts.find((x) => x.stationId === b.dataset.editSt);
        if (!stObj) return;
        const logCnt = App.State.timingLogs.filter((l) => l.eventId === ev.eventId && l.stationCode === stObj.stationCode).length;
        fId.value = stObj.stationId;
        fCode.value = stObj.stationCode;
        fCode.disabled = logCnt > 0;
        fName.value = stObj.name || '';
        fType.value = stObj.stationType || 'checkpoint';
        fKm.value = String(Number(stObj.distanceKm || 0));
        if (fPass) fPass.value = String(stObj.passcode || '').trim();
        if (logCnt > 0) {
          lockHint.textContent = `🔒 本站已有 ${logCnt} 筆感應紀錄，站點代碼鎖定不可改（仍可自由修改站名、類型、里程與密碼）`;
          lockHint.classList.remove('hidden');
        } else {
          lockHint.classList.add('hidden');
        }
        edTitle.textContent = `✏️ 修改站點：${stObj.stationCode} ${stObj.name}`;
        edBox.classList.remove('hidden');
        fName.focus();
      };
    });

    q('[data-st-save]').onclick = async () => {
      const editId = fId.value.trim();
      const code = fCode.value.trim().toUpperCase().replace(/\s+/g, '');
      const name = fName.value.trim();
      const stationType = fType.value;
      const rawPass = String(fPass?.value || '').trim();
      const existingSt = editId ? App.State.stations.find((x) => x.stationId === editId) : null;
      let passcode = rawPass;
      if (!passcode && existingSt && existingSt.hasPasscode) {
        passcode = ''; // 修改既有站點若留空則維持雲端原密碼（防洗白）
      } else {
        if (!passcode) passcode = C.generateRandomStationPin ? C.generateRandomStationPin(4) : '8392';
        const pChk = C.validateStationPasscode ? C.validateStationPasscode(passcode) : { ok: true };
        if (!pChk.ok) {
          if (fPass) fPass.focus();
          return App.toast(`🔒 ${pChk.reason}`, 'error');
        }
      }
      const kmRaw = normalizeKmInput(fKm.value).trim();
      const kmParsed = kmRaw === '' ? 0 : Number(kmRaw);
      if (isNaN(kmParsed) || kmParsed < 0) {
        fKm.focus();
        return App.toast('請輸入正確的累計距離（km，例如 10、25 或 42.195）', 'error');
      }
      const distanceKm = Number(kmParsed.toFixed(3));
      if (!code) return App.toast('請填寫站點代碼（例：CP1、FINISH、LAP）', 'error');
      if (!name) return App.toast('請填寫站點名稱', 'error');

      const dup = sts.find((s) => String(s.stationCode).toUpperCase() === code && s.stationId !== editId);
      if (dup) return App.toast(`本活動已有重複站點代碼「${code}」`, 'error');

      if (editId) {
        const stObj = App.State.stations.find((s) => s.stationId === editId);
        if (!stObj) return;
        stObj.stationCode = code;
        stObj.name = name;
        stObj.stationType = stationType;
        stObj.distanceKm = distanceKm;
        stObj.passcode = passcode;
        await C.TurDB.put('stations', stObj);
        await App.enqueueSync('saveStation', { station: stObj });
        App.toast(`✅ 已更新站點「${code} ${name}」（密碼：${passcode}）`, 'success');
      } else {
        const st = {
          stationId: `ST-${Date.now().toString().slice(-6)}`,
          eventId: ev.eventId,
          stationCode: code,
          name,
          distanceKm,
          stationType,
          orderIndex: sts.length,
          passcode
        };
        App.State.stations.push(st);
        await C.TurDB.put('stations', st);
        await App.enqueueSync('saveStation', { station: st });
        App.toast(`✅ 已新增站點「${code} ${name}」（站點密碼：${passcode}）`, 'success');
      }
      if (onChanged) onChanged();
    };

    const buildVolunteerDispatchText = (stationList) => {
      const base = (App.getPublicSiteUrl ? App.getPublicSiteUrl() : `${location.origin}${location.pathname}`).replace(/\/?$/, '/');
      const ownerLbl = ev.ownerUsername || App.State.currentUser?.username || '-';
      const lines = [
        `【跑管家｜站點執勤密碼派發】`,
        `🏁 活動：${ev.nameZh}`,
        `👤 承辦歸屬：${ownerLbl}`,
        `🔗 執勤入口：${base}`,
        `📌 進站步驟：點首頁「站點執勤」→ 選本活動 → 點所屬站點 → 輸入下方密碼`,
        `——————————————`
      ];
      stationList.forEach((s) => {
        const pw = String(s.passcode || '').trim();
        lines.push(`• ${s.stationCode} ${s.name}：${pw || '（雲端已加密隱藏，如需重發請點該站改密碼）'}`);
      });
      lines.push(`• WRITER 發卡寫入站：共用 CHECKIN 報到站密碼`);
      lines.push(`⚠️ 活動結案後站點密碼將自動失效。`);
      return lines.join('\n');
    };

    const copyDispatchCard = async (stationList) => {
      const txt = buildVolunteerDispatchText(stationList);
      try {
        await navigator.clipboard.writeText(txt);
        App.toast('📋 已複製「志工執勤密碼派發小卡」，可直接貼至 LINE 工作群組！', 'success');
      } catch (_) {
        prompt('請複製以下志工派發小卡文字：', txt);
      }
    };

    if (q('[data-st-copy-card]')) {
      q('[data-st-copy-card]').onclick = () => copyDispatchCard(sts);
    }

    if (q('[data-st-batch-pass]')) {
      q('[data-st-batch-pass]').onclick = async () => {
        const chkSt = sts.find((x) => String(x.stationCode || '').toUpperCase() === 'CHECKIN');
        const curExisting = String(chkSt?.passcode || sts.find((x) => String(x.passcode || '').trim())?.passcode || '').trim();
        const suggested = (curExisting && C.validateStationPasscode?.(curExisting).ok)
          ? curExisting
          : (C.generateRandomStationPin ? C.generateRandomStationPin(4) : '8392');
        const nextPw = prompt(`🔑 一鍵統一設定「${ev.nameZh}」全場 ${sts.length} 個站點密碼：\n（規則：4～6 碼非連續純數字，例：8392 或 471925；將套用至全場所有站點）`, suggested);
        if (nextPw === null) return;
        const cleaned = String(nextPw).trim();
        const pChk = C.validateStationPasscode ? C.validateStationPasscode(cleaned) : { ok: Boolean(cleaned), reason: '站點密碼不可空白' };
        if (!pChk.ok) return App.toast(`🔒 ${pChk.reason}`, 'error');
        const btn = q('[data-st-batch-pass]');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ 批次寫入中…'; }
        try {
          for (const stObj of sts) {
            stObj.passcode = cleaned;
            stObj.hasPasscode = true;
            await C.TurDB.put('stations', stObj);
            await App.enqueueSync('saveStation', { station: stObj }, false);
          }
          if (App.syncPushNow && App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine) {
            await App.syncPushNow(true);
          }
          App.toast(`✅ 已批次設定全場 ${sts.length} 站密碼為「${cleaned}」並同步雲端！`, 'success');
          if (onChanged) onChanged();
        } catch (err) {
          App.toast(`⚠️ 批次設定密碼失敗：${err?.message || '請稍後再試'}`, 'error');
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = '🔑 一鍵統一密碼'; }
        }
      };
    }

    if (q('[data-st-random-pass]')) {
      q('[data-st-random-pass]').onclick = async () => {
        if (!confirm(`🎲 確定為「${ev.nameZh}」全部 ${sts.length} 個站點分別產生獨立的 4 碼非連續隨機數字密碼嗎？\n\n（各站不同密碼可防止志工誤登別站；產生後可按「📋 複製派發小卡」貼給各站站長）`)) return;
        const btn = q('[data-st-random-pass]');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ 配發中…'; }
        try {
          const used = new Set();
          for (const stObj of sts) {
            let pin = C.generateRandomStationPin ? C.generateRandomStationPin(4) : '8392';
            let guard = 0;
            while (used.has(pin) && guard < 20) {
              pin = C.generateRandomStationPin ? C.generateRandomStationPin(4) : String(2047 + guard * 13);
              guard++;
            }
            used.add(pin);
            stObj.passcode = pin;
            stObj.hasPasscode = true;
            await C.TurDB.put('stations', stObj);
            await App.enqueueSync('saveStation', { station: stObj }, false);
          }
          if (App.syncPushNow && App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine) {
            await App.syncPushNow(true);
          }
          await copyDispatchCard(sts);
          if (onChanged) onChanged();
        } catch (err) {
          App.toast(`⚠️ 配發獨立密碼失敗：${err?.message || '請稍後再試'}`, 'error');
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = '🎲 各站獨立隨機密碼'; }
        }
      };
    }

    qAll('[data-st-quick-pass]').forEach((b) => {
      b.onclick = async () => {
        const stObj = App.State.stations.find((x) => x.stationId === b.dataset.stQuickPass);
        if (!stObj) return;
        const curPw = String(stObj.passcode || '').trim();
        const suggested = (curPw && C.validateStationPasscode?.(curPw).ok)
          ? curPw
          : (C.generateRandomStationPin ? C.generateRandomStationPin(4) : '8392');
        const nextPw = prompt(`🔑 設定「${stObj.stationCode} ${stObj.name}」站點密碼：\n（規則：4～6 碼非連續純數字，例：8392 或 471925）`, suggested);
        if (nextPw === null) return;
        const cleaned = String(nextPw).trim();
        const pChk = C.validateStationPasscode ? C.validateStationPasscode(cleaned) : { ok: Boolean(cleaned), reason: '站點密碼不可空白' };
        if (!pChk.ok) return App.toast(`🔒 ${pChk.reason}`, 'error');
        stObj.passcode = cleaned;
        stObj.hasPasscode = true;
        await C.TurDB.put('stations', stObj);
        await App.enqueueSync('saveStation', { station: stObj });
        App.toast(`✅ 已更新「${stObj.stationCode} ${stObj.name}」站點密碼為 ${cleaned}`, 'success');
        if (onChanged) onChanged();
      };
    });

    const saveCatOrderAndRoute = async (catObj, stationListOrEmpty, immediate = true) => {
      if (!stationListOrEmpty || !stationListOrEmpty.length) {
        catObj.stationOrder = '';
        catObj.stationRoute = '';
      } else {
        const ids = stationListOrEmpty.map((s) => String(s.stationId));
        const codes = stationListOrEmpty.map((s) => String(s.stationCode || '').trim().toUpperCase());
        const isDef = ids.length === defaultChipIds.length && ids.every((id, i) => id === defaultChipIds[i]);
        catObj.stationOrder = isDef ? '' : JSON.stringify(ids);
        catObj.stationRoute = isDef ? '' : codes.join(',');
      }
      await C.TurDB.put('categories', catObj);
      await App.enqueueSync('saveCategory', { category: catObj }, immediate);
    };

    if (!isLapEvent && evCats.length >= 1 && defaultChipSts.length > 0) {
      bindCatStationOrderControls(App, hostEl, ev, evCats, sts, () => { if (onChanged) onChanged(); });
    }

    if (q('[data-st-auto-route]')) {
      q('[data-st-auto-route]').onclick = async () => {
        for (const cat of evCats) {
          const suggestedList = C.suggestCategoryStationOrder ? C.suggestCategoryStationOrder(cat, sts) : defaultChipSts;
          await saveCatOrderAndRoute(cat, suggestedList, false);
        }
        if (App.syncPushNow && App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine) {
          App.syncPushNow(true);
        }
        App.toast('🪄 已依各組里程自動設定專屬管制站與過站順序！', 'success');
        if (onChanged) onChanged();
      };
    }

    if (q('[data-st-reset-route]')) {
      q('[data-st-reset-route]').onclick = async () => {
        let changedCnt = 0;
        for (const cat of evCats) {
          if (cat.stationOrder || cat.stationRoute) {
            await saveCatOrderAndRoute(cat, [], false);
            changedCnt += 1;
          }
        }
        if (changedCnt > 0 && App.syncPushNow && App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine) {
          App.syncPushNow(true);
        }
        App.toast('↺ 已將全部組別回復為「預設全部站點」', 'info');
        if (onChanged) onChanged();
      };
    }

    qAll('[data-move-st]').forEach((b) => {
      b.onclick = async () => {
        const idx = sts.findIndex((s) => s.stationId === b.dataset.moveSt);
        const dir = Number(b.dataset.dir);
        const targetIdx = idx + dir;
        if (idx < 0 || targetIdx < 0 || targetIdx >= sts.length) return;
        const reordered = [...sts];
        const [moved] = reordered.splice(idx, 1);
        reordered.splice(targetIdx, 0, moved);
        for (let i = 0; i < reordered.length; i++) {
          reordered[i].orderIndex = i;
          await C.TurDB.put('stations', reordered[i]);
          await App.enqueueSync('saveStation', { station: reordered[i] }, false);
        }
        if (App.syncPushNow && App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine) {
          App.syncPushNow(true);
        }
        if (onChanged) onChanged();
      };
    });

    qAll('[data-del-st]').forEach((b) => {
      b.onclick = async () => {
        const sid = b.dataset.delSt;
        const stObj = App.State.stations.find((s) => s.stationId === sid);
        if (!stObj) return;
        const logCnt = App.State.timingLogs.filter((l) => l.eventId === ev.eventId && l.stationCode === stObj.stationCode).length;
        if (logCnt > 0) {
          return App.toast(`🔒 防呆攔截：站點「${stObj.stationCode}」已有 ${logCnt} 筆感應紀錄，禁止刪除！`, 'error');
        }
        if (!confirm(`確定刪除站點「${stObj.stationCode} ${stObj.name}」嗎？`)) return;
        App.State.stations = App.State.stations.filter((s) => s.stationId !== sid);
        await C.TurDB.remove('stations', sid);
        await App.enqueueSync('deleteStation', { stationId: sid });
        App.toast(`🗑️ 已刪除站點「${stObj.stationCode}」`, 'info');
        if (onChanged) onChanged();
      };
    });
  }

  function renderZ1Score(App, ev) {
    const rows = C.computeLeaderboard({
      event: ev, categories: App.State.categories, stations: App.State.stations,
      participants: App.State.participants, timingLogs: App.State.timingLogs
    });
    const logs = App.State.timingLogs.filter((l) => l.eventId === ev.eventId).reverse();
    const sts = App.State.stations.filter((s) => s.eventId === ev.eventId);
    const gate = C.evaluateEventStageGates({
      event: ev, categories: App.State.categories, stations: App.State.stations,
      participants: App.State.participants, timingLogs: App.State.timingLogs,
      users: App.State.users,
      syncQueue: App.State.syncQueue, hasCloudGas: Boolean(App.State.gasUrl)
    });
    const hasBlockers = gate.closureBlockers.length > 0;
    const renderGateDetailCard = (item, tone) => {
      const isBlock = tone === 'block';
      const jumpLabelMap = { setup: '⚙️ 前往活動設定', recon: '💳 前往對帳配號', chip: '📡 前往賽道管制', score: '☁️ 檢查佇列／紀錄' };
      const runnerListHtml = Array.isArray(item.runners) && item.runners.length ? `
        <div class="mt-1.5 flex flex-wrap gap-1 max-h-28 overflow-y-auto">
          ${item.runners.map((rn) => `
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border ${isBlock ? 'border-rose-300 text-rose-950' : 'border-amber-300 text-amber-950'} text-[11px] font-bold">
              <span class="mono font-black">${C.escapeHtml(rn.bibNumber || '未配號')}</span>
              <span>${C.escapeHtml(rn.name || '-')}</span>
              ${rn.note ? `<span class="text-[10px] opacity-75">(${C.escapeHtml(rn.note)})</span>` : ''}
            </span>`).join('')}
        </div>` : '';
      return `
        <div class="p-2.5 rounded-lg ${isBlock ? 'bg-rose-100/90 border border-rose-300 text-rose-950' : 'bg-amber-100/80 border border-amber-300 text-amber-950'} space-y-1">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-black">${isBlock ? '⛔' : '⚠️'} ${C.escapeHtml(item.title || item.detail)}</div>
            ${item.jumpTab && item.jumpTab !== 'score' ? `<button type="button" data-z1-gate-jump="${C.escapeHtml(item.jumpTab)}" data-z1-gate-sub="${C.escapeHtml(item.jumpSubTab || '')}" class="px-2.5 py-0.5 rounded-lg ${isBlock ? 'bg-rose-700 hover:bg-rose-600 text-white' : 'bg-amber-600 hover:bg-amber-500 text-white'} font-black text-[11px]">${jumpLabelMap[item.jumpTab] || '前往處理'} →</button>` : ''}
          </div>
          <div class="text-[11px] opacity-90">${C.escapeHtml(item.detail || '')}</div>
          ${runnerListHtml}
        </div>`;
    };
    const blockerCards = (gate.closureBlockerDetails && gate.closureBlockerDetails.length)
      ? gate.closureBlockerDetails.map((it) => renderGateDetailCard(it, 'block')).join('')
      : gate.closureBlockers.map((b) => `<div class="p-2 rounded bg-rose-100 text-rose-900">⛔ ${C.escapeHtml(b)}</div>`).join('');
    const warningCards = (gate.closureWarningDetails && gate.closureWarningDetails.length)
      ? gate.closureWarningDetails.map((it) => renderGateDetailCard(it, 'warn')).join('')
      : gate.closureWarnings.map((w) => `<div class="p-2 rounded bg-amber-100 text-amber-950">⚠️ ${C.escapeHtml(w)}</div>`).join('');

    const scoreRowSize = Number(App.State.z1ScoreRowSize) || 50;
    const scoreRowPages = Math.max(1, Math.ceil(rows.length / scoreRowSize));
    const scoreRowPage = Math.min(Math.max(1, Number(App.State.z1ScoreRowPage) || 1), scoreRowPages);
    App.State.z1ScoreRowPage = scoreRowPage;
    const scoreRowSlice = rows.slice((scoreRowPage - 1) * scoreRowSize, scoreRowPage * scoreRowSize);

    const scoreFilteredLogs = logs.filter((l) => (App.State.z1ScoreLogStation || 'all') === 'all' || String(l.stationCode).toUpperCase() === String(App.State.z1ScoreLogStation).toUpperCase());
    const scoreLogSize = Number(App.State.z1ScoreLogSize) || 50;
    const scoreLogPages = Math.max(1, Math.ceil(scoreFilteredLogs.length / scoreLogSize));
    const scoreLogPage = Math.min(Math.max(1, Number(App.State.z1ScoreLogPage) || 1), scoreLogPages);
    App.State.z1ScoreLogPage = scoreLogPage;
    const scoreLogSlice = scoreFilteredLogs.slice((scoreLogPage - 1) * scoreLogSize, scoreLogPage * scoreLogSize);

    const box = $('#z1-score');
    box.innerHTML = `
      <div id="z1ClosureGateBox" class="rounded-xl p-4 border-2 ${hasBlockers ? 'bg-rose-50 border-rose-300' : (gate.closureWarnings.length ? 'bg-amber-50 border-amber-300' : 'bg-emerald-50 border-emerald-300')} space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-1.5 font-black text-sm ${hasBlockers ? 'text-rose-950' : (gate.closureWarnings.length ? 'text-amber-950' : 'text-emerald-950')}">
              <span>🔒 結案檢核（${hasBlockers ? `阻塞 ${gate.closureBlockers.length} 項` : (gate.closureWarnings.length ? `提醒 ${gate.closureWarnings.length} 項・可結案` : '✅ 全數通過')}）</span>
              <button type="button" id="btnZ1ClosureInfoToggle" class="w-5 h-5 rounded-full bg-white/90 border border-slate-300 text-slate-700 font-black text-[11px] inline-flex items-center justify-center hover:bg-sky-100" title="檢視結案 3 大防呆規則">ℹ️</button>
            </div>
            <div class="text-[11px] text-slate-600 mt-0.5">
              已繳 <b>${gate.metrics.paidCount}</b> ｜ 完賽 <b>${gate.metrics.finishedCount}</b> ｜ 在途 <b>${gate.metrics.onTrackCount}</b> ｜ 棄賽 DNF <b>${gate.metrics.dnfCount || 0}</b>
            </div>
            <div class="text-[11px] text-indigo-800 font-bold mt-1">
              📘 結案導引：點選右側「🔒 結案鎖定」後，系統將自動移轉至「專區 2：結案區」，即可執行 DUV 國際超馬匯出、三軌證書產製與月結瘦身。
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            ${gate.metrics.pendingSyncCount > 0 ? '<button id="btnZ1ClosureSync" class="px-3 py-2 rounded-xl bg-sky-600 text-white font-bold">☁️ 上傳佇列</button>' : ''}
            ${gate.metrics.onTrackCount > 0 ? `<button id="btnZ1MarkOnTrackDnf" class="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 font-black">🛑 在途 ${gate.metrics.onTrackCount} 人轉 DNF</button>` : ''}
            <button id="btnZ1LockFinish" ${hasBlockers ? 'disabled' : ''} class="px-4 py-2 rounded-xl font-black shadow ${hasBlockers ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-rose-600 hover:bg-rose-500 text-white'}">🔒 結案鎖定</button>
          </div>
        </div>
        <div id="z1ClosureRulePopover" class="hidden tur-info-pop p-2.5 rounded-lg bg-white/95 border border-slate-300 text-[11px] text-slate-700 leading-relaxed">
          結案鎖定前強制檢核：待傳佇列歸零、無待對帳／未配號阻塞異常、且已完成鳴槍與完賽判定（棄賽 DNF 不阻塞結案）。鎖定時須輸入大寫 <b>LOCK</b> 二次確認。
        </div>
        ${gate.closureBlockers.length ? `<div class="space-y-1.5">${blockerCards}</div>` : ''}
        ${gate.closureWarnings.length ? `<div class="space-y-1.5">${warningCards}</div>` : ''}
      </div>

      ${buildEventRatioStatsHtml(App, ev, '📊 活動統計')}

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div class="bg-white p-4 rounded-xl border shadow-sm space-y-2">
          <h3 class="font-black text-sm">⚖️ 成績與罰時（共 ${rows.length} 人）</h3>
          <div class="max-h-96 overflow-x-auto overflow-y-auto">
            <table class="w-full text-left">
              <thead class="bg-slate-100 sticky top-0 z-10">
                <tr><th class="p-1.5 whitespace-nowrap">名次</th><th class="p-1.5 whitespace-nowrap sticky left-0 z-20 bg-slate-100" style="box-shadow:2px 0 4px -2px rgba(0,0,0,0.12)">號碼布/姓名</th><th class="p-1.5 whitespace-nowrap">成績/里程</th><th class="p-1.5 whitespace-nowrap">狀態</th><th class="p-1.5 whitespace-nowrap">罰時(s)</th><th class="p-1.5 whitespace-nowrap">存</th></tr>
              </thead>
              <tbody class="divide-y">
                ${scoreRowSlice.map((r) => `
                  <tr>
                    <td class="p-1.5 font-black mono whitespace-nowrap">${r.isUnranked ? '<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300 text-[10px]">⬇️ 降組不計</span>' : `<span class="text-amber-600">${r.overallRank}</span>`}</td>
                    <td class="p-1.5 sticky left-0 z-10 bg-white whitespace-nowrap" style="box-shadow:2px 0 4px -2px rgba(0,0,0,0.08)">
                      <div><b>${r.participant.bibNumber}</b> ${C.escapeHtml(r.participant.name)}</div>
                      <div class="text-[10px] text-slate-500">${C.escapeHtml(r.category.name)}${r.downgrade?.isDowngraded ? ` <span class="px-1 py-0.5 rounded bg-purple-100 text-purple-800 font-bold">⬇️ 原${C.escapeHtml(r.downgrade.fromCatName)}</span>` : ''}</div>
                    </td>
                    <td class="p-1.5 mono whitespace-nowrap">${C.formatDuration(r.elapsedSec)}<div class="text-[10px] text-emerald-700">${r.totalDistanceKm} km ${r.lapCount ? `(${r.lapCount}圈)` : ''}</div></td>
                    <td class="p-1.5">
                      <select data-z1-st="${r.participant.participantId}" class="border rounded px-1 py-0.5">
                        ${['dns', 'on_track', 'finished', 'dnf'].map((s) => `<option value="${s}" ${r.participant.raceStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
                      </select>
                    </td>
                    <td class="p-1.5"><input data-z1-pen="${r.participant.participantId}" type="number" value="${r.participant.penaltySeconds || 0}" class="w-14 border rounded px-1 py-0.5 mono" /></td>
                    <td class="p-1.5 whitespace-nowrap">
                      <div class="flex items-center gap-1">
                        <button type="button" data-z1-save-p="${r.participant.participantId}" class="px-2 py-0.5 rounded bg-slate-900 text-white font-bold">套用</button>
                        <button type="button" data-z1-score-dg="${r.participant.participantId}" title="辦理降組或還原原組" class="px-1.5 py-0.5 rounded bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold">${r.downgrade?.isDowngraded ? '↩️' : '⬇️'}</button>
                      </div>
                    </td>
                  </tr>`).join('') || '<tr><td colspan="6" class="p-4 text-center text-slate-400">尚無排號選手</td></tr>'}
              </tbody>
            </table>
          </div>
          ${buildZ1PagerHtml('z1ScoreRowPager', rows.length, scoreRowPage, scoreRowSize)}
        </div>

        <div class="bg-white p-4 rounded-xl border shadow-sm space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-black text-sm">🛠️ 補登與明細（共 ${scoreFilteredLogs.length} 筆）</h3>
            <select id="z1ScoreLogStFilter" class="px-2.5 py-1 border border-indigo-300 rounded-lg bg-indigo-50/50 text-xs font-bold text-indigo-950">
              <option value="all" ${(App.State.z1ScoreLogStation || 'all') === 'all' ? 'selected' : ''}>📍 全部站點 (${logs.length} 筆)</option>
              ${sts.map((s) => {
                const cnt = logs.filter((l) => String(l.stationCode).toUpperCase() === String(s.stationCode).toUpperCase()).length;
                return `<option value="${C.escapeHtml(s.stationCode)}" ${(App.State.z1ScoreLogStation || 'all') === s.stationCode ? 'selected' : ''}>${C.escapeHtml(s.stationCode)} ${C.escapeHtml(s.name)} (${cnt} 筆)</option>`;
              }).join('')}
            </select>
          </div>
          <form id="z1AddLogForm" class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-50 p-2 rounded-lg border">
            <input id="z1LogBib" placeholder="號碼布" required class="px-2 py-1 border rounded uppercase mono" />
            <select id="z1LogSt" class="px-2 py-1 border rounded">${sts.map((s) => `<option value="${s.stationCode}">${s.stationCode}</option>`).join('')}</select>
            <input id="z1LogTime" value="${C.formatDateTime()}" required class="px-2 py-1 border rounded mono" />
            <button type="submit" class="px-2 py-1 rounded bg-slate-900 text-white font-bold">+ 補登</button>
          </form>
          <div class="max-h-72 overflow-y-auto">
            <table class="w-full text-left">
              <thead class="bg-slate-100 sticky top-0"><tr><th class="p-1.5">號碼布</th><th class="p-1.5">站點</th><th class="p-1.5">時間</th><th class="p-1.5">狀態</th></tr></thead>
              <tbody class="divide-y">
                ${scoreLogSlice.map((l) => `
                  <tr class="${l.isValid === false ? 'bg-rose-50 text-slate-400 line-through' : ''}">
                    <td class="p-1.5 mono font-bold">${l.bibNumber}</td>
                    <td class="p-1.5 mono">${l.stationCode}${l.lapCount ? `#${l.lapCount}` : ''}</td>
                    <td class="p-1.5 mono">${l.sensedTime}</td>
                    <td class="p-1.5"><button data-z1-toggle-log="${l.logId}" class="px-2 py-0.5 rounded font-bold ${l.isValid === false ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}">${l.isValid === false ? '還原' : '作廢'}</button></td>
                  </tr>`).join('') || '<tr><td colspan="4" class="p-4 text-center text-slate-400">查無符合篩選站點之感應紀錄</td></tr>'}
              </tbody>
            </table>
          </div>
          ${buildZ1PagerHtml('z1ScoreLogPager', scoreFilteredLogs.length, scoreLogPage, scoreLogSize)}
        </div>
      </div>`;

    if ($('#btnZ1ClosureInfoToggle')) {
      $('#btnZ1ClosureInfoToggle').onclick = () => $('#z1ClosureRulePopover')?.classList.toggle('hidden');
    }
    if ($('#btnZ1ClosureSync')) $('#btnZ1ClosureSync').onclick = async () => { await App.syncPushNow(false); renderZone1(App); };
    $$('[data-z1-gate-jump]').forEach((b) => {
      b.onclick = () => {
        let tgtTab = b.dataset.z1GateJump;
        const tgtSub = b.dataset.z1GateSub || '';
        if (tgtTab === 'chip' && tgtSub === 'track') {
          tgtTab = 'track';
        } else if (tgtTab === 'chip' && tgtSub) {
          App.State.z1ChipSub = tgtSub;
        }
        enterZ1EventDetail(App, ev.eventId, tgtTab);
      };
    });
    if ($('#btnZ1MarkOnTrackDnf')) {
      $('#btnZ1MarkOnTrackDnf').onclick = async () => {
        const onTrackDetail = (gate.closureWarningDetails || []).find((d) => d.key === 'on_track');
        const targetIds = new Set((onTrackDetail?.runners || []).map((rn) => rn.participantId).filter(Boolean));
        if (!confirm(`確定將本場目前仍處於「賽道進行中 (on_track)」之 ${gate.metrics.onTrackCount} 位選手批次標註為 DNF（未完賽）？`)) return;
        for (const p of App.State.participants) {
          if (p.eventId === ev.eventId && String(p.payStatus).toUpperCase() === 'PAID' && (targetIds.size ? targetIds.has(p.participantId) : p.raceStatus === 'on_track')) {
            p.raceStatus = 'dnf';
            await C.TurDB.put('participants', p);
            await App.enqueueSync('updateParticipant', { participantId: p.participantId, raceStatus: 'dnf' });
          }
        }
        App.renderAll();
        App.toast('🛑 已將在途未歸隊選手批次轉列 DNF', 'warn');
      };
    }

    $('#btnZ1LockFinish').onclick = async () => {
      if (hasBlockers) return App.toast('尚有結案阻塞項目未排除，禁止結案！', 'error');
      const warnText = gate.closureWarnings.length ? `\n\n⚠️ 提醒項目：\n- ${gate.closureWarnings.join('\n- ')}` : '';
      const typed = prompt(`🔒 階段 5 最終結案鎖定防誤觸！\n確定將「${ev.nameZh}」結案並移轉至專區 2（結案後所有感應與反向修改全面唯讀鎖定）？${warnText}\n\n請輸入大寫 LOCK 以確認執行：`);
      if (typed !== 'LOCK') return App.toast('輸入不符，已取消結案鎖定', 'info');
      ev.status = 'finished';
      await C.TurDB.put('events', ev);
      await App.enqueueSync('saveEvent', { event: ev });
      App.State.z2EventId = ev.eventId;
      App.switchView('zone2');
      App.toast('🔒 活動已通過 5 階段把關並結案鎖定，已移轉至專區 2！', 'success');
    };

    $$('[data-z1-score-dg]').forEach((b) => {
      b.onclick = () => openDowngradeRunnerModal(App, ev, b.dataset.z1ScoreDg, 'mid_race');
    });

    $$('[data-z1-save-p]').forEach((b) => {
      b.onclick = async () => {
        const pid = b.dataset.z1SaveP;
        const p = App.State.participants.find((x) => x.participantId === pid);
        if (!p) return;
        p.raceStatus = $(`[data-z1-st="${pid}"]`).value;
        p.penaltySeconds = Math.round(Number($(`[data-z1-pen="${pid}"]`).value || 0));
        await C.TurDB.put('participants', p);
        await App.enqueueSync('updateParticipant', { participantId: pid, raceStatus: p.raceStatus, penaltySeconds: p.penaltySeconds });
        renderZone1(App);
        App.toast(`已更新 ${p.bibNumber} 成績參數`, 'success');
      };
    });

    $('#z1AddLogForm').onsubmit = async (e) => {
      e.preventDefault();
      const bib = $('#z1LogBib').value.trim().toUpperCase();
      const st = $('#z1LogSt').value;
      const tm = $('#z1LogTime').value.trim();
      // 階段 4 補登防呆把關：核對已繳費號碼布、日期格式、共用 validateTimingSequence 嚴格時間與順序防呆
      const runner = App.State.participants.find((p) => p.eventId === ev.eventId && String(p.bibNumber || '').toUpperCase() === bib && String(p.payStatus).toUpperCase() === 'PAID');
      if (!runner) return App.toast(`🔒 階段 4 防呆攔截：找不到本場已繳費之號碼布「${bib}」`, 'error');
      if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(tm)) return App.toast('時間格式須為 YYYY-MM-DD HH:mm:ss', 'error');
      const runnerCat = App.State.categories.find((c) => c.catId === runner.catId) || null;
      const logDt = C.parseDateTime(tm);
      const seqRes = C.validateTimingSequence({
        event: ev,
        participant: runner,
        category: runnerCat,
        categories: App.State.categories,
        stations: App.State.stations,
        timingLogs: App.State.timingLogs,
        stationCode: st,
        sensedTime: tm
      });
      if (!seqRes.ok) {
        return App.toast(`🔴 ${seqRes.blockReason}`, 'error');
      }
      let extraOverrideNote = '';
      if (seqRes.needsSkippedConfirm) {
        const okSkip = confirm(
          `🛑 前站未感應防呆攔截（尚未寫入）\n\n` +
          `跑者：${runner.bibNumber} ${runner.name}\n` +
          `未感應前站：${seqRes.skippedSummary}\n\n` +
          `請確認是否屬「前站漏登」（非走錯路或抄近路違規）？\n` +
          `按「確定」將放行寫入本站時間 ${tm}（事後請補登前站時間）；按「取消」不寫入。`
        );
        if (!okSkip) return;
        extraOverrideNote = ' [後台確認前站漏登放行]';
      }
      if (st === 'LAP' && ev.raceType === 'lap_timed') {
        const lapLock = C.isLapRaceLockedForRunner(ev, runner, runnerCat, App.State.timingLogs, logDt ? logDt.getTime() : C.getSyncedNow(), App.State.categories);
        if (lapLock.locked) {
          return App.toast(`🔒 ${lapLock.reason}`, 'error');
        }
      }
      const log = {
        logId: `ADJ-${C.getSyncedNow()}-${bib}`, eventId: ev.eventId, stationCode: st, bibNumber: bib,
        idCardHash: '', sensedTime: tm, lapCount: st === 'LAP' ? (App.State.timingLogs.filter((l) => l.eventId === ev.eventId && l.bibNumber === bib && l.stationCode === 'LAP' && l.isValid !== false).length + 1) : 0,
        operator: App.State.currentUser.username, source: 'manual', isValid: !seqRes.isOffRoute,
        note: C.appendTimingNoteTags(`後台補登${extraOverrideNote}`, seqRes.noteTags)
      };
      App.State.timingLogs.push(log);
      App.State._dataRev = (App.State._dataRev || 0) + 1;
      z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
      await C.TurDB.put('timingLogs', log);
      await App.enqueueSync('adjustTimingLog', { log }, true);
      if (st === 'FINISH' && !seqRes.isOffRoute && runner.raceStatus !== 'finished') {
        runner.raceStatus = 'finished';
        await C.TurDB.put('participants', runner);
        await App.enqueueSync('updateParticipant', { participantId: runner.participantId, raceStatus: 'finished' }, true);
      } else if (!seqRes.isOffRoute && st !== 'CHECKIN' && runner.raceStatus === 'dns') {
        runner.raceStatus = 'on_track';
        await C.TurDB.put('participants', runner);
        await App.enqueueSync('updateParticipant', { participantId: runner.participantId, raceStatus: 'on_track' }, true);
      }
      renderZone1(App);
      App.toast(
        seqRes.warnings?.length
          ? `🟡 已補登 ${bib} @ ${st} · ${seqRes.warningText}`
          : `✅ 已補登 ${bib} @ ${st}`,
        seqRes.warnings?.length ? 'warn' : 'success'
      );
    };

    if ($('#z1ScoreLogStFilter')) {
      $('#z1ScoreLogStFilter').onchange = (e) => {
        App.State.z1ScoreLogStation = e.target.value;
        App.State.z1ScoreLogPage = 1;
        renderZ1Score(App, ev);
      };
    }
    bindZ1Pager('z1ScoreRowPager', rows.length, scoreRowPage, scoreRowSize, (p, sz) => {
      App.State.z1ScoreRowPage = p;
      App.State.z1ScoreRowSize = sz;
      renderZ1Score(App, ev);
    });
    bindZ1Pager('z1ScoreLogPager', scoreFilteredLogs.length, scoreLogPage, scoreLogSize, (p, sz) => {
      App.State.z1ScoreLogPage = p;
      App.State.z1ScoreLogSize = sz;
      renderZ1Score(App, ev);
    });

    $$('[data-z1-toggle-log]').forEach((b) => {
      b.onclick = async () => {
        const l = App.State.timingLogs.find((x) => x.logId === b.dataset.z1ToggleLog);
        if (!l) return;
        l.isValid = l.isValid === false ? true : false;
        await C.TurDB.put('timingLogs', l);
        await App.enqueueSync('adjustTimingLog', { log: l });
        z1DirtyTabs = new Set(['setup', 'recon', 'chip', 'ops', 'score']);
        renderZ1StageGateBar(App, ev);
        renderZ1Score(App, ev);
      };
    });
  }

  function renderZ1Ops(App, ev) {
    const u = App.State.currentUser;
    if (!u || (u.role !== 'super_admin' && u.role !== 'organizer')) {
      $('#z1-ops').innerHTML = '<div class="bg-rose-50 text-rose-700 p-6 rounded-xl font-bold text-center">⛔ 權限不足：作業人員不可進入權限設定，僅限管理員與承辦人存取。</div>';
      return;
    }
    const isSuper = u.role === 'super_admin';
    const evNameMap = new Map(App.State.events.map((e) => [e.eventId, e.nameZh]));
    const myOwnedEvents = isSuper
      ? App.State.events
      : App.State.events.filter((e) => e.ownerUsername === u.username);
    const myEventIds = new Set(myOwnedEvents.map((e) => e.eventId));

    // 建立「活動+站點代碼 → 自訂站名」對照表
    const stNameByEvCode = new Map();
    App.State.stations.forEach((s) => {
      stNameByEvCode.set(`${s.eventId}::${String(s.stationCode || '').toUpperCase()}`, s.name || s.stationCode);
    });
    const getStationLabel = (eventId, code) => {
      const c = String(code || 'ALL').toUpperCase();
      if (c === 'WRITER') return 'WRITER（發卡寫入站）';
      if (c === 'ALL') return 'ALL';
      const customName = stNameByEvCode.get(`${eventId}::${c}`) || stNameByEvCode.get(`${ev.eventId}::${c}`);
      return customName ? `${c}（${customName}）` : c;
    };

    // 活動內「5. 站點與作業員」專注管理晶片作業員（最高管理員與承辦人帳密獨立歸口於專區 3「👥 帳號管制」）
    const scopedUsers = isSuper
      ? App.State.users.filter((x) => x.role === 'operator')
      : App.State.users.filter((x) => {
          if (x.role !== 'operator') return false;
          const evId = String(x.allowedEventId || '');
          if (evId && evId !== 'ALL') return myEventIds.has(evId);
          return x.parentOrganizer === u.username;
        });

    const allStations = [...new Set(scopedUsers.map((x) => x.allowedStation || 'ALL'))].sort();

    const flt = App.State.z1OpsFilter || { q: '', eventId: '__CURRENT__', station: 'all', status: 'all' };
    if (!isSuper && flt.eventId !== 'all' && flt.eventId !== '__CURRENT__' && !myEventIds.has(flt.eventId)) {
      flt.eventId = '__CURRENT__';
    }
    if (flt.station !== 'all' && !allStations.includes(flt.station)) flt.station = 'all';
    App.State.z1OpsFilter = flt;
    const box = $('#z1-ops');

    const buildStationOptionsHtml = (targetEvId, selectedCode = '') => {
      const targetSts = App.State.stations
        .filter((s) => s.eventId === targetEvId)
        .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));
      const opts = [
        `<option value="WRITER" ${selectedCode === 'WRITER' ? 'selected' : ''}>WRITER（發卡寫入站）</option>`,
        ...targetSts.map((s) => `<option value="${C.escapeHtml(s.stationCode)}" ${selectedCode === s.stationCode ? 'selected' : ''}>${C.escapeHtml(s.stationCode)}（${C.escapeHtml(s.name)}）</option>`)
      ];
      if (selectedCode && selectedCode !== 'WRITER' && !targetSts.some((s) => s.stationCode === selectedCode)) {
        opts.push(`<option value="${C.escapeHtml(selectedCode)}" selected>${C.escapeHtml(selectedCode)}（原鎖定站點）</option>`);
      }
      return opts.join('');
    };

    box.innerHTML = `
      <!-- 區塊 1：本活動管制點與站點配置（承辦人可自由新增／自訂站名／排序／直接配發作業員） -->
      <div id="z1OpsStationsHost"></div>

      <!-- 區塊 2：本活動晶片作業員帳號與密碼（明碼可見、即時新增修訂） -->
      <div class="bg-white p-4 rounded-xl border shadow-sm space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <div class="flex items-center gap-2">
            <h3 class="font-black text-sm">🔑 舊版站點作業員帳號（相容備援）</h3>
            <span id="z1OpsCount" class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold mono">${scopedUsers.length} 筆</span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[11px] font-bold ${isSuper ? 'text-rose-700' : 'text-sky-700'}">
              ${isSuper ? '🛡️ 管理員：可檢視並修訂此活動作業人員帳號' : '👤 承辦人：可查看與設定自己活動的作業人員帳號'}
            </span>
            ${isSuper ? '<button type="button" id="btnZ1JumpZone3" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-black text-[11px]">🛡️ 管理員／承辦人帳號管理 →</button>' : ''}
          </div>
        </div>

        <form id="z1NewOpForm" autocomplete="off" class="p-3 rounded-xl bg-slate-50 border space-y-2">
          <div class="flex items-center justify-between">
            <div id="z1OpFormTitle" class="font-black text-slate-800">➕ 為「${C.escapeHtml(ev.nameZh)}」新增作業人員帳號</div>
            <button type="button" id="btnZ1CancelOpEdit" class="hidden px-2 py-0.5 rounded bg-white border text-slate-600 font-bold">✕ 取消修改</button>
          </div>
          <input type="hidden" id="opEditOrigUser" value="" />
          <input type="hidden" id="opEditEventId" value="${C.escapeHtml(ev.eventId)}" />
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <input id="opNewUser" required value="${C.escapeHtml(C.getNextOperatorUsername(App.State.users))}" placeholder="自動編號 op001" class="px-2.5 py-1.5 border rounded-lg bg-white mono font-bold" />
            <input id="opNewPass" required type="text" autocomplete="off" value="1234" placeholder="預設 1234，需要再改" class="px-2.5 py-1.5 border rounded-lg bg-white mono" />
            <input id="opNewName" required placeholder="顯示名稱" class="px-2.5 py-1.5 border rounded-lg bg-white" />
            <select id="opNewStation" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
              ${buildStationOptionsHtml(ev.eventId)}
            </select>
            <button type="submit" id="btnZ1SubmitOp" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold">+ 新增站點帳號</button>
          </div>
        </form>

        <!-- 欄位篩選查詢列 -->
        <div class="flex flex-wrap items-center gap-2 bg-slate-50/70 p-2.5 rounded-xl border">
          <input id="z1OpsSearch" type="text" value="${C.escapeHtml(flt.q)}" placeholder="🔎 搜尋帳號 / 密碼 / 名稱 / 站點 / 站名" class="flex-1 min-w-[180px] px-2.5 py-1.5 border rounded-lg bg-white" />
          <select id="z1OpsEventFilter" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold max-w-[230px]">
            <option value="__CURRENT__" ${flt.eventId === '__CURRENT__' ? 'selected' : ''}>📍 僅本活動作業員</option>
            <option value="all" ${flt.eventId === 'all' ? 'selected' : ''}>${isSuper ? '全平台作業員' : '本人全部場次作業員'}</option>
            ${myOwnedEvents.map((e) => `<option value="${e.eventId}" ${flt.eventId === e.eventId ? 'selected' : ''}>${C.escapeHtml(e.nameZh)}</option>`).join('')}
          </select>
          <select id="z1OpsStationFilter" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
            <option value="all" ${flt.station === 'all' ? 'selected' : ''}>全部站點</option>
            ${allStations.map((st) => `<option value="${C.escapeHtml(st)}" ${flt.station === st ? 'selected' : ''}>${C.escapeHtml(st)}</option>`).join('')}
          </select>
          <select id="z1OpsStatusFilter" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
            <option value="all" ${flt.status === 'all' ? 'selected' : ''}>全部狀態</option>
            <option value="1" ${flt.status === '1' ? 'selected' : ''}>啟用中</option>
            <option value="0" ${flt.status === '0' ? 'selected' : ''}>已停用</option>
          </select>
          <button type="button" id="btnZ1OpsResetFilter" class="px-2.5 py-1.5 rounded-lg bg-white border hover:bg-slate-100 font-bold text-slate-600">↺ 重設</button>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead class="bg-slate-100">
              <tr>
                <th class="p-2">帳號</th>
                <th class="p-2">密碼</th>
                <th class="p-2">名稱</th>
                ${isSuper ? '<th class="p-2">歸屬承辦人</th>' : ''}
                <th class="p-2">適用活動</th>
                <th class="p-2">鎖定站點</th>
                <th class="p-2">狀態</th>
                <th class="p-2">操作</th>
              </tr>
            </thead>
            <tbody id="z1OpsTbody" class="divide-y"></tbody>
          </table>
        </div>
      </div>`;

    const resetOpForm = () => {
      $('#opEditOrigUser').value = '';
      $('#opEditEventId').value = ev.eventId;
      $('#opNewUser').value = C.getNextOperatorUsername(App.State.users);
      $('#opNewUser').disabled = false;
      $('#opNewPass').value = '1234';
      $('#opNewName').value = '';
      $('#opNewStation').innerHTML = buildStationOptionsHtml(ev.eventId);
      $('#z1OpFormTitle').textContent = `➕ 為「${ev.nameZh}」新增晶片作業員`;
      $('#btnZ1SubmitOp').textContent = '+ 新增站點帳號';
      $('#btnZ1SubmitOp').className = 'px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold';
      $('#btnZ1CancelOpEdit').classList.add('hidden');
    };
    $('#btnZ1CancelOpEdit').onclick = resetOpForm;

    // 掛載本活動管制點與站點配置元件（變動時即時重整站點與作業員選單；支援從站點列一鍵配發作業員）
    renderEventStationsManager(App, ev, $('#z1OpsStationsHost'), () => {
      z1DirtyTabs.add('chip');
      z1DirtyTabs.add('setup');
      renderZ1StageGateBar(App, ev);
      renderZ1Ops(App, ev);
    }, {
      onAssignOp: (stCode) => {
        resetOpForm();
        $('#opNewStation').value = stCode;
        const stObj = App.State.stations.find((s) => s.eventId === ev.eventId && s.stationCode === stCode);
        $('#opNewUser').value = C.getNextOperatorUsername(App.State.users);
        $('#opNewPass').value = '1234';
        $('#opNewName').value = stObj ? `${stObj.stationCode} ${stObj.name}` : `${stCode} 作業員`;
        $('#z1NewOpForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('#opNewPass').focus();
        $('#opNewPass').select();
      },
      onEditOp: (username) => {
        const edBtn = document.querySelector(`[data-edit-op="${CSS.escape ? CSS.escape(username) : username}"]`);
        if (edBtn) {
          edBtn.click();
          if ($('#opNewPass')) { $('#opNewPass').focus(); $('#opNewPass').select(); }
        }
      }
    });

    if ($('#btnZ1JumpZone3')) {
      $('#btnZ1JumpZone3').onclick = () => App.switchView('zone3');
    }

    const renderRows = () => {
      const q = String(flt.q || '').trim().toUpperCase();
      const targetEvFilter = flt.eventId === '__CURRENT__' ? ev.eventId : flt.eventId;
      const filtered = scopedUsers.filter((op) => {
        const opEv = String(op.allowedEventId || 'ALL');
        if (flt.eventId === '__CURRENT__') {
          const matchCurrent = opEv === ev.eventId || (opEv === 'ALL' && (!op.parentOrganizer || op.parentOrganizer === (ev.ownerUsername || u.username)));
          if (!matchCurrent) return false;
        } else if (targetEvFilter !== 'all' && opEv !== targetEvFilter) {
          return false;
        }
        if (flt.station !== 'all' && String(op.allowedStation || 'ALL') !== flt.station) return false;
        if (flt.status !== 'all' && String(C.isUserEnabled(op) ? 1 : 0) !== flt.status) return false;
        if (!q) return true;
        const evNm = evNameMap.get(op.allowedEventId) || '';
        const stLbl = getStationLabel(op.allowedEventId, op.allowedStation);
        return `${op.username} ${op.passwordHash || ''} ${op.displayName || ''} ${op.parentOrganizer || ''} ${op.allowedEventId || ''} ${evNm} ${op.allowedStation || ''} ${stLbl}`.toUpperCase().includes(q);
      });

      const cntEl = $('#z1OpsCount');
      if (cntEl) cntEl.textContent = `${filtered.length} / ${scopedUsers.length} 筆`;

      const colSpan = isSuper ? 8 : 7;
      $('#z1OpsTbody').innerHTML = filtered.map((op) => {
        const evId = op.allowedEventId || 'ALL';
        const evLabel = evId === 'ALL' ? '承辦人全場通用 (ALL)' : (evNameMap.get(evId) || evId);
        const stLbl = getStationLabel(evId, op.allowedStation);
        return `
          <tr class="hover:bg-slate-50">
            <td class="p-2 mono font-bold whitespace-nowrap">${C.escapeHtml(op.username)}</td>
            <td class="p-2 whitespace-nowrap"><span class="px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-950 mono font-bold select-all">${C.escapeHtml(op.passwordHash || '-')}</span></td>
            <td class="p-2 whitespace-nowrap">${C.escapeHtml(op.displayName)}</td>
            ${isSuper ? `<td class="p-2 mono whitespace-nowrap">${C.escapeHtml(op.parentOrganizer || '-')}</td>` : ''}
            <td class="p-2">
              <div class="font-semibold text-slate-800">${C.escapeHtml(evLabel)}</div>
              ${evId !== 'ALL' ? `<div class="text-[10px] mono text-slate-400">${C.escapeHtml(evId)}</div>` : ''}
            </td>
            <td class="p-2 whitespace-nowrap"><span class="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">${C.escapeHtml(stLbl)}</span></td>
            <td class="p-2 whitespace-nowrap">
              <button data-toggle-op="${C.escapeHtml(op.username)}" class="px-2 py-0.5 rounded font-bold ${C.isUserEnabled(op) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'}">${C.isUserEnabled(op) ? '啟用中' : '已停用'}</button>
            </td>
            <td class="p-2 whitespace-nowrap">
              <div class="flex items-center gap-1">
                <button type="button" data-edit-op="${C.escapeHtml(op.username)}" class="px-2 py-0.5 rounded bg-sky-50 border border-sky-300 text-sky-900 hover:bg-sky-100 font-bold">✏️ 修改</button>
                <button type="button" data-del-op="${C.escapeHtml(op.username)}" class="px-2 py-0.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold">刪</button>
              </div>
            </td>
          </tr>`;
      }).join('') || `<tr><td colspan="${colSpan}" class="p-6 text-center text-slate-400">本活動尚無晶片作業員，請於上方表單新增或點選站點列「+ 設作業員」</td></tr>`;

      $$('[data-toggle-op]').forEach((b) => {
        b.onclick = async () => {
          const target = App.State.users.find((x) => x.username === b.dataset.toggleOp && x.role === 'operator');
          if (!target) return;
          target.enabled = C.isUserEnabled(target) ? 0 : 1;
          await C.TurDB.put('users', target);
          await App.enqueueSync('saveUser', { user: target });
          renderRows();
        };
      });
      $$('[data-edit-op]').forEach((b) => {
        b.onclick = () => {
          const target = scopedUsers.find((x) => x.username === b.dataset.editOp && x.role === 'operator');
          if (!target) return;
          const targetEvId = target.allowedEventId && target.allowedEventId !== 'ALL' ? target.allowedEventId : ev.eventId;
          $('#opEditOrigUser').value = target.username;
          $('#opEditEventId').value = targetEvId;
          $('#opNewUser').value = target.username;
          $('#opNewUser').disabled = true;
          $('#opNewPass').value = target.passwordHash || '';
          $('#opNewName').value = target.displayName || '';
          $('#opNewStation').innerHTML = buildStationOptionsHtml(targetEvId, target.allowedStation);
          $('#z1OpFormTitle').textContent = `✏️ 修改作業員：${target.username}（${target.allowedEventId === 'ALL' ? '承辦人全場通用' : (evNameMap.get(targetEvId) || targetEvId)}）`;
          $('#btnZ1SubmitOp').textContent = '💾 儲存修改';
          $('#btnZ1SubmitOp').className = 'px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black';
          $('#btnZ1CancelOpEdit').classList.remove('hidden');
          $('#opNewPass').focus();
        };
      });
      $$('[data-del-op]').forEach((b) => {
        b.onclick = async () => {
          const target = scopedUsers.find((x) => x.username === b.dataset.delOp && x.role === 'operator');
          if (!target) return;
          if (!confirm(`確定要刪除晶片作業員「${target.username}（${target.displayName}）」嗎？`)) return;
          App.State.users = App.State.users.filter((x) => x.username !== target.username);
          await C.TurDB.remove('users', target.username);
          await App.enqueueSync('deleteUser', { username: target.username });
          renderZ1Ops(App, ev);
          App.toast(`🗑️ 已刪除作業員 ${target.username}`, 'info');
        };
      });
    };

    renderRows();
    C.bindFastInput($('#z1OpsSearch'), (e) => { flt.q = e.target.value; renderRows(); }, 100);
    $('#z1OpsEventFilter').onchange = (e) => { flt.eventId = e.target.value; renderRows(); };
    $('#z1OpsStationFilter').onchange = (e) => { flt.station = e.target.value; renderRows(); };
    $('#z1OpsStatusFilter').onchange = (e) => { flt.status = e.target.value; renderRows(); };
    $('#btnZ1OpsResetFilter').onclick = () => {
      flt.q = ''; flt.eventId = '__CURRENT__'; flt.station = 'all'; flt.status = 'all';
      $('#z1OpsSearch').value = '';
      $('#z1OpsEventFilter').value = '__CURRENT__';
      $('#z1OpsStationFilter').value = 'all';
      $('#z1OpsStatusFilter').value = 'all';
      renderRows();
    };

    $('#z1NewOpForm').onsubmit = async (e) => {
      e.preventDefault();
      const origUser = $('#opEditOrigUser').value.trim();
      const un = $('#opNewUser').value.trim();
      const pw = $('#opNewPass').value.trim();
      const nm = $('#opNewName').value.trim();
      const st = $('#opNewStation').value;
      if (!un || !pw || !nm) return App.toast('請填寫完整帳號、密碼與顯示名稱', 'error');

      if (origUser) {
        const target = App.State.users.find((x) => x.username === origUser && x.role === 'operator');
        if (!target) return App.toast('找不到要修改的作業員', 'error');
        target.passwordHash = pw;
        target.displayName = nm;
        target.allowedStation = st;
        await C.TurDB.put('users', target);
        await App.enqueueSync('saveUser', { user: target });
        renderZ1Ops(App, ev);
        App.toast(`✅ 已更新作業員「${origUser}」密碼與站點設定`, 'success');
      } else {
        if (App.State.users.some((x) => x.username === un)) return App.toast('此帳號已存在，請更換帳號名稱', 'error');
        const userObj = {
          username: un, passwordHash: pw, displayName: nm,
          role: 'operator', parentOrganizer: ev.ownerUsername || u.username, allowedEventId: ev.eventId,
          allowedStation: st, enabled: 1
        };
        App.State.users.push(userObj);
        await C.TurDB.put('users', userObj);
        await App.enqueueSync('saveUser', { user: userObj });
        renderZ1Ops(App, ev);
        App.toast(`✅ 已新增站點作業員 ${un}（${st}）`, 'success');
      }
    };
  }

  /* --------------------------------------------------------------------------
   * 專區 2：📦 已結案與歷屆核發專區（系統已結案＋已匯入歷屆統一核發 DUV／Excel／批次證書）
   * -------------------------------------------------------------------------- */
  let z2CustomBgImg = null;
  let z2CustomBgSrc = '';
  const z2Filter = { year: 'all', q: '' };

  function getCommentCountsForEvent(App, evId) {
    const all = (App.State.eventComments || []).filter((c) => c && c.eventId === evId);
    const visible = all.filter((c) => String(c.status || 'VISIBLE').toUpperCase() === 'VISIBLE');
    const pending = visible.filter((c) => !String(c.replyContent || '').trim()).length;
    return { total: visible.length, allTotal: all.length, pending };
  }

  async function renderInlineEventComments(App, ev, hostEl) {
    if (!ev || !hostEl) return;
    const isCloud = Boolean(App.isCloudSyncEnabled && App.isCloudSyncEnabled());
    hostEl.innerHTML = `
      <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
          <div>
            <div class="font-black text-sm text-slate-900">💬 活動留言管理</div>
            <div id="inlineCmtSub" class="text-[11px] text-slate-500 mt-0.5">回覆自動寄信通知會員・不受結案鎖定限制</div>
          </div>
          <button type="button" id="btnInlineCmtRefresh" class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs">🔄 刷新留言</button>
        </div>
        ${!isCloud ? '<div class="px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold text-xs">📴 單機離線模式：回覆與隱藏留言須切換至雲端連線模式。</div>' : ''}
        <div id="inlineCmtList" class="space-y-3"></div>
      </div>`;

    const listBox = hostEl.querySelector('#inlineCmtList');
    const subEl = hostEl.querySelector('#inlineCmtSub');
    const renderList = () => {
      const comments = (App.State.eventComments || [])
        .filter((c) => c && c.eventId === ev.eventId)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      const pendingCnt = comments.filter((c) => String(c.status || 'VISIBLE').toUpperCase() === 'VISIBLE' && !String(c.replyContent || '').trim()).length;
      if (subEl) subEl.textContent = `共 ${comments.length} 則（待回覆 ${pendingCnt} 則）· 回覆自動寄信通知會員・不受結案鎖定限制`;
      if (!comments.length) {
        listBox.innerHTML = '<div class="py-10 text-center text-slate-400 font-bold">目前尚無會員留言。</div>';
        return;
      }
      listBox.innerHTML = comments.map((cm) => {
        const isHidden = String(cm.status || 'VISIBLE').toUpperCase() === 'HIDDEN';
        const hasReply = Boolean(String(cm.replyContent || '').trim());
        return `
          <div class="p-3 rounded-xl border ${isHidden ? 'bg-slate-100 border-slate-300 opacity-75' : (hasReply ? 'bg-white border-slate-200' : 'bg-white border-amber-300 ring-1 ring-amber-200')} space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-black text-slate-900 text-sm">${C.escapeHtml(cm.authorName || '會員')}</span>
                <span class="px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-900 font-bold text-[10px]">${C.escapeHtml(cm.authorBadge || '會員')}</span>
                ${isHidden
                  ? '<span class="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-black text-[10px]">🙈 已隱藏</span>'
                  : (hasReply
                    ? '<span class="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px]">✅ 已回覆</span>'
                    : '<span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black text-[10px]">⏳ 待回覆</span>')}
              </div>
              <div class="flex items-center gap-1.5">
                <span class="mono text-[10px] text-slate-400">${C.escapeHtml(String(cm.createdAt || '').slice(0, 16))}</span>
                <button type="button" data-inl-cmt-toggle="${C.escapeHtml(cm.commentId)}" ${isCloud ? '' : 'disabled'} class="px-2 py-0.5 rounded-lg border font-bold text-[11px] ${isHidden ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-700'} disabled:opacity-40">${isHidden ? '👁️ 恢復顯示' : '🙈 隱藏'}</button>
              </div>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-50 border text-xs text-slate-800 whitespace-pre-wrap break-words">${C.escapeHtml(cm.content || '')}</div>
            <div class="space-y-1.5">
              ${hasReply ? `<div class="text-[10px] text-sky-800 font-bold">🏟️ 上次回覆：${C.escapeHtml(cm.replyBy || '')} @ ${C.escapeHtml(String(cm.repliedAt || '').slice(0, 16))}</div>` : ''}
              <div class="flex flex-col sm:flex-row gap-1.5">
                <textarea data-inl-cmt-reply-inp="${C.escapeHtml(cm.commentId)}" rows="2" maxlength="1000" ${isCloud ? '' : 'disabled'} placeholder="輸入回覆內容（儲存後自動 Email 通知留言會員）…" class="flex-1 px-2.5 py-1.5 border rounded-lg bg-white text-xs">${C.escapeHtml(cm.replyContent || '')}</textarea>
                <button type="button" data-inl-cmt-reply-btn="${C.escapeHtml(cm.commentId)}" ${isCloud ? '' : 'disabled'} class="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black shrink-0 self-end sm:self-stretch disabled:opacity-40">${hasReply ? '💾 修改回覆' : '📨 送出回覆'}</button>
              </div>
            </div>
          </div>`;
      }).join('');

      listBox.querySelectorAll('[data-inl-cmt-reply-btn]').forEach((btn) => {
        btn.onclick = async () => {
          if (!isCloud) return App.toast('📴 離線模式無法回覆留言', 'error');
          const cid = btn.dataset.inlCmtReplyBtn;
          const inp = listBox.querySelector(`[data-inl-cmt-reply-inp="${cid}"]`);
          const txt = C.sanitizeCommentText(inp?.value || '', 1000);
          if (!txt) return App.toast('請輸入回覆內容', 'warn');
          btn.disabled = true;
          btn.textContent = '⏳ 送出中…';
          try {
            const res = await C.gasPost(App.State.gasUrl, {
              action: 'replyEventComment',
              commentId: cid,
              username: App.State.currentUser?.username || '',
              replyContent: txt,
              siteUrl: App.getPublicSiteUrl ? App.getPublicSiteUrl() : ''
            }, { timeoutMs: 20000 });
            if (!res || !res.ok) throw new Error(res?.error || '回覆失敗');
            const cm = (App.State.eventComments || []).find((x) => x.commentId === cid);
            if (cm && res.comment) {
              Object.assign(cm, res.comment);
              await C.TurDB.put('eventComments', cm);
            }
            renderList();
            renderZ1StageGateBar(App, ev);
            App.toast(`✅ 已回覆留言${res.emailSent ? '並寄發 Email 通知該會員' : ''}`, 'success');
          } catch (err) {
            App.toast(`回覆失敗：${err.message}`, 'error');
            btn.disabled = false;
            btn.textContent = '📨 送出回覆';
          }
        };
      });

      listBox.querySelectorAll('[data-inl-cmt-toggle]').forEach((btn) => {
        btn.onclick = async () => {
          if (!isCloud) return App.toast('📴 離線模式無法異動留言狀態', 'error');
          const cid = btn.dataset.inlCmtToggle;
          btn.disabled = true;
          try {
            const res = await C.gasPost(App.State.gasUrl, {
              action: 'toggleCommentStatus',
              commentId: cid,
              username: App.State.currentUser?.username || ''
            }, { timeoutMs: 18000 });
            if (!res || !res.ok) throw new Error(res?.error || '切換狀態失敗');
            const cm = (App.State.eventComments || []).find((x) => x.commentId === cid);
            if (cm && res.comment) {
              cm.status = res.comment.status;
              await C.TurDB.put('eventComments', cm);
            }
            renderList();
            renderZ1StageGateBar(App, ev);
            App.toast(res.comment?.status === 'HIDDEN' ? '🙈 已隱藏該則留言' : '👁️ 已恢復顯示該則留言', 'info');
          } catch (err) {
            App.toast(`切換失敗：${err.message}`, 'error');
            btn.disabled = false;
          }
        };
      });
    };

    const refBtn = hostEl.querySelector('#btnInlineCmtRefresh');
    if (refBtn) {
      refBtn.onclick = async () => {
        if (App.refreshEventComments) await App.refreshEventComments(ev.eventId, true);
        renderList();
        renderZ1StageGateBar(App, ev);
      };
    }

    renderList();
    if (isCloud && App.refreshEventComments) {
      await App.refreshEventComments(ev.eventId, true);
      renderList();
      renderZ1StageGateBar(App, ev);
    }
  }

  async function openAdminCommentModal(App, ev) {
    if (!ev) return;
    const modal = $('#adminCommentModal');
    const listBox = $('#adminCmtList');
    const offBanner = $('#adminCmtOfflineBanner');
    if (!modal || !listBox) return;
    const isCloud = Boolean(App.isCloudSyncEnabled && App.isCloudSyncEnabled());
    if (offBanner) offBanner.classList.toggle('hidden', isCloud);
    if ($('#adminCmtTitle')) $('#adminCmtTitle').textContent = `💬 活動留言管理｜${ev.nameZh || ev.eventId}`;
    modal.classList.remove('hidden');

    const closeModal = () => modal.classList.add('hidden');
    if ($('#btnCloseAdminCmt')) $('#btnCloseAdminCmt').onclick = closeModal;
    if ($('#btnCloseAdminCmtFooter')) $('#btnCloseAdminCmtFooter').onclick = closeModal;

    const renderList = () => {
      const comments = (App.State.eventComments || [])
        .filter((c) => c && c.eventId === ev.eventId)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      const pendingCnt = comments.filter((c) => String(c.status || 'VISIBLE').toUpperCase() === 'VISIBLE' && !String(c.replyContent || '').trim()).length;
      if ($('#adminCmtSub')) {
        $('#adminCmtSub').textContent = `共 ${comments.length} 則留言（待回覆 ${pendingCnt} 則）· 回覆自動寄信通知會員・不受 LOCK 結案鎖定限制`;
      }
      if (!comments.length) {
        listBox.innerHTML = '<div class="py-10 text-center text-slate-400 font-bold">目前尚無會員留言。</div>';
        return;
      }
      listBox.innerHTML = comments.map((cm) => {
        const isHidden = String(cm.status || 'VISIBLE').toUpperCase() === 'HIDDEN';
        const hasReply = Boolean(String(cm.replyContent || '').trim());
        return `
          <div class="p-3 rounded-xl border ${isHidden ? 'bg-slate-100 border-slate-300 opacity-75' : (hasReply ? 'bg-white border-slate-200' : 'bg-white border-amber-300 ring-1 ring-amber-200')} space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-black text-slate-900 text-sm">${C.escapeHtml(cm.authorName || '會員')}</span>
                <span class="px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-900 font-bold text-[10px]">${C.escapeHtml(cm.authorBadge || '會員')}</span>
                ${isHidden
                  ? '<span class="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-black text-[10px]">🙈 已隱藏</span>'
                  : (hasReply
                    ? '<span class="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px]">✅ 已回覆</span>'
                    : '<span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black text-[10px]">⏳ 待回覆</span>')}
              </div>
              <div class="flex items-center gap-1.5">
                <span class="mono text-[10px] text-slate-400">${C.escapeHtml(String(cm.createdAt || '').slice(0, 16))}</span>
                <button type="button" data-adm-cmt-toggle="${C.escapeHtml(cm.commentId)}" ${isCloud ? '' : 'disabled'} class="px-2 py-0.5 rounded-lg border font-bold text-[11px] ${isHidden ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-700'} disabled:opacity-40">${isHidden ? '👁️ 恢復顯示' : '🙈 隱藏'}</button>
              </div>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-50 border text-xs text-slate-800 whitespace-pre-wrap break-words">${C.escapeHtml(cm.content || '')}</div>
            <div class="space-y-1.5">
              ${hasReply ? `<div class="text-[10px] text-sky-800 font-bold">🏟️ 上次回覆：${C.escapeHtml(cm.replyBy || '')} @ ${C.escapeHtml(String(cm.repliedAt || '').slice(0, 16))}</div>` : ''}
              <div class="flex flex-col sm:flex-row gap-1.5">
                <textarea data-adm-cmt-reply-inp="${C.escapeHtml(cm.commentId)}" rows="2" maxlength="1000" ${isCloud ? '' : 'disabled'} placeholder="輸入承辦單位回覆內容（儲存後自動 Email 通知留言會員）…" class="flex-1 px-2.5 py-1.5 border rounded-lg bg-white text-xs">${C.escapeHtml(cm.replyContent || '')}</textarea>
                <button type="button" data-adm-cmt-reply-btn="${C.escapeHtml(cm.commentId)}" ${isCloud ? '' : 'disabled'} class="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black shrink-0 self-end sm:self-stretch disabled:opacity-40">${hasReply ? '💾 修改回覆' : '📨 送出回覆'}</button>
              </div>
            </div>
          </div>`;
      }).join('');

      listBox.querySelectorAll('[data-adm-cmt-reply-btn]').forEach((btn) => {
        btn.onclick = async () => {
          if (!isCloud) return App.toast('📴 離線模式無法回覆留言', 'error');
          const cid = btn.dataset.admCmtReplyBtn;
          const inp = listBox.querySelector(`[data-adm-cmt-reply-inp="${cid}"]`);
          const txt = C.sanitizeCommentText(inp?.value || '', 1000);
          if (!txt) return App.toast('請輸入回覆內容', 'warn');
          btn.disabled = true;
          btn.textContent = '⏳ 送出中…';
          try {
            const res = await C.gasPost(App.State.gasUrl, {
              action: 'replyEventComment',
              commentId: cid,
              username: App.State.currentUser?.username || '',
              replyContent: txt,
              siteUrl: App.getPublicSiteUrl ? App.getPublicSiteUrl() : ''
            }, { timeoutMs: 20000 });
            if (!res || !res.ok) throw new Error(res?.error || '回覆失敗');
            const cm = (App.State.eventComments || []).find((x) => x.commentId === cid);
            if (cm && res.comment) {
              Object.assign(cm, res.comment);
              await C.TurDB.put('eventComments', cm);
            }
            renderList();
            App.renderAll();
            App.toast(`✅ 已回覆留言${res.emailSent ? '並寄發 Email 通知該會員' : ''}`, 'success');
          } catch (err) {
            App.toast(`回覆失敗：${err.message}`, 'error');
            btn.disabled = false;
            btn.textContent = '📨 送出回覆';
          }
        };
      });

      listBox.querySelectorAll('[data-adm-cmt-toggle]').forEach((btn) => {
        btn.onclick = async () => {
          if (!isCloud) return App.toast('📴 離線模式無法異動留言狀態', 'error');
          const cid = btn.dataset.admCmtToggle;
          btn.disabled = true;
          try {
            const res = await C.gasPost(App.State.gasUrl, {
              action: 'toggleCommentStatus',
              commentId: cid,
              username: App.State.currentUser?.username || ''
            }, { timeoutMs: 18000 });
            if (!res || !res.ok) throw new Error(res?.error || '切換狀態失敗');
            const cm = (App.State.eventComments || []).find((x) => x.commentId === cid);
            if (cm && res.comment) {
              cm.status = res.comment.status;
              await C.TurDB.put('eventComments', cm);
            }
            renderList();
            App.renderAll();
            App.toast(res.comment?.status === 'HIDDEN' ? '🙈 已隱藏該則留言' : '👁️ 已恢復顯示該則留言', 'info');
          } catch (err) {
            App.toast(`切換失敗：${err.message}`, 'error');
            btn.disabled = false;
          }
        };
      });
    };

    if ($('#btnAdminCmtRefresh')) {
      $('#btnAdminCmtRefresh').onclick = async () => {
        if (App.refreshEventComments) await App.refreshEventComments(ev.eventId, true);
        renderList();
      };
    }

    renderList();
    if (isCloud && App.refreshEventComments) {
      await App.refreshEventComments(ev.eventId, true);
      renderList();
    }
  }

  function renderZone2(App) {
    C.ensureCertFonts();
    const box = $('#view-zone2');
    const isSuper = App.State.currentUser?.role === 'super_admin';
    const finishedLive = getManagedEvents(App, true);
    // 歷年結案／匯入歸檔資料僅屬最高管理員權責；承辦人僅顯示本人系統結案場次
    const hisSummaries = isSuper ? C.getHistoryEventSummaries(App.State.historyResults || []) : [];

    if (!isSuper && String(App.State.z2EventId || '').startsWith('HIS::')) {
      App.State.z2EventId = '';
      App.State.z2ViewMode = 'lobby';
    }

    if (!finishedLive.length && !hisSummaries.length) {
      box.innerHTML = isSuper
        ? '<div class="bg-white p-8 rounded-2xl border text-center text-slate-400 text-sm">目前尚無已結案活動或已匯入之歷屆活動。請於「活動設定 → 成績結案」鎖定活動，或於「歷年成績」匯入歷屆成績後即可在此核發正式報表、DUV 與批次完賽證書。</div>'
        : '<div class="bg-white p-8 rounded-2xl border text-center text-slate-400 text-sm">目前尚無本人已結案活動。請於「活動設定 → 成績結案」鎖定活動後，即可在此核發正式報表、DUV 與批次完賽證書。</div>';
      return;
    }

    // 整理可篩選年度清單
    const yearSet = new Set();
    finishedLive.forEach((e) => {
      const d = C.normalizeExcelDate(e.raceStart || e.regStart) || '';
      if (/^\d{4}/.test(d)) yearSet.add(d.slice(0, 4));
    });
    hisSummaries.forEach((h) => { if (h.year && h.year !== '未知') yearSet.add(h.year); });
    const allYears = [...yearSet].sort((a, b) => b.localeCompare(a));
    if (z2Filter.year !== 'all' && !allYears.includes(z2Filter.year)) z2Filter.year = 'all';

    const fq = String(z2Filter.q || '').trim().toUpperCase();
    const ownerNameMap = new Map((App.State.users || []).map((x) => [x.username, x.displayName || x.username]));
    const z2Owners = [...new Set(finishedLive.map((e) => e.ownerUsername || '').filter(Boolean))];
    let z2OwnerFlt = isSuper ? (z2Filter.owner || 'all') : 'all';
    if (z2OwnerFlt !== 'all' && !z2Owners.includes(z2OwnerFlt)) z2OwnerFlt = 'all';
    z2Filter.owner = z2OwnerFlt;

    const filteredLive = finishedLive.filter((e) => {
      const d = C.normalizeExcelDate(e.raceStart || e.regStart) || '';
      if (z2Filter.year !== 'all' && !d.startsWith(z2Filter.year)) return false;
      if (isSuper && z2OwnerFlt !== 'all' && e.ownerUsername !== z2OwnerFlt) return false;
      if (fq && !`${d} ${e.nameZh} ${e.eventId}`.toUpperCase().includes(fq)) return false;
      return true;
    }).sort((a, b) => {
      const da = C.normalizeExcelDate(a.raceStart || a.regStart) || '';
      const db = C.normalizeExcelDate(b.raceStart || b.regStart) || '';
      return db.localeCompare(da);
    });
    const filteredHis = (isSuper && z2OwnerFlt !== 'all')
      ? []
      : hisSummaries.filter((h) => {
          if (z2Filter.year !== 'all' && h.year !== z2Filter.year) return false;
          if (fq && !`${h.eventDate} ${h.eventName}`.toUpperCase().includes(fq)) return false;
          return true;
        }).sort((a, b) => String(b.eventDate || '').localeCompare(String(a.eventDate || '')));

    const allValidKeys = new Set([
      ...finishedLive.map((e) => e.eventId),
      ...hisSummaries.map((h) => h.key)
    ]);
    if (!App.State.z2EventId || !allValidKeys.has(App.State.z2EventId)) {
      App.State.z2EventId = filteredLive[0]?.eventId || filteredHis[0]?.key || finishedLive[0]?.eventId || hisSummaries[0]?.key || '';
    }

    // 第 2 層：簡明已結案活動清單（依日期由新到舊，點選即鎖定進入單一場次）
    if (App.State.z2ViewMode !== 'detail') {
      const combinedList = [
        ...filteredLive.map((e) => {
          const d = (C.normalizeExcelDate(e.raceStart || e.regStart) || '').slice(0, 10) || '未設日期';
          const paidCnt = App.State.participants.filter((p) => p.eventId === e.eventId && String(p.payStatus).toUpperCase() === 'PAID').length;
          return {
            key: e.eventId,
            date: d,
            name: e.nameZh || e.eventId,
            isHistory: false,
            countLabel: `${paidCnt} 人`,
            ownerLabel: ownerNameMap.get(e.ownerUsername) || e.ownerUsername || ''
          };
        }),
        ...filteredHis.map((h) => ({
          key: h.key,
          date: String(h.eventDate || '').slice(0, 10) || '未設日期',
          name: h.eventName || '未命名活動',
          isHistory: true,
          countLabel: `完賽 ${h.finishedCount} 人`,
          ownerLabel: ''
        }))
      ].sort((a, b) => String(b.date).localeCompare(String(a.date)));

      box.innerHTML = `
        <div class="bg-white p-3.5 sm:p-4 rounded-2xl border shadow-sm space-y-3 text-xs">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b pb-3">
            <div class="flex items-center gap-2">
              <h2 class="font-black text-base text-slate-900">已結案場次</h2>
              <span class="px-2 py-0.5 rounded-full font-black bg-emerald-100 text-emerald-800 mono">${combinedList.length} 場</span>
            </div>
            <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <select id="z2YearFilter" class="px-2.5 py-1.5 border rounded-lg bg-slate-50 font-bold text-xs w-full sm:w-auto">
                <option value="all" ${z2Filter.year === 'all' ? 'selected' : ''}>全部年度</option>
                ${allYears.map((y) => `<option value="${y}" ${z2Filter.year === y ? 'selected' : ''}>${y} 年度</option>`).join('')}
              </select>
              ${isSuper ? `
                <select id="z2OwnerFilter" class="px-2.5 py-1.5 border rounded-lg bg-slate-50 font-bold text-xs w-full sm:w-auto">
                  <option value="all" ${z2OwnerFlt === 'all' ? 'selected' : ''}>全部承辦人</option>
                  ${z2Owners.map((ow) => `<option value="${C.escapeHtml(ow)}" ${z2OwnerFlt === ow ? 'selected' : ''}>${C.escapeHtml(ownerNameMap.get(ow) || ow)}</option>`).join('')}
                </select>` : ''}
              <input id="z2EvSearch" type="text" value="${C.escapeHtml(z2Filter.q)}" placeholder="🔎 搜尋場次…" class="col-span-2 sm:col-span-1 px-2.5 py-1.5 border rounded-lg bg-slate-50 w-full sm:w-44 text-xs" />
            </div>
          </div>
          ${combinedList.length ? `
            <div class="divide-y border rounded-xl overflow-hidden bg-white">
              ${combinedList.map((item) => `
                <button type="button" data-z2-enter="${C.escapeHtml(item.key)}" class="w-full text-left px-3.5 py-3 hover:bg-emerald-50/70 transition flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 cursor-pointer">
                  <div class="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 min-w-0 flex-1">
                    <span class="mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded shrink-0">${C.escapeHtml(item.date)}</span>
                    <span class="font-black text-sm text-slate-900 truncate">${C.escapeHtml(item.name)}</span>
                    <span class="px-2 py-0.5 rounded-full font-bold text-[11px] shrink-0 ${item.isHistory ? 'bg-indigo-100 text-indigo-800' : 'bg-rose-100 text-rose-800'}">${item.isHistory ? '歷屆歸檔' : '已結案'}</span>
                    ${(isSuper && item.ownerLabel) ? `<span class="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-950 font-bold text-[11px] shrink-0">👤 ${C.escapeHtml(item.ownerLabel)}</span>` : ''}
                  </div>
                  <div class="flex items-center gap-2.5 shrink-0 ml-auto">
                    <span class="mono font-black text-slate-800">${C.escapeHtml(item.countLabel)}</span>
                    <span class="text-emerald-700 font-black">→</span>
                  </div>
                </button>`).join('')}
            </div>` : '<div class="p-8 text-center text-slate-400 font-bold">查無符合篩選條件的已結案場次。</div>'}
        </div>`;

      if ($('#z2YearFilter')) $('#z2YearFilter').onchange = (e) => { z2Filter.year = e.target.value; renderZone2(App); };
      if ($('#z2OwnerFilter')) $('#z2OwnerFilter').onchange = (e) => { z2Filter.owner = e.target.value; renderZone2(App); };
      if ($('#z2EvSearch')) C.bindFastInput($('#z2EvSearch'), (e) => { z2Filter.q = e.target.value; renderZone2(App); });
      $$('[data-z2-enter]').forEach((b) => {
        b.onclick = () => {
          App.State.z2EventId = b.dataset.z2Enter;
          App.State.z2ViewMode = 'detail';
          App.State.z2ActiveTab = 'report';
          z2CustomBgImg = null;
          z2CustomBgSrc = '';
          renderZone2(App);
        };
      });
      return;
    }

    const isHistoryEv = String(App.State.z2EventId || '').startsWith('HIS::');
    let ev = null;
    let rows = [];
    let certRows = [];
    let hisCtx = null;

    if (isHistoryEv) {
      hisCtx = C.buildHistoryEventContext({
        eventKey: App.State.z2EventId,
        historyResults: App.State.historyResults || [],
        members: App.State.members || [],
        participants: App.State.participants || [],
        globalConfig: App.State.globalConfig || []
      });
      ev = hisCtx.ev;
      rows = hisCtx.rows;
      certRows = hisCtx.certRows;
    } else {
      ev = finishedLive.find((e) => e.eventId === App.State.z2EventId) || finishedLive[0];
      if (!ev && hisSummaries.length) {
        App.State.z2EventId = hisSummaries[0].key;
        return renderZone2(App);
      }
      rows = C.computeLeaderboard({
        event: ev, categories: App.State.categories, stations: App.State.stations,
        participants: App.State.participants, timingLogs: App.State.timingLogs
      });
      certRows = rows.filter((r) => C.isCertEligible(ev, r).ok);
    }

    // 完賽證書統一按「組別順序 → 分組名次 (1, 2, 3…) → 降組不計置後」排序（ZIP／PDF／預覽選單同步）
    const evCatsForSort = isHistoryEv
      ? (hisCtx?.categories || [])
      : (App.State.categories || []).filter((c) => c.eventId === ev.eventId);
    const catOrderById = new Map();
    const catOrderByName = new Map();
    evCatsForSort.forEach((c, idx) => {
      const cid = String(c?.catId || '').trim();
      const cname = String(c?.name || '').trim();
      if (cid && !catOrderById.has(cid)) catOrderById.set(cid, idx);
      if (cname && !catOrderByName.has(cname)) catOrderByName.set(cname, idx);
    });
    const parseCertRankNum = (val) => {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) return Math.floor(val);
      const m = String(val ?? '').match(/\d+/);
      if (!m) return Infinity;
      const n = Number(m[0]);
      return Number.isFinite(n) && n > 0 ? Math.floor(n) : Infinity;
    };
    const getCertCatMeta = (r) => {
      const cid = String(r?.category?.catId || r?.participant?.catId || '').trim();
      const cname = String(r?.category?.name || r?.categoryName || '未分類').trim() || '未分類';
      const idx = catOrderById.has(cid)
        ? catOrderById.get(cid)
        : (catOrderByName.has(cname) ? catOrderByName.get(cname) : Number.MAX_SAFE_INTEGER);
      return { key: cid || cname, name: cname, idx };
    };
    certRows = [...certRows].sort((a, b) => {
      const ca = getCertCatMeta(a);
      const cb = getCertCatMeta(b);
      if (ca.idx !== cb.idx) return ca.idx - cb.idx;
      if (ca.name !== cb.name) return ca.name.localeCompare(cb.name, 'zh-Hant-TW', { numeric: true });
      const ra = a.isUnranked ? Infinity : parseCertRankNum(a.catRank);
      const rb = b.isUnranked ? Infinity : parseCertRankNum(b.catRank);
      if (ra !== rb) return ra - rb;
      const oa = a.isUnranked ? Infinity : parseCertRankNum(a.overallRank);
      const ob = b.isUnranked ? Infinity : parseCertRankNum(b.overallRank);
      if (oa !== ob) return oa - ob;
      const da = Number(a.totalDistanceKm || 0);
      const db = Number(b.totalDistanceKm || 0);
      if (db !== da) return db - da;
      const ea = (a.elapsedSec === null || a.elapsedSec === undefined) ? Infinity : Number(a.elapsedSec);
      const eb = (b.elapsedSec === null || b.elapsedSec === undefined) ? Infinity : Number(b.elapsedSec);
      if (ea !== eb) return ea - eb;
      return String(a.participant?.bibNumber || '').localeCompare(String(b.participant?.bibNumber || ''), 'zh-Hant-TW', { numeric: true });
    });

    // 確保目前選中的活動一定出現在下拉清單中
    const selectLive = (!isHistoryEv && ev && !filteredLive.some((e) => e.eventId === ev.eventId)) ? [ev, ...filteredLive] : filteredLive;
    const curHisSummary = isHistoryEv ? hisSummaries.find((h) => h.key === App.State.z2EventId) : null;
    const selectHis = (isHistoryEv && curHisSummary && !filteredHis.some((h) => h.key === curHisSummary.key)) ? [curHisSummary, ...filteredHis] : filteredHis;

    const cfg = C.parseJsonSafe(ev.certConfigJson, C.defaultCertConfig());
    const excludedCertCount = Math.max(0, rows.length - certRows.length);
    const warriorsCount = certRows.filter((r) => r.isWarrior800).length;

    const toggles = [
      ['showEventName', '活動名稱'],
      ['showDate', '活動日期'],
      ['showRunnerName', '選手姓名'],
      ['showBib', '號碼布'],
      ['showGender', '性別'],
      ['showCategory', '組別'],
      ['showOverallRank', '總名次'],
      ['showCatRank', '組名次'],
      ['showPrimaryResult', '完賽時間'],
      ['showSecondaryResult', '里程/圈數'],
      ['showPace', '均速'],
      ['showCertNo', '證書字號'],
      ['showRemark', '備註']
    ];
    const extraToggles = [
      ['showRaceDirector', '賽事總監姓名'],
      ['showSplitAnalysis', '站點區段均速'],
      ['showOfficialStamp', '官方 LOGO 與鋼印'],
      ['allowPublicPhotoQuote', '開放個人照與感言'],
      ['enableWarrior800', '八百壯士榮譽標註']
    ];

    const historyStatsHtml = isHistoryEv && hisCtx ? `
      <div class="bg-white p-4 rounded-xl border shadow-sm space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <div class="font-black text-sm text-slate-900">📚 歷屆活動核發總覽：${C.escapeHtml(ev.nameZh)}（${C.escapeHtml((ev.raceStart || '').slice(0, 10) || '-')}）</div>
          <span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold">共 ${hisCtx.categories.length} 組</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mono">
          <div class="p-2.5 rounded-xl bg-slate-50 border">匯入總筆數：<b class="text-slate-900 text-sm">${hisCtx.enrichStats.total}</b></div>
          <div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">合格完賽可印證書：<b class="text-emerald-700 text-sm">${hisCtx.enrichStats.finishedCount}</b></div>
          <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200">八百壯士：<b class="text-rose-700 text-sm">${warriorsCount}</b></div>
          <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200">DUV 跨表補齊：<b class="text-amber-900 text-sm">${hisCtx.enrichStats.enrichedCount} 位</b></div>
        </div>
        ${(hisCtx.enrichStats.missingDob > 0 || hisCtx.enrichStats.missingGender > 0)
          ? `<div class="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-[11px]">💡 <b>DUV 個資檢核提示</b>：系統已自動比對會員庫與報名紀錄補齊 <b>${hisCtx.enrichStats.enrichedCount}</b> 位選手資料；目前尚有 <b>${hisCtx.enrichStats.missingDob}</b> 位缺出生日期、<b>${hisCtx.enrichStats.missingGender}</b> 位缺性別（匯出 DUV 時將自動留白避免填假資料，您可下載 Excel 後直接補填）。</div>`
          : '<div class="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">✅ 本場歷屆完賽者之 DUV 性別與出生日期欄位皆已完整就緒！</div>'}
      </div>` : '';

    cfg.chipSplitsConfig = C.getMergedChipSplitsConfig(cfg);
    cfg.officialSealConfig = C.getMergedOfficialSealConfig(cfg);
    const z2SplitStationMap = new Map();
    if (!isHistoryEv) {
      (App.State.stations || [])
        .filter((s) => s.eventId === ev.eventId && String(s.stationCode || '').toUpperCase() !== 'CHECKIN')
        .sort((a, b) => Number(a.orderIndex ?? a.seq ?? 0) - Number(b.orderIndex ?? b.seq ?? 0))
        .forEach((s) => {
          const code = String(s.stationCode || '').trim().toUpperCase();
          if (code && !z2SplitStationMap.has(code)) {
            z2SplitStationMap.set(code, { code, name: s.name || code });
          }
        });
      certRows.forEach((r) => {
        (r?.splitDetails || []).forEach((sp) => {
          const code = String(sp?.code || sp?.stationCode || '').trim().toUpperCase();
          if (code && !z2SplitStationMap.has(code)) {
            z2SplitStationMap.set(code, { code, name: sp.name || code });
          }
        });
      });
    }
    const z2SplitStations = [...z2SplitStationMap.values()];
    const sealStyleList = (global.TurSeal && Array.isArray(global.TurSeal.SEAL_STYLES))
      ? global.TurSeal.SEAL_STYLES
      : [{ id: 'seal_royal_navy', name: '格式 1｜深藍金邊國際鋼印（預設推薦）' }];

    const z2Tab = ['report', 'duv', 'cert', 'album', 'comments'].includes(App.State.z2ActiveTab) ? App.State.z2ActiveTab : 'report';
    App.State.z2ActiveTab = z2Tab;
    const z2DateStr = (C.normalizeExcelDate(ev.raceStart || ev.regStart) || '').slice(0, 10) || '未設日期';
    const cc2 = isHistoryEv ? { total: 0, pending: 0 } : getCommentCountsForEvent(App, ev.eventId);
    const z2CmtTabLabel = cc2.pending > 0 ? `💬留言(${cc2.pending})` : `💬留言(${cc2.total})`;

    box.innerHTML = `
      <!-- 鎖定單一場次 ＋ 賽後單行頁籤列（手機兩列寬鬆排列不重疊） -->
      <div class="rounded-2xl overflow-hidden shadow-sm border border-slate-200 bg-white">
        <div class="tur-lock-bar px-3.5 py-3 text-white space-y-2.5">
          <div class="flex items-start sm:items-center justify-between gap-2">
            <div class="flex items-start sm:items-center gap-1.5 min-w-0 flex-1">
              <span class="shrink-0 text-amber-300 font-black leading-snug">🔒</span>
              <span class="font-black text-sm sm:text-base text-white leading-snug break-words">${C.escapeHtml(ev.nameZh || ev.eventId)}</span>
            </div>
            <button type="button" id="btnZ2BackToList" class="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs whitespace-nowrap shrink-0 shadow">← 切換場次</button>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-sky-400/20 text-xs">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/45 text-sky-200 mono text-[11px] font-bold whitespace-nowrap">${C.escapeHtml(z2DateStr)}</span>
              <span class="px-2 py-0.5 rounded-full font-bold text-[11px] whitespace-nowrap ${isHistoryEv ? 'bg-indigo-500/30 text-indigo-100' : 'bg-rose-500/30 text-rose-100'}">${isHistoryEv ? '歷屆歸檔' : '已結案'}</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              ${!isHistoryEv ? (() => {
                const evLogCnt = App.State.timingLogs.filter((l) => l.eventId === ev.eventId).length;
                const pruneBtn = isSuper
                  ? `<button type="button" id="btnZ2PruneEventLogs" class="px-2.5 py-1 rounded-lg bg-sky-600/80 hover:bg-sky-500 text-white font-bold whitespace-nowrap">🧹 清除明細(${evLogCnt})</button>`
                  : '';
                return `${pruneBtn}<button type="button" id="btnZ2Reopen" class="px-2.5 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-200 font-bold whitespace-nowrap">🔓 解鎖退回</button>${(isSuper || String(ev?.ownerUsername || '') === String(App.State.currentUser?.username || '')) ? '<button type="button" id="btnZ2DeleteEvent" class="px-2.5 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white font-bold whitespace-nowrap">🗑️ 刪除</button>' : ''}`;
              })() : (isSuper ? '<button type="button" id="btnZ2GoZone4" class="px-2.5 py-1 rounded-lg bg-indigo-500/40 hover:bg-indigo-500/60 text-white font-bold whitespace-nowrap">📚 歷年成績</button>' : '')}
            </div>
          </div>
          <select id="z2EventSelect" class="hidden" aria-hidden="true">
            <option value="${C.escapeHtml(App.State.z2EventId)}" selected></option>
          </select>
        </div>

        <div class="px-2.5 py-2 bg-slate-50 border-t border-slate-200">
          <div class="tur-single-row-tabs text-xs sm:text-sm">
            <button type="button" data-z2tab="report" class="sub-pill ${z2Tab === 'report' ? 'active' : ''} px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-700">成績報表</button>
            <button type="button" data-z2tab="duv" class="sub-pill ${z2Tab === 'duv' ? 'active' : ''} px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-700">DUV匯出</button>
            <button type="button" data-z2tab="cert" class="sub-pill ${z2Tab === 'cert' ? 'active' : ''} px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-700">證書核發</button>
            <button type="button" data-z2tab="album" class="sub-pill ${z2Tab === 'album' ? 'active' : ''} px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-700">剪影相簿</button>
            <button type="button" data-z2tab="comments" class="sub-pill ${z2Tab === 'comments' ? 'active' : ''} px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-700">${z2CmtTabLabel}</button>
          </div>
        </div>
      </div>

      <!-- 頁籤：成績報表 -->
      <div id="z2-panel-report" class="z2-panel space-y-3 ${z2Tab === 'report' ? '' : 'hidden'}">
        ${isHistoryEv ? historyStatsHtml : buildEventRatioStatsHtml(App, ev, '🏁 結案統計')}
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div class="bg-white p-4 rounded-xl border shadow-sm space-y-2.5">
            <h3 class="font-black text-sm">📊 正式成績報表（完整 3 表／去識別化）</h3>
            <div class="flex flex-wrap gap-2">
              <button id="btnZ2XlsxFull" class="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold">⬇️ 完整版 Excel</button>
              <button id="btnZ2XlsxMask" class="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold">⬇️ 隱碼公開版 Excel</button>
            </div>
          </div>
          <div class="bg-gradient-to-br from-rose-50 to-amber-50 p-4 rounded-xl border border-rose-200 shadow-sm space-y-2.5">
            <h3 class="font-black text-sm text-rose-900">🏅 八百壯士彙整表（${warriorsCount} 位）</h3>
            <button id="btnZ2ExportW800" class="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold">⬇️ 匯出八百壯士 Excel</button>
          </div>
        </div>
      </div>

      <!-- 頁籤：DUV匯出 -->
      <div id="z2-panel-duv" class="z2-panel space-y-3 text-xs ${z2Tab === 'duv' ? '' : 'hidden'}">
        <div class="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm space-y-3">
          <h3 class="font-black text-sm text-emerald-900">🌍 DUV 國際超馬標準格式匯出</h3>
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <label class="font-bold text-[11px] text-slate-700">DUV 英文活動名稱</label>
              <div class="flex items-center gap-1">
                <button type="button" id="btnZ2CloudEn" class="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-bold text-[10px]">🌐 雲端翻譯</button>
                <button type="button" id="btnZ2SaveNameEn" class="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px]">💾 儲存</button>
              </div>
            </div>
            <input id="z2DuvNameEn" value="${C.escapeHtml(ev.nameEn || C.zhToEnEventName(ev.nameZh || ''))}" class="w-full px-2.5 py-1.5 border rounded bg-white text-xs font-semibold" />
            <div id="z2DuvNameEnHint" class="text-[10px] text-slate-500"></div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button id="btnZ2DuvXlsx" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black">⬇️ Excel (.xlsx)</button>
            <button id="btnZ2DuvCsv" class="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold">⬇️ CSV (.csv)</button>
            <button id="btnZ2DuvPrev" class="px-3.5 py-2 rounded-lg bg-emerald-100 text-emerald-900 font-bold">👁️ 預覽</button>
            <button id="btnZ2DuvTxt" class="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold">.txt</button>
          </div>
          <details class="text-[11px] bg-emerald-50/70 rounded-lg border border-emerald-200 p-2">
            <summary class="cursor-pointer font-bold text-emerald-900">📖 DUV 格式參考（同檔依組別分表・含降組 Non-competitive）</summary>
            <div class="mt-1.5 mono text-[10px] text-slate-700 overflow-x-auto whitespace-pre">Event organization  | Taiwan Ultra Runner
Event name and date | 800 Heroes Ultra Marathon / January 01, 2026
Category 100.8 KM
Sr. No. | Last Name | 1st Name | Gender | BIB No. | DOB        | City   | Country | Total Time | Rank | Remarks</div>
          </details>
        </div>
        <div id="z2DuvBox" class="hidden bg-slate-950 text-emerald-300 p-4 rounded-xl space-y-2">
          <div class="flex justify-between text-xs text-white font-bold"><span>DUV 預覽</span><button id="btnZ2DuvClose">✕</button></div>
          <pre id="z2DuvPre" class="mono text-[11px] overflow-x-auto max-h-56"></pre>
        </div>
      </div>

      <!-- 頁籤：剪影相簿 -->
      <div id="z2-panel-album" class="z2-panel space-y-3 text-xs ${z2Tab === 'album' ? '' : 'hidden'}">
        ${!isHistoryEv ? (() => {
          const alb = C.getEventPhotoAlbum(ev);
          return `
          <div class="bg-white p-4 rounded-xl border-2 border-pink-200 shadow-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-black text-sm text-pink-950">📸 活動剪影相簿連結</div>
              ${alb.url ? `<a href="${C.escapeHtml(alb.url)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-black">🔗 開啟相簿 ↗</a>` : ''}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div class="sm:col-span-6">
                <label class="block font-bold text-slate-700 mb-0.5">相簿網址（Google 相簿 / Flickr 等，留空清除）</label>
                <input id="z2PhotoAlbumUrl" type="url" value="${C.escapeHtml(ev.photoAlbumUrl || '')}" placeholder="https://photos.app.goo.gl/..." class="w-full px-3 py-1.5 border border-pink-300 rounded-lg bg-pink-50/30 mono" />
              </div>
              <div class="sm:col-span-4">
                <label class="block font-bold text-slate-700 mb-0.5">相簿備註（選填）</label>
                <input id="z2PhotoAlbumLabel" type="text" maxlength="80" value="${C.escapeHtml(ev.photoAlbumLabel || '')}" placeholder="例：大會官方相簿" class="w-full px-3 py-1.5 border rounded-lg bg-white" />
              </div>
              <div class="sm:col-span-2">
                <button type="button" id="btnZ2SavePhotoAlbum" class="w-full py-1.5 px-3 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-black shadow">💾 儲存剪影</button>
              </div>
            </div>
          </div>`;
        })() : '<div class="bg-white p-6 rounded-xl border text-center text-slate-400 font-bold">歷屆匯入歸檔場次不適用線上剪影相簿連結。</div>'}
      </div>

      <!-- 頁籤：留言 -->
      <div id="z2-panel-comments" class="z2-panel space-y-3 ${z2Tab === 'comments' ? '' : 'hidden'}">
        ${isHistoryEv ? '<div class="bg-white p-6 rounded-xl border text-center text-slate-400 font-bold text-xs">歷屆匯入歸檔場次無活動留言。</div>' : '<div id="z2InlineCommentsHost"></div>'}
      </div>

      <!-- 頁籤：證書核發 -->
      <div id="z2-panel-cert" class="z2-panel bg-white p-4 rounded-2xl border shadow-sm space-y-4 ${z2Tab === 'cert' ? '' : 'hidden'}">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
          <div>
            <h3 class="font-black text-base">🏆 完賽證書</h3>
            <p class="text-xs text-slate-500">合格 <b class="text-emerald-700">${certRows.length}</b> 人${excludedCertCount ? `（排除未完賽 ${excludedCertCount} 人）` : ''}</p>
          </div>
          <div class="flex flex-wrap gap-2 text-xs">
            <button id="btnZ2SaveCertCfg" class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black">💾 儲存設定</button>
            <button id="btnZ2SamplePng" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black">🖼️ 下載樣張 (.png)</button>
            <button id="btnZ2BatchZip" ${certRows.length ? '' : 'disabled'} class="px-3.5 py-2 rounded-xl font-black ${certRows.length ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}">📦 匯出 .zip (${certRows.length})</button>
            <button id="btnZ2BatchPdf" ${certRows.length ? '' : 'disabled'} class="px-3.5 py-2 rounded-xl font-black ${certRows.length ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}">📄 匯出 .pdf (${certRows.length})</button>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2.5 text-xs">
          <button type="button" id="btnZ2CertOfficial" class="p-3 rounded-xl border-2 text-left transition ${cfg.certMode !== 'custom_runner' ? 'border-slate-900 bg-slate-900 text-white shadow' : 'border-slate-200 bg-slate-50 text-slate-700'}">
            <div class="font-black text-sm">🏛️ 官方證書</div>
            <div class="text-[11px] opacity-80 mt-0.5">純淨公版（無個人照）</div>
          </button>
          <button type="button" id="btnZ2CertCustom" class="p-3 rounded-xl border-2 text-left transition ${cfg.certMode === 'custom_runner' ? 'border-amber-500 bg-amber-500 text-slate-950 shadow' : 'border-slate-200 bg-slate-50 text-slate-700'}">
            <div class="font-black text-sm">📸 客製化證書</div>
            <div class="text-[11px] opacity-85 mt-0.5">含個人照片與感言</div>
          </button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div class="lg:col-span-5 space-y-3">
            <!-- 獨立醒目：上傳官方客製化證書底圖工作區 -->
            <div class="p-3 rounded-xl bg-gradient-to-br from-indigo-50 via-sky-50 to-white border-2 border-indigo-400 shadow-sm space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <div class="font-black text-indigo-950 text-xs">🖼️ 官方客製化證書底圖上傳</div>
                <span id="certBgStatusBadge" class="px-2 py-0.5 rounded-full text-[10px] font-black ${cfg.customBgDataUrl ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-slate-100 text-slate-600 border border-slate-200'}">${cfg.customBgDataUrl ? '✅ 已套用自訂底圖' : '🎨 使用內建底圖'}</span>
              </div>

              <div id="certBgDropZone" class="p-2.5 rounded-xl border-2 border-dashed border-indigo-300 bg-white hover:border-indigo-500 transition flex items-center gap-2.5">
                <div id="certBgThumbBox" class="w-16 h-12 rounded-lg border bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                  ${cfg.customBgDataUrl
                    ? `<img id="certBgThumbImg" src="${C.escapeHtml(cfg.customBgDataUrl)}" alt="自訂底圖縮圖" class="w-full h-full object-cover" />`
                    : '<span class="text-lg">🖼️</span>'}
                </div>
                <div class="flex-1 min-w-0 space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <label for="certCustomBgFile" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[11px] cursor-pointer shadow-sm inline-flex items-center gap-1">📤 上傳證書底圖</label>
                    <input id="certCustomBgFile" type="file" accept="image/*" class="hidden" />
                    <button type="button" id="btnCertDownloadBg" class="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold text-[11px]" title="下載目前使用之純底圖 (.png)">⬇️ 下載底圖</button>
                    <button type="button" id="btnCertClearBg" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-[11px]">🔄 恢復內建</button>
                  </div>
                  <div id="certBgInfoText" class="text-[10px] text-slate-500 leading-tight">${cfg.customBgDataUrl ? `已載入自訂底圖（${/^https?:\/\//i.test(cfg.customBgDataUrl) ? '外部網址' : `${Math.max(1, Math.round(cfg.customBgDataUrl.length / 1024))} KB`}）；可拖曳圖片至此更換` : '點擊上傳或直接拖曳圖片至此（JPG / PNG / WebP；建議 A4 橫式 1600×1131 或直式 1131×1600）'}</div>
                </div>
              </div>

              <div id="certBgUnsavedHint" class="hidden px-2.5 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-bold">
                ⚠️ 底圖或排版已更新，請記得點右上角「💾 儲存設定」才會同步至前台完賽證書！
              </div>

              <div class="flex gap-1.5">
                <input id="certCustomBgUrl" type="url" value="${/^https?:\/\//i.test(cfg.customBgDataUrl || '') ? C.escapeHtml(cfg.customBgDataUrl) : ''}" placeholder="或貼上圖片網址 (https://...)" class="flex-1 px-2 py-1 border rounded-lg bg-white text-[11px]" />
                <button type="button" id="btnCertApplyBgUrl" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] shrink-0">套用網址</button>
              </div>

              <div id="certCustomBgStyleTools" class="${cfg.customBgDataUrl ? '' : 'hidden'} p-2.5 rounded-lg bg-white border border-indigo-200 space-y-2 text-[11px]">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <div>
                    <label class="font-bold text-slate-700 block mb-0.5">底圖適配方式</label>
                    <select id="certBgFitSel" class="w-full px-2 py-1 border rounded-lg bg-slate-50 font-bold text-[11px]">
                      <option value="stretch" ${cfg.customBgFit === 'stretch' ? 'selected' : ''}>滿版貼合 A4（不裁邊・推薦）</option>
                      <option value="cover" ${(!cfg.customBgFit || cfg.customBgFit === 'cover') ? 'selected' : ''}>滿版等比裁切（cover）</option>
                      <option value="contain" ${cfg.customBgFit === 'contain' ? 'selected' : ''}>完整等比保留（contain）</option>
                    </select>
                  </div>
                  <div>
                    <div class="flex items-center justify-between mb-0.5">
                      <label class="font-bold text-slate-700">底圖暗化遮罩</label>
                      <span id="certBgOverlayVal" class="mono font-black text-indigo-700">${Math.round(Number(cfg.customBgOverlayOpacity || 0) * 100)}%</span>
                    </div>
                    <input id="certBgOverlayRange" type="range" min="0" max="50" step="5" value="${Math.round(Number(cfg.customBgOverlayOpacity || 0) * 100)}" class="w-full accent-indigo-600" />
                  </div>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-100">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <button type="button" id="btnCertThemeLightBg" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold text-[10px]" title="適合白色／淺色官方證書底圖">☀️ 淺底深字</button>
                    <button type="button" id="btnCertThemeDarkBg" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-[10px]" title="適合深色官方證書底圖">🌙 深底白金字</button>
                  </div>
                  <label class="inline-flex items-center gap-1 font-bold text-slate-700 cursor-pointer text-[10px]">
                    <input id="certBgTextShadowCb" type="checkbox" ${cfg.customBgTextShadow !== false ? 'checked' : ''} class="accent-indigo-600" />
                    <span>✨ 文字立體陰影</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="font-bold block mb-1">方向</label>
                <select id="certOrientSel" class="w-full px-2.5 py-1.5 border rounded-lg">
                  <option value="landscape" ${cfg.orientation === 'landscape' ? 'selected' : ''}>A4 橫式</option>
                  <option value="portrait" ${cfg.orientation === 'portrait' ? 'selected' : ''}>A4 直式</option>
                </select>
              </div>
              <div>
                <label class="font-bold block mb-1">字型</label>
                <select id="certFontSel" class="w-full px-2.5 py-1.5 border rounded-lg">
                  ${C.CERT_FONTS.map((f) => `<option value="${f.id}" ${cfg.fontId === f.id ? 'selected' : ''}>${f.name}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-black text-amber-950 text-[11px]">✨ 特別版主題一鍵套用（同步切換樣式＋底圖＋字型）</span>
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                ${(C.CERT_SPECIAL_PRESETS || []).map((pr) => {
                  const isActive = cfg.layoutId === pr.layoutId && cfg.paletteId === pr.paletteId && cfg.fontId === pr.fontId;
                  return `<button type="button" data-cert-preset="${pr.id}" class="px-2 py-1.5 rounded-lg border text-left transition ${isActive ? 'border-amber-600 bg-amber-500 text-slate-950 shadow-sm' : 'border-amber-200 bg-white hover:bg-amber-100/70 text-slate-800'}" title="${C.escapeHtml(pr.desc)}">
                    <div class="font-black text-[11px] leading-tight">${pr.label}</div>
                    <div class="text-[10px] ${isActive ? 'text-slate-900' : 'text-slate-500'} truncate">${pr.desc}</div>
                  </button>`;
                }).join('')}
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="font-bold block mb-1">內建樣式</label>
                <select id="certLayoutSel" class="w-full px-2.5 py-1.5 border rounded-lg">
                  ${C.CERT_LAYOUTS.map((l) => `<option value="${l.id}" ${cfg.layoutId === l.id ? 'selected' : ''}>${l.name}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="font-bold block mb-1">內建底圖</label>
                <select id="certPaletteSel" class="w-full px-2.5 py-1.5 border rounded-lg">
                  ${C.CERT_PALETTES.map((p) => `<option value="${p.id}" ${cfg.paletteId === p.id ? 'selected' : ''}>${p.name}</option>`).join('')}
                </select>
              </div>
            </div>
            <div id="certBuiltinLockHint" class="${cfg.customBgDataUrl ? '' : 'hidden'} text-[10px] text-indigo-700 bg-indigo-50/70 px-2.5 py-1 rounded-lg border border-indigo-200">
              ℹ️ 目前已套用自訂上傳底圖，上方內建樣式與色盤暫不影響底圖（按「恢復內建」可切回內建 10 底圖）。
            </div>

            <details id="certCustomBgDetails" ${getDetailsOpenAttr(App, `${ev.eventId}:cert:free`, true)} class="rounded-xl bg-indigo-50/70 border-2 border-indigo-300">
              <summary class="px-3 py-2.5 cursor-pointer font-black text-indigo-950 flex items-center justify-between">
                <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-indigo-500">▶</span><span>🖱️ 畫布自由拖曳排版（15 欄位置 / 字級 / 顏色）</span></span>
                <span id="certDragStatusBadge" class="text-[11px] font-bold ${cfg.useFreeLayout || cfg.customBgDataUrl ? 'text-emerald-700' : 'text-indigo-700'}">${cfg.useFreeLayout || cfg.customBgDataUrl ? '拖曳已啟用 ✓' : '可開啟'}</span>
              </summary>
              <div class="px-3 pb-3 pt-2 space-y-2.5 border-t border-indigo-200/70">
                <label class="flex items-center gap-2 p-2 rounded-lg bg-white border border-indigo-300 font-black text-indigo-950 cursor-pointer">
                  <input id="certFreeDragToggle" type="checkbox" ${cfg.useFreeLayout ? 'checked' : ''} class="accent-indigo-600" />
                  <span>🖱️ 啟用 15 欄畫布自由拖曳排版（上傳自訂底圖時自動啟用）</span>
                </label>

                <div id="certCustomElemEditor" class="${cfg.customBgDataUrl || cfg.useFreeLayout ? '' : 'hidden'} p-2.5 rounded-xl bg-white border border-indigo-200 space-y-2.5">
                  <div class="flex items-center justify-between">
                    <span class="font-black text-indigo-950">🎯 選欄位或直接拖曳畫布</span>
                    <button type="button" id="btnCeResetAll" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px]">↩️ 重設</button>
                  </div>
                  <div id="ceLayerPills" class="grid grid-cols-2 gap-1"></div>

                  <div id="ceActivePanel" class="p-2.5 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-2">
                    <div class="flex items-center justify-between">
                      <span id="ceActiveTitle" class="font-black text-indigo-950">🏃 選手姓名</span>
                      <label class="inline-flex items-center gap-1 font-bold text-slate-800 cursor-pointer">
                        <input id="ceVisible" type="checkbox" class="accent-indigo-600" /> 顯示此欄位
                      </label>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="font-bold w-12 shrink-0">大小</span>
                      <input id="ceSize" type="range" min="14" max="160" step="1" class="flex-1 accent-indigo-600" />
                      <span id="ceSizeVal" class="mono font-black text-indigo-700 w-12 text-right">98px</span>
                    </div>
                    <div class="grid grid-cols-3 gap-1.5 items-center">
                      <div class="flex items-center gap-1">
                        <span class="font-bold">顏色</span>
                        <input id="ceColor" type="color" value="#ffffff" class="w-7 h-6 border rounded cursor-pointer" />
                      </div>
                      <select id="ceAlign" class="border rounded px-1.5 py-1 bg-white font-semibold">
                        <option value="center">置中對齊</option>
                        <option value="left">靠左對齊</option>
                        <option value="right">靠右對齊</option>
                      </select>
                      <button type="button" id="btnCeCenterX" class="px-2 py-1 rounded bg-white border border-indigo-300 hover:bg-indigo-100 text-indigo-900 font-bold">↔ 水平置中</button>
                    </div>
                    <div class="grid grid-cols-3 gap-1.5 items-center">
                      <label class="flex items-center gap-1"><span class="font-bold">X%</span><input id="ceX" type="number" min="2" max="98" step="1" class="w-14 px-1.5 py-0.5 border rounded bg-white mono" /></label>
                      <label class="flex items-center gap-1"><span class="font-bold">Y%</span><input id="ceY" type="number" min="2" max="98" step="1" class="w-14 px-1.5 py-0.5 border rounded bg-white mono" /></label>
                      <button type="button" id="btnCeApplyColorAll" class="px-1.5 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[10px]">🎨 全欄同色</button>
                    </div>
                  </div>
                </div>
              </div>
            </details>

            <div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
              <label class="font-black text-amber-950 block">🎖️ 賽事總監姓名（置於證書最下列）</label>
              <input id="certDirectorInput" value="${C.escapeHtml(cfg.raceDirectorName || '')}" placeholder="選填（留空則證書不顯示賽事總監）" class="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg bg-white font-bold" />
            </div>

            <details ${getDetailsOpenAttr(App, `${ev.eventId}:cert:fields`, true)} class="rounded-xl bg-slate-50 border">
              <summary class="px-3 py-2.5 cursor-pointer font-bold text-slate-800 flex items-center justify-between">
                <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-slate-400">▶</span><span>🎛️ 證書 13 項標準欄位自選開關</span></span>
                <span class="text-[11px] text-slate-500 font-normal">個別勾選開/關</span>
              </summary>
              <div class="px-3 pb-3 pt-2 space-y-2 border-t">
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  ${toggles.map(([k, lbl]) => `
                    <label class="flex items-center gap-1.5 cursor-pointer font-bold text-slate-800">
                      <input type="checkbox" class="cert-toggle accent-indigo-600" data-ckey="${k}" ${cfg[k] ? 'checked' : ''} />
                      <span>${lbl}</span>
                    </label>`).join('')}
                </div>
                <div class="pt-2 border-t grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                  ${extraToggles.map(([k, lbl]) => `
                    <label class="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" class="cert-toggle" data-ckey="${k}" ${cfg[k] ? 'checked' : ''} />
                      <span>${lbl}</span>
                    </label>`).join('')}
                </div>
              </div>
            </details>

            <!-- 第 5 階段：彈性「晶片分段時間」元件設定 -->
            <details ${getDetailsOpenAttr(App, `${ev.eventId}:cert:splits`, false)} class="rounded-xl bg-sky-50/70 border border-sky-200">
              <summary class="px-3 py-2.5 cursor-pointer font-black text-sky-950 flex items-center justify-between">
                <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-sky-600">▶</span><span>⏱️ 晶片分段時間元件（格式 / 站點 / 座標）</span></span>
                <span class="text-[11px] font-bold ${cfg.chipSplitsConfig.enabled ? 'text-emerald-700' : 'text-slate-400'}">${cfg.chipSplitsConfig.enabled ? '啟用中' : '已關閉'}</span>
              </summary>
              <div class="px-3 pb-3 pt-2 space-y-2.5 border-t border-sky-200 text-[11px]">
                <label class="flex items-center gap-2 font-black text-sky-950 cursor-pointer">
                  <input type="checkbox" id="z2ChipEnabled" class="accent-sky-600" ${cfg.chipSplitsConfig.enabled ? 'checked' : ''} />
                  <span>顯示「晶片分段時間」區塊（無有效紀錄或歷年匯入時自動完全隱藏）</span>
                </label>
                ${(isHistoryEv || !z2SplitStations.length)
                  ? '<div class="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">ℹ️ 本場為歷年匯入或尚無晶片分段感應明細，輸出證書時系統將自動隱藏此區塊，絕不留下空白外框。</div>'
                  : `<div class="p-2 rounded-lg bg-white border border-sky-200 space-y-1.5">
                      <div class="font-bold text-slate-700">勾選要顯示於證書之計時站點（已自動排除無效紀錄）：</div>
                      <div class="flex flex-wrap gap-2">
                        ${z2SplitStations.map((st) => {
                          const checked = !(cfg.chipSplitsConfig.excludedStations || []).includes(st.code);
                          return `<label class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 border border-sky-200 cursor-pointer font-bold text-sky-950">
                            <input type="checkbox" class="z2-chip-station-cb accent-sky-600" value="${C.escapeHtml(st.code)}" ${checked ? 'checked' : ''} />
                            <span>${C.escapeHtml(st.code)}${st.name && st.name !== st.code ? ` (${C.escapeHtml(st.name)})` : ''}</span>
                          </label>`;
                        }).join('')}
                      </div>
                    </div>`}
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label class="font-bold text-slate-700 block mb-0.5">呈現格式</label>
                    <select id="z2ChipFormat" class="w-full px-2 py-1.5 border rounded-lg bg-white font-bold">
                      ${(C.CHIP_SPLIT_FORMATS || []).map((f) => `<option value="${f.id}" ${cfg.chipSplitsConfig.format === f.id ? 'selected' : ''}>${C.escapeHtml(f.name)}</option>`).join('')}
                    </select>
                  </div>
                  <div>
                    <label class="font-bold text-slate-700 block mb-0.5">文字對齊</label>
                    <select id="z2ChipAlign" class="w-full px-2 py-1.5 border rounded-lg bg-white font-bold">
                      <option value="center" ${cfg.chipSplitsConfig.align === 'center' ? 'selected' : ''}>置中對齊</option>
                      <option value="left" ${cfg.chipSplitsConfig.align === 'left' ? 'selected' : ''}>靠左對齊</option>
                      <option value="right" ${cfg.chipSplitsConfig.align === 'right' ? 'selected' : ''}>靠右對齊</option>
                    </select>
                  </div>
                </div>
                <div class="grid grid-cols-4 gap-1.5">
                  <div>
                    <label class="font-bold text-slate-600 block mb-0.5">X (%)</label>
                    <input id="z2ChipX" type="number" min="5" max="95" value="${Math.round(cfg.chipSplitsConfig.x * 100)}" class="w-full px-2 py-1 border rounded bg-white mono" />
                  </div>
                  <div>
                    <label class="font-bold text-slate-600 block mb-0.5">Y (%)</label>
                    <input id="z2ChipY" type="number" min="5" max="95" value="${Math.round(cfg.chipSplitsConfig.y * 100)}" class="w-full px-2 py-1 border rounded bg-white mono" />
                  </div>
                  <div>
                    <label class="font-bold text-slate-600 block mb-0.5">寬度 (%)</label>
                    <input id="z2ChipW" type="number" min="25" max="96" value="${Math.round(cfg.chipSplitsConfig.widthPct * 100)}" class="w-full px-2 py-1 border rounded bg-white mono" />
                  </div>
                  <div>
                    <label class="font-bold text-slate-600 block mb-0.5">字級 (px)</label>
                    <input id="z2ChipSize" type="number" min="12" max="40" value="${Math.round(cfg.chipSplitsConfig.fontSize)}" class="w-full px-2 py-1 border rounded bg-white mono" />
                  </div>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-slate-700">文字顏色：</span>
                    <input id="z2ChipColor" type="color" value="${cfg.chipSplitsConfig.color || '#ffffff'}" class="w-8 h-6 border rounded cursor-pointer" />
                    <button type="button" id="btnZ2ChipColorAuto" class="px-2 py-0.5 rounded bg-white border hover:bg-slate-100 text-slate-700 font-bold">↺ 自動色盤</button>
                  </div>
                  <button type="button" id="btnZ2ChipReset" class="px-2 py-0.5 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold">↺ 預設座標</button>
                </div>
              </div>
            </details>

            <!-- 第 5 階段：高解析向量「官方認證章」元件設定 -->
            <details ${getDetailsOpenAttr(App, `${ev.eventId}:cert:seal`, false)} class="rounded-xl bg-amber-50/70 border border-amber-300">
              <summary class="px-3 py-2.5 cursor-pointer font-black text-amber-950 flex items-center justify-between">
                <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-amber-600">▶</span><span>🏅 官方認證章（5 種向量印章 / 座標 / 透明度）</span></span>
                <span class="text-[11px] font-bold ${cfg.officialSealConfig.enabled ? 'text-emerald-700' : 'text-slate-400'}">${cfg.officialSealConfig.enabled ? '顯示中' : '已隱藏'}</span>
              </summary>
              <div class="px-3 pb-3 pt-2 space-y-2.5 border-t border-amber-200 text-[11px]">
                <label class="flex items-center gap-2 font-black text-amber-950 cursor-pointer">
                  <input type="checkbox" id="z2SealEnabled" class="accent-amber-600" ${cfg.officialSealConfig.enabled ? 'checked' : ''} />
                  <span>於證書繪製高解析向量「官方認證章」</span>
                </label>
                ${isHistoryEv
                  ? '<div class="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-950">🏛️ <b>歷年匯入活動無承辦單位</b>：下方「印章單位覆寫」留空時，自動繪製<b>預設官方認證徽章（不含承辦單位字樣）</b>；填寫覆寫名稱後則套用下方 5 種承辦單位印章樣式。</div>'
                  : `<div class="p-2 rounded-lg bg-white border border-amber-200 text-slate-700">🏛️ 目前承辦單位：<b class="text-slate-900">${C.escapeHtml(ev.organizerZh || 'TUR 台灣超級跑者')}</b>（支援超長單位名稱自動縮放弧形排版）。</div>`}
                <div>
                  <label class="font-bold text-slate-700 block mb-0.5">承辦單位印章風格（5 款高解析向量鋼印）</label>
                  <select id="z2SealStyle" class="w-full px-2 py-1.5 border rounded-lg bg-white font-bold">
                    ${sealStyleList.map((st) => `<option value="${st.id}" ${cfg.officialSealConfig.styleId === st.id ? 'selected' : ''}>${C.escapeHtml(st.name)}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="font-bold text-slate-700 block mb-0.5">印章顯示單位名稱覆寫（選填，留空則自動判定）</label>
                  <input id="z2SealOrgOverride" type="text" maxlength="36" value="${C.escapeHtml(cfg.officialSealConfig.organizerOverride || '')}" placeholder="${isHistoryEv ? '留空＝預設無承辦單位官方徽章' : `留空＝自動帶入「${C.escapeHtml(ev.organizerZh || 'TUR 台灣超級跑者')}」`}" class="w-full px-2.5 py-1.5 border rounded-lg bg-white font-bold" />
                </div>
                <div class="grid grid-cols-4 gap-1.5">
                  <div>
                    <label class="font-bold text-slate-600 block mb-0.5">X (%)</label>
                    <input id="z2SealX" type="number" min="5" max="95" value="${Math.round(cfg.officialSealConfig.x * 100)}" class="w-full px-2 py-1 border rounded bg-white mono" />
                  </div>
                  <div>
                    <label class="font-bold text-slate-600 block mb-0.5">Y (%)</label>
                    <input id="z2SealY" type="number" min="5" max="95" value="${Math.round(cfg.officialSealConfig.y * 100)}" class="w-full px-2 py-1 border rounded bg-white mono" />
                  </div>
                  <div>
                    <label class="font-bold text-slate-600 block mb-0.5">縮放</label>
                    <input id="z2SealScale" type="number" min="0.5" max="1.8" step="0.05" value="${Number(cfg.officialSealConfig.scale || 1).toFixed(2)}" class="w-full px-2 py-1 border rounded bg-white mono" />
                  </div>
                  <div>
                    <label class="font-bold text-slate-600 block mb-0.5">透明度</label>
                    <input id="z2SealOpacity" type="number" min="0.2" max="1" step="0.05" value="${Number(cfg.officialSealConfig.opacity ?? 1).toFixed(2)}" class="w-full px-2 py-1 border rounded bg-white mono" />
                  </div>
                </div>
              </div>
            </details>

            <div>
              <label class="font-bold block mb-1">預覽選手切換（依分組名次排序，共 ${certRows.length} 人）</label>
              <select id="certPreviewRunner" class="w-full px-2.5 py-1.5 border rounded-lg" ${certRows.length ? '' : 'disabled'}>
                ${certRows.length
                  ? certRows.map((r, i) => {
                      const cName = getCertCatMeta(r).name;
                      const isDnfR = String(r.status || r.participant?.raceStatus || '').trim().toLowerCase() === 'dnf';
                      const rankTag = isDnfR ? '[殘念 DNF]' : (r.isUnranked ? '[降組不計]' : (parseCertRankNum(r.catRank) < Infinity ? `第${parseCertRankNum(r.catRank)}名` : `#${r.overallRank}`));
                      return `<option value="${i}">[${C.escapeHtml(cName)}] ${rankTag} ${C.escapeHtml(r.participant.bibNumber || '')} ${C.escapeHtml(r.participant.name || '')} (${r.totalDistanceKm}km)</option>`;
                    }).join('')
                  : '<option value="">尚無完賽有成績之合格選手</option>'}
              </select>
            </div>
          </div>

          <div class="lg:col-span-7 bg-slate-950 p-3 rounded-xl flex items-center justify-center">
            <canvas id="z2CertCanvas" class="max-w-full max-h-[560px] w-auto h-auto rounded-lg shadow-2xl cursor-move"></canvas>
          </div>
        </div>
      </div>`;

    // 綁定結案區返回清單與單行頁籤切換
    if ($('#btnZ2BackToList')) {
      $('#btnZ2BackToList').onclick = () => {
        App.State.z2ViewMode = 'lobby';
        renderZone2(App);
      };
    }
    $$('[data-z2tab]').forEach((b) => {
      b.onclick = () => {
        const t = b.dataset.z2tab;
        App.State.z2ActiveTab = t;
        $$('[data-z2tab]').forEach((x) => x.classList.toggle('active', x.dataset.z2tab === t));
        $$('.z2-panel').forEach((p) => p.classList.add('hidden'));
        $(`#z2-panel-${t}`)?.classList.remove('hidden');
        if (t === 'comments' && !isHistoryEv && $('#z2InlineCommentsHost')) {
          renderInlineEventComments(App, ev, $('#z2InlineCommentsHost'));
        }
      };
    });
    if (z2Tab === 'comments' && !isHistoryEv && $('#z2InlineCommentsHost')) {
      renderInlineEventComments(App, ev, $('#z2InlineCommentsHost'));
    }

    bindPersistentDetails(App, $('#z2-panel-cert'));
    // 確保 10 欄自訂底圖獨立圖層配置已初始化（預設載入原資訊）
    if (!isHistoryEv) {
      if ($('#btnZ2Comments')) {
        $('#btnZ2Comments').onclick = () => openAdminCommentModal(App, ev);
      }
      if ($('#btnZ2SavePhotoAlbum')) {
        $('#btnZ2SavePhotoAlbum').onclick = async () => {
          const rawUrl = ($('#z2PhotoAlbumUrl')?.value || '').trim();
          const rawLabel = ($('#z2PhotoAlbumLabel')?.value || '').trim();
          if (rawUrl && !C.sanitizeSafeUrl(rawUrl)) {
            return App.toast('活動剪影網址格式不正確，須以 http:// 或 https:// 開頭（或留空清除）', 'error');
          }
          ev.photoAlbumUrl = rawUrl;
          ev.photoAlbumLabel = rawLabel;
          await C.TurDB.put('events', ev);
          if (App.isCloudSyncEnabled && App.isCloudSyncEnabled()) {
            try {
              const res = await C.gasPost(App.State.gasUrl, {
                action: 'updateEventPhotoAlbum',
                eventId: ev.eventId,
                photoAlbumUrl: rawUrl,
                photoAlbumLabel: rawLabel
              }, { timeoutMs: 18000 });
              if (!res || !res.ok) throw new Error(res?.error || '雲端儲存失敗');
            } catch (_) {
              await App.enqueueSync('updateEventPhotoAlbum', { eventId: ev.eventId, photoAlbumUrl: rawUrl, photoAlbumLabel: rawLabel });
            }
          } else {
            await App.enqueueSync('updateEventPhotoAlbum', { eventId: ev.eventId, photoAlbumUrl: rawUrl, photoAlbumLabel: rawLabel });
          }
          renderZone2(App);
          App.toast(rawUrl ? '📸 已儲存活動剪影相簿連結（前台回顧頁、歷年成績與證書頁將同步顯示）！' : '🗑️ 已清除活動剪影相簿連結', 'success');
        };
      }
    }
    cfg.customBgElements = C.getMergedCustomBgElements(cfg);
    let selectedElemKey = 'runnerName';

    const isFreeDragActive = () => Boolean(z2CustomBgImg || cfg.useFreeLayout);

    const markCertBgUnsaved = (dirty = true) => {
      const hint = $('#certBgUnsavedHint');
      if (hint) hint.classList.toggle('hidden', !dirty);
    };

    const syncCustomBgCardUI = () => {
      const hasBg = Boolean(cfg.customBgDataUrl);
      const badge = $('#certBgStatusBadge');
      if (badge) {
        badge.className = `px-2 py-0.5 rounded-full text-[10px] font-black ${hasBg ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-slate-100 text-slate-600 border border-slate-200'}`;
        badge.textContent = hasBg ? '✅ 已套用自訂底圖' : '🎨 使用內建底圖';
      }
      const dragBadge = $('#certDragStatusBadge');
      if (dragBadge) {
        const active = isFreeDragActive() || hasBg;
        dragBadge.className = `text-[11px] font-bold ${active ? 'text-emerald-700' : 'text-indigo-700'}`;
        dragBadge.textContent = active ? '拖曳已啟用 ✓' : '可開啟';
      }
      const thumbBox = $('#certBgThumbBox');
      if (thumbBox) {
        thumbBox.innerHTML = hasBg
          ? `<img id="certBgThumbImg" src="${C.escapeHtml(cfg.customBgDataUrl)}" alt="自訂底圖縮圖" class="w-full h-full object-cover" />`
          : '<span class="text-lg">🖼️</span>';
      }
      const infoEl = $('#certBgInfoText');
      if (infoEl) {
        if (hasBg) {
          const dimTxt = (z2CustomBgImg && z2CustomBgImg.naturalWidth)
            ? `${z2CustomBgImg.naturalWidth}×${z2CustomBgImg.naturalHeight}px・`
            : '';
          const sizeTxt = /^https?:\/\//i.test(cfg.customBgDataUrl)
            ? '外部圖片網址'
            : `${Math.max(1, Math.round(cfg.customBgDataUrl.length / 1024))} KB`;
          infoEl.textContent = `已載入自訂底圖（${dimTxt}${sizeTxt}）；可點擊更換或拖曳圖片覆蓋`;
        } else {
          infoEl.textContent = '點擊上傳或直接拖曳圖片至此（JPG / PNG / WebP；建議 A4 橫式 1600×1131 或直式 1131×1600）';
        }
      }
      if ($('#certCustomBgStyleTools')) $('#certCustomBgStyleTools').classList.toggle('hidden', !hasBg);
      if ($('#certBuiltinLockHint')) $('#certBuiltinLockHint').classList.toggle('hidden', !hasBg);
      if ($('#certBgFitSel')) $('#certBgFitSel').value = cfg.customBgFit || 'cover';
      if ($('#certBgOverlayRange')) $('#certBgOverlayRange').value = String(Math.round(Number(cfg.customBgOverlayOpacity || 0) * 100));
      if ($('#certBgOverlayVal')) $('#certBgOverlayVal').textContent = `${Math.round(Number(cfg.customBgOverlayOpacity || 0) * 100)}%`;
      if ($('#certBgTextShadowCb')) $('#certBgTextShadowCb').checked = cfg.customBgTextShadow !== false;
    };

    const syncCustomElemEditorUI = () => {
      syncCustomBgCardUI();
      const edBox = $('#certCustomElemEditor');
      if (!edBox) return;
      edBox.classList.toggle('hidden', !isFreeDragActive());
      const pillsEl = $('#ceLayerPills');
      if (pillsEl) {
        pillsEl.innerHTML = C.CERT_CUSTOM_ELEMENTS.map((m) => {
          const el = cfg.customBgElements[m.key];
          const act = m.key === selectedElemKey;
          return `<button type="button" data-pick-celem="${m.key}" class="px-2 py-1 rounded-lg border text-left text-[11px] flex items-center justify-between gap-1 transition ${act ? 'bg-indigo-600 border-indigo-700 text-white font-black shadow-sm' : (el.visible ? 'bg-slate-50 border-slate-200 text-slate-800 hover:border-indigo-400 font-bold' : 'bg-slate-100 border-slate-200 text-slate-400 line-through')}">
            <span class="truncate">${m.icon} ${m.label}</span>
            <span class="text-[10px] shrink-0">${el.visible ? '👁️' : '🚫'}</span>
          </button>`;
        }).join('');
        $$('[data-pick-celem]').forEach((b) => {
          b.onclick = () => { selectedElemKey = b.dataset.pickCelem; syncCustomElemEditorUI(); redraw(); };
        });
      }
      const meta = C.CERT_CUSTOM_ELEMENTS.find((m) => m.key === selectedElemKey) || C.CERT_CUSTOM_ELEMENTS[1];
      const cur = cfg.customBgElements[meta.key];
      if (!cur) return;
      $('#ceActiveTitle').textContent = `${meta.icon} ${meta.label}`;
      $('#ceVisible').checked = Boolean(cur.visible);
      $('#ceSize').min = String(meta.minSize);
      $('#ceSize').max = String(meta.maxSize);
      $('#ceSize').value = String(Math.round(cur.size));
      $('#ceSizeVal').textContent = `${Math.round(cur.size)}px`;
      $('#ceColor').value = cur.color || '#ffffff';
      $('#ceAlign').value = cur.align || 'center';
      $('#ceAlign').disabled = Boolean(meta.isLogo);
      $('#ceX').value = String(Math.round(Number(cur.x) * 100));
      $('#ceY').value = String(Math.round(Number(cur.y) * 100));
    };

    const getPreviewTargetRow = () => {
      const idx = Number($('#certPreviewRunner')?.value || 0);
      if (certRows[idx]) return { row: certRows[idx], isDemo: false };
      if (certRows[0]) return { row: certRows[0], isDemo: false };
      const z2Cats = isHistoryEv
        ? (hisCtx?.categories || [])
        : (App.State.categories || []).filter((c) => c.eventId === ev.eventId);
      const firstCat = (z2Cats && z2Cats[0]) || { name: '100K 超馬組', distanceKm: 100 };
      return {
        isDemo: true,
        row: {
          event: ev,
          participant: { name: '示範選手', bibNumber: 'A001', gender: 'M', nationality: 'TWN' },
          category: firstCat,
          overallRank: 1,
          catRank: 1,
          totalDistanceKm: Number(firstCat.distanceKm || 42.195),
          lapCount: ev.raceType === 'lap_timed' ? 18 : 0,
          elapsedSec: 13512,
          finishTimeText: '03:45:12',
          avgPace: "5'20\"/km",
          isWarrior800: Boolean(firstCat.isWarrior800),
          isHistoryImport: isHistoryEv,
          source: isHistoryEv ? 'history' : 'live'
        }
      };
    };

    const redraw = () => {
      const { row: targetRow, isDemo } = getPreviewTargetRow();
      const cEl = $('#z2CertCanvas');
      C.renderCertificateCanvas(cEl, targetRow, cfg, {
        certMode: cfg.certMode || 'official',
        customBgImg: z2CustomBgImg,
        selectedElementKey: isFreeDragActive() ? selectedElemKey : '',
        showPhotoPlaceholder: cfg.certMode === 'custom_runner',
        quote: '突破極限，感謝每一站熱情的志工！'
      });
      if (isDemo) {
        const g = cEl.getContext('2d');
        g.save();
        const tag = '示範樣本預覽排版（目前無完賽選手・批次匯出鎖定）';
        g.font = '700 20px "Noto Sans TC", sans-serif';
        const tw = g.measureText(tag).width + 28;
        g.fillStyle = 'rgba(15, 23, 42, 0.86)';
        g.fillRect(cEl.width - tw - 24, 18, tw, 36);
        g.strokeStyle = '#f59e0b';
        g.lineWidth = 2;
        g.strokeRect(cEl.width - tw - 24, 18, tw, 36);
        g.fillStyle = '#fde68a';
        g.textAlign = 'right';
        g.textBaseline = 'middle';
        g.fillText(tag, cEl.width - 38, 36);
        g.restore();
      }
    };

    const loadCustomBgSrc = (src, { isNewUpload = false } = {}) => {
      const im = new Image();
      if (/^https?:\/\//i.test(src)) im.crossOrigin = 'anonymous';
      im.onload = () => {
        if (cfg.customBgDataUrl !== src) return;
        z2CustomBgImg = im;
        z2CustomBgSrc = src;
        const det = $('#certCustomBgDetails');
        if (det) det.open = true;
        if (isNewUpload) {
          const nw = im.naturalWidth || im.width || 0;
          const nh = im.naturalHeight || im.height || 0;
          if (nh > nw * 1.05 && cfg.orientation !== 'portrait') {
            cfg.orientation = 'portrait';
            if ($('#certOrientSel')) $('#certOrientSel').value = 'portrait';
            cfg.customBgElements = C.defaultCustomBgElements('portrait');
            App.toast('📐 偵測到直式證書底圖，已自動切換為「A4 直式」排版！', 'info');
          } else if (nw > nh * 1.05 && cfg.orientation !== 'landscape') {
            cfg.orientation = 'landscape';
            if ($('#certOrientSel')) $('#certOrientSel').value = 'landscape';
            cfg.customBgElements = C.defaultCustomBgElements('landscape');
            App.toast('📐 偵測到橫式證書底圖，已自動切換為「A4 橫式」排版！', 'info');
          }
          markCertBgUnsaved(true);
        }
        syncCustomElemEditorUI();
        redraw();
      };
      im.onerror = () => {
        if (cfg.customBgDataUrl !== src) return;
        App.toast('自訂底圖載入失敗，請檢查圖片格式或網址是否允許跨網域讀取', 'error');
      };
      im.src = src;
    };

    if (!cfg.customBgDataUrl) {
      z2CustomBgImg = null;
      z2CustomBgSrc = '';
    } else if (!z2CustomBgImg || z2CustomBgSrc !== cfg.customBgDataUrl) {
      z2CustomBgImg = null;
      z2CustomBgSrc = '';
      loadCustomBgSrc(cfg.customBgDataUrl, { isNewUpload: false });
    }
    C.onLogoReady(() => { if ($('#z2CertCanvas')) redraw(); });
    syncCustomElemEditorUI();
    try {
      redraw();
    } catch (err) {
      console.error('[Zone2] cert preview redraw failed:', err);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if ($('#z2CertCanvas')) redraw(); }).catch(() => {});
    }

    if ($('#z2EventSelect')) $('#z2EventSelect').onchange = (e) => { App.State.z2EventId = e.target.value; z2CustomBgImg = null; z2CustomBgSrc = ''; renderZone2(App); };
    if ($('#z2YearFilter')) {
      $('#z2YearFilter').onchange = (e) => { z2Filter.year = e.target.value; z2CustomBgImg = null; z2CustomBgSrc = ''; renderZone2(App); };
    }
    if ($('#z2EvSearch')) {
      C.bindFastInput($('#z2EvSearch'), (e) => { z2Filter.q = e.target.value; z2CustomBgImg = null; z2CustomBgSrc = ''; renderZone2(App); }, 180);
    }
    if ($('#btnZ2GoZone4')) {
      $('#btnZ2GoZone4').onclick = () => App.switchView('zone4');
    }
    if ($('#btnZ2Reopen')) {
      $('#btnZ2Reopen').onclick = async () => {
        if (!confirm('確定解鎖並將此活動退回「專區 1：進行中活動」？')) return;
        ev.status = 'closed';
        await C.TurDB.put('events', ev);
        await App.enqueueSync('saveEvent', { event: ev });
        App.State.z1EventId = ev.eventId;
        App.State.z1ViewMode = 'detail';
        App.switchView('zone1');
        App.toast('🔓 活動已解鎖並退回專區 1', 'info');
      };
    }
    if ($('#btnZ2DeleteEvent') && !isHistoryEv && ev) {
      $('#btnZ2DeleteEvent').onclick = () => openDeleteEventModal(App, ev);
    }
    if ($('#btnZ2PruneEventLogs') && isSuper && !isHistoryEv && ev) {
      $('#btnZ2PruneEventLogs').onclick = async () => {
        const logCnt = App.State.timingLogs.filter((l) => l.eventId === ev.eventId).length;
        // 步驟 1：強制先自動下載一份該場次完整 .json 單場備份檔至本機
        downloadSingleEventBackup(App, ev);
        // 步驟 2：二次確認視窗
        const okPrune = confirm(
          `🧹 已結案活動「單場月結瘦身」確認\n\n` +
          `✅ 系統已先自動下載「${ev.nameZh}」的完整 .json 單場備份檔至本機。\n\n` +
          `即將清除本場次之：\n` +
          `• TimingLogs（晶片感應流水帳，目前本機 ${logCnt} 筆）\n` +
          `• GroupDrafts / GroupDraftMembers（團報草稿）\n\n` +
          `🛡️ 嚴格保留：活動主檔 (Events)、組別、站點、選手報名表 (Participants)、活動留言 (EventComments) 與完賽證書功能皆不受影響。\n\n` +
          `確定執行本場晶片明細瘦身嗎？`
        );
        if (!okPrune) return App.toast('已取消瘦身作業（單場備份檔已保留於本機）', 'info');

        const btn = $('#btnZ2PruneEventLogs');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ 雲端瘦身中…'; }
        try {
          let cloudDeleted = null;
          let pruneNote = `已於 ${C.formatDateTime(C.getSyncedDate()).slice(0, 10)} 完成晶片明細瘦身`;
          if (App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine) {
            const res = await C.gasPost(App.State.gasUrl, { action: 'pruneFinishedEventLogs', eventId: ev.eventId }, { timeoutMs: 45000 });
            if (!res || !res.ok) throw new Error((res && res.error) || '雲端瘦身失敗');
            cloudDeleted = res.deleted || null;
            if (res.pruneNote) pruneNote = res.pruneNote;
          }
          // 同步清除本機 IndexedDB 之 TimingLogs 並更新活動瘦身註記
          const rmLogIds = App.State.timingLogs.filter((l) => l.eventId === ev.eventId).map((l) => l.logId);
          App.State.timingLogs = App.State.timingLogs.filter((l) => l.eventId !== ev.eventId);
          if (rmLogIds.length) await C.TurDB.bulkRemove('timingLogs', rmLogIds);
          const sc = C.parseJsonSafe(ev.formSchemaJson, {});
          sc.prunedAt = pruneNote.match(/\d{4}-\d{2}-\d{2}/)?.[0] || C.formatDateTime(C.getSyncedDate()).slice(0, 10);
          sc.pruneNote = pruneNote;
          ev.formSchemaJson = JSON.stringify(sc);
          await C.TurDB.put('events', ev);
          App.State._dataRev = (App.State._dataRev || 0) + 1;
          const delSummary = cloudDeleted
            ? `清除感應明細 ${cloudDeleted.timingLogs || 0} 筆、團報草稿 ${cloudDeleted.groupDrafts || 0} 筆`
            : `清除本機感應明細 ${rmLogIds.length} 筆`;
          App.toast(`🧹 單場月結瘦身完成！${delSummary}（${pruneNote}）`, 'success');
          renderZone2(App);
        } catch (err) {
          App.toast(`⚠️ 單場瘦身失敗：${err?.message || String(err)}`, 'error');
        } finally {
          if ($('#btnZ2PruneEventLogs')) {
            $('#btnZ2PruneEventLogs').disabled = false;
          }
        }
      };
    }
    const duvFilePrefix = safeExportFileName(isHistoryEv ? `${(ev.raceStart || '').slice(0, 10)}_${ev.nameZh}` : (ev.eventId || ev.nameZh));
    $('#btnZ2XlsxFull').onclick = () => export3SheetExcel(App, ev, false, hisCtx);
    $('#btnZ2XlsxMask').onclick = () => export3SheetExcel(App, ev, true, hisCtx);
    $('#btnZ2ExportW800').onclick = () => export800WarriorsExcel(App, ev, hisCtx);
    if ($('#z2DuvNameEn')) {
      $('#z2DuvNameEn').oninput = (e) => {
        ev.nameEn = e.target.value.trim();
        cfg.eventNameEn = ev.nameEn;
        if (hisCtx?.ev) hisCtx.ev.nameEn = ev.nameEn;
      };
    }
    if ($('#btnZ2CloudEn')) {
      $('#btnZ2CloudEn').onclick = async () => {
        const btn = $('#btnZ2CloudEn');
        const hint = $('#z2DuvNameEnHint');
        btn.disabled = true; btn.textContent = '⏳ 翻譯中…';
        if (hint) { hint.className = 'text-[10px] text-sky-600 font-bold'; hint.textContent = '🌐 正在呼叫 Google 雲端翻譯…'; }
        const res = await C.translateEventNameCloud(ev.nameZh || '', { gasUrl: App.State.gasUrl, syncMode: App.State.syncMode });
        btn.disabled = false; btn.textContent = '🌐 雲端翻譯';
        if (res && res.text) {
          ev.nameEn = res.text;
          cfg.eventNameEn = res.text;
          if (hisCtx?.ev) hisCtx.ev.nameEn = res.text;
          if ($('#z2DuvNameEn')) $('#z2DuvNameEn').value = res.text;
          redraw();
          if (hint) {
            hint.className = res.engine === 'google_cloud' ? 'text-[10px] text-emerald-700 font-bold' : 'text-[10px] text-amber-700';
            hint.textContent = res.engine === 'google_cloud'
              ? '✅ 已套用 Google 雲端翻譯（請點「💾 儲存」永久保存）'
              : (res.untranslated?.length ? `✨ 已套用本機辭典（未收錄：${res.untranslated.join('、')}）` : '✅ 已套用本機超馬大辭典翻譯');
          }
        }
      };
    }
    if ($('#btnZ2SaveNameEn')) {
      $('#btnZ2SaveNameEn').onclick = async () => {
        const val = String($('#z2DuvNameEn')?.value || '').trim();
        if (!val) return App.toast('請輸入英文活動名稱', 'warn');
        ev.nameEn = val;
        cfg.eventNameEn = val;
        if (hisCtx?.ev) hisCtx.ev.nameEn = val;
        if (isHistoryEv) {
          const cfgKey = `HIS_CERT_CFG::${ev.eventId}`;
          const rec = { configKey: cfgKey, configValue: JSON.stringify(cfg), description: `歷屆證書與DUV英文名：${ev.nameZh}`, updatedAt: C.formatDateTime() };
          const idx = (App.State.globalConfig || []).findIndex((g) => g.configKey === cfgKey);
          if (idx >= 0) App.State.globalConfig[idx] = rec;
          else App.State.globalConfig.push(rec);
          App.State._dataRev = (App.State._dataRev || 0) + 1;
          await C.TurDB.put('globalConfig', rec);
          await App.enqueueSync('saveGlobalConfig', { items: [rec] });
        } else {
          await C.TurDB.put('events', ev);
          await App.enqueueSync('saveEvent', { event: ev });
        }
        redraw();
        App.toast(`💾 已儲存 DUV 英文名稱：${val}`, 'success');
      };
    }
    if ($('#btnZ2DuvXlsx')) $('#btnZ2DuvXlsx').onclick = () => exportDuvExcel(App, ev, hisCtx);
    $('#btnZ2DuvPrev').onclick = () => { $('#z2DuvPre').textContent = buildDuvText(App, ev, '\t', hisCtx); $('#z2DuvBox').classList.remove('hidden'); };
    $('#btnZ2DuvClose').onclick = () => $('#z2DuvBox').classList.add('hidden');
    $('#btnZ2DuvTxt').onclick = () => downloadText(`${duvFilePrefix}_DUV.txt`, buildDuvText(App, ev, '\t', hisCtx));
    $('#btnZ2DuvCsv').onclick = () => downloadText(`${duvFilePrefix}_DUV.csv`, '\uFEFF' + buildDuvText(App, ev, ',', hisCtx), 'text/csv;charset=utf-8');
    if ($('#certFreeDragToggle')) {
      $('#certFreeDragToggle').onchange = (e) => {
        cfg.useFreeLayout = e.target.checked;
        syncCustomElemEditorUI();
        redraw();
      };
    }

    const syncModeBtns = () => {
      const isCust = cfg.certMode === 'custom_runner';
      $('#btnZ2CertOfficial').className = `p-3 rounded-xl border-2 text-left transition ${!isCust ? 'border-slate-900 bg-slate-900 text-white shadow' : 'border-slate-200 bg-slate-50 text-slate-700'}`;
      $('#btnZ2CertCustom').className = `p-3 rounded-xl border-2 text-left transition ${isCust ? 'border-amber-500 bg-amber-500 text-slate-950 shadow' : 'border-slate-200 bg-slate-50 text-slate-700'}`;
      redraw();
    };
    $('#btnZ2CertOfficial').onclick = () => { cfg.certMode = 'official'; syncModeBtns(); };
    $('#btnZ2CertCustom').onclick = () => { cfg.certMode = 'custom_runner'; syncModeBtns(); };
    $('#certOrientSel').onchange = (e) => { cfg.orientation = e.target.value; redraw(); };
    $('#certFontSel').onchange = (e) => {
      cfg.fontId = e.target.value;
      C.ensureCertFonts();
      redraw();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => { if ($('#z2CertCanvas')) redraw(); }).catch(() => {});
      }
    };
    $('#certLayoutSel').onchange = (e) => { cfg.layoutId = e.target.value; redraw(); };
    $('#certPaletteSel').onchange = (e) => { cfg.paletteId = e.target.value; redraw(); };
    document.querySelectorAll('[data-cert-preset]').forEach((btn) => {
      btn.onclick = () => {
        const preset = (C.CERT_SPECIAL_PRESETS || []).find((pr) => pr.id === btn.dataset.certPreset);
        if (!preset) return;
        cfg.layoutId = preset.layoutId;
        cfg.paletteId = preset.paletteId;
        cfg.fontId = preset.fontId;
        if ($('#certLayoutSel')) $('#certLayoutSel').value = preset.layoutId;
        if ($('#certPaletteSel')) $('#certPaletteSel').value = preset.paletteId;
        if ($('#certFontSel')) $('#certFontSel').value = preset.fontId;
        C.ensureCertFonts();
        document.querySelectorAll('[data-cert-preset]').forEach((b) => {
          const on = b.dataset.certPreset === preset.id;
          b.className = `px-2 py-1.5 rounded-lg border text-left transition ${on ? 'border-amber-600 bg-amber-500 text-slate-950 shadow-sm' : 'border-amber-200 bg-white hover:bg-amber-100/70 text-slate-800'}`;
        });
        redraw();
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(() => { if ($('#z2CertCanvas')) redraw(); }).catch(() => {});
        }
        App.toast(`✨ 已套用特別版證書主題「${preset.label}」（${preset.desc}）`, 'success');
      };
    });
    C.bindFastInput($('#certDirectorInput'), (e) => { cfg.raceDirectorName = e.target.value; redraw(); }, 150);
    $('#certPreviewRunner').onchange = redraw;
    if ($('#z2ChipEnabled')) {
      $('#z2ChipEnabled').onchange = (e) => {
        cfg.chipSplitsConfig.enabled = e.target.checked;
        cfg.showSplitAnalysis = e.target.checked;
        if (cfg.customBgElements?.chipSplits) cfg.customBgElements.chipSplits.visible = e.target.checked;
        const tCb = document.querySelector('.cert-toggle[data-ckey="showSplitAnalysis"]');
        if (tCb) tCb.checked = e.target.checked;
        syncCustomElemEditorUI();
        redraw();
      };
    }
    if ($('#z2ChipFormat')) $('#z2ChipFormat').onchange = (e) => { cfg.chipSplitsConfig.format = e.target.value; redraw(); };
    if ($('#z2ChipAlign')) $('#z2ChipAlign').onchange = (e) => {
      cfg.chipSplitsConfig.align = e.target.value;
      if (cfg.customBgElements?.chipSplits) cfg.customBgElements.chipSplits.align = e.target.value;
      redraw();
    };
    if ($('#z2ChipX')) $('#z2ChipX').oninput = (e) => {
      const v = Math.max(0.05, Math.min(0.95, Number(e.target.value || 50) / 100));
      cfg.chipSplitsConfig.x = v;
      if (cfg.customBgElements?.chipSplits) cfg.customBgElements.chipSplits.x = v;
      redraw();
    };
    if ($('#z2ChipY')) $('#z2ChipY').oninput = (e) => {
      const v = Math.max(0.05, Math.min(0.95, Number(e.target.value || 70) / 100));
      cfg.chipSplitsConfig.y = v;
      if (cfg.customBgElements?.chipSplits) cfg.customBgElements.chipSplits.y = v;
      redraw();
    };
    if ($('#z2ChipW')) $('#z2ChipW').oninput = (e) => {
      cfg.chipSplitsConfig.widthPct = Math.max(0.25, Math.min(0.96, Number(e.target.value || 80) / 100));
      redraw();
    };
    if ($('#z2ChipSize')) $('#z2ChipSize').oninput = (e) => {
      const v = Math.max(12, Math.min(40, Number(e.target.value || 21)));
      cfg.chipSplitsConfig.fontSize = v;
      if (cfg.customBgElements?.chipSplits) cfg.customBgElements.chipSplits.size = v;
      redraw();
    };
    if ($('#z2ChipColor')) $('#z2ChipColor').oninput = (e) => {
      cfg.chipSplitsConfig.color = e.target.value;
      if (cfg.customBgElements?.chipSplits) cfg.customBgElements.chipSplits.color = e.target.value;
      redraw();
    };
    if ($('#btnZ2ChipColorAuto')) $('#btnZ2ChipColorAuto').onclick = () => {
      cfg.chipSplitsConfig.color = '';
      redraw();
    };
    if ($('#btnZ2ChipReset')) $('#btnZ2ChipReset').onclick = () => {
      const def = C.defaultChipSplitsConfig(cfg.orientation);
      cfg.chipSplitsConfig.x = def.x;
      cfg.chipSplitsConfig.y = def.y;
      cfg.chipSplitsConfig.widthPct = def.widthPct;
      cfg.chipSplitsConfig.fontSize = def.fontSize;
      if (cfg.customBgElements?.chipSplits) {
        cfg.customBgElements.chipSplits.x = def.x;
        cfg.customBgElements.chipSplits.y = def.y;
        cfg.customBgElements.chipSplits.size = def.fontSize;
      }
      if ($('#z2ChipX')) $('#z2ChipX').value = String(Math.round(def.x * 100));
      if ($('#z2ChipY')) $('#z2ChipY').value = String(Math.round(def.y * 100));
      if ($('#z2ChipW')) $('#z2ChipW').value = String(Math.round(def.widthPct * 100));
      if ($('#z2ChipSize')) $('#z2ChipSize').value = String(Math.round(def.fontSize));
      redraw();
    };
    $$('.z2-chip-station-cb').forEach((cb) => {
      cb.onchange = () => {
        const excl = new Set(cfg.chipSplitsConfig.excludedStations || []);
        if (cb.checked) excl.delete(cb.value);
        else excl.add(cb.value);
        cfg.chipSplitsConfig.excludedStations = [...excl];
        redraw();
      };
    });

    if ($('#z2SealEnabled')) {
      $('#z2SealEnabled').onchange = (e) => {
        cfg.officialSealConfig.enabled = e.target.checked;
        if (cfg.customBgElements?.officialSeal) cfg.customBgElements.officialSeal.visible = e.target.checked;
        syncCustomElemEditorUI();
        redraw();
      };
    }
    if ($('#z2SealStyle')) $('#z2SealStyle').onchange = (e) => { cfg.officialSealConfig.styleId = e.target.value; redraw(); };
    if ($('#z2SealOrgOverride')) C.bindFastInput($('#z2SealOrgOverride'), (e) => { cfg.officialSealConfig.organizerOverride = e.target.value.trim(); redraw(); }, 150);
    if ($('#z2SealX')) $('#z2SealX').oninput = (e) => {
      const v = Math.max(0.05, Math.min(0.95, Number(e.target.value || 85) / 100));
      cfg.officialSealConfig.x = v;
      if (cfg.customBgElements?.officialSeal) cfg.customBgElements.officialSeal.x = v;
      redraw();
    };
    if ($('#z2SealY')) $('#z2SealY').oninput = (e) => {
      const v = Math.max(0.05, Math.min(0.95, Number(e.target.value || 78) / 100));
      cfg.officialSealConfig.y = v;
      if (cfg.customBgElements?.officialSeal) cfg.customBgElements.officialSeal.y = v;
      redraw();
    };
    if ($('#z2SealScale')) $('#z2SealScale').oninput = (e) => {
      cfg.officialSealConfig.scale = Math.max(0.4, Math.min(2.2, Number(e.target.value || 1)));
      redraw();
    };
    if ($('#z2SealOpacity')) $('#z2SealOpacity').oninput = (e) => {
      cfg.officialSealConfig.opacity = Math.max(0.15, Math.min(1, Number(e.target.value || 1)));
      redraw();
    };

    $$('.cert-toggle').forEach((cb) => {
      cb.onchange = () => {
        cfg[cb.dataset.ckey] = cb.checked;
        if (cb.dataset.ckey === 'showSplitAnalysis') {
          cfg.chipSplitsConfig.enabled = cb.checked;
          if ($('#z2ChipEnabled')) $('#z2ChipEnabled').checked = cb.checked;
        }
        if (cb.dataset.ckey === 'showOfficialStamp') {
          cfg.officialSealConfig.enabled = cb.checked;
          if ($('#z2SealEnabled')) $('#z2SealEnabled').checked = cb.checked;
        }
        const metas = C.CERT_CUSTOM_ELEMENTS.filter((m) => m.toggleKey === cb.dataset.ckey);
        metas.forEach((meta) => {
          if (cfg.customBgElements[meta.key]) cfg.customBgElements[meta.key].visible = cb.checked;
        });
        syncCustomElemEditorUI();
        redraw();
      };
    });
    $('#ceVisible').onchange = (e) => {
      cfg.customBgElements[selectedElemKey].visible = e.target.checked;
      const meta = C.CERT_CUSTOM_ELEMENTS.find((m) => m.key === selectedElemKey);
      if (meta && meta.toggleKey) {
        cfg[meta.toggleKey] = e.target.checked;
        const tCb = document.querySelector(`.cert-toggle[data-ckey="${meta.toggleKey}"]`);
        if (tCb) tCb.checked = e.target.checked;
      }
      syncCustomElemEditorUI();
      redraw();
    };
    $('#ceSize').oninput = (e) => {
      const v = Number(e.target.value);
      cfg.customBgElements[selectedElemKey].size = v;
      $('#ceSizeVal').textContent = `${Math.round(v)}px`;
      redraw();
    };
    $('#ceColor').oninput = (e) => {
      cfg.customBgElements[selectedElemKey].color = e.target.value;
      redraw();
    };
    $('#ceAlign').onchange = (e) => {
      cfg.customBgElements[selectedElemKey].align = e.target.value;
      redraw();
    };
    $('#ceX').oninput = (e) => {
      cfg.customBgElements[selectedElemKey].x = Math.max(0.02, Math.min(0.98, Number(e.target.value || 50) / 100));
      redraw();
    };
    $('#ceY').oninput = (e) => {
      cfg.customBgElements[selectedElemKey].y = Math.max(0.02, Math.min(0.98, Number(e.target.value || 50) / 100));
      redraw();
    };
    $('#btnCeCenterX').onclick = () => {
      cfg.customBgElements[selectedElemKey].x = 0.5;
      syncCustomElemEditorUI();
      redraw();
    };
    $('#btnCeApplyColorAll').onclick = () => {
      const clr = cfg.customBgElements[selectedElemKey].color || '#ffffff';
      C.CERT_CUSTOM_ELEMENTS.forEach((m) => { if (!m.isLogo) cfg.customBgElements[m.key].color = clr; });
      redraw();
      App.toast(`🎨 已將全部文字欄位套用顏色 ${clr}`, 'info');
    };
    $('#btnCeResetAll').onclick = () => {
      cfg.customBgElements = C.defaultCustomBgElements(cfg.orientation);
      syncCustomElemEditorUI();
      redraw();
      App.toast('↩️ 已恢復 10 欄預設排版與字級', 'info');
    };
    $('#btnCertClearBg').onclick = () => {
      cfg.customBgDataUrl = '';
      cfg.useFreeLayout = false;
      cfg.customBgOverlayOpacity = 0;
      cfg.customBgTextShadow = true;
      z2CustomBgImg = null;
      z2CustomBgSrc = '';
      if ($('#certFreeDragToggle')) $('#certFreeDragToggle').checked = false;
      if ($('#certCustomBgFile')) $('#certCustomBgFile').value = '';
      if ($('#certCustomBgUrl')) $('#certCustomBgUrl').value = '';
      markCertBgUnsaved(true);
      syncCustomElemEditorUI();
      redraw();
      App.toast('🔄 已清除自訂底圖，恢復內建 6 底圖樣式（記得點「儲存設定」）', 'info');
    };
    const handleCustomBgFile = (f) => {
      if (!f) return;
      if (!/^image\//i.test(f.type || '')) {
        return App.toast('請上傳圖片檔案（JPG / PNG / WebP）', 'warn');
      }
      const hadBg = Boolean(cfg.customBgDataUrl);
      const r = new FileReader();
      r.onload = async () => {
        const compressed = await C.compressCustomBgImage(r.result, 1280, 42000);
        cfg.customBgDataUrl = compressed;
        if (!hadBg) cfg.customBgFit = 'stretch';
        loadCustomBgSrc(compressed, { isNewUpload: true });
        App.toast(`🖼️ 已載入官方客製底圖（${Math.max(1, Math.round(compressed.length / 1024))} KB），可拖曳欄位排版後點「💾 儲存設定」！`, 'success');
      };
      r.readAsDataURL(f);
    };
    $('#btnCertApplyBgUrl').onclick = () => {
      const url = ($('#certCustomBgUrl')?.value || '').trim();
      if (!/^https?:\/\/.+/i.test(url)) return App.toast('請輸入 http:// 或 https:// 開頭之底圖網址', 'warn');
      const hadBg = Boolean(cfg.customBgDataUrl);
      cfg.customBgDataUrl = url;
      if (!hadBg) cfg.customBgFit = 'stretch';
      loadCustomBgSrc(url, { isNewUpload: true });
      App.toast('🖼️ 已載入外部自訂底圖，可直接點選畫布欄位拖曳！', 'success');
    };
    $('#certCustomBgFile').onchange = (e) => {
      handleCustomBgFile(e.target.files?.[0]);
      e.target.value = '';
    };
    const bgDropZone = $('#certBgDropZone');
    if (bgDropZone) {
      bgDropZone.ondragover = (e) => {
        e.preventDefault();
        bgDropZone.classList.add('border-indigo-600', 'bg-indigo-50');
      };
      bgDropZone.ondragleave = () => {
        bgDropZone.classList.remove('border-indigo-600', 'bg-indigo-50');
      };
      bgDropZone.ondrop = (e) => {
        e.preventDefault();
        bgDropZone.classList.remove('border-indigo-600', 'bg-indigo-50');
        handleCustomBgFile(e.dataTransfer?.files?.[0]);
      };
    }
    if ($('#certBgFitSel')) {
      $('#certBgFitSel').onchange = (e) => {
        cfg.customBgFit = e.target.value;
        markCertBgUnsaved(true);
        redraw();
      };
    }
    if ($('#certBgOverlayRange')) {
      $('#certBgOverlayRange').oninput = (e) => {
        const pct = Math.max(0, Math.min(55, Number(e.target.value || 0)));
        cfg.customBgOverlayOpacity = Number((pct / 100).toFixed(2));
        if ($('#certBgOverlayVal')) $('#certBgOverlayVal').textContent = `${pct}%`;
        markCertBgUnsaved(true);
        redraw();
      };
    }
    if ($('#certBgTextShadowCb')) {
      $('#certBgTextShadowCb').onchange = (e) => {
        cfg.customBgTextShadow = e.target.checked;
        markCertBgUnsaved(true);
        redraw();
      };
    }
    if ($('#btnCertThemeLightBg')) {
      $('#btnCertThemeLightBg').onclick = () => {
        cfg.customBgTextShadow = false;
        cfg.customBgOverlayOpacity = 0;
        const accentKeys = new Set(['eventName', 'primaryResult', 'category']);
        C.CERT_CUSTOM_ELEMENTS.forEach((m) => {
          if (!cfg.customBgElements[m.key]) return;
          if (m.isLogo) {
            cfg.customBgElements[m.key].color = '#0f172a';
          } else if (accentKeys.has(m.key)) {
            cfg.customBgElements[m.key].color = '#1e3a8a';
          } else {
            cfg.customBgElements[m.key].color = '#0f172a';
          }
        });
        if (cfg.chipSplitsConfig) cfg.chipSplitsConfig.color = '#0f172a';
        markCertBgUnsaved(true);
        syncCustomElemEditorUI();
        redraw();
        App.toast('☀️ 已套用「淺底深字」主題（深藍黑字＋關閉陰影）', 'info');
      };
    }
    if ($('#btnCertThemeDarkBg')) {
      $('#btnCertThemeDarkBg').onclick = () => {
        cfg.customBgTextShadow = true;
        const goldKeys = new Set(['eventName', 'primaryResult', 'overallRank', 'catRank']);
        C.CERT_CUSTOM_ELEMENTS.forEach((m) => {
          if (!cfg.customBgElements[m.key]) return;
          if (m.isLogo) {
            cfg.customBgElements[m.key].color = '#f59e0b';
          } else if (goldKeys.has(m.key)) {
            cfg.customBgElements[m.key].color = '#fde047';
          } else {
            cfg.customBgElements[m.key].color = '#ffffff';
          }
        });
        if (cfg.chipSplitsConfig) cfg.chipSplitsConfig.color = '#ffffff';
        markCertBgUnsaved(true);
        syncCustomElemEditorUI();
        redraw();
        App.toast('🌙 已套用「深底白金字」主題（白金配色＋立體陰影）', 'info');
      };
    }
    if ($('#btnCertDownloadBg')) {
      $('#btnCertDownloadBg').onclick = () => {
        const tmp = document.createElement('canvas');
        const orientLabel = cfg.orientation === 'portrait' ? '直式' : '橫式';
        const baseNm = safeExportFileName(ev.nameZh || ev.eventId);
        try {
          C.renderCertificateBackgroundOnlyCanvas(tmp, cfg, { customBgImg: z2CustomBgImg });
          const dataUrl = tmp.toDataURL('image/png');
          const a = document.createElement('a');
          a.href = dataUrl;
          a.download = `${baseNm}_${z2CustomBgImg ? '官方證書自訂底圖' : `官方證書內建底圖_${orientLabel}`}.png`;
          a.click();
          App.toast(`⬇️ 已下載高解析證書純底圖（${tmp.width}×${tmp.height} px）`, 'success');
        } catch (err) {
          if (/^https?:\/\//i.test(cfg.customBgDataUrl || '')) {
            window.open(cfg.customBgDataUrl, '_blank', 'noopener,noreferrer');
            App.toast('外部底圖受跨網域限制，已改開原圖分頁供右鍵另存', 'info');
          } else {
            App.toast('下載底圖失敗，請改用本機上傳底圖後再試', 'error');
          }
        }
      };
    }

    // 自訂底圖畫布直接點選任一欄位＋獨立拖曳（含水平中線 50% 磁吸）
    const cv = $('#z2CertCanvas');
    let dragElemKey = '';
    let grabOffsetX = 0;
    let grabOffsetY = 0;
    cv.onpointerdown = (e) => {
      if (!isFreeDragActive()) return;
      const rect = cv.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (cv.width / rect.width);
      const py = (e.clientY - rect.top) * (cv.height / rect.height);
      const boxes = cv._customHitBoxes || [];
      let hit = null;
      for (let i = boxes.length - 1; i >= 0; i--) {
        const b = boxes[i];
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          hit = b;
          break;
        }
      }
      if (hit) {
        selectedElemKey = hit.key;
        dragElemKey = hit.key;
        const cur = cfg.customBgElements[hit.key];
        grabOffsetX = (px / cv.width) - Number(cur.x);
        grabOffsetY = (py / cv.height) - Number(cur.y);
        cv.setPointerCapture?.(e.pointerId);
        syncCustomElemEditorUI();
        redraw();
      }
    };
    cv.onpointerup = () => { dragElemKey = ''; };
    cv.onpointercancel = () => { dragElemKey = ''; };
    cv.onpointermove = (e) => {
      if (!dragElemKey || !isFreeDragActive()) return;
      const rect = cv.getBoundingClientRect();
      let nx = (e.clientX - rect.left) / rect.width - grabOffsetX;
      let ny = (e.clientY - rect.top) / rect.height - grabOffsetY;
      nx = Math.max(0.02, Math.min(0.98, nx));
      ny = Math.max(0.02, Math.min(0.98, ny));
      if (Math.abs(nx - 0.5) < 0.012) nx = 0.5;
      cfg.customBgElements[dragElemKey].x = Number(nx.toFixed(4));
      cfg.customBgElements[dragElemKey].y = Number(ny.toFixed(4));
      if (dragElemKey === 'chipSplits') {
        cfg.chipSplitsConfig.x = Number(nx.toFixed(4));
        cfg.chipSplitsConfig.y = Number(ny.toFixed(4));
        if ($('#z2ChipX')) $('#z2ChipX').value = String(Math.round(nx * 100));
        if ($('#z2ChipY')) $('#z2ChipY').value = String(Math.round(ny * 100));
      } else if (dragElemKey === 'officialSeal') {
        cfg.officialSealConfig.x = Number(nx.toFixed(4));
        cfg.officialSealConfig.y = Number(ny.toFixed(4));
        if ($('#z2SealX')) $('#z2SealX').value = String(Math.round(nx * 100));
        if ($('#z2SealY')) $('#z2SealY').value = String(Math.round(ny * 100));
      }
      if ($('#ceX')) $('#ceX').value = String(Math.round(nx * 100));
      if ($('#ceY')) $('#ceY').value = String(Math.round(ny * 100));
      redraw();
    };

    $('#btnZ2SaveCertCfg').onclick = async () => {
      const cfgJson = JSON.stringify(cfg);
      if (isHistoryEv) {
        const cfgKey = `HIS_CERT_CFG::${ev.eventId}`;
        const rec = {
          configKey: cfgKey,
          configValue: cfgJson,
          description: `歷屆活動專屬證書設定：${ev.nameZh}`,
          updatedAt: C.formatDateTime()
        };
        ev.certConfigJson = cfgJson;
        App.State.globalConfig = (App.State.globalConfig || []).filter((g) => g.configKey !== cfgKey);
        App.State.globalConfig.push(rec);
        App.State._dataRev = (App.State._dataRev || 0) + 1;
        await C.TurDB.put('globalConfig', rec);
        await App.enqueueSync('saveGlobalConfig', { items: [rec] });
        markCertBgUnsaved(false);
        App.toast('✅ 歷屆活動專屬證書版型與自訂底圖已儲存並同步前台「歷年成績 → 完賽證書」！', 'success');
      } else {
        ev.certConfigJson = cfgJson;
        App.State._dataRev = (App.State._dataRev || 0) + 1;
        await C.TurDB.put('events', ev);
        await App.enqueueSync('saveEvent', { event: ev });
        markCertBgUnsaved(false);
        App.toast('✅ 證書設定（模式 / 6樣式 / 6底圖 / 6字型 / 自訂底圖套印）已儲存並同步前台！', 'success');
      }
    };

    const certFileBase = safeExportFileName(ev.nameZh || ev.eventId);
    if ($('#btnZ2SamplePng')) {
      $('#btnZ2SamplePng').onclick = () => {
        const { row: sampleRow, isDemo } = getPreviewTargetRow();
        const tmp = document.createElement('canvas');
        try {
          C.renderCertificateCanvas(tmp, sampleRow, cfg, {
            certMode: cfg.certMode || 'official',
            customBgImg: z2CustomBgImg,
            showPhotoPlaceholder: cfg.certMode === 'custom_runner',
            quote: '突破極限，感謝每一站熱情的志工！'
          });
          const a = document.createElement('a');
          a.href = tmp.toDataURL('image/png');
          a.download = `${certFileBase}_${isDemo ? '示範樣張' : safeExportFileName(sampleRow.participant?.name || '樣張')}_完賽證書.png`;
          a.click();
          App.toast(`🖼️ 已下載預覽樣張 (.png)${isDemo ? '（示範選手資料）' : ''}`, 'success');
        } catch (err) {
          App.toast('⚠️ 下載樣張失敗（外部底圖可能受跨網域限制），請改用本機上傳底圖後再試', 'error');
        }
      };
    }
    $('#btnZ2BatchZip').onclick = async () => {
      if (!certRows.length) return App.toast('🔒 本活動無符合「已結案完賽有成績」之選手，無法批次匯出證書', 'warn');
      const btn = $('#btnZ2BatchZip');
      if (btn?.disabled) return;
      const origTxt = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = '⏳ 載入套件中…'; }
      const tmp = document.createElement('canvas');
      try {
        if (!global.JSZip) { App.toast('⏳ 正在載入壓縮套件...', 'info'); await C.ensureExternalLib('jszip'); }
        if (!global.JSZip) return App.toast('JSZip 未載入', 'error');
        const zip = new global.JSZip();
        const usedNames = new Set();
        // 依分組建立資料夾，各組內檔名按名次自動補零排序（例如 01_100K組/01_A001_王小明.jpg）
        const catGroupList = [];
        const catGroupMap = new Map();
        certRows.forEach((r) => {
          const meta = getCertCatMeta(r);
          if (!catGroupMap.has(meta.key)) {
            const grp = { key: meta.key, name: meta.name, rows: [] };
            catGroupMap.set(meta.key, grp);
            catGroupList.push(grp);
          }
          catGroupMap.get(meta.key).rows.push(r);
        });
        const catPad = Math.max(2, String(catGroupList.length).length);
        let processed = 0;
        for (let gIdx = 0; gIdx < catGroupList.length; gIdx++) {
          const grp = catGroupList[gIdx];
          const folderName = `${String(gIdx + 1).padStart(catPad, '0')}_${safeExportFileName(grp.name || '未分類')}`;
          const maxRankInGrp = grp.rows.reduce((mx, r) => {
            const n = r.isUnranked ? 0 : parseCertRankNum(r.catRank);
            return (n < Infinity && n > mx) ? n : mx;
          }, grp.rows.length);
          const rankPad = Math.max(2, String(maxRankInGrp).length);
          let unrankedSeq = 0;
          for (let j = 0; j < grp.rows.length; j++) {
            const r = grp.rows[j];
            if (btn && processed % 5 === 0) {
              btn.textContent = `⏳ 產生證書 ${processed + 1}/${certRows.length}…`;
              await new Promise((res) => setTimeout(res, 0));
            }
            C.renderCertificateCanvas(tmp, r, cfg, { certMode: 'official', customBgImg: z2CustomBgImg });
            // 改用高品質 JPEG（0.93），較 PNG 節省約 75% RAM 避免大場次 OOM 當機
            const b64 = tmp.toDataURL('image/jpeg', 0.93).split(',')[1];
            const catRankNum = r.isUnranked ? Infinity : parseCertRankNum(r.catRank);
            let rankPrefix = '';
            if (catRankNum < Infinity) {
              rankPrefix = String(catRankNum).padStart(rankPad, '0');
            } else {
              unrankedSeq++;
              rankPrefix = `${r.isUnranked ? '降組不計' : '未計名次'}_${String(unrankedSeq).padStart(rankPad, '0')}`;
            }
            const baseName = `${rankPrefix}_${safeExportFileName(r.participant.bibNumber || 'FIN')}_${safeExportFileName(r.participant.name || 'Runner')}`;
            let fname = `${folderName}/${baseName}.jpg`;
            if (usedNames.has(fname)) fname = `${folderName}/${baseName}_${j + 1}.jpg`;
            usedNames.add(fname);
            zip.file(fname, b64, { base64: true });
            processed++;
          }
        }
        if (btn) btn.textContent = '⏳ 打包 ZIP 中…';
        const blob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(`${certFileBase}_官方完賽證書.zip`, blob);
        App.toast(`📦 離線批次匯出完成！已依分組名次排序（共 ${catGroupList.length} 組、${certRows.length} 張，.zip）`, 'success');
      } catch (err) {
        App.toast('⚠️ 批次匯出 ZIP 失敗（自訂底圖可能受跨網域 CORS 限制或記憶體不足），請改用本機上傳底圖後再試', 'error');
      } finally {
        tmp.width = 0; tmp.height = 0;
        if (btn) { btn.disabled = false; btn.textContent = origTxt; }
      }
    };

    $('#btnZ2BatchPdf').onclick = async () => {
      if (!certRows.length) return App.toast('🔒 本活動無符合「已結案完賽有成績」之選手，無法匯出證書 PDF', 'warn');
      const btn = $('#btnZ2BatchPdf');
      if (btn?.disabled) return;
      const origTxt = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = '⏳ 載入套件中…'; }
      const tmp = document.createElement('canvas');
      try {
        if (!global.jspdf?.jsPDF) { App.toast('⏳ 正在載入 PDF 套件...', 'info'); await C.ensureExternalLib('jspdf'); }
        if (!global.jspdf?.jsPDF) return App.toast('jsPDF 未載入', 'error');
        const orient = cfg.orientation === 'portrait' ? 'portrait' : 'landscape';
        const pdf = new global.jspdf.jsPDF({ orientation: orient, unit: 'mm', format: 'a4' });
        const pw = orient === 'portrait' ? 210 : 297;
        const ph = orient === 'portrait' ? 297 : 210;
        for (let i = 0; i < certRows.length; i++) {
          const r = certRows[i];
          if (btn && i % 5 === 0) {
            btn.textContent = `⏳ 產生 PDF ${i + 1}/${certRows.length}…`;
            await new Promise((res) => setTimeout(res, 0));
          }
          if (i > 0) pdf.addPage();
          C.renderCertificateCanvas(tmp, r, cfg, { certMode: 'official', customBgImg: z2CustomBgImg });
          pdf.addImage(tmp.toDataURL('image/jpeg', 0.90), 'JPEG', 0, 0, pw, ph);
        }
        pdf.save(`${certFileBase}_全組完賽證書.pdf`);
        App.toast(`📄 已依分組名次排序匯出多頁合併版完賽 PDF（${certRows.length} 頁）`, 'success');
      } catch (err) {
        App.toast('⚠️ 批次匯出 PDF 失敗（自訂底圖可能受跨網域 CORS 限制或記憶體不足），請改用本機上傳底圖後再試', 'error');
      } finally {
        tmp.width = 0; tmp.height = 0;
        if (btn) { btn.disabled = false; btn.textContent = origTxt; }
      }
    };
  }

  /* --------------------------------------------------------------------------
   * 專區 3：👥 最高管理員與承辦人帳號管制專區 (Super Admin ONLY)
   * -------------------------------------------------------------------------- */
  function renderZone3(App) {
    const box = $('#view-zone3');
    const curUser = App.State.currentUser;
    if (curUser?.role !== 'super_admin') {
      box.innerHTML = '<div class="bg-rose-50 text-rose-700 p-6 rounded-xl font-bold text-center">⛔ 權限不足：僅限管理員存取。</div>';
      return;
    }

    const tab = ['super_admin', 'organizer', 'operator', 'member'].includes(App.State.z3Tab) ? App.State.z3Tab : 'organizer';
    App.State.z3Tab = tab;

    const superList = App.State.users.filter((x) => x.role === 'super_admin');
    const orgList = App.State.users.filter((x) => x.role === 'organizer');
    const opList = App.State.users.filter((x) => x.role === 'operator');
    const memberList = Array.isArray(App.State.members) ? App.State.members : [];
    const evNameMap = new Map(App.State.events.map((e) => [e.eventId, e.nameZh]));
    const stNameByEvCode = new Map();
    App.State.stations.forEach((s) => {
      stNameByEvCode.set(`${s.eventId}::${String(s.stationCode || '').toUpperCase()}`, s.name || s.stationCode);
    });
    const getStLabel = (evId, code) => {
      const c = String(code || 'ALL').toUpperCase();
      if (c === 'WRITER') return 'WRITER（發卡寫入站）';
      if (c === 'ALL') return 'ALL';
      const nm = stNameByEvCode.get(`${evId}::${c}`);
      return nm ? `${c}（${nm}）` : c;
    };

    const flt = App.State.z3Filter || { q: '', eventId: 'all', station: 'all', status: 'all' };
    App.State.z3Filter = flt;

    const tabMeta = {
      super_admin: { label: '管理員', addTitle: '➕ 新增管理員', list: superList, activeCls: 'bg-rose-600 text-white shadow' },
      organizer: { label: '承辦人', addTitle: '➕ 新增承辦人', list: orgList, activeCls: 'bg-amber-500 text-slate-950 shadow' },
      operator: { label: '作業員', addTitle: '➕ 新增作業員', list: opList, activeCls: 'bg-sky-600 text-white shadow' },
      member: { label: '會員', addTitle: '✏️ 查看／修改跑者會員資料', list: memberList, activeCls: 'bg-emerald-600 text-white shadow' }
    };
    const activeList = tabMeta[tab].list;
    const allOpStations = [...new Set(opList.map((x) => x.allowedStation || 'ALL'))].sort();

    if (tab === 'member') {
      renderZone3MembersView(App, box, { tabMeta, superList, orgList, opList, memberList });
      return;
    }

    const buildOpStationOpts = (evId, selCode = '') => {
      const targetSts = App.State.stations
        .filter((s) => s.eventId === evId)
        .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));
      const opts = [
        `<option value="WRITER" ${selCode === 'WRITER' ? 'selected' : ''}>WRITER（發卡寫入站）</option>`,
        ...targetSts.map((s) => `<option value="${C.escapeHtml(s.stationCode)}" ${selCode === s.stationCode ? 'selected' : ''}>${C.escapeHtml(s.stationCode)}（${C.escapeHtml(s.name)}）</option>`)
      ];
      if (!targetSts.length) {
        ['CHECKIN', 'CP1', 'CP2', 'FINISH', 'LAP'].forEach((c) => {
          opts.push(`<option value="${c}" ${selCode === c ? 'selected' : ''}>${c}</option>`);
        });
      }
      if (selCode && selCode !== 'WRITER' && !targetSts.some((s) => s.stationCode === selCode)) {
        opts.push(`<option value="${C.escapeHtml(selCode)}" selected>${C.escapeHtml(selCode)}</option>`);
      }
      return opts.join('');
    };

    const firstEvId = App.State.events[0]?.eventId || 'ALL';

    box.innerHTML = `
      <div class="bg-white p-2.5 sm:p-4 rounded-2xl border shadow-sm space-y-3 text-xs">
        <!-- 依權限由高至低排列之四格單行分頁（360px 整排完整顯示免滑動） -->
        <div class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100">
          ${['super_admin', 'organizer', 'operator', 'member'].map((k) => `
            <button type="button" data-z3-tab="${k}" class="py-1.5 px-1 sm:px-2.5 rounded-lg font-black text-[11px] sm:text-xs transition flex items-center justify-center gap-1 whitespace-nowrap min-w-0 ${tab === k ? tabMeta[k].activeCls : 'text-slate-600 hover:bg-white'}">
              <span class="truncate">${tabMeta[k].label}</span>
              <span class="px-1 py-0.5 rounded-full text-[10px] mono shrink-0 ${tab === k ? 'bg-black/15' : 'bg-slate-200 text-slate-700'}">${tabMeta[k].list.length}</span>
            </button>
          `).join('')}
        </div>

        <!-- 樹狀權責歸屬總覽（預設收合） -->
        <details class="rounded-xl border border-indigo-200 bg-indigo-50/50 overflow-hidden">
          <summary class="px-3.5 py-2 cursor-pointer font-black text-indigo-950 flex items-center justify-between">
            <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-indigo-500">▶</span><span>🌳 樹狀權責歸屬檢視</span></span>
            <span class="text-[11px] font-bold text-indigo-700">展開</span>
          </summary>
          <div class="px-4 pb-3 pt-2 border-t border-indigo-200 bg-white space-y-2.5 text-[11px]">
            <div class="font-black text-rose-800">🛡️ 管理員（${superList.map((x) => `${C.escapeHtml(x.displayName)} [${C.escapeHtml(x.username)}]`).join('、') || '無'}）</div>
            <div class="pl-4 border-l-2 border-indigo-300 space-y-2">
              ${orgList.map((org) => {
                const orgEvs = App.State.events.filter((e) => e.ownerUsername === org.username);
                const orgOps = opList.filter((op) => op.parentOrganizer === org.username || orgEvs.some((e) => e.eventId === op.allowedEventId));
                return `
                  <div class="p-2 rounded-lg bg-slate-50 border">
                    <div class="font-black text-amber-900">├── 👤 承辦人：${C.escapeHtml(org.displayName)} <span class="mono text-slate-500">(${C.escapeHtml(org.username)})</span> · ${orgEvs.length} 場活動 / ${orgOps.length} 位作業員</div>
                    <div class="pl-5 mt-1 space-y-1">
                      ${orgEvs.map((ev) => {
                        const evOps = opList.filter((op) => op.allowedEventId === ev.eventId || (op.allowedEventId === 'ALL' && (!op.parentOrganizer || op.parentOrganizer === org.username)));
                        return `<div>└─ 🏁 <b>${C.escapeHtml(ev.nameZh)}</b>：${evOps.map((op) => `<span class="inline-block px-1.5 py-0.5 mr-1 rounded bg-sky-100 text-sky-900 mono">${C.escapeHtml(op.allowedStation)}:${C.escapeHtml(op.username)}</span>`).join('') || '<span class="text-slate-400">尚無指派作業員</span>'}</div>`;
                      }).join('') || '<div class="text-slate-400">└─ 尚無名下活動</div>'}
                    </div>
                  </div>`;
              }).join('') || '<div class="text-slate-400">尚無承辦人</div>'}
            </div>
          </div>
        </details>
        <span id="z3UsersCount" class="hidden">${activeList.length} 筆</span>

        <!-- 新增 / 修訂表單 -->
        <form id="z3NewUserForm" autocomplete="off" class="p-3 rounded-xl bg-slate-50 border space-y-2">
          <div class="flex items-center justify-between">
            <div id="z3FormTitle" class="font-black text-slate-900">${tabMeta[tab].addTitle}</div>
            <button type="button" id="btnZ3CancelEdit" class="hidden px-2 py-0.5 rounded bg-white border text-slate-600 font-bold">✕ 取消修改</button>
          </div>
          <input type="hidden" id="z3EditOrigUser" value="" />
          ${tab === 'operator' ? `
            <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <input id="z3User" required value="${C.escapeHtml(C.getNextOperatorUsername(App.State.users))}" placeholder="自動編號 (op001)" class="px-2.5 py-1.5 border rounded-lg bg-white mono" />
              <input id="z3Pass" required type="text" autocomplete="off" value="1234" placeholder="預設 1234，需要再改" class="px-2.5 py-1.5 border rounded-lg bg-white mono" />
              <input id="z3Name" required placeholder="名稱" class="px-2.5 py-1.5 border rounded-lg bg-white" />
              <select id="z3Event" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
                ${App.State.events.map((e) => `<option value="${e.eventId}">${C.escapeHtml(e.nameZh)} (${C.escapeHtml(e.ownerUsername || '-')})</option>`).join('')}
                <option value="ALL">ALL（全平台）</option>
              </select>
              <select id="z3Station" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
                ${buildOpStationOpts(firstEvId)}
              </select>
              <button type="submit" id="btnZ3Submit" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-black">+ 新增作業員</button>
            </div>
          ` : `
            <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <input id="z3User" required placeholder="帳號" class="px-2.5 py-1.5 border rounded-lg bg-white mono" />
              <input id="z3Pass" required type="text" autocomplete="off" placeholder="密碼" class="px-2.5 py-1.5 border rounded-lg bg-white mono" />
              <input id="z3Name" required placeholder="姓名 / 單位名稱" class="px-2.5 py-1.5 border rounded-lg bg-white" />
              <input id="z3Email" type="email" placeholder="聯絡信箱（接收賽道棄賽與降組通報，選填）" class="px-2.5 py-1.5 border rounded-lg bg-white" />
              <select id="z3Role" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
                <option value="super_admin" ${tab === 'super_admin' ? 'selected' : ''}>🛡️ 管理員</option>
                <option value="organizer" ${tab === 'organizer' ? 'selected' : ''}>👤 承辦人</option>
              </select>
              <button type="submit" id="btnZ3Submit" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-black">+ 新增帳號</button>
            </div>
          `}
        </form>

        <!-- 篩選列 -->
        <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 bg-slate-50/70 p-2 rounded-xl border">
          <input id="z3Search" type="text" value="${C.escapeHtml(flt.q)}" placeholder="🔎 搜尋帳號 / 名稱" class="col-span-2 sm:flex-1 w-full px-2.5 py-1.5 border rounded-lg bg-white text-xs" />
          ${tab === 'operator' ? `
            <select id="z3EventFilter" class="px-2 py-1.5 border rounded-lg bg-white font-bold text-xs w-full sm:w-auto sm:max-w-[180px]">
              <option value="all" ${flt.eventId === 'all' ? 'selected' : ''}>全部場次</option>
              ${App.State.events.map((e) => `<option value="${e.eventId}" ${flt.eventId === e.eventId ? 'selected' : ''}>${C.escapeHtml(e.nameZh)}</option>`).join('')}
            </select>
            <select id="z3StationFilter" class="px-2 py-1.5 border rounded-lg bg-white font-bold text-xs w-full sm:w-auto">
              <option value="all" ${flt.station === 'all' ? 'selected' : ''}>全部站點</option>
              ${allOpStations.map((st) => `<option value="${C.escapeHtml(st)}" ${flt.station === st ? 'selected' : ''}>${C.escapeHtml(st)}</option>`).join('')}
            </select>
          ` : ''}
          <select id="z3StatusFilter" class="px-2 py-1.5 border rounded-lg bg-white font-bold text-xs w-full sm:w-auto">
            <option value="all" ${flt.status === 'all' ? 'selected' : ''}>全部狀態</option>
            <option value="1" ${flt.status === '1' ? 'selected' : ''}>啟用中</option>
            <option value="0" ${flt.status === '0' ? 'selected' : ''}>已停用</option>
          </select>
          <button type="button" id="btnZ3ResetFilter" class="px-2.5 py-1.5 rounded-lg bg-white border hover:bg-slate-100 font-bold text-slate-600 text-xs w-full sm:w-auto">↺ 重設</button>
        </div>

        <!-- 清冊表格（固定 4 欄整頁顯示、免左右滑動） -->
        <div class="border rounded-xl overflow-hidden bg-white">
          <table class="w-full text-left table-fixed">
            <thead class="bg-slate-100 text-[11px] text-slate-700">
              ${tab === 'operator' ? `
                <tr>
                  <th class="px-1.5 sm:px-2 py-2 whitespace-nowrap">帳號／名稱</th>
                  <th class="px-1.5 sm:px-2 py-2 w-[32%] whitespace-nowrap">場次／站點</th>
                  <th class="px-1 py-2 w-[46px] sm:w-[60px] text-center whitespace-nowrap">狀態</th>
                  <th class="px-1 py-2 w-[58px] sm:w-[74px] text-center whitespace-nowrap">操作</th>
                </tr>
              ` : `
                <tr>
                  <th class="px-1.5 sm:px-2 py-2 whitespace-nowrap">帳號／名稱</th>
                  <th class="px-1 py-2 w-[52px] sm:w-[72px] text-center whitespace-nowrap">活動</th>
                  <th class="px-1 py-2 w-[46px] sm:w-[60px] text-center whitespace-nowrap">狀態</th>
                  <th class="px-1 py-2 w-[58px] sm:w-[74px] text-center whitespace-nowrap">操作</th>
                </tr>
              `}
            </thead>
            <tbody id="z3UsersTbody" class="divide-y"></tbody>
          </table>
        </div>
      </div>`;

    $$('[data-z3-tab]').forEach((b) => {
      b.onclick = () => {
        App.State.z3Tab = b.dataset.z3Tab;
        renderZone3(App);
      };
    });

    if ($('#z3Event')) {
      $('#z3Event').onchange = () => {
        if ($('#z3Station')) $('#z3Station').innerHTML = buildOpStationOpts($('#z3Event').value);
      };
    }

    const resetForm = () => {
      $('#z3EditOrigUser').value = '';
      $('#z3User').value = tab === 'operator' ? C.getNextOperatorUsername(App.State.users) : '';
      $('#z3User').disabled = false;
      $('#z3Pass').value = '';
      $('#z3Name').value = '';
      if ($('#z3Email')) $('#z3Email').value = '';
      if ($('#z3Role')) { $('#z3Role').value = tab; $('#z3Role').disabled = false; }
      if ($('#z3Event')) {
        $('#z3Event').value = firstEvId;
        if ($('#z3Station')) $('#z3Station').innerHTML = buildOpStationOpts(firstEvId);
      }
      $('#z3FormTitle').textContent = tabMeta[tab].addTitle;
      $('#btnZ3Submit').textContent = tab === 'operator' ? '+ 新增作業員' : '+ 新增帳號';
      $('#btnZ3Submit').className = 'px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-black';
      $('#btnZ3CancelEdit').classList.add('hidden');
    };
    $('#btnZ3CancelEdit').onclick = resetForm;

    const renderZ3Rows = () => {
      const q = String(flt.q || '').trim().toUpperCase();
      const filtered = activeList.filter((u) => {
        if (tab === 'operator') {
          if (flt.eventId !== 'all' && String(u.allowedEventId || 'ALL') !== flt.eventId) return false;
          if (flt.station !== 'all' && String(u.allowedStation || 'ALL') !== flt.station) return false;
        }
        if (flt.status !== 'all' && String(C.isUserEnabled(u) ? 1 : 0) !== flt.status) return false;
        if (!q) return true;
        const evNm = evNameMap.get(u.allowedEventId) || '';
        const stLbl = getStLabel(u.allowedEventId, u.allowedStation);
        return `${u.username} ${u.passwordHash || ''} ${u.displayName || ''} ${u.email || ''} ${u.parentOrganizer || ''} ${u.allowedEventId || ''} ${evNm} ${u.allowedStation || ''} ${stLbl}`.toUpperCase().includes(q);
      });

      const cntEl = $('#z3UsersCount');
      if (cntEl) cntEl.textContent = `${filtered.length} / ${activeList.length} 筆`;

      if (tab === 'operator') {
        $('#z3UsersTbody').innerHTML = filtered.map((u) => {
          const evId = u.allowedEventId || 'ALL';
          const evLabel = evId === 'ALL' ? 'ALL' : (evNameMap.get(evId) || evId);
          return `
            <tr class="hover:bg-slate-50 align-middle">
              <td class="px-2 py-2 min-w-0">
                <div class="flex flex-wrap items-center gap-1">
                  <span class="mono font-black text-slate-900 text-xs">${C.escapeHtml(u.username)}</span>
                  <span class="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-950 mono font-bold text-[10px] select-all">${C.escapeHtml(u.passwordHash || '-')}</span>
                </div>
                <div class="text-[11px] text-slate-600 truncate mt-0.5">${C.escapeHtml(u.displayName)}${u.parentOrganizer ? ` · <span class="mono text-slate-500">${C.escapeHtml(u.parentOrganizer)}</span>` : ''}</div>
              </td>
              <td class="px-2 py-2 min-w-0">
                <span class="inline-block px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px] max-w-full truncate">${C.escapeHtml(getStLabel(evId, u.allowedStation))}</span>
                <div class="text-[11px] text-slate-700 font-semibold truncate mt-0.5">${C.escapeHtml(evLabel)}</div>
              </td>
              <td class="px-1 py-2 text-center">
                <button data-z3-toggle="${C.escapeHtml(u.username)}" class="px-1.5 py-0.5 rounded font-bold text-[11px] whitespace-nowrap ${C.isUserEnabled(u) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'}">${C.isUserEnabled(u) ? '啟用' : '停用'}</button>
              </td>
              <td class="px-1 py-2 text-center">
                <div class="inline-flex items-center gap-1">
                  <button type="button" data-z3-edit="${C.escapeHtml(u.username)}" title="修改" class="px-1.5 py-1 rounded bg-sky-50 border border-sky-300 text-sky-900 hover:bg-sky-100 font-bold text-[11px]">✏️</button>
                  <button type="button" data-z3-del="${C.escapeHtml(u.username)}" title="刪除" class="px-1.5 py-1 rounded bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 font-bold text-[11px]">🗑️</button>
                </div>
              </td>
            </tr>`;
        }).join('') || '<tr><td colspan="4" class="p-6 text-center text-slate-400">查無符合條件之作業員</td></tr>';
      } else {
        $('#z3UsersTbody').innerHTML = filtered.map((u) => {
          const isSelf = u.username === curUser.username;
          const ownEvs = App.State.events
            .filter((e) => e.ownerUsername === u.username)
            .sort((a, b) => String(b.raceStart || '').localeCompare(String(a.raceStart || '')));
          const isEvOpen = flt.expandedEvUser === u.username && ownEvs.length > 0;
          const evCountBtn = ownEvs.length
            ? `<button type="button" data-z3-toggle-evs="${C.escapeHtml(u.username)}" class="px-1.5 py-1 rounded-lg border font-black mono text-[11px] whitespace-nowrap transition ${isEvOpen ? 'bg-sky-600 border-sky-700 text-white shadow-sm' : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900'}">${ownEvs.length}場${isEvOpen ? '▴' : '▾'}</button>`
            : '<span class="mono text-slate-400 font-bold">0</span>';
          const detailRow = isEvOpen ? `
            <tr class="bg-sky-50/70">
              <td colspan="4" class="px-3 py-2.5">
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between text-[11px] font-black text-sky-950">
                    <span>📋 ${C.escapeHtml(u.displayName)} 名下活動明細（共 ${ownEvs.length} 場）</span>
                    <button type="button" data-z3-toggle-evs="${C.escapeHtml(u.username)}" class="text-slate-500 hover:text-slate-800 font-bold">✕ 收合</button>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    ${ownEvs.map((e) => {
                      const dStr = (C.normalizeExcelDate(e.raceStart || e.regStart) || '').slice(0, 10) || '未設日期';
                      const isFin = e.status === 'finished';
                      return `
                        <button type="button" data-z3-open-ev="${C.escapeHtml(e.eventId)}" class="w-full text-left px-2.5 py-2 rounded-lg bg-white hover:bg-sky-100/70 border border-sky-200 flex items-center justify-between gap-2 transition cursor-pointer">
                          <div class="min-w-0 flex items-center gap-1.5">
                            <span class="px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${isFin ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}">${isFin ? '已結案' : '進行中'}</span>
                            <span class="mono text-[10px] text-slate-500 shrink-0">${C.escapeHtml(dStr)}</span>
                            <span class="font-bold text-slate-900 truncate text-xs">${C.escapeHtml(e.nameZh)}</span>
                          </div>
                          <span class="text-sky-700 font-black shrink-0">→</span>
                        </button>`;
                    }).join('')}
                  </div>
                </div>
              </td>
            </tr>` : '';
          return `
            <tr class="hover:bg-slate-50 align-middle ${isSelf ? 'bg-amber-50/40' : ''}">
              <td class="px-1.5 sm:px-2 py-2 min-w-0">
                <div class="flex flex-wrap items-center gap-1">
                  <span class="mono font-black text-slate-900 text-xs truncate">${C.escapeHtml(u.username)}</span>
                  ${isSelf ? '<span class="px-1 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-bold">本人</span>' : ''}
                  <span class="px-1 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-950 mono font-bold text-[10px] select-all">${C.escapeHtml(u.passwordHash || '-')}</span>
                </div>
                <div class="text-xs font-bold text-slate-800 truncate mt-0.5">${C.escapeHtml(u.displayName)}</div>
              </td>
              <td class="px-1 py-2 text-center">${evCountBtn}</td>
              <td class="px-0.5 py-2 text-center">
                <button data-z3-toggle="${C.escapeHtml(u.username)}" ${isSelf ? 'disabled' : ''} class="px-1.5 py-0.5 rounded font-bold text-[11px] whitespace-nowrap ${C.isUserEnabled(u) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'} ${isSelf ? 'opacity-50 cursor-not-allowed' : ''}">${C.isUserEnabled(u) ? '啟用' : '停用'}</button>
              </td>
              <td class="px-0.5 py-2 text-center">
                <div class="inline-flex items-center gap-0.5">
                  <button type="button" data-z3-edit="${C.escapeHtml(u.username)}" title="修改" class="px-1.5 py-1 rounded bg-sky-50 border border-sky-300 text-sky-900 hover:bg-sky-100 font-bold text-[11px]">✏️</button>
                  ${isSelf ? '' : `<button type="button" data-z3-del="${C.escapeHtml(u.username)}" title="刪除" class="px-1.5 py-1 rounded bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 font-bold text-[11px]">🗑️</button>`}
                </div>
              </td>
            </tr>${detailRow}`;
        }).join('') || '<tr><td colspan="4" class="p-6 text-center text-slate-400">查無符合條件之帳號</td></tr>';
      }

      $$('[data-z3-toggle-evs]').forEach((b) => {
        b.onclick = () => {
          const uname = b.dataset.z3ToggleEvs || '';
          flt.expandedEvUser = (flt.expandedEvUser === uname) ? '' : uname;
          renderZ3Rows();
        };
      });

      $$('[data-z3-toggle]').forEach((b) => {
        b.onclick = async () => {
          const target = App.State.users.find((x) => x.username === b.dataset.z3Toggle);
          if (!target || target.username === curUser.username) return;
          const enabledSupers = App.State.users.filter((x) => x.role === 'super_admin' && C.isUserEnabled(x)).length;
          if (target.role === 'super_admin' && C.isUserEnabled(target) && enabledSupers <= 1) {
            return App.toast('🔒 系統至少須保留 1 位啟用中之管理員！', 'error');
          }
          target.enabled = C.isUserEnabled(target) ? 0 : 1;
          await C.TurDB.put('users', target);
          await App.enqueueSync('saveUser', { user: target });
          renderZ3Rows();
        };
      });

      $$('[data-z3-edit]').forEach((b) => {
        b.onclick = () => {
          const target = App.State.users.find((x) => x.username === b.dataset.z3Edit);
          if (!target) return;
          const isSelf = target.username === curUser.username;
          $('#z3EditOrigUser').value = target.username;
          $('#z3User').value = target.username;
          $('#z3User').disabled = true;
          $('#z3Pass').value = target.passwordHash || '';
          $('#z3Name').value = target.displayName || '';
          if ($('#z3Email')) $('#z3Email').value = target.email || '';
          if ($('#z3Role')) {
            $('#z3Role').value = target.role;
            $('#z3Role').disabled = isSelf;
          }
          if ($('#z3Event')) {
            $('#z3Event').value = target.allowedEventId || 'ALL';
            if ($('#z3Station')) $('#z3Station').innerHTML = buildOpStationOpts($('#z3Event').value, target.allowedStation);
          }
          $('#z3FormTitle').textContent = `✏️ 修訂帳號：${target.username}`;
          $('#btnZ3Submit').textContent = '💾 儲存修訂';
          $('#btnZ3Submit').className = 'px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black';
          $('#btnZ3CancelEdit').classList.remove('hidden');
          $('#z3Pass').focus();
        };
      });

      $$('[data-z3-open-ev]').forEach((b) => {
        b.onclick = () => {
          const evObj = App.State.events.find((e) => e.eventId === b.dataset.z3OpenEv);
          if (!evObj) return;
          if (evObj.status === 'finished') {
            App.State.z2EventId = evObj.eventId;
            App.State.z2ViewMode = 'detail';
            App.switchView('zone2');
          } else {
            App.State.z1EventId = evObj.eventId;
            App.State.z1ViewMode = 'detail';
            selectZ1TabUi('setup');
            App.switchView('zone1');
          }
        };
      });

      $$('[data-z3-del]').forEach((b) => {
        b.onclick = async () => {
          const target = App.State.users.find((x) => x.username === b.dataset.z3Del);
          if (!target || target.username === curUser.username) return;
          const enabledSupers = App.State.users.filter((x) => x.role === 'super_admin' && C.isUserEnabled(x)).length;
          if (target.role === 'super_admin' && C.isUserEnabled(target) && enabledSupers <= 1) {
            return App.toast('🔒 系統至少須保留 1 位啟用中之管理員，禁止刪除！', 'error');
          }
          const ownEvCnt = App.State.events.filter((e) => e.ownerUsername === target.username).length;
          const warnTxt = ownEvCnt > 0 ? `\n⚠️ 此帳號名下仍有 ${ownEvCnt} 場活動，建議先至「活動明細」移轉承辦人或改用停用。` : '';
          if (!confirm(`確定永久刪除帳號「${target.username}（${target.displayName}）」嗎？${warnTxt}`)) return;
          App.State.users = App.State.users.filter((x) => x.username !== target.username);
          await C.TurDB.remove('users', target.username);
          await App.enqueueSync('deleteUser', { username: target.username });
          renderZone3(App);
          App.toast(`🗑️ 已刪除帳號 ${target.username}`, 'info');
        };
      });
    };

    renderZ3Rows();
    C.bindFastInput($('#z3Search'), (e) => { flt.q = e.target.value; renderZ3Rows(); }, 100);
    if ($('#z3EventFilter')) $('#z3EventFilter').onchange = (e) => { flt.eventId = e.target.value; renderZ3Rows(); };
    if ($('#z3StationFilter')) $('#z3StationFilter').onchange = (e) => { flt.station = e.target.value; renderZ3Rows(); };
    $('#z3StatusFilter').onchange = (e) => { flt.status = e.target.value; renderZ3Rows(); };
    $('#btnZ3ResetFilter').onclick = () => {
      flt.q = ''; flt.eventId = 'all'; flt.station = 'all'; flt.status = 'all';
      $('#z3Search').value = '';
      if ($('#z3EventFilter')) $('#z3EventFilter').value = 'all';
      if ($('#z3StationFilter')) $('#z3StationFilter').value = 'all';
      $('#z3StatusFilter').value = 'all';
      renderZ3Rows();
    };

    $('#z3NewUserForm').onsubmit = async (e) => {
      e.preventDefault();
      const origUser = $('#z3EditOrigUser').value.trim();
      const un = $('#z3User').value.trim();
      const pw = $('#z3Pass').value.trim();
      const nm = $('#z3Name').value.trim();
      const emailVal = ($('#z3Email')?.value || '').trim();
      if (!un || !pw || !nm) return App.toast('請填寫完整帳號、密碼與名稱', 'error');
      if (emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
        return App.toast('聯絡信箱格式不正確，請重新確認（或留空）', 'error');
      }

      if (origUser) {
        const target = App.State.users.find((x) => x.username === origUser);
        if (!target) return App.toast('找不到要修改的帳號', 'error');
        if (pw !== target.passwordHash && C.isWeakSequentialPassword && C.isWeakSequentialPassword(pw)) {
          return App.toast('🔒 密碼強度防呆：新密碼須至少 4 碼，且不可為連續或相同數字（如 1234、0000）', 'error');
        }
        const nextRole = tab === 'operator' ? 'operator' : ($('#z3Role')?.value || target.role);
        if (target.role === 'super_admin' && nextRole !== 'super_admin') {
          const enabledSupers = App.State.users.filter((x) => x.role === 'super_admin' && C.isUserEnabled(x)).length;
          if (enabledSupers <= 1) return App.toast('🔒 系統至少須保留 1 位管理員！', 'error');
        }
        target.passwordHash = pw;
        target.displayName = nm;
        target.role = nextRole;
        if ($('#z3Email')) target.email = emailVal;
        if (tab === 'operator') {
          const evId = $('#z3Event')?.value || 'ALL';
          const evObj = App.State.events.find((x) => x.eventId === evId);
          target.allowedEventId = evId;
          target.parentOrganizer = evObj ? (evObj.ownerUsername || '') : '';
          target.allowedStation = $('#z3Station')?.value || 'WRITER';
        } else {
          target.allowedEventId = 'ALL';
          target.allowedStation = 'ALL';
          target.parentOrganizer = '';
        }
        await C.TurDB.put('users', target);
        await App.enqueueSync('saveUser', { user: target });
        App.State.z3Tab = target.role;
        renderZone3(App);
        App.toast(`✅ 已修訂帳號「${origUser}」`, 'success');
      } else {
        if (App.State.users.some((x) => x.username === un)) return App.toast('此帳號已存在', 'error');
        if (tab !== 'operator' && C.isWeakSequentialPassword && C.isWeakSequentialPassword(pw)) {
          return App.toast('🔒 密碼強度防呆：管理員／承辦人帳號密碼須至少 4 碼，且不可使用連續或相同數字（如 1234、0000）', 'error');
        }
        let obj;
        if (tab === 'operator') {
          const evId = $('#z3Event')?.value || 'ALL';
          const evObj = App.State.events.find((x) => x.eventId === evId);
          obj = {
            username: un, passwordHash: pw, displayName: nm,
            role: 'operator', parentOrganizer: evObj ? (evObj.ownerUsername || '') : '',
            allowedEventId: evId, allowedStation: $('#z3Station')?.value || 'WRITER', enabled: 1
          };
        } else {
          const roleVal = $('#z3Role')?.value || tab;
          obj = {
            username: un, passwordHash: pw, displayName: nm,
            role: roleVal, parentOrganizer: '', allowedEventId: 'ALL',
            allowedStation: 'ALL', enabled: 1, email: emailVal
          };
        }
        App.State.users.push(obj);
        await C.TurDB.put('users', obj);
        await App.enqueueSync('saveUser', { user: obj });
        App.State.z3Tab = obj.role;
        renderZone3(App);
        App.toast(`✅ 已新增帳號 ${un}`, 'success');
      }
    };
  }

  function renderZone3MembersView(App, box, { tabMeta, memberList }) {
    const mFlt = App.State.z3MemberFilter || { q: '', gender: 'all', diet: 'all' };
    App.State.z3MemberFilter = mFlt;

    // 計算每位會員歷史有效報名場次數
    const regCountByKey = new Map();
    (App.State.participants || []).forEach((p) => {
      if (String(p.payStatus || '').toUpperCase() === 'CANCELLED') return;
      const mid = String(p.memberId || '').trim();
      const idc = String(p.idCard || '').trim().toUpperCase();
      if (mid) regCountByKey.set(`M:${mid}`, (regCountByKey.get(`M:${mid}`) || 0) + 1);
      if (idc) regCountByKey.set(`I:${idc}`, (regCountByKey.get(`I:${idc}`) || 0) + 1);
    });
    const getMemberRegCount = (m) => {
      const byMid = regCountByKey.get(`M:${String(m.memberId || '').trim()}`) || 0;
      const byId = regCountByKey.get(`I:${String(m.idCard || '').trim().toUpperCase()}`) || 0;
      return Math.max(byMid, byId);
    };

    box.innerHTML = `
      <div class="bg-white p-2.5 sm:p-4 rounded-2xl border shadow-sm space-y-3 text-xs">
        <span id="z3MembersCount" class="hidden">${memberList.length} 筆</span>
        <!-- 依權限由高至低排列之四格單行分頁（360px 整排完整顯示免滑動） -->
        <div class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100">
          ${['super_admin', 'organizer', 'operator', 'member'].map((k) => `
            <button type="button" data-z3-tab="${k}" class="py-1.5 px-1 sm:px-2.5 rounded-lg font-black text-[11px] sm:text-xs transition flex items-center justify-center gap-1 whitespace-nowrap min-w-0 ${k === 'member' ? tabMeta[k].activeCls : 'text-slate-600 hover:bg-white'}">
              <span class="truncate">${tabMeta[k].label}</span>
              <span class="px-1 py-0.5 rounded-full text-[10px] mono shrink-0 ${k === 'member' ? 'bg-black/15' : 'bg-slate-200 text-slate-700'}">${tabMeta[k].list.length}</span>
            </button>
          `).join('')}
        </div>

        <!-- 查看／修改跑者會員面板（點擊列表編輯時展開） -->
        <form id="z3MemberEditForm" autocomplete="off" novalidate class="hidden p-4 rounded-xl bg-emerald-50/70 border-2 border-emerald-400 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
            <div>
              <div id="z3MemEditTitle" class="font-black text-sm text-emerald-950">✏️ 查看／修改跑者會員資料</div>
              <div id="z3MemEditMeta" class="text-[11px] text-emerald-800 mono mt-0.5"></div>
            </div>
            <button type="button" id="btnZ3MemCancelEdit" class="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-slate-700 hover:bg-slate-50 font-bold">✕ 關閉編輯</button>
          </div>
          <input type="hidden" id="z3MemEditId" value="" />
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label class="font-bold text-[11px] text-slate-700">真實姓名 *</label>
              <input id="z3MemName" type="text" required class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
            </div>
            <div>
              <label class="font-bold text-[11px] text-slate-700">身分證字號（10 碼登入帳號）*</label>
              <input id="z3MemIdCard" type="text" maxlength="10" required class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 uppercase mono font-bold" />
            </div>
            <div>
              <label class="font-bold text-[11px] text-slate-700">國籍（3 碼）</label>
              <input id="z3MemNat" type="text" maxlength="3" placeholder="TWN" class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 uppercase mono" />
            </div>
            <div>
              <label class="font-bold text-[11px] text-slate-700">性別 *</label>
              <select id="z3MemGender" required class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5">
                <option value="M">男 (M)</option>
                <option value="F">女 (F)</option>
              </select>
            </div>
            <div>
              <label class="font-bold text-[11px] text-slate-700">出生年月日 *</label>
              <input id="z3MemBirthday" type="date" required class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
            </div>
            <div>
              <label class="font-bold text-[11px] text-slate-700">飲食習慣 *</label>
              <select id="z3MemDiet" required class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5">
                <option value="葷">葷</option>
                <option value="素">素</option>
              </select>
            </div>
            <div>
              <label class="font-bold text-[11px] text-slate-700">手機電話 *</label>
              <input id="z3MemPhone" type="tel" maxlength="10" required class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
            </div>
            <div class="sm:col-span-2">
              <label class="font-bold text-[11px] text-slate-700">Email *</label>
              <input id="z3MemEmail" type="email" required class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
            </div>
            <div>
              <label class="font-bold text-[11px] text-slate-700">緊急聯絡人 *</label>
              <input id="z3MemEmergName" type="text" required class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5" />
            </div>
            <div>
              <label class="font-bold text-[11px] text-slate-700">緊急聯絡電話 *</label>
              <input id="z3MemEmergPhone" type="tel" maxlength="10" required class="w-full px-2.5 py-1.5 border rounded-lg bg-white mt-0.5 mono" />
            </div>
            <div>
              <label class="font-bold text-[11px] text-amber-900">🔑 會員密碼（目前：<span id="z3MemCurPassBadge" class="mono font-black text-amber-950">-</span>）</label>
              <div class="flex items-center gap-1 mt-0.5">
                <input id="z3MemNewPass" type="text" autocomplete="off" placeholder="留空不變；輸入新密碼（至少 4 碼）可重設" class="flex-1 min-w-0 px-2.5 py-1.5 border border-amber-400 rounded-lg bg-white mono" />
                <button type="button" id="btnZ3MemGenPass" title="產生 6 碼易讀臨時密碼" class="px-2 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950 font-bold text-[11px] whitespace-nowrap shrink-0">🎲 產生</button>
                <button type="button" id="btnZ3MemCopyPass" title="複製新密碼" class="px-2 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-[11px] whitespace-nowrap shrink-0">📋 複製</button>
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200">
            <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-950 cursor-pointer">
              <input id="z3MemNotifyPass" type="checkbox" checked class="accent-emerald-600" />
              <span>📧 若有重設密碼，自動寄發登入帳號與新密碼通知信給會員</span>
            </label>
            <div class="flex items-center gap-2">
              <button type="button" id="btnZ3MemCancelEdit2" class="px-3.5 py-1.5 rounded-lg bg-white border hover:bg-slate-50 font-bold text-slate-700">取消</button>
              <button type="submit" id="btnZ3MemSave" class="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow">💾 儲存會員資料</button>
            </div>
          </div>
        </form>

        <!-- 搜尋篩選與匯出列 -->
        <div class="flex flex-wrap items-center gap-2 bg-slate-50/70 p-2.5 rounded-xl border">
          <input id="z3MemSearch" type="text" value="${C.escapeHtml(mFlt.q)}" placeholder="🔎 搜尋姓名 / 身分證 / 手機 / Email / 會員編號" class="flex-1 min-w-[220px] px-2.5 py-1.5 border rounded-lg bg-white" />
          <select id="z3MemGenderFilter" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
            <option value="all" ${mFlt.gender === 'all' ? 'selected' : ''}>全部性別</option>
            <option value="M" ${mFlt.gender === 'M' ? 'selected' : ''}>男 (M)</option>
            <option value="F" ${mFlt.gender === 'F' ? 'selected' : ''}>女 (F)</option>
          </select>
          <select id="z3MemDietFilter" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
            <option value="all" ${mFlt.diet === 'all' ? 'selected' : ''}>全部飲食</option>
            <option value="葷" ${mFlt.diet === '葷' ? 'selected' : ''}>葷</option>
            <option value="素" ${mFlt.diet === '素' ? 'selected' : ''}>素</option>
          </select>
          <button type="button" id="btnZ3MemResetFilter" class="px-2.5 py-1.5 rounded-lg bg-white border hover:bg-slate-100 font-bold text-slate-600">↺ 重設</button>
          <button type="button" id="btnZ3MemExportXlsx" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow-sm">📥 匯出 Excel</button>
        </div>

        <!-- 精簡會員姓名列表（點擊姓名展開完整個資與操作按鈕） -->
        <div class="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div class="px-3 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs font-black text-slate-700">
            <span>會員姓名（點擊檢視詳細資料）</span>
            <span class="text-[11px] font-semibold text-slate-500">預設精簡顯示</span>
          </div>
          <div id="z3MembersTbody" class="divide-y divide-slate-100"></div>
        </div>
      </div>`;

    $$('[data-z3-tab]').forEach((b) => {
      b.onclick = () => {
        App.State.z3Tab = b.dataset.z3Tab;
        renderZone3(App);
      };
    });

    const closeEditCard = () => {
      if ($('#z3MemberEditForm')) $('#z3MemberEditForm').classList.add('hidden');
      if ($('#z3MemEditId')) $('#z3MemEditId').value = '';
      if ($('#z3MemNewPass')) $('#z3MemNewPass').value = '';
    };
    if ($('#btnZ3MemCancelEdit')) $('#btnZ3MemCancelEdit').onclick = closeEditCard;
    if ($('#btnZ3MemCancelEdit2')) $('#btnZ3MemCancelEdit2').onclick = closeEditCard;

    const isSha256Hex64 = (s) => /^[0-9a-f]{64}$/i.test(String(s || '').trim());

    const openEditMember = (m) => {
      if (!m) return;
      $('#z3MemEditId').value = m.memberId;
      $('#z3MemEditTitle').textContent = `✏️ 查看／修改會員：${m.name}`;
      $('#z3MemEditMeta').textContent = `會員編號：${m.memberId} · 建立：${m.createdAt || '-'} · 更新：${m.updatedAt || '-'} · 歷史有效報名：${getMemberRegCount(m)} 場`;
      $('#z3MemName').value = m.name || '';
      $('#z3MemIdCard').value = String(m.idCard || '').toUpperCase();
      $('#z3MemNat').value = String(m.nationality || 'TWN').toUpperCase();
      $('#z3MemGender').value = m.gender === 'F' ? 'F' : 'M';
      $('#z3MemBirthday').value = String(m.birthday || '').slice(0, 10);
      $('#z3MemDiet').value = C.normalizeDietValue(m.diet || '葷') || '葷';
      $('#z3MemPhone').value = m.phone || '';
      $('#z3MemEmail').value = m.email || '';
      $('#z3MemEmergName').value = m.emergencyName || '';
      $('#z3MemEmergPhone').value = m.emergencyPhone || '';
      $('#z3MemNewPass').value = '';
      if ($('#z3MemCurPassBadge')) {
        const rawPw = String(m.passwordHash || '').trim();
        const hasPw = Boolean(m.hasPassword || rawPw);
        $('#z3MemCurPassBadge').textContent = hasPw
          ? '🔒 已設定（安全加密）'
          : '未設定';
      }
      if ($('#z3MemNotifyPass')) $('#z3MemNotifyPass').checked = true;
      $('#z3MemberEditForm').classList.remove('hidden');
      $('#z3MemberEditForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    const getFilteredMembers = () => {
      const q = String(mFlt.q || '').trim().toUpperCase();
      return [...memberList]
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .filter((m) => {
          if (mFlt.gender !== 'all' && String(m.gender || '') !== mFlt.gender) return false;
          const dNorm = C.normalizeDietValue(m.diet || '葷') || '葷';
          if (mFlt.diet !== 'all' && dNorm !== mFlt.diet) return false;
          if (!q) return true;
          return `${m.memberId || ''} ${m.name || ''} ${m.idCard || ''} ${m.phone || ''} ${m.email || ''} ${m.emergencyName || ''}`.toUpperCase().includes(q);
        });
    };

    const renderMemberRows = () => {
      const filtered = getFilteredMembers();
      const cntEl = $('#z3MembersCount');
      if (cntEl) cntEl.textContent = `${filtered.length} / ${memberList.length} 筆`;
      const tb = $('#z3MembersTbody');
      if (!tb) return;
      tb.innerHTML = filtered.map((m) => {
        const isOpen = mFlt.expandedId === m.memberId;
        const regCnt = getMemberRegCount(m);
        const dNorm = C.normalizeDietValue(m.diet || '葷') || '葷';
        const rawPw = String(m.passwordHash || '').trim();
        const pwHtml = !rawPw
          ? '<span class="text-slate-400">-</span>'
          : (isSha256Hex64(rawPw)
            ? '<span title="舊版 SHA-256 不可逆雜湊；點編輯可重設密碼" class="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-600 text-[10px] font-bold">🔒 舊版加密</span>'
            : `<span class="px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-950 mono font-bold select-all">${C.escapeHtml(rawPw)}</span>`);
        return `
          <div class="${isOpen ? 'bg-emerald-50/40' : 'bg-white'}">
            <button type="button" data-z3-toggle-mem="${C.escapeHtml(m.memberId)}" class="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-emerald-50/60 transition cursor-pointer">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-emerald-600 font-black text-xs shrink-0">${isOpen ? '▾' : '▸'}</span>
                <span class="font-black text-sm text-slate-900 truncate">${C.escapeHtml(m.name || '-')}</span>
              </div>
              <span class="text-[11px] font-bold ${isOpen ? 'text-emerald-700' : 'text-slate-400'} shrink-0">${isOpen ? '收合' : '檢視'}</span>
            </button>
            ${isOpen ? `
              <div class="px-3.5 pb-3 pt-2 border-t border-emerald-200/70 bg-slate-50/80 space-y-2.5 text-xs">
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div class="p-2 rounded-lg bg-white border border-slate-200">
                    <div class="text-[10px] text-slate-400 font-bold">身分證字號</div>
                    <div class="mono font-bold text-slate-900 mt-0.5">${C.escapeHtml(m.idCard || '-')}</div>
                  </div>
                  <div class="p-2 rounded-lg bg-white border border-slate-200">
                    <div class="text-[10px] text-slate-400 font-bold">性別 / 國籍</div>
                    <div class="font-bold text-slate-900 mt-0.5">${m.gender === 'F' ? '女 (F)' : '男 (M)'} · ${C.escapeHtml(m.nationality || 'TWN')}</div>
                  </div>
                  <div class="p-2 rounded-lg bg-white border border-slate-200">
                    <div class="text-[10px] text-slate-400 font-bold">出生年月日</div>
                    <div class="mono font-bold text-slate-900 mt-0.5">${C.escapeHtml(String(m.birthday || '-').slice(0, 10))}</div>
                  </div>
                  <div class="p-2 rounded-lg bg-white border border-slate-200">
                    <div class="text-[10px] text-slate-400 font-bold">會員密碼</div>
                    <div class="mt-0.5">${pwHtml}</div>
                  </div>
                  <div class="p-2 rounded-lg bg-white border border-slate-200">
                    <div class="text-[10px] text-slate-400 font-bold">手機</div>
                    <div class="mono font-bold text-slate-900 mt-0.5">${C.escapeHtml(m.phone || '-')}</div>
                  </div>
                  <div class="p-2 rounded-lg bg-white border border-slate-200 sm:col-span-2">
                    <div class="text-[10px] text-slate-400 font-bold">Email</div>
                    <div class="font-semibold text-slate-800 break-all mt-0.5">${C.escapeHtml(m.email || '-')}</div>
                  </div>
                  <div class="p-2 rounded-lg bg-white border border-slate-200">
                    <div class="text-[10px] text-slate-400 font-bold">飲食習慣</div>
                    <div class="font-bold text-slate-900 mt-0.5">${C.escapeHtml(dNorm)}</div>
                  </div>
                  <div class="p-2 rounded-lg bg-white border border-slate-200 sm:col-span-2">
                    <div class="text-[10px] text-slate-400 font-bold">緊急聯絡人</div>
                    <div class="font-bold text-slate-900 mt-0.5">${C.escapeHtml(m.emergencyName || '-')} <span class="mono text-slate-600">${C.escapeHtml(m.emergencyPhone || '')}</span></div>
                  </div>
                  <div class="p-2 rounded-lg bg-white border border-slate-200 sm:col-span-2">
                    <div class="text-[10px] text-slate-400 font-bold">報名統計 / 建立時間</div>
                    <div class="font-bold text-emerald-800 mt-0.5">${regCnt} 場報名 <span class="mono text-[11px] text-slate-500 font-normal">· ${C.escapeHtml(m.createdAt || '-')}</span></div>
                  </div>
                </div>
                <div class="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button type="button" data-z3-edit-mem="${C.escapeHtml(m.memberId)}" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-sm">✏️ 編輯／重設密碼</button>
                  <button type="button" data-z3-del-mem="${C.escapeHtml(m.memberId)}" class="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold">🗑 刪除會員</button>
                </div>
              </div>` : ''}
          </div>`;
      }).join('') || `
        <div class="p-6 text-center text-slate-400 text-xs">
          ${memberList.length ? '查無符合篩選條件的跑者會員' : '目前尚無註冊跑者會員'}
        </div>`;

      tb.querySelectorAll('[data-z3-toggle-mem]').forEach((btn) => {
        btn.onclick = () => {
          const mid = btn.dataset.z3ToggleMem;
          mFlt.expandedId = (mFlt.expandedId === mid) ? '' : mid;
          renderMemberRows();
        };
      });
      tb.querySelectorAll('[data-z3-edit-mem]').forEach((btn) => {
        btn.onclick = () => {
          const target = memberList.find((x) => x.memberId === btn.dataset.z3EditMem);
          if (target) openEditMember(target);
        };
      });
      tb.querySelectorAll('[data-z3-del-mem]').forEach((btn) => {
        btn.onclick = async () => {
          const mid = btn.dataset.z3DelMem;
          const target = memberList.find((x) => x.memberId === mid);
          if (!target) return;
          if (!confirm(`⚠️ 確定刪除跑者會員「${target.name}（${target.idCard}）」嗎？\n\n已報名之歷史賽事參賽紀錄不會受影響，但此帳號將無法再登入一鍵帶入報名。`)) return;
          App.State.members = App.State.members.filter((x) => x.memberId !== mid);
          if (mFlt.expandedId === mid) mFlt.expandedId = '';
          if (App.State.currentMember?.memberId === mid) {
            App.State.currentMember = null;
            try { sessionStorage.removeItem('TUR_MEMBER_SESSION'); } catch (_) {}
          }
          await C.TurDB.remove('members', mid);
          await App.enqueueSync('deleteMember', {
            memberId: mid,
            operatorUsername: App.State.currentUser?.username || '',
            operatorRole: App.State.currentUser?.role || ''
          });
          renderZone3(App);
          App.toast(`🗑️ 已刪除跑者會員「${target.name}」`, 'warn');
        };
      });
    };

    renderMemberRows();

    C.bindFastInput($('#z3MemSearch'), () => {
      mFlt.q = $('#z3MemSearch').value;
      renderMemberRows();
    }, 80);
    $('#z3MemGenderFilter').onchange = () => { mFlt.gender = $('#z3MemGenderFilter').value; renderMemberRows(); };
    $('#z3MemDietFilter').onchange = () => { mFlt.diet = $('#z3MemDietFilter').value; renderMemberRows(); };
    $('#btnZ3MemResetFilter').onclick = () => {
      mFlt.q = ''; mFlt.gender = 'all'; mFlt.diet = 'all';
      $('#z3MemSearch').value = '';
      $('#z3MemGenderFilter').value = 'all';
      $('#z3MemDietFilter').value = 'all';
      renderMemberRows();
    };
    $('#btnZ3MemExportXlsx').onclick = async () => {
      const list = getFilteredMembers();
      if (!list.length) return App.toast('目前沒有可匯出的會員資料', 'warn');
      try {
        await C.ensureExternalLib('xlsx');
        const rows = list.map((m, i) => ({
          序號: i + 1,
          會員編號: m.memberId || '',
          姓名: m.name || '',
          身分證字號: m.idCard || '',
          國籍: m.nationality || 'TWN',
          性別: m.gender === 'F' ? '女' : '男',
          出生年月日: String(m.birthday || '').slice(0, 10),
          手機: m.phone || '',
          Email: m.email || '',
          飲食習慣: C.normalizeDietValue(m.diet || '葷') || '葷',
          緊急聯絡人: m.emergencyName || '',
          緊急聯絡電話: m.emergencyPhone || '',
          歷史報名場次: getMemberRegCount(m),
          建立時間: m.createdAt || '',
          最後更新時間: m.updatedAt || ''
        }));
        const todayTag = C.getTodayDateStr().replace(/-/g, '');
        if (global.XLSX) {
          const wb = global.XLSX.utils.book_new();
          const ws = global.XLSX.utils.json_to_sheet(rows);
          global.XLSX.utils.book_append_sheet(wb, ws, '跑者會員名冊');
          global.XLSX.writeFile(wb, `TUR_跑者會員名冊_${todayTag}.xlsx`);
          App.toast(`📊 已匯出 ${rows.length} 筆跑者會員名冊 (.xlsx)`, 'success');
        } else {
          const headers = Object.keys(rows[0]);
          const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\r\n');
          downloadText(`TUR_跑者會員名冊_${todayTag}.csv`, csv, 'text/csv;charset=utf-8');
          App.toast(`📊 離線模式已自動降級匯出 ${rows.length} 筆跑者會員名冊 (.csv)`, 'success');
        }
      } catch (err) {
        App.toast(`匯出失敗：${err?.message || err}`, 'error');
      }
    };

    if ($('#btnZ3MemGenPass')) {
      $('#btnZ3MemGenPass').onclick = () => {
        const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        const digits = '23456789';
        const pick = (pool) => pool[Math.floor(Math.random() * pool.length)];
        const tempPw = `${pick(letters)}${pick(digits)}${pick(letters)}${pick(digits)}${pick(letters)}${pick(digits)}`;
        if ($('#z3MemNewPass')) {
          $('#z3MemNewPass').value = tempPw;
          $('#z3MemNewPass').focus();
          $('#z3MemNewPass').select();
        }
        if ($('#z3MemNotifyPass')) $('#z3MemNotifyPass').checked = true;
        App.toast(`🎲 已產生臨時密碼 ${tempPw}，按下「儲存會員資料」後生效`, 'info');
      };
    }
    if ($('#btnZ3MemCopyPass')) {
      $('#btnZ3MemCopyPass').onclick = async () => {
        const val = ($('#z3MemNewPass')?.value || '').trim();
        if (!val) return App.toast('請先輸入或點擊「🎲 產生」新密碼後再複製', 'warn');
        try {
          await navigator.clipboard.writeText(val);
          App.toast(`📋 已複製新密碼：${val}`, 'success');
        } catch (_) {
          if ($('#z3MemNewPass')) { $('#z3MemNewPass').focus(); $('#z3MemNewPass').select(); }
          App.toast(`請手動複製新密碼：${val}`, 'info');
        }
      };
    }

    $('#z3MemberEditForm').onsubmit = async (e) => {
      e.preventDefault();
      const mid = ($('#z3MemEditId')?.value || '').trim();
      const target = App.State.members.find((x) => x.memberId === mid);
      if (!target) return App.toast('找不到要修改的會員紀錄', 'error');

      const name = ($('#z3MemName')?.value || '').trim();
      const idCard = ($('#z3MemIdCard')?.value || '').trim().toUpperCase();
      const nationality = ($('#z3MemNat')?.value || '').trim().toUpperCase();
      const gender = ($('#z3MemGender')?.value || '').trim();
      const birthday = ($('#z3MemBirthday')?.value || '').trim();
      const diet = C.normalizeDietValue($('#z3MemDiet')?.value || '') || '';
      const phone = ($('#z3MemPhone')?.value || '').trim();
      const email = ($('#z3MemEmail')?.value || '').trim();
      const emergName = ($('#z3MemEmergName')?.value || '').trim();
      const emergPhone = ($('#z3MemEmergPhone')?.value || '').trim();
      const newPass = ($('#z3MemNewPass')?.value || '').trim();
      const notifyPass = Boolean($('#z3MemNotifyPass')?.checked && newPass);

      const v = C.validateRunnerBaseFields({
        nationality, name, idCard, gender, birthday, phone, email, diet,
        emergName, emergPhone, password: newPass
      }, { checkPassword: true, requirePassword: false });
      if (!v.isValid) {
        const focusMap = {
          nat: '#z3MemNat', name: '#z3MemName', idCard: '#z3MemIdCard',
          gender: '#z3MemGender', birthday: '#z3MemBirthday', phone: '#z3MemPhone',
          email: '#z3MemEmail', diet: '#z3MemDiet', emergName: '#z3MemEmergName',
          emergPhone: '#z3MemEmergPhone', password: '#z3MemNewPass'
        };
        const badEl = $(focusMap[v.firstKey] || '');
        if (badEl) { badEl.focus(); badEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        return App.toast(v.firstErr || '請確認所有欄位符合活動報名表檢核規則', 'error');
      }
      if (App.State.members.some((m) => m.memberId !== mid && String(m.idCard || '').toUpperCase() === v.normalized.idCard)) {
        return App.toast('此身分證字號已被其他會員使用', 'error');
      }

      const pwHash = newPass ? newPass : target.passwordHash;
      const updated = {
        ...target,
        name: v.normalized.name,
        idCard: v.normalized.idCard,
        nationality: v.normalized.nationality,
        gender: v.normalized.gender,
        birthday: v.normalized.birthday,
        diet: v.normalized.diet,
        phone: v.normalized.phone,
        email: v.normalized.email,
        emergencyName: v.normalized.emergencyName,
        emergencyPhone: v.normalized.emergencyPhone,
        passwordHash: pwHash,
        updatedAt: C.formatDateTime()
      };

      const idx = App.State.members.findIndex((m) => m.memberId === mid);
      if (idx >= 0) App.State.members[idx] = updated;
      if (App.State.currentMember?.memberId === mid) App.State.currentMember = updated;
      await C.TurDB.put('members', updated);

      const syncPayload = {
        member: updated,
        isNew: false,
        sendWelcomeEmail: false,
        sendPasswordResetEmail: notifyPass,
        plainPassword: notifyPass ? newPass : '',
        siteUrl: App.getPublicSiteUrl ? App.getPublicSiteUrl() : '',
        operatorUsername: App.State.currentUser?.username || '',
        operatorRole: App.State.currentUser?.role || ''
      };

      let mailNote = '';
      const isCloud = App.State.syncMode === 'cloud' && C.isValidGasUrl(App.State.gasUrl) && navigator.onLine;
      if (isCloud && notifyPass) {
        try {
          const res = await C.gasPost(App.State.gasUrl, { action: 'saveMember', ...syncPayload });
          if (res?.ok) {
            mailNote = res.emailSent ? `，已寄發新密碼通知信至 ${updated.email}` : '（已同步雲端，系統目前未開啟自動寄信或寄送略過）';
          } else {
            await App.enqueueSync('saveMember', syncPayload);
            mailNote = '（已排入雲端同步）';
          }
        } catch (_) {
          await App.enqueueSync('saveMember', syncPayload);
          mailNote = '（已排入雲端同步，連線後補寄通知信）';
        }
      } else {
        await App.enqueueSync('saveMember', syncPayload);
        if (notifyPass) mailNote = '（本機離線模式，連線雲端後將自動寄送密碼通知信）';
      }

      closeEditCard();
      renderZone3(App);
      App.toast(`✅ 已更新會員「${updated.name}」資料${newPass ? '與密碼' : ''}${mailNote}`, 'success');
    };
  }

  /* --------------------------------------------------------------------------
   * 專區 4：📚 歷年活動成績智慧化外部 Excel 匯入校對精靈、當年度預設篩選與歷屆資料庫交叉查詢
   * -------------------------------------------------------------------------- */
  const z4Wizard = {
    fileName: '',
    sheets: [], // [{ name, matrix, headerRowIdx, selected }]
    headers: [],
    sampleRows: [],
    mapping: {},
    sources: {},
    samplesByCol: [],
    defaults: { eventDate: '', eventName: '', categoryName: '', distanceKm: '' },
    markWarrior800: false,
    onlyIssues: false,
    skipDuplicates: true,
    skipErrors: true,
    page: 1,
    pageSize: 50,
    items: [],
    memberNameIndex: null,
    existingDupIndex: null
  };
  function resetZ4Wizard() {
    z4Wizard.fileName = '';
    z4Wizard.sheets = [];
    z4Wizard.headers = [];
    z4Wizard.sampleRows = [];
    z4Wizard.mapping = {};
    z4Wizard.sources = {};
    z4Wizard.samplesByCol = [];
    z4Wizard.defaults = { eventDate: '', eventName: '', categoryName: '', distanceKm: '' };
    z4Wizard.markWarrior800 = false;
    z4Wizard.onlyIssues = false;
    z4Wizard.skipDuplicates = true;
    z4Wizard.skipErrors = true;
    z4Wizard.page = 1;
    z4Wizard.items = [];
  }
  const getZ4CurrentYear = () => String(new Date().getFullYear());
  const z4EvFilter = { year: getZ4CurrentYear(), eventName: 'all', w800Mode: 'all', q: '' };
  const z4Filter = { year: getZ4CurrentYear(), eventName: 'all', onlyW800: false, q: '' };

  function openHistoryMemberLinkModal(App, onDone) {
    const groups = C.buildHistoryMemberLinkCandidates(App.State.historyResults, App.State.members || [], App.State.participants || []);
    if (!groups.length) {
      App.toast('✅ 目前沒有需要整合歸戶的歷年紀錄（缺身分證且姓名可比對會員／報名表單者）', 'success');
      return;
    }
    const existing = document.getElementById('z4MemberLinkModal');
    if (existing) existing.remove();
    const modeBadge = {
      auto: '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">唯一符合</span>',
      ambiguous: '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">⚠️ 同名多位，請逐筆指定</span>',
      conflict: '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">⚠️ 性別／生日不符，請逐筆核對</span>'
    };
    const memberLabel = (m) => {
      const idText = m.idCard ? C.maskIdCard(m.idCard) : `碼..${String(m.idCardHash || '').slice(-6)}`;
      const extra = m.sampleEvent ? `｜曾跑:${m.sampleEvent.slice(0, 18)}` : (m.city ? `｜${m.city}` : '');
      return `[${m.sourceLabel || '會員'}] ${idText}｜${C.normalizeGenderCode(m.gender) || '-'}｜${C.normalizeExcelDate(m.birthday) || '生日未填'}${extra}`;
    };
    const isRowCompatibleWithMember = (row, m) => {
      const rg = C.normalizeGenderCode(row.gender);
      const rb = C.normalizeExcelDate(row.birthday) || '';
      const mg = C.normalizeGenderCode(m.gender);
      const mb = C.normalizeExcelDate(m.birthday) || '';
      if (rg && mg && rg !== mg) return false;
      if (rb && mb && rb !== mb) return false;
      return Boolean((rg && mg) || (rb && mb));
    };
    const issueGroupCount = groups.filter((g) => g.mode !== 'auto').length;

    const modal = document.createElement('div');
    modal.id = 'z4MemberLinkModal';
    modal.className = 'fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-3 sm:p-4';
    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-5xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-xs">
        <div class="px-4 py-3 bg-indigo-900 text-white flex items-center justify-between gap-2">
          <div>
            <div class="font-black text-sm">🔗 整合無身分證歷年紀錄（支援同名同姓逐筆拆分歸戶）</div>
            <div class="text-[11px] text-indigo-100">唯一符合可一鍵整組歸戶；同名多位或性別／生日衝突可依各場日期與組別「逐筆指定」會員，寫入加密身分證後前台「⚠️ 同名同姓疑慮」即自動消除。</div>
          </div>
          <button type="button" data-z4ml-close="1" class="px-2 py-1 rounded-lg hover:bg-white/10 text-base font-bold">✕</button>
        </div>
        <div class="px-4 py-2 bg-slate-50 border-b flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <button type="button" data-z4ml-filter="all" class="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold">全部（${groups.length} 組）</button>
            <button type="button" data-z4ml-filter="issues" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-50">⚠️ 僅看同名／衝突（${issueGroupCount} 組）</button>
          </div>
          <span class="text-[11px] text-slate-500">未指定會員的單筆紀錄會自動略過，不會誤覆寫。</span>
        </div>
        <div class="p-3 overflow-y-auto">
          <table class="w-full text-left">
            <thead class="bg-slate-100 sticky top-0 z-10">
              <tr><th class="p-2 w-8"></th><th class="p-2">姓名</th><th class="p-2">歷年紀錄明細</th><th class="p-2">狀態</th><th class="p-2">歸戶對象（同名支援逐筆拆分）</th></tr>
            </thead>
            <tbody class="divide-y">
              ${groups.map((g, gi) => {
                if (g.mode === 'auto') {
                  const opts = g.compatible.length ? g.compatible : g.members;
                  const evList = g.rows.slice(0, 4).map((h) => `${C.escapeHtml(C.normalizeExcelDate(h.eventDate) || h.eventDate || '-')} ${C.escapeHtml(h.eventName || '')}`).join('<br>');
                  return `
                  <tr data-z4ml-group="${gi}" data-z4ml-mode="auto">
                    <td class="p-2 text-center align-top"><input type="checkbox" data-z4ml-chk="${gi}" checked class="accent-indigo-600" /></td>
                    <td class="p-2 font-black whitespace-nowrap align-top">${C.escapeHtml(g.name)}</td>
                    <td class="p-2 text-slate-600 align-top">${g.rows.length} 筆<div class="text-[10px] text-slate-500">${evList}${g.rows.length > 4 ? '<br>…' : ''}</div></td>
                    <td class="p-2 whitespace-nowrap align-top">${modeBadge.auto}</td>
                    <td class="p-2 align-top">
                      <select data-z4ml-sel="${gi}" class="px-2 py-1 border rounded-lg bg-white mono text-[11px] max-w-[320px]">
                        ${opts.map((m) => `<option value="${C.escapeHtml(m.memberId)}" ${m.memberId === g.suggestedMemberId ? 'selected' : ''}>${C.escapeHtml(memberLabel(m))}</option>`).join('')}
                      </select>
                    </td>
                  </tr>`;
                }
                // 同名多位（ambiguous）或衝突（conflict）：展開逐筆拆分指定
                return `
                  <tr data-z4ml-group="${gi}" data-z4ml-mode="${g.mode}" class="bg-amber-50/70">
                    <td class="p-2 text-center align-top"><span class="text-amber-700 font-black">拆分</span></td>
                    <td class="p-2 font-black whitespace-nowrap align-top text-amber-950">${C.escapeHtml(g.name)}</td>
                    <td class="p-2 align-top" colspan="2">
                      <div class="flex flex-wrap items-center gap-1.5">
                        ${modeBadge[g.mode]}
                        <span class="text-[11px] text-slate-600">共 ${g.rows.length} 筆無身分證紀錄，請於下方逐筆指定歸戶會員</span>
                      </div>
                    </td>
                    <td class="p-2 align-top text-right">
                      <select data-z4ml-bulk="${gi}" class="px-2 py-1 border border-amber-300 rounded-lg bg-white mono text-[11px] max-w-[320px]">
                        <option value="">⚡ 整組批次套用同一會員（選用）</option>
                        ${g.members.map((m) => `<option value="${C.escapeHtml(m.memberId)}">${C.escapeHtml(memberLabel(m))}</option>`).join('')}
                      </select>
                    </td>
                  </tr>
                  ${g.rows.map((h, ri) => {
                    const rowMeta = [
                      h.bibNumber ? `#${h.bibNumber}` : '',
                      C.normalizeGenderCode(h.gender) || '',
                      C.normalizeExcelDate(h.birthday) || '',
                      h.city || ''
                    ].filter(Boolean).join(' · ');
                    const matchedMembers = g.members.filter((m) => isRowCompatibleWithMember(h, m));
                    const recId = matchedMembers.length === 1 ? String(matchedMembers[0].memberId) : '';
                    return `
                    <tr data-z4ml-group="${gi}" data-z4ml-mode="${g.mode}" class="bg-amber-50/25">
                      <td class="p-1.5 text-center text-slate-400">↳</td>
                      <td class="p-1.5 text-[11px] text-slate-500 mono whitespace-nowrap">${C.escapeHtml(C.normalizeExcelDate(h.eventDate) || h.eventDate || '-')}</td>
                      <td class="p-1.5" colspan="2">
                        <div class="font-bold text-slate-800">${C.escapeHtml(h.eventName || '-')} <span class="text-slate-500 font-normal">(${C.escapeHtml(h.categoryName || '-')})</span></div>
                        ${rowMeta ? `<div class="text-[10px] text-slate-500 mono">${C.escapeHtml(rowMeta)}</div>` : ''}
                      </td>
                      <td class="p-1.5">
                        <select data-z4ml-row-sel="${gi}:${ri}" class="w-full px-2 py-1 border border-slate-300 rounded-lg bg-white mono text-[11px] max-w-[360px]">
                          <option value="">— 略過（暫不歸戶）—</option>
                          ${g.members.map((m) => {
                            const isRec = recId && String(m.memberId) === recId;
                            return `<option value="${C.escapeHtml(m.memberId)}">${isRec ? '★推薦 ' : ''}${C.escapeHtml(memberLabel(m))}</option>`;
                          }).join('')}
                          <option value="__MANUAL_ID__">✏️ 手動輸入身分證／護照歸戶…</option>
                          <option value="__INDIV_NEW__">🆕 確認為獨立跑者（不併入現有同名者）</option>
                        </select>
                        <input type="text" data-z4ml-manual-id="${gi}:${ri}" placeholder="輸入身分證／護照號（自動轉加密雜湊，不存明碼）" class="hidden mt-1 w-full px-2 py-1 border border-indigo-400 rounded-lg bg-indigo-50/40 mono text-[11px] max-w-[360px]" />
                      </td>
                    </tr>`;
                  }).join('')}`;
              }).join('')}
            </tbody>
          </table>
        </div>
        <div class="px-4 py-3 border-t bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <span class="text-[11px] text-slate-600">✅ 「唯一符合」已預設勾選；同名多位請於各場下拉指定對應會員（標有 <b>★推薦</b> 表示性別／生日唯一相符）。</span>
          <div class="flex gap-2">
            <button type="button" data-z4ml-close="1" class="px-4 py-2 rounded-xl bg-white border hover:bg-slate-100 font-bold">取消</button>
            <button type="button" id="btnZ4MlApply" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black shadow">🔗 確認歸戶</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelectorAll('[data-z4ml-close]').forEach((b) => { b.onclick = close; });
    modal.querySelectorAll('[data-z4ml-filter]').forEach((btn) => {
      btn.onclick = () => {
        const mode = btn.dataset.z4mlFilter;
        modal.querySelectorAll('[data-z4ml-filter]').forEach((b) => {
          const active = b.dataset.z4mlFilter === mode;
          b.className = active
            ? 'px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold'
            : 'px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-50';
        });
        modal.querySelectorAll('tbody tr[data-z4ml-mode]').forEach((tr) => {
          const hide = mode === 'issues' && tr.dataset.z4mlMode === 'auto';
          tr.classList.toggle('hidden', hide);
        });
      };
    });
    modal.querySelectorAll('[data-z4ml-sel]').forEach((sel) => {
      sel.onchange = () => {
        const chk = modal.querySelector(`[data-z4ml-chk="${sel.dataset.z4mlSel}"]`);
        if (chk) chk.checked = Boolean(sel.value);
      };
    });
    modal.querySelectorAll('[data-z4ml-row-sel]').forEach((sel) => {
      sel.onchange = () => {
        const key = sel.dataset.z4mlRowSel;
        const inp = modal.querySelector(`[data-z4ml-manual-id="${key}"]`);
        if (inp) {
          const show = sel.value === '__MANUAL_ID__';
          inp.classList.toggle('hidden', !show);
          if (show) inp.focus();
        }
      };
    });
    modal.querySelectorAll('[data-z4ml-bulk]').forEach((sel) => {
      sel.onchange = () => {
        const gi = sel.dataset.z4mlBulk;
        const val = sel.value;
        if (!val) return;
        modal.querySelectorAll(`[data-z4ml-row-sel^="${gi}:"]`).forEach((rSel) => {
          rSel.value = val;
          const inp = modal.querySelector(`[data-z4ml-manual-id="${rSel.dataset.z4mlRowSel}"]`);
          if (inp) inp.classList.add('hidden');
        });
      };
    });
    modal.querySelector('#btnZ4MlApply').onclick = async () => {
      const changed = [];
      let skipped = 0;
      let missingManual = 0;
      groups.forEach((g, gi) => {
        if (g.mode === 'auto') {
          const chk = modal.querySelector(`[data-z4ml-chk="${gi}"]`);
          if (!chk || !chk.checked) return;
          const mid = modal.querySelector(`[data-z4ml-sel="${gi}"]`)?.value || '';
          const member = g.members.find((m) => String(m.memberId) === mid);
          if (!member) { skipped += g.rows.length; return; }
          changed.push(...C.applyMemberToHistoryRows(g.rows, member));
        } else {
          g.rows.forEach((row, ri) => {
            const key = `${gi}:${ri}`;
            const mid = modal.querySelector(`[data-z4ml-row-sel="${key}"]`)?.value || '';
            if (!mid) { skipped++; return; }
            if (mid === '__MANUAL_ID__') {
              const manualRaw = String(modal.querySelector(`[data-z4ml-manual-id="${key}"]`)?.value || '').trim().toUpperCase();
              if (manualRaw.length < 4) { missingManual++; return; }
              changed.push(...C.applyMemberToHistoryRows([row], { idCard: manualRaw }));
              return;
            }
            if (mid === '__INDIV_NEW__') {
              changed.push(...C.applyMemberToHistoryRows([row], { idCardHash: C.makeIndividualHistoryHash(row) }));
              return;
            }
            const member = g.members.find((m) => String(m.memberId) === mid);
            if (!member) { skipped++; return; }
            changed.push(...C.applyMemberToHistoryRows([row], member));
          });
        }
      });
      if (missingManual > 0) {
        App.toast(`⚠️ 有 ${missingManual} 筆選擇了「手動輸入身分證」但尚未填寫有效號碼（至少 4 碼）`, 'warn');
        return;
      }
      if (!changed.length) {
        App.toast(skipped ? '⚠️ 尚未指定要歸戶的會員' : '未勾選或指定任何項目', 'warn');
        return;
      }
      if (!confirm(`確定將 ${changed.length} 筆歷年紀錄歸戶到對應會員嗎？`)) return;
      App.State._dataRev = (App.State._dataRev || 0) + 1;
      await C.TurDB.bulkPut('historyResults', changed);
      await App.enqueueSync('batchImportHistory', { rows: changed });
      close();
      App.toast(`✅ 已完成歸戶 ${changed.length} 筆並同步雲端${skipped ? `（${skipped} 筆未指定已略過）` : ''}`, 'success');
      if (typeof onDone === 'function') onDone();
    };
  }

  function openSingleHistoryLinkModal(App, historyRow, onDone) {
    if (!historyRow) return;
    const existing = document.getElementById('z4SingleLinkModal');
    if (existing) existing.remove();
    const groups = C.buildHistoryMemberLinkCandidates([historyRow], App.State.members || [], App.State.participants || []);
    const candidates = groups[0]?.members || [];
    const memberLabel = (m) => {
      const idText = m.idCard ? C.maskIdCard(m.idCard) : `碼..${String(m.idCardHash || '').slice(-6)}`;
      const extra = m.sampleEvent ? `｜曾跑:${m.sampleEvent.slice(0, 16)}` : (m.city ? `｜${m.city}` : '');
      return `[${m.sourceLabel || '會員'}] ${idText}｜${C.normalizeGenderCode(m.gender) || '-'}｜${C.normalizeExcelDate(m.birthday) || '生日未填'}${extra}`;
    };
    const dStr = C.normalizeExcelDate(historyRow.eventDate) || historyRow.eventDate || '-';
    const modal = document.createElement('div');
    modal.id = 'z4SingleLinkModal';
    modal.className = 'fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-3 sm:p-4';
    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden text-xs">
        <div class="px-4 py-3 bg-indigo-900 text-white flex items-center justify-between gap-2">
          <div class="font-black text-sm">🔗 單筆歷年紀錄補歸戶</div>
          <button type="button" data-z4sl-close="1" class="px-2 py-1 rounded-lg hover:bg-white/10 font-bold">✕</button>
        </div>
        <div class="p-4 space-y-3">
          <div class="p-3 rounded-xl bg-slate-50 border text-slate-700 space-y-1">
            <div class="font-black text-sm text-slate-900">${C.escapeHtml(historyRow.name || '-')} <span class="mono text-xs text-slate-500">${C.escapeHtml(historyRow.bibNumber ? `#${historyRow.bibNumber}` : '')}</span></div>
            <div>${C.escapeHtml(dStr)} · ${C.escapeHtml(historyRow.eventName || '-')} (${C.escapeHtml(historyRow.categoryName || '-')})</div>
            <div class="text-[11px] text-slate-500">性別：${C.escapeHtml(C.normalizeGenderCode(historyRow.gender) || '未填')}｜生日：${C.escapeHtml(C.normalizeExcelDate(historyRow.birthday) || '未填')}｜城市：${C.escapeHtml(historyRow.city || '未填')}</div>
          </div>
          <div class="space-y-1.5">
            <label class="block font-bold text-slate-700">選擇歸戶方式</label>
            <select id="z4SlSelect" class="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white mono text-xs">
              ${candidates.map((m) => `<option value="${C.escapeHtml(m.memberId)}">${C.escapeHtml(memberLabel(m))}</option>`).join('')}
              <option value="__MANUAL_ID__" ${candidates.length ? '' : 'selected'}>✏️ 手動輸入身分證／護照歸戶（自動轉加密雜湊）</option>
              <option value="__INDIV_NEW__">🆕 確認為獨立跑者（另立專屬識別碼，不併入他人）</option>
            </select>
            <input type="text" id="z4SlManualInput" placeholder="請輸入身分證字號或護照號（至少 4 碼，不存明碼）" class="${candidates.length ? 'hidden' : ''} w-full px-3 py-2 border border-indigo-400 rounded-xl bg-indigo-50/40 mono text-xs" />
          </div>
        </div>
        <div class="px-4 py-3 border-t bg-slate-50 flex justify-end gap-2">
          <button type="button" data-z4sl-close="1" class="px-4 py-2 rounded-xl bg-white border hover:bg-slate-100 font-bold">取消</button>
          <button type="button" id="btnZ4SlSave" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black shadow">✅ 確認歸戶</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelectorAll('[data-z4sl-close]').forEach((b) => { b.onclick = close; });
    const sel = modal.querySelector('#z4SlSelect');
    const inp = modal.querySelector('#z4SlManualInput');
    sel.onchange = () => {
      const show = sel.value === '__MANUAL_ID__';
      inp.classList.toggle('hidden', !show);
      if (show) inp.focus();
    };
    modal.querySelector('#btnZ4SlSave').onclick = async () => {
      const val = sel.value;
      let target = null;
      if (val === '__MANUAL_ID__') {
        const rawId = String(inp.value || '').trim().toUpperCase();
        if (rawId.length < 4) return App.toast('請輸入有效的身分證或護照號（至少 4 碼）', 'warn');
        target = { idCard: rawId };
      } else if (val === '__INDIV_NEW__') {
        target = { idCardHash: C.makeIndividualHistoryHash(historyRow) };
      } else {
        target = candidates.find((m) => String(m.memberId) === val) || null;
      }
      const changed = C.applyMemberToHistoryRows([historyRow], target);
      if (!changed.length) return App.toast('無法套用歸戶（請確認資料）', 'warn');
      App.State._dataRev = (App.State._dataRev || 0) + 1;
      await C.TurDB.put('historyResults', historyRow);
      await App.enqueueSync('saveHistory', { history: historyRow });
      close();
      App.toast(`✅ 已完成「${historyRow.name}」單筆歸戶並同步雲端`, 'success');
      if (typeof onDone === 'function') onDone();
    };
  }

  function renderZone4(App) {
    const box = $('#view-zone4');
    if (App.State.currentUser?.role !== 'super_admin') {
      box.innerHTML = '<div class="bg-rose-50 text-rose-700 p-6 rounded-xl font-bold text-center">⛔ 權限不足：歷年活動成績匯入及匯出僅限最高權限管理員存取。</div>';
      return;
    }
    const isHisW800 = (h) => C.resolveHistoryWarrior800(h);
    const warriors = App.State.historyResults.filter((h) => isHisW800(h));
    const currentYear = getZ4CurrentYear();

    // 整理已存檔歷屆資料的年度與活動清單（永遠保留當年度，避免當年度尚無資料時自動展開全歷屆）
    const yearSet = new Set([currentYear]);
    App.State.historyResults.forEach((h) => {
      const d = C.normalizeExcelDate(h.eventDate) || String(h.eventDate || '').slice(0, 10);
      const m = d.match(/^(\d{4})/);
      if (m) yearSet.add(m[1]);
    });
    const years = [...yearSet].sort((a, b) => b.localeCompare(a));
    if (z4Filter.year !== 'all' && !years.includes(z4Filter.year)) z4Filter.year = currentYear;

    const evNameSet = new Set();
    App.State.historyResults.forEach((h) => {
      const d = C.normalizeExcelDate(h.eventDate) || String(h.eventDate || '').slice(0, 10);
      const y = (d.match(/^(\d{4})/) || [])[1] || '';
      if (z4Filter.year !== 'all' && y !== z4Filter.year) return;
      if (h.eventName) evNameSet.add(h.eventName);
    });
    const evNames = [...evNameSet].sort((a, b) => a.localeCompare(b));
    if (z4Filter.eventName !== 'all' && !evNames.includes(z4Filter.eventName)) z4Filter.eventName = 'all';

    const z4Tab = App.State.z4ActiveTab === 'query' ? 'query' : 'import';
    App.State.z4ActiveTab = z4Tab;

    box.innerHTML = `
      <!-- 頂部單行頁籤（不標示數字） -->
      <div class="bg-white p-2.5 rounded-2xl border shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="tur-single-row-tabs">
          <button type="button" data-z4tab="import" class="sub-pill ${z4Tab === 'import' ? 'active' : ''} px-3.5 py-1.5 rounded-lg bg-slate-100 font-bold text-slate-700">18欄智慧匯入</button>
          <button type="button" data-z4tab="query" class="sub-pill ${z4Tab === 'query' ? 'active' : ''} px-3.5 py-1.5 rounded-lg bg-slate-100 font-bold text-slate-700">歷年查詢與匯出</button>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" id="btnHisDlXlsx" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-sm">📥 下載範本</button>
          ${(() => {
            const linkGroups = C.buildHistoryMemberLinkCandidates(App.State.historyResults, App.State.members || [], App.State.participants || []);
            const linkRows = linkGroups.reduce((s, g) => s + g.rows.length, 0);
            return `<button type="button" id="btnZ4MemberLink" class="px-3 py-1.5 rounded-lg ${linkRows ? 'bg-indigo-600 hover:bg-indigo-500 text-white' : 'bg-slate-100 text-slate-500 border'} font-bold shadow-sm" title="自動掃描無身分證歷年紀錄並比對會員與報名表單，一鍵回填身分證歸戶">🔗 補歸戶 (${linkRows})</button>`;
          })()}
        </div>
      </div>

      <div id="z4-panel-import" class="z4-panel space-y-3 text-xs ${z4Tab === 'import' ? '' : 'hidden'}">
        <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-3">
          <details class="rounded-xl border border-amber-300 overflow-hidden">
            <summary class="px-3 py-2 bg-slate-900 text-white font-bold cursor-pointer flex items-center justify-between">
              <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-amber-300">▶</span><span>ℹ️ 18 欄匯入格式與規則說明</span></span>
              <span class="text-[11px] text-amber-300">展開</span>
            </summary>
            <div class="px-3 py-1.5 bg-amber-50/70 border-b text-[11px] text-slate-700">採用統一 18 欄標準 Excel 格式（匯入範本與查詢匯出一致）；完賽狀態為 FINISH / 完賽即點亮前台證書。</div>
            <div class="overflow-x-auto">
              <table class="w-full text-[11px] text-left bg-white">
                <thead class="bg-amber-50 border-b">
                  <tr>
                    <th class="p-1.5 text-center w-12">序</th>
                    <th class="p-1.5">欄位名稱</th>
                    <th class="p-1.5 w-16">必填</th>
                    <th class="p-1.5">範例</th>
                    <th class="p-1.5">說明</th>
                  </tr>
                </thead>
                <tbody class="divide-y">
                  ${(C.HISTORY_IMPORT_SPEC || []).map((s) => `
                    <tr>
                      <td class="p-1.5 text-center mono font-black text-amber-700">${s.order}</td>
                      <td class="p-1.5 font-bold">${C.escapeHtml(s.label)}</td>
                      <td class="p-1.5">${s.required ? '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">必填*</span>' : '<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">選填</span>'}</td>
                      <td class="p-1.5 mono text-slate-800">${C.escapeHtml(s.example)}</td>
                      <td class="p-1.5 text-slate-600">${C.escapeHtml(s.desc)}</td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </details>

          <div class="p-3 rounded-xl bg-gradient-to-r from-indigo-50 via-sky-50 to-emerald-50 border-2 border-indigo-200 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-black text-sm text-indigo-950">🧙‍♂️ 外部 Excel / CSV 智慧匯入與線上校對精靈</div>
              ${z4Wizard.fileName ? '<button type="button" id="btnZ4WizReset" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold">✖ 清除重選</button>' : ''}
            </div>
            <div class="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-xl border">
              <input id="hisFileInput" type="file" accept=".xlsx,.xls,.csv" class="text-xs" />
              <span id="hisSelectedFileLabel" class="text-[11px] font-bold text-indigo-900">${z4Wizard.fileName ? `✅ 已載入：${C.escapeHtml(z4Wizard.fileName)}（${z4Wizard.sheets.length} 個工作表／解析 ${z4Wizard.items.length} 筆）` : '上傳任意計時公司或主辦單位之成績表（.xlsx / .xls / .csv）'}</span>
            </div>
            <div id="z4WizardMount" class="${z4Wizard.fileName ? '' : 'hidden'} space-y-3"></div>
          </div>
        </div>
      </div>

      <div id="z4-panel-query" class="z4-panel space-y-3 ${z4Tab === 'query' ? '' : 'hidden'}">
      <!-- 已匯入歷年活動場次清單（預設當年度） -->
      ${(() => {
        const grpEvMap = new Map();
        App.State.historyResults.forEach((h) => {
          const dStr = C.normalizeExcelDate(h.eventDate) || String(h.eventDate || '-');
          const yr = (dStr.match(/^(\d{4})/) || [])[1] || '未知';
          const key = `${dStr}::${h.eventName || ''}`;
          if (!grpEvMap.has(key)) grpEvMap.set(key, { key, year: yr, eventDate: dStr || '-', eventName: h.eventName || '未命名活動', total: 0, finishCnt: 0, w800: 0 });
          const g = grpEvMap.get(key);
          g.total++;
          if (C.isFinishedStatus(h.status)) g.finishCnt++;
          if (isHisW800(h)) g.w800++;
        });
        const allGrpEvList = [...grpEvMap.values()].sort((a, b) => String(b.eventDate).localeCompare(String(a.eventDate)));
        if (z4EvFilter.year !== 'all' && !years.includes(z4EvFilter.year)) z4EvFilter.year = currentYear;
        const evScopedNames = [...new Set(allGrpEvList.filter((g) => z4EvFilter.year === 'all' || g.year === z4EvFilter.year).map((g) => g.eventName))].sort((a, b) => a.localeCompare(b));
        if (z4EvFilter.eventName !== 'all' && !evScopedNames.includes(z4EvFilter.eventName)) z4EvFilter.eventName = 'all';
        const evQ = String(z4EvFilter.q || '').trim().toUpperCase();
        const grpEvList = allGrpEvList.filter((g) => {
          if (z4EvFilter.year !== 'all' && g.year !== z4EvFilter.year) return false;
          if (z4EvFilter.eventName !== 'all' && g.eventName !== z4EvFilter.eventName) return false;
          if (z4EvFilter.w800Mode === 'w800' && g.w800 === 0) return false;
          if (z4EvFilter.w800Mode === 'normal' && g.w800 > 0) return false;
          if (evQ && !`${g.eventDate} ${g.eventName}`.toUpperCase().includes(evQ)) return false;
          return true;
        });
        return `
        <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-2.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <h3 class="font-black text-sm text-slate-900">📋 已匯入歷年活動場次（顯示 ${grpEvList.length} / 共 ${allGrpEvList.length} 場・${App.State.historyResults.length} 筆）</h3>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" id="btnZ4BatchDelEvents" class="hidden px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black shadow-sm">🗑️ 批次刪除已選場次 (0)</button>
              <span class="text-[11px] text-slate-500">預設顯示 ${currentYear} 年度，可勾選多場一次刪除</span>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 bg-slate-50 p-2.5 rounded-xl border">
            <select id="z4EvFilterYear" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
              ${years.map((y) => `<option value="${y}" ${z4EvFilter.year === y ? 'selected' : ''}>${y} 年度${y === currentYear ? '（當年度）' : ''}</option>`).join('')}
              <option value="all" ${z4EvFilter.year === 'all' ? 'selected' : ''}>全部年度</option>
            </select>
            <select id="z4EvFilterEvent" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold max-w-[260px]">
              <option value="all" ${z4EvFilter.eventName === 'all' ? 'selected' : ''}>全部場次（${evScopedNames.length} 場）</option>
              ${evScopedNames.map((n) => `<option value="${C.escapeHtml(n)}" ${z4EvFilter.eventName === n ? 'selected' : ''}>${C.escapeHtml(n)}</option>`).join('')}
            </select>
            <select id="z4EvFilterW800" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
              <option value="all" ${z4EvFilter.w800Mode === 'all' ? 'selected' : ''}>全部標示</option>
              <option value="w800" ${z4EvFilter.w800Mode === 'w800' ? 'selected' : ''}>🏅 僅八百壯士場次</option>
              <option value="normal" ${z4EvFilter.w800Mode === 'normal' ? 'selected' : ''}>一般場次</option>
            </select>
            <input id="z4EvFilterSearch" type="text" value="${C.escapeHtml(z4EvFilter.q)}" placeholder="🔎 搜尋日期 / 活動名稱" class="flex-1 min-w-[160px] px-2.5 py-1.5 border rounded-lg bg-white" />
            <button type="button" id="btnZ4EvResetFilter" class="px-2.5 py-1.5 rounded-lg bg-white border hover:bg-slate-100 font-bold text-slate-600">↺ 重設</button>
          </div>
          <div class="overflow-x-auto max-h-72">
            <table class="w-full text-left">
              <thead class="bg-slate-100 sticky top-0">
                <tr>
                  <th class="p-2 w-8 text-center"><input type="checkbox" id="z4EvSelectAll" class="accent-rose-600 cursor-pointer" title="全選目前篩選場次" /></th>
                  <th class="p-2">活動日期</th>
                  <th class="p-2">歷年活動名稱</th>
                  <th class="p-2 text-right">匯入 / 完賽</th>
                  <th class="p-2">八百壯士標示</th>
                  <th class="p-2 text-right">整場操作</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                ${grpEvList.map((g) => `
                  <tr class="hover:bg-slate-50">
                    <td class="p-2 text-center"><input type="checkbox" data-z4-ev-chk="1" data-ev-date="${C.escapeHtml(g.eventDate)}" data-ev-name="${C.escapeHtml(g.eventName)}" data-ev-cnt="${g.total}" class="accent-rose-600 cursor-pointer" /></td>
                    <td class="p-2 mono whitespace-nowrap">${C.escapeHtml(g.eventDate)}</td>
                    <td class="p-2 font-black text-slate-900">${C.escapeHtml(g.eventName)}</td>
                    <td class="p-2 mono text-right font-bold">${g.total} / <span class="text-emerald-700">${g.finishCnt}</span></td>
                    <td class="p-2 whitespace-nowrap">${(g.w800 > 0 && g.w800 === g.total)
                      ? `<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white font-black">🏅 本場為八百壯士（${g.w800} 人）</span>`
                      : (g.w800 > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-black">🏅 含八百壯士 ${g.w800} / ${g.total} 人</span>` : '<span class="text-slate-400">一般場次</span>')}</td>
                    <td class="p-2 text-right whitespace-nowrap">
                      <div class="inline-flex flex-wrap items-center justify-end gap-1">
                        <button type="button" data-his-export-duv="HIS::${C.escapeHtml(g.eventDate)}::${C.escapeHtml(g.eventName)}" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black">🌍 匯出 DUV</button>
                        <button type="button" data-his-open-z2="HIS::${C.escapeHtml(g.eventDate)}::${C.escapeHtml(g.eventName)}" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black">🏆 證書/核發</button>
                        ${g.w800 < g.total ? `<button type="button" data-his-event-w800-set="1" data-his-event-date="${C.escapeHtml(g.eventDate)}" data-his-event-name="${C.escapeHtml(g.eventName)}" class="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950 font-black">🏅 全場標示壯士</button>` : ''}
                        ${g.w800 > 0 ? `<button type="button" data-his-event-w800-set="0" data-his-event-date="${C.escapeHtml(g.eventDate)}" data-his-event-name="${C.escapeHtml(g.eventName)}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 font-bold">☆ 全場取消壯士</button>` : ''}
                        <button type="button" data-his-rename-event-date="${C.escapeHtml(g.eventDate)}" data-his-rename-event-name="${C.escapeHtml(g.eventName)}" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-bold">✏️ 改名</button>
                        <button type="button" data-his-del-event-date="${C.escapeHtml(g.eventDate)}" data-his-del-event-name="${C.escapeHtml(g.eventName)}" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold">🗑️ 刪除整場</button>
                      </div>
                    </td>
                  </tr>`).join('') || `<tr><td colspan="6" class="p-5 text-center text-slate-400">${z4EvFilter.year === 'all' ? '尚無歷年活動場次' : `${z4EvFilter.year} 年度尚無匯入場次（可切換上方年度查看歷屆）`}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>`;
      })()}

      <!-- 多條件交叉查詢 + 歷屆資料庫總覽（預設當年度） -->
      <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-black text-sm text-rose-900">🏅 歷屆資料庫交叉查詢（八百壯士 ${warriors.length} 筆 / 全歷屆 ${App.State.historyResults.length} 筆）</h3>
          <span id="z4HistoryCount" class="mono text-[11px] font-bold text-slate-600"></span>
        </div>
        <div class="flex flex-wrap items-center gap-2 bg-slate-50 p-2.5 rounded-xl border">
          <select id="z4FilterYear" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
            ${years.map((y) => `<option value="${y}" ${z4Filter.year === y ? 'selected' : ''}>${y} 年度${y === currentYear ? '（當年度）' : ''}</option>`).join('')}
            <option value="all" ${z4Filter.year === 'all' ? 'selected' : ''}>全部年度</option>
          </select>
          <select id="z4FilterEvent" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold max-w-[260px]">
            <option value="all" ${z4Filter.eventName === 'all' ? 'selected' : ''}>全部活動名稱</option>
            ${evNames.map((n) => `<option value="${C.escapeHtml(n)}" ${z4Filter.eventName === n ? 'selected' : ''}>${C.escapeHtml(n)}</option>`).join('')}
          </select>
          <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border bg-white cursor-pointer font-black text-rose-700">
            <input type="checkbox" id="z4FilterW800" ${z4Filter.onlyW800 ? 'checked' : ''} class="accent-rose-600" />
            <span>🏅 僅顯示八百壯士</span>
          </label>
          <input id="z4FilterSearch" type="text" value="${C.escapeHtml(z4Filter.q)}" placeholder="🔎 搜尋姓名 / 編號 / 組別 / 活動" class="flex-1 min-w-[170px] px-2.5 py-1.5 border rounded-lg bg-white" />
          <button type="button" id="btnZ4ResetFilter" class="px-2.5 py-1.5 rounded-lg bg-white border hover:bg-slate-100 font-bold text-slate-600">↺ 重設</button>
          ${App.State.currentUser?.role === 'super_admin' ? '<button type="button" id="btnZ4ExportFilteredXlsx" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black shadow-sm" title="僅最高權限管理員可匯出完整 18 欄查詢結果（含統計摘要）">📊 匯出查詢 Excel (0 筆)</button>' : ''}
        </div>
        <div class="overflow-x-auto max-h-96">
          <table class="w-full text-left">
            <thead class="bg-slate-900 text-white sticky top-0">
              <tr><th class="p-2">活動日期</th><th class="p-2">活動名稱</th><th class="p-2">姓名 / 編號</th><th class="p-2">組別</th><th class="p-2">里程 / 圈數</th><th class="p-2">完賽時間</th><th class="p-2">總 / 組名次</th><th class="p-2">狀態</th><th class="p-2">八百壯士標註</th></tr>
            </thead>
            <tbody id="z4HistoryTbody" class="divide-y"></tbody>
          </table>
        </div>
        <div id="z4HistoryPager" class="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-600"></div>
      </div>
      </div>`;

    $$('[data-z4tab]').forEach((b) => {
      b.onclick = () => {
        const t = b.dataset.z4tab;
        App.State.z4ActiveTab = t;
        $$('[data-z4tab]').forEach((x) => x.classList.toggle('active', x.dataset.z4tab === t));
        $$('.z4-panel').forEach((p) => p.classList.add('hidden'));
        $(`#z4-panel-${t}`)?.classList.remove('hidden');
      };
    });

    const buildHisSampleRows = () => C.buildHistory18SampleRows();

    if (!z4Filter.page) z4Filter.page = 1;
    z4Filter.pageSize = 50;

    const renderZ4HistoryRows = () => {
      const filtered = C.filterHistoryResults(App.State.historyResults, z4Filter);

      const expBtn = $('#btnZ4ExportFilteredXlsx');
      if (expBtn) {
        expBtn.textContent = `📊 匯出查詢 Excel (${filtered.length} 筆)`;
        expBtn.disabled = filtered.length === 0;
      }

      const pageSize = 50;
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (z4Filter.page > totalPages) z4Filter.page = totalPages;
      if (z4Filter.page < 1) z4Filter.page = 1;
      const startIdx = (z4Filter.page - 1) * pageSize;
      const pageRows = filtered.slice(startIdx, startIdx + pageSize);

      const cntEl = $('#z4HistoryCount');
      if (cntEl) {
        cntEl.textContent = filtered.length
          ? `符合 ${filtered.length} / ${App.State.historyResults.length} 筆（本頁顯示第 ${startIdx + 1}–${startIdx + pageRows.length} 筆）`
          : `符合 0 / ${App.State.historyResults.length} 筆`;
      }

      const tbody = $('#z4HistoryTbody');
      if (!tbody) return;
      tbody.innerHTML = pageRows.map((h) => {
        const okFin = C.isFinishedStatus(h.status);
        const w800On = isHisW800(h);
        const hasIdHash = Boolean(C.normalizeIdCardHash(h.idCardHash));
        const dStr = C.normalizeExcelDate(h.eventDate) || String(h.eventDate || '-');
        return `
          <tr class="${w800On ? 'bg-amber-50/60' : 'hover:bg-slate-50'}">
            <td class="p-2 mono whitespace-nowrap">${C.escapeHtml(dStr)}</td>
            <td class="p-2 font-semibold">${C.escapeHtml(h.eventName || '-')}</td>
            <td class="p-2 whitespace-nowrap"><span class="font-black">${C.escapeHtml(h.name || '-')}</span> <span class="mono text-[11px] text-slate-500">${C.escapeHtml(h.bibNumber || '')}</span>${hasIdHash ? '' : ` <button type="button" data-his-single-link="${C.escapeHtml(h.historyId)}" class="ml-1 px-1.5 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-700 font-bold text-[10px]" title="此筆缺識別碼，點擊立即單筆歸戶或標記為獨立跑者">🔗 補歸戶</button>`}</td>
            <td class="p-2 whitespace-nowrap">${C.escapeHtml(h.categoryName || '-')}</td>
            <td class="p-2 mono font-bold whitespace-nowrap">${h.distanceKm ? `${C.formatDistanceKm(h.distanceKm)} km` : '-'}${h.lapCount ? ` / ${h.lapCount} 圈` : ''}</td>
            <td class="p-2 mono whitespace-nowrap">${C.escapeHtml(C.normalizeFinishTime(h.finishTime) || h.finishTime || '-')}</td>
            <td class="p-2 mono whitespace-nowrap">${C.escapeHtml(h.overallRank || '-')} / ${C.escapeHtml(h.catRank || '-')}</td>
            <td class="p-2 whitespace-nowrap">${okFin
              ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">✅ FINISH</span>'
              : `<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold text-[10px]">${C.escapeHtml(h.status || 'DNF')}</span>`}</td>
            <td class="p-2 whitespace-nowrap">
              <button type="button" data-his-saved-w800="${C.escapeHtml(h.historyId)}" class="px-2 py-0.5 rounded-full font-bold text-[11px] border ${w800On ? 'bg-rose-600 border-rose-700 text-white' : 'bg-white border-slate-300 text-slate-500 hover:bg-amber-50'}">${w800On ? '🏅 八百壯士 ✓' : '☆ 標示壯士'}</button>
            </td>
          </tr>`;
      }).join('') || '<tr><td colspan="9" class="p-6 text-center text-slate-400">查無符合交叉篩選條件之歷年紀錄</td></tr>';

      const pager = $('#z4HistoryPager');
      if (pager) {
        pager.innerHTML = `
          <div class="flex items-center gap-1.5">
            <span class="font-bold text-slate-600">每頁顯示 50 筆</span>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" id="btnZ4PrevPage" ${z4Filter.page <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg border bg-white hover:bg-slate-100 font-bold disabled:opacity-40">◀ 上一頁</button>
            <span class="mono font-bold px-2">第 ${z4Filter.page} / ${totalPages} 頁</span>
            <button type="button" id="btnZ4NextPage" ${z4Filter.page >= totalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg border bg-white hover:bg-slate-100 font-bold disabled:opacity-40">下一頁 ▶</button>
          </div>`;
        const prevBtn = $('#btnZ4PrevPage');
        if (prevBtn) prevBtn.onclick = () => { if (z4Filter.page > 1) { z4Filter.page--; renderZ4HistoryRows(); } };
        const nextBtn = $('#btnZ4NextPage');
        if (nextBtn) nextBtn.onclick = () => { if (z4Filter.page < totalPages) { z4Filter.page++; renderZ4HistoryRows(); } };
      }

      $$('[data-his-saved-w800]').forEach((b) => {
        b.onclick = async () => {
          const h = App.State.historyResults.find((x) => x.historyId === b.dataset.hisSavedW800);
          if (!h) return;
          h.isWarrior800 = !C.resolveHistoryWarrior800(h);
          App.State._dataRev = (App.State._dataRev || 0) + 1;
          await C.TurDB.put('historyResults', h);
          await App.enqueueSync('saveHistory', { history: h });
          renderZ4HistoryRows();
          App.toast(h.isWarrior800 ? `🏅 已標示「${h.name}」為八百壯士` : `已取消「${h.name}」的八百壯士標示`, 'info');
        };
      });
      $$('[data-his-single-link]').forEach((b) => {
        b.onclick = () => {
          const h = App.State.historyResults.find((x) => x.historyId === b.dataset.hisSingleLink);
          if (!h) return;
          openSingleHistoryLinkModal(App, h, () => renderZone4(App));
        };
      });
    };

    renderZ4HistoryRows();
    $('#z4FilterYear').onchange = (e) => { z4Filter.year = e.target.value; z4Filter.eventName = 'all'; z4Filter.page = 1; renderZone4(App); };
    $('#z4FilterEvent').onchange = (e) => { z4Filter.eventName = e.target.value; z4Filter.page = 1; renderZ4HistoryRows(); };
    $('#z4FilterW800').onchange = (e) => { z4Filter.onlyW800 = e.target.checked; z4Filter.page = 1; renderZ4HistoryRows(); };
    C.bindFastInput($('#z4FilterSearch'), (e) => { z4Filter.q = e.target.value; z4Filter.page = 1; renderZ4HistoryRows(); }, 150);
    $('#btnZ4ResetFilter').onclick = () => {
      z4Filter.year = currentYear; z4Filter.eventName = 'all'; z4Filter.onlyW800 = false; z4Filter.q = ''; z4Filter.page = 1;
      renderZone4(App);
    };

    if ($('#btnZ4ExportFilteredXlsx')) {
      $('#btnZ4ExportFilteredXlsx').onclick = async () => {
        if (App.State.currentUser?.role !== 'super_admin') {
          return App.toast('⛔ 權限不足：匯出含個資之完整歷年成績僅限最高權限管理員執行', 'error');
        }
        const filtered = C.filterHistoryResults(App.State.historyResults, z4Filter);
        if (!filtered.length) return App.toast('目前查詢條件下無資料可匯出', 'warn');
        const exp = await C.buildHistoryQueryExportData({
          filteredRows: filtered,
          filter: z4Filter,
          members: App.State.members || [],
          participants: App.State.participants || [],
          exportDateStr: C.getTodayDateStr()
        });
        await C.ensureExternalLib('xlsx');
        if (global.XLSX) {
          const wb = global.XLSX.utils.book_new();
          const wsDetail = global.XLSX.utils.json_to_sheet(exp.detailRows);
          wsDetail['!cols'] = exp.detailColWidths;
          const wsSummary = global.XLSX.utils.json_to_sheet(exp.summaryRows);
          wsSummary['!cols'] = exp.summaryColWidths;
          global.XLSX.utils.book_append_sheet(wb, wsDetail, '歷年查詢成績明細');
          global.XLSX.utils.book_append_sheet(wb, wsSummary, '查詢條件與統計摘要');
          global.XLSX.writeFile(wb, `${exp.fileBaseName}.xlsx`);
          App.toast(`📊 已匯出完整 18 欄查詢結果 Excel（共 ${exp.stats.total} 筆／涵蓋 ${exp.stats.events} 場）`, 'success');
        } else {
          const headers = Object.keys(exp.detailRows[0] || {});
          const csv = '\uFEFF' + [headers.join(','), ...exp.detailRows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\r\n');
          downloadText(`${exp.fileBaseName}.csv`, csv, 'text/csv;charset=utf-8');
          App.toast(`📄 離線模式已改匯出 18 欄 CSV 查詢結果（共 ${exp.stats.total} 筆）`, 'info');
        }
      };
    }

    if ($('#btnZ4MemberLink')) {
      $('#btnZ4MemberLink').onclick = () => openHistoryMemberLinkModal(App, () => renderZone4(App));
    }
    $('#btnHisDlXlsx').onclick = async () => {
      const rows = buildHisSampleRows();
      await C.ensureExternalLib('xlsx');
      if (global.XLSX) {
        const wb = global.XLSX.utils.book_new();
        const ws = global.XLSX.utils.aoa_to_sheet(rows);
        ws['!cols'] = [
          { wch: 12 }, { wch: 24 }, { wch: 14 }, { wch: 11 }, { wch: 12 }, { wch: 14 },
          { wch: 11 }, { wch: 12 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 10 },
          { wch: 10 }, { wch: 16 }, { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 8 }
        ];
        global.XLSX.utils.book_append_sheet(wb, ws, '歷年成績18欄範本');
        global.XLSX.writeFile(wb, 'TUR_歷年成績18欄標準範本.xlsx');
        App.toast('📥 已下載 18 欄歷年成績標準 Excel 範本 (.xlsx)', 'success');
      } else {
        App.toast('Excel 元件載入失敗，請確認網路連線後重試', 'error');
      }
    };

    const colIndexToLetter = (idx) => {
      let n = Number(idx);
      let s = '';
      while (n >= 0) {
        s = String.fromCharCode((n % 26) + 65) + s;
        n = Math.floor(n / 26) - 1;
      }
      return s || 'A';
    };

    const rebuildWizardFromSheets = (keepMapping = false) => {
      const selectedSheets = z4Wizard.sheets.filter((s) => s.selected);
      if (!selectedSheets.length) {
        z4Wizard.headers = [];
        z4Wizard.sampleRows = [];
        z4Wizard.items = [];
        return;
      }
      const primary = selectedSheets[0];
      const headerRow = Array.isArray(primary.matrix[primary.headerRowIdx]) ? primary.matrix[primary.headerRowIdx] : [];
      const mergedDataRows = [];
      selectedSheets.forEach((sh) => {
        const useSheetAsCat = selectedSheets.length > 1 || (sh.name && !/^sheet\d*$/i.test(sh.name) && !/^工作表\d*$/.test(sh.name));
        for (let r = sh.headerRowIdx + 1; r < sh.matrix.length; r++) {
          const cells = sh.matrix[r];
          if (!Array.isArray(cells) || !cells.some((x) => String(x ?? '').trim() !== '')) continue;
          mergedDataRows.push({ sheetName: useSheetAsCat ? sh.name : '', cells });
        }
      });
      z4Wizard.headers = headerRow;
      z4Wizard.sampleRows = mergedDataRows.slice(0, 8).map((x) => x.cells);

      const autoRes = C.autoMapHistoryColumns(headerRow, z4Wizard.sampleRows);
      z4Wizard.samplesByCol = autoRes.samplesByCol;
      if (!keepMapping) {
        z4Wizard.mapping = { ...autoRes.mapping };
        z4Wizard.sources = { ...autoRes.sources };
      }

      const built = C.validateAndBuildHistoryImportRows({
        rawRows: mergedDataRows,
        mapping: z4Wizard.mapping,
        defaults: z4Wizard.defaults,
        members: App.State.members || [],
        existingHistory: App.State.historyResults || []
      });
      z4Wizard.items = built.items;
      z4Wizard.memberNameIndex = built.memberNameIndex;
      z4Wizard.existingDupIndex = built.existingDupIndex;
      z4Wizard.page = 1;
    };

    const renderZ4Wizard = () => {
      const mount = $('#z4WizardMount');
      if (!mount) return;
      if (!z4Wizard.fileName) {
        mount.classList.add('hidden');
        mount.innerHTML = '';
        return;
      }
      mount.classList.remove('hidden');
      const summary = C.summarizeHistoryImportItems(z4Wizard.items);
      const writableCount = z4Wizard.items.filter((it) => it.level !== 'error' && !(z4Wizard.skipDuplicates && it.isDuplicate)).length;
      const canCommit = (z4Wizard.skipErrors || summary.error === 0) && writableCount > 0;
      const colCount = Math.max(z4Wizard.headers.length, z4Wizard.samplesByCol.length);

      const filteredItems = z4Wizard.onlyIssues
        ? z4Wizard.items.filter((it) => it.level === 'error' || it.level === 'warn')
        : z4Wizard.items;
      const totalPages = Math.max(1, Math.ceil(filteredItems.length / z4Wizard.pageSize));
      if (z4Wizard.page > totalPages) z4Wizard.page = totalPages;
      if (z4Wizard.page < 1) z4Wizard.page = 1;
      const startIdx = (z4Wizard.page - 1) * z4Wizard.pageSize;
      const pageItems = filteredItems.slice(startIdx, startIdx + z4Wizard.pageSize);

      mount.innerHTML = `
        <!-- 步驟 1：共同預設資訊與多工作表合併 -->
        <div class="bg-white p-3 rounded-xl border border-indigo-200 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-black text-indigo-950">① 步驟 1｜檔案預設資訊與工作表選擇（已自動從檔名擷取日期與活動名稱）</div>
            <button type="button" id="btnZ4WizReapplyDef" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold">🔄 套用預設並重新清洗</button>
          </div>
          ${z4Wizard.sheets.length > 0 ? `
            <div class="flex flex-wrap items-center gap-2 p-2 rounded-lg bg-slate-50 border text-[11px]">
              <span class="font-black text-slate-700">📑 勾選要合併匯入的工作表（無組別欄時自動以工作表名作組別）：</span>
              ${z4Wizard.sheets.map((sh, sIdx) => `
                <label class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border cursor-pointer font-bold ${sh.selected ? 'border-indigo-500 text-indigo-900' : 'text-slate-500'}">
                  <input type="checkbox" class="z4-wiz-sheet-cb accent-indigo-600" data-sidx="${sIdx}" ${sh.selected ? 'checked' : ''} />
                  <span>${C.escapeHtml(sh.name)}（${Math.max(0, sh.matrix.length - sh.headerRowIdx - 1)} 列）</span>
                </label>`).join('')}
            </div>` : ''}
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <div>
              <label class="font-bold text-slate-600 block mb-0.5">活動日期 (YYYY-MM-DD)</label>
              <input id="z4WizDefDate" type="text" value="${C.escapeHtml(z4Wizard.defaults.eventDate)}" placeholder="2025-11-08" class="w-full px-2.5 py-1.5 border rounded-lg mono bg-white" />
            </div>
            <div class="lg:col-span-2">
              <label class="font-bold text-slate-600 block mb-0.5">活動名稱（檔名已自動去雜訊）</label>
              <input id="z4WizDefEvent" type="text" value="${C.escapeHtml(z4Wizard.defaults.eventName)}" placeholder="2025 南橫超級馬拉松" class="w-full px-2.5 py-1.5 border rounded-lg font-bold bg-white" />
            </div>
            <div>
              <label class="font-bold text-slate-600 block mb-0.5">預設組別（選填）</label>
              <input id="z4WizDefCat" type="text" value="${C.escapeHtml(z4Wizard.defaults.categoryName)}" placeholder="例：100K組" class="w-full px-2.5 py-1.5 border rounded-lg bg-white" />
            </div>
            <div>
              <label class="font-bold text-slate-600 block mb-0.5">預設完賽里程 km（選填）</label>
              <input id="z4WizDefDist" type="number" step="0.001" min="0" value="${C.escapeHtml(z4Wizard.defaults.distanceKm)}" placeholder="自動從組別推算" class="w-full px-2.5 py-1.5 border rounded-lg mono bg-white" />
            </div>
          </div>
          <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-800 cursor-pointer">
            <input type="checkbox" id="z4WizMarkW800" ${z4Wizard.markWarrior800 ? 'checked' : ''} class="accent-rose-600" />
            <span>🏅 本批匯入場次全場標註為「八百壯士」認證賽事</span>
          </label>
        </div>

        <!-- 步驟 2：兩層式智慧欄位對應 -->
        ${(() => {
          const nmCol = typeof z4Wizard.mapping.name === 'number' ? z4Wizard.mapping.name : -1;
          const nmFirstCol = typeof z4Wizard.mapping.nameFirst === 'number' ? z4Wizard.mapping.nameFirst : -1;
          const hasNameMergeHdr = nmCol >= 0 && nmFirstCol >= 0 && nmFirstCol !== nmCol;
          return `
        <details open class="bg-white rounded-xl border border-sky-200 overflow-hidden">
          <summary class="px-3 py-2 bg-sky-50 font-black text-sky-950 cursor-pointer flex flex-wrap items-center justify-between gap-2">
            <span class="flex items-center gap-1.5"><span class="acc-arrow inline-block text-sky-600">▶</span><span>② 步驟 2｜智慧欄位自動對應（18 欄標準格式・可手動微調晶片／大會時間與姓＋名合併）</span></span>
            <span class="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-sky-700">
              ${hasNameMergeHdr ? `<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">✨ 已自動合併姓＋名（欄 ${colIndexToLetter(nmCol)}＋欄 ${colIndexToLetter(nmFirstCol)}）</span>` : ''}
              <span>共偵測 ${colCount} 欄來源欄位</span>
            </span>
          </summary>
          <div class="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${(C.HISTORY_IMPORT_SPEC || []).map((spec) => {
              const curCol = typeof z4Wizard.mapping[spec.key] === 'number' ? z4Wizard.mapping[spec.key] : -1;
              const srcType = z4Wizard.sources[spec.key] || 'none';
              const isNameSpec = spec.key === 'name';
              const nameFirstCol = isNameSpec && typeof z4Wizard.mapping.nameFirst === 'number' ? z4Wizard.mapping.nameFirst : -1;
              const isNameMerged = isNameSpec && curCol >= 0 && nameFirstCol >= 0 && nameFirstCol !== curCol;
              const badge = isNameMerged
                ? (srcType === 'merged_sample'
                  ? '<span class="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 text-[10px] font-bold">🔍 抽樣合併姓+名</span>'
                  : (srcType === 'merged_manual'
                    ? '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">✏️ 手動合併姓+名</span>'
                    : '<span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">✨ 自動合併姓+名</span>'))
                : (curCol >= 0
                  ? (srcType === 'sample'
                    ? '<span class="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 text-[10px] font-bold">🔍 內容抽樣</span>'
                    : (srcType === 'manual'
                      ? '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">✏️ 手動指定</span>'
                      : '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">✨ 表頭命中</span>'))
                  : '<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px]">未對應</span>');
              const curSamples = isNameMerged
                ? (z4Wizard.sampleRows || [])
                  .slice(0, 8)
                  .map((r) => C.mergeHistoryNameCells(Array.isArray(r) ? r[curCol] : '', Array.isArray(r) ? r[nameFirstCol] : ''))
                  .filter(Boolean)
                  .slice(0, 3)
                : (curCol >= 0 ? (z4Wizard.samplesByCol[curCol] || []) : []);
              return `
                <div class="p-2 rounded-lg border ${isNameMerged ? 'border-indigo-300 bg-indigo-50/40' : (curCol >= 0 ? 'border-emerald-200 bg-emerald-50/30' : (spec.required ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200 bg-slate-50/40'))} space-y-1">
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-black text-slate-800">${spec.order}. ${C.escapeHtml(spec.label)}</span>
                    ${badge}
                  </div>
                  ${isNameMerged ? '<div class="text-[10px] font-bold text-indigo-800">姓氏欄（主欄）</div>' : ''}
                  <select data-z4-wiz-map="${spec.key}" class="w-full px-2 py-1 border rounded bg-white text-[11px] font-bold">
                    <option value="-1" ${curCol < 0 ? 'selected' : ''}>— 不對應（使用預設或留空）</option>
                    ${Array.from({ length: colCount }, (_, ci) => {
                      const hTxt = String(z4Wizard.headers[ci] ?? '').trim() || `未命名欄 ${ci + 1}`;
                      const spTxt = (z4Wizard.samplesByCol[ci] || []).slice(0, 2).join(' / ');
                      return `<option value="${ci}" ${curCol === ci ? 'selected' : ''}>欄 ${colIndexToLetter(ci)}｜${C.escapeHtml(hTxt)}${spTxt ? `（${C.escapeHtml(spTxt.slice(0, 28))}）` : ''}</option>`;
                    }).join('')}
                  </select>
                  ${isNameSpec ? `
                    <div class="pt-1 border-t border-indigo-200/70 space-y-1">
                      <div class="flex items-center justify-between gap-1 text-[10px]">
                        <span class="font-bold text-indigo-800">➕ 合併相鄰「名」欄（選填）</span>
                        ${isNameMerged ? '<button type="button" id="btnZ4WizSwapName" class="px-1.5 py-0.5 rounded bg-indigo-100 hover:bg-indigo-200 text-indigo-900 font-bold" title="對調姓與名欄位順序">⇄ 對調姓／名</button>' : ''}
                      </div>
                      <select data-z4-wiz-map-name-first="1" ${curCol < 0 ? 'disabled' : ''} class="w-full px-2 py-1 border rounded bg-white text-[11px] font-bold disabled:opacity-50">
                        <option value="-1" ${nameFirstCol < 0 ? 'selected' : ''}>— 不合併（單欄即完整姓名）</option>
                        ${Array.from({ length: colCount }, (_, ci) => {
                          if (ci === curCol) return '';
                          const hTxt = String(z4Wizard.headers[ci] ?? '').trim() || `未命名欄 ${ci + 1}`;
                          const spTxt = (z4Wizard.samplesByCol[ci] || []).slice(0, 2).join(' / ');
                          return `<option value="${ci}" ${nameFirstCol === ci ? 'selected' : ''}>欄 ${colIndexToLetter(ci)}｜${C.escapeHtml(hTxt)}${spTxt ? `（${C.escapeHtml(spTxt.slice(0, 28))}）` : ''}</option>`;
                        }).join('')}
                      </select>
                    </div>` : ''}
                  ${curSamples.length ? `<div class="text-[10px] ${isNameMerged ? 'text-indigo-700 font-bold' : 'text-slate-500'} truncate mono">${isNameMerged ? '合併預覽：' : '樣本：'}${C.escapeHtml(curSamples.join(' ｜ '))}</div>` : ''}
                </div>`;
            }).join('')}
          </div>
        </details>`;
        })()}

        <!-- 步驟 3-4：互動式總覽校對表格與防重複寫入 -->
        <div class="bg-white p-3 rounded-xl border border-emerald-200 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-black text-slate-900">③ 步驟 3–4｜線上清洗校對總覽（點任一格可直接修改；空白／缺漏將標示提醒，可補填或勾選略過直接匯入）</div>
            <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-black">
              <span id="z4WizCntOk" class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">🟢 正常 (${summary.ok})</span>
              <span id="z4WizCntWarn" class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">🟡 警告待確認 (${summary.warn})</span>
              <span id="z4WizCntErr" class="px-2.5 py-1 rounded-full ${summary.error > 0 ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-500'}">🔴 缺漏／錯誤 (${summary.error})</span>
              ${summary.dup > 0 ? `<span id="z4WizCntDup" class="px-2.5 py-1 rounded-full bg-orange-100 text-orange-900">⚠️ 重複 (${summary.dup})</span>` : ''}
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2 rounded-lg border text-[11px]">
            <div class="flex flex-wrap items-center gap-3">
              <label class="inline-flex items-center gap-1.5 font-bold text-amber-900 cursor-pointer">
                <input type="checkbox" id="z4WizOnlyIssues" ${z4Wizard.onlyIssues ? 'checked' : ''} class="accent-amber-600" />
                <span>🔍 只顯示異常列（黃燈／紅燈）</span>
              </label>
              <label class="inline-flex items-center gap-1.5 font-bold text-indigo-900 cursor-pointer">
                <input type="checkbox" id="z4WizSkipDup" ${z4Wizard.skipDuplicates ? 'checked' : ''} class="accent-indigo-600" />
                <span>🛡️ 自動跳過重複資料（已存在場次＋選手）</span>
              </label>
              <label class="inline-flex items-center gap-1.5 font-bold text-rose-800 cursor-pointer">
                <input type="checkbox" id="z4WizSkipErr" ${z4Wizard.skipErrors ? 'checked' : ''} class="accent-rose-600" />
                <span>⏭️ 略過異常／缺漏列（僅寫入正常與警告列）</span>
              </label>
            </div>
            <span class="text-slate-500">共 ${z4Wizard.items.length} 筆｜預計寫入 <b id="z4WizWritableCnt" class="text-emerald-700">${writableCount}</b> 筆</span>
          </div>

          <div class="overflow-x-auto max-h-[420px] border rounded-lg">
            <table class="w-full text-left text-[11px]">
              <thead class="bg-slate-900 text-white sticky top-0 z-10">
                <tr>
                  <th class="p-1.5 whitespace-nowrap">燈號 / 診斷</th>
                  <th class="p-1.5 whitespace-nowrap">日期*</th>
                  <th class="p-1.5 whitespace-nowrap">活動名稱*</th>
                  <th class="p-1.5 whitespace-nowrap">組別</th>
                  <th class="p-1.5 whitespace-nowrap">編號</th>
                  <th class="p-1.5 whitespace-nowrap">姓名*</th>
                  <th class="p-1.5 whitespace-nowrap">身分證字號（空白可略過）</th>
                  <th class="p-1.5 whitespace-nowrap">完賽時間*</th>
                  <th class="p-1.5 whitespace-nowrap">里程km</th>
                  <th class="p-1.5 whitespace-nowrap">圈數</th>
                  <th class="p-1.5 whitespace-nowrap">總/組名</th>
                  <th class="p-1.5 whitespace-nowrap">狀態</th>
                  <th class="p-1.5 whitespace-nowrap text-center">壯士</th>
                  <th class="p-1.5 whitespace-nowrap">備註</th>
                  <th class="p-1.5 whitespace-nowrap">性別/國籍</th>
                  <th class="p-1.5 whitespace-nowrap">出生日期 / 城市</th>
                  <th class="p-1.5 whitespace-nowrap">刪</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                ${pageItems.map((it) => {
                  const rowBg = it.level === 'error' ? 'bg-rose-50' : (it.isDuplicate ? 'bg-orange-50/70' : (it.level === 'warn' ? 'bg-amber-50/60' : 'bg-white hover:bg-slate-50'));
                  const light = it.level === 'error' ? '🔴' : (it.level === 'warn' ? '🟡' : '🟢');
                  const diagMsgs = [...(it.errors || []), ...(it.warnings || [])];
                  return `
                    <tr data-wiz-row="${C.escapeHtml(it._uid)}" class="${rowBg} align-top">
                      <td class="p-1.5 min-w-[135px]">
                        <div class="font-black whitespace-nowrap">${light} ${it.level === 'error' ? (z4Wizard.skipErrors ? '缺漏(將略過)' : '錯誤') : (it.level === 'warn' ? '警告' : '正常')}${it.isDuplicate ? ' <span class="text-orange-700">重複</span>' : ''}</div>
                        ${diagMsgs.length ? `<div class="text-[10px] leading-tight mt-0.5 ${it.level === 'error' ? 'text-rose-700 font-bold' : 'text-amber-800'}">${C.escapeHtml(diagMsgs.join('；'))}</div>` : '<div class="text-[10px] text-emerald-700">欄位格式正確</div>'}
                      </td>
                      <td class="p-1"><input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="eventDate" value="${C.escapeHtml(it.eventDate)}" class="w-[92px] px-1 py-0.5 border rounded mono bg-white" /></td>
                      <td class="p-1"><input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="eventName" value="${C.escapeHtml(it.eventName)}" class="w-[140px] px-1 py-0.5 border rounded bg-white" /></td>
                      <td class="p-1"><input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="categoryName" value="${C.escapeHtml(it.categoryName)}" class="w-[96px] px-1 py-0.5 border rounded bg-white" /></td>
                      <td class="p-1"><input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="bibNumber" value="${C.escapeHtml(it.bibNumber)}" class="w-[62px] px-1 py-0.5 border rounded mono bg-white" /></td>
                      <td class="p-1"><input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="name" value="${C.escapeHtml(it.name)}" class="w-[74px] px-1 py-0.5 border rounded font-bold bg-white" /></td>
                      <td class="p-1">
                        <input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="idCard" value="${C.escapeHtml(it.idCard)}" placeholder="可補填或留空" class="w-[100px] px-1 py-0.5 border rounded mono ${it.idRecoveryState === 'auto_matched' ? 'bg-amber-100 border-amber-400' : 'bg-white'}" />
                        ${it.idRecoveryState === 'auto_matched' ? '<div class="text-[9px] text-amber-800 font-bold">✨ 會員比對</div>' : ''}
                      </td>
                      <td class="p-1"><input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="finishTime" value="${C.escapeHtml(it.finishTime)}" class="w-[76px] px-1 py-0.5 border rounded mono bg-white" /></td>
                      <td class="p-1"><input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="distanceKm" value="${C.escapeHtml(String(it.distanceKm || ''))}" class="w-[56px] px-1 py-0.5 border rounded mono bg-white" /></td>
                      <td class="p-1"><input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="lapCount" value="${C.escapeHtml(String(it.lapCount || ''))}" class="w-[42px] px-1 py-0.5 border rounded mono bg-white" /></td>
                      <td class="p-1 whitespace-nowrap">
                        <input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="overallRank" value="${C.escapeHtml(String(it.overallRank || ''))}" class="w-[36px] px-1 py-0.5 border rounded mono bg-white" title="總名次" />
                        <input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="catRank" value="${C.escapeHtml(String(it.catRank || ''))}" class="w-[36px] px-1 py-0.5 border rounded mono bg-white" title="組名次" />
                      </td>
                      <td class="p-1">
                        <select data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="status" class="px-1 py-0.5 border rounded bg-white font-bold">
                          <option value="FINISH" ${it.status === 'FINISH' ? 'selected' : ''}>FINISH</option>
                          <option value="DNF" ${it.status === 'DNF' ? 'selected' : ''}>DNF</option>
                          <option value="DQ" ${it.status === 'DQ' ? 'selected' : ''}>DQ</option>
                        </select>
                      </td>
                      <td class="p-1 text-center">
                        <input type="checkbox" data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="isWarrior800" ${it.isWarrior800 ? 'checked' : ''} class="accent-rose-600 cursor-pointer" title="標註為八百壯士" />
                      </td>
                      <td class="p-1"><input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="remark" value="${C.escapeHtml(it.remark || '')}" placeholder="備註" class="w-[84px] px-1 py-0.5 border rounded bg-white" /></td>
                      <td class="p-1 whitespace-nowrap">
                        <select data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="gender" class="px-1 py-0.5 border rounded bg-white" title="性別">
                          <option value="" ${!it.gender ? 'selected' : ''}>-</option>
                          <option value="M" ${it.gender === 'M' ? 'selected' : ''}>M</option>
                          <option value="F" ${it.gender === 'F' ? 'selected' : ''}>F</option>
                        </select>
                        <input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="nationality" value="${C.escapeHtml(it.nationality || '')}" placeholder="TWN" class="w-[44px] px-1 py-0.5 border rounded mono bg-white" title="國籍" />
                      </td>
                      <td class="p-1 whitespace-nowrap">
                        <input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="birthday" value="${C.escapeHtml(it.birthday || '')}" placeholder="YYYY-MM-DD" class="w-[86px] px-1 py-0.5 border rounded mono bg-white" title="出生日期" />
                        <input data-wiz-edit="${C.escapeHtml(it._uid)}" data-field="city" value="${C.escapeHtml(it.city || '')}" placeholder="城市" class="w-[66px] px-1 py-0.5 border rounded bg-white" title="城市" />
                      </td>
                      <td class="p-1 text-center">
                        <button type="button" data-wiz-del="${C.escapeHtml(it._uid)}" title="刪除此雜訊列" class="px-1.5 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold">🗑️</button>
                      </td>
                    </tr>`;
                }).join('') || '<tr><td colspan="17" class="p-6 text-center text-slate-400">目前篩選條件下無異常資料列</td></tr>'}
              </tbody>
            </table>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div class="flex items-center gap-1.5 text-[11px]">
              <button type="button" id="btnZ4WizPrev" ${z4Wizard.page <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded border bg-white hover:bg-slate-100 font-bold disabled:opacity-40">◀ 上一頁</button>
              <span class="mono font-bold px-1.5">第 ${z4Wizard.page} / ${totalPages} 頁（檢視 ${filteredItems.length} 筆）</span>
              <button type="button" id="btnZ4WizNext" ${z4Wizard.page >= totalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded border bg-white hover:bg-slate-100 font-bold disabled:opacity-40">下一頁 ▶</button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              ${summary.error > 0
                ? (z4Wizard.skipErrors
                  ? `<span class="text-[11px] font-bold text-amber-800">⚠️ 共有 ${summary.error} 筆紅燈缺漏列將於寫入時自動略過（亦可點格補填）</span>`
                  : `<span class="text-[11px] font-black text-rose-700">⛔ 尚有 ${summary.error} 筆紅燈錯誤未修正（請點紅燈列修改、刪除或勾選「略過異常／缺漏列」）</span>`)
                : ''}
              <button type="button" id="btnZ4WizCommit" ${canCommit ? '' : 'disabled'} class="px-4 py-2 rounded-xl font-black shadow-sm transition ${canCommit ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}">✅ 確認寫入歷年成績資料庫（${writableCount} 筆）</button>
            </div>
          </div>
        </div>`;

      // Bind Step 1-4 events
      $$('.z4-wiz-sheet-cb').forEach((cb) => {
        cb.onchange = () => {
          const idx = Number(cb.dataset.sidx);
          if (z4Wizard.sheets[idx]) z4Wizard.sheets[idx].selected = cb.checked;
          rebuildWizardFromSheets(false);
          renderZ4Wizard();
        };
      });
      if ($('#btnZ4WizReapplyDef')) {
        $('#btnZ4WizReapplyDef').onclick = () => {
          z4Wizard.defaults.eventDate = ($('#z4WizDefDate')?.value || '').trim();
          z4Wizard.defaults.eventName = ($('#z4WizDefEvent')?.value || '').trim();
          z4Wizard.defaults.categoryName = ($('#z4WizDefCat')?.value || '').trim();
          z4Wizard.defaults.distanceKm = ($('#z4WizDefDist')?.value || '').trim();
          rebuildWizardFromSheets(true);
          renderZ4Wizard();
          App.toast('🔄 已套用共同預設並重新清洗所有資料列', 'info');
        };
      }
      if ($('#z4WizMarkW800')) $('#z4WizMarkW800').onchange = (e) => { z4Wizard.markWarrior800 = e.target.checked; };
      $$('[data-z4-wiz-map]').forEach((sel) => {
        sel.onchange = () => {
          const key = sel.dataset.z4WizMap;
          const val = Number(sel.value);
          const nextVal = isNaN(val) ? -1 : val;
          z4Wizard.mapping[key] = nextVal;
          if (key === 'name') {
            if (nextVal < 0 || z4Wizard.mapping.nameFirst === nextVal) {
              z4Wizard.mapping.nameFirst = -1;
            }
            z4Wizard.sources.name = nextVal >= 0
              ? (z4Wizard.mapping.nameFirst >= 0 ? 'merged_manual' : 'manual')
              : 'none';
          } else {
            z4Wizard.sources[key] = nextVal >= 0 ? 'manual' : 'none';
          }
          rebuildWizardFromSheets(true);
          renderZ4Wizard();
        };
      });
      const selNameFirst = $('[data-z4-wiz-map-name-first]');
      if (selNameFirst) {
        selNameFirst.onchange = () => {
          const val = Number(selNameFirst.value);
          const mainCol = typeof z4Wizard.mapping.name === 'number' ? z4Wizard.mapping.name : -1;
          z4Wizard.mapping.nameFirst = (!isNaN(val) && val >= 0 && val !== mainCol) ? val : -1;
          z4Wizard.sources.name = mainCol >= 0
            ? (z4Wizard.mapping.nameFirst >= 0 ? 'merged_manual' : 'manual')
            : 'none';
          rebuildWizardFromSheets(true);
          renderZ4Wizard();
        };
      }
      if ($('#btnZ4WizSwapName')) {
        $('#btnZ4WizSwapName').onclick = () => {
          const mainCol = typeof z4Wizard.mapping.name === 'number' ? z4Wizard.mapping.name : -1;
          const secCol = typeof z4Wizard.mapping.nameFirst === 'number' ? z4Wizard.mapping.nameFirst : -1;
          if (mainCol < 0 || secCol < 0 || mainCol === secCol) return;
          z4Wizard.mapping.name = secCol;
          z4Wizard.mapping.nameFirst = mainCol;
          z4Wizard.sources.name = 'merged_manual';
          rebuildWizardFromSheets(true);
          renderZ4Wizard();
        };
      }
      if ($('#z4WizOnlyIssues')) $('#z4WizOnlyIssues').onchange = (e) => { z4Wizard.onlyIssues = e.target.checked; z4Wizard.page = 1; renderZ4Wizard(); };
      if ($('#z4WizSkipDup')) $('#z4WizSkipDup').onchange = (e) => { z4Wizard.skipDuplicates = e.target.checked; renderZ4Wizard(); };
      if ($('#z4WizSkipErr')) $('#z4WizSkipErr').onchange = (e) => { z4Wizard.skipErrors = e.target.checked; renderZ4Wizard(); };
      if ($('#btnZ4WizPrev')) $('#btnZ4WizPrev').onclick = () => { if (z4Wizard.page > 1) { z4Wizard.page--; renderZ4Wizard(); } };
      if ($('#btnZ4WizNext')) $('#btnZ4WizNext').onclick = () => { if (z4Wizard.page < totalPages) { z4Wizard.page++; renderZ4Wizard(); } };

      $$('[data-wiz-edit]').forEach((el) => {
        el.onchange = () => {
          const uid = el.dataset.wizEdit;
          const field = el.dataset.field;
          const it = z4Wizard.items.find((x) => x._uid === uid);
          if (!it || !field) return;
          it[field] = el.type === 'checkbox' ? el.checked : el.value;
          if (field === 'idCard') {
            it.idRecoveryState = String(el.value || '').trim() ? 'manual' : 'missing';
          }
          C.revalidateHistoryImportRow(it, {
            memberNameIndex: z4Wizard.memberNameIndex,
            existingDupIndex: z4Wizard.existingDupIndex
          });
          renderZ4Wizard();
        };
      });
      $$('[data-wiz-del]').forEach((btn) => {
        btn.onclick = () => {
          const uid = btn.dataset.wizDel;
          z4Wizard.items = z4Wizard.items.filter((x) => x._uid !== uid);
          renderZ4Wizard();
        };
      });

      if ($('#btnZ4WizCommit')) {
        $('#btnZ4WizCommit').onclick = async () => {
          const commitBtn = $('#btnZ4WizCommit');
          if (commitBtn?.disabled) return;
          if (App.State.currentUser?.role !== 'super_admin') {
            return App.toast('⛔ 權限不足：歷年成績寫入僅限最高權限管理員執行', 'error');
          }
          const curSum = C.summarizeHistoryImportItems(z4Wizard.items);
          if (!z4Wizard.skipErrors && curSum.error > 0) {
            return App.toast(`⛔ 尚有 ${curSum.error} 筆紅燈錯誤，請修正後再寫入（或勾選「略過異常／缺漏列」）`, 'error');
          }
          if (commitBtn) { commitBtn.disabled = true; commitBtn.textContent = '⏳ 寫入處理中…'; }
          try {
            const rowsToSave = await C.finalizeHistoryImportRows(z4Wizard.items, {
              skipDuplicates: z4Wizard.skipDuplicates,
              markWarrior800: z4Wizard.markWarrior800
            });
            if (!rowsToSave.length) return App.toast('無可寫入的有效資料列（可能皆為重複紀錄或空白異常列已略過）', 'warn');
            const finCnt = rowsToSave.filter((r) => C.isFinishedStatus(r.status)).length;
            const evList = [...new Set(rowsToSave.map((r) => r.eventName).filter(Boolean))];
            const evPreview = evList.slice(0, 3).join('、') + (evList.length > 3 ? ` 等 ${evList.length} 場` : '');
            const skippedDup = z4Wizard.skipDuplicates ? z4Wizard.items.filter((it) => it.level !== 'error' && it.isDuplicate).length : 0;
            const skippedErr = curSum.error;
            const skipNotes = [];
            if (skippedErr > 0) skipNotes.push(`已略過缺漏／異常列：${skippedErr} 筆`);
            if (skippedDup > 0) skipNotes.push(`已跳過重複：${skippedDup} 筆`);
            if (!confirm(`確認寫入歷年成績資料庫？\n\n檔案：${z4Wizard.fileName}\n活動：${evPreview}\n預計寫入：${rowsToSave.length} 筆（完賽可印證書：${finCnt} 筆${skipNotes.length ? `；${skipNotes.join('；')}` : ''}）`)) return;

            App.State.historyResults.push(...rowsToSave);
            App.State._dataRev = (App.State._dataRev || 0) + 1;
            await C.TurDB.bulkPut('historyResults', rowsToSave);

            const CHUNK_SIZE = 1200;
            const totalChunks = Math.ceil(rowsToSave.length / CHUNK_SIZE);
            for (let i = 0; i < totalChunks; i++) {
              const chunk = rowsToSave.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
              await App.enqueueSync('batchImportHistory', { rows: chunk }, false);
            }

            const importedYears = rowsToSave
              .map((r) => ((C.normalizeExcelDate(r.eventDate) || String(r.eventDate || '')).match(/^(\d{4})/) || [])[1])
              .filter(Boolean)
              .sort((a, b) => b.localeCompare(a));
            if (importedYears.length) {
              z4EvFilter.year = importedYears[0];
              z4Filter.year = importedYears[0];
              z4Filter.page = 1;
            }
            const cnt = rowsToSave.length;
            const wCnt = rowsToSave.filter((r) => r.isWarrior800).length;
            resetZ4Wizard();
            renderZone4(App);
            App.toast(`✅ 已寫入 ${cnt} 筆歷年成績（完賽 ${finCnt}／八百壯士 ${wCnt}），正背景同步雲端…`, 'success');
            if (App.State.syncMode === 'cloud' && C.isValidGasUrl(App.State.gasUrl) && navigator.onLine) {
              App.syncPushNow(true).then((r) => {
                if (r?.ok) App.toast(`☁️ 已完成 ${cnt} 筆歷年成績雲端同步！`, 'success');
              });
            }
          } catch (err) {
            App.toast(`寫入失敗：${err?.message || err}`, 'error');
          } finally {
            if (commitBtn && commitBtn.isConnected) {
              commitBtn.disabled = false;
              commitBtn.textContent = '💾 確認寫入歷年成績資料庫';
            }
          }
        };
      }
    };

    if ($('#btnZ4WizReset')) {
      $('#btnZ4WizReset').onclick = () => {
        resetZ4Wizard();
        renderZone4(App);
      };
    }

    $('#hisFileInput').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) {
        resetZ4Wizard();
        renderZone4(App);
        return;
      }
      if (!/\.(xlsx|xls|csv)$/i.test(f.name)) {
        resetZ4Wizard();
        e.target.value = '';
        return App.toast('請上傳 Excel（.xlsx / .xls）或 CSV 成績檔', 'warn');
      }
      try {
        const meta = C.extractHistoryFileMeta(f.name);
        resetZ4Wizard();
        z4Wizard.fileName = f.name;
        z4Wizard.defaults.eventDate = meta.eventDate || '';
        z4Wizard.defaults.eventName = meta.eventName || '';

        if (/\.csv$/i.test(f.name)) {
          const text = await f.text();
          const mat = C.parseDelimitedTextToMatrix(text);
          const hIdx = C.detectHistoryHeaderRowIndex(mat);
          z4Wizard.sheets = [{ name: f.name.replace(/\.csv$/i, ''), matrix: mat, headerRowIdx: hIdx, selected: true }];
        } else {
          await C.ensureExternalLib('xlsx');
          if (!global.XLSX) {
            resetZ4Wizard();
            return App.toast('Excel 解析元件載入失敗，請確認網路連線', 'error');
          }
          const buf = await f.arrayBuffer();
          const wb = global.XLSX.read(buf, { type: 'array' });
          z4Wizard.sheets = (wb.SheetNames || []).map((sname, idx) => {
            const mat = global.XLSX.utils.sheet_to_json(wb.Sheets[sname], { header: 1, defval: '' });
            const hIdx = C.detectHistoryHeaderRowIndex(mat);
            return { name: sname, matrix: mat, headerRowIdx: hIdx, selected: idx === 0 };
          }).filter((sh) => sh.matrix.some((r) => Array.isArray(r) && r.some((x) => String(x ?? '').trim() !== '')));
          if (z4Wizard.sheets.length > 0 && !z4Wizard.sheets.some((s) => s.selected)) {
            z4Wizard.sheets[0].selected = true;
          }
        }

        if (!z4Wizard.sheets.length) {
          resetZ4Wizard();
          return App.toast('檔案內無有效資料工作表，請確認檔案內容', 'warn');
        }
        rebuildWizardFromSheets(false);
        renderZone4(App);
        const mergedNameNote = (typeof z4Wizard.mapping.name === 'number' && z4Wizard.mapping.name >= 0 && typeof z4Wizard.mapping.nameFirst === 'number' && z4Wizard.mapping.nameFirst >= 0)
          ? `（✨ 已自動合併欄 ${colIndexToLetter(z4Wizard.mapping.name)}＋${colIndexToLetter(z4Wizard.mapping.nameFirst)}「姓＋名」為姓名）`
          : '';
        App.toast(`🧙‍♂️ 已智慧解析「${f.name}」（共 ${z4Wizard.items.length} 筆）${mergedNameNote}，請檢視欄位對應與紅黃綠燈校對結果！`, 'success');
      } catch (err) {
        resetZ4Wizard();
        e.target.value = '';
        renderZone4(App);
        App.toast(`⚠️ 檔案解析失敗：${err?.message || '請確認檔案未受密碼加密或格式未損毀'}`, 'error');
      }
    };

    renderZ4Wizard();

    if ($('#z4EvFilterYear')) $('#z4EvFilterYear').onchange = (e) => { z4EvFilter.year = e.target.value; z4EvFilter.eventName = 'all'; renderZone4(App); };
    if ($('#z4EvFilterEvent')) $('#z4EvFilterEvent').onchange = (e) => { z4EvFilter.eventName = e.target.value; renderZone4(App); };
    if ($('#z4EvFilterW800')) $('#z4EvFilterW800').onchange = (e) => { z4EvFilter.w800Mode = e.target.value; renderZone4(App); };
    if ($('#z4EvFilterSearch')) C.bindFastInput($('#z4EvFilterSearch'), (e) => { z4EvFilter.q = e.target.value; renderZone4(App); }, 150);
    if ($('#btnZ4EvResetFilter')) $('#btnZ4EvResetFilter').onclick = () => {
      z4EvFilter.year = currentYear; z4EvFilter.eventName = 'all'; z4EvFilter.w800Mode = 'all'; z4EvFilter.q = '';
      renderZone4(App);
    };

    $$('[data-his-export-duv]').forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.hisExportDuv || '';
        const ctx = C.buildHistoryEventContext({
          eventKey: key,
          historyResults: App.State.historyResults || [],
          members: App.State.members || [],
          participants: App.State.participants || [],
          globalConfig: App.State.globalConfig || []
        });
        if (!ctx.certRows.length) return App.toast('此歷屆場次尚無完賽成績可匯出 DUV', 'warn');
        exportDuvExcel(App, ctx.ev, ctx);
      };
    });

    $$('[data-his-open-z2]').forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.hisOpenZ2 || '';
        App.State.z2EventId = key;
        z2CustomBgImg = null;
        z2CustomBgSrc = '';
        z2Filter.year = 'all';
        z2Filter.q = '';
        App.switchView('zone2');
      };
    });

    $$('[data-his-event-w800-set]').forEach((b) => {
      b.onclick = async () => {
        const nextVal = b.dataset.hisEventW800Set === '1';
        const evDate = b.dataset.hisEventDate || '';
        const evName = b.dataset.hisEventName || '';
        const targets = App.State.historyResults.filter((h) => {
          const dStr = C.normalizeExcelDate(h.eventDate) || String(h.eventDate || '');
          return (h.eventName || '') === evName && (!evDate || evDate === '-' || dStr === evDate || (h.eventDate || '') === evDate);
        });
        if (!targets.length) return;
        const actLabel = nextVal ? '全場標示為「🏅 八百壯士」' : '全場取消「八百壯士」標示';
        if (!confirm(`確定要針對「${evDate} ${evName}」（共 ${targets.length} 筆）執行${actLabel}嗎？`)) return;
        for (const h of targets) {
          h.isWarrior800 = nextVal;
        }
        await C.TurDB.bulkPut('historyResults', targets);
        await App.enqueueSync('batchImportHistory', { rows: targets });
        renderZone4(App);
        App.toast(`✅ 已完成「${evName}」${actLabel}（共更新 ${targets.length} 筆並同步雲端）`, 'success');
      };
    });

    $$('[data-his-rename-event-name]').forEach((b) => {
      b.onclick = async () => {
        const evDate = b.dataset.hisRenameEventDate || '';
        const oldName = b.dataset.hisRenameEventName || '';
        const targets = App.State.historyResults.filter((h) => {
          const dStr = C.normalizeExcelDate(h.eventDate) || String(h.eventDate || '');
          return (h.eventName || '') === oldName && (!evDate || evDate === '-' || dStr === evDate || (h.eventDate || '') === evDate);
        });
        if (!targets.length) return;
        const newName = prompt(`✏️ 修改整場歷年活動名稱（共 ${targets.length} 筆）：\n若新名稱含「八百壯士」，將自動標示本場為八百壯士。`, oldName);
        if (newName === null) return;
        const trimmed = String(newName).trim();
        if (!trimmed || trimmed === oldName) return;
        const autoW800 = C.isEventNameWarrior800(trimmed);
        for (const h of targets) {
          h.eventName = trimmed;
          if (autoW800) h.isWarrior800 = true;
        }
        await C.TurDB.bulkPut('historyResults', targets);
        await App.enqueueSync('batchImportHistory', { rows: targets });
        renderZone4(App);
        App.toast(`✅ 已將整場活動更名為「${trimmed}」（共更新 ${targets.length} 筆${autoW800 ? '，並自動標示本場為八百壯士' : ''}）`, 'success');
      };
    });

    const runDeleteHistoryEvents = async (eventTargets) => {
      const cleanTargets = (Array.isArray(eventTargets) ? eventTargets : [])
        .map((t) => ({
          eventDate: String(t.eventDate || '').trim() === '-' ? '' : String(t.eventDate || '').trim(),
          eventName: String(t.eventName || '').trim()
        }))
        .filter((t) => t.eventName);
      if (!cleanTargets.length) return;

      const matchRow = (h) => {
        const dStr = C.normalizeExcelDate(h.eventDate) || String(h.eventDate || '').trim();
        const nm = String(h.eventName || '').trim();
        return cleanTargets.some((t) => nm === t.eventName && (!t.eventDate || dStr === t.eventDate || String(h.eventDate || '').trim() === t.eventDate));
      };
      const matchedRows = App.State.historyResults.filter(matchRow);
      if (!matchedRows.length) return;

      const previewNames = cleanTargets.slice(0, 5).map((t) => `• ${t.eventDate || '-'} ${t.eventName}`).join('\n')
        + (cleanTargets.length > 5 ? `\n…等共 ${cleanTargets.length} 場` : '');
      if (!confirm(`⚠️ 確定要刪除以下 ${cleanTargets.length} 場歷年活動成績嗎？\n\n${previewNames}\n\n共將刪除 ${matchedRows.length} 筆紀錄（本機與雲端一次合併同步刪除）`)) return;

      const delIds = matchedRows.map((x) => x.historyId).filter(Boolean);
      const delIdSet = new Set(delIds);
      App.State.historyResults = App.State.historyResults.filter((h) => !delIdSet.has(h.historyId));
      App.State._dataRev = (App.State._dataRev || 0) + 1;
      await C.TurDB.bulkRemove('historyResults', delIds);

      // 立即抵銷待同步佇列中同場尚未上傳之匯入／修改項目，避免先上傳再刪除浪費時間
      if (App.compactHistoryQueueForDeletion) {
        await App.compactHistoryQueueForDeletion(cleanTargets);
      }
      await App.enqueueSync('batchDeleteHistoryEvents', { events: cleanTargets }, false);
      renderZone4(App);
      App.toast(`🗑️ 本機已刪除 ${cleanTargets.length} 場（${matchedRows.length} 筆），正合併送出雲端刪除…`, 'warn');

      if (App.State.syncMode === 'cloud' && C.isValidGasUrl(App.State.gasUrl) && navigator.onLine) {
        const t0 = performance.now();
        App.syncPushNow(true).then((r) => {
          const sec = ((performance.now() - t0) / 1000).toFixed(1);
          if (r?.ok) App.toast(`☁️ 雲端已完成 ${cleanTargets.length} 場批次刪除同步（${sec}s）！`, 'success');
          else App.toast(`⚠️ 雲端批次刪除尚未完成：${r?.error || '請稍後點雙向同步'}`, 'error');
        });
      }
    };

    const syncBatchDelBtn = () => {
      const chks = $$('[data-z4-ev-chk]:checked');
      const btn = $('#btnZ4BatchDelEvents');
      if (!btn) return;
      btn.classList.toggle('hidden', chks.length === 0);
      const totalRows = chks.reduce((s, el) => s + Number(el.dataset.evCnt || 0), 0);
      btn.textContent = `🗑️ 批次刪除已選 (${chks.length} 場・${totalRows} 筆)`;
    };
    if ($('#z4EvSelectAll')) {
      $('#z4EvSelectAll').onchange = (e) => {
        $$('[data-z4-ev-chk]').forEach((cb) => { cb.checked = e.target.checked; });
        syncBatchDelBtn();
      };
    }
    $$('[data-z4-ev-chk]').forEach((cb) => {
      cb.onchange = syncBatchDelBtn;
    });
    if ($('#btnZ4BatchDelEvents')) {
      $('#btnZ4BatchDelEvents').onclick = () => {
        const picked = $$('[data-z4-ev-chk]:checked').map((cb) => ({
          eventDate: cb.dataset.evDate || '',
          eventName: cb.dataset.evName || ''
        }));
        runDeleteHistoryEvents(picked);
      };
    }

    $$('[data-his-del-event-name]').forEach((b) => {
      b.onclick = () => runDeleteHistoryEvents([{
        eventDate: b.dataset.hisDelEventDate || '',
        eventName: b.dataset.hisDelEventName || ''
      }]);
    });
  }

  /* --------------------------------------------------------------------------
   * 專區 5：🗄️ 資料庫與系統設定（分層隔離備份／還原 ＋ 最高管理員二次密碼防護）
   * -------------------------------------------------------------------------- */
  function renderZone5(App) {
    const curUser = App.State.currentUser;
    const isSuper = curUser?.role === 'super_admin';
    const isOrg = curUser?.role === 'organizer';
    const box = $('#view-zone5');

    const autoSendEmailCfg = (App.State.globalConfig || []).find((g) => g.configKey === 'autoSendEmail');
    const autoSendEmailOn = autoSendEmailCfg ? String(autoSendEmailCfg.configValue ?? '1').trim() !== '0' : true;

    const isOfflineMode = App.State.syncMode === 'offline';
    const hasCloudUrl = C.isValidGasUrl(App.State.gasUrl);
    const friendlyCloudStatusText = isOfflineMode
      ? '⚪ 單機離線模式'
      : (hasCloudUrl ? '🟢 已連線至協會雲端' : '🟡 雲端模式（尚未綁定雲端來源）');
    const singleBackupEvents = isSuper
      ? [...App.State.events]
      : (isOrg ? App.State.events.filter((e) => e.ownerUsername === curUser.username) : []);
    singleBackupEvents.sort((a, b) => String(b.raceStart || '').localeCompare(String(a.raceStart || '')));

    const verifySuperAdminSecondaryPassword = (actionLabel, confirmKeyword, warnDetail) => {
      if (!isSuper) {
        App.toast('⛔ 此操作僅限管理員執行', 'error');
        return false;
      }
      const enteredPw = prompt(`🔐 二次密碼驗證\n\n即將執行高風險操作：「${actionLabel}」\n請重新輸入目前管理員（${curUser.username}）登入密碼：`);
      if (enteredPw === null) {
        App.toast('已取消操作', 'info');
        return false;
      }
      if (String(enteredPw).trim() !== String(curUser.passwordHash || '')) {
        App.toast('❌ 二次密碼驗證失敗，已中止操作！', 'error');
        return false;
      }
      const typed = prompt(`⚠️ 最終警語確認\n\n${warnDetail}\n\n此操作不可逆！確定繼續請輸入大寫 ${confirmKeyword}：`);
      if (typed !== confirmKeyword) {
        App.toast('確認字串不符，已安全中止操作', 'info');
        return false;
      }
      return true;
    };

    // 承辦人（organizer）專屬精簡單一面板：由上而下「雲端連線與同步」→「本人活動單場備份／還原／雙重防呆刪除」
    if (isOrg && !isSuper) {
      box.innerHTML = `
        <div class="space-y-3 text-xs">
          <!-- 雲端連線與同步 -->
          <div class="bg-white p-4 rounded-2xl border-2 border-sky-200 shadow-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-black text-sm sm:text-base text-slate-900">☁️ 雲端連線與同步</h2>
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-black text-[11px]">
                  ${hasCloudUrl ? (navigator.onLine ? '🟢 已連線至協會雲端' : '⚠️ 網路暫時中斷') : '🟡 尚未設定雲端位址'}
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" id="btnZ5TestGas" class="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-bold">🔌 測試連線</button>
                <button type="button" id="btnZ5Pull" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 font-black shadow-sm">🔄 雙向同步</button>
                <button type="button" id="btnZ5PullOnly" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-bold">⬇️ 僅拉取</button>
              </div>
            </div>
          </div>

          <!-- 本人活動單場備份／還原／雙重防呆刪除 -->
          <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
              <h3 class="font-black text-sm text-slate-900">📦 本人活動單場備份・還原・刪除</h3>
              <span class="text-[11px] text-slate-500 font-bold">僅限本人名下 ${singleBackupEvents.length} 場</span>
            </div>
            <div class="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
              <select id="z5SingleEventSel" class="flex-1 min-w-[220px] px-3 py-2 border-2 border-slate-300 rounded-xl bg-white font-bold text-xs sm:text-sm">
                ${singleBackupEvents.length
                  ? singleBackupEvents.map((e) => `<option value="${C.escapeHtml(e.eventId)}">${e.status === 'finished' ? '[已結案] ' : '[進行中] '}${C.escapeHtml(e.nameZh)} (${C.escapeHtml(e.eventId)})</option>`).join('')
                  : '<option value="">（目前名下尚無活動）</option>'}
              </select>
              <div class="flex flex-wrap gap-2">
                <button type="button" id="btnZ5BackupSingleEvent" ${singleBackupEvents.length ? '' : 'disabled'} class="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-black shadow-sm">📥 單場備份</button>
                <label class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow-sm cursor-pointer inline-flex items-center gap-1">
                  <span>📤 單場還原</span><input id="z5RestoreSingleEvent" type="file" accept=".json" class="hidden" />
                </label>
                <button type="button" id="btnZ5DeleteSingleEvent" ${singleBackupEvents.length ? '' : 'disabled'} class="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-black shadow-sm">🗑️ 單場刪除</button>
              </div>
            </div>

            ${singleBackupEvents.length ? `
              <div class="divide-y border rounded-xl overflow-hidden bg-white">
                ${singleBackupEvents.map((evItem) => {
                  const pCnt = App.State.participants.filter((p) => p.eventId === evItem.eventId && String(p.payStatus).toUpperCase() !== 'CANCELLED').length;
                  return `
                    <div class="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50">
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="px-1.5 py-0.5 rounded text-[10px] font-black ${evItem.status === 'finished' ? 'bg-slate-200 text-slate-700' : 'bg-emerald-100 text-emerald-800'}">${evItem.status === 'finished' ? '已結案' : '進行中'}</span>
                          <span class="font-black text-slate-900 truncate">${C.escapeHtml(evItem.nameZh)}</span>
                        </div>
                        <div class="text-[10px] text-slate-500 mono mt-0.5">${C.escapeHtml(String(evItem.raceStart || '').slice(0, 10) || '未設日期')} · 有效 ${pCnt} 人</div>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" data-z5-row-backup="${C.escapeHtml(evItem.eventId)}" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-black">📥 備份</button>
                        <button type="button" data-z5-row-delete="${C.escapeHtml(evItem.eventId)}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 font-black">🗑️ 刪除</button>
                      </div>
                    </div>`;
                }).join('')}
              </div>` : ''}
          </div>
        </div>`;
    } else {
    const z5Tab = ['conn', 'backup', 'reset'].includes(App.State.z5ActiveTab) ? App.State.z5ActiveTab : 'conn';
    App.State.z5ActiveTab = z5Tab;

    box.innerHTML = `
      <!-- 最高管理員：依風險由低至高排列之單行分頁控制台（不標示數字） -->
      <div class="bg-white p-2.5 rounded-2xl border shadow-sm text-xs">
        <div class="tur-single-row-tabs">
          <button type="button" data-z5tab="conn" class="sub-pill ${z5Tab === 'conn' ? 'active' : ''} px-3.5 py-1.5 rounded-lg bg-slate-100 font-bold text-slate-700">連線設定</button>
          <button type="button" data-z5tab="backup" class="sub-pill ${z5Tab === 'backup' ? 'active' : ''} px-3.5 py-1.5 rounded-lg bg-slate-100 font-bold text-slate-700">備份還原</button>
          <button type="button" data-z5tab="reset" class="sub-pill ${z5Tab === 'reset' ? 'active' : ''} px-3.5 py-1.5 rounded-lg bg-slate-100 font-bold text-rose-700">系統重置</button>
        </div>
      </div>

      <!-- 分頁：連線設定（低風險） -->
      <div id="z5-panel-conn" class="z5-panel space-y-3 ${z5Tab === 'conn' ? '' : 'hidden'}">
      <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-3.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="font-black text-base">🌐 雲端連線與同步</h2>
            <span class="px-2 py-0.5 rounded-full font-bold text-[11px] ${isOfflineMode ? 'bg-slate-200 text-slate-700' : (hasCloudUrl ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800')}">${friendlyCloudStatusText}</span>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" id="btnZ5ModeOffline" class="px-3 py-1.5 rounded-lg font-black border ${isOfflineMode ? 'bg-amber-400 border-amber-500 text-slate-950' : 'bg-slate-50 border-slate-300 text-slate-700'}">📴 單機離線</button>
            <button type="button" id="btnZ5ModeCloud" class="px-3 py-1.5 rounded-lg font-black border ${!isOfflineMode ? 'bg-emerald-600 border-emerald-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-700'}">🌐 雲端連線</button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mono">
          <div class="p-2.5 rounded-xl bg-slate-50 border">活動：<b>${App.State.events.length}</b> 場</div>
          <div class="p-2.5 rounded-xl bg-slate-50 border">選手：<b>${App.State.participants.length}</b> 人</div>
          <div class="p-2.5 rounded-xl bg-slate-50 border">計時：<b>${App.State.timingLogs.length}</b> 筆</div>
          <div class="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200">會員：<b>${(App.State.members || []).length}</b> 人</div>
          <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200">待同步：<b>${App.State.syncQueue.length}</b> 筆</div>
        </div>

        <div class="flex flex-wrap gap-2 items-end pt-1">
          <div class="flex-1 min-w-[260px]">
            <label class="font-bold block mb-1">Google Apps Script 網址（/exec）</label>
            <input id="z5GasUrl" value="${C.escapeHtml(App.State.gasUrl)}" placeholder="https://script.google.com/macros/s/.../exec" class="w-full px-3 py-2 border rounded-lg mono" />
          </div>
          <button type="button" id="btnZ5TestGas" class="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black">💾 儲存並測試</button>
          <button type="button" id="btnZ5Pull" class="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 font-black">🔄 立即雙向同步</button>
          <button type="button" id="btnZ5Push" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold">☁️ 上傳佇列 (${App.State.syncQueue.length})</button>
          ${App.State.syncQueue.length > 0 ? `<button type="button" id="btnZ5ClearQueue" class="px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 font-bold">🧹 清空佇列</button>` : ''}
        </div>

        <div class="pt-3 border-t space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-black text-slate-800">📧 跑者通知信公開網頁網址</div>
            <label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 cursor-pointer font-black text-[11px] ${autoSendEmailOn ? 'bg-emerald-50 border-emerald-400 text-emerald-900' : 'bg-slate-100 border-slate-300 text-slate-600'}">
              <input id="z5AutoSendEmail" type="checkbox" ${autoSendEmailOn ? 'checked' : ''} class="w-3.5 h-3.5 accent-emerald-600" />
              <span>${autoSendEmailOn ? '🟢 自動寄信：開啟' : '⚪ 自動寄信：已暫停'}</span>
            </label>
          </div>
          <div class="flex flex-wrap gap-2 items-center">
            <input id="z5SiteUrl" value="${C.escapeHtml(App.getPublicSiteUrl ? App.getPublicSiteUrl() : 'https://running-beta-ten.vercel.app/')}" placeholder="https://running-beta-ten.vercel.app/" class="flex-1 min-w-[240px] px-3 py-2 border rounded-lg mono bg-slate-50" />
            <button type="button" id="btnZ5UseCurUrl" class="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 border text-slate-700 font-bold">📍 帶入目前網址</button>
            <button type="button" id="btnZ5SaveSiteUrl" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black">💾 儲存網址</button>
            <button type="button" id="btnZ5PreviewMail" class="px-3 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-300 text-sky-900 font-black">👁️ 預覽範本</button>
          </div>
          <div id="z5MailPreviewBox" class="hidden p-3.5 rounded-xl bg-slate-950 text-slate-100 border border-slate-700 space-y-2">
            <div class="flex items-center justify-between text-xs font-black text-amber-300">
              <span>📧 報名／入帳通知信範本預覽</span>
              <button type="button" id="btnZ5CloseMailPreview" class="px-2 py-0.5 rounded bg-slate-800 text-slate-200">✕ 關閉</button>
            </div>
            <pre id="z5MailPreviewText" class="mono text-[11px] leading-relaxed whitespace-pre-wrap max-h-72 overflow-y-auto text-emerald-200"></pre>
          </div>
        </div>

        <div class="pt-3 border-t space-y-2">
          <div class="font-black text-slate-800">進階單向同步與部署設定</div>
          <div class="flex flex-wrap gap-2 items-center">
            <button type="button" id="btnZ5PullOnly" class="px-3.5 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-300 text-sky-950 font-black">⬇️ 拉取雲端</button>
            <button type="button" id="btnZ5ForcePushAll" class="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black">📤 強制推送設定</button>
            <button type="button" id="btnZ5CopyConfigJs" class="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black">📋 複製 config.js</button>
          </div>
        </div>
      </div>

      ${isSuper ? (() => {
        const ms = App.getMapSettings ? App.getMapSettings() : { enableLiveMap: true, mapProvider: 'osm', mapPollSeconds: 30 };
        return `
        <div class="bg-white p-4 rounded-2xl border-2 border-emerald-300 shadow-sm space-y-3 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-2">
            <h3 class="font-black text-sm text-emerald-950">🗺️ 即時賽道地圖（免費台灣 / OSM・\$0）</h3>
            <label class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 cursor-pointer font-black ${ms.enableLiveMap ? 'bg-emerald-50 border-emerald-400 text-emerald-900' : 'bg-slate-100 border-slate-300 text-slate-600'}">
              <input id="z5MapEnable" type="checkbox" ${ms.enableLiveMap ? 'checked' : ''} class="w-4 h-4 accent-emerald-600" />
              <span>${ms.enableLiveMap ? '🟢 已啟用' : '⚪ 已隱藏'}</span>
            </label>
          </div>
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div class="w-full sm:w-64">
              <label class="font-bold block mb-1">背景刷新間隔（秒）</label>
              <input id="z5MapPollSec" type="number" min="15" max="180" value="${ms.mapPollSeconds}" class="w-full px-2.5 py-2 border rounded-lg mono bg-slate-50" />
            </div>
            <button type="button" id="btnZ5SaveMapSettings" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow">💾 儲存設定</button>
          </div>
        </div>`;
      })() : ''}

      ${isSuper ? (() => {
        const notifyUrl = C.getPayuniNotifyUrl(App.getPublicSiteUrl ? App.getPublicSiteUrl() : '');
        const payuniEvents = (App.State.events || []).filter((e) => C.getEventPaymentMode(e) === 'ONLINE_PAYUNi');
        const configuredCnt = payuniEvents.filter((e) => C.getEventPayuniConfig(e).configured).length;
        const missingCnt = Math.max(0, payuniEvents.length - configuredCnt);
        return `
        <div class="bg-white p-4 rounded-2xl border-2 border-teal-300 shadow-sm space-y-2.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-teal-100 pb-2">
            <h3 class="font-black text-sm text-teal-950">💳 統一金流 Webhook（唯讀）</h3>
            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span class="px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 border border-teal-300 font-black">多商戶 ${payuniEvents.length} 場</span>
              <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-black">✅ 已綁 ${configuredCnt}</span>
              ${missingCnt > 0 ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-black">⚠️ 待補 ${missingCnt}</span>` : ''}
            </div>
          </div>
          <div class="p-2.5 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-black text-teal-950 mb-0.5">🔗 Notify URL</div>
              <code id="z5PayuniNotifyUrlCode" class="block px-2 py-1 rounded bg-white border border-teal-200 mono text-[11px] text-slate-800 break-all select-all">${C.escapeHtml(notifyUrl)}</code>
            </div>
            <button type="button" id="btnZ5CopyPayuniNotify" data-notify-url="${C.escapeHtml(notifyUrl)}" class="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-black shadow-sm shrink-0">📋 複製網址</button>
          </div>
          <details class="text-[11px] text-slate-600">
            <summary class="cursor-pointer font-bold text-teal-900">ℹ️ 金鑰隔離說明</summary>
            <div class="pt-1 leading-relaxed">各活動收款金鑰由承辦人於「活動設定 → 基本設定」各自綁定；HashKey / HashIV 獨立存放於雲端 EventPayuniSecrets，絕不納入備份檔。</div>
          </details>
        </div>`;
      })() : ''}
      </div>

      <!-- 分頁：備份還原（中風險） -->
      <div id="z5-panel-backup" class="z5-panel space-y-3 ${z5Tab === 'backup' ? '' : 'hidden'}">
        <div class="bg-white p-4 rounded-2xl border-2 border-sky-300 shadow-sm space-y-2.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-2">
            <h3 class="font-black text-sm text-sky-950">📦 單場活動隔離備份與還原</h3>
            <details class="text-[11px] text-slate-600">
              <summary class="cursor-pointer font-bold text-sky-800">ℹ️ 隔離規則</summary>
              <div class="pt-1">還原單一活動檔案時僅覆寫該場設定、組別、站點、選手與計時紀錄，絕不影響會員資料庫、其他場次或歷年成績。</div>
            </details>
          </div>
          <div class="flex flex-wrap gap-2 items-center">
            <select id="z5SingleEventSel" class="flex-1 min-w-[240px] px-3 py-2 border rounded-xl bg-slate-50 font-bold">
              ${singleBackupEvents.length
                ? singleBackupEvents.map((e) => `<option value="${C.escapeHtml(e.eventId)}">${e.status === 'finished' ? '[已結案] ' : '[進行中] '}${C.escapeHtml(e.nameZh)} (${C.escapeHtml(e.eventId)})</option>`).join('')
                : '<option value="">（尚無可備份之活動）</option>'}
            </select>
            <button type="button" id="btnZ5BackupSingleEvent" ${singleBackupEvents.length ? '' : 'disabled'} class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-black shadow">💾 單場備份</button>
            <label class="px-4 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-950 font-black cursor-pointer">
              📥 單場還原<input id="z5RestoreSingleEvent" type="file" accept=".json" class="hidden" />
            </label>
          </div>
        </div>

        <div class="bg-white p-4 rounded-2xl border-2 border-amber-300 shadow-sm space-y-2.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <h3 class="font-black text-sm text-amber-950">🔐 全站資料庫備份與還原</h3>
            <details class="text-[11px] text-slate-600">
              <summary class="cursor-pointer font-bold text-amber-800">ℹ️ 安全防呆</summary>
              <div class="pt-1">全站覆蓋還原強制執行「二次密碼驗證 ＋ 關鍵字確認」，防止誤覆寫正式資料。</div>
            </details>
          </div>
          <div class="flex flex-wrap gap-2 items-center">
            <button type="button" id="btnZ5DownloadJson" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black shadow">⬇️ 全站備份</button>
            <label class="px-4 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-950 font-black cursor-pointer">
              ➕ 合併還原<input id="z5RestoreMerge" type="file" accept=".json" class="hidden" />
            </label>
            <label class="px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950 font-black cursor-pointer">
              ♻️ 覆蓋還原<input id="z5RestoreOverwrite" type="file" accept=".json" class="hidden" />
            </label>
          </div>
        </div>
      </div>

      <!-- 分頁：系統重置（高風險・二次密碼 RESET 防呆） -->
      <div id="z5-panel-reset" class="z5-panel space-y-3 ${z5Tab === 'reset' ? '' : 'hidden'}">
        <div class="bg-white p-4 rounded-2xl border-2 border-rose-300 shadow-sm space-y-3 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100 pb-2">
            <h3 class="font-black text-sm text-rose-900">⚠️ 系統重置（清空全庫並重建預設帳號）</h3>
            <span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-black text-[11px]">二次密碼 ＋ RESET 防呆</span>
          </div>
          <div class="text-slate-600 leading-relaxed">
            清空全部活動、金流金鑰（EventPayuniSecrets）、分組、站點、報名、計時與歷屆成績，並重建預設管理帳號（保留系統參數 GlobalConfig 與會員資料庫 Members）。
          </div>
          <div>
            <button type="button" id="btnZ5ClearAll" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black shadow">🗑️ 清空全庫並重建</button>
          </div>
        </div>
      </div>`;

    $$('[data-z5tab]').forEach((b) => {
      b.onclick = () => {
        const t = b.dataset.z5tab;
        App.State.z5ActiveTab = t;
        $$('[data-z5tab]').forEach((x) => x.classList.toggle('active', x.dataset.z5tab === t));
        $$('.z5-panel').forEach((p) => p.classList.add('hidden'));
        $(`#z5-panel-${t}`)?.classList.remove('hidden');
      };
    });
    }

    if ($('#btnZ5ModeOffline')) $('#btnZ5ModeOffline').onclick = () => App.setSyncMode('offline');
    if ($('#btnZ5ModeCloud')) $('#btnZ5ModeCloud').onclick = () => App.setSyncMode('cloud');
    if ($('#z5GasUrl')) {
      $('#z5GasUrl').onchange = (e) => {
        const url = e.target.value.trim();
        App.State.gasUrl = url;
        localStorage.setItem('TUR_GAS_URL', url);
        App.updateNetworkBadge();
      };
    }
    if ($('#btnZ5TestGas')) {
      $('#btnZ5TestGas').onclick = async () => {
        const url = (isSuper && $('#z5GasUrl')) ? $('#z5GasUrl').value.trim() : String(App.State.gasUrl || '').trim();
        if (!url) return App.toast(isSuper ? '請先貼上 GAS 網址（尾端為 /exec）' : '尚未設定雲端連線位址，請洽系統管理員', 'warn');
        try {
          const res = await C.gasGet(url, { action: 'health' });
          if (!res.ok) throw new Error(res.error);
          if (isSuper) {
            App.State.gasUrl = url;
            localStorage.setItem('TUR_GAS_URL', url);
          }
          App.updateNetworkBadge();
          const srvTimeDisp = (typeof res.serverTime === 'number' && isFinite(res.serverTime))
            ? C.formatDateTime(new Date(res.serverTime))
            : (res.serverTimeText || res.serverTime || '');
          App.toast(isSuper ? `✅ GAS 連線測試成功並已儲存！(${srvTimeDisp})` : `✅ 協會雲端連線正常！(${srvTimeDisp})`, 'success');
        } catch (err) {
          App.toast(`連線失敗：${err.message}`, 'error');
        }
      };
    }
    if ($('#btnZ5Pull')) $('#btnZ5Pull').onclick = () => App.syncBidirectional(false);
    if ($('#btnZ5Push')) $('#btnZ5Push').onclick = () => App.syncPushNow(false);
    if ($('#btnZ5ClearQueue')) {
      $('#btnZ5ClearQueue').onclick = async () => {
        const cnt = App.State.syncQueue.length;
        if (!cnt) return;
        if (!confirm(`確定清空本機待同步佇列（共 ${cnt} 筆）？\n\n清空後這些尚未上傳的暫存項目將不再送往雲端；若需還原雲端最新資料，請接著按「🔄 立即雙向同步」。`)) return;
        if (App.clearSyncQueueLocal) await App.clearSyncQueueLocal();
        renderZone5(App);
        App.toast(`🧹 已清空 ${cnt} 筆待同步佇列，可按「🔄 立即雙向同步」以雲端為準同步`, 'info');
      };
    }
    if ($('#btnZ5UseCurUrl')) {
      $('#btnZ5UseCurUrl').onclick = () => {
        const u = `${window.location.origin}${String(window.location.pathname || '/').replace(/index\.html$/i, '')}`;
        if ($('#z5SiteUrl')) $('#z5SiteUrl').value = u.endsWith('/') ? u : (u + '/');
        App.toast('已帶入目前瀏覽器網址，請點「💾 儲存網址」套用至雲端', 'info');
      };
    }
    if ($('#z5AutoSendEmail')) {
      $('#z5AutoSendEmail').onchange = async (e) => {
        const val = e.target.checked ? '1' : '0';
        const rec = { configKey: 'autoSendEmail', configValue: val, description: '報名與入帳確認自動寄信開關 (1=開/0=關)', updatedAt: C.formatDateTime() };
        const idx = (App.State.globalConfig || []).findIndex((g) => g.configKey === 'autoSendEmail');
        if (idx >= 0) App.State.globalConfig[idx] = rec;
        else App.State.globalConfig.push(rec);
        await C.TurDB.put('globalConfig', rec);
        await App.enqueueSync('saveGlobalConfig', { items: [rec] });
        renderZone5(App);
        App.toast(val === '1' ? '📧 已開啟全站自動寄發通知信' : '📧 已暫停全站自動寄發通知信', 'success');
      };
    }
    if ($('#btnZ5SaveSiteUrl')) {
      $('#btnZ5SaveSiteUrl').onclick = async () => {
        const val = String($('#z5SiteUrl')?.value || '').trim();
        if (!/^https?:\/\//i.test(val)) return App.toast('請輸入以 https:// 開頭的正確網站網址', 'error');
        const rec = { configKey: 'siteUrl', configValue: val, description: '系統公開網頁網址（自動附於跑者報名與入帳通知信）', updatedAt: C.formatDateTime() };
        const idx = (App.State.globalConfig || []).findIndex((g) => g.configKey === 'siteUrl');
        if (idx >= 0) App.State.globalConfig[idx] = rec;
        else App.State.globalConfig.push(rec);
        await C.TurDB.put('globalConfig', rec);
        await App.enqueueSync('saveGlobalConfig', { items: [rec] });
        App.toast(`💾 已儲存通知信網頁網址：${val}`, 'success');
      };
    }
    if ($('#btnZ5PreviewMail')) {
      $('#btnZ5PreviewMail').onclick = () => {
        const boxEl = $('#z5MailPreviewBox');
        const preEl = $('#z5MailPreviewText');
        if (!boxEl || !preEl) return;
        const url = String($('#z5SiteUrl')?.value || '').trim() || 'https://running-beta-ten.vercel.app/';
        preEl.textContent = [
          '主旨：【跑管家｜TUR 台灣超級跑者】報名成功通知 / 資料修改確認通知（個人報名／團體報名／聯合報名）- <活動名稱>',
          '------------------------------------------------------------',
          '跑者 您好：',
          '',
          '一、本次報名情形與訂單明細（自動判定個人報名 / 團體報名 / 聯合報名，完整列出各場次、組別、團員、序號、號碼布與總額）',
          '',
          '二、跑管家｜TUR 台灣超級跑者官方網站',
          `👉 官方網頁網址：${url}`,
          '',
          '三、報名資料查詢與修改方式',
          '開啟上方網站 → 點選「活動報名」→「查詢與修改」→ 輸入身分證字號與報名序號即可線上修改聯絡資料、飲食（葷/素）或補填匯款末五碼（修改完成將自動重寄最新確認信）。',
          '',
          '四、賽前／當日自助報到、晶片作業與賽道戰情查詢指南（首頁「🏃 選手專區」）',
          '1. ✍️ 自助寫卡與報到：首頁「🏃 選手專區」→ 選擇場次 → 自助寫卡/報到（Android Chrome 開啟 NFC 貼空卡秒速完成；iPhone 請至現場櫃檯協助）。',
          '2. 🔍 自助查詢晶片：於「🏃 選手專區」貼卡即刻核對姓名、組別與報到狀態。',
          '3. ⚡ 賽道戰情室：於「🏃 選手專區」選擇場次後點「⚡ 賽道戰情室」（或首頁「成績查詢 → 即時成績」），掌握即時名次、各站通過時間，結案後直接下載完賽證書。',
          '4. 🛑 賽道棄賽回報（DNF）：賽途中不適退賽請至首頁「🏃 選手專區 → 🛑 棄賽回報」感應晶片或請志工代辦，確保安全與接駁。'
        ].join('\n');
        boxEl.classList.toggle('hidden');
      };
    }
    if ($('#btnZ5CloseMailPreview')) {
      $('#btnZ5CloseMailPreview').onclick = () => $('#z5MailPreviewBox')?.classList.add('hidden');
    }
    if ($('#btnZ5SaveMapSettings')) {
      $('#btnZ5SaveMapSettings').onclick = async () => {
        const enableVal = $('#z5MapEnable')?.checked ? '1' : '0';
        const pollVal = String(Math.max(15, Math.min(180, Number($('#z5MapPollSec')?.value || 30))));
        const nowTs = C.formatDateTime();
        const items = [
          { configKey: 'enableLiveMap', configValue: enableVal, description: '是否啟用即時賽道地圖（1=啟用, 0=隱藏）', updatedAt: nowTs },
          { configKey: 'mapProvider', configValue: 'osm', description: '地圖引擎模式（固定為免費台灣/OSM）', updatedAt: nowTs },
          { configKey: 'mapPollSeconds', configValue: pollVal, description: '公開即時地圖自動輪詢間隔（秒）', updatedAt: nowTs }
        ];
        for (const rec of items) {
          const idx = (App.State.globalConfig || []).findIndex((g) => g.configKey === rec.configKey);
          if (idx >= 0) App.State.globalConfig[idx] = rec;
          else App.State.globalConfig.push(rec);
          await C.TurDB.put('globalConfig', rec);
        }
        try {
          localStorage.setItem('TUR_ENABLE_LIVE_MAP', enableVal);
          localStorage.setItem('TUR_MAP_PROVIDER', 'osm');
          localStorage.removeItem('TUR_GMAPS_API_KEY');
        } catch (_) {}
        await App.enqueueSync('saveGlobalConfig', { items });
        renderZone5(App);
        App.toast(enableVal === '1'
          ? `✅ 已儲存即時地圖設定（免費台灣/OSM 圖資・刷新 ${pollVal} 秒）`
          : '✅ 已關閉即時地圖顯示（全站已無痛隱藏）', 'success');
      };
    }

    if ($('#btnZ5CopyPayuniNotify')) {
      $('#btnZ5CopyPayuniNotify').onclick = async () => {
        const url = $('#btnZ5CopyPayuniNotify').dataset.notifyUrl || C.getPayuniNotifyUrl(App.getPublicSiteUrl ? App.getPublicSiteUrl() : '');
        try {
          await navigator.clipboard.writeText(url);
          App.toast(`📋 已複製全站統一金流 Notify URL：${url}`, 'success');
        } catch (_) {
          prompt('請複製全站統一金流 Notify URL：', url);
        }
      };
    }

    if ($('#btnZ5PullOnly')) $('#btnZ5PullOnly').onclick = () => App.syncPullOnlyFromCloud();
    if ($('#btnZ5ForcePushAll')) $('#btnZ5ForcePushAll').onclick = () => App.syncForcePushAllToCloud();
    if ($('#btnZ5CopyConfigJs')) {
      $('#btnZ5CopyConfigJs').onclick = async () => {
        const txt = App.buildConfigJsContent();
        try {
          await navigator.clipboard.writeText(txt);
          App.toast('📋 已複製 config.js 內容！請直接貼上覆蓋專案根目錄之 config.js 並重新部署', 'success');
        } catch (_) {
          prompt('請全選複製以下 config.js 內容並存檔覆蓋專案根目錄之 config.js：', txt);
        }
      };
    }

    // 單一活動隔離備份／還原／刪除（承辦人限本人活動 ＋ 最高管理員全平台）
    if ($('#btnZ5BackupSingleEvent')) {
      $('#btnZ5BackupSingleEvent').onclick = () => {
        const evId = $('#z5SingleEventSel')?.value;
        const ev = singleBackupEvents.find((e) => e.eventId === evId);
        if (!ev) return App.toast('請先選擇要備份的活動', 'warn');
        downloadSingleEventBackup(App, ev);
      };
    }
    if ($('#btnZ5DeleteSingleEvent')) {
      $('#btnZ5DeleteSingleEvent').onclick = () => {
        const evId = $('#z5SingleEventSel')?.value;
        const ev = singleBackupEvents.find((e) => e.eventId === evId);
        if (!ev) return App.toast('請先選擇要刪除的活動', 'warn');
        openDeleteEventModal(App, ev);
      };
    }
    $$('[data-z5-row-backup]').forEach((b) => {
      b.onclick = () => {
        const ev = singleBackupEvents.find((e) => e.eventId === b.dataset.z5RowBackup);
        if (ev) downloadSingleEventBackup(App, ev);
      };
    });
    $$('[data-z5-row-delete]').forEach((b) => {
      b.onclick = () => {
        const ev = singleBackupEvents.find((e) => e.eventId === b.dataset.z5RowDelete);
        if (ev) openDeleteEventModal(App, ev);
      };
    });

    if ($('#z5RestoreSingleEvent')) {
      $('#z5RestoreSingleEvent').onchange = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
          const data = JSON.parse(await file.text());
          if (data.backupScope !== 'single_event' || !data.event || !data.event.eventId) {
            return App.toast('❌ 格式不符：請選擇「單場活動備份 (.json)」檔案（禁止匯入全站備份）', 'error');
          }
          const evId = String(data.event.eventId).trim();
          const curUnLower = String(curUser?.username || '').trim().toLowerCase();
          const backupOwnerLower = String(data.event.ownerUsername || '').trim().toLowerCase();
          const existingEv = App.State.events.find((x) => x.eventId === evId);
          const existingOwnerLower = String(existingEv?.ownerUsername || '').trim().toLowerCase();
          if (!isSuper) {
            if (backupOwnerLower && backupOwnerLower !== curUnLower) {
              return App.toast('⛔ 權限隔離：此備份檔屬於其他承辦人，禁止還原匯入！', 'error');
            }
            if (existingEv && existingOwnerLower && existingOwnerLower !== curUnLower) {
              return App.toast('⛔ 權限隔離：此活動編號屬於其他承辦人，禁止覆寫！', 'error');
            }
          }
          const cats = Array.isArray(data.categories) ? data.categories.filter((c) => c.eventId === evId) : [];
          const sts = Array.isArray(data.stations) ? data.stations.filter((s) => s.eventId === evId) : [];
          const parts = Array.isArray(data.participants) ? data.participants.filter((p) => p.eventId === evId) : [];
          const logs = Array.isArray(data.timingLogs) ? data.timingLogs.filter((l) => l.eventId === evId) : [];
          if (!confirm(`確定還原單場活動「${data.event.nameZh || evId}」？\n\n將還原該場活動：組別 ${cats.length} / 站點 ${sts.length} / 選手 ${parts.length} / 計時 ${logs.length}\n\n🛡️ 隔離保護：會員資料庫、其他場次活動與歷年成績完全不受影響。`)) return;

          const restoredEv = C.sanitizeEventForStorage({ ...data.event });
          if (!isSuper) restoredEv.ownerUsername = curUser.username;
          const usesPayuni = C.getEventPaymentMode(restoredEv) === 'ONLINE_PAYUNi' ||
            Boolean(data.event.payuniConfigured) ||
            Boolean(String(restoredEv.payuniMerId || '').trim());
          let payuniKeyMissing = false;

          // 若目前為雲端連線，同步寫回 Google 試算表並做伺服器端歸屬權限與金鑰校驗；離線則排入待傳佇列並保守重置金流狀態
          const restorePayload = {
            event: restoredEv,
            categories: cats,
            stations: sts,
            participants: parts,
            timingLogs: logs
          };
          const isCloudOnline = App.State.syncMode === 'cloud' && C.isValidGasUrl(App.State.gasUrl) && navigator.onLine;
          if (isCloudOnline) {
            const needChunked = (parts.length + logs.length) > 400;
            if (!needChunked) {
              const res = await C.gasPost(App.State.gasUrl, {
                action: 'restoreSingleEvent',
                ...restorePayload
              }, { timeoutMs: 25000 });
              if (!res || !res.ok) {
                return App.toast(`🔒 雲端還原失敗：${res?.error || '伺服器未確認寫入'}`, 'error');
              }
              restoredEv.payuniConfigured = Boolean(res.payuniConfigured);
              payuniKeyMissing = Boolean(res.payuniKeyMissing);
            } else {
              // 千人以上單場備份：自動啟用分批切塊還原（每批 250 名選手 / 500 筆晶片明細），防止 GAS 逾時
              const PART_CHUNK = 250;
              const LOG_CHUNK = 500;
              const totalSteps = 1 + Math.ceil(parts.length / PART_CHUNK) + Math.ceil(logs.length / LOG_CHUNK);
              let doneSteps = 0;
              App.toast(`⏳ 啟動大場次切塊還原（共 ${totalSteps} 批），請勿關閉視窗…`, 'info');
              const initRes = await C.gasPost(App.State.gasUrl, {
                action: 'restoreSingleEvent',
                mode: 'init',
                event: restoredEv,
                categories: cats,
                stations: sts
              }, { timeoutMs: 30000 });
              if (!initRes || !initRes.ok) {
                return App.toast(`🔒 雲端還原初始化失敗：${initRes?.error || '伺服器未確認寫入'}`, 'error');
              }
              restoredEv.payuniConfigured = Boolean(initRes.payuniConfigured);
              payuniKeyMissing = Boolean(initRes.payuniKeyMissing);
              doneSteps++;

              for (let i = 0; i < parts.length; i += PART_CHUNK) {
                const slice = parts.slice(i, i + PART_CHUNK);
                const rP = await C.gasPost(App.State.gasUrl, {
                  action: 'restoreSingleEvent',
                  mode: 'append_participants',
                  event: { eventId: evId, ownerUsername: restoredEv.ownerUsername },
                  participants: slice
                }, { timeoutMs: 30000 });
                if (!rP || !rP.ok) {
                  return App.toast(`🔒 選手名單分批還原失敗（第 ${doneSteps + 1}/${totalSteps} 批）：${rP?.error || '寫入逾時'}`, 'error');
                }
                doneSteps++;
                App.toast(`⏳ 雲端還原進度 ${Math.round((doneSteps / totalSteps) * 100)}%（選手 ${Math.min(i + PART_CHUNK, parts.length)}/${parts.length}）`, 'info');
              }

              for (let i = 0; i < logs.length; i += LOG_CHUNK) {
                const slice = logs.slice(i, i + LOG_CHUNK);
                const rL = await C.gasPost(App.State.gasUrl, {
                  action: 'restoreSingleEvent',
                  mode: 'append_logs',
                  event: { eventId: evId, ownerUsername: restoredEv.ownerUsername },
                  timingLogs: slice
                }, { timeoutMs: 30000 });
                if (!rL || !rL.ok) {
                  return App.toast(`🔒 晶片明細分批還原失敗（第 ${doneSteps + 1}/${totalSteps} 批）：${rL?.error || '寫入逾時'}`, 'error');
                }
                doneSteps++;
                App.toast(`⏳ 雲端還原進度 ${Math.round((doneSteps / totalSteps) * 100)}%（計時 ${Math.min(i + LOG_CHUNK, logs.length)}/${logs.length}）`, 'info');
              }
            }
          } else {
            if (usesPayuni) {
              restoredEv.payuniConfigured = false;
              payuniKeyMissing = true;
            }
            await App.enqueueSync('restoreSingleEvent', restorePayload, false);
          }

          App.State.events = [...App.State.events.filter((x) => x.eventId !== evId), restoredEv];
          App.State.categories = [...App.State.categories.filter((x) => x.eventId !== evId), ...cats];
          App.State.stations = [...App.State.stations.filter((x) => x.eventId !== evId), ...sts];
          App.State.participants = [...App.State.participants.filter((x) => x.eventId !== evId), ...parts];
          App.State.timingLogs = [...App.State.timingLogs.filter((x) => x.eventId !== evId), ...logs];
          if (Array.isArray(data.eventComments)) {
            const cmts = data.eventComments.filter((c) => c.eventId === evId);
            App.State.eventComments = [...(App.State.eventComments || []).filter((x) => x.eventId !== evId), ...cmts];
            await C.TurDB.clearAndFill('eventComments', App.State.eventComments);
          }
          App.State._dataRev = (App.State._dataRev || 0) + 1;

          await C.TurDB.clearAndFill('events', App.State.events);
          await C.TurDB.clearAndFill('categories', App.State.categories);
          await C.TurDB.clearAndFill('stations', App.State.stations);
          await C.TurDB.clearAndFill('participants', App.State.participants);
          await C.TurDB.clearAndFill('timingLogs', App.State.timingLogs);

          invalidateZ1Cache();
          App.rebuildIndices();
          App.renderAll();
          const missingPassSts = sts.filter((s) => !String(s.passcode || '').trim() && !s.hasPasscode);
          if (payuniKeyMissing) {
            const keyWarnMsg = '✅ 活動資料已還原！基於資安考量，備份檔未包含金流金鑰，請前往「專區 1 → 階段 1」重新輸入 HashKey / HashIV 後再開放收款。'
              + (missingPassSts.length ? `\n\n🔑 另偵測到 ${missingPassSts.length} 個站點未含密碼，建議至「站點設定」點選「🔑 一鍵設定全站密碼」。` : '');
            App.toast(keyWarnMsg, 'warn');
            alert(keyWarnMsg);
          } else if (missingPassSts.length > 0) {
            App.toast(`✅ 已還原「${restoredEv.nameZh}」，偵測到 ${missingPassSts.length} 站尚未設定密碼，請至站點管理點「🔑 一鍵設定全站密碼」補齊。`, 'warn');
          } else {
            App.toast(`✅ 已完成單場活動「${restoredEv.nameZh}」隔離還原（會員與其他場次均完整保留）`, 'success');
          }
        } catch (err) {
          App.toast(`單場活動還原失敗：${err.message}`, 'error');
        }
      };
    }

    if (isSuper) {
      $('#btnZ5DownloadJson').onclick = () => {
        const dump = {
          backupScope: 'full_site',
          version: 'v6.3', exportedAt: C.formatDateTime(),
          events: (App.State.events || []).map((e) => C.sanitizeEventForStorage(e)),
          categories: App.State.categories, stations: App.State.stations,
          participants: App.State.participants, timingLogs: App.State.timingLogs,
          historyResults: App.State.historyResults, members: App.State.members || [],
          users: App.State.users,
          globalConfig: C.sanitizeGlobalConfigForExport(App.State.globalConfig),
          announcements: App.State.announcements || []
        };
        downloadText(`TUR_FullBackup_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(dump, null, 2), 'application/json');
        App.toast('💾 已下載全站完整封存備份 (.json)（已自動排除金流金鑰明文）', 'success');
      };

      const handleRestore = async (file, mode) => {
        if (!file) return;
        try {
          const data = JSON.parse(await file.text());
          if (data.backupScope === 'single_event') {
            return App.toast('⚠️ 此檔案為「單一活動隔離備份」，請使用上方「📥 還原單一活動」入口！', 'warn');
          }
          if (mode === 'overwrite') {
            const ok = verifySuperAdminSecondaryPassword(
              '全站覆蓋還原',
              'OVERWRITE',
              '即將以備份檔完整覆寫本機所有活動、選手、計時、歷年成績、會員與帳號資料！\n建議先下載一份目前備份留存。'
            );
            if (!ok) return;
          }
          const hasEmbeddedSecrets = Array.isArray(data.eventPayuniSecrets) && data.eventPayuniSecrets.length > 0;
          const payuniResetEvents = [];
          const sanitizeRestoredEvent = (rawEv) => {
            const ev = C.sanitizeEventForStorage(rawEv);
            if (!hasEmbeddedSecrets) {
              const usesPayuni = C.getEventPaymentMode(ev) === 'ONLINE_PAYUNi' || Boolean(ev.payuniConfigured) || Boolean(String(ev.payuniMerId || '').trim());
              if (usesPayuni) {
                ev.payuniConfigured = false;
                payuniResetEvents.push({ eventId: ev.eventId, nameZh: ev.nameZh || ev.eventId, ownerUsername: ev.ownerUsername || '' });
              }
            }
            return ev;
          };
          const stores = ['events', 'categories', 'stations', 'participants', 'timingLogs', 'historyResults', 'members', 'users', 'globalConfig', 'announcements'];
          for (const st of stores) {
            if (!Array.isArray(data[st])) continue;
            if (mode === 'overwrite') {
              let nextList = st === 'events' ? data[st].map(sanitizeRestoredEvent) : data[st];
              if (st === 'users') {
                nextList = nextList.map((u) => C.normalizeUserRecord(u)).filter((u) => u.username);
                const hasActiveSuper = nextList.some((u) => u.role === 'super_admin' && C.isUserEnabled(u));
                if (!hasActiveSuper) {
                  const baseSuper = C.buildCleanBaseUsers().find((u) => u.role === 'super_admin');
                  if (baseSuper) nextList.unshift(baseSuper);
                }
              }
              App.State[st] = nextList;
              await C.TurDB.clearAndFill(st, nextList);
            } else {
              const kf = C.TurDB.KEY_PATHS[st];
              const map = new Map((App.State[st] || []).map((x) => [String(x[kf]), x]));
              data[st].forEach((x) => {
                if (!x || !x[kf]) return;
                const rec = st === 'users' ? C.normalizeUserRecord(x) : (st === 'events' ? sanitizeRestoredEvent(x) : x);
                map.set(String(rec[kf]), rec);
              });
              const merged = [...map.values()];
              if (st === 'users' && !merged.some((u) => u.role === 'super_admin' && C.isUserEnabled(u))) {
                const baseSuper = C.buildCleanBaseUsers().find((u) => u.role === 'super_admin');
                if (baseSuper) merged.unshift(baseSuper);
              }
              App.State[st] = merged;
              await C.TurDB.clearAndFill(st, App.State[st]);
            }
          }
          // 還原後清除殘留同步佇列，避免舊待傳變更覆蓋還原結果
          App.State.syncQueue = [];
          await C.TurDB.clear('syncQueue');
          invalidateZ1Cache();
          App.rebuildIndices();
          App.renderAll();
          const cloudHint = App.State.syncMode === 'cloud'
            ? '（目前為雲端模式：如需同步覆蓋雲端請點「📤 強制推送本機設定至雲端」，推送時將自動比對雲端金鑰表）'
            : '';
          App.toast(`✅ 已完成「${mode === 'merge' ? '全站合併還原（去重累加）' : '全站覆蓋還原（整機回溯）'}」${cloudHint}`, 'success');
          if (payuniResetEvents.length > 0) {
            const listTxt = payuniResetEvents.map((x) => `• ${x.nameZh} (${x.eventId}${x.ownerUsername ? `｜承辦：${x.ownerUsername}` : ''})`).join('\n');
            alert(`⚠️ 金流金鑰安全提醒\n\n基於資安考量，備份檔未包含 EventPayuniSecrets 金鑰表，已先將以下 ${payuniResetEvents.length} 場統一金流活動重置為「待補金鑰」狀態：\n\n${listTxt}\n\n若需覆寫雲端請點「📤 強制推送本機設定至雲端」（系統會自動比對雲端既有金鑰）；缺少金鑰者請通知承辦人至「專區 1 → 階段 1」補填 HashKey / HashIV。`);
          }
        } catch (err) {
          App.toast(`還原失敗：${err.message}`, 'error');
        }
      };

      $('#z5RestoreMerge').onchange = (e) => { const f = e.target.files?.[0]; e.target.value = ''; handleRestore(f, 'merge'); };
      $('#z5RestoreOverwrite').onchange = (e) => { const f = e.target.files?.[0]; e.target.value = ''; handleRestore(f, 'overwrite'); };

      $('#btnZ5ClearAll').onclick = async () => {
        const hasCloud = Boolean(App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine);
        const ok = verifySuperAdminSecondaryPassword(
          '清空全站活動並重建預設帳號',
          'RESET',
          `高風險不可逆操作！即將清空「${hasCloud ? '本機＋雲端 Google 試算表' : '本機資料庫'}」：\n` +
          `• 清空全部活動、金流金鑰 (EventPayuniSecrets)、分組、站點、報名、計時與歷屆成績\n` +
          `• 重建預設管理與作業帳號（保留系統參數 GlobalConfig 與會員資料庫 Members）`
        );
        if (!ok) return;

        for (const st of ['events', 'categories', 'stations', 'participants', 'timingLogs', 'historyResults', 'syncQueue']) {
          App.State[st] = [];
          await C.TurDB.clear(st);
        }
        const cleanUsers = C.buildCleanBaseUsers();
        App.State.users = cleanUsers;
        await C.TurDB.clearAndFill('users', cleanUsers);

        const initFlag = { configKey: 'platformInitialized', configValue: '1', description: '平台已完成初始化清空重建', updatedAt: C.formatDateTime() };
        App.State.globalConfig = (App.State.globalConfig || []).filter((g) => g.configKey !== 'platformInitialized');
        App.State.globalConfig.push(initFlag);
        await C.TurDB.put('globalConfig', initFlag);
        localStorage.setItem('TUR_CLEAN_RESET', '1');

        // 維持最高管理員登入狀態
        const superAcc = cleanUsers.find((x) => x.role === 'super_admin') || cleanUsers[0];
        App.State.currentUser = superAcc;
        sessionStorage.setItem('TUR_V3_SESSION', JSON.stringify({ username: superAcc.username, opEventId: '' }));

        let cloudMsg = '（純本機模式）';
        if (hasCloud) {
          App.toast('☁️ 正在同步清空雲端 Google 試算表並重建基礎帳號…', 'info');
          try {
            const res = await C.gasPost(App.State.gasUrl, { action: 'resetCleanPlatform' });
            if (res && res.ok) cloudMsg = `（☁️ 雲端 6 表已清空並重建 ${res.usersCount || 8} 組預設帳號！）`;
            else cloudMsg = `（⚠️ 雲端回報：${res?.error || '失敗'}，請確認已部署最新版 Code.gs）`;
          } catch (err) {
            cloudMsg = `（⚠️ 雲端同步失敗：${err.message}）`;
          }
        }

        App.State.z1EventId = '';
        App.State.z2EventId = '';
        invalidateZ1Cache();
        App.rebuildIndices();
        App.renderAll();
        App.toast(`🗑️ 已清空全部活動、報名與歷屆成績，並重建基礎帳號！${cloudMsg}`, 'success');
      };
    }
  }

  /* ==========================================================================
   * Zone News：📢 最新消息發布與承辦人明細管理（期限內顯示／過期自動隱藏）
   * ========================================================================== */
  let znEditId = '';
  let znFormOpen = false;
  let znFilterStatus = 'all'; // 'all' | 'active' | 'scheduled' | 'expired'
  let znSortOrder = 'desc'; // 'desc' | 'asc'
  let znPage = 1;

  function renderZoneNews(App) {
    const box = $('#view-zone-news');
    if (!box) return;
    const curUser = App.State.currentUser;
    const isSuper = curUser && curUser.role === 'super_admin';
    const isOrg = curUser && curUser.role === 'organizer';
    if (!isSuper && !isOrg) {
      box.innerHTML = `<div class="bg-white p-6 rounded-2xl border text-center text-sm text-rose-600 font-bold">⛔ 此專區僅限承辦人與最高管理員使用</div>`;
      return;
    }

    const todayStr = C.getTodayDateStr();
    const defaultExpire = C.addDaysDateStr(todayStr, 30);
    const curUn = String(curUser.username || '').trim().toLowerCase();
    const allList = Array.isArray(App.State.announcements) ? App.State.announcements : [];

    // 承辦人僅管理自己發布的消息；最高管理員可管理全站
    const ownedList = isSuper
      ? allList
      : allList.filter((a) => String(a.publisherUsername || '').trim().toLowerCase() === curUn);

    const editingItem = znEditId ? ownedList.find((a) => a.newsId === znEditId) : null;
    if (znEditId && !editingItem) znEditId = '';

    const counts = { all: ownedList.length, active: 0, scheduled: 0, expired: 0 };
    ownedList.forEach((item) => {
      const st = C.getAnnouncementStatus(item, todayStr);
      if (counts[st] !== undefined) counts[st]++;
    });

    const filtered = ownedList.filter((item) => (
      znFilterStatus === 'all' ? true : C.getAnnouncementStatus(item, todayStr) === znFilterStatus
    ));
    const sortedRows = C.sortAnnouncements(filtered, znSortOrder);
    const ZN_PAGE_SIZE = 20;
    const znTotalPages = Math.max(1, Math.ceil(sortedRows.length / ZN_PAGE_SIZE));
    if (znPage > znTotalPages) znPage = znTotalPages;
    if (znPage < 1) znPage = 1;
    const znStartIdx = (znPage - 1) * ZN_PAGE_SIZE;
    const pagedRows = sortedRows.slice(znStartIdx, znStartIdx + ZN_PAGE_SIZE);
    const editingPinned = Boolean(editingItem && C.isAnnouncementPinned(editingItem));

    const buildZnPagerHtml = () => {
      if (sortedRows.length <= ZN_PAGE_SIZE) return '';
      const pages = [];
      for (let p = 1; p <= znTotalPages; p++) {
        if (p === 1 || p === znTotalPages || Math.abs(p - znPage) <= 2) pages.push(p);
        else if (pages[pages.length - 1] !== '...') pages.push('...');
      }
      const rangeEnd = Math.min(znStartIdx + pagedRows.length, sortedRows.length);
      return `
        <div class="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span class="mono text-slate-500">顯示第 ${znStartIdx + 1}–${rangeEnd} 筆（共 ${sortedRows.length} 筆 · 每頁 ${ZN_PAGE_SIZE} 筆）</span>
          <div class="flex flex-wrap items-center gap-1">
            <button type="button" data-zn-page="${znPage - 1}" ${znPage <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold disabled:opacity-40">◀ 上一頁</button>
            ${pages.map((p) => (p === '...'
              ? '<span class="px-1.5 text-slate-400">…</span>'
              : `<button type="button" data-zn-page="${p}" class="px-2.5 py-1 rounded-lg mono font-bold border ${p === znPage ? 'bg-slate-900 text-amber-300 border-slate-900' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'}">${p}</button>`
            )).join('')}
            <button type="button" data-zn-page="${znPage + 1}" ${znPage >= znTotalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold disabled:opacity-40">下一頁 ▶</button>
          </div>
        </div>`;
    };

    const statusBadgeHtml = (st) => {
      if (st === 'active') return '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px] whitespace-nowrap">🟢 首頁顯示中</span>';
      if (st === 'scheduled') return '<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-black text-[10px] whitespace-nowrap">⏳ 排程中</span>';
      return '<span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 font-black text-[10px] whitespace-nowrap">⚫ 已過期隱藏</span>';
    };

    const showZnForm = Boolean(editingItem || znFormOpen);

    box.innerHTML = `
      <div class="bg-white p-4 sm:p-5 rounded-2xl border shadow-sm space-y-4 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="font-black text-base text-slate-900">公告清單</h2>
            <span class="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-black text-[11px]">🟢 顯示中 ${counts.active}</span>
            <span class="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 font-black text-[11px]">⏳ 排程 ${counts.scheduled}</span>
            <span class="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 font-black text-[11px]">⚫ 已過期 ${counts.expired}</span>
          </div>
          <button type="button" id="btnZnToggleForm" class="px-3.5 py-1.5 rounded-xl ${showZnForm && !editingItem ? 'bg-slate-200 text-slate-800' : 'bg-sky-600 hover:bg-sky-500 text-white shadow-sm'} font-black">${showZnForm && !editingItem ? '✕ 收合表單' : '➕ 新增公告'}</button>
        </div>

        <!-- 發布 / 編輯表單（點擊「➕ 新增公告」或「✏️ 編輯」展開） -->
        <form id="znForm" class="${showZnForm ? '' : 'hidden'} p-3.5 sm:p-4 rounded-2xl border-2 ${editingItem ? 'border-amber-400 bg-amber-50/40' : 'border-sky-200 bg-sky-50/30'} space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-black text-sm ${editingItem ? 'text-amber-900' : 'text-sky-950'}">
              ${editingItem ? `✏️ 編輯公告（${C.escapeHtml(editingItem.newsId)}）` : '➕ 新增公告'}
            </div>
            <button type="button" id="btnZnCancelEdit" class="px-3 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold">✕ 關閉</button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div class="sm:col-span-6">
              <label class="font-bold block mb-1 text-slate-700">主旨 <span class="text-rose-600">*</span></label>
              <input id="znTitle" type="text" required maxlength="100" value="${C.escapeHtml(editingItem?.title || '')}" placeholder="例：【重要通知】接駁車發車時間與報到地點異動" class="w-full px-3 py-2 border rounded-xl bg-white text-xs sm:text-sm font-bold" />
            </div>
            <div class="sm:col-span-3">
              <label class="font-bold block mb-1 text-slate-700">發布日期（起） <span class="text-rose-600">*</span></label>
              <input id="znPublishDate" type="date" required value="${C.escapeHtml(editingItem?.publishDate ? String(editingItem.publishDate).slice(0, 10) : todayStr)}" class="w-full px-3 py-2 border rounded-xl bg-white mono text-xs sm:text-sm" />
            </div>
            <div class="sm:col-span-3">
              <label class="font-bold block mb-1 text-slate-700">顯示截止日期（迄） <span class="text-rose-600">*</span></label>
              <input id="znExpireDate" type="date" required value="${C.escapeHtml(editingItem?.expireDate ? String(editingItem.expireDate).slice(0, 10) : defaultExpire)}" class="w-full px-3 py-2 border rounded-xl bg-white mono text-xs sm:text-sm" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div class="sm:col-span-4">
              <label class="font-bold block mb-1 text-slate-700">發布承辦人</label>
              <input id="znPublisherName" type="text" value="${C.escapeHtml(editingItem?.publisherName || curUser.displayName || curUser.username)}" ${isSuper ? '' : 'readonly'} class="w-full px-3 py-2 border rounded-xl ${isSuper ? 'bg-white' : 'bg-slate-100 text-slate-600'} text-xs font-bold" />
            </div>
            <div class="sm:col-span-5">
              <label class="font-bold block mb-1 text-slate-700">附帶快捷連結網址（選填）</label>
              <input id="znLinkUrl" type="url" value="${C.escapeHtml(editingItem?.linkUrl || '')}" placeholder="https://..." class="w-full px-3 py-2 border rounded-xl bg-white mono text-xs" />
            </div>
            <div class="sm:col-span-3">
              <label class="font-bold block mb-1 text-slate-700">連結按鈕文字（選填）</label>
              <input id="znLinkLabel" type="text" maxlength="30" value="${C.escapeHtml(editingItem?.linkLabel || '')}" placeholder="例：查看簡章／交通指引" class="w-full px-3 py-2 border rounded-xl bg-white text-xs" />
            </div>
          </div>

          <div class="flex items-center">
            <label class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-black cursor-pointer select-none">
              <input id="znIsPinned" type="checkbox" ${editingPinned ? 'checked' : ''} class="w-4 h-4 accent-amber-500" />
              <span>📌 置頂顯示於最新公告最上方</span>
            </label>
          </div>

          <!-- 與活動簡章同款富文本編輯器 ＋ 插入超連結按鈕 -->
          <div class="space-y-1">
            <label class="font-bold block text-slate-700">訊息內容</label>
            <div class="rounded-xl border border-slate-300 overflow-hidden bg-white">
              <div id="znToolbar" class="flex flex-wrap items-center gap-1 p-1.5 bg-slate-100 border-b border-slate-200 text-[11px]">
                <select id="znRtSize" title="字級大小" class="px-1.5 py-1 border rounded bg-white font-bold text-slate-700">
                  <option value="">字級</option>
                  <option value="2">小字</option>
                  <option value="3">標準</option>
                  <option value="4">較大</option>
                  <option value="5">大標題</option>
                </select>
                <button type="button" data-zn-cmd="bold" title="粗體" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 font-black">B</button>
                <button type="button" data-zn-cmd="underline" title="底線" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 underline font-bold">U</button>
                <button type="button" data-zn-cmd="italic" title="斜體" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 italic font-bold">I</button>
                <span class="w-px h-4 bg-slate-300 mx-0.5"></span>
                <button type="button" data-zn-color="#0f172a" title="黑色文字" class="w-5 h-5 rounded-full border border-slate-400" style="background:#0f172a;"></button>
                <button type="button" data-zn-color="#dc2626" title="紅色強調" class="w-5 h-5 rounded-full border border-slate-400" style="background:#dc2626;"></button>
                <button type="button" data-zn-color="#2563eb" title="藍色強調" class="w-5 h-5 rounded-full border border-slate-400" style="background:#2563eb;"></button>
                <button type="button" data-zn-color="#15803d" title="綠色強調" class="w-5 h-5 rounded-full border border-slate-400" style="background:#15803d;"></button>
                <button type="button" data-zn-color="#d97706" title="橘金強調" class="w-5 h-5 rounded-full border border-slate-400" style="background:#d97706;"></button>
                <span class="w-px h-4 bg-slate-300 mx-0.5"></span>
                <button type="button" data-zn-cmd="insertUnorderedList" title="項目符號條列" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 font-bold">• 條列</button>
                <button type="button" data-zn-cmd="insertOrderedList" title="編號條列" class="px-2 py-1 rounded bg-white border hover:bg-slate-200 font-bold">1. 編號</button>
                <button type="button" id="btnZnInsertLink" title="插入超連結" class="px-2.5 py-1 rounded bg-sky-100 border border-sky-300 hover:bg-sky-200 text-sky-900 font-black">🔗 插入連結</button>
                <button type="button" data-zn-cmd="removeFormat" title="清除格式" class="px-2 py-1 rounded bg-white border hover:bg-rose-50 text-slate-600 font-bold ml-auto">清除格式</button>
              </div>
              <div id="znEditor" contenteditable="true" data-placeholder="請輸入消息詳細說明、注意事項或直接貼上網址連結…" class="brochure-rich min-h-[110px] max-h-[260px] overflow-y-auto p-3 text-xs sm:text-sm leading-relaxed text-slate-800 focus:outline-none">${C.renderBrochureHtml(editingItem?.contentHtml || '')}</div>
            </div>
          </div>

          <div class="flex justify-end pt-1">
            <button type="submit" id="btnZnSave" class="px-5 py-2 rounded-xl ${editingItem ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-sky-600 hover:bg-sky-500 text-white'} font-black shadow">
              ${editingItem ? '💾 儲存修改並同步' : '🚀 立即發布至首頁'}
            </button>
          </div>
        </form>

        <!-- 區塊 B：承辦人最新消息明細（條列式，可編輯與自行刪除） -->
        <div class="space-y-2.5 pt-1">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-black text-sm text-slate-900">📋 已發布消息明細（${isSuper ? '全站承辦人' : '本人發布'} · 共 ${sortedRows.length} 筆）</h3>
            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
              ${[
                ['all', `全部 (${counts.all})`],
                ['active', `🟢 顯示中 (${counts.active})`],
                ['scheduled', `⏳ 排程 (${counts.scheduled})`],
                ['expired', `⚫ 已過期 (${counts.expired})`]
              ].map(([k, lbl]) => `
                <button type="button" data-zn-filter="${k}" class="px-2.5 py-1 rounded-lg font-bold border ${znFilterStatus === k ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}">${lbl}</button>
              `).join('')}
              <button type="button" id="btnZnSortToggle" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 font-bold">
                📅 日期：${znSortOrder === 'asc' ? '舊→新 ↑' : '新→舊 ↓'}
              </button>
            </div>
          </div>

          <!-- 手機版明細卡片（避免 7 欄表格壓縮主旨過窄變超長） -->
          <div class="sm:hidden border rounded-xl divide-y bg-white">
            ${pagedRows.length ? pagedRows.map((item, idx) => {
              const st = C.getAnnouncementStatus(item, todayStr);
              const isPinned = C.isAnnouncementPinned(item);
              const hasLink = Boolean(C.sanitizeSafeUrl(item.linkUrl) || /<a\s|https?:\/\//i.test(String(item.contentHtml || '')));
              return `
                <div class="p-3 space-y-2 ${st === 'expired' ? 'opacity-75 bg-slate-50/70' : (isPinned ? 'bg-amber-50/45' : '')}">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
                      ${isPinned
                        ? '<span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[10px]">📌 置頂</span>'
                        : `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-black mono text-[11px]">#${znStartIdx + idx + 1}</span>`}
                      ${statusBadgeHtml(st)}
                      ${hasLink ? '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[10px] font-bold">🔗</span>' : ''}
                    </div>
                    <span class="text-[11px] font-semibold text-slate-600 truncate">${C.escapeHtml(item.publisherName || item.publisherUsername || '-')}</span>
                  </div>
                  <div class="text-[13px] font-bold text-slate-900 leading-snug line-clamp-2">${C.escapeHtml(item.title || '')}</div>
                  <div class="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                    <span class="mono text-[11px] ${st === 'expired' ? 'text-rose-600 font-bold' : 'text-slate-500'}">
                      ${C.escapeHtml(String(item.publishDate || '').slice(0, 10))} ～ ${C.escapeHtml(String(item.expireDate || '').slice(0, 10))}
                    </span>
                    <div class="inline-flex items-center gap-1.5 shrink-0">
                      <button type="button" data-zn-edit="${C.escapeHtml(item.newsId)}" class="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[11px]">✏️ 編輯</button>
                      <button type="button" data-zn-del="${C.escapeHtml(item.newsId)}" class="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold text-[11px]">🗑️ 刪除</button>
                    </div>
                  </div>
                </div>`;
            }).join('') : `
              <div class="p-6 text-center text-slate-400">尚無符合條件之最新消息，請使用上方表單發布。</div>
            `}
          </div>

          <!-- 桌機／平板版明細表 -->
          <div class="hidden sm:block overflow-x-auto border rounded-xl">
            <table class="w-full text-left border-collapse">
              <thead class="bg-slate-900 text-white text-[11px]">
                <tr>
                  <th class="p-2 w-16 text-center">項目</th>
                  <th class="p-2 w-24 whitespace-nowrap">發布日期</th>
                  <th class="p-2 w-24 whitespace-nowrap">顯示期限</th>
                  <th class="p-2 w-24 whitespace-nowrap">狀態</th>
                  <th class="p-2 min-w-[200px]">主旨</th>
                  <th class="p-2 w-28 whitespace-nowrap">發布承辦人</th>
                  <th class="p-2 w-32 text-center whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody class="divide-y bg-white text-xs">
                ${pagedRows.length ? pagedRows.map((item, idx) => {
                  const st = C.getAnnouncementStatus(item, todayStr);
                  const isPinned = C.isAnnouncementPinned(item);
                  const hasLink = Boolean(C.sanitizeSafeUrl(item.linkUrl) || /<a\s|https?:\/\//i.test(String(item.contentHtml || '')));
                  return `
                    <tr class="hover:bg-slate-50 ${st === 'expired' ? 'opacity-70 bg-slate-50/60' : (isPinned ? 'bg-amber-50/45' : '')}">
                      <td class="p-2 text-center font-black mono text-slate-500 whitespace-nowrap">${isPinned ? '<span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[10px]">📌 置頂</span>' : `${znStartIdx + idx + 1}`}</td>
                      <td class="p-2 mono whitespace-nowrap">${C.escapeHtml(String(item.publishDate || '').slice(0, 10))}</td>
                      <td class="p-2 mono whitespace-nowrap ${st === 'expired' ? 'text-rose-600 font-bold' : 'text-slate-700'}">${C.escapeHtml(String(item.expireDate || '').slice(0, 10))}</td>
                      <td class="p-2">${statusBadgeHtml(st)}</td>
                      <td class="p-2 max-w-[360px]">
                        <div class="font-bold text-slate-900 line-clamp-2">${C.escapeHtml(item.title || '')} ${hasLink ? '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[10px]">🔗</span>' : ''}</div>
                      </td>
                      <td class="p-2 font-semibold text-slate-700 whitespace-nowrap">${C.escapeHtml(item.publisherName || item.publisherUsername || '-')}</td>
                      <td class="p-2 text-center whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                          <button type="button" data-zn-edit="${C.escapeHtml(item.newsId)}" class="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold">✏️ 編輯</button>
                          <button type="button" data-zn-del="${C.escapeHtml(item.newsId)}" class="px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold">🗑️ 刪除</button>
                        </div>
                      </td>
                    </tr>`;
                }).join('') : `
                  <tr><td colspan="7" class="p-6 text-center text-slate-400">尚無符合條件之最新消息，請使用上方表單發布。</td></tr>
                `}
              </tbody>
            </table>
          </div>
          ${buildZnPagerHtml()}
        </div>
      </div>`;

    // 富文本編輯器事件
    const ed = $('#znEditor');
    if (ed) {
      $$('#znToolbar [data-zn-cmd]').forEach((btn) => {
        btn.onclick = (e) => {
          e.preventDefault();
          ed.focus();
          document.execCommand(btn.dataset.znCmd, false, null);
        };
      });
      $$('#znToolbar [data-zn-color]').forEach((btn) => {
        btn.onclick = (e) => {
          e.preventDefault();
          ed.focus();
          document.execCommand('foreColor', false, btn.dataset.znColor);
        };
      });
      const sizeSel = $('#znRtSize');
      if (sizeSel) {
        sizeSel.onchange = () => {
          if (!sizeSel.value) return;
          ed.focus();
          document.execCommand('fontSize', false, sizeSel.value);
          sizeSel.value = '';
        };
      }
      const btnLink = $('#btnZnInsertLink');
      if (btnLink) {
        btnLink.onclick = () => {
          const rawUrl = prompt('請輸入超連結網址（須為 https:// 或 http:// 開頭）：', 'https://');
          if (!rawUrl) return;
          const safeUrl = C.sanitizeSafeUrl(rawUrl);
          if (!safeUrl) return App.toast('⚠️ 網址格式不合法，請輸入 https:// 或 http:// 開頭的網址', 'error');
          ed.focus();
          const sel = window.getSelection ? window.getSelection() : null;
          const selectedText = sel ? String(sel.toString() || '').trim() : '';
          const linkText = selectedText || prompt('請輸入顯示的連結文字（留空則顯示網址）：', safeUrl) || safeUrl;
          const html = `<a href="${C.escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="text-sky-700 underline font-bold hover:text-sky-900">${C.escapeHtml(linkText)}</a>&nbsp;`;
          document.execCommand('insertHTML', false, html);
        };
      }
    }

    if ($('#btnZnToggleForm')) {
      $('#btnZnToggleForm').onclick = () => {
        if (znEditId) {
          znEditId = '';
          znFormOpen = true;
        } else {
          znFormOpen = !znFormOpen;
        }
        renderZoneNews(App);
        if (znFormOpen) try { $('#znTitle')?.focus(); } catch (_) {}
      };
    }

    if ($('#btnZnCancelEdit')) {
      $('#btnZnCancelEdit').onclick = () => {
        znEditId = '';
        znFormOpen = false;
        renderZoneNews(App);
      };
    }

    $$('[data-zn-filter]').forEach((btn) => {
      btn.onclick = () => {
        znFilterStatus = btn.dataset.znFilter || 'all';
        znPage = 1;
        renderZoneNews(App);
      };
    });

    if ($('#btnZnSortToggle')) {
      $('#btnZnSortToggle').onclick = () => {
        znSortOrder = (znSortOrder === 'asc') ? 'desc' : 'asc';
        znPage = 1;
        renderZoneNews(App);
      };
    }

    $$('[data-zn-page]').forEach((btn) => {
      btn.onclick = () => {
        const nextP = Number(btn.dataset.znPage || 1);
        if (!nextP || nextP === znPage || nextP < 1 || nextP > znTotalPages) return;
        znPage = nextP;
        renderZoneNews(App);
      };
    });

    // 發布／儲存最新消息
    const form = $('#znForm');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const title = String($('#znTitle')?.value || '').trim();
        const publishDate = String($('#znPublishDate')?.value || '').trim().slice(0, 10);
        const expireDate = String($('#znExpireDate')?.value || '').trim().slice(0, 10);
        const publisherName = String($('#znPublisherName')?.value || '').trim() || curUser.displayName || curUser.username;
        const rawLinkUrl = String($('#znLinkUrl')?.value || '').trim();
        const linkUrl = rawLinkUrl ? C.sanitizeSafeUrl(rawLinkUrl) : '';
        const linkLabel = String($('#znLinkLabel')?.value || '').trim();

        if (!title) return App.toast('請輸入最新消息主旨', 'error');
        if (!publishDate || !expireDate) return App.toast('請選擇發布日期與顯示截止日期', 'error');
        if (expireDate < publishDate) return App.toast('⚠️ 顯示截止日期不可早於發布日期', 'error');
        if (rawLinkUrl && !linkUrl) return App.toast('⚠️ 附帶快捷連結網址須以 https:// 或 http:// 開頭', 'error');

        const rawHtml = ed ? ed.innerHTML : '';
        const hasText = ed ? Boolean((ed.textContent || '').trim()) : false;
        const contentHtml = hasText ? C.sanitizeBrochureHtml(rawHtml) : '';

        const isPinned = Boolean($('#znIsPinned')?.checked);
        const nowStr = C.formatDateTime();
        const existing = editingItem || null;
        const rec = {
          newsId: existing ? existing.newsId : `NEWS-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
          publishDate,
          expireDate,
          title,
          contentHtml,
          linkUrl,
          linkLabel,
          isPinned,
          publisherUsername: existing ? (existing.publisherUsername || curUser.username) : curUser.username,
          publisherName,
          createdAt: existing ? (existing.createdAt || nowStr) : nowStr,
          updatedAt: nowStr
        };

        if (!Array.isArray(App.State.announcements)) App.State.announcements = [];
        const idx = App.State.announcements.findIndex((x) => x.newsId === rec.newsId);
        if (idx >= 0) App.State.announcements[idx] = rec;
        else App.State.announcements.unshift(rec);

        await C.TurDB.put('announcements', rec);
        await App.enqueueSync('saveAnnouncement', { announcement: rec });
        App.State._dataRev = (App.State._dataRev || 0) + 1;
        znEditId = '';
        znFormOpen = false;
        renderZoneNews(App);

        const st = C.getAnnouncementStatus(rec, C.getTodayDateStr());
        const stTip = st === 'active' ? '已即時顯示於首頁最新消息' : (st === 'scheduled' ? `將於 ${rec.publishDate} 起自動顯示於首頁` : '目前截止日期已過，首頁將自動隱藏');
        App.toast(`📢 ${existing ? '已更新' : '已發布'}「${rec.title}」（${stTip}）`, 'success');
      };
    }

    // 編輯與刪除明細
    $$('[data-zn-edit]').forEach((btn) => {
      btn.onclick = () => {
        znEditId = btn.dataset.znEdit || '';
        znFormOpen = true;
        renderZoneNews(App);
        try { $('#znTitle')?.focus(); } catch (_) {}
      };
    });

    $$('[data-zn-del]').forEach((btn) => {
      btn.onclick = async () => {
        const nid = btn.dataset.znDel || '';
        const target = (App.State.announcements || []).find((a) => a.newsId === nid);
        if (!target) return;
        if (!isSuper && String(target.publisherUsername || '').trim().toLowerCase() !== curUn) {
          return App.toast('⛔ 您僅能刪除自己發布之最新消息', 'error');
        }
        if (!confirm(`確定要永久刪除這則最新消息？\n\n主旨：${target.title}\n日期：${target.publishDate} ～ ${target.expireDate}`)) return;
        App.State.announcements = (App.State.announcements || []).filter((a) => a.newsId !== nid);
        if (znEditId === nid) znEditId = '';
        if (App.State.portalNewsExpandedId === nid) App.State.portalNewsExpandedId = '';
        await C.TurDB.remove('announcements', nid);
        await App.enqueueSync('deleteAnnouncement', { newsId: nid });
        App.State._dataRev = (App.State._dataRev || 0) + 1;
        renderZoneNews(App);
        App.toast(`🗑️ 已刪除最新消息「${target.title}」`, 'success');
      };
    });
  }

  global.TurZones = { renderAdminLobby, renderZone1, renderZone1Tab, renderZ1Recon, renderZone2, renderZoneNews, renderZone3, renderZone4, renderZone5, buildDuvWorkbookData, buildDuvRows, buildDuvText, openDowngradeRunnerModal };
})(window);
