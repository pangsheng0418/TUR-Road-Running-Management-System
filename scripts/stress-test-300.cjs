#!/usr/bin/env node
/**
 * ============================================================================
 * 跑管家｜300 人三組別全情境壓力測試與單場備份生成器 (承辦人: sheng)
 * ----------------------------------------------------------------------------
 * 功能：
 *  1. 建構 300 人、3 組別（100K / 50K / 21K）完整實務情境模擬活動
 *     （個人＋8團團報、未繳費／取消、賽前／賽中降組、DNF含GPS、OTL逾時、漏站、前導零號碼布）
 *  2. 輸出可直接由承辦人 sheng 於「賽事管理 → 資料庫 → 還原單場備份」一鍵匯入之 JSON 檔
 *  3. 實測 TurCore / TurMap / TurScores 各核心函式效能（ms）、吞吐量、記憶體與正確性稽核
 * ============================================================================
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { performance } = require('perf_hooks');

const ROOT = path.resolve(__dirname, '..');

// 建立最小瀏覽器環境載入 TurCore / TurMap / TurScores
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
      toggle(x, f) { if (f === undefined) { if (this._s.has(x)) this._s.delete(x); else this._s.add(x); } else if (f) this._s.add(x); else this._s.delete(x); },
      contains(x) { return this._s.has(x); }
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
    setAttribute: () => {},
    scrollIntoView: () => {}
  });
  const viewScores = makeEl('view-scores');
  const subBody = makeEl('scLiveSubBody');
  const rankBody = makeEl('scRankBody');
  const rankStats = makeEl('scRankStats');
  const bySel = {
    '#view-scores': viewScores,
    '#scLiveSubBody': subBody,
    '#scRankBody': rankBody,
    '#scRankStats': rankStats,
    '#btnScLiveRefresh': makeEl('btnScLiveRefresh'),
    '#btnScLiveShare': makeEl('btnScLiveShare'),
    '#scLiveEventSelect': makeEl('scLiveEventSelect'),
    '#scRankStage': makeEl('scRankStage'),
    '#scRankSearch': makeEl('scRankSearch'),
    '#btnScToggleExcludeDnf': makeEl('btnScToggleExcludeDnf'),
    '#scLiveStFilter': makeEl('scLiveStFilter')
  };
  const document = {
    body: makeEl('body'),
    head: makeEl('head'),
    visibilityState: 'visible',
    querySelector: (sel) => bySel[sel] || null,
    querySelectorAll: () => [],
    getElementById: (id) => bySel[`#${id}`] || null,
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
    console, Date, Math, Number, String, Array, Object, Map, Set, JSON, RegExp, Error,
    parseInt, parseFloat, isFinite, isNaN, encodeURIComponent, decodeURIComponent,
    Uint8Array, Promise, setTimeout, clearTimeout, setInterval, clearInterval,
    document, localStorage, sessionStorage: localStorage,
    navigator: { onLine: true, userAgent: 'NodeStressTest/1.0' },
    location: { origin: 'https://running-beta-ten.vercel.app', pathname: '/', hash: '', search: '' },
    URLSearchParams,
    performance
  };
  ctx.window = ctx;
  ctx.global = ctx;
  ctx.self = ctx;
  return { ctx, bySel };
}

const { ctx, bySel } = createDomStub();
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/tur-core.js'), 'utf8'), ctx);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/tur-map.js'), 'utf8'), ctx);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/tur-scores.js'), 'utf8'), ctx);

const C = ctx.TurCore;
const M = ctx.TurMap;
const Scores = ctx.TurScores;

// ---------------- 1. 建構 300 人全情境壓力測試活動（承辦人：sheng） ----------------
const EVENT_ID = 'TUR-STRESS-300';
const RACE_DATE = '2026-12-28';
const RACE_START_100 = `${RACE_DATE} 05:00:00`;
const RACE_START_50 = `${RACE_DATE} 06:00:00`;
const RACE_START_21 = `${RACE_DATE} 07:00:00`;
// 模擬檢視當下時間：13:30:00（100K 已跑 8.5H、50K 已跑 7.5H、21K 已跑 6.5H）
const SIM_NOW_STR = `${RACE_DATE} 13:30:00`;
const SIM_NOW_MS = C.parseDateTime(SIM_NOW_STR).getTime();

const demoPts = M.Geo.getDemoRoutePoints('distance');
const routeCfg = M.Geo.buildEventRouteConfig(demoPts, {
  name: '2026 300人壓力測試主賽道',
  source: 'demo',
  color: '#0284c7',
  auxMarkers: [
    { id: 'AUX-1', km: 8, name: '第一補給水站' },
    { id: 'AUX-2', km: 16, name: '山頂折返標示點' }
  ]
});
const routeJson = JSON.stringify(routeCfg);

const eventObj = {
  eventId: EVENT_ID,
  nameZh: '2026 TUR 300人壓力測試挑戰賽（測試完可刪）',
  nameEn: '2026 TUR 300 Runners Stress Test Challenge',
  ownerUsername: 'sheng',
  organizer: 'TUR 台灣超級跑者（sheng 壓測專場）',
  raceType: 'distance',
  status: 'open',
  regStart: '2026-11-01',
  regEnd: '2026-12-20',
  raceStart: RACE_START_100,
  staggeredStart: true,
  bibConfirmed: true,
  bibConfirmedAt: '2026-12-21 10:00:00',
  bibConfirmedBy: 'sheng',
  paymentMode: 'MANUAL_ATM',
  bankCode: '004',
  bankName: '台灣銀行',
  bankAccount: '004-001-123456-7',
  bankAccountName: 'TUR 台灣超級跑者',
  debounceSeconds: 15,
  routeConfigJson: routeJson,
  formSchemaJson: JSON.stringify({
    ...C.defaultFormSchema(),
    bibConfirmed: true,
    bibConfirmedAt: '2026-12-21 10:00:00',
    bibConfirmedBy: 'sheng',
    allowSelfDowngrade: true,
    selfDowngradeDeadline: '2026-12-25'
  })
};

const categories = [
  {
    catId: 'CAT-S300-100K',
    eventId: EVENT_ID,
    name: '100K 超馬組',
    distanceKm: 100,
    timeLimitHours: 16,
    fee: 2600,
    earlyBirdFee: 2200,
    quota: 120,
    bibPrefix: 'A',
    startTime: RACE_START_100,
    stationRoute: 'CP1,CP2,CP3,CP4,CP5,FINISH'
  },
  {
    catId: 'CAT-S300-50K',
    eventId: EVENT_ID,
    name: '50K 挑戰組',
    distanceKm: 50,
    timeLimitHours: 9,
    fee: 1800,
    earlyBirdFee: 1500,
    quota: 150,
    bibPrefix: 'B',
    startTime: RACE_START_50,
    stationRoute: 'CP1,CP2,FINISH'
  },
  {
    catId: 'CAT-S300-21K',
    eventId: EVENT_ID,
    name: '21K 半馬組',
    distanceKm: 21,
    timeLimitHours: 4,
    fee: 1200,
    earlyBirdFee: 1000,
    quota: 150,
    bibPrefix: 'C',
    startTime: RACE_START_21,
    stationRoute: 'CP1,FINISH'
  }
];

const hydratedRoute = M.Geo.hydratePoints(demoPts);
const mkStation = (idx, code, name, type, distKm, cutoff) => {
  const ratio = Math.min(1, distKm / 100);
  const rKm = Number((ratio * hydratedRoute.totalKm).toFixed(2));
  const pt = M.Geo.pointAtKm(hydratedRoute.points, rKm) || { lat: 25.0726, lng: 121.5335 };
  return {
    stationId: `ST-S300-${code}`,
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
    passcode: '1234',
    hasPasscode: true
  };
};

const stations = [
  mkStation(0, 'CHECKIN', '起點報到檢錄站', 'checkin', 0, ''),
  mkStation(1, 'CP1', '土地公廟補給站', 'checkpoint', 15, '10:00'),
  mkStation(2, 'CP2', '中寮山鞍部站', 'checkpoint', 35, '12:30'),
  mkStation(3, 'CP3', '大崗山折返站', 'checkpoint', 55, '15:00'),
  mkStation(4, 'CP4', '溪畔檢查站', 'checkpoint', 75, '18:00'),
  mkStation(5, 'CP5', '最後補給站', 'checkpoint', 90, '20:00'),
  mkStation(6, 'FINISH', '終點衝線拱門', 'finish', 100, '21:00')
];

// 300 位模擬選手姓名與跑團生成
const surnames = ['陳', '林', '黃', '張', '李', '王', '吳', '劉', '蔡', '楊', '許', '鄭', '謝', '洪', '郭', '邱', '曾', '廖', '賴', '徐'];
const givenA = ['志', '明', '怡', '雅', '冠', '柏', '佳', '宗', '建', '淑', '佩', '俊', '文', '欣', '育'];
const givenB = ['豪', '婷', '宏', '宇', '傑', '芬', '君', '哲', '安', '華', '雯', '翔', '恩', '德', '萍'];
const teams = [
  { code: 'GRP26-1001', name: '台灣超跑聯盟', size: 22 },
  { code: 'GRP26-1002', name: '高雄山野鐵腳團', size: 20 },
  { code: 'GRP26-1003', name: '台北河濱破風隊', size: 18 },
  { code: 'GRP26-1004', name: '台中百K猛虎團', size: 18 },
  { code: 'GRP26-1005', name: '台南府城慢跑會', size: 16 },
  { code: 'GRP26-1006', name: '新竹風城跑團', size: 14 },
  { code: 'GRP26-1007', name: '彰化八卦山跑團', size: 12 },
  { code: 'GRP26-1008', name: '花蓮太平洋超馬隊', size: 10 }
];
const teamAssign = [];
teams.forEach((t) => {
  for (let i = 0; i < t.size; i++) {
    teamAssign.push({ groupCode: t.code, groupName: t.name, isLeader: i === 0 });
  }
});

function addSec(baseStr, sec) {
  const dt = C.parseDateTime(baseStr);
  return C.formatDateTime(new Date(dt.getTime() + sec * 1000));
}

const participants = [];
const timingLogs = [];
const scenarioCounts = {
  total: 0, paid: 0, unpaid: 0, cancelled: 0,
  groupMembers: 0, individual: 0,
  checkedIn: 0, paidNotChecked: 0,
  finished: 0, otl: 0, onTrack: 0, onTrackCp4WaitCp5: 0, startedNoCp1: 0,
  dnf: 0, downgradePre: 0, downgradeLate: 0, missingCp: 0, leadingZeroBib: 0
};

// 組別分配：100K=80人, 50K=120人, 21K=100人 (共 300 人)
const catQuotas = [
  { cat: categories[0], count: 80, prefix: 'A' },
  { cat: categories[1], count: 120, prefix: 'B' },
  { cat: categories[2], count: 100, prefix: 'C' }
];

let globalIdx = 0;
let logSeq = 1;
const pushLog = (bib, stCode, sensedTime, source = 'nfc', note = '', isValid = true) => {
  timingLogs.push({
    logId: `LOG-S300-${String(logSeq++).padStart(5, '0')}`,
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
    const idCard = `${String.fromCharCode(65 + (idx0 % 26))}${gender === 'M' ? '1' : '2'}${String(10000000 + globalIdx).slice(-8)}`;
    const team = idx0 < teamAssign.length ? teamAssign[idx0] : null;
    if (team) scenarioCounts.groupMembers++;
    else scenarioCounts.individual++;

    // 決定繳費狀態：最後 15 位未繳費、再前 10 位取消，其餘 275 位已繳費配號
    let payStatus = 'PAID';
    if (globalIdx > 285) { payStatus = 'UNPAID'; scenarioCounts.unpaid++; }
    else if (globalIdx > 275) { payStatus = 'CANCELLED'; scenarioCounts.cancelled++; }
    else { scenarioCounts.paid++; }

    // 前 5 位 21K 選手刻意使用純數字前導零號碼布（"0001"～"0005"），驗證與試算表數值相容
    const useLeadingZero = block.cat.catId === 'CAT-S300-21K' && i < 5 && payStatus === 'PAID';
    const bibNumber = payStatus === 'PAID'
      ? (useLeadingZero ? String(i + 1).padStart(4, '0') : `${block.prefix}${String(i + 1).padStart(3, '0')}`)
      : '';
    if (useLeadingZero) scenarioCounts.leadingZeroBib++;

    const cf = {};
    let curCat = block.cat;
    let checkinStatus = 'pending';
    let raceStatus = 'dns';

    if (payStatus === 'PAID') {
      // 降組情境設計（100K→50K 賽前3人/賽中4人；50K→21K 賽前3人/賽中4人）
      if (block.cat.catId === 'CAT-S300-100K' && i >= 65 && i < 68) {
        curCat = categories[1]; // 賽前降組（計名次）
        cf.downgrade = {
          isDowngraded: true, downgradeType: 'pre_race', excludeRanking: false, excludeFromRank: false,
          fromCatId: 'CAT-S300-100K', fromCatName: '100K 超馬組', originalCategory: '100K 超馬組',
          toCatId: 'CAT-S300-50K', toCatName: '50K 挑戰組', keepOriginalStart: false,
          reason: '賽前膝蓋微恙申請降組', downgradedAt: '2026-12-23 14:20:00'
        };
        scenarioCounts.downgradePre++;
      } else if (block.cat.catId === 'CAT-S300-100K' && i >= 68 && i < 72) {
        curCat = categories[1]; // 賽中降組（不計名次、沿用原起跑時間）
        cf.downgrade = {
          isDowngraded: true, downgradeType: 'late', excludeRanking: true, excludeFromRank: true,
          fromCatId: 'CAT-S300-100K', fromCatName: '100K 超馬組', originalCategory: '100K 超馬組',
          toCatId: 'CAT-S300-50K', toCatName: '50K 挑戰組', keepOriginalStart: true,
          reason: '賽中抽筋改完賽50K', downgradedAt: `${RACE_DATE} 10:15:00`
        };
        scenarioCounts.downgradeLate++;
      } else if (block.cat.catId === 'CAT-S300-50K' && i >= 102 && i < 105) {
        curCat = categories[2];
        cf.downgrade = {
          isDowngraded: true, downgradeType: 'pre_race', excludeRanking: false, excludeFromRank: false,
          fromCatId: 'CAT-S300-50K', fromCatName: '50K 挑戰組', originalCategory: '50K 挑戰組',
          toCatId: 'CAT-S300-21K', toCatName: '21K 半馬組', keepOriginalStart: false,
          reason: '賽前調整課表降組', downgradedAt: '2026-12-24 09:00:00'
        };
        scenarioCounts.downgradePre++;
      } else if (block.cat.catId === 'CAT-S300-50K' && i >= 105 && i < 109) {
        curCat = categories[2];
        cf.downgrade = {
          isDowngraded: true, downgradeType: 'late', excludeRanking: true, excludeFromRank: true,
          fromCatId: 'CAT-S300-50K', fromCatName: '50K 挑戰組', originalCategory: '50K 挑戰組',
          toCatId: 'CAT-S300-21K', toCatName: '21K 半馬組', keepOriginalStart: true,
          reason: '賽中體力不支改21K', downgradedAt: `${RACE_DATE} 08:40:00`
        };
        scenarioCounts.downgradeLate++;
      }

      const startStr = (cf.downgrade && cf.downgrade.keepOriginalStart) ? block.cat.startTime : curCat.startTime;
      const routeCodes = curCat.stationRoute.split(',');
      const paceSec = 310 + ((idx0 * 17) % 190); // 5:10 ~ 8:20 /km
      const logBib = useLeadingZero ? Number(bibNumber) : bibNumber; // 刻意模擬試算表數值型號碼布

      // 依序號分配真實賽況
      const mod = i % 20;
      if (mod === 19) {
        // 已繳費未報到（約 20 人）
        checkinStatus = 'pending';
        raceStatus = 'dns';
        scenarioCounts.paidNotChecked++;
      } else {
        checkinStatus = 'checked_in';
        scenarioCounts.checkedIn++;
        pushLog(logBib, 'CHECKIN', addSec(startStr, -1800 + (i % 900)), 'nfc', '起點報到');

        if (mod === 18 || (block.cat.catId === 'CAT-S300-100K' && i >= 72 && i < 77)) {
          // 棄賽 DNF（18 人，含 GPS 座標與備註）
          raceStatus = 'dnf';
          const cp1Time = addSec(startStr, Math.round(15 * paceSec));
          pushLog(logBib, 'CP1', cp1Time, 'nfc', '通過 CP1');
          cf.dnf = {
            dnfAt: addSec(cp1Time, 1200 + (i % 600)),
            dnfNote: i % 2 === 0 ? 'CP2 前抽筋退賽' : '酷熱中暑主動棄賽',
            lat: Number((25.0865 + (i % 10) * 0.001).toFixed(6)),
            lng: Number((121.5162 - (i % 10) * 0.001).toFixed(6)),
            source: 'self_manual'
          };
          scenarioCounts.dnf++;
        } else if (mod >= 0 && mod <= 7) {
          // 已完賽（含 6 位 OTL 逾時關門、5 位漏刷中繼站）
          const isOtl = (block.cat.catId === 'CAT-S300-21K' && i >= 50 && i < 56);
          const isMissingCp = (block.cat.catId === 'CAT-S300-50K' && i >= 20 && i < 25);
          raceStatus = 'finished';
          if (isOtl) scenarioCounts.otl++;
          else scenarioCounts.finished++;
          if (isMissingCp) scenarioCounts.missingCp++;

          let cumSec = 0;
          let prevKm = 0;
          routeCodes.forEach((code) => {
            if (isMissingCp && code === 'CP2') return; // 刻意漏刷 CP2
            const stObj = stations.find((s) => s.stationCode === code);
            const targetKm = code === 'FINISH' ? curCat.distanceKm : Number(stObj?.distanceKm || 0);
            const segKm = Math.max(1, targetKm - prevKm);
            const segPace = isOtl ? 740 : paceSec; // 21K * 740s = 4h19m > 4h 關門
            cumSec += Math.round(segKm * segPace);
            prevKm = targetKm;
            pushLog(logBib, code, addSec(startStr, cumSec), 'nfc', `通過 ${code}`);
          });
        } else if (mod >= 8 && mod <= 14) {
          // 在途進行中（含 100K 僅感應至 CP4 測站點封頂防呆）
          raceStatus = 'on_track';
          scenarioCounts.onTrack++;
          const isCp4CapCase = block.cat.catId === 'CAT-S300-100K' && mod >= 11;
          const stopIdx = isCp4CapCase ? 4 : Math.max(1, Math.min(routeCodes.length - 1, (mod % Math.max(1, routeCodes.length - 1)) + 1));
          if (isCp4CapCase) scenarioCounts.onTrackCp4WaitCp5++;
          let cumSec = 0;
          let prevKm = 0;
          for (let s = 0; s < stopIdx && s < routeCodes.length - 1; s++) {
            const code = routeCodes[s];
            const stObj = stations.find((x) => x.stationCode === code);
            const targetKm = Number(stObj?.distanceKm || 0);
            const segKm = Math.max(1, targetKm - prevKm);
            cumSec += Math.round(segKm * paceSec);
            prevKm = targetKm;
            pushLog(logBib, code, addSec(startStr, cumSec), s === stopIdx - 1 && i % 5 === 0 ? 'manual_fallback' : 'nfc', `通過 ${code}`);
          }
        } else {
          // 已報到已起跑、尚未過 CP1（測試起跑後 6:00/km 動態推進與 CP1 封頂）
          raceStatus = 'dns';
          scenarioCounts.startedNoCp1++;
        }
      }
    }

    participants.push({
      participantId: `TUR-S300-${String(globalIdx).padStart(4, '0')}`,
      eventId: EVENT_ID,
      catId: curCat.catId,
      bibNumber,
      name,
      idCard,
      gender,
      birthday: `${1970 + (idx0 % 35)}-${String((idx0 % 12) + 1).padStart(2, '0')}-${String((idx0 % 28) + 1).padStart(2, '0')}`,
      nationality: idx0 % 25 === 0 ? 'JPN' : (idx0 % 31 === 0 ? 'HKG' : 'TWN'),
      phone: `09${String(10000000 + globalIdx * 137).slice(-8)}`,
      email: `runner${globalIdx}@stress-test.tur.tw`,
      diet: idx0 % 7 === 0 ? '素' : '葷',
      groupCode: team ? team.code : '',
      groupName: team ? team.name : '',
      isGroupLeader: team ? team.isLeader : false,
      emergName: `家屬${globalIdx}`,
      emergPhone: `09${String(80000000 + globalIdx * 97).slice(-8)}`,
      payMethod: 'MANUAL_ATM',
      payStatus,
      amount: curCat.fee,
      last5: payStatus === 'PAID' ? String(10000 + globalIdx).slice(-5) : '',
      checkinStatus,
      raceStatus,
      penaltySeconds: 0,
      chipUid: payStatus === 'PAID' && checkinStatus === 'checked_in' ? `04:A1:${String((idx0 >> 8) & 0xff).padStart(2, '0')}:${String(idx0 & 0xff).padStart(2, '0')}:5B:C2:80` : '',
      customFieldsJson: Object.keys(cf).length ? JSON.stringify(cf) : '',
      createdAt: '2026-11-15 10:00:00'
    });
  }
}

// ---------------- 2. 輸出單場隔離備份 JSON（供 sheng 一鍵匯入與事後刪除） ----------------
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
const backupPath = path.join(ROOT, 'TUR_EventBackup_300人壓測_sheng.json');
const backupJsonStr = JSON.stringify(backupDump, null, 2);
fs.writeFileSync(backupPath, backupJsonStr, 'utf8');

// ---------------- 3. 執行實機核心效能壓測與正確性稽核 ----------------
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

const bLeaderboard = bench('TurCore.computeLeaderboard (300人)', 20, () =>
  C.computeLeaderboard({ event: eventObj, categories, stations, participants: paidParts, timingLogs: nonCheckinLogs })
);
const bAnalytics = bench('TurCore.computeEventProgressAnalytics (300人)', 20, () =>
  C.computeEventProgressAnalytics({ event: eventObj, categories, stations, participants: paidParts, timingLogs: nonCheckinLogs })
);
const bLiveMap = bench('TurMap.computeLiveMapModel (300人全組動態插值)', 20, () =>
  M.computeLiveMapModel({ event: eventObj, categories, stations, participants: paidParts, timingLogs: nonCheckinLogs, mode: 'estimated', nowMs: SIM_NOW_MS, focusCatId: 'all' })
);

// 測試高頻感應防呆檢核吞吐量（連續模擬 1,000 次刷卡檢核）
const sampleRunners = paidParts.filter((p) => p.raceStatus === 'on_track').slice(0, 50);
const bValidate = bench('TurCore.validateTimingSequence (連續 1000 次感應檢核)', 5, () => {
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

// 測試即時成績頁面渲染速度（分組 / 站點 / 排名）
const fakeApp = {
  State: {
    events: [eventObj], categories, stations, participants, timingLogs,
    historyResults: [], globalConfig: [], members: [],
    scoreSubTab: 'live', activeView: 'scores', currentUser: { role: 'public' },
    syncMode: 'offline', _dataRev: 1
  },
  getMapSettings: () => ({ enableLiveMap: true, mapProvider: 'osm', mapPollSeconds: 30 }),
  switchView: () => {},
  toast: () => {}
};
const bRenderLiveGroups = bench('TurScores.renderScoresView (分組進度頁)', 10, () => {
  Scores.openLiveDeepLink(EVENT_ID);
  Scores.renderScoresView(fakeApp);
  return bySel['#scLiveSubBody'].innerHTML.length;
});
const bRenderLiveRanking = bench('TurScores.renderScoresView (成績排名頁 300人)', 10, () => {
  Scores.openLiveForEvent(fakeApp, EVENT_ID, 'ranking');
  Scores.renderScoresView(fakeApp);
  return bySel['#scRankBody'].innerHTML.length;
});

// ---------------- 4. 嚴格正確性稽核 ----------------
const lbRows = bLeaderboard.lastRes;
const ana = bAnalytics.lastRes;
const mapModel = bLiveMap.lastRes;

const audit = {
  leadingZeroSplitsOk: lbRows.filter((r) => /^\d{4}$/.test(r.participant.bibNumber)).every((r) => r.status === 'dns' || r.splitDetails.length > 0),
  lateDowngradeUnrankedOk: lbRows.filter((r) => r.downgrade?.excludeRanking).every((r) => r.overallRank === null && r.catRank === null && r.isUnranked === true),
  otlDetectedCount: lbRows.filter((r) => r.status === 'otl').length,
  missingCpDetectedCount: lbRows.filter((r) => Array.isArray(r.missingStations) && r.missingStations.length > 0).length,
  dnfIsolatedCount: lbRows.filter((r) => r.status === 'dnf').length,
  // 驗證即時地圖「0 筆超前管制站違規」
  mapOvershootCount: mapModel.runners.filter((r) => {
    if (r.status === 'finished' || r.status === 'dnf') return false;
    if (!r.nextStationCode) return false;
    const nextSt = stations.find((s) => s.stationCode === r.nextStationCode);
    if (!nextSt || !nextSt.distanceKm) return false;
    return r.estKm >= nextSt.distanceKm; // 若大於等於下一站代表超前違規！
  }).length,
  // 驗證起跑後尚未過 CP1 的選手確實依 6:00/km 推進（> 0 km 且 < 15 km）
  startedAdvancedCount: mapModel.runners.filter((r) => r.isSimulatedStartAdvance && r.estKm > 0 && r.estKm < 15).length,
  // 驗證僅過 CP4 的 100K 選手嚴格封頂於 CP5 (90K) 前（89.9K），絕不跳至終點 (100K)
  cp4CappedBeforeCp5Ok: mapModel.runners
    .filter((r) => r.catId === 'CAT-S300-100K' && r.lastStationCode === 'CP4')
    .every((r) => r.nextStationCode === 'CP5' && r.estKm < 90),
  routeJsonChars: routeJson.length,
  backupFileKB: Number((Buffer.byteLength(backupJsonStr, 'utf8') / 1024).toFixed(1)),
  timingLogsTotal: timingLogs.length,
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
    { name: bRenderLiveRanking.label, avgMs: bRenderLiveRanking.avgMs, htmlBytes: bRenderLiveRanking.lastRes }
  ],
  audit
}, null, 2));
