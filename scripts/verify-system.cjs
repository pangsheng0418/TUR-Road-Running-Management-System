/**
 * 跑管家｜全系統自動化回歸全檢腳本 (Zero-Dependency Node Runner)
 * 執行方式：node scripts/verify-system.cjs
 *
 * 六大驗證關卡：
 *  1. 全專案 JS 與 Code.gs 語法檢查
 *  2. 版本號同步、tur-logo 延遲載入與 sw.js 快取體檢
 *  3. 跨模組匯出契約檢查（TurCore / TurMap / TurScores / TurZones / AppBridge）
 *  4. 前後端 Action 100% 對齊 ＋ Code.gs 寫入權限 Token 政策測試
 *  5. 函式未宣告區域變數靜態掃描（防範 data/ev/App 漏傳回歸）
 *  6. 核心業務邏輯與即時成績／即時地圖 UI 冒煙測試
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const JS_DIR = path.join(ROOT, 'js');
const JS_FILES = ['tur-core.js', 'tur-scores.js', 'tur-map.js', 'tur-zones.js', 'tur-app.js'];

const sources = {};
for (const f of JS_FILES) sources[f] = fs.readFileSync(path.join(JS_DIR, f), 'utf8');
const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const codeGs = fs.readFileSync(path.join(ROOT, 'Code.gs'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const results = [];
function runGate(title, fn) {
  const t0 = Date.now();
  fn();
  const ms = Date.now() - t0;
  results.push({ title, ms, status: 'PASS' });
  console.log(`✅ [PASS] ${title} (${ms}ms)`);
}

function makeEl(id = '') {
  return {
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    dataset: {},
    disabled: false,
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return makeEl(); },
    querySelectorAll() { return []; }
  };
}

function createBrowserSandbox() {
  const elById = new Map();
  const getOrMakeEl = (sel) => {
    const id = String(sel || '').replace(/^#/, '');
    if (!elById.has(id)) elById.set(id, makeEl(id));
    return elById.get(id);
  };
  const ctx = {
    console, Date, Math, JSON, Number, String, Boolean, Array, Object, Map, Set, WeakMap, RegExp, Error, Promise,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    navigator: { onLine: false, userAgent: 'verify-system', serviceWorker: null },
    location: { origin: 'https://test.local', pathname: '/', hash: '', href: 'https://test.local/' },
    localStorage: { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } },
    sessionStorage: { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } },
    document: {
      readyState: 'loading',
      documentElement: makeEl('html'),
      body: makeEl('body'),
      head: makeEl('head'),
      querySelector(sel) { return String(sel).startsWith('#') ? getOrMakeEl(sel) : null; },
      querySelectorAll() { return []; },
      getElementById(id) { return getOrMakeEl(id); },
      addEventListener() {},
      visibilityState: 'visible'
    },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['tur-core.js', 'tur-map.js', 'tur-scores.js', 'tur-zones.js']) {
    vm.runInContext(sources[f], ctx, { filename: f });
  }
  return { ctx, getOrMakeEl };
}

function stripStringsAndComments(code) {
  let out = '';
  let i = 0;
  const n = code.length;
  const stack = [];
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];
    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') { out += ' '; i++; }
      continue;
    }
    if (ch === '/' && next === '*') {
      out += '  '; i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) {
        out += code[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) { out += '  '; i += 2; }
      continue;
    }
    if (ch === "'" || ch === '"') {
      const q = ch;
      out += ' '; i++;
      while (i < n && code[i] !== q) {
        if (code[i] === '\\' && i + 1 < n) { out += '  '; i += 2; continue; }
        out += code[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) { out += ' '; i++; }
      continue;
    }
    if (ch === '`') {
      out += ' '; i++;
      while (i < n && code[i] !== '`') {
        if (code[i] === '\\' && i + 1 < n) { out += '  '; i += 2; continue; }
        if (code[i] === '$' && code[i + 1] === '{') {
          out += '  '; i += 2;
          stack.push(1);
          break;
        }
        out += code[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (code[i] === '`') { out += ' '; i++; }
      continue;
    }
    if (stack.length > 0) {
      if (ch === '{') { stack[stack.length - 1]++; out += ch; i++; continue; }
      if (ch === '}') {
        stack[stack.length - 1]--;
        if (stack[stack.length - 1] === 0) {
          stack.pop();
          out += ' '; i++;
          while (i < n && code[i] !== '`') {
            if (code[i] === '\\' && i + 1 < n) { out += '  '; i += 2; continue; }
            if (code[i] === '$' && code[i + 1] === '{') {
              out += '  '; i += 2;
              stack.push(1);
              break;
            }
            out += code[i] === '\n' ? '\n' : ' ';
            i++;
          }
          if (code[i] === '`') { out += ' '; i++; }
          continue;
        }
        out += ch; i++; continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}

// ============================================================================
// Gate 1: Syntax Check
// ============================================================================
runGate('Gate 1: 全專案 JS / SW / Code.gs 語法驗證', () => {
  for (const f of JS_FILES) new Function(sources[f]);
  new Function(swSrc);
  new Function(codeGs);
});

// ============================================================================
// Gate 2: Version Sync & Bundle Hygiene
// ============================================================================
runGate('Gate 2: 版本號同步、tur-logo 延遲載入與 sw.js 瘦身檢查', () => {
  const mVer = sources['tur-core.js'].match(/const APP_VERSION = '([^']+)';/);
  const mTag = sources['tur-core.js'].match(/const APP_ASSET_TAG = '([^']+)';/);
  assert.ok(mVer && mTag, 'tur-core.js must declare APP_VERSION and APP_ASSET_TAG');
  const tag = mTag[1];
  assert.ok(indexHtml.includes(`js/tur-core.js?v=${tag}`), `index.html tur-core tag must match ${tag}`);
  assert.ok(indexHtml.includes(`js/tur-scores.js?v=${tag}`), `index.html tur-scores tag must match ${tag}`);
  assert.ok(indexHtml.includes(`js/tur-app.js?v=${tag}`), `index.html tur-app tag must match ${tag}`);
  assert.ok(!indexHtml.includes('src="js/tur-logo.js'), 'index.html should NOT synchronously load 350KB tur-logo.js');
  assert.ok(swSrc.includes(`tur-run-manager-v${tag}`), `sw.js CACHE_NAME must match v${tag}`);
  assert.ok(!swSrc.includes('tur_v8_0_2.html'), 'sw.js must not precache legacy tur_v8_0_2.html');
});

// ============================================================================
// Gate 3: Cross-Module API Contract
// ============================================================================
const { ctx, getOrMakeEl } = createBrowserSandbox();
runGate('Gate 3: 跨模組 API 匯出契約檢查（TurCore / TurMap / TurScores / TurZones / AppBridge）', () => {
  const exportsMap = {
    C: new Set(Object.keys(ctx.TurCore || {})),
    TurMap: new Set(Object.keys(ctx.TurMap || {})),
    TurScores: new Set(Object.keys(ctx.TurScores || {})),
    TurZones: new Set(Object.keys(ctx.TurZones || {}))
  };
  const mBridge = sources['tur-app.js'].match(/const AppBridge = \{([\s\S]*?)\n  \};/);
  assert.ok(mBridge, 'tur-app.js must define AppBridge');
  const bridgeKeys = new Set(
    mBridge[1].split(/[,\n]/).map((s) => s.trim().split(/[:(]/)[0].trim()).filter(Boolean)
  );

  for (const f of JS_FILES) {
    const clean = stripStringsAndComments(sources[f]);
    for (const [alias, set] of Object.entries(exportsMap)) {
      const re = new RegExp(`\\b${alias}\\.([A-Za-z_$][A-Za-z0-9_$]*)\\b`, 'g');
      let m;
      while ((m = re.exec(clean)) !== null) {
        assert.ok(set.has(m[1]), `[${f}] calls unexported ${alias}.${m[1]}`);
      }
    }
    if (f !== 'tur-app.js' && f !== 'tur-core.js') {
      const reApp = /\bApp\.([A-Za-z_$][A-Za-z0-9_$]*)\b/g;
      let m;
      while ((m = reApp.exec(clean)) !== null) {
        assert.ok(bridgeKeys.has(m[1]), `[${f}] calls missing App.${m[1]} not in AppBridge`);
      }
    }
  }
});

// ============================================================================
// Gate 4: Frontend <-> Code.gs Action Alignment + Auth Policy Tests
// ============================================================================
runGate('Gate 4: 前後端 Action 對齊 ＋ Code.gs 寫入權限 Token 政策測試', () => {
  const feActions = new Set();
  const allFe = Object.values(sources).join('\n');
  for (const m of allFe.matchAll(/enqueueSync\s*\(\s*['"]([A-Za-z0-9_]+)['"]/g)) feActions.add(m[1]);
  for (const m of allFe.matchAll(/action\s*:\s*['"]([A-Za-z0-9_]+)['"]/g)) feActions.add(m[1]);

  const gsActions = new Set();
  for (const m of codeGs.matchAll(/(?:action\s*===?\s*['"]([A-Za-z0-9_]+)['"]|case\s+['"]([A-Za-z0-9_]+)['"]\s*:)/g)) {
    gsActions.add(m[1] || m[2]);
  }
  const allowedBatchedOnly = new Set(['addTimingLog']); // 專門在 syncPushNow 批次歸併為 batchUploadLogs
  const missing = [...feActions].filter((a) => !gsActions.has(a) && !allowedBatchedOnly.has(a));
  assert.deepStrictEqual(missing, [], `Frontend actions missing in Code.gs: ${missing.join(', ')}`);

  // 驗證 Code.gs checkPostActionAuth_ 權限分級規則
  const gsCtx = {
    Date, Math, JSON, Number, String, Boolean, Array, Object, RegExp, Error,
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'TEST_SECRET_0123456789ABCDEF_LONG_KEY', setProperty() {} }) },
    Utilities: {
      Charset: { UTF_8: 'UTF-8' },
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      getUuid: () => '00001111-2222-3333-4444-555566667777',
      base64EncodeWebSafe: (s) => Buffer.from(s, 'utf8').toString('base64url'),
      base64DecodeWebSafe: (s) => Buffer.from(s, 'base64url'),
      newBlob: (buf) => ({ getDataAsString: () => buf.toString('utf8') }),
      computeHmacSha256Signature: (body, secret) => {
        const crypto = require('crypto');
        return [...crypto.createHmac('sha256', secret).update(body).digest()];
      }
    }
  };
  vm.createContext(gsCtx);
  vm.runInContext(codeGs, gsCtx, { filename: 'Code.gs' });
  gsCtx.readSheetAsObjects = () => [
    { username: 'admin', role: 'super_admin' },
    { username: 'op001', role: 'operator' }
  ];

  const superToken = gsCtx.signAuthToken_({ u: 'admin', r: 'super_admin', exp: Date.now() + 60000 });
  const orgToken = gsCtx.signAuthToken_({ u: 'org1', r: 'organizer', exp: Date.now() + 60000 });
  const opToken = gsCtx.signAuthToken_({ u: 'op001', r: 'operator', exp: Date.now() + 60000 });

  // 未登入阻擋高危管理 API
  assert.strictEqual(gsCtx.checkPostActionAuth_('resetCleanPlatform', {}).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('resetCleanPlatform', {}).code, 'AUTH_REQUIRED');
  assert.strictEqual(gsCtx.checkPostActionAuth_('deleteEvent', { eventId: 'EV1' }).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('saveUser', { user: { username: 'hacker', role: 'super_admin' } }).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('updateParticipant', { participantId: 'P1', payStatus: 'PAID' }).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('batchUploadLogs', { timingLogs: [{ stationCode: 'FINISH', operator: 'fake' }] }).ok, false);

  // 未登入允許公開與自助最小權限
  assert.strictEqual(gsCtx.checkPostActionAuth_('registerRunner', {}).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('saveMember', {}).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('reportRunnerDnf', {}).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('updateParticipant', { participantId: 'P1', chipUid: 'U1', checkinStatus: 'checked_in' }).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('batchUploadLogs', { timingLogs: [{ stationCode: 'CHECKIN', operator: 'self_service' }] }).ok, true);

  // 承辦人權限邊界
  assert.strictEqual(gsCtx.checkPostActionAuth_('saveEvent', { authToken: orgToken }).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('saveUser', { authToken: orgToken, user: { username: 'op002', role: 'operator' } }).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('saveUser', { authToken: orgToken, user: { username: 'x', role: 'super_admin' } }).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('resetCleanPlatform', { authToken: orgToken }).ok, false);

  // 作業員權限邊界
  assert.strictEqual(gsCtx.checkPostActionAuth_('batchUploadLogs', { authToken: opToken, timingLogs: [{ stationCode: 'FINISH', operator: 'op001' }] }).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('deleteEvent', { authToken: opToken }).ok, false);

  // 站點密碼登入與單場還原權限驗證
  assert.strictEqual(gsCtx.checkPostActionAuth_('stationLogin', {}).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('restoreSingleEvent', {}).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('restoreSingleEvent', { authToken: orgToken }).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('restoreSingleEvent', { authToken: opToken }).ok, false);

  // 最高管理員全權
  assert.strictEqual(gsCtx.checkPostActionAuth_('resetCleanPlatform', { authToken: superToken }).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('saveUser', { authToken: superToken, user: { username: 'org2', role: 'organizer' } }).ok, true);
});

// ============================================================================
// Gate 5: Unbound Local Variable Static Scan
// ============================================================================
runGate('Gate 5: 函式未宣告區域變數靜態掃描（防範 data/ev/App 漏傳回歸）', () => {
  const SUSPECT = ['data', 'ev', 'App', 'evCats', 'evSts', 'scopedData', 'State'];
  const bad = [];
  for (const f of JS_FILES) {
    const lines = stripStringsAndComments(sources[f]).split('\n');
    const modDeclared = new Set();
    lines.forEach((ln) => {
      const m = ln.match(/^  (?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
      if (m) modDeclared.add(m[1]);
      const mf = ln.match(/^  (?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
      if (mf) modDeclared.add(mf[1]);
    });
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^  (?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(([^)]*)\)\s*\{/);
      if (!m) continue;
      const fnName = m[1];
      const paramsStr = m[2];
      let depth = 0;
      let end = i;
      for (let j = i; j < lines.length; j++) {
        for (const c of lines[j]) {
          if (c === '{') depth++;
          else if (c === '}') depth--;
        }
        if (depth === 0) { end = j; break; }
      }
      const fnBody = lines.slice(i, end + 1).join('\n');
      for (const v of SUSPECT) {
        if (modDeclared.has(v)) continue;
        const useRe = new RegExp(`(?<![A-Za-z0-9_$.])\\b${v}\\b(?!\\s*:)`, 'g');
        if (!useRe.test(fnBody)) continue;
        const inParams = new RegExp(`\\b${v}\\b`).test(paramsStr);
        const declInBody =
          new RegExp(`\\b(?:const|let|var|function)\\s+(?:\\{[^}]*)?\\b${v}\\b`).test(fnBody) ||
          new RegExp(`\\(\\s*[^)]*\\b${v}\\b[^)]*\\)\\s*=>`).test(fnBody) ||
          new RegExp(`\\b${v}\\s*=>`).test(fnBody) ||
          new RegExp(`catch\\s*\\(\\s*${v}\\s*\\)`).test(fnBody) ||
          new RegExp(`\\b(?:const|let|var)\\s*\\[[^\\]]*\\b${v}\\b`).test(fnBody);
        if (!inParams && !declInBody) {
          bad.push(`${f}:${fnName}(L${i + 1}) -> ${v}`);
        }
      }
    }
  }
  assert.deepStrictEqual(bad, [], `Unbound local variables detected: ${bad.join('; ')}`);
});

// ============================================================================
// Gate 6: Core Business Logic + Live Scores & Live Map UI Smoke Tests
// ============================================================================
runGate('Gate 6: 核心業務演算法（分組站點/地圖/自動配帳）與即時成績全子頁冒煙測試', () => {
  const C = ctx.TurCore;
  const M = ctx.TurMap;
  const Scores = ctx.TurScores;

  // 6.1 自動建立站點作業員帳號（預設 1234）
  const autoOp = C.buildAutoStationOperatorUser({
    event: { eventId: 'EV-T1', ownerUsername: 'org1' },
    station: { stationCode: 'CP1', name: '10K站' },
    users: [{ username: 'op001' }],
    fallbackOwner: 'org1'
  });
  assert.strictEqual(autoOp.username, 'op002');
  assert.strictEqual(autoOp.passwordHash, '1234');
  assert.strictEqual(autoOp.role, 'operator');

  // 6.1b 驗證 setAuthTokenProvider 匯出正常
  assert.strictEqual(typeof C.setAuthTokenProvider, 'function');
  C.setAuthTokenProvider(() => 'MOCK_TOKEN');
  C.setAuthTokenProvider(null);

  // 6.2 分組站點路線、漏站稽核、即時地圖多組分色路線
  const ev = {
    eventId: 'EV-T1',
    nameZh: '驗證整合賽事',
    raceType: 'distance',
    status: 'ready',
    eventDate: '2026-12-07',
    raceStart: '2026-12-07 06:00:00',
    formSchemaJson: JSON.stringify({ bibConfirmed: true, bibConfirmedAt: '2026-12-06 10:00:00' }),
    routeConfigJson: ''
  };
  const stations = [
    { stationId: 'S0', eventId: 'EV-T1', stationCode: 'CHECKIN', name: '報到', stationType: 'checkin', orderIndex: 0, distanceKm: 0 },
    { stationId: 'S1', eventId: 'EV-T1', stationCode: 'CP1', name: '10K站', stationType: 'cp', orderIndex: 1, distanceKm: 10 },
    { stationId: 'S2', eventId: 'EV-T1', stationCode: 'CP2', name: '50K站', stationType: 'cp', orderIndex: 2, distanceKm: 50 },
    { stationId: 'S3', eventId: 'EV-T1', stationCode: 'FINISH', name: '終點', stationType: 'finish', orderIndex: 99, distanceKm: 100 }
  ];
  const categories = [
    { catId: 'C100', eventId: 'EV-T1', name: '100K 超馬組', distanceKm: 100, timeLimitHours: 16, customRaceStart: '2026-12-07 05:00:00', stationRoute: 'CHECKIN,CP1,CP2,FINISH' },
    { catId: 'C21', eventId: 'EV-T1', name: '21K 半馬組', distanceKm: 21, timeLimitHours: 4, customRaceStart: '2026-12-07 07:00:00', stationRoute: 'CHECKIN,CP1,FINISH' }
  ];
  const participants = [
    { participantId: 'P1', eventId: 'EV-T1', catId: 'C100', bibNumber: 'A001', name: '漏站選手', gender: 'M', nationality: 'TWN', payStatus: 'PAID', checkedIn: true },
    { participantId: 'P2', eventId: 'EV-T1', catId: 'C21', bibNumber: 'B001', name: '半馬進行中', gender: 'F', nationality: 'TWN', payStatus: 'PAID', checkedIn: true }
  ];
  const timingLogs = [
    { logId: 'L1', eventId: 'EV-T1', stationCode: 'CP1', bibNumber: 'A001', sensedTime: '2026-12-07 06:00:00', isValid: true },
    { logId: 'L2', eventId: 'EV-T1', stationCode: 'FINISH', bibNumber: 'A001', sensedTime: '2026-12-07 15:00:00', isValid: true },
    { logId: 'L3', eventId: 'EV-T1', stationCode: 'CP1', bibNumber: 'B001', sensedTime: '2026-12-07 08:00:00', isValid: true }
  ];

  const lb = C.computeLeaderboard({ event: ev, categories, stations, participants, timingLogs });
  assert.deepStrictEqual(Array.from(lb.find((r) => r.participant.bibNumber === 'A001').missingStations), ['CP2']);

  const masterPts = M.Geo.getDemoRoutePoints('distance');
  ev.routeConfigJson = JSON.stringify(M.Geo.buildEventRouteConfig(masterPts, {
    color: '#0284c7',
    categoryRoutes: { C21: M.Geo.buildCategoryRouteEntry(masterPts.slice(0, 7), { color: '#10b981' }) }
  }));
  const map21 = M.computeLiveMapModel({
    event: ev, categories, stations, participants, timingLogs,
    focusCatId: 'C21', nowMs: C.parseDateTime('2026-12-07 08:30:00').getTime()
  });
  assert.deepStrictEqual(Array.from(map21.visibleStations.map((s) => s.stationCode)), ['START', 'CP1', 'FINISH']);
  assert.strictEqual(map21.runners.find((r) => r.bib === 'B001').nextStationCode, 'FINISH');

  // 6.3 即時成績四子頁（分組進度 / 站點通過 / 成績排名 / 即時地圖）＋ 歷年 ／ 八百壯士冒煙測試
  const App = {
    State: {
      scoreSubTab: 'live', events: [ev], categories, stations, participants, timingLogs,
      historyResults: [], globalConfig: [], syncMode: 'local', gasUrl: '', currentUser: null
    },
    getMapSettings: () => ({ enableLiveMap: true, mapProvider: 'osm', googleMapsApiKey: '' }),
    toast() {},
    switchView(v) { if (v === 'scores') Scores.renderScoresView(App); }
  };
  Scores.openLiveForEvent(App, 'EV-T1', 'groups');
  const grpHtml = getOrMakeEl('scLiveSubBody').innerHTML;
  assert.ok(grpHtml.includes('人數') && grpHtml.includes('報到') && grpHtml.includes('報到率'));
  assert.ok(!grpHtml.includes('12-07 05:00'), '各組別即時進度明細不應再顯示起訖時間');
  assert.ok(!grpHtml.includes('性別分佈'), '各組別即時進度明細不應再顯示性別分佈');
  Scores.openLiveForEvent(App, 'EV-T1', 'stations');
  assert.ok(getOrMakeEl('scLiveSubBody').innerHTML.includes('本組各站點通過人數'));
  Scores.openLiveForEvent(App, 'EV-T1', 'ranking');
  assert.ok(getOrMakeEl('scLiveSubBody').innerHTML.includes('scRankBody'));
  Scores.openLiveMap('EV-T1');
  App.State.scoreSubTab = 'live';
  Scores.renderScoresView(App);
  assert.ok(getOrMakeEl('scLiveSubBody').innerHTML.includes('data-lm-cat-pills'));
  assert.ok(getOrMakeEl('scLiveSubBody').innerHTML.includes('賽道即時動態追蹤'));
  App.State.scoreSubTab = 'history';
  Scores.renderScoresView(App);
  App.State.scoreSubTab = 'warrior';
  Scores.renderScoresView(App);
});

console.log(`\n🎉 ALL ${results.length} VERIFICATION GATES PASSED!`);
process.exit(0);
