#!/usr/bin/env node
/**
 * ============================================================================
 * 跑管家 v8.0.25｜100K 路跑千人三組別 8 管制點全生命週期模擬測驗腳本 (承辦人: sheng)
 * ----------------------------------------------------------------------------
 * 測試規格：
 *  - 活動代碼：TUR-SIM100K-1000（專屬承辦人 sheng，採 MANUAL_ATM 人工入帳）
 *  - 三組別：100K 超馬組 (300人) / 50K 挑戰組 (400人) / 21K 半馬組 (300人) = 1,000 人
 *  - 站點：CHECKIN + 8 個管制點 (CP1~CP8) + FINISH = 10 站
 *  - 全生命週期 7 階段：建置 → 多元報名 → 人工入帳配號 → 報到降組 → 8 站計時異常 → 戰情室/地圖壓測 → 結案瘦身
 *  - 輸出：TUR_EventBackup_100K千人模擬_sheng.json（供 sheng 後台一鍵還原實測）
 * ============================================================================
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { performance } = require('perf_hooks');

const ROOT = path.resolve(__dirname, '..');

function createDomStub() {
  const store = new Map();
  const makeEl = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    checked: false,
    disabled: false,
    dataset: {},
    style: {},
    className: '',
    isConnected: true,
    classList: {
      _s: new Set(),
      add(...a) { a.forEach((x) => this._s.add(x)); },
      remove(...a) { a.forEach((x) => this._s.delete(x)); },
      toggle(x, f) {
        if (f === undefined) {
          if (this._s.has(x)) this._s.delete(x); else this._s.add(x);
        } else if (f) this._s.add(x); else this._s.delete(x);
      },
      contains(x) { return this._s.has(x); }
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
    setAttribute: () => {},
    scrollIntoView: () => {},
    focus: () => {}
  });
  const bySel = {};
  const ensureEl = (sel) => {
    const key = String(sel || '').startsWith('#') ? sel : `#${sel}`;
    if (!bySel[key]) bySel[key] = makeEl(key.slice(1));
    return bySel[key];
  };
  [
    '#view-scores', '#scLiveSubBody', '#scRankBody', '#scRankStats',
    '#btnScLiveRefresh', '#btnScLiveShare', '#scLiveEventSelect',
    '#scRankStage', '#scRankSearch', '#btnScToggleExcludeDnf', '#scLiveStFilter',
    '#view-zone1', '#z1Content', '#z1ReconSearch', '#z1EventHeader'
  ].forEach(ensureEl);

  const document = {
    body: makeEl('body'),
    head: makeEl('head'),
    documentElement: makeEl('html'),
    visibilityState: 'visible',
    querySelector: (sel) => (String(sel).startsWith('#') ? ensureEl(sel) : null),
    querySelectorAll: () => [],
    getElementById: (id) => ensureEl(`#${id}`),
    createElement: (tag) => makeEl(tag),
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  const ctx = {
    console, Date, Math, Number, String, Boolean, Array, Object, Map, Set, WeakMap, JSON, RegExp, Error,
    parseInt, parseFloat, isFinite, isNaN, encodeURIComponent, decodeURIComponent,
    Uint8Array, Promise, setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    document, localStorage, sessionStorage: localStorage,
    navigator: { onLine: true, userAgent: 'NodeSim1000/1.0' },
    location: { origin: 'https://running-beta-ten.vercel.app', pathname: '/', hash: '', search: '' },
    URLSearchParams,
    performance,
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  ctx.window = ctx;
  ctx.global = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;
  return { ctx, bySel, ensureEl };
}

const { ctx, bySel } = createDomStub();
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/tur-core.js'), 'utf8'), ctx, { filename: 'tur-core.js' });
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/tur-map.js'), 'utf8'), ctx, { filename: 'tur-map.js' });
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/tur-scores.js'), 'utf8'), ctx, { filename: 'tur-scores.js' });
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/tur-zones.js'), 'utf8'), ctx, { filename: 'tur-zones.js' });

const C = ctx.TurCore;
const M = ctx.TurMap;
const Scores = ctx.TurScores;
const Zones = ctx.TurZones;

// ==================== 1. 建構 100K 千人 3 組別 8 管制點活動 ====================
const EVENT_ID = 'TUR-SIM100K-1000';
const RACE_DATE = '2026-12-31';
const RACE_START_100 = `${RACE_DATE} 05:00:00`;
const RACE_START_50 = `${RACE_DATE} 06:00:00`;
const RACE_START_21 = `${RACE_DATE} 07:00:00`;
// 模擬檢視時間：16:30:00（100K 開跑 11.5H、50K 10.5H、21K 9.5H）
const SIM_NOW_STR = `${RACE_DATE} 16:30:00`;
const SIM_NOW_MS = C.parseDateTime(SIM_NOW_STR).getTime();

const demoPts = M.Geo.getDemoRoutePoints('distance');
const routeCfg = M.Geo.buildEventRouteConfig(demoPts, {
  name: '2026 TUR 100K 千人模擬賽道',
  source: 'demo',
  color: '#0284c7',
  auxMarkers: [
    { id: 'AUX-1', km: 5, name: '起點補水點' },
    { id: 'AUX-2', km: 50, name: '50K 半程折返標示' },
    { id: 'AUX-3', km: 88, name: '夜間反光背心檢查點' }
  ]
});
const routeJson = JSON.stringify(routeCfg);

const eventObj = {
  eventId: EVENT_ID,
  nameZh: '2026 TUR 100K 千人全流程模擬挑戰賽（人工入帳測驗）',
  nameEn: '2026 TUR 100K 1000-Runner Full Simulation Challenge',
  ownerUsername: 'sheng',
  organizer: 'TUR 台灣超級跑者（sheng 千人模擬專場）',
  raceType: 'distance',
  status: 'open',
  regStart: '2026-10-01',
  regEnd: '2026-12-20',
  raceStart: RACE_START_100,
  staggeredStart: true,
  bibConfirmed: true,
  bibConfirmedAt: '2026-12-22 10:00:00',
  bibConfirmedBy: 'sheng',
  paymentMode: 'MANUAL_ATM',
  bankCode: '004',
  bankName: '台灣銀行',
  bankAccount: '004-001-987654-3',
  bankAccountName: '台灣超級馬拉松運動協會',
  debounceSeconds: 15,
  routeConfigJson: routeJson,
  formSchemaJson: JSON.stringify({
    ...C.defaultFormSchema(),
    bibConfirmed: true,
    bibConfirmedAt: '2026-12-22 10:00:00',
    bibConfirmedBy: 'sheng',
    allowSelfDowngrade: true,
    allowLateDowngrade: true,
    selfDowngradeDeadline: '2026-12-26'
  })
};

const categories = [
  {
    catId: 'CAT-SIM-100K',
    eventId: EVENT_ID,
    name: '100K 超馬組',
    distanceKm: 100,
    timeLimitHours: 16,
    fee: 2800,
    earlyBirdFee: 2400,
    quota: 350,
    bibPrefix: 'A',
    startTime: RACE_START_100,
    stationRoute: 'CP1,CP2,CP3,CP4,CP5,CP6,CP7,CP8,FINISH'
  },
  {
    catId: 'CAT-SIM-50K',
    eventId: EVENT_ID,
    name: '50K 挑戰組',
    distanceKm: 50,
    timeLimitHours: 9,
    fee: 1800,
    earlyBirdFee: 1500,
    quota: 450,
    bibPrefix: 'B',
    startTime: RACE_START_50,
    stationRoute: 'CP1,CP2,CP3,CP4,FINISH'
  },
  {
    catId: 'CAT-SIM-21K',
    eventId: EVENT_ID,
    name: '21K 半馬組',
    distanceKm: 21,
    timeLimitHours: 4,
    fee: 1200,
    earlyBirdFee: 1000,
    quota: 350,
    bibPrefix: 'C',
    startTime: RACE_START_21,
    stationRoute: 'CP1,CP2,FINISH'
  }
];

const hydratedRoute = M.Geo.hydratePoints(demoPts);
const mkStation = (idx, code, name, type, distKm, cutoff) => {
  const ratio = Math.min(1, distKm / 100);
  const rKm = Number((ratio * hydratedRoute.totalKm).toFixed(2));
  const pt = M.Geo.pointAtKm(hydratedRoute.points, rKm) || { lat: 25.0726, lng: 121.5335 };
  return {
    stationId: `ST-SIM-${code}`,
    eventId: EVENT_ID,
    stationCode: code,
    name,
    stationType: type,
    distanceKm: distKm,
    routeKm: rKm,
    lat: pt.lat,
    lng: pt.lng,
    orderIndex: idx,
    cutoffTime: cutoff,
    passcode: `Tur#${String(idx + 1).padStart(2, '0')}99`,
    hasPasscode: true
  };
};

// 起點檢錄 + 8 管制點 (CP1~CP8) + 終點 = 10 站
const stations = [
  mkStation(0, 'CHECKIN', '起點報到檢錄站', 'checkin', 0, ''),
  mkStation(1, 'CP1', '第一管制站（河濱補給）', 'checkpoint', 10, '08:30'),
  mkStation(2, 'CP2', '第二管制站（大橋折返）', 'checkpoint', 20, '10:00'),
  mkStation(3, 'CP3', '第三管制站（山腰水站）', 'checkpoint', 32, '12:00'),
  mkStation(4, 'CP4', '第四管制站（鞍部大補）', 'checkpoint', 45, '14:00'),
  mkStation(5, 'CP5', '第五管制站（半程折返）', 'checkpoint', 58, '16:00'),
  mkStation(6, 'CP6', '第六管制站（溪畔轉換）', 'checkpoint', 70, '17:45'),
  mkStation(7, 'CP7', '第七管制站（夜間補給）', 'checkpoint', 82, '19:15'),
  mkStation(8, 'CP8', '第八管制站（最後關門）', 'checkpoint', 92, '20:15'),
  mkStation(9, 'FINISH', '終點衝線拱門', 'finish', 100, '21:00')
];

// ==================== 2. 生成 1,000 名模擬選手與全情境 ====================
const surnames = ['陳', '林', '黃', '張', '李', '王', '吳', '劉', '蔡', '楊', '許', '鄭', '謝', '洪', '郭', '邱', '曾', '廖', '賴', '徐', '周', '葉', '蘇', '莊', '呂'];
const givenA = ['志', '明', '怡', '雅', '冠', '柏', '佳', '宗', '建', '淑', '佩', '俊', '文', '欣', '育', '威', '家', '承', '品', '宥'];
const givenB = ['豪', '婷', '宏', '宇', '傑', '芬', '君', '哲', '安', '華', '雯', '翔', '恩', '德', '萍', '凱', '琪', '軒', '瑜', '廷'];

// 20 個跑團（共 320 人，涵蓋 10~25 人不等，含 2 團整團待人工對帳）
const teams = [];
for (let t = 1; t <= 20; t++) {
  teams.push({
    code: `GRP26-${String(2000 + t)}`,
    name: `模擬跑團第${String(t).padStart(2, '0')}隊`,
    size: 12 + (t % 9),
    unpaidGroup: t >= 19 // 第 19, 20 團模擬整團待人工對帳
  });
}
const teamAssign = [];
teams.forEach((t) => {
  for (let i = 0; i < t.size; i++) {
    teamAssign.push({ groupCode: t.code, groupName: t.name, isLeader: i === 0, unpaidGroup: t.unpaidGroup });
  }
});

function addSec(baseStr, sec) {
  const dt = C.parseDateTime(baseStr);
  return C.formatDateTime(new Date(dt.getTime() + sec * 1000));
}

const participants = [];
const timingLogs = [];
const scenarioCounts = {
  total: 0,
  paid: 0, unpaid: 0, cancelled: 0,
  groupMembers: 0, individual: 0, bundleOrders: 0, earlyBird: 0,
  checkedIn: 0, paidNotChecked: 0,
  finished: 0, otl: 0, onTrack: 0, onTrackCp7WaitCp8: 0, startedNoCp1: 0,
  dnf: 0, downgradePre: 0, downgradeLate: 0, missingCp: 0, leadingZeroBib: 0
};

const catQuotas = [
  { cat: categories[0], count: 300, prefix: 'A' },
  { cat: categories[1], count: 400, prefix: 'B' },
  { cat: categories[2], count: 300, prefix: 'C' }
];

let globalIdx = 0;
let logSeq = 1;
const pushLog = (bib, stCode, sensedTime, source = 'nfc', note = '', isValid = true) => {
  timingLogs.push({
    logId: `LOG-SIM-${String(logSeq++).padStart(6, '0')}`,
    eventId: EVENT_ID,
    stationCode: stCode,
    bibNumber: bib,
    idCardHash: '',
    sensedTime,
    lapCount: 0,
    operator: source === 'manual' ? 'sheng' : `ST-${stCode}`,
    source,
    isValid,
    note
  });
};

for (const block of catQuotas) {
  for (let i = 0; i < block.count; i++) {
    globalIdx++;
    scenarioCounts.total++;
    const idx0 = globalIdx - 1;
    const name = `${surnames[idx0 % surnames.length]}${givenA[(idx0 * 3) % givenA.length]}${givenB[(idx0 * 7) % givenB.length]}`;
    const gender = idx0 % 3 === 0 ? 'F' : 'M';
    const idCard = `${String.fromCharCode(65 + (idx0 % 26))}${gender === 'M' ? '1' : '2'}${String(20000000 + globalIdx).slice(-8)}`;
    const team = idx0 < teamAssign.length ? teamAssign[idx0] : null;
    if (team) scenarioCounts.groupMembers++;
    else scenarioCounts.individual++;

    // 模擬多場聯報合併單（20 筆）
    const isBundle = !team && globalIdx >= 500 && globalIdx < 520;
    const merTradeNo = isBundle ? `BND-202612-${String(globalIdx - 499).padStart(3, '0')}` : '';
    if (isBundle) scenarioCounts.bundleOrders++;

    // 模擬人工入帳狀態：整團未繳 (第19~20團)、個人未繳 (最後25人)、取消 (再前30人)
    let payStatus = 'PAID';
    if (team && team.unpaidGroup) {
      payStatus = 'UNPAID';
      scenarioCounts.unpaid++;
    } else if (globalIdx > 975) {
      payStatus = 'UNPAID';
      scenarioCounts.unpaid++;
    } else if (globalIdx > 945) {
      payStatus = 'CANCELLED';
      scenarioCounts.cancelled++;
    } else {
      scenarioCounts.paid++;
    }

    // 前 10 位 21K 選手使用純數字前導零號碼布 ("0001"~"0010")
    const useLeadingZero = block.cat.catId === 'CAT-SIM-21K' && i < 10 && payStatus === 'PAID';
    const bibNumber = payStatus === 'PAID'
      ? (useLeadingZero ? String(i + 1).padStart(4, '0') : `${block.prefix}${String(i + 1).padStart(3, '0')}`)
      : '';
    if (useLeadingZero) scenarioCounts.leadingZeroBib++;

    const isEarlyBird = idx0 % 4 === 0;
    if (isEarlyBird) scenarioCounts.earlyBird++;
    const fee = isEarlyBird ? block.cat.earlyBirdFee : block.cat.fee;

    const cf = {};
    let curCat = block.cat;
    let checkinStatus = 'pending';
    let raceStatus = 'dns';

    if (payStatus === 'PAID') {
      // 降組設計：100K->50K (賽前10人/賽中10人)；50K->21K (賽前10人/賽中10人)
      if (block.cat.catId === 'CAT-SIM-100K' && i >= 240 && i < 250) {
        curCat = categories[1];
        cf.downgrade = {
          isDowngraded: true, downgradeType: 'pre_race', excludeRanking: false, excludeFromRank: false,
          fromCatId: 'CAT-SIM-100K', fromCatName: '100K 超馬組', originalCategory: '100K 超馬組',
          toCatId: 'CAT-SIM-50K', toCatName: '50K 挑戰組', keepOriginalStart: false,
          reason: '賽前調整距離申請降組', downgradedAt: '2026-12-23 11:00:00'
        };
        scenarioCounts.downgradePre++;
      } else if (block.cat.catId === 'CAT-SIM-100K' && i >= 250 && i < 260) {
        curCat = categories[1];
        cf.downgrade = {
          isDowngraded: true, downgradeType: 'late', excludeRanking: true, excludeFromRank: true,
          fromCatId: 'CAT-SIM-100K', fromCatName: '100K 超馬組', originalCategory: '100K 超馬組',
          toCatId: 'CAT-SIM-50K', toCatName: '50K 挑戰組', keepOriginalStart: true,
          reason: '賽中膝蓋不適臨時降組', downgradedAt: `${RACE_DATE} 11:20:00`
        };
        scenarioCounts.downgradeLate++;
      } else if (block.cat.catId === 'CAT-SIM-50K' && i >= 340 && i < 350) {
        curCat = categories[2];
        cf.downgrade = {
          isDowngraded: true, downgradeType: 'pre_race', excludeRanking: false, excludeFromRank: false,
          fromCatId: 'CAT-SIM-50K', fromCatName: '50K 挑戰組', originalCategory: '50K 挑戰組',
          toCatId: 'CAT-SIM-21K', toCatName: '21K 半馬組', keepOriginalStart: false,
          reason: '賽前降組改跑半馬', downgradedAt: '2026-12-24 15:00:00'
        };
        scenarioCounts.downgradePre++;
      } else if (block.cat.catId === 'CAT-SIM-50K' && i >= 350 && i < 360) {
        curCat = categories[2];
        cf.downgrade = {
          isDowngraded: true, downgradeType: 'late', excludeRanking: true, excludeFromRank: true,
          fromCatId: 'CAT-SIM-50K', fromCatName: '50K 挑戰組', originalCategory: '50K 挑戰組',
          toCatId: 'CAT-SIM-21K', toCatName: '21K 半馬組', keepOriginalStart: true,
          reason: '賽中抽筋臨時降組', downgradedAt: `${RACE_DATE} 09:30:00`
        };
        scenarioCounts.downgradeLate++;
      }

      const startStr = (cf.downgrade && cf.downgrade.keepOriginalStart) ? block.cat.startTime : curCat.startTime;
      const routeCodes = curCat.stationRoute.split(',');
      const paceSec = 300 + ((idx0 * 13) % 180); // 5:00 ~ 8:00 /km
      const logBib = useLeadingZero ? Number(bibNumber) : bibNumber;

      const mod = i % 25;
      if (mod === 24) {
        // 已繳費未報到 (DNS ~37 人)
        checkinStatus = 'pending';
        raceStatus = 'dns';
        scenarioCounts.paidNotChecked++;
      } else {
        checkinStatus = 'checked_in';
        scenarioCounts.checkedIn++;
        pushLog(logBib, 'CHECKIN', addSec(startStr, -1800 + (i % 900)), 'nfc', '起點報到');

        if (mod === 23 || (block.cat.catId === 'CAT-SIM-100K' && i >= 260 && i < 275)) {
          // 棄賽 DNF (~50 人，含 GPS 座標)
          raceStatus = 'dnf';
          const cp1Time = addSec(startStr, Math.round(10 * paceSec));
          const cp2Time = addSec(cp1Time, Math.round(10 * paceSec));
          pushLog(logBib, 'CP1', cp1Time, 'nfc', '通過 CP1');
          pushLog(logBib, 'CP2', cp2Time, 'nfc', '通過 CP2');
          cf.dnf = {
            dnfAt: addSec(cp2Time, 1500 + (i % 600)),
            dnfNote: i % 2 === 0 ? 'CP3 上坡抽筋退賽' : '腸胃不適主動棄賽',
            lat: Number((25.0912 + (i % 15) * 0.0008).toFixed(6)),
            lng: Number((121.5210 - (i % 15) * 0.0008).toFixed(6)),
            source: 'self_manual'
          };
          scenarioCounts.dnf++;
        } else if (mod >= 0 && mod <= 11) {
          // 已完賽（含 OTL 逾時 30 人、漏刷中繼站 25 人）
          const isOtl = (block.cat.catId === 'CAT-SIM-21K' && i >= 100 && i < 130);
          const isMissingCp = (block.cat.catId === 'CAT-SIM-100K' && i >= 50 && i < 75);
          raceStatus = 'finished';
          if (isOtl) scenarioCounts.otl++;
          else scenarioCounts.finished++;
          if (isMissingCp) scenarioCounts.missingCp++;

          let cumSec = 0;
          let prevKm = 0;
          routeCodes.forEach((code) => {
            if (isMissingCp && code === 'CP5') return; // 刻意漏刷 CP5
            const stObj = stations.find((s) => s.stationCode === code);
            const targetKm = code === 'FINISH' ? curCat.distanceKm : Number(stObj?.distanceKm || 0);
            const segKm = Math.max(1, targetKm - prevKm);
            const segPace = isOtl ? 730 : paceSec; // 21K * 730s = 4h15m > 4h 關門
            cumSec += Math.round(segKm * segPace);
            prevKm = targetKm;
            pushLog(logBib, code, addSec(startStr, cumSec), 'nfc', `通過 ${code}`);
          });
        } else if (mod >= 12 && mod <= 20) {
          // 在途進行中（含 100K 僅過 CP7 未過 CP8 封頂驗證）
          raceStatus = 'on_track';
          scenarioCounts.onTrack++;
          const isCp7CapCase = block.cat.catId === 'CAT-SIM-100K' && mod >= 18;
          const stopIdx = isCp7CapCase
            ? 7
            : Math.max(1, Math.min(routeCodes.length - 1, (mod % Math.max(1, routeCodes.length - 1)) + 1));
          if (isCp7CapCase) scenarioCounts.onTrackCp7WaitCp8++;
          let cumSec = 0;
          let prevKm = 0;
          for (let s = 0; s < stopIdx && s < routeCodes.length - 1; s++) {
            const code = routeCodes[s];
            const stObj = stations.find((x) => x.stationCode === code);
            const targetKm = Number(stObj?.distanceKm || 0);
            const segKm = Math.max(1, targetKm - prevKm);
            cumSec += Math.round(segKm * paceSec);
            prevKm = targetKm;
            pushLog(logBib, code, addSec(startStr, cumSec), s === stopIdx - 1 && i % 6 === 0 ? 'manual_fallback' : 'nfc', `通過 ${code}`);
          }
        } else {
          // 已報到已起跑、尚未過 CP1
          raceStatus = 'dns';
          scenarioCounts.startedNoCp1++;
        }
      }
    }

    const last5Val = payStatus === 'PAID'
      ? String(10000 + (team ? Number(team.groupCode.slice(-4)) : globalIdx)).slice(-5)
      : (payStatus === 'UNPAID' && idx0 % 2 === 0 ? String(50000 + globalIdx).slice(-5) : '');

    participants.push({
      participantId: `TUR-SIM-${String(globalIdx).padStart(4, '0')}`,
      eventId: EVENT_ID,
      catId: curCat.catId,
      bibNumber,
      name,
      idCard,
      gender,
      birthday: `${1968 + (idx0 % 38)}-${String((idx0 % 12) + 1).padStart(2, '0')}-${String((idx0 % 28) + 1).padStart(2, '0')}`,
      nationality: idx0 % 29 === 0 ? 'JPN' : (idx0 % 37 === 0 ? 'HKG' : 'TWN'),
      phone: `09${String(10000000 + globalIdx * 137).slice(-8)}`,
      email: `sim${globalIdx}@sim1000.tur.tw`,
      diet: idx0 % 8 === 0 ? '素' : '葷',
      groupCode: team ? team.groupCode : '',
      groupName: team ? team.groupName : '',
      isGroupLeader: team ? team.isLeader : false,
      emergName: `緊急聯絡人${globalIdx}`,
      emergPhone: `09${String(80000000 + globalIdx * 97).slice(-8)}`,
      payMethod: 'MANUAL_ATM',
      payStatus,
      totalAmount: fee,
      amount: fee,
      merTradeNo,
      remittanceLast5: last5Val,
      last5: last5Val,
      remark: isEarlyBird ? '[早鳥價]' : '',
      checkinStatus,
      raceStatus,
      penaltySeconds: 0,
      chipUid: payStatus === 'PAID' && checkinStatus === 'checked_in'
        ? `04:B2:${String((idx0 >> 8) & 0xff).padStart(2, '0')}:${String(idx0 & 0xff).padStart(2, '0')}:7C:E1:90`
        : '',
      customFieldsJson: Object.keys(cf).length ? JSON.stringify(cf) : '',
      createdAt: '2026-11-10 09:30:00'
    });
  }
}

// ==================== 3. 輸出單場隔離備份 JSON（供 sheng 後台還原實測） ====================
const backupDump = {
  backupScope: 'single_event',
  version: 'v8.0.25',
  exportedAt: C.formatDateTime(),
  exportedBy: 'sheng',
  eventId: EVENT_ID,
  event: C.sanitizeEventForStorage(eventObj),
  categories,
  stations,
  participants,
  timingLogs
};
const backupPath = path.join(ROOT, 'TUR_EventBackup_100K千人模擬_sheng.json');
const backupJsonStr = JSON.stringify(backupDump, null, 2);
fs.writeFileSync(backupPath, backupJsonStr, 'utf8');

// ==================== 4. 核心演算法與介面效能壓測 ====================
function bench(label, runs, fn) {
  let lastRes;
  const times = [];
  for (let r = 0; r < runs; r++) {
    const t0 = performance.now();
    lastRes = fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  return {
    label,
    runs,
    minMs: Number(times[0].toFixed(2)),
    avgMs: Number(avg.toFixed(2)),
    p95Ms: Number(times[Math.min(times.length - 1, Math.floor(times.length * 0.95))].toFixed(2)),
    maxMs: Number(times[times.length - 1].toFixed(2)),
    lastRes
  };
}

const paidParts = participants.filter((p) => p.payStatus === 'PAID' && p.bibNumber);
const nonCheckinLogs = timingLogs.filter((l) => l.stationCode !== 'CHECKIN');

const bLeaderboard = bench('TurCore.computeLeaderboard (1000人 × 8CP)', 15, () =>
  C.computeLeaderboard({ event: eventObj, categories, stations, participants: paidParts, timingLogs: nonCheckinLogs })
);
const bAnalytics = bench('TurCore.computeEventProgressAnalytics (1000人 × 8CP)', 15, () =>
  C.computeEventProgressAnalytics({ event: eventObj, categories, stations, participants: paidParts, timingLogs: nonCheckinLogs })
);
const bLiveMap = bench('TurMap.computeLiveMapModel (1000人全組動態插值)', 15, () =>
  M.computeLiveMapModel({ event: eventObj, categories, stations, participants: paidParts, timingLogs: nonCheckinLogs, mode: 'estimated', nowMs: SIM_NOW_MS, focusCatId: 'all' })
);

// 高頻感應防呆檢核吞吐量（連續模擬 1,000 次刷卡檢核）
const sampleRunners = paidParts.filter((p) => p.raceStatus === 'on_track').slice(0, 100);
const bValidate = bench('TurCore.validateTimingSequence (1000次刷卡檢核 / 8000筆明細)', 3, () => {
  let okCnt = 0;
  for (let i = 0; i < 1000; i++) {
    const p = sampleRunners[i % sampleRunners.length];
    const cat = categories.find((c) => c.catId === p.catId);
    const res = C.validateTimingSequence({
      event: eventObj, participant: p, category: cat, categories, stations,
      timingLogs: nonCheckinLogs, stationCode: 'FINISH', sensedTime: SIM_NOW_STR
    });
    if (res.ok) okCnt++;
  }
  return okCnt;
});

// 公開成績與後台人工對帳清單渲染壓測
const fakeApp = {
  State: {
    events: [eventObj], categories, stations, participants, timingLogs,
    historyResults: [], globalConfig: [], members: [], announcements: [], eventComments: [],
    scoreSubTab: 'live', activeView: 'scores',
    currentUser: { role: 'organizer', username: 'sheng', displayName: 'sheng' },
    syncMode: 'offline', _dataRev: 1,
    z1SelectedEventId: EVENT_ID, z1SubTab: 'recon', z1ReconSearch: '',
    z1ReconFilter: 'all', z1TrackTab: 'all'
  },
  getMapSettings: () => ({ enableLiveMap: true, mapProvider: 'osm', mapPollSeconds: 30 }),
  isOrganizerOnly: () => true,
  isSuperAdmin: () => false,
  canManageEvent: () => true,
  switchView: () => {},
  toast: () => {},
  saveState: async () => {},
  enqueueSync: async () => {}
};

const bRenderLiveGroups = bench('TurScores.renderScoresView (分組進度頁 1000人)', 10, () => {
  Scores.openLiveDeepLink(EVENT_ID);
  Scores.renderScoresView(fakeApp);
  return bySel['#scLiveSubBody'].innerHTML.length;
});
const bRenderLiveRanking = bench('TurScores.renderScoresView (成績排名頁 1000人)', 10, () => {
  Scores.openLiveForEvent(fakeApp, EVENT_ID, 'ranking');
  Scores.renderScoresView(fakeApp);
  return bySel['#scRankBody'].innerHTML.length;
});

// 實測 C.getParticipantGroupRole 在 1,000 人對帳清單重複呼叫耗時 (對帳清單會呼叫 2 * N 次)
const bGroupRoleLoop = bench('TurCore.getParticipantGroupRole (對帳表 2×1000 次呼叫)', 5, () => {
  let leaders = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < participants.length; i++) {
      const p = participants[i];
      if (p.groupCode && C.getParticipantGroupRole(p, participants) === 'leader') leaders++;
    }
  }
  return leaders;
});

// ==================== 5. 嚴格業務邏輯與邊界異常稽核 ====================
const lbRows = bLeaderboard.lastRes;
const ana = bAnalytics.lastRes;
const mapModel = bLiveMap.lastRes;

// 驗證順序防呆：紅燈（早於鳴槍、時間倒流）與黃燈（跑錯站、未報到過站）
const runner100k = paidParts.find((p) => p.catId === 'CAT-SIM-100K' && p.raceStatus === 'on_track');
const runner21k = paidParts.find((p) => p.catId === 'CAT-SIM-21K' && p.raceStatus === 'on_track');
const runnerDns = paidParts.find((p) => p.checkinStatus === 'pending' && p.payStatus === 'PAID');

const seqBeforeGun = C.validateTimingSequence({
  event: eventObj, participant: runner100k, category: categories[0], categories, stations,
  timingLogs: nonCheckinLogs, stationCode: 'CP1', sensedTime: `${RACE_DATE} 04:55:00`
});
const seqTimeRewind = C.validateTimingSequence({
  event: eventObj, participant: runner100k, category: categories[0], categories, stations,
  timingLogs: nonCheckinLogs, stationCode: 'CP8', sensedTime: `${RACE_DATE} 05:05:00`
});
const seqWrongStation = C.validateTimingSequence({
  event: eventObj, participant: runner21k, category: categories[2], categories, stations,
  timingLogs: nonCheckinLogs, stationCode: 'CP5', sensedTime: `${RACE_DATE} 09:00:00`
});
const seqNoCheckin = C.validateTimingSequence({
  event: eventObj, participant: runnerDns, category: categories.find((c) => c.catId === runnerDns.catId),
  categories, stations, timingLogs: nonCheckinLogs, stationCode: 'CP1', sensedTime: `${RACE_DATE} 08:00:00`
});

// 驗證公開資料絕不外洩 DNF GPS 座標
const mapHasAnyDnfCoordsLeak = mapModel.runners.some((r) => r.status === 'dnf' && (r.dnfLat || r.dnfLng || r.dnfCoords));

// 驗證結案後狀態（模擬結案鎖定）
const closedEvent = { ...eventObj, status: 'finished' };
const closedLb = C.computeLeaderboard({ event: closedEvent, categories, stations, participants: paidParts, timingLogs: nonCheckinLogs });

const audit = {
  // 階段 1~3：設定與人工入帳
  paymentModeIsManualAtm: eventObj.paymentMode === 'MANUAL_ATM',
  stationCount: stations.length,
  checkpointCount: stations.filter((s) => s.stationType === 'checkpoint').length,
  routeJsonChars: routeJson.length,
  routeWithinLimit25k: routeJson.length <= 25000,
  leadingZeroSplitsOk: lbRows.filter((r) => /^\d{4}$/.test(r.participant.bibNumber)).every((r) => r.status === 'dns' || r.splitDetails.length > 0),

  // 階段 4~5：降組、OTL、漏站、DNF、防呆紅黃燈
  lateDowngradeUnrankedOk: lbRows
    .filter((r) => r.downgrade?.isDowngraded && r.downgrade?.excludeRanking)
    .every((r) => (r.overallRank === null || r.overallRank === '不計') && (r.catRank === null || r.catRank === '不計') && r.isUnranked === true),
  preDowngradeRankedCount: lbRows.filter((r) => r.downgrade?.isDowngraded && !r.downgrade.excludeRanking && typeof r.overallRank === 'number').length,
  otlDetectedCount: lbRows.filter((r) => r.status === 'otl').length,
  missingCpDetectedCount: lbRows.filter((r) => Array.isArray(r.missingStations) && r.missingStations.length > 0).length,
  dnfIsolatedCount: lbRows.filter((r) => r.status === 'dnf').length,
  mapHasAnyDnfCoordsLeak,
  redBlockBeforeGunOk: seqBeforeGun.ok === false,
  redBlockTimeRewindOk: seqTimeRewind.ok === false,
  yellowWarnWrongStationOk: seqWrongStation.ok === true && (seqWrongStation.warnings?.length > 0 || !!seqWrongStation.warning),
  yellowWarnNoCheckinOk: seqNoCheckin.ok === true && (seqNoCheckin.warnings?.length > 0 || !!seqNoCheckin.warning),

  // 階段 6：即時地圖區間鎖定
  mapOvershootCount: mapModel.runners.filter((r) => {
    if (r.status === 'finished' || r.status === 'dnf') return false;
    if (!r.nextStationCode) return false;
    const nextSt = stations.find((s) => s.stationCode === r.nextStationCode);
    if (!nextSt || !nextSt.distanceKm) return false;
    return r.estKm >= nextSt.distanceKm;
  }).length,
  startedAdvancedCount: mapModel.runners.filter((r) => r.isSimulatedStartAdvance && r.estKm > 0 && r.estKm < 10).length,
  cp7CappedBeforeCp8Ok: mapModel.runners
    .filter((r) => r.catId === 'CAT-SIM-100K' && r.lastStationCode === 'CP7')
    .every((r) => r.nextStationCode === 'CP8' && r.estKm < 92),

  // 階段 7：結案與檔案體積
  closedLeaderboardConsistent: closedLb.length === lbRows.length,
  timingLogsTotal: timingLogs.length,
  backupFileKB: Number((Buffer.byteLength(backupJsonStr, 'utf8') / 1024).toFixed(1)),
  analyticsSummary: ana.summary
};

console.log(JSON.stringify({
  eventId: EVENT_ID,
  ownerUsername: eventObj.ownerUsername,
  backupFile: path.basename(backupPath),
  scenarioCounts,
  benchmarks: [
    { name: bLeaderboard.label, avgMs: bLeaderboard.avgMs, p95Ms: bLeaderboard.p95Ms, maxMs: bLeaderboard.maxMs },
    { name: bAnalytics.label, avgMs: bAnalytics.avgMs, p95Ms: bAnalytics.p95Ms, maxMs: bAnalytics.maxMs },
    { name: bLiveMap.label, avgMs: bLiveMap.avgMs, p95Ms: bLiveMap.p95Ms, maxMs: bLiveMap.maxMs },
    { name: bValidate.label, avgMs: bValidate.avgMs, p95Ms: bValidate.p95Ms, opsPerSec: Math.round(1000 / (bValidate.avgMs / 1000)) },
    { name: bRenderLiveGroups.label, avgMs: bRenderLiveGroups.avgMs, htmlBytes: bRenderLiveGroups.lastRes },
    { name: bRenderLiveRanking.label, avgMs: bRenderLiveRanking.avgMs, htmlBytes: bRenderLiveRanking.lastRes },
    { name: bGroupRoleLoop.label, avgMs: bGroupRoleLoop.avgMs, p95Ms: bGroupRoleLoop.p95Ms, maxMs: bGroupRoleLoop.maxMs }
  ],
  seqChecks: { seqBeforeGun, seqTimeRewind, seqWrongStation, seqNoCheckin },
  audit
}, null, 2));
