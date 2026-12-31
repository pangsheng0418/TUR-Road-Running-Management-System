/**
 * 跑管家｜全系統自動化回歸全檢腳本 (Zero-Dependency Node Runner)
 * 執行方式：node scripts/verify-system.cjs
 *
 * 十大驗證關卡：
 *  1. 全專案 JS、SW、PAYUNi Serverless 與 Code.gs 語法檢查
 *  2. 版本號同步、tur-logo/tur-zones 延遲載入與 sw.js 瘦身防誤快取體檢
 *  3. 跨模組匯出契約檢查（TurCore / TurMap / TurScores / TurZones / AppBridge）
 *  4. 前後端 Action 100% 對齊 ＋ Code.gs 寫入權限 Token 政策測試
 *  5. 函式未宣告區域變數靜態掃描（防範 data/ev/App 漏傳回歸）
 *  6. 核心業務邏輯與即時成績／即時地圖 UI 冒煙測試
 *  7. 資安與 IDOR 回歸測試（payuniConfirm 密鑰、禁 1234、publicLookup 去密碼、跨承辦人隔離）
 *  8. PAYUNi 金流 AES-256-GCM 加解密、驗簽、20 碼防截斷與 Webhook 狀態機測試
 *  9. 進階靜態防錯掃描（作用域 ReferenceError、地圖卸載/Tooltip XSS、雙重 Checkbox 防護）
 * 10. 賽道計時邊界與離線同步測試（距離賽 OTL、並列名次、跨夜排序、NFC 併發佇列與防覆蓋）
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
runGate('Gate 1: 全專案 JS / SW / Code.gs / Serverless 金流 API 語法驗證', () => {
  const { execFileSync } = require('child_process');
  for (const f of JS_FILES) new Function(sources[f]);
  new Function(swSrc);
  new Function(codeGs);
  for (const esmRel of ['api/payuni-checkout.js', 'api/payuni-webhook.js', 'lib/payuni.js']) {
    const abs = path.join(ROOT, esmRel);
    if (fs.existsSync(abs)) execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe' });
  }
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
  assert.ok(!indexHtml.includes('src="js/tur-scores.js'), 'index.html should NOT synchronously load 138KB tur-scores.js');
  assert.ok(indexHtml.includes(`js/tur-app.js?v=${tag}`), `index.html tur-app tag must match ${tag}`);
  assert.ok(!indexHtml.includes('src="js/tur-logo.js'), 'index.html should NOT synchronously load 350KB tur-logo.js');
  assert.ok(!indexHtml.includes('cdn.tailwindcss.com'), 'index.html should use offline compiled tailwind.min.css instead of Play CDN');
  assert.ok(indexHtml.includes(`assets/tailwind.min.css?v=${tag}`), `index.html tailwind.min.css tag must match ${tag}`);
  assert.ok(!indexHtml.includes('user-scalable=no'), 'index.html viewport should allow pinch-to-zoom for accessibility');
  assert.ok(swSrc.includes(`tur-run-manager-v${tag}`), `sw.js CACHE_NAME must match v${tag}`);
  assert.ok(swSrc.includes(`assets/tailwind.min.css?v=${tag}`), 'sw.js must precache offline tailwind.min.css');
  assert.ok(!swSrc.includes('tur_v8_0_2.html'), 'sw.js must not precache legacy tur_v8_0_2.html');
  assert.ok(!swSrc.includes('tur-logo.js'), 'sw.js must not precache lazy-loaded 350KB tur-logo.js');
  assert.ok(!swSrc.includes('tur-scores.js'), 'sw.js must not precache lazy-loaded tur-scores.js');
  assert.ok(!swSrc.includes('tur-zones.js'), 'sw.js must not precache lazy-loaded 711KB tur-zones.js');
  assert.ok(swSrc.includes("url.pathname.startsWith('/api/')"), 'sw.js must bypass same-origin /api/ endpoints');
  assert.ok(swSrc.includes('Promise.allSettled'), 'sw.js must use resilient Promise.allSettled precaching');
  assert.ok(!sources['tur-app.js'].includes('./tur_v8_0_2.html'), 'tur-app.js must not link to archived tur_v8_0_2.html');
  assert.ok(sources['tur-core.js'].includes('const APP_CHANGELOG = ['), 'tur-core.js must declare APP_CHANGELOG');
  assert.ok(indexHtml.includes('id="versionChangelogModal"'), 'index.html must include versionChangelogModal container');
  const vercelJsonPath = path.join(ROOT, 'vercel.json');
  assert.ok(fs.existsSync(vercelJsonPath), 'vercel.json must exist to block sensitive files on Git deployments');
  const vercelCfg = JSON.parse(fs.readFileSync(vercelJsonPath, 'utf8'));
  assert.ok(Array.isArray(vercelCfg.routes) && vercelCfg.routes.some((r) => r.status === 404 && String(r.src || '').includes('manual-admin')), 'vercel.json must block Code.gs and manual-admin.html with 404');
  assert.ok(vercelCfg.routes.some((r) => r.handle === 'filesystem'), 'vercel.json must preserve filesystem routing for /api and static assets');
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
    Session: { getScriptTimeZone: () => 'Asia/Taipei' },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    Utilities: {
      formatDate: (d) => new Date(d).toISOString().replace('T', ' ').slice(0, 19),
      sleep() {},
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

  // 未登入允許公開動作，但自助報到寫入強制要求已驗簽 selfToken（杜絕無憑證竄改）
  assert.strictEqual(gsCtx.checkPostActionAuth_('registerRunner', {}).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('saveMember', {}).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('reportRunnerDnf', {}).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('updateParticipant', { participantId: 'P1', chipUid: 'U1', checkinStatus: 'checked_in' }).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('batchUploadLogs', { timingLogs: [{ eventId: 'EV1', bibNumber: 'A001', stationCode: 'CHECKIN', operator: 'self_service' }] }).ok, false);

  const selfToken = gsCtx.signAuthToken_({ u: 'P1', r: 'self_runner', e: 'EV1', b: 'A001', exp: Date.now() + 60000 });
  assert.strictEqual(gsCtx.checkPostActionAuth_('updateParticipant', { selfToken, participantId: 'P1', chipUid: 'U1', checkinStatus: 'checked_in' }).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('updateParticipant', { selfToken, participantId: 'P2', chipUid: 'U2', checkinStatus: 'checked_in' }).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('batchUploadLogs', { selfToken, timingLogs: [{ eventId: 'EV1', bibNumber: 'A001', stationCode: 'CHECKIN', operator: 'self_service' }] }).ok, true);
  assert.strictEqual(gsCtx.checkPostActionAuth_('batchUploadLogs', { selfToken, timingLogs: [{ eventId: 'EV1', bibNumber: 'B999', stationCode: 'CHECKIN', operator: 'self_service' }] }).ok, false);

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
  assert.ok(grpHtml.includes('報到') && grpHtml.includes('棄賽') && grpHtml.includes('完賽率'));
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

// ============================================================================
// Gate 7: Security & IDOR Regression Suite (Code.gs)
// ============================================================================
runGate('Gate 7: 資安與 IDOR 權限隔離回歸測試（金流防偽／禁 1234／公開去密碼／防越權）', () => {
  const crypto = require('crypto');
  const gsCtx = {
    Date, Math, JSON, Number, String, Boolean, Array, Object, RegExp, Error, console,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k === 'INTERNAL_API_SECRET' ? 'INT_SEC_TEST_999999999999' : 'TEST_SECRET_0123456789ABCDEF_LONG_KEY'),
        setProperty() {}
      })
    },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, getAll: () => ({}), putAll() {}, remove() {}, removeAll() {} }) },
    Session: { getScriptTimeZone: () => 'Asia/Taipei' },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    Utilities: {
      formatDate: (d) => new Date(d).toISOString().replace('T', ' ').slice(0, 19),
      sleep() {},
      Charset: { UTF_8: 'UTF-8' },
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      getUuid: () => '00001111-2222-3333-4444-555566667777',
      base64EncodeWebSafe: (s) => Buffer.from(typeof s === 'string' ? s : Buffer.from(s)).toString('base64url'),
      base64DecodeWebSafe: (s) => [...Buffer.from(s, 'base64url')],
      newBlob: (buf) => ({ getDataAsString: () => Buffer.from(buf).toString('utf8') }),
      computeHmacSha256Signature: (body, secret) => [...crypto.createHmac('sha256', secret).update(body).digest()].map((b) => (b > 127 ? b - 256 : b)),
      computeDigest: (alg, str) => [...crypto.createHash('sha256').update(String(str)).digest()].map((b) => (b > 127 ? b - 256 : b))
    }
  };
  vm.createContext(gsCtx);
  vm.runInContext(codeGs, gsCtx, { filename: 'Code.gs' });

  // 7.1 payuniConfirm 強制需要 INTERNAL_API_SECRET
  assert.strictEqual(gsCtx.checkPostActionAuth_('payuniConfirm', { merTradeNo: 'PU1', payStatus: 'PAID' }).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('payuniConfirm', { internalSecret: 'INT_SEC_TEST_999999999999', merTradeNo: 'PU1' }).ok, true);

  // 7.2 getPayuniSecret 不可暴露於 doGet
  const doGetMatch = codeGs.match(/function doGet\s*\([^)]*\)\s*\{[\s\S]*?\n\}/);
  assert.ok(doGetMatch && !doGetMatch[0].includes('getPayuniSecret'), 'doGet must NOT expose getPayuniSecret');

  // 7.3 stationLogin 徹底禁止 1234 萬用後門（含 WRITER 虛擬站與無設密碼站）
  gsCtx.readSheetAsObjects = (sheetName) => {
    if (sheetName === 'Events') return [{ eventId: 'EV1', nameZh: '測試賽', ownerUsername: 'orgA' }];
    if (sheetName === 'Stations') return [
      { stationId: 'S1', eventId: 'EV1', stationCode: 'CHECKIN', name: '報到', passcode: 'STRONG_PASS_888' },
      { stationId: 'S2', eventId: 'EV1', stationCode: 'CP1', name: '10K', passcode: '' }
    ];
    if (sheetName === 'Users') return [
      { username: 'superadmin', role: 'super_admin', enabled: 1, passwordHash: 'Tur@2026' },
      { username: 'orgA', role: 'organizer', enabled: 1, passwordHash: 'OrgA@123' },
      { username: 'orgB', role: 'organizer', enabled: 1, passwordHash: 'OrgB@123' }
    ];
    if (sheetName === 'Participants') return [
      { participantId: 'P1', eventId: 'EV1', catId: 'C1', bibNumber: 'A001', name: '王小明', idCard: 'A123456789', payStatus: 'PAID' }
    ];
    return [];
  };
  assert.strictEqual(gsCtx.handleStationLogin({ eventId: 'EV1', stationCode: 'WRITER', password: '1234' }).ok, false);
  assert.strictEqual(gsCtx.handleStationLogin({ eventId: 'EV1', stationCode: 'CP1', password: '1234' }).ok, false);
  assert.strictEqual(gsCtx.handleStationLogin({ eventId: 'EV1', stationCode: 'WRITER', password: 'STRONG_PASS_888' }).ok, true);

  // 7.4 publicLookup 必濾除站點密碼 passcode 且絕不回傳無加鹽 idCardHash
  const pubRes = gsCtx.handlePublicLookup('EV1', '');
  assert.strictEqual(pubRes.ok, true);
  assert.strictEqual(pubRes.data.stations[0].passcode, '');
  assert.strictEqual(pubRes.data.stations[0].hasPasscode, true);
  assert.strictEqual(pubRes.data.participants[0].idCardHash, undefined);

  // 7.5 承辦人越權阻擋：不可覆寫 superadmin、不可偽造 operatorRole 刪他人活動
  const orgBToken = gsCtx.signAuthToken_({ u: 'orgB', r: 'organizer', exp: Date.now() + 60000 });
  const orgBCtx = gsCtx.verifyAuthToken_(orgBToken);
  assert.strictEqual(gsCtx.checkPostActionAuth_('saveUser', { authToken: orgBToken, user: { username: 'superadmin', role: 'operator' } }).ok, false);
  assert.strictEqual(gsCtx.handleDeleteEvent({ eventId: 'EV1', operatorRole: 'super_admin', forceDelete: true }, orgBCtx).ok, false);

  // 7.6 公開選手清單不可外洩 chipUid，且僅憑 chipUid 查詢 verifySelfRunner 絕不回傳明文身分證／手機
  const pubPart = gsCtx.sanitizePublicParticipant_({ participantId: 'P1', eventId: 'EV1', name: '王小明', chipUid: 'AA:BB:CC:DD', idCard: 'A123456789' });
  assert.strictEqual(pubPart.chipUid, '');
  assert.strictEqual(pubPart.hasChip, true);
  gsCtx.readSheetAsObjects = (sheetName) => {
    if (sheetName === 'Events') return [
      { eventId: 'EV1', nameZh: '測試賽A', ownerUsername: 'orgA' },
      { eventId: 'EV2', nameZh: '測試賽B', ownerUsername: 'orgB' }
    ];
    if (sheetName === 'Participants') return [
      { participantId: 'P1', eventId: 'EV1', catId: 'C1', bibNumber: 'A001', name: '王小明', idCard: 'A123456789', phone: '0912345678', email: 'a@b.c', chipUid: 'AA:BB:CC:DD', payStatus: 'PAID' }
    ];
    if (sheetName === 'Members') return [
      { memberId: 'M1', idCard: 'A123456789', email: 'runner@example.com', name: '王小明', passwordHash: 'old' }
    ];
    if (sheetName === 'GlobalConfig') return [];
    return [];
  };
  const chipOnlyRes = gsCtx.handleVerifySelfRunner({ eventId: 'EV1', chipUid: 'AA:BB:CC:DD' });
  assert.strictEqual(chipOnlyRes.ok, true);
  assert.strictEqual(chipOnlyRes.participant.idCard, undefined, 'chipUid-only verifySelfRunner must NOT leak plaintext idCard');
  assert.strictEqual(chipOnlyRes.participant.phone, undefined, 'chipUid-only verifySelfRunner must NOT leak phone');
  assert.strictEqual(chipOnlyRes.selfToken, undefined, 'chipUid-only verifySelfRunner must NOT issue selfToken');

  const idVerifiedRes = gsCtx.handleVerifySelfRunner({ eventId: 'EV1', idCard: 'A123456789', name: '王小明', requireName: true });
  assert.strictEqual(idVerifiedRes.ok, true);
  assert.ok(idVerifiedRes.selfToken && gsCtx.verifySelfRunnerToken_(idVerifiedRes.selfToken), 'idCard-verified verifySelfRunner must issue valid selfToken');

  // 7.7 跨活動既有列 IDOR 阻擋（orgB 不可借自己的 eventId 覆寫 orgA 的既有選手）
  assert.strictEqual(gsCtx.assertExistingRowOwnership_('Participants', 'participantId', { participantId: 'P1', eventId: 'EV2' }, orgBCtx).ok, false);

  // 7.8 忘記密碼不可因未宣告變數（wasReset）拋出 ReferenceError
  gsCtx.handleUpsertRow = () => ({ ok: true });
  gsCtx.sendTurMailSafe = () => true;
  const fpwRes = gsCtx.handleMemberForgotPassword({ idCard: 'A123456789', email: 'runner@example.com' });
  assert.strictEqual(fpwRes.ok, true);
  assert.strictEqual(fpwRes.wasReset, true);

  // 7.9 公開歷年紀錄 idCardHash 須經伺服器加鹽轉換，且同人保持一致性；並驗證 PropertiesService / HMAC 快取防 GAS 配額超限
  const rawHash = 'a'.repeat(64);
  let propHits = 0;
  let hmacHits = 0;
  const origGetScriptProps = gsCtx.PropertiesService.getScriptProperties;
  const origHmac = gsCtx.Utilities.computeHmacSha256Signature;
  gsCtx.PropertiesService.getScriptProperties = () => ({
    getProperty: (k) => { propHits++; return origGetScriptProps().getProperty(k); },
    setProperty() {}
  });
  gsCtx.Utilities.computeHmacSha256Signature = (body, secret) => {
    hmacHits++;
    return origHmac(body, secret);
  };
  const pubH1 = gsCtx.sanitizePublicHistoryRow_({ historyId: 'H1', idCardHash: rawHash });
  const pubH2 = gsCtx.sanitizePublicHistoryRow_({ historyId: 'H2', idCardHash: rawHash });
  for (let i = 0; i < 200; i++) {
    gsCtx.sanitizePublicHistoryRow_({ historyId: 'H_LOOP_' + i, idCardHash: rawHash });
  }
  gsCtx.PropertiesService.getScriptProperties = origGetScriptProps;
  gsCtx.Utilities.computeHmacSha256Signature = origHmac;
  assert.notStrictEqual(pubH1.idCardHash, rawHash, 'public HistoryResults must NOT expose raw unsalted idCardHash');
  assert.strictEqual(pubH1.idCardHash, pubH2.idCardHash, 'salted public idCardHash must be deterministic for grouping');
  assert.ok(propHits <= 1, `getAuthSecret_ must cache PropertiesService in memory (got ${propHits} hits)`);
  assert.strictEqual(hmacHits, 1, `opaquePublicIdHash_ must memoize identical hashes (got ${hmacHits} hits)`);

  // 7.10 rotatePayuniTradeNo 強制需要 INTERNAL_API_SECRET
  assert.strictEqual(gsCtx.checkPostActionAuth_('rotatePayuniTradeNo', { orderId: 'PU1' }).ok, false);
  assert.strictEqual(gsCtx.checkPostActionAuth_('rotatePayuniTradeNo', { internalSecret: 'INT_SEC_TEST_999999999999', orderId: 'PU1' }).ok, true);

  // 7.11 handleAdminBatchUpdateSheet：禁止讀寫 EventPayuniSecrets、Users 保留原密碼、GlobalConfig 禁止以 **** 遮罩覆蓋原值
  assert.strictEqual(gsCtx.handleAdminBatchUpdateSheet({ sheetName: 'EventPayuniSecrets', rows: [] }).ok, false);
  let writtenUsers = null;
  let writtenCfg = null;
  const makeMockSheet = (headers, onWrite) => ({
    getLastRow: () => 2,
    getLastColumn: () => headers.length,
    getRange: (r, c, nr) => ({
      getValues: () => [headers],
      clearContent() {},
      setValues(vals) { onWrite(vals); }
    })
  });
  gsCtx.ensureSheet = (name) => {
    if (name === 'Users') return makeMockSheet(['username', 'passwordHash', 'displayName', 'role', 'parentOrganizer', 'allowedEventId', 'allowedStation', 'enabled', 'email'], (v) => { writtenUsers = v; });
    if (name === 'GlobalConfig') return makeMockSheet(['configKey', 'configValue', 'description', 'updatedAt'], (v) => { writtenCfg = v; });
    return makeMockSheet(['id'], () => {});
  };
  gsCtx.readSheetAsObjects = (sheetName) => {
    if (sheetName === 'Users') return [{ username: 'superadmin', passwordHash: 'sh2$salt123$digest456', displayName: '管理員', role: 'super_admin', enabled: 1 }];
    if (sheetName === 'GlobalConfig') return [{ configKey: 'payuniHashKey', configValue: 'REAL_SECRET_VALUE_32_BYTES_12345', description: 'key' }];
    return [];
  };
  const uBatchRes = gsCtx.handleAdminBatchUpdateSheet({
    sheetName: 'Users',
    mode: 'replace',
    rows: [{ username: 'superadmin', passwordHash: '', displayName: '管理員新名稱', role: 'super_admin', enabled: 1 }]
  });
  assert.strictEqual(uBatchRes.ok, true);
  assert.strictEqual(writtenUsers[0][1], "'sh2$salt123$digest456", 'Users batch replace must preserve existing passwordHash when blank');
  const cBatchRes = gsCtx.handleAdminBatchUpdateSheet({
    sheetName: 'GlobalConfig',
    mode: 'replace',
    rows: [{ configKey: 'payuniHashKey', configValue: '****2345', description: 'key' }]
  });
  assert.strictEqual(cBatchRes.ok, true);
  assert.strictEqual(writtenCfg[0][1], "'REAL_SECRET_VALUE_32_BYTES_12345", 'GlobalConfig batch replace must NOT overwrite secret with **** mask');
});

// ============================================================================
// Gate 8: PAYUNi Crypto Roundtrip, Signature & Webhook State Machine
// ============================================================================
runGate('Gate 8: PAYUNi 金流加解密、驗簽、20 碼長度防呆與 Webhook 付款狀態機測試', () => {
  const payuniSrc = fs.readFileSync(path.join(ROOT, 'lib', 'payuni.js'), 'utf8');
  const webhookSrc = fs.readFileSync(path.join(ROOT, 'api', 'payuni-webhook.js'), 'utf8');
  const crypto = require('crypto');

  const cjsSrc = payuniSrc
    .replace(/import\s+crypto\s+from\s+['"]crypto['"];?/, '')
    .replace(/export\s+const\s+/g, 'const ')
    .replace(/export\s+async\s+function\s+/g, 'async function ')
    .replace(/export\s+function\s+/g, 'function ') +
    '\nmodule.exports = { encryptPayuni, decryptPayuni, createHashInfo, verifyPayuniSignature, buildPayuniUppPayload };';
  const mod = { exports: {} };
  const pCtx = { crypto, Buffer, URLSearchParams, Math, Date, Number, String, Boolean, Array, Object, Error, module: mod };
  vm.createContext(pCtx);
  vm.runInContext(cjsSrc, pCtx, { filename: 'lib/payuni.js' });
  const P = mod.exports;

  const testKey = '12345678901234567890123456789012';
  const testIv = '1234567890123456';
  const enc = P.encryptPayuni({ MerID: 'U12345', MerTradeNo: 'PU202612090001', TradeAmt: '1200' }, testKey, testIv);
  const hash = P.createHashInfo(enc, testKey, testIv);
  assert.strictEqual(P.verifyPayuniSignature(enc, hash, testKey, testIv), true);
  assert.strictEqual(P.verifyPayuniSignature(enc, '0'.repeat(64), testKey, testIv), false);
  const dec = P.decryptPayuni(enc, testKey, testIv);
  assert.strictEqual(dec.MerTradeNo, 'PU202612090001');
  assert.strictEqual(dec.TradeAmt, '1200');

  // 超過 20 碼訂單號必拒收，絕不靜默截斷
  assert.throws(() => P.buildPayuniUppPayload({
    merId: 'U12345', hashKey: testKey, hashIV: testIv,
    merTradeNo: 'TUR-1765240000000-123', tradeAmt: 1200
  }), /20-character/);

  // Webhook 必同時驗證 Status === 'SUCCESS' 與 TradeStatus === '1'，且傳送 internalSecret 與錯誤回 502
  assert.ok(webhookSrc.includes("String(tradeData.Status || '').toUpperCase() === 'SUCCESS' &&"), 'webhook must require BOTH Status===SUCCESS && TradeStatus===1');
  assert.ok(webhookSrc.includes('internalSecret,'), 'webhook must forward internalSecret to GAS payuniConfirm');
  assert.ok(webhookSrc.includes('res.status(502)'), 'webhook must return 502 when GAS confirmation fails');
});

// ============================================================================
// Gate 9: Advanced Static Regression Checks (Scope, Map Leaks, XSS, Recon CB)
// ============================================================================
runGate('Gate 9: 進階靜態防錯掃描（作用域 ReferenceError／地圖卸載／Tooltip XSS／雙重 Checkbox）', () => {
  assert.ok(/^  function invalidateZ1Cache\s*\(/m.test(sources['tur-zones.js']), 'invalidateZ1Cache must be module-scoped in tur-zones.js');

  const zLines = sources['tur-zones.js'].split('\n');
  const z2Start = zLines.findIndex((l) => /^  function renderZone2\b/.test(l));
  const z2End = zLines.findIndex((l, i) => i > z2Start && /^  function renderZone3\b/.test(l));
  assert.ok(z2Start >= 0 && z2End > z2Start, 'renderZone2 / renderZone3 must exist in tur-zones.js');
  const z2Body = stripStringsAndComments(zLines.slice(z2Start, z2End).join('\n'));
  assert.ok(!/\bevCats\b/.test(z2Body), 'renderZone2 must not reference undeclared evCats');

  assert.strictEqual(typeof ctx.TurMap.unmount, 'function');
  assert.strictEqual(typeof ctx.TurMap.unmountAll, 'function');
  const rawTooltips = [...sources['tur-map.js'].matchAll(/\.bindTooltip\(([^,)]+)/g)].map((m) => m[1].trim());
  assert.ok(rawTooltips.length > 0 && rawTooltips.every((arg) => arg.startsWith('C.escapeHtml(')), `Unescaped bindTooltip args: ${rawTooltips.join(', ')}`);

  assert.ok(sources['tur-zones.js'].includes('z1-cb-mobile') && sources['tur-zones.js'].includes('z1-cb-desktop'), 'renderZ1Recon must separate mobile/desktop checkboxes');
});

// ============================================================================
// Gate 10: Race Scoring Edge Cases, NFC Queue & Placeholder UID Guard
// ============================================================================
runGate('Gate 10: 賽道邊界演算法（距離賽 OTL／並列名次／跨夜排序／NFC 佇列與假 UID 防護）', () => {
  const C = ctx.TurCore;
  const ev = {
    eventId: 'EV-EDGE', nameZh: '跨夜百公里驗證賽', raceType: 'distance', status: 'finished',
    raceStart: '2026-12-07 22:00:00', isWarrior800: true
  };
  const cats = [{ catId: 'C100', eventId: 'EV-EDGE', name: '100K', distanceKm: 100, timeLimitHours: 10, isWarrior800: true }];
  const sts = [
    { stationId: 'S1', eventId: 'EV-EDGE', stationCode: 'CP1', name: '20K', stationType: 'cp', orderIndex: 1, distanceKm: 20 },
    { stationId: 'S2', eventId: 'EV-EDGE', stationCode: 'FINISH', name: '終點', stationType: 'finish', orderIndex: 99, distanceKm: 100 }
  ];
  const mk = (n, bib, name, gender = 'M') => ({ participantId: `P${n}`, eventId: 'EV-EDGE', catId: 'C100', bibNumber: bib, name, gender, payStatus: 'PAID', checkinStatus: 'checked_in' });
  const parts = [
    mk(1, 'A001', '並列冠軍甲'), mk(2, 'A002', '並列冠軍乙'), mk(3, 'A003', '第三名'),
    mk(4, 'A004', '逾時關門跑者', 'F'), mk(5, 'A005', '午夜前過站'), mk(6, 'A006', '午夜後過站')
  ];
  const logs = [
    { logId: 'L1', eventId: 'EV-EDGE', stationCode: 'FINISH', bibNumber: 'A001', sensedTime: '2026-12-08 06:00:00', isValid: true },
    { logId: 'L2', eventId: 'EV-EDGE', stationCode: 'FINISH', bibNumber: 'A002', sensedTime: '2026-12-08 06:00:00', isValid: true },
    { logId: 'L3', eventId: 'EV-EDGE', stationCode: 'FINISH', bibNumber: 'A003', sensedTime: '2026-12-08 06:30:00', isValid: true },
    { logId: 'L4', eventId: 'EV-EDGE', stationCode: 'FINISH', bibNumber: 'A004', sensedTime: '2026-12-08 10:00:00', isValid: true },
    { logId: 'L5', eventId: 'EV-EDGE', stationCode: 'CP1', bibNumber: 'A005', sensedTime: '2026-12-07 23:55:00', isValid: true },
    { logId: 'L6', eventId: 'EV-EDGE', stationCode: 'CP1', bibNumber: 'A006', sensedTime: '2026-12-08 00:10:00', isValid: true }
  ];

  const lb = C.computeLeaderboard({ event: ev, categories: cats, stations: sts, participants: parts, timingLogs: logs });
  const byBib = new Map(lb.map((r) => [r.participant.bibNumber, r]));

  assert.strictEqual(byBib.get('A001').overallRank, 1);
  assert.strictEqual(byBib.get('A002').overallRank, 1);
  assert.strictEqual(byBib.get('A003').overallRank, 3);

  const otlRow = byBib.get('A004');
  assert.strictEqual(otlRow.isOvertime, true);
  assert.strictEqual(otlRow.status, 'otl');
  assert.strictEqual(otlRow.overallRank, '-');
  assert.strictEqual(otlRow.isWarrior800, false);
  assert.strictEqual(C.isCertEligible(ev, otlRow).ok, false);

  const ana = C.computeEventProgressAnalytics({ event: ev, categories: cats, stations: sts, participants: parts, timingLogs: logs });
  const idxA005 = ana.runners.findIndex((r) => r.participant.bibNumber === 'A005');
  const idxA006 = ana.runners.findIndex((r) => r.participant.bibNumber === 'A006');
  assert.ok(idxA005 >= 0 && idxA006 > idxA005, `Midnight crossover order broken: A005@${idxA005} vs A006@${idxA006}`);

  assert.strictEqual(C.normalizeChipUid('SELF-NFC-ABC123'), '');
  assert.ok(sources['tur-core.js'].includes('this._readingQueue = []') && sources['tur-core.js'].includes('this.isBusy = true;'), 'TurNFC.startScanning must maintain FIFO queue and set isBusy=true');
});

// ============================================================================
// Gate 11: Recent Upgrades Regression (Timing Guard, DNF GPS Privacy, Collab Anti-Dup, Name Merge)
// ============================================================================
runGate('Gate 11: 近期核心升級回歸（順序時間防呆／DNF GPS 隔離／協作限開一團／歷年姓名合併）', () => {
  const C = ctx.TurCore;
  // 11.1 validateTimingSequence 硬性攔截早於鳴槍與時間倒流
  const ev = { eventId: 'EV-G11', raceType: 'distance', raceStart: '2026-12-13 06:00:00' };
  const cat = { catId: 'C1', eventId: 'EV-G11', name: '50K', stationRoute: ['CHECKIN', 'CP1', 'FINISH'] };
  const sts = [
    { stationCode: 'CHECKIN', name: '報到', stationType: 'checkin', orderIndex: 0 },
    { stationCode: 'CP1', name: '25K', stationType: 'cp', orderIndex: 1 },
    { stationCode: 'FINISH', name: '終點', stationType: 'finish', orderIndex: 99 }
  ];
  const p = { participantId: 'P1', eventId: 'EV-G11', catId: 'C1', bibNumber: '101', name: '測試跑者', checkinStatus: 'checked_in' };
  const earlyRes = C.validateTimingSequence({ event: ev, category: cat, stations: sts, participant: p, stationCode: 'CP1', sensedTime: '2026-12-13 05:50:00', timingLogs: [] });
  assert.strictEqual(earlyRes.ok, false, 'Sensed time before gun start must be blocked');
  const backRes = C.validateTimingSequence({
    event: ev, category: cat, stations: sts, participant: p, stationCode: 'FINISH', sensedTime: '2026-12-13 08:00:00',
    timingLogs: [{ eventId: 'EV-G11', bibNumber: '101', stationCode: 'CP1', sensedTime: '2026-12-13 08:30:00', isValid: true }]
  });
  assert.strictEqual(backRes.ok, false, 'Sensed time earlier than previous station must be blocked');

  // 11.2 DNF GPS 解析與公開端隱私隔離
  const gps = C.parseDnfCoords('22.728500,120.301200 (±15m)');
  assert.strictEqual(gps.valid, true);
  assert.strictEqual(gps.mapsUrl, 'https://www.google.com/maps/search/?api=1&query=22.728500%2C120.301200');
  assert.strictEqual(sources['tur-scores.js'].includes('dnfCoords'), false, 'tur-scores.js must never reference dnfCoords');

  // 11.3 歷年統計依姓名直接合併且不出現同名同姓疑慮
  const mergedRecs = [
    { name: '林大為', idCardHash: 'h1', gender: 'M' },
    { name: ' 林 大 為 ', idCardHash: '', gender: 'F' }
  ];
  C.assignUnifiedRunnerKeys(mergedRecs);
  assert.strictEqual(mergedRecs[0].runnerKey, mergedRecs[1].runnerKey);
  assert.strictEqual(mergedRecs[0].hasHomonymWarning, false);
  assert.strictEqual(mergedRecs[1].hasHomonymWarning, false);

  // 11.4 Code.gs 協作團報防重複開團與 sanitizePublicParticipant_ 剝除 dnfCoords
  const gsCtx = { Date, Math, JSON, Number, String, Boolean, Array, Object, RegExp, Error, console, Utilities: {}, Session: { getScriptTimeZone: () => 'Asia/Taipei' } };
  vm.createContext(gsCtx);
  vm.runInContext(codeGs, gsCtx, { filename: 'Code.gs' });
  const pubP = gsCtx.sanitizePublicParticipant_({
    participantId: 'P1', name: '王小明', dnfCoords: '22.728500,120.301200',
    customFieldsJson: JSON.stringify({ dnf: { dnfAt: '2026-12-13', dnfNote: '抽筋', dnfCoords: '22.7,120.3' } })
  });
  assert.strictEqual('dnfCoords' in pubP, false, 'sanitizePublicParticipant_ must strip top-level dnfCoords');
  assert.strictEqual('dnfCoords' in JSON.parse(pubP.customFieldsJson).dnf, false, 'sanitizePublicParticipant_ must strip customFieldsJson.dnf.dnfCoords');
  assert.ok(codeGs.includes("errorCode: 'DUPLICATE_LEADER_DRAFT'"), 'Code.gs must enforce DUPLICATE_LEADER_DRAFT');
});

// ============================================================================
// Gate 12: Downgrade Target Matching & Fallback Guard (Distance / Lap / Name Fallback)
// ============================================================================
runGate('Gate 12: 降組目標篩選與距離歸零名稱備援防呆（前端 TurCore + 後端 Code.gs）', () => {
  const C = ctx.TurCore;
  const distEv = { eventId: 'TUR-113733', raceType: 'distance' };
  const catsNormal = [
    { catId: 'C-61', eventId: 'TUR-113733', name: '61K組', distanceKm: 61, timeLimitHours: 10 },
    { catId: 'C-45', eventId: 'TUR-113733', name: '45K組', distanceKm: 45, timeLimitHours: 8 },
    { catId: 'C-45S', eventId: 'TUR-113733', name: '45K 菁英快跑組', distanceKm: 45, timeLimitHours: 6 }
  ];
  const from61 = C.getDowngradeTargetCategories(distEv, catsNormal[0], catsNormal);
  assert.deepStrictEqual(from61.map((c) => c.catId), ['C-45', 'C-45S'], '61K must downgrade to 45K categories');
  const from45 = C.getDowngradeTargetCategories(distEv, catsNormal[1], catsNormal);
  assert.deepStrictEqual(from45.map((c) => c.catId), ['C-45S'], '45K(8H) may downgrade to same-distance shorter-time 45K(6H) only');
  const from45S = C.getDowngradeTargetCategories(distEv, catsNormal[2], catsNormal);
  assert.deepStrictEqual(from45S, [], 'Lowest category must have no downgrade targets');

  // 模擬石桌馬原始異常：61K組 distanceKm 誤存為 0，但名稱含 61K
  const catsZeroDist = [
    { catId: 'C-61', eventId: ' TUR-113733 ', name: '61K組', distanceKm: 0, timeLimitHours: 10 },
    { catId: 'C-45', eventId: 'TUR-113733', name: '45K組', distanceKm: 45, timeLimitHours: 8 }
  ];
  assert.strictEqual(C.getEffectiveCategoryDistanceKm(catsZeroDist[0]), 61, 'Must parse 61 from 61K組 when distanceKm is 0');
  const fromZero61 = C.getDowngradeTargetCategories(distEv, catsZeroDist[0], catsZeroDist);
  assert.deepStrictEqual(fromZero61.map((c) => c.catId), ['C-45'], '61K組 with distanceKm=0 must still downgrade to 45K組 via name fallback');

  // 距離為 0 且名稱無公里數之組別不可誤列為降組目標
  const catsBroken = [
    { catId: 'C-100', eventId: 'TUR-113733', name: '超馬菁英組', distanceKm: 0, timeLimitHours: 16 },
    { catId: 'C-45', eventId: 'TUR-113733', name: '45K組', distanceKm: 45, timeLimitHours: 8 }
  ];
  assert.deepStrictEqual(C.getDowngradeTargetCategories(distEv, catsBroken[1], catsBroken), [], 'Zero-distance unnamed category must not appear as downgrade target');

  // 繞圈賽依限時降組，且 0H 不得誤判
  const lapEv = { eventId: 'TUR-LAP', raceType: 'lap_timed' };
  const lapCats = [
    { catId: 'L-12', eventId: 'TUR-LAP', name: '12小時組', distanceKm: 0, timeLimitHours: 12 },
    { catId: 'L-6', eventId: 'TUR-LAP', name: '6小時組', distanceKm: 0, timeLimitHours: 6 },
    { catId: 'L-0', eventId: 'TUR-LAP', name: '異常組', distanceKm: 0, timeLimitHours: 0 }
  ];
  assert.deepStrictEqual(C.getDowngradeTargetCategories(lapEv, lapCats[0], lapCats).map((c) => c.catId), ['L-6'], '12H lap must downgrade to 6H only, ignoring 0H');
  assert.deepStrictEqual(C.getDowngradeTargetCategories(lapEv, lapCats[1], lapCats), [], '6H lap must have no downgrade targets');

  // 驗證 Code.gs 後端 getEffectiveCategoryDistanceKmServer_ 與前端一致
  const gsCtx = { Date, Math, JSON, Number, String, Boolean, Array, Object, RegExp, Error, console, Utilities: {}, Session: { getScriptTimeZone: () => 'Asia/Taipei' } };
  vm.createContext(gsCtx);
  vm.runInContext(codeGs, gsCtx, { filename: 'Code.gs' });
  assert.strictEqual(gsCtx.getEffectiveCategoryDistanceKmServer_({ name: '61K組', distanceKm: 0 }), 61);
  assert.strictEqual(gsCtx.getEffectiveCategoryDistanceKmServer_({ name: '45公里組', distanceKm: '' }), 45);
  assert.strictEqual(gsCtx.getEffectiveCategoryDistanceKmServer_({ name: '經典組', distanceKm: '50km' }), 50);
  assert.strictEqual(gsCtx.getEffectiveCategoryDistanceKmServer_({ name: '未設距離組', distanceKm: 0 }), 0);
});

// ============================================================================
// Gate 13: Zone 5 Multi-Merchant PAYUNi Integration & Security Guards
// ============================================================================
runGate('Gate 13: 專區 5 多商戶金流連動、單場／全庫還原防假性開通、黑名單防呆與測試範本移除', () => {
  const C = ctx.TurCore;
  // 13.1 確認「全功能隔離測試範本中心」已徹底移除
  assert.strictEqual(typeof C.buildTestSuite6Stages, 'undefined', 'buildTestSuite6Stages must be removed from TurCore');
  assert.strictEqual(sources['tur-zones.js'].includes('btnZ5SeedTestSuite'), false, 'Zone 5 must not contain btnZ5SeedTestSuite');
  assert.strictEqual(sources['tur-zones.js'].includes('btnZ5ClearTestSuite'), false, 'Zone 5 must not contain btnZ5ClearTestSuite');

  // 13.2 專區 5 唯讀 Webhook 狀態卡、自動寄信開關與直通編輯 UI 移除檢查
  assert.ok(sources['tur-zones.js'].includes('id="z5PayuniNotifyUrlCode"'), 'Zone 5 must render read-only Notify URL status card');
  assert.ok(sources['tur-zones.js'].includes('id="z5AutoSendEmail"'), 'Zone 5 must provide standalone autoSendEmail toggle');
  assert.strictEqual(sources['tur-zones.js'].includes('btnZ5DirectBatchSave'), false, 'Zone 5 direct sheet editor UI must be removed');

  // 13.3 後端 Code.gs：不分大小寫攔截 EventPayuniSecrets、單場還原回傳 payuniKeyMissing、批次更新 Events 校驗金鑰
  const writtenMap = {};
  const gsCtx = { Date, Math, JSON, Number, String, Boolean, Array, Object, RegExp, Error, console, Utilities: {}, Session: { getScriptTimeZone: () => 'Asia/Taipei' } };
  vm.createContext(gsCtx);
  vm.runInContext(codeGs, gsCtx, { filename: 'Code.gs' });

  // 不分大小寫攔截 EventPayuniSecrets
  assert.strictEqual(gsCtx.handleAdminBatchUpdateSheet({ sheetName: 'EventPayuniSecrets', rows: [] }).ok, false);
  assert.strictEqual(gsCtx.handleAdminBatchUpdateSheet({ sheetName: 'eventpayunisecrets', rows: [] }).ok, false);
  assert.strictEqual(gsCtx.handleAdminBatchUpdateSheet({ sheetName: 'EVENTPAYUNISECRETS', rows: [] }).ok, false);

  // Stub sheet I/O for handleRestoreSingleEvent & handleAdminBatchUpdateSheet('Events')
  gsCtx.readSheetAsObjects = (sheetName) => {
    if (sheetName === 'Events') return [];
    if (sheetName === 'EventPayuniSecrets') return [{ eventId: 'EV-HAS-KEY', merId: 'U999', hashKey: '12345678901234567890123456789012', hashIv: '1234567890123456', mode: 'production' }];
    return [];
  };
  gsCtx.deleteRowsByFieldValue = () => 0;
  gsCtx.handleUpsertRow = (sheetName, kf, obj) => { writtenMap[sheetName] = obj; return { ok: true }; };
  gsCtx.handleBatchAppendRows = () => ({ ok: true });
  const sheetSchemas = vm.runInContext('SHEET_SCHEMAS', gsCtx);
  gsCtx.ensureSheet = (sheetName) => ({
    getLastRow: () => 1,
    getLastColumn: () => sheetSchemas[sheetName].length,
    getRange: (r, c, nr, nc) => ({
      getValues: () => [sheetSchemas[sheetName].slice(0, nc)],
      clearContent: () => {},
      setValues: (m) => { writtenMap[sheetName + '_matrix'] = m; }
    })
  });

  // 單場還原缺金鑰：強制 payuniConfigured=false + payuniKeyMissing=true
  const resMissing = gsCtx.handleRestoreSingleEvent({
    event: {
      eventId: 'EV-NO-KEY', ownerUsername: 'org1', nameZh: '測試缺金鑰賽事',
      formSchemaJson: JSON.stringify({ paymentMode: 'ONLINE_PAYUNi' }),
      payuniMerId: 'U12345678', payuniMode: 'production', payuniConfigured: true,
      payuniHashKey: 'SHOULD_BE_STRIPPED'
    },
    categories: [], stations: [], participants: [], timingLogs: []
  }, { u: 'admin', r: 'super_admin' });
  assert.strictEqual(resMissing.ok, true);
  assert.strictEqual(resMissing.payuniConfigured, false, 'Missing secret must reset payuniConfigured to false');
  assert.strictEqual(resMissing.payuniKeyMissing, true, 'Missing secret must return payuniKeyMissing=true');
  assert.strictEqual('payuniHashKey' in writtenMap.Events, false, 'Plaintext payuniHashKey must be stripped');

  // 單場還原有金鑰：維持 payuniConfigured=true + payuniKeyMissing=false
  const resOk = gsCtx.handleRestoreSingleEvent({
    event: {
      eventId: 'EV-HAS-KEY', ownerUsername: 'org1', nameZh: '測試有金鑰賽事',
      formSchemaJson: JSON.stringify({ paymentMode: 'ONLINE_PAYUNi' }),
      payuniMerId: 'U999', payuniMode: 'production', payuniConfigured: false
    },
    categories: [], stations: [], participants: [], timingLogs: []
  }, { u: 'admin', r: 'super_admin' });
  assert.strictEqual(resOk.ok, true);
  assert.strictEqual(resOk.payuniConfigured, true, 'Existing valid secret must keep payuniConfigured=true');
  assert.strictEqual(resOk.payuniKeyMissing, false, 'Existing valid secret must return payuniKeyMissing=false');

  // 全庫覆蓋推送 Events：自動校驗 EventPayuniSecrets 並回報缺少金鑰之活動
  const batchRes = gsCtx.handleAdminBatchUpdateSheet({
    sheetName: 'Events',
    mode: 'replace',
    rows: [
      { eventId: 'EV-HAS-KEY', nameZh: '有金鑰', ownerUsername: 'org1', formSchemaJson: JSON.stringify({ paymentMode: 'ONLINE_PAYUNi' }), payuniMerId: 'U999', payuniConfigured: true },
      { eventId: 'EV-NO-KEY', nameZh: '缺金鑰', ownerUsername: 'org2', formSchemaJson: JSON.stringify({ paymentMode: 'ONLINE_PAYUNi' }), payuniMerId: 'U888', payuniConfigured: true },
      { eventId: 'EV-ATM', nameZh: '銀行轉帳', ownerUsername: 'org3', formSchemaJson: JSON.stringify({ paymentMode: 'MANUAL_ATM' }), payuniConfigured: false }
    ]
  });
  assert.strictEqual(batchRes.ok, true);
  assert.strictEqual(Array.isArray(batchRes.payuniMissingEvents), true);
  assert.deepStrictEqual(Array.from(batchRes.payuniMissingEvents, (x) => x.eventId), ['EV-NO-KEY'], 'Batch Events update must flag only PAYUNi events missing secrets');
});

runGate('Gate 14: 完賽證書自訂底圖／自由拖曳渲染與恢復內建回歸測試', () => {
  const { ctx } = createBrowserSandbox();
  const C = ctx.TurCore;
  const noop = () => {};
  const gradStub = { addColorStop: noop };
  const fakeCtx2d = {
    save: noop, restore: noop, clearRect: noop, fillRect: noop, strokeRect: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, arc: noop,
    arcTo: noop, quadraticCurveTo: noop, bezierCurveTo: noop, rect: noop,
    fill: noop, stroke: noop, clip: noop, translate: noop, rotate: noop, scale: noop,
    setLineDash: noop, drawImage: noop, fillText: noop, strokeText: noop,
    measureText: (t) => ({ width: String(t || '').length * 14 }),
    createLinearGradient: () => gradStub,
    createRadialGradient: () => gradStub,
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'center',
    textBaseline: 'middle', globalAlpha: 1, shadowColor: '', shadowBlur: 0
  };
  const fakeCanvas = { width: 1600, height: 1131, getContext: () => fakeCtx2d };
  const sampleRow = {
    event: { eventId: 'EV-NUK-12H', nameZh: '高雄大學12小時超馬', raceType: 'lap_timed', raceStart: '2026-03-01 06:00:00', organizerZh: 'TUR 台灣超級跑者' },
    participant: { participantId: 'P001', name: '測試跑者', bibNumber: 'A001', gender: 'M', nationality: 'TWN' },
    category: { name: '12H 超馬組', distanceKm: 100 },
    overallRank: 1, catRank: 1, totalDistanceKm: 105.6, lapCount: 44, elapsedSec: 43120,
    finishTimeText: '11:58:40', chipTimeText: '11:58:35', gunTimeText: '11:58:40', avgPace: "6'48\"/km"
  };

  // 1. 自由拖曳模式不得拋出 TDZ ReferenceError (isFunCustom)
  const freeCfg = { ...C.defaultCertConfig(), useFreeLayout: true };
  const hitBoxesFree = C.renderCertificateCanvas(fakeCanvas, sampleRow, freeCfg, { certMode: 'official' });
  assert.strictEqual(Array.isArray(hitBoxesFree) && hitBoxesFree.length > 0, true, 'Free layout must render hitBoxes without ReferenceError');

  // 2. 自訂底圖＋棄賽鼓勵證書模式亦不得拋錯
  const fakeBgImg = { naturalWidth: 1600, naturalHeight: 1131, width: 1600, height: 1131 };
  const dnfRow = { ...sampleRow, status: 'dnf', participant: { ...sampleRow.participant, raceStatus: 'dnf' } };
  const hitBoxesCustom = C.renderCertificateCanvas(fakeCanvas, dnfRow, { ...C.defaultCertConfig(), customBgDataUrl: 'data:image/png;base64,AA==' }, { certMode: 'official', customBgImg: fakeBgImg });
  assert.strictEqual(Array.isArray(hitBoxesCustom) && hitBoxesCustom.length > 0, true, 'Custom bg + DNF cert must render without ReferenceError');

  // 3. 恢復內建後（無 customBgImg 且 useFreeLayout=false）走內建樣式引擎
  const builtinCfg = { ...C.defaultCertConfig(), customBgDataUrl: '', useFreeLayout: false };
  C.renderCertificateCanvas(fakeCanvas, sampleRow, builtinCfg, { certMode: 'official', customBgImg: null });
  assert.strictEqual(fakeCanvas._customHitBoxes.length, 0, 'Restored builtin mode must clear _customHitBoxes');

  // 4. 驗證 10 種樣式、10 種底圖、10 種字型與 4 款特別版主題（橫式＋直式皆可正確渲染）
  assert.ok(C.CERT_LAYOUTS.length >= 10, 'CERT_LAYOUTS must include 10 styles');
  assert.ok(C.CERT_PALETTES.length >= 10, 'CERT_PALETTES must include 10 palettes');
  assert.ok(C.CERT_FONTS.length >= 10, 'CERT_FONTS must include 10 fonts');
  assert.strictEqual(Array.isArray(C.CERT_SPECIAL_PRESETS) && C.CERT_SPECIAL_PRESETS.length, 4, 'CERT_SPECIAL_PRESETS must have 4 special themes');
  C.CERT_SPECIAL_PRESETS.forEach((pr) => {
    ['landscape', 'portrait'].forEach((orient) => {
      C.renderCertificateCanvas(fakeCanvas, sampleRow, {
        ...C.defaultCertConfig(),
        orientation: orient,
        layoutId: pr.layoutId,
        paletteId: pr.paletteId,
        fontId: pr.fontId
      }, { certMode: 'official' });
    });
  });
});

runGate('Gate 15: PWA 手機安裝／主畫面捷徑合規性與跨瀏覽器偵測測試', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.strictEqual(manifest.id, './', 'manifest id must be ./');
  assert.strictEqual(manifest.start_url, './', 'manifest start_url must align with id/scope ./');
  assert.strictEqual(manifest.scope, './', 'manifest scope must be ./');
  assert.strictEqual(manifest.display, 'standalone', 'manifest display must be standalone');
  const iconKeys = new Set((manifest.icons || []).map((i) => `${i.sizes}:${i.purpose}`));
  assert.ok(iconKeys.has('192x192:any') && iconKeys.has('192x192:maskable'), 'manifest must include 192x192 any & maskable icons');
  assert.ok(iconKeys.has('512x512:any') && iconKeys.has('512x512:maskable'), 'manifest must include 512x512 any & maskable icons');

  const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercelCfg.routes.some((r) => String(r.src || '').includes('manifest') && String(r.headers?.['Content-Type'] || '').includes('application/manifest+json')), 'vercel.json must serve manifest.webmanifest with application/manifest+json');
  assert.ok(vercelCfg.routes.some((r) => String(r.src || '').includes('sw\\.js') && String(r.headers?.['Cache-Control'] || '').includes('no-cache')), 'vercel.json must serve sw.js with no-cache');

  assert.ok(indexHtml.includes('__turDeferredInstallPrompt'), 'index.html must capture beforeinstallprompt synchronously in <head>');
  const mHtml = indexHtml.match(/manifest\.webmanifest\?v=([A-Za-z0-9._-]+)/);
  const mSw = swSrc.match(/manifest\.webmanifest\?v=([A-Za-z0-9._-]+)/);
  assert.ok(mHtml && mSw && mHtml[1] === mSw[1], 'index.html and sw.js manifest version query must match');
  assert.ok(swSrc.includes('isManifestReq'), 'sw.js must keep manifest.webmanifest Network-First');
  assert.ok(indexHtml.includes('id="btnOpenExternalInApp"'), 'index.html must provide external browser jump button for in-app browsers');

  // 驗證 detectPwaEnv 跨瀏覽器辨識
  const fnMatch = sources['tur-app.js'].match(/function detectPwaEnv\([\s\S]*?\n  \}/);
  assert.ok(fnMatch, 'tur-app.js must define detectPwaEnv');
  const detectFn = new Function('global', `${fnMatch[0]}; return detectPwaEnv;`)({});
  assert.strictEqual(detectFn('Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36', false).isInAppBrowser, true, 'Android WebView must be detected as in-app browser');
  assert.strictEqual(detectFn('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Line/14.0', false).isLine, true, 'LINE must be detected');
  assert.strictEqual(detectFn('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) FB_IAB/FB4A', false).isInAppBrowser, true, 'FB_IAB must be detected as in-app browser');
  assert.strictEqual(detectFn('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) GSA/300.0', false).isInAppBrowser, true, 'iOS Google App must be detected as in-app browser');
  assert.strictEqual(detectFn('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) CriOS/125.0 Mobile/15E148 Safari/604.1', false).isIOSChrome, true, 'iOS Chrome (CriOS) must be detected');
});

runGate('Gate 16: 深連結、6分速地圖封頂、前導零號碼布、密碼防洗白與效能優化回歸測試', () => {
  const { ctx } = createBrowserSandbox();
  const C = ctx.TurCore;
  const M = ctx.TurMap;

  // 1. #live/{eventId} 專屬深連結與分享連結格式
  assert.ok(sources['tur-app.js'].includes('openLiveDeepLink') && sources['tur-app.js'].includes('hashchange'), 'tur-app.js must support #live/{eventId} deep link route');
  assert.ok(sources['tur-scores.js'].includes('openExternalBrowser=1#live/'), 'tur-scores.js must generate LINE-friendly #live/{eventId} share URL');

  // 2. 6 分速推估與嚴格站點封頂防呆（尚未過 CP1 不得超越 CP1 里程）
  const ev = {
    eventId: 'EV-G16',
    nameZh: 'Gate16 測試賽',
    raceType: 'distance',
    raceStart: '2026-12-28 06:00:00',
    routeJson: JSON.stringify({
      points: [
        { lat: 22.7000, lng: 120.3000, km: 0 },
        { lat: 22.7900, lng: 120.3000, km: 10 },
        { lat: 22.8800, lng: 120.3000, km: 20 }
      ],
      routeTotalKm: 20
    })
  };
  const cats = [{ catId: 'C1', eventId: 'EV-G16', name: '20K組', distanceKm: 20, startTime: '2026-12-28 06:00:00', timeLimitHours: 4 }];
  const sts = [
    { stationId: 'S0', eventId: 'EV-G16', stationCode: 'CHECKIN', name: '報到站', distanceKm: 0, stationType: 'checkin', orderIndex: 0 },
    { stationId: 'S1', eventId: 'EV-G16', stationCode: 'CP1', name: 'CP1 檢查站', distanceKm: 10, stationType: 'checkpoint', orderIndex: 1 },
    { stationId: 'S2', eventId: 'EV-G16', stationCode: 'FINISH', name: '終點站', distanceKm: 20, stationType: 'finish', orderIndex: 2 }
  ];
  const parts = [
    { participantId: 'P1', eventId: 'EV-G16', catId: 'C1', bibNumber: '0005', name: '前導零跑者', payStatus: 'PAID', checkInStatus: 'checked_in', raceStatus: 'finished', gender: 'M' },
    { participantId: 'P2', eventId: 'EV-G16', catId: 'C1', bibNumber: '0006', name: '尚未過CP1跑者', payStatus: 'PAID', checkInStatus: 'checked_in', raceStatus: 'on_track', gender: 'F' }
  ];
  // 故意以去掉前導零的 '5' 寫入 timingLogs，驗證 leaderboard 與 splitDetails 仍可完整匹配
  const logs = [
    { logId: 'L1', eventId: 'EV-G16', stationCode: 'CP1', bibNumber: '5', timestamp: '2026-12-28 07:00:00' },
    { logId: 'L2', eventId: 'EV-G16', stationCode: 'FINISH', bibNumber: '5', timestamp: '2026-12-28 08:05:00' }
  ];

  // 起跑後 120 分鐘（若沒封頂 6 分速會跑到 20K 終點），P2 未過 CP1 必須封頂於 CP1(10km) 之前
  const nowAfter2h = C.parseDateTime('2026-12-28 08:00:00').getTime();
  const mapModel = M.computeLiveMapModel({
    event: ev, categories: cats, stations: sts, participants: parts, timingLogs: logs, mode: 'estimated', nowMs: nowAfter2h
  });
  const p2Model = mapModel.runners.find((r) => r.participantId === 'P2');
  assert.ok(p2Model, 'P2 must exist in live map model');
  assert.ok(p2Model.estKm > 0 && p2Model.estKm < 10, `Un-sensed runner before CP1 must advance > 0 and stay strictly < 10km (got ${p2Model.estKm})`);

  // 3. 前導零號碼布比對與 splitDetails 完整性
  const lb = C.computeLeaderboard({ event: ev, categories: cats, stations: sts, participants: parts, timingLogs: logs });
  const p1Row = lb.find((r) => r.participant.participantId === 'P1');
  assert.ok(p1Row, 'P1 must exist in leaderboard');
  assert.strictEqual(p1Row.status, 'finished', 'P1 with leading-zero bib must match logs and be finished');
  assert.ok(Array.isArray(p1Row.splitDetails) && p1Row.splitDetails.length >= 2, 'P1 must have full splitDetails for CP1 and FINISH');

  // 4. 站點密碼防洗白保護（前端 enqueueSync + 後端 Code.gs）
  assert.ok(sources['tur-app.js'].includes("if (action === 'saveStation'") && sources['tur-app.js'].includes('delete stCopy.passcode'), 'tur-app.js must strip empty passcode in saveStation sync');
  assert.ok(codeGs.includes('delete sObj.passcode') && codeGs.includes('尚未設定站點密碼'), 'Code.gs must strip empty passcode in saveStation and distinguish unset station passcode');

  // 5. 地圖 Marker 原地更新與站點批次同步優化
  assert.ok(sources['tur-map.js'].includes('_runnerMarkerMap') && sources['tur-map.js'].includes('setLatLng'), 'tur-map.js must update runner markers in-place with setLatLng');
  assert.ok(sources['tur-app.js'].includes('pendingLogsCnt >= 20'), 'tur-app.js must use 20-log burst threshold');
});

console.log(`\n🎉 ALL ${results.length} VERIFICATION GATES PASSED!`);
process.exit(0);
