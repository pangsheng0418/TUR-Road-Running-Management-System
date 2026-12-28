/**
 * ============================================================================
 * TUR All-in-One Race Management System v3.0 (Governance Edition)
 * Google Apps Script Backend (Code.gs)
 * ============================================================================
 * 8 張核心工作表（Single Source of Truth）：
 *  1. Participants   - 選手報名、雙軌金流、發卡與出賽一條龍主檔
 *  2. Events         - 賽事活動主檔（含 ownerUsername、formSchemaJson、certConfigJson）
 *  3. Categories     - 分組表（含 customRaceStart、isWarrior800、earlyBirdFee）
 *  4. Stations       - 站點表（含 stationType、orderIndex）
 *  5. TimingLogs     - 感應紀錄明細檔（批次高吞吐寫入）
 *  6. HistoryResults - 歷屆成績與八百壯士 100K+ 歸併庫
 *  7. Users          - 四層權責帳號與站點鎖定表（super_admin / organizer / operator）
 *  8. GlobalConfig   - 系統環境參數、銀行轉帳帳號與 PAYUNi 金流設定
 *
 * 部署方式：
 *  1. 從 Google 試算表 -> 擴充功能 -> Apps Script 貼上本檔（或於下方填入 SPREADSHEET_ID）
 *  2. 執行 `setupSheets`（或 `initTurDatabase`）自動建表與初始化
 *  3. 部署 -> 新增部署作業 -> 網頁應用程式（執行身分：我；誰可以存取：所有人）
 * ============================================================================
 */

const SPREADSHEET_ID = '';

const SHEET_SCHEMAS = {
  Participants: [
    'participantId', 'eventId', 'catId', 'bibNumber', 'groupCode', 'groupName', 'groupRole',
    'name', 'lastName', 'firstName', 'idCard', 'gender', 'birthday', 'age',
    'nationality', 'phone', 'email', 'city', 'emergencyName', 'emergencyPhone',
    'diet', 'remark', 'totalAmount', 'addonsDetail',
    'payMethod', 'remittanceLast5', 'merTradeNo', 'payStatus', 'paymentType',
    'tradeNo', 'payInfo', 'paidAt',
    'chipUid', 'checkinStatus', 'raceStatus', 'penaltySeconds', 'createdAt', 'customFieldsJson', 'memberId', 'dnfCoords'
  ],
  Events: [
    'eventId', 'ownerUsername', 'nameZh', 'nameEn', 'organizerZh', 'organizerEn',
    'location', 'raceType', 'lapDistanceKm', 'debounceSeconds', 'status',
    'regStart', 'regEnd', 'raceStart', 'maxQuota', 'bannerUrl',
    'brochureText', 'formSchemaJson', 'certConfigJson', 'routeConfigJson',
    'photoAlbumUrl', 'photoAlbumLabel',
    'payuniMerId', 'payuniMode', 'payuniConfigured'
  ],
  EventPayuniSecrets: [
    'eventId', 'merId', 'hashKey', 'hashIv', 'mode', 'updatedAt', 'updatedBy'
  ],
  Categories: [
    'catId', 'eventId', 'name', 'distanceKm', 'timeLimitHours',
    'fee', 'bibPrefix', 'bibStartNum', 'quota', 'customRaceStart', 'isWarrior800', 'earlyBirdFee',
    'routeDesc', 'routeUrl', 'stationRoute', 'stationOrder'
  ],
  Stations: [
    'stationId', 'eventId', 'stationCode', 'name', 'distanceKm', 'stationType', 'orderIndex',
    'lat', 'lng', 'routeKm', 'cutoffTime', 'passcode'
  ],
  TimingLogs: [
    'logId', 'eventId', 'stationCode', 'bibNumber', 'idCardHash', 'sensedTime',
    'lapCount', 'operator', 'source', 'isValid', 'note'
  ],
  HistoryResults: [
    'historyId', 'eventDate', 'eventName', 'categoryName', 'bibNumber', 'name',
    'idCardHash', 'finishTime', 'distanceKm', 'lapCount', 'overallRank',
    'catRank', 'status', 'isWarrior800', 'remark',
    'gender', 'birthday', 'city', 'nationality'
  ],
  Members: [
    'memberId', 'name', 'idCard', 'gender', 'birthday', 'phone',
    'email', 'nationality', 'diet', 'emergencyName', 'emergencyPhone',
    'passwordHash', 'createdAt', 'updatedAt'
  ],
  Users: [
    'username', 'passwordHash', 'displayName', 'role',
    'parentOrganizer', 'allowedEventId', 'allowedStation', 'enabled', 'email'
  ],
  GlobalConfig: [
    'configKey', 'configValue', 'description', 'updatedAt'
  ],
  Announcements: [
    'newsId', 'publishDate', 'expireDate', 'title', 'contentHtml',
    'linkUrl', 'linkLabel', 'publisherUsername', 'publisherName',
    'createdAt', 'updatedAt', 'isPinned'
  ],
  GroupDrafts: [
    'groupCode', 'eventId', 'groupName', 'leaderName', 'leaderIdCard',
    'leaderEmail', 'leaderPhone', 'status', 'payMethod', 'remittanceLast5',
    'createdAt', 'updatedAt', 'submittedAt'
  ],
  GroupDraftMembers: [
    'draftMemberId', 'groupCode', 'eventId', 'catId', 'groupRole',
    'name', 'lastName', 'firstName', 'idCard', 'gender', 'birthday', 'age',
    'nationality', 'phone', 'email', 'city', 'emergencyName', 'emergencyPhone',
    'diet', 'remark', 'totalAmount', 'addonsDetail', 'customFieldsJson',
    'memberId', 'createdAt', 'updatedAt'
  ],
  EventComments: [
    'commentId', 'eventId', 'memberId', 'authorName', 'authorBadge',
    'content', 'createdAt', 'replyContent', 'replyBy', 'repliedAt', 'status'
  ]
};

const KEY_FIELDS = {
  Participants: 'participantId',
  Events: 'eventId',
  EventPayuniSecrets: 'eventId',
  Categories: 'catId',
  Stations: 'stationId',
  TimingLogs: 'logId',
  HistoryResults: 'historyId',
  Members: 'memberId',
  Users: 'username',
  GlobalConfig: 'configKey',
  Announcements: 'newsId',
  GroupDrafts: 'groupCode',
  GroupDraftMembers: 'draftMemberId',
  EventComments: 'commentId'
};

const NUMERIC_COLUMNS = {
  age: true, totalAmount: true, penaltySeconds: true,
  lapDistanceKm: true, debounceSeconds: true, maxQuota: true,
  distanceKm: true, timeLimitHours: true, fee: true, quota: true, earlyBirdFee: true,
  orderIndex: true, lapCount: true, overallRank: true, catRank: true,
  lat: true, lng: true, routeKm: true
};

const BOOLEAN_COLUMNS = {
  isWarrior800: true,
  isValid: true,
  isPinned: true,
  payuniConfigured: true
};

const TEXT_PROTECTED_COLUMNS = {
  remittanceLast5: true,
  phone: true,
  emergencyPhone: true,
  bibNumber: true,
  bibStartNum: true,
  bibPrefix: true,
  passwordHash: true,
  bankCode: true,
  bankAccount: true,
  configValue: true,
  tradeNo: true,
  payInfo: true,
  merTradeNo: true,
  chipUid: true,
  idCard: true,
  leaderIdCard: true,
  leaderPhone: true,
  publishDate: true,
  expireDate: true,
  cutoffTime: true,
  passcode: true,
  payuniMerId: true,
  merId: true,
  hashKey: true,
  hashIv: true,
  dnfCoords: true
};

const NULLABLE_NUMERIC_COLUMNS = {
  lat: true,
  lng: true,
  routeKm: true
};

/* ============================================================================
 * 1. 試算表與基礎工具函式
 * ============================================================================ */

function getTargetSpreadsheet() {
  const ss = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('找不到綁定的 Google 試算表。請從試算表「擴充功能 -> Apps Script」開啟，或於 Code.gs 頂部填入 SPREADSHEET_ID。');
  }
  return ss;
}

function formatNow() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
}

function formatDateValue(val, includeTime) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date) {
    const tz = Session.getScriptTimeZone() || 'Asia/Taipei';
    if (includeTime) return Utilities.formatDate(val, tz, 'yyyy-MM-dd HH:mm:ss');
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function sha256HexServer(text) {
  const clean = String(text || '').trim().toUpperCase();
  if (!clean) return '';
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clean, Utilities.Charset.UTF_8);
  return digest.map(function (b) {
    const v = b < 0 ? b + 256 : b;
    return (v < 16 ? '0' : '') + v.toString(16);
  }).join('');
}

function maskIdCardServer(id) {
  const s = String(id || '').trim().toUpperCase();
  if (!s) return '';
  if (s.length <= 4) return s.charAt(0) + '***';
  return s.slice(0, 3) + '****' + s.slice(-3);
}

function parseJsonSafeServer(str, fallback) {
  try {
    if (!str) return fallback;
    return typeof str === 'object' ? str : JSON.parse(String(str));
  } catch (_) {
    return fallback;
  }
}

function normalizeEventRecordServer(ev) {
  if (!ev || typeof ev !== 'object') return ev;
  const vals = [ev.brochureText, ev.formSchemaJson, ev.certConfigJson].map(function (v) { return String(v || '').trim(); });
  const isCertJson = function (s) { return s.charAt(0) === '{' && (s.indexOf('"certMode"') >= 0 || s.indexOf('"layoutId"') >= 0 || s.indexOf('"paletteId"') >= 0); };
  const isFormJson = function (s) { return s.charAt(0) === '{' && (s.indexOf('"paymentMode"') >= 0 || s.indexOf('"addons"') >= 0 || s.indexOf('"customFields"') >= 0); };
  const isGarbageBrochure = function (s) {
    if (!s) return false;
    if (isCertJson(s) || isFormJson(s)) return true;
    if (/^data:image\//i.test(s)) return true;
    return false;
  };
  if (isGarbageBrochure(vals[0]) || (!isFormJson(vals[1]) && vals.some(isFormJson)) || (!isCertJson(vals[2]) && vals.some(isCertJson))) {
    const foundForm = vals.find(isFormJson) || (isFormJson(vals[1]) ? vals[1] : '');
    const foundCert = vals.find(isCertJson) || (isCertJson(vals[2]) ? vals[2] : '');
    if (foundForm) ev.formSchemaJson = foundForm;
    if (foundCert) ev.certConfigJson = foundCert;
    if (isGarbageBrochure(vals[0])) ev.brochureText = '';
  }
  // 最高資安防線：強制剝離任何誤入 Events 物件或 formSchemaJson 的金鑰明文
  stripEventPayuniSecretsInPlace_(ev);
  ev.payuniMerId = String(ev.payuniMerId || '').trim();
  ev.payuniMode = String(ev.payuniMode || 'sandbox').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
  ev.payuniConfigured = Boolean(ev.payuniConfigured === true || String(ev.payuniConfigured || '').trim().toLowerCase() === 'true' || String(ev.payuniConfigured || '').trim() === '1');
  return ev;
}

function maskPayuniSecretServer_(val) {
  const plain = decryptPayuniSecretValue_(val);
  const s = String(plain || '').trim();
  if (!s) return '';
  if (s.length <= 4) return '****';
  return '****' + s.slice(-4);
}

function getPayuniMasterSecretKey_() {
  const props = PropertiesService.getScriptProperties();
  const explicitKey = String(props.getProperty('SECRET_ENC_KEY') || '').trim();
  if (explicitKey) return explicitKey;
  const fallbackKey = String(props.getProperty('INTERNAL_API_SECRET') || '').trim();
  if (fallbackKey) return 'TUR_ENC_DERIVED::' + fallbackKey;
  return 'TUR_ENC_FALLBACK::' + String(ScriptApp.getScriptId ? ScriptApp.getScriptId() : 'TUR_GAS_DEFAULT');
}

function bytesToHexServer_(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const v = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    out += (v < 16 ? '0' : '') + v.toString(16);
  }
  return out;
}

function encryptPayuniSecretValue_(plain) {
  const s = String(plain || '').trim();
  if (!s) return '';
  if (s.indexOf('ENC:') === 0) return s;
  const master = getPayuniMasterSecretKey_();
  const nonceSeed = Utilities.getUuid() + ':' + Date.now() + ':' + Math.random();
  const nonceFull = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, nonceSeed, Utilities.Charset.UTF_8);
  const nonce = nonceFull.slice(0, 12);
  const nonceHex = bytesToHexServer_(nonce);
  const plainBytes = Utilities.newBlob(s, 'text/plain', 'p').getBytes();
  const cipher = [];
  for (let i = 0; i < plainBytes.length; i += 32) {
    const blockIdx = Math.floor(i / 32);
    const ks = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      master + ':CTR:' + nonceHex + ':' + blockIdx,
      Utilities.Charset.UTF_8
    );
    const end = Math.min(plainBytes.length, i + 32);
    for (let j = i; j < end; j++) {
      const pb = plainBytes[j] < 0 ? plainBytes[j] + 256 : plainBytes[j];
      const kb = ks[j - i] < 0 ? ks[j - i] + 256 : ks[j - i];
      const cb = pb ^ kb;
      cipher.push(cb > 127 ? cb - 256 : cb);
    }
  }
  const cipherHex = bytesToHexServer_(cipher);
  const macFull = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    master + ':MAC:' + nonceHex + ':' + cipherHex,
    Utilities.Charset.UTF_8
  );
  const mac = macFull.slice(0, 8);
  const combined = nonce.concat(cipher, mac);
  return 'ENC:' + Utilities.base64EncodeWebSafe(combined);
}

function decryptPayuniSecretValue_(stored) {
  const s = String(stored || '').trim();
  if (!s) return '';
  // 向下相容既有無 ENC: 前綴之舊紀錄
  if (s.indexOf('ENC:') !== 0) return s;
  try {
    const raw = Utilities.base64DecodeWebSafe(s.slice(4));
    if (!raw || raw.length < 21) return '';
    const nonce = raw.slice(0, 12);
    const mac = raw.slice(raw.length - 8);
    const cipher = raw.slice(12, raw.length - 8);
    const master = getPayuniMasterSecretKey_();
    const nonceHex = bytesToHexServer_(nonce);
    const cipherHex = bytesToHexServer_(cipher);
    const expectedMac = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      master + ':MAC:' + nonceHex + ':' + cipherHex,
      Utilities.Charset.UTF_8
    ).slice(0, 8);
    let diff = 0;
    for (let m = 0; m < 8; m++) {
      const a = mac[m] < 0 ? mac[m] + 256 : mac[m];
      const b = expectedMac[m] < 0 ? expectedMac[m] + 256 : expectedMac[m];
      diff |= a ^ b;
    }
    if (diff !== 0) return '';
    const plainBytes = [];
    for (let i = 0; i < cipher.length; i += 32) {
      const blockIdx = Math.floor(i / 32);
      const ks = Utilities.computeDigest(
        Utilities.DigestAlgorithm.SHA_256,
        master + ':CTR:' + nonceHex + ':' + blockIdx,
        Utilities.Charset.UTF_8
      );
      const end = Math.min(cipher.length, i + 32);
      for (let j = i; j < end; j++) {
        const cb = cipher[j] < 0 ? cipher[j] + 256 : cipher[j];
        const kb = ks[j - i] < 0 ? ks[j - i] + 256 : ks[j - i];
        const pb = cb ^ kb;
        plainBytes.push(pb > 127 ? pb - 256 : pb);
      }
    }
    return Utilities.newBlob(plainBytes).getDataAsString('UTF-8');
  } catch (_) {
    return '';
  }
}

function stripEventPayuniSecretsInPlace_(ev) {
  if (!ev || typeof ev !== 'object') return ev;
  delete ev.payuniHashKey;
  delete ev.payuniHashIv;
  delete ev.payuniHashIV;
  delete ev.hashKey;
  delete ev.hashIv;
  delete ev.hashIV;
  delete ev.payuniSecret;
  if (ev.formSchemaJson && typeof ev.formSchemaJson === 'string' && /hashkey|hashiv/i.test(ev.formSchemaJson)) {
    const sc = parseJsonSafeServer(ev.formSchemaJson, null);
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
      ev.formSchemaJson = JSON.stringify(sc);
    }
  }
  return ev;
}

function sanitizeEventForClient_(ev, secretRow, includeMask) {
  const copy = Object.assign({}, ev || {});
  stripEventPayuniSecretsInPlace_(copy);
  const secMer = secretRow ? String(secretRow.merId || '').trim() : '';
  const secMode = secretRow ? String(secretRow.mode || '').trim().toLowerCase() : '';
  const hasSec = Boolean(secretRow && String(secretRow.hashKey || '').trim() && String(secretRow.hashIv || '').trim());
  copy.payuniMerId = String(copy.payuniMerId || secMer || '').trim();
  copy.payuniMode = (String(copy.payuniMode || secMode || 'sandbox').trim().toLowerCase() === 'production') ? 'production' : 'sandbox';
  copy.payuniConfigured = Boolean(hasSec || copy.payuniConfigured === true || String(copy.payuniConfigured || '').trim().toLowerCase() === 'true');
  if (includeMask && hasSec) {
    copy.payuniKeyMask = maskPayuniSecretServer_(secretRow.hashKey);
    copy.payuniIvMask = maskPayuniSecretServer_(secretRow.hashIv);
  } else {
    copy.payuniKeyMask = '';
    copy.payuniIvMask = '';
  }
  return copy;
}

function verifyInternalApiSecret_(inputSecret) {
  const props = PropertiesService.getScriptProperties();
  const expected = String(props.getProperty('INTERNAL_API_SECRET') || '').trim();
  const provided = String(inputSecret || '').trim();
  if (!expected || !provided || provided.length !== expected.length) {
    return { ok: false, status: 403, code: 'FORBIDDEN', error: '403 Forbidden: 無效或未設定 INTERNAL_API_SECRET' };
  }
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  if (diff !== 0) {
    return { ok: false, status: 403, code: 'FORBIDDEN', error: '403 Forbidden: INTERNAL_API_SECRET 驗證失敗' };
  }
  return { ok: true };
}

function repairShiftedEventsSheet(sheet) {
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  const range = sheet.getDataRange();
  const values = range.getValues();
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const idxB = headers.indexOf('brochureText');
  const idxF = headers.indexOf('formSchemaJson');
  const idxC = headers.indexOf('certConfigJson');
  if (idxB < 0 || idxF < 0 || idxC < 0) return 0;
  let fixed = 0;
  for (let r = 1; r < values.length; r++) {
    const beforeB = String(values[r][idxB] || '');
    const beforeF = String(values[r][idxF] || '');
    const beforeC = String(values[r][idxC] || '');
    const tmp = normalizeEventRecordServer({ brochureText: beforeB, formSchemaJson: beforeF, certConfigJson: beforeC });
    if (tmp.brochureText !== beforeB || tmp.formSchemaJson !== beforeF || tmp.certConfigJson !== beforeC) {
      values[r][idxB] = tmp.brochureText;
      values[r][idxF] = tmp.formSchemaJson;
      values[r][idxC] = tmp.certConfigJson;
      fixed++;
    }
  }
  if (fixed > 0) range.setValues(values);
  return fixed;
}

function normalizeEnabledServer(val) {
  if (val === undefined || val === null || val === '') return 1;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number') return (!isNaN(val) && val !== 0) ? 1 : 0;
  const s = String(val).trim().toLowerCase();
  if (!s) return 1;
  if (s === '0' || s === 'false' || s === 'no' || s === 'n' || s === 'off' || s === 'disabled' || s === '停用' || s === '已停用' || s === '否') return 0;
  if (s === '1' || s === 'true' || s === 'yes' || s === 'y' || s === 'on' || s === 'enabled' || s === '啟用' || s === '啟用中' || s === '是') return 1;
  const n = Number(s);
  return !isNaN(n) ? (n !== 0 ? 1 : 0) : 1;
}

function formatFinishTimeServer(val, displayVal) {
  const disp = String(displayVal || '').trim();
  if (disp && /^\d{1,3}:\d{2}:\d{2}$/.test(disp)) return disp;
  if (typeof val === 'number' && isFinite(val) && val >= 0 && val < 30) {
    const totalSec = Math.round(val * 86400);
    const th = Math.floor(totalSec / 3600);
    const tm = Math.floor((totalSec % 3600) / 60);
    const ts = totalSec % 60;
    return (th < 10 ? '0' : '') + th + ':' + (tm < 10 ? '0' : '') + tm + ':' + (ts < 10 ? '0' : '') + ts;
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    const tz = Session.getScriptTimeZone() || 'Asia/Taipei';
    const y = Number(Utilities.formatDate(val, tz, 'yyyy'));
    const mo = Number(Utilities.formatDate(val, tz, 'MM'));
    const da = Number(Utilities.formatDate(val, tz, 'dd'));
    const hh = Number(Utilities.formatDate(val, tz, 'HH'));
    const mm = Number(Utilities.formatDate(val, tz, 'mm'));
    const ss = Number(Utilities.formatDate(val, tz, 'ss'));
    if (y === 1899 || y === 1900) {
      const baseMs = Date.UTC(1899, 11, 30, 0, 0, 0);
      const curMs = Date.UTC(y, mo - 1, da, hh, mm, ss);
      const totalSec = Math.max(0, Math.round((curMs - baseMs) / 1000));
      const th = Math.floor(totalSec / 3600);
      const tm = Math.floor((totalSec % 3600) / 60);
      const ts = totalSec % 60;
      return (th < 10 ? '0' : '') + th + ':' + (tm < 10 ? '0' : '') + tm + ':' + (ts < 10 ? '0' : '') + ts;
    }
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }
  return disp || String(val || '').trim();
}

function applyTextProtectionFormat(sheet, headers) {
  if (!sheet || !Array.isArray(headers) || !headers.length) return;
  try {
    const maxR = Math.max(sheet.getMaxRows(), 2);
    headers.forEach(function (col, idx) {
      if (TEXT_PROTECTED_COLUMNS[col]) {
        sheet.getRange(2, idx + 1, maxR - 1, 1).setNumberFormat('@');
      }
    });
  } catch (_) {}
}

function ensureSheet(name) {
  const ss = getTargetSpreadsheet();
  const expected = SHEET_SCHEMAS[name];
  if (!expected) throw new Error('未知的工作表名稱：' + name);
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
    sheet.getRange(1, 1, 1, expected.length)
      .setFontWeight('bold')
      .setBackground('#0f172a')
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    applyTextProtectionFormat(sheet, expected);
    return sheet;
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
    sheet.setFrozenRows(1);
    applyTextProtectionFormat(sheet, expected);
    return sheet;
  }
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const currentHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const missing = expected.filter(function (col) { return currentHeaders.indexOf(col) === -1; });
  if (missing.length > 0) {
    const startCol = currentHeaders.length + 1;
    sheet.getRange(1, startCol, 1, missing.length).setValues([missing]);
    sheet.getRange(1, startCol, 1, missing.length)
      .setFontWeight('bold')
      .setBackground('#0f172a')
      .setFontColor('#ffffff');
    applyTextProtectionFormat(sheet, currentHeaders.concat(missing));
  }
  return sheet;
}

function coerceReadCell(col, val, displayVal) {
  if (col === 'enabled') {
    return normalizeEnabledServer(val);
  }
  if (col === 'finishTime') {
    if (val === '' || val === null || val === undefined) return '';
    return formatFinishTimeServer(val, displayVal);
  }
  if (val instanceof Date) {
    if (col === 'birthday' || col === 'eventDate' || col === 'publishDate' || col === 'expireDate') return formatDateValue(val, false);
    return formatDateValue(val, true);
  }
  if (BOOLEAN_COLUMNS[col]) {
    if (val === true || val === 1) return true;
    if (val === false || val === 0) return false;
    const s = String(val || '').trim().toLowerCase();
    if (s === 'true' || s === '1') return true;
    if (s === 'false' || s === '0') return false;
    if (col === 'isWarrior800') return '';
    return col === 'isValid';
  }
  if (NUMERIC_COLUMNS[col]) {
    if (val === '' || val === null || val === undefined) {
      return NULLABLE_NUMERIC_COLUMNS[col] ? '' : 0;
    }
    const n = Number(val);
    if (isNaN(n)) return NULLABLE_NUMERIC_COLUMNS[col] ? '' : 0;
    return n;
  }
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (col === 'username' || col === 'passwordHash' || col === 'role' || col === 'parentOrganizer' || col === 'allowedEventId' || col === 'allowedStation') {
    return str.trim();
  }
  return str;
}

function formatWriteCell(col, val) {
  if (val === null || val === undefined) return '';
  if (col === 'enabled') return normalizeEnabledServer(val);
  if (BOOLEAN_COLUMNS[col]) {
    if (col === 'isWarrior800' && val === '') return '';
    return Boolean(val);
  }
  if (NUMERIC_COLUMNS[col]) {
    if (val === '') return NULLABLE_NUMERIC_COLUMNS[col] ? '' : 0;
    const n = Number(val);
    return isNaN(n) ? (NULLABLE_NUMERIC_COLUMNS[col] ? '' : 0) : n;
  }
  const s = typeof val === 'object' ? JSON.stringify(val) : String(val);
  if (TEXT_PROTECTED_COLUMNS[col] && s !== '') {
    return s.charAt(0) === "'" ? s : ("'" + s);
  }
  return s;
}

function readSheetAsObjects(sheetName, keyField) {
  const sheet = ensureSheet(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const lastCol = sheet.getLastColumn();
  const range = sheet.getRange(1, 1, lastRow, lastCol);
  const values = range.getValues();
  const displayValues = sheetName === 'HistoryResults' ? range.getDisplayValues() : null;
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const kf = keyField || KEY_FIELDS[sheetName];
  const out = [];
  for (let r = 1; r < values.length; r++) {
    const obj = {};
    let hasAny = false;
    for (let c = 0; c < headers.length; c++) {
      const col = headers[c];
      if (!col) continue;
      const v = coerceReadCell(col, values[r][c], displayValues ? displayValues[r][c] : '');
      obj[col] = v;
      if (v !== '' && v !== null && v !== undefined) hasAny = true;
    }
    if (!hasAny) continue;
    if (kf && !String(obj[kf] || '').trim()) continue;
    if (sheetName === 'Events') normalizeEventRecordServer(obj);
    out.push(obj);
  }
  return out;
}

function readGlobalConfigMap() {
  const rows = readSheetAsObjects('GlobalConfig', 'configKey');
  const map = {};
  rows.forEach(function (r) {
    if (r.configKey) map[String(r.configKey).trim()] = String(r.configValue || '');
  });
  return map;
}

function handleUpsertRow(sheetName, keyField, obj) {
  if (!obj || typeof obj !== 'object') return { ok: false, error: '缺少寫入物件 (' + sheetName + ')' };
  if (sheetName === 'Events') normalizeEventRecordServer(obj);
  const kf = keyField || KEY_FIELDS[sheetName];
  const keyVal = String(obj[kf] || '').trim();
  if (!keyVal) return { ok: false, error: '缺少主鍵 ' + kf };

  const sheet = ensureSheet(sheetName);
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const keyIdx = headers.indexOf(kf);
  if (keyIdx < 0) return { ok: false, error: '工作表缺少欄位 ' + kf };

  let targetRow = -1;
  let existingRow = null;
  if (lastRow > 1) {
    const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    for (let r = 0; r < values.length; r++) {
      if (String(values[r][keyIdx] || '').trim() === keyVal) {
        targetRow = r + 2;
        existingRow = values[r];
        break;
      }
    }
  }

  const rowArr = headers.map(function (col, idx) {
    if (obj.hasOwnProperty(col) && obj[col] !== undefined) {
      return formatWriteCell(col, obj[col]);
    }
    if (!existingRow) return '';
    return TEXT_PROTECTED_COLUMNS[col] ? formatWriteCell(col, existingRow[idx]) : existingRow[idx];
  });

  if (targetRow > 0) {
    sheet.getRange(targetRow, 1, 1, headers.length).setValues([rowArr]);
  } else {
    sheet.appendRow(rowArr);
  }
  return { ok: true, sheetName: sheetName, key: keyVal, updated: targetRow > 0 };
}

function handleBatchAppendRows(sheetName, objs) {
  if (!Array.isArray(objs) || !objs.length) return { ok: true, inserted: 0 };
  const sheet = ensureSheet(sheetName);
  const lastCol = Math.max(sheet.getLastColumn(), SHEET_SCHEMAS[sheetName].length);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const matrix = objs.map(function (obj) {
    return headers.map(function (col) {
      return (obj && obj.hasOwnProperty(col) && obj[col] !== undefined) ? formatWriteCell(col, obj[col]) : '';
    });
  });
  sheet.getRange(sheet.getLastRow() + 1, 1, matrix.length, headers.length).setValues(matrix);
  return { ok: true, inserted: matrix.length };
}

/* ============================================================================
 * 2. 資料庫初始化、清空與測試套件清理工具
 * ============================================================================ */

function getDefaultCleanUsersRows() {
  return [
    ['superadmin', 'Tur@2026', '最高管理員 Super Admin', 'super_admin', '', 'ALL', 'ALL', 1, ''],
    ['org_north', '1357', '北區賽事承辦人', 'organizer', '', 'ALL', 'ALL', 1, ''],
    ['org_central', '1357', '中區賽事承辦人', 'organizer', '', 'ALL', 'ALL', 1, ''],
    ['org_south', '1357', '南區賽事承辦人', 'organizer', '', 'ALL', 'ALL', 1, ''],
    ['writer01', '1357', '晶片寫入發卡組 01', 'operator', 'org_north', 'ALL', 'WRITER', 1, ''],
    ['checkin01', '1357', '報到檢錄組 01', 'operator', 'org_north', 'ALL', 'CHECKIN', 1, ''],
    ['cp1', '1357', 'CP1 檢查站', 'operator', 'org_north', 'ALL', 'CP1', 1, ''],
    ['finish01', '1357', '終點衝線站', 'operator', 'org_north', 'ALL', 'FINISH', 1, ''],
    ['lap01', '1357', '繞圈主拱門站', 'operator', 'org_north', 'ALL', 'LAP', 1, '']
  ];
}

function writeDefaultCleanUsersToSheet(userSheet) {
  const schemaCols = SHEET_SCHEMAS.Users;
  const lastCol = Math.max(userSheet.getLastColumn(), schemaCols.length);
  const headers = userSheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const rawRows = getDefaultCleanUsersRows();
  const mapped = rawRows.map(function (arr) {
    const obj = {};
    schemaCols.forEach(function (c, i) { obj[c] = arr[i]; });
    return headers.map(function (h) { return formatWriteCell(h, obj.hasOwnProperty(h) ? obj[h] : ''); });
  });
  if (mapped.length) {
    userSheet.getRange(2, 1, mapped.length, headers.length).setValues(mapped);
  }
  return mapped.length;
}

function setupSheets() {
  const ss = getTargetSpreadsheet();
  Object.keys(SHEET_SCHEMAS).forEach(function (name) {
    ensureSheet(name);
  });
  repairShiftedEventsSheet(ss.getSheetByName('Events'));

  // 預設四層權責帳號（預設密碼皆為 1234，建議上線前於專區 3 更改）
  const userSheet = ss.getSheetByName('Users');
  if (userSheet.getLastRow() <= 1) {
    writeDefaultCleanUsersToSheet(userSheet);
  }

  // 預設 GlobalConfig
  const cfgSheet = ss.getSheetByName('GlobalConfig');
  if (cfgSheet.getLastRow() <= 1) {
    const now = formatNow();
    const defaultCfg = [
      ['bankCode', '004', '大會收款銀行代碼', now],
      ['bankName', '台灣銀行 台北分行', '大會收款銀行名稱', now],
      ['bankAccount', '004-001-234567-8', '大會轉帳匯款帳號', now],
      ['bankAccountName', 'TUR 台灣超級跑者', '收款戶名', now],
      ['payuniMerId', '', 'PAYUNi 統一金流商店代號 MerID', now],
      ['payuniHashKey', '', 'PAYUNi AES-256-GCM HashKey (32碼)', now],
      ['payuniHashIV', '', 'PAYUNi AES-256-GCM HashIV (16碼)', now],
      ['autoSendEmail', '1', '報名與入帳確認自動寄信開關 (1=開/0=關)', now],
      ['siteUrl', DEFAULT_PUBLIC_SITE_URL, '系統公開網頁網址（自動附於跑者報名與入帳通知信）', now],
      ['platformInitialized', '1', '平台已完成初始化設定', now]
    ];
    const cfgCols = SHEET_SCHEMAS.GlobalConfig;
    const formattedCfg = defaultCfg.map(function (row) {
      return row.map(function (v, idx) { return formatWriteCell(cfgCols[idx], v); });
    });
    cfgSheet.getRange(2, 1, formattedCfg.length, formattedCfg[0].length).setValues(formattedCfg);
  }

  invalidateReadCache();
  return 'TUR v8.0.23 資料庫（14 張核心工作表與預設帳號）初始化完成！';
}

function initTurDatabase() {
  return setupSheets();
}

function clearEventsDataOnly() {
  const targets = ['Events', 'EventPayuniSecrets', 'Categories', 'Stations', 'Participants', 'TimingLogs', 'HistoryResults', 'GroupDrafts', 'GroupDraftMembers', 'EventComments'];
  targets.forEach(function (name) {
    const sheet = ensureSheet(name);
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      sheet.getRange(2, 1, lastRow - 1, Math.max(SHEET_SCHEMAS[name].length, sheet.getLastColumn())).clearContent();
    }
  });
  invalidateReadCache();
  return '已清空 9 張活動、草稿、留言與成績工作表（已保留 Users 與 GlobalConfig）。';
}

/**
 * 清空雲端全部活動、分組、站點、報名、計時、留言與歷屆成績（含協作團報草稿表），
 * 並將 Users 重建為標準預設帳號（符合強密碼規範），
 * 同時保留 GlobalConfig 系統參數並標記 platformInitialized = 1。
 */
function resetCleanPlatformNow() {
  return handleResetCleanPlatform();
}

function handleResetCleanPlatform() {
  const clearTargets = ['Events', 'EventPayuniSecrets', 'Categories', 'Stations', 'Participants', 'TimingLogs', 'HistoryResults', 'GroupDrafts', 'GroupDraftMembers', 'EventComments'];
  clearTargets.forEach(function (name) {
    const sheet = ensureSheet(name);
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      sheet.getRange(2, 1, lastRow - 1, Math.max(SHEET_SCHEMAS[name].length, sheet.getLastColumn())).clearContent();
    }
  });

  const userSheet = ensureSheet('Users');
  const uLast = userSheet.getLastRow();
  if (uLast > 1) {
    userSheet.getRange(2, 1, uLast - 1, Math.max(SHEET_SCHEMAS.Users.length, userSheet.getLastColumn())).clearContent();
  }
  const cleanUsersCount = writeDefaultCleanUsersToSheet(userSheet);

  handleUpsertRow('GlobalConfig', 'configKey', {
    configKey: 'platformInitialized',
    configValue: '1',
    description: '平台已完成初始化清空重建（防止重整自動回填舊示範資料）',
    updatedAt: formatNow()
  });

  invalidateReadCache();
  return {
    ok: true,
    clearedSheets: clearTargets,
    usersCount: cleanUsersCount,
    message: '已清空雲端 10 張活動、金流金鑰 (EventPayuniSecrets)、留言與歷屆工作表，並重建標準帳號。'
  };
}

/* ============================================================================
 * 3. HTTP Entrypoints (doGet / doPost) - 支援 JSON 與 JSONP
 * ============================================================================ */

function attachServerTime_(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
  const out = Object.assign({}, obj);
  out.serverTime = Date.now();
  out.serverTimeText = formatNow();
  return out;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(attachServerTime_(obj))).setMimeType(ContentService.MimeType.JSON);
}

function apiResponse(obj, callback) {
  const payload = attachServerTime_(obj);
  const cb = String(callback || '').replace(/[^a-zA-Z0-9_$.]/g, '');
  if (cb) {
    return ContentService.createTextOutput(cb + '(' + JSON.stringify(payload) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};
  const callback = params.callback || '';
  try {
    const action = params.action || 'health';
    if (action === 'health') {
      return apiResponse({
        ok: true,
        version: 'v3.4',
        service: 'TUR Governance GAS API',
        historyVersion: getHistoryVersion(),
        features: ['incrementalHistory', 'chunkedCache', 'translateText', 'liveMapFeed', 'collabGroupDraft'],
        serverTime: formatNow()
      }, callback);
    }
    if (action === 'getBootstrapData') {
      const noCache = String(params.nocache || '') === '1';
      const clientHistoryVer = String(params.historyVer || '').trim();
      const skipHistory = String(params.skipHistory || '') === '1';
      const liteMode = String(params.lite || '') === '1';
      const authToken = String(params.token || '').trim();
      const clientDataVer = String(params.dataVer || '').trim();
      // 安全防護：攜帶管理權杖時停用 JSONP，避免跨站腳本透過 <script> 竊取資料
      return apiResponse(
        handleGetBootstrapData(params.eventId || '', noCache, clientHistoryVer, skipHistory, authToken, liteMode, clientDataVer),
        authToken ? '' : callback
      );
    }
    if (action === 'getLiveMapFeed') {
      const noCache = String(params.nocache || '') === '1';
      return apiResponse(handleGetLiveMapFeed(params.eventId || '', noCache), callback);
    }
    if (action === 'getTimingDelta') {
      const noCache = String(params.nocache || '') === '1';
      const authToken = String(params.token || '').trim();
      const clientDataVer = String(params.dataVer || '').trim();
      const sinceLogCount = params.sinceLogCount !== undefined && params.sinceLogCount !== '' ? Number(params.sinceLogCount) : -1;
      const clientEpoch = String(params.deltaEpoch || '').trim();
      const clientPartVer = String(params.partVer || '').trim();
      return apiResponse(
        handleGetTimingDelta(params.eventId || '', noCache, authToken, clientDataVer, sinceLogCount, clientEpoch, clientPartVer),
        authToken ? '' : callback
      );
    }
    if (action === 'getHistoryData') {
      const noCache = String(params.nocache || '') === '1';
      return apiResponse(handleGetHistoryData(noCache), callback);
    }
    if (action === 'translateText') {
      return apiResponse(handleTranslateText(params.text || '', params.from || 'zh-TW', params.to || 'en'), callback);
    }
    if (action === 'publicLookup') {
      return apiResponse(handlePublicLookup(params.eventId || '', params.query || ''), callback);
    }
    if (action === 'getGroupDraft') {
      return apiResponse(handleGetGroupDraft(params.groupCode || ''), callback);
    }
    if (action === 'getEventComments') {
      return apiResponse(handleGetEventComments(params), callback);
    }
    return apiResponse({ ok: false, error: 'Unknown GET action: ' + action }, callback);
  } catch (err) {
    return apiResponse({ ok: false, error: err.message || String(err) }, callback);
  }
}

function isSelfCheckinPayloadOnly_(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const allowed = {
    action: true, siteUrl: true, authToken: true, selfToken: true, sendMail: true,
    participantId: true, chipUid: true, checkinStatus: true
  };
  const keys = Object.keys(obj);
  if (!keys.length) return false;
  for (let i = 0; i < keys.length; i++) {
    if (!allowed[keys[i]]) return false;
  }
  return Boolean(String(obj.participantId || '').trim());
}

function verifySelfRunnerToken_(token) {
  const ctx = verifyAuthToken_(token);
  if (!ctx || String(ctx.r || '').trim().toLowerCase() !== 'self_runner') return null;
  return ctx;
}

function checkPostActionAuth_(action, payload) {
  const act = String(action || '').trim();
  // 0. 伺服器端內部專用 API（供 Vercel Serverless 查詢金鑰、輪換單號與付款確認，強制驗證 INTERNAL_API_SECRET）
  if (act === 'getPayuniSecret' || act === 'payuniConfirm' || act === 'rotatePayuniTradeNo') {
    const provided = (payload && (payload.internalSecret || payload.internalApiSecret || payload.secret)) || '';
    return verifyInternalApiSecret_(provided);
  }
  const authCtx = verifyAuthToken_(payload && payload.authToken);
  // 1. 公開／民眾自助／自有驗證機制之動作（免 staff authToken，但各自 handler 內部強制驗證本人／會員憑證）
  const publicActions = {
    getBootstrapData: true,
    authLogin: true, stationLogin: true, memberLogin: true, memberForgotPassword: true,
    verifySelfRunner: true, verifyLookupRunner: true,
    registerRunner: true, updateSelfRegistration: true,
    updateBundleLast5: true, updateGroupLast5: true,
    createGroupDraft: true, upsertGroupDraftMember: true,
    getGroupDraftMemberSelf: true, getGroupDraftLeaderView: true,
    removeGroupDraftMember: true, cancelGroupDraft: true, submitGroupDraft: true,
    getEventComments: true, addEventComment: true, updateOrDeleteComment: true,
    applySelfDowngrade: true, saveMember: true, reportRunnerDnf: true
  };
  if (publicActions[act]) return { ok: true, authCtx: authCtx };

  const role = authCtx ? String(authCtx.r || '').trim().toLowerCase() : '';
  const isStaff = (role === 'super_admin' || role === 'organizer' || role === 'operator');
  const isAdminOrOrg = (role === 'super_admin' || role === 'organizer');
  const isSuper = (role === 'super_admin');
  const deny = function (msg) {
    // 若已通過有效工作人員驗簽，但該角色無權執行此動作，回傳 FORBIDDEN（避免前端誤清合法 authToken）
    if (isStaff) {
      return { ok: false, code: 'FORBIDDEN', error: msg || '🔐 權限不足：目前登入角色無法執行此操作' };
    }
    return { ok: false, code: 'AUTH_REQUIRED', error: msg || '🔐 權限驗證失敗或登入憑證已過期，請重新登入後再操作' };
  };

  // 2. 最高管理員限定動作
  const superOnlyActions = {
    deleteMember: true, saveGlobalConfig: true, saveAnnouncement: true, deleteAnnouncement: true,
    batchImportHistory: true, saveHistory: true, deleteHistoryEvent: true, batchDeleteHistoryEvents: true,
    adminBatchUpdateSheet: true, resetCleanPlatform: true,
    pruneFinishedEventLogs: true
  };
  if (superOnlyActions[act]) {
    return isSuper ? { ok: true, authCtx: authCtx } : deny('🔐 此操作僅限最高管理員執行，請先以管理員身分登入');
  }

  // 3. 帳號管理（super_admin 全權；organizer 僅可建置／管理所屬之站點作業員 operator 帳號，嚴禁覆寫既有管理員／他組承辦人）
  if (act === 'saveUser') {
    if (isSuper) return { ok: true, authCtx: authCtx };
    if (role === 'organizer') {
      const targetUser = (payload && payload.user) || {};
      const targetRole = String(targetUser.role || '').trim().toLowerCase();
      const targetUn = String(targetUser.username || '').trim().toLowerCase();
      if (targetRole === 'operator' && targetUn) {
        const allUsers = readSheetAsObjects('Users', 'username');
        const existingU = allUsers.find(function (u) {
          return String(u.username || '').trim().toLowerCase() === targetUn;
        });
        if (existingU) {
          const exRole = String(existingU.role || '').trim().toLowerCase();
          const exPar = String(existingU.parentOrganizer || '').trim().toLowerCase();
          const meLower = String(authCtx.u || '').trim().toLowerCase();
          if (exRole !== 'operator' || (exPar && exPar !== meLower)) {
            return deny('🔐 權限不足：禁止覆寫管理員、其他承辦人或非本人所屬作業員帳號');
          }
        }
        return { ok: true, authCtx: authCtx };
      }
    }
    return deny('🔐 權限不足：僅管理員可維護後台帳號（承辦人僅可維護所屬站點作業員）');
  }
  if (act === 'deleteUser') {
    if (isSuper) return { ok: true, authCtx: authCtx };
    if (role === 'organizer') {
      const targetUn = String((payload && payload.username) || '').trim().toLowerCase();
      const meLower = String(authCtx.u || '').trim().toLowerCase();
      const matched = readSheetAsObjects('Users', 'username').find(function (u) {
        return String(u.username || '').trim().toLowerCase() === targetUn;
      });
      if (!matched) return { ok: true, authCtx: authCtx };
      const isOp = String(matched.role || '').trim().toLowerCase() === 'operator';
      const par = String(matched.parentOrganizer || '').trim().toLowerCase();
      if (isOp && par === meLower) {
        return { ok: true, authCtx: authCtx };
      }
    }
    return deny('🔐 權限不足：無法刪除非所屬作業員帳號');
  }

  // 4. 承辦人以上管理動作
  const orgActions = {
    saveEvent: true, deleteEvent: true, restoreSingleEvent: true, updateEventPhotoAlbum: true,
    saveCategory: true, deleteCategory: true,
    saveStation: true, deleteStation: true,
    saveParticipant: true, deleteParticipant: true,
    markBundlePaid: true, triggerGunStart: true, adjustTimingLog: true, clearEventTimingLogs: true,
    replyEventComment: true, toggleCommentStatus: true
  };
  if (orgActions[act]) {
    return isAdminOrOrg ? { ok: true, authCtx: authCtx } : deny('🔐 此操作僅限活動承辦人或管理員執行，請重新登入');
  }

  // 5. 站點作業員以上動作（兼顧選手自助寫卡報到之最小權限白名單，強制驗簽 selfToken 防未授權竄改）
  if (act === 'updateParticipant') {
    if (isStaff) return { ok: true, authCtx: authCtx };
    const selfCtx = verifySelfRunnerToken_(payload && payload.selfToken);
    if (selfCtx && isSelfCheckinPayloadOnly_(payload)) {
      const targetPid = String(payload.participantId || '').trim();
      const isOwnUpdate = targetPid === String(selfCtx.u || '').trim();
      const isClearConflictChip = String(payload.chipUid || '') === '' && !payload.checkinStatus;
      if (isOwnUpdate || isClearConflictChip) {
        return { ok: true, authCtx: selfCtx };
      }
    }
    return deny('🔐 權限不足：修改選手報名或報到晶片資料須登入工作人員帳號或完成選手本人驗證');
  }
  if (act === 'batchUpdateParticipants') {
    if (isStaff) return { ok: true, authCtx: authCtx };
    const selfCtx = verifySelfRunnerToken_(payload && payload.selfToken);
    const upds = Array.isArray(payload && payload.updates) ? payload.updates : [];
    if (selfCtx && upds.length > 0 && upds.every(function (u) {
      if (!isSelfCheckinPayloadOnly_(u)) return false;
      const targetPid = String(u.participantId || '').trim();
      const isOwnUpdate = targetPid === String(selfCtx.u || '').trim();
      const isClearConflictChip = String(u.chipUid || '') === '' && !u.checkinStatus;
      return isOwnUpdate || isClearConflictChip;
    })) {
      return { ok: true, authCtx: selfCtx };
    }
    return deny('🔐 權限不足：批次更新選手資料須登入工作人員帳號或完成選手本人驗證');
  }
  if (act === 'batchUploadLogs') {
    if (isStaff) return { ok: true, authCtx: authCtx };
    const selfCtx = verifySelfRunnerToken_(payload && payload.selfToken);
    const logs = Array.isArray(payload && payload.timingLogs) ? payload.timingLogs : [];
    const allSelfCheckin = Boolean(selfCtx) && logs.length > 0 && logs.every(function (l) {
      return l &&
        String(l.stationCode || '').trim().toUpperCase() === 'CHECKIN' &&
        String(l.operator || '').trim() === 'self_service' &&
        String(l.eventId || '').trim() === String(selfCtx.e || '').trim() &&
        String(l.bibNumber || '').trim().toUpperCase() === String(selfCtx.b || '').trim().toUpperCase();
    });
    if (allSelfCheckin) return { ok: true, authCtx: selfCtx };
    return deny('🔐 權限不足：上傳站點計時感應紀錄須登入站點工作人員帳號或完成選手本人驗證');
  }
  if (act === 'batchSyncTiming') {
    if (isStaff) return { ok: true, authCtx: authCtx };
    const selfCtx = verifySelfRunnerToken_(payload && payload.selfToken);
    if (selfCtx) {
      const upds = Array.isArray(payload && payload.participantUpdates) ? payload.participantUpdates : [];
      const logs = Array.isArray(payload && payload.timingLogs) ? payload.timingLogs : [];
      const updsOk = upds.every(function (u) {
        if (!isSelfCheckinPayloadOnly_(u)) return false;
        const targetPid = String(u.participantId || '').trim();
        const isOwnUpdate = targetPid === String(selfCtx.u || '').trim();
        const isClearConflictChip = String(u.chipUid || '') === '' && !u.checkinStatus;
        return isOwnUpdate || isClearConflictChip;
      });
      const logsOk = logs.every(function (l) {
        return l &&
          String(l.stationCode || '').trim().toUpperCase() === 'CHECKIN' &&
          String(l.operator || '').trim() === 'self_service' &&
          String(l.eventId || '').trim() === String(selfCtx.e || '').trim() &&
          String(l.bibNumber || '').trim().toUpperCase() === String(selfCtx.b || '').trim().toUpperCase();
      });
      if ((upds.length > 0 || logs.length > 0) && updsOk && logsOk) {
        return { ok: true, authCtx: selfCtx };
      }
    }
    return deny('🔐 權限不足：站點感應批次同步須登入站點工作人員帳號或完成選手本人驗證');
  }

  return isStaff ? { ok: true, authCtx: authCtx } : deny();
}

function assertExistingRowOwnership_(sheetName, keyField, rowObj, authCtx) {
  if (!authCtx || String(authCtx.r || '').trim().toLowerCase() === 'super_admin') return { ok: true };
  const keyVal = String((rowObj && rowObj[keyField]) || '').trim();
  if (!keyVal) return { ok: true };
  const rows = readSheetAsObjects(sheetName, keyField);
  const existing = rows.find(function (r) { return String(r[keyField] || '').trim() === keyVal; });
  if (existing && existing.eventId) {
    return assertEventOwnership_(authCtx, existing.eventId);
  }
  return { ok: true };
}

function assertEventOwnership_(authCtx, eventId, opts) {
  const allowOperator = Boolean(opts && opts.allowOperator);
  if (!authCtx || !authCtx.r) {
    return { ok: false, code: 'AUTH_REQUIRED', error: '🔐 權限驗證失敗，請重新登入' };
  }
  const role = String(authCtx.r || '').trim().toLowerCase();
  if (role === 'super_admin') return { ok: true };
  const evId = String(eventId || '').trim();
  if (!evId) return { ok: false, error: '缺少活動代碼 eventId' };
  if (role === 'operator') {
    if (!allowOperator) return { ok: false, error: '🔐 權限不足：站點作業員不可執行此管理操作' };
    const allowedEv = String(authCtx.e || '').trim();
    if (allowedEv === 'ALL' || allowedEv === evId) return { ok: true };
    return { ok: false, error: '🔐 權限隔離：此站點作業員無權操作其他活動資料' };
  }
  if (role === 'organizer') {
    const events = readSheetAsObjects('Events', 'eventId');
    const ev = events.find(function (e) { return String(e.eventId || '').trim() === evId; });
    if (!ev) return { ok: true, isNewEvent: true };
    const owner = String(ev.ownerUsername || '').trim().toLowerCase();
    const me = String(authCtx.u || '').trim().toLowerCase();
    if (owner && owner !== me) {
      return { ok: false, error: '⛔ 權限隔離：僅限活動承辦人本人或最高管理員操作此活動資料' };
    }
    return { ok: true, event: ev };
  }
  return { ok: false, code: 'FORBIDDEN', error: '🔐 無權限執行此操作' };
}

const READ_ONLY_POST_ACTIONS_ = {
  getBootstrapData: true,
  getTimingDelta: true,
  authLogin: true,
  stationLogin: true,
  refreshAuthToken: true,
  memberLogin: true,
  verifySelfRunner: true,
  verifyLookupRunner: true,
  getPayuniSecret: true,
  getEventComments: true,
  getGroupDraftMemberSelf: true,
  getGroupDraftLeaderView: true
};

function doPost(e) {
  let lock = null;
  let lockAcquired = false;
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const action = String(payload.action || '');
    const authCheck = checkPostActionAuth_(action, payload);
    if (!authCheck.ok) {
      return jsonResponse(authCheck);
    }
    const isReadOnlyPost = Boolean(READ_ONLY_POST_ACTIONS_[action]);
    if (!isReadOnlyPost) {
      lock = LockService.getScriptLock();
      lock.waitLock(20000);
      lockAcquired = true;
    }
    let result = { ok: false, error: 'Unknown POST action: ' + action };

    switch (action) {
      case 'getBootstrapData': {
        const noCache = String(payload.nocache || '') === '1' || payload.nocache === true;
        const clientHistoryVer = String(payload.historyVer || '').trim();
        const skipHistory = String(payload.skipHistory || '') === '1' || payload.skipHistory === true;
        const liteMode = String(payload.lite || '') === '1' || payload.lite === true;
        const tok = String(payload.authToken || payload.token || '').trim();
        const clientDataVer = String(payload.dataVer || '').trim();
        result = handleGetBootstrapData(payload.eventId || '', noCache, clientHistoryVer, skipHistory, tok, liteMode, clientDataVer);
        break;
      }
      case 'getTimingDelta': {
        const noCache = String(payload.nocache || '') === '1' || payload.nocache === true;
        const tok = String(payload.authToken || payload.token || '').trim();
        const clientDataVer = String(payload.dataVer || '').trim();
        const sinceLogCount = payload.sinceLogCount !== undefined && payload.sinceLogCount !== '' ? Number(payload.sinceLogCount) : -1;
        const clientEpoch = String(payload.deltaEpoch || '').trim();
        const clientPartVer = String(payload.partVer || '').trim();
        result = handleGetTimingDelta(payload.eventId || '', noCache, tok, clientDataVer, sinceLogCount, clientEpoch, clientPartVer);
        break;
      }
      case 'authLogin':
        result = handleAuthLogin(payload); break;
      case 'stationLogin':
        result = handleStationLogin(payload); break;
      case 'refreshAuthToken':
        result = handleRefreshAuthToken(authCheck.authCtx); break;
      case 'memberLogin':
        result = handleMemberLogin(payload); break;
      case 'memberForgotPassword':
        result = handleMemberForgotPassword(payload); break;
      case 'verifySelfRunner':
        result = handleVerifySelfRunner(payload); break;
      case 'verifyLookupRunner':
        result = handleVerifyLookupRunner(payload); break;
      case 'registerRunner':
        result = handleRegisterRunner(payload, authCheck.authCtx); break;
      case 'updateSelfRegistration':
        result = handleUpdateSelfRegistration(payload); break;
      case 'payuniConfirm':
        result = handlePayuniConfirm(payload); break;
      case 'getPayuniSecret':
        result = handleGetPayuniSecret(payload); break;
      case 'rotatePayuniTradeNo':
        result = handleRotatePayuniTradeNo(payload); break;
      case 'batchUploadLogs':
        result = handleBatchUploadLogs(payload, authCheck.authCtx); break;
      case 'batchSyncTiming':
        result = handleBatchSyncTiming(payload, authCheck.authCtx); break;
      case 'updateParticipant':
        result = handleUpdateParticipant(payload, authCheck.authCtx); break;
      case 'saveParticipant': {
        const pObj = payload.participant || payload;
        const ownChk = assertEventOwnership_(authCheck.authCtx, pObj && pObj.eventId);
        if (!ownChk.ok) { result = ownChk; break; }
        const exOwnChk = assertExistingRowOwnership_('Participants', 'participantId', pObj, authCheck.authCtx);
        if (!exOwnChk.ok) { result = exOwnChk; break; }
        result = handleUpsertRow('Participants', 'participantId', pObj); break;
      }
      case 'reportRunnerDnf':
        result = handleReportRunnerDnf(payload, authCheck.authCtx); break;
      case 'applySelfDowngrade':
        result = handleApplySelfDowngrade(payload); break;
      case 'deleteParticipant':
        result = handleDeleteParticipant(payload, authCheck.authCtx); break;
      case 'batchUpdateParticipants':
        result = handleBatchUpdateParticipants(payload, authCheck.authCtx); break;
      case 'markBundlePaid':
        result = handleMarkBundlePaid(payload, authCheck.authCtx); break;
      case 'updateBundleLast5':
        result = handleUpdateBundleLast5(payload); break;
      case 'updateGroupLast5':
        result = handleUpdateGroupLast5(payload); break;
      case 'createGroupDraft':
        result = handleCreateGroupDraft(payload); break;
      case 'upsertGroupDraftMember':
        result = handleUpsertGroupDraftMember(payload); break;
      case 'getGroupDraftMemberSelf':
        result = handleGetGroupDraftMemberSelf(payload); break;
      case 'getGroupDraftLeaderView':
        result = handleGetGroupDraftLeaderView(payload); break;
      case 'removeGroupDraftMember':
        result = handleRemoveGroupDraftMember(payload); break;
      case 'cancelGroupDraft':
        result = handleCancelGroupDraft(payload); break;
      case 'submitGroupDraft':
        result = handleSubmitGroupDraft(payload); break;
      case 'triggerGunStart': {
        const ownChk = assertEventOwnership_(authCheck.authCtx, payload.eventId);
        if (!ownChk.ok) { result = ownChk; break; }
        result = handleTriggerGunStart(payload); break;
      }
      case 'saveEvent':
        result = handleSaveEvent(payload, authCheck.authCtx); break;
      case 'updateEventPhotoAlbum': {
        const ownChk = assertEventOwnership_(authCheck.authCtx, payload.eventId);
        if (!ownChk.ok) { result = ownChk; break; }
        result = handleUpdateEventPhotoAlbum(payload); break;
      }
      case 'getEventComments':
        result = handleGetEventComments(payload, authCheck.authCtx); break;
      case 'addEventComment':
        result = handleAddEventComment(payload); break;
      case 'updateOrDeleteComment':
        result = handleUpdateOrDeleteComment(payload); break;
      case 'replyEventComment':
        result = handleReplyEventComment(payload, authCheck.authCtx); break;
      case 'toggleCommentStatus':
        result = handleToggleCommentStatus(payload, authCheck.authCtx); break;
      case 'deleteEvent':
        result = handleDeleteEvent(payload, authCheck.authCtx); break;
      case 'restoreSingleEvent':
        result = handleRestoreSingleEvent(payload, authCheck.authCtx); break;
      case 'saveCategory': {
        const cObj = payload.category || {};
        const ownChk = assertEventOwnership_(authCheck.authCtx, cObj.eventId);
        if (!ownChk.ok) { result = ownChk; break; }
        const exOwnChk = assertExistingRowOwnership_('Categories', 'catId', cObj, authCheck.authCtx);
        if (!exOwnChk.ok) { result = exOwnChk; break; }
        result = handleUpsertRow('Categories', 'catId', cObj); break;
      }
      case 'deleteCategory':
        result = handleDeleteCategory(payload, authCheck.authCtx); break;
      case 'saveStation': {
        const sObj = Object.assign({}, payload.station || {});
        const ownChk = assertEventOwnership_(authCheck.authCtx, sObj.eventId);
        if (!ownChk.ok) { result = ownChk; break; }
        const exOwnChk = assertExistingRowOwnership_('Stations', 'stationId', sObj, authCheck.authCtx);
        if (!exOwnChk.ok) { result = exOwnChk; break; }
        // 永久防洗白：空字串 passcode 一律不覆蓋 Google 試算表既有站點密碼
        if (Object.prototype.hasOwnProperty.call(sObj, 'passcode') && !String(sObj.passcode || '').replace(/^'+/, '').trim()) {
          delete sObj.passcode;
        }
        result = handleUpsertRow('Stations', 'stationId', sObj); break;
      }
      case 'deleteStation':
        result = handleDeleteStation(payload, authCheck.authCtx); break;
      case 'saveUser': {
        const uObj = Object.assign({}, payload.user || {});
        if (authCheck.authCtx && String(authCheck.authCtx.r || '').toLowerCase() === 'organizer') {
          uObj.role = 'operator';
          uObj.parentOrganizer = authCheck.authCtx.u;
          const targetAllowedEv = String(uObj.allowedEventId || '').trim();
          if (!targetAllowedEv || targetAllowedEv.toUpperCase() === 'ALL') {
            result = { ok: false, error: '🔐 權限隔離：承辦人建立作業員帳號必須指定本人名下單一活動（禁止設為 ALL）' };
            break;
          }
          const ownChk = assertEventOwnership_(authCheck.authCtx, targetAllowedEv);
          if (!ownChk.ok) { result = ownChk; break; }
        }
        const rawPw = String((payload && payload.plainPassword) || uObj.passwordHash || '').trim();
        if (rawPw) {
          uObj.passwordHash = rawPw.indexOf('sh2$') === 0 ? rawPw : hashPasswordSaltedServer_(rawPw);
        } else {
          const allU = readSheetAsObjects('Users', 'username');
          const exU = allU.find(function (u) {
            return String(u.username || '').trim().toLowerCase() === String(uObj.username || '').trim().toLowerCase();
          });
          if (exU && exU.passwordHash) uObj.passwordHash = exU.passwordHash;
        }
        result = handleUpsertRow('Users', 'username', uObj); break;
      }
      case 'deleteUser':
        result = handleDeleteUser(payload); break;
      case 'saveMember':
        result = handleSaveMember(payload, authCheck.authCtx); break;
      case 'deleteMember':
        result = handleDeleteMember(payload, authCheck.authCtx); break;
      case 'saveGlobalConfig':
        result = handleSaveGlobalConfig(payload); break;
      case 'saveAnnouncement':
        result = handleSaveAnnouncement(payload); break;
      case 'deleteAnnouncement':
        result = handleDeleteAnnouncement(payload); break;
      case 'adjustTimingLog': {
        const lObj = payload.log || {};
        const ownChk = assertEventOwnership_(authCheck.authCtx, lObj.eventId);
        if (!ownChk.ok) { result = ownChk; break; }
        result = handleAdjustTimingLog(lObj); break;
      }
      case 'clearEventTimingLogs': {
        const ownChk = assertEventOwnership_(authCheck.authCtx, payload.eventId);
        if (!ownChk.ok) { result = ownChk; break; }
        result = handleClearEventTimingLogs(payload, authCheck.authCtx); break;
      }
      case 'batchImportHistory':
        result = handleBatchImportHistory(payload); break;
      case 'saveHistory':
        result = handleUpsertRow('HistoryResults', 'historyId', payload.history); break;
      case 'deleteHistoryEvent':
        result = handleDeleteHistoryEvent(payload); break;
      case 'batchDeleteHistoryEvents':
        result = handleBatchDeleteHistoryEvents(payload); break;
      case 'adminBatchUpdateSheet':
        result = handleAdminBatchUpdateSheet(payload); break;
      case 'resetCleanPlatform':
        result = handleResetCleanPlatform(); break;
      case 'pruneFinishedEventLogs':
        result = handlePruneFinishedEventLogs(payload, authCheck.authCtx); break;
      default:
        return jsonResponse(result);
    }
    if (result && result.ok && !isReadOnlyPost) {
      const prevDataVer = getCacheVersion();
      invalidateReadCache();
      invalidateTimingFastCache_(action, payload, result);
      if (action !== 'batchUploadLogs' && action !== 'batchSyncTiming' && action !== 'batchUpdateParticipants') {
        const affectedEvId = String(
          (payload && (payload.eventId || (payload.log && payload.log.eventId) || (payload.participant && payload.participant.eventId) || (payload.event && payload.event.eventId) || (payload.category && payload.category.eventId) || (payload.station && payload.station.eventId))) ||
          (result && result.eventId) || ''
        ).trim();
        const nonEventGlobalActions = {
          saveGlobalConfig: true, saveAnnouncement: true, deleteAnnouncement: true,
          saveUser: true, deleteUser: true, saveMember: true, deleteMember: true,
          batchImportHistory: true, saveHistory: true, deleteHistoryEvent: true, batchDeleteHistoryEvents: true,
          addEventComment: true, updateOrDeleteComment: true, replyEventComment: true, toggleCommentStatus: true,
          createGroupDraft: true, upsertGroupDraftMember: true, removeGroupDraftMember: true, cancelGroupDraft: true
        };
        if (!nonEventGlobalActions[action]) {
          if (affectedEvId) {
            invalidateEventTimingHotCache_(affectedEvId, true);
          } else {
            invalidateAllEventTimingHotCaches_();
          }
        }
      }
      result.prevDataVer = prevDataVer;
      result.dataVer = getCacheVersion();
      if (
        action === 'batchImportHistory' ||
        action === 'saveHistory' ||
        action === 'deleteHistoryEvent' ||
        action === 'batchDeleteHistoryEvents' ||
        action === 'resetCleanPlatform' ||
        (action === 'adminBatchUpdateSheet' && String(payload.sheetName || '').trim() === 'HistoryResults')
      ) {
        const prevHisVer = getHistoryVersion();
        const nextHisVer = bumpHistoryVersion();
        result.prevHistoryVersion = prevHisVer;
        result.historyVersion = nextHisVer;
      }
    }
    return jsonResponse(result);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  } finally {
    if (lockAcquired && lock) {
      try { lock.releaseLock(); } catch (_) {}
    }
  }
}

/* ============================================================================
 * 4. 伺服器端讀取快取（支援分塊快取 + 歷屆資料版本戳增量同步，寫入自動失效）
 * ============================================================================ */

function getCacheVersion() {
  try {
    return CacheService.getScriptCache().get('TUR_CACHE_VER') || '1';
  } catch (_) { return '1'; }
}

function getHistoryVersion() {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get('TUR_HIS_VER');
    if (cached) return cached;
    const props = PropertiesService.getScriptProperties();
    let ver = props.getProperty('TUR_HIS_VER');
    if (!ver) {
      ver = '1';
      props.setProperty('TUR_HIS_VER', ver);
    }
    cache.put('TUR_HIS_VER', ver, 21600);
    return ver;
  } catch (_) { return '1'; }
}

function bumpHistoryVersion() {
  try {
    const next = String(Date.now());
    PropertiesService.getScriptProperties().setProperty('TUR_HIS_VER', next);
    CacheService.getScriptCache().put('TUR_HIS_VER', next, 21600);
    return next;
  } catch (_) { return String(Date.now()); }
}

function getReadCache(key) {
  try {
    const cache = CacheService.getScriptCache();
    const isHisKey = String(key || '').indexOf('HIS_') === 0;
    const prefix = isHisKey ? ('TUR_' + key) : ('TUR_V' + getCacheVersion() + '_' + key);
    const metaRaw = cache.get(prefix + '__META');
    if (metaRaw) {
      const meta = JSON.parse(metaRaw);
      const count = Number(meta && meta.chunks) || 0;
      if (count > 0 && count <= 30) {
        const keys = [];
        for (let i = 0; i < count; i++) keys.push(prefix + '__C' + i);
        const batch = cache.getAll(keys);
        let joined = '';
        for (let i = 0; i < count; i++) {
          const part = batch[keys[i]];
          if (typeof part !== 'string') return null;
          joined += part;
        }
        return JSON.parse(joined);
      }
      return null;
    }
    const raw = cache.get(prefix);
    return raw ? JSON.parse(raw) : null;
  } catch (_) { return null; }
}

function setReadCache(key, obj, ttlSec) {
  try {
    const cache = CacheService.getScriptCache();
    const isHisKey = String(key || '').indexOf('HIS_') === 0;
    const prefix = isHisKey ? ('TUR_' + key) : ('TUR_V' + getCacheVersion() + '_' + key);
    const raw = JSON.stringify(obj);
    const ttl = ttlSec || 30;
    // GAS CacheService 單鍵上限為 100KB UTF-8 bytes（中文每字最多 3 bytes），採 30,000 字元安全閾值防止靜默寫入失敗
    if (raw.length < 30000) {
      cache.put(prefix, raw, ttl);
      return;
    }
    const chunkSize = 30000;
    const chunks = Math.ceil(raw.length / chunkSize);
    if (chunks <= 30) {
      const payloadMap = {};
      for (let i = 0; i < chunks; i++) {
        payloadMap[prefix + '__C' + i] = raw.slice(i * chunkSize, (i + 1) * chunkSize);
      }
      payloadMap[prefix + '__META'] = JSON.stringify({ chunks: chunks });
      cache.putAll(payloadMap, ttl);
    }
  } catch (_) {}
}

function invalidateReadCache() {
  try {
    const next = String(Date.now());
    CacheService.getScriptCache().put('TUR_CACHE_VER', next, 21600);
  } catch (_) {}
}

/* ============================================================================
 * 4B. 伺服器端身分驗證、時效簽章 Token 與分級個資遮罩（OPT-1 / OPT-6）
 * ============================================================================ */

let _MEM_AUTH_SECRET_ = '';
const _MEM_PUB_HASH_CACHE_ = {};

function getAuthSecret_() {
  if (_MEM_AUTH_SECRET_) return _MEM_AUTH_SECRET_;
  const props = PropertiesService.getScriptProperties();
  let sec = props.getProperty('TUR_AUTH_SECRET');
  if (!sec || sec.length < 24) {
    sec = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('TUR_AUTH_SECRET', sec);
  }
  _MEM_AUTH_SECRET_ = sec;
  return sec;
}

function bytesToHex_(bytes) {
  return bytes.map(function (b) {
    const v = b < 0 ? b + 256 : b;
    return (v < 16 ? '0' : '') + v.toString(16);
  }).join('');
}

function sha256HexServer_(str) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(str || ''), Utilities.Charset.UTF_8);
  return bytesToHex_(digest);
}

function signAuthToken_(payloadObj) {
  const secret = getAuthSecret_();
  const body = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  const sigBytes = Utilities.computeHmacSha256Signature(body, secret);
  const sig = bytesToHex_(sigBytes);
  return body + '.' + sig;
}

function constantTimeEqual_(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (!sa || sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function hashPasswordSaltedServer_(plain) {
  const p = String(plain || '').trim();
  if (!p) return '';
  if (p.indexOf('sh2$') === 0) return p;
  const salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  const digest = bytesToHex_(Utilities.computeHmacSha256Signature(salt + ':' + p, getAuthSecret_()));
  return 'sh2$' + salt + '$' + digest;
}

function verifyPasswordServer_(plain, stored) {
  const p = String(plain || '').trim();
  const s = String(stored || '').trim();
  if (!p || !s) return false;
  if (s.indexOf('sh2$') === 0) {
    const parts = s.split('$');
    if (parts.length !== 3) return false;
    const expected = bytesToHex_(Utilities.computeHmacSha256Signature(parts[1] + ':' + p, getAuthSecret_()));
    return constantTimeEqual_(parts[2], expected);
  }
  if (/^[0-9a-f]{64}$/i.test(s)) {
    const h = sha256HexServer_(p).toLowerCase();
    const hUpper = sha256HexServer_(p.toUpperCase()).toLowerCase();
    return constantTimeEqual_(s.toLowerCase(), h) || constantTimeEqual_(s.toLowerCase(), hUpper);
  }
  return constantTimeEqual_(s, p);
}

function sanitizePublicStation_(st) {
  const copy = Object.assign({}, st || {});
  copy.hasPasscode = Boolean(String(copy.passcode || '').trim());
  copy.passcode = '';
  return copy;
}

function stripPasswordHashObj_(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const copy = Object.assign({}, obj);
  copy.hasPassword = Boolean(String(copy.passwordHash || '').trim());
  copy.passwordHash = '';
  return copy;
}

function verifyAuthToken_(token) {
  try {
    const raw = String(token || '').trim();
    if (!raw || raw.indexOf('.') === -1) return null;
    const parts = raw.split('.');
    if (parts.length !== 2) return null;
    const body = parts[0];
    const sig = parts[1];
    const expected = bytesToHex_(Utilities.computeHmacSha256Signature(body, getAuthSecret_()));
    if (!constantTimeEqual_(sig, expected)) return null;
    const decoded = Utilities.newBlob(Utilities.base64DecodeWebSafe(body)).getDataAsString('UTF-8');
    const obj = JSON.parse(decoded);
    if (!obj || !obj.u || !obj.r || !obj.exp || Date.now() > Number(obj.exp)) return null;
    return obj;
  } catch (_) {
    return null;
  }
}

function isUserEnabledServer_(u) {
  if (!u) return false;
  const v = u.enabled;
  if (v === false || v === 0 || String(v).trim() === '0' || String(v).trim().toLowerCase() === 'false') return false;
  return true;
}

function sanitizePublicParticipant_(p) {
  let safeCf = '';
  try {
    const cf = p.customFieldsJson ? JSON.parse(String(p.customFieldsJson)) : null;
    if (cf && typeof cf === 'object') {
      const keep = {};
      if (cf.downgrade) keep.downgrade = cf.downgrade;
      if (cf.dnf && typeof cf.dnf === 'object') {
        // 嚴格隱私隔離：公開端僅保留棄賽時間／文字備註，絕不外洩 GPS 座標
        keep.dnf = {
          dnfAt: cf.dnf.dnfAt || '',
          dnfNote: cf.dnf.dnfNote || '',
          source: cf.dnf.source || ''
        };
      }
      if (Object.keys(keep).length) safeCf = JSON.stringify(keep);
    }
  } catch (_) {}
  return {
    participantId: p.participantId || '',
    eventId: p.eventId || '',
    catId: p.catId || '',
    bibNumber: p.bibNumber || '',
    groupCode: p.groupCode || '',
    groupName: p.groupName || '',
    groupRole: p.groupRole || '',
    name: p.name || '',
    gender: p.gender || '',
    nationality: p.nationality || 'TWN',
    payStatus: p.payStatus || 'UNPAID',
    checkinStatus: p.checkinStatus || 'pending',
    raceStatus: p.raceStatus || 'dns',
    penaltySeconds: Number(p.penaltySeconds || 0),
    chipUid: '',
    hasChip: Boolean(String(p.chipUid || '').trim()),
    createdAt: p.createdAt || '',
    customFieldsJson: safeCf,
    memberId: p.memberId || ''
  };
}

function opaquePublicIdHash_(rawHash) {
  const s = String(rawHash || '').trim().toLowerCase();
  if (!s) return '';
  if (_MEM_PUB_HASH_CACHE_[s]) return _MEM_PUB_HASH_CACHE_[s];
  const hashed = bytesToHex_(Utilities.computeHmacSha256Signature('PUB_ID::' + s, getAuthSecret_()));
  _MEM_PUB_HASH_CACHE_[s] = hashed;
  return hashed;
}

function sanitizePublicHistoryRow_(h) {
  if (!h || typeof h !== 'object') return h;
  const copy = Object.assign({}, h);
  copy.idCardHash = opaquePublicIdHash_(h.idCardHash);
  return copy;
}

function sanitizePublicTimingLog_(l) {
  if (!l || typeof l !== 'object') return l;
  const copy = Object.assign({}, l);
  copy.idCardHash = '';
  return copy;
}

function sanitizePublicGlobalConfig_(list) {
  return (list || []).filter(function (g) {
    const k = String(g && g.configKey || '').trim().toLowerCase();
    if (!k) return false;
    if (/hashkey|hashiv|secret|token|password|adminemail/.test(k)) return false;
    return true;
  });
}

function sanitizeAdminGlobalConfig_(list) {
  return (list || []).map(function (g) {
    const copy = Object.assign({}, g || {});
    const k = String(copy.configKey || '').trim().toLowerCase();
    if (/hashkey|hashiv|secret/.test(k) && String(copy.configValue || '').trim()) {
      copy.configValue = maskPayuniSecretServer_(copy.configValue);
    }
    return copy;
  });
}

function handleAuthLogin(payload) {
  const un = String(payload && payload.username || '').trim().toLowerCase();
  const pw = String(payload && payload.password || '').trim();
  const requestedEventId = String(payload && payload.eventId || '').trim();
  if (!un || !pw) return { ok: false, error: '請輸入帳號與密碼' };

  const users = readSheetAsObjects('Users', 'username');
  const matched = users.find(function (u) {
    return String(u.username || '').trim().toLowerCase() === un;
  });
  if (!matched) return { ok: false, error: '查無此帳號，請確認帳號拼字是否正確' };
  if (!isUserEnabledServer_(matched)) return { ok: false, error: '🔒 此帳號目前已停用，請洽管理員啟用' };

  const role = String(matched.role || '').trim().toLowerCase();
  if (role === 'operator' && requestedEventId && matched.allowedEventId && matched.allowedEventId !== 'ALL' && String(matched.allowedEventId) !== requestedEventId) {
    return { ok: false, error: '🔒 此作業員帳號不屬於目前選擇的活動' };
  }

  const storedPw = String(matched.passwordHash || '').trim();
  if (!verifyPasswordServer_(pw, storedPw)) {
    return { ok: false, error: '密碼錯誤，請重新輸入' };
  }

  const exp = Date.now() + 24 * 3600 * 1000;
  const token = signAuthToken_({
    u: matched.username,
    r: role,
    e: matched.allowedEventId || 'ALL',
    s: matched.allowedStation || 'ALL',
    exp: exp
  });

  return {
    ok: true,
    token: token,
    exp: exp,
    isDefaultWeakPassword: storedPw === '1234' || storedPw === '1357' || storedPw === 'Tur@2026' || pw === '1234' || pw === '1357' || pw === 'Tur@2026',
    user: {
      username: matched.username,
      displayName: matched.displayName || matched.username,
      role: role,
      parentOrganizer: matched.parentOrganizer || '',
      allowedEventId: matched.allowedEventId || 'ALL',
      allowedStation: matched.allowedStation || 'ALL',
      enabled: 1,
      email: matched.email || ''
    }
  };
}

/**
 * 站點專屬密碼登入（強制驗證活動存在與主辦設定密碼／所屬作業員密碼，徹底移除 1234 萬用後門）
 */
function handleStationLogin(payload) {
  const eventId = String(payload && payload.eventId || '').trim();
  const stationId = String(payload && payload.stationId || '').trim();
  const reqCode = String(payload && payload.stationCode || '').trim().toUpperCase();
  const pw = String(payload && payload.passcode || payload && payload.password || '').trim();
  if (!eventId) return { ok: false, error: '請先選擇執勤活動' };
  if (!stationId && !reqCode) return { ok: false, error: '請先點選執勤站點' };
  if (!pw) return { ok: false, error: '請輸入站點密碼' };

  const allEvents = readSheetAsObjects('Events', 'eventId');
  const evExists = allEvents.some(function (e) { return String(e.eventId || '').trim() === eventId; });
  if (!evExists) return { ok: false, error: '查無此活動資料，無法登入站點' };

  const allStations = readSheetAsObjects('Stations', 'stationId');
  const evStations = allStations.filter(function (s) { return String(s.eventId || '').trim() === eventId; });
  let st = null;
  if (stationId) {
    st = evStations.find(function (s) { return String(s.stationId || '').trim() === stationId; }) || null;
  }
  if (!st && reqCode) {
    st = evStations.find(function (s) { return String(s.stationCode || '').trim().toUpperCase() === reqCode; }) || null;
  }

  const stCode = st ? String(st.stationCode || '').trim().toUpperCase() : reqCode;
  if (!st && stCode !== 'WRITER') {
    return { ok: false, error: '查無此活動之站點資料' };
  }

  let matched = false;
  let hasConfiguredPass = false;
  const cleanStoredPass = function (raw) { return String(raw || '').replace(/^'+/, '').trim(); };
  const stPass = st ? cleanStoredPass(st.passcode) : '';
  if (stPass) {
    hasConfiguredPass = true;
    matched = verifyPasswordServer_(pw, stPass);
  } else {
    // 虛擬 WRITER 站或未設單獨站碼時，須通過 CHECKIN 站密碼或專屬作業員帳號密碼驗證（嚴禁預設 1234 繞過）
    if (stCode === 'WRITER') {
      const chkSt = evStations.find(function (s) { return String(s.stationCode || '').trim().toUpperCase() === 'CHECKIN'; });
      const chkPass = chkSt ? cleanStoredPass(chkSt.passcode) : '';
      if (chkPass) {
        hasConfiguredPass = true;
        if (verifyPasswordServer_(pw, chkPass)) matched = true;
      }
    }
    if (!matched) {
      const users = readSheetAsObjects('Users', 'username');
      const scopedOps = users.filter(function (u) {
        if (String(u.role || '').trim().toLowerCase() !== 'operator' || !isUserEnabledServer_(u)) return false;
        const uEv = String(u.allowedEventId || 'ALL').trim();
        const uSt = String(u.allowedStation || '').trim().toUpperCase();
        if (uEv !== eventId && uEv !== 'ALL') return false;
        return uSt === stCode || uSt === 'ALL';
      });
      if (scopedOps.length > 0) hasConfiguredPass = true;
      const legacyOp = scopedOps.find(function (u) { return verifyPasswordServer_(pw, u.passwordHash); });
      if (legacyOp) matched = true;
    }
  }

  if (!matched) {
    if (!hasConfiguredPass) {
      if (stCode === 'WRITER') {
        return { ok: false, error: '此站（發卡寫入站 WRITER）共用 CHECKIN 報到站密碼，目前 CHECKIN 尚未設定密碼；請承辦人至「晶片起跑 → 站點設定」點選「🔑 一鍵設定全站密碼」' };
      }
      return { ok: false, error: '此站（' + stCode + '）尚未設定站點密碼，請承辦人至「晶片起跑 → 站點設定」點選「🔑 一鍵設定全站密碼」' };
    }
    return { ok: false, error: '站點密碼錯誤（' + stCode + '），請確認大小寫與數字後重新輸入' };
  }

  const displayName = st ? (st.name || stCode) : '發卡寫入站';
  const virtualUser = 'ST-' + stCode;
  const exp = Date.now() + 24 * 3600 * 1000;
  const token = signAuthToken_({
    u: virtualUser,
    r: 'operator',
    e: eventId,
    s: stCode,
    exp: exp
  });

  return {
    ok: true,
    token: token,
    exp: exp,
    station: st ? sanitizePublicStation_(st) : { stationId: 'WRITER', eventId: eventId, stationCode: 'WRITER', name: '發卡寫入站' },
    user: {
      username: virtualUser,
      displayName: displayName,
      role: 'operator',
      parentOrganizer: '',
      allowedEventId: eventId,
      allowedStation: stCode,
      enabled: 1
    }
  };
}

/**
 * 憑證無感續期（僅限尚未過期之有效工作人員 Token，避免賽前設定到隔日執勤中途斷線）
 */
function handleRefreshAuthToken(authCtx) {
  if (!authCtx || !authCtx.u || !authCtx.r) {
    return { ok: false, code: 'AUTH_REQUIRED', error: '🔐 登入憑證已過期，請重新登入' };
  }
  const role = String(authCtx.r || '').trim().toLowerCase();
  const username = String(authCtx.u || '').trim();
  const eventId = String(authCtx.e || 'ALL').trim();
  const station = String(authCtx.s || 'ALL').trim();

  if (role === 'operator' && username.indexOf('ST-') === 0) {
    if (eventId && eventId !== 'ALL') {
      const allEvents = readSheetAsObjects('Events', 'eventId');
      const evExists = allEvents.some(function (e) { return String(e.eventId || '').trim() === eventId; });
      if (!evExists) return { ok: false, code: 'AUTH_REQUIRED', error: '🔐 執勤活動已不存在，請重新登入' };
    }
  } else {
    const users = readSheetAsObjects('Users', 'username');
    const matched = users.find(function (u) {
      return String(u.username || '').trim().toLowerCase() === username.toLowerCase();
    });
    if (!matched || !isUserEnabledServer_(matched)) {
      return { ok: false, code: 'AUTH_REQUIRED', error: '🔒 此帳號已停用或不存在，請重新登入' };
    }
  }

  const exp = Date.now() + 24 * 3600 * 1000;
  const token = signAuthToken_({
    u: username,
    r: role,
    e: eventId,
    s: station,
    exp: exp
  });
  return { ok: true, token: token, exp: exp };
}

/**
 * 單場活動隔離還原（承辦人僅能還原本人名下活動；最高管理員可還原任意活動；絕不影響會員與其他活動）
 */
function handleRestoreSingleEvent(payload, authCtx) {
  const ev = payload && payload.event;
  if (!ev || !ev.eventId) return { ok: false, error: '缺少單場備份活動資料 (event.eventId)' };
  const eventId = String(ev.eventId).trim();
  const isSuper = Boolean(authCtx && String(authCtx.r || '').toLowerCase() === 'super_admin');
  const callerUn = String((authCtx && authCtx.u) || '').trim();
  const callerLower = callerUn.toLowerCase();

  const existingEvs = readSheetAsObjects('Events', 'eventId');
  const existing = existingEvs.find(function (e) { return String(e.eventId || '').trim() === eventId; });
  if (!isSuper) {
    const backupOwner = String(ev.ownerUsername || '').trim().toLowerCase();
    if (backupOwner && backupOwner !== callerLower) {
      return { ok: false, error: '⛔ 權限隔離：此備份檔屬於其他承辦人，禁止匯入還原！' };
    }
    if (existing && String(existing.ownerUsername || '').trim() && String(existing.ownerUsername || '').trim().toLowerCase() !== callerLower) {
      return { ok: false, error: '⛔ 權限隔離：雲端既有活動歸屬其他承辦人，禁止覆寫還原！' };
    }
  }

  const restoredEv = Object.assign({}, ev);
  let restoredSchema = {};
  try {
    const parsedSc = JSON.parse(String(restoredEv.formSchemaJson || '{}'));
    if (parsedSc && typeof parsedSc === 'object') restoredSchema = parsedSc;
  } catch (_) {}
  const usesPayuni = String(restoredSchema.paymentMode || '').trim() === 'ONLINE_PAYUNi' ||
    Boolean(ev.payuniConfigured === true || String(ev.payuniConfigured || '').trim().toLowerCase() === 'true') ||
    Boolean(String(restoredEv.payuniMerId || '').trim());
  stripEventPayuniSecretsInPlace_(restoredEv);
  if (!isSuper && callerUn) restoredEv.ownerUsername = callerUn;
  const existingSecrets = readSheetAsObjects('EventPayuniSecrets', 'eventId');
  const existingSec = existingSecrets.find(function (s) { return String(s.eventId || '').trim() === eventId; });
  const hasValidPayuniSecret = Boolean(existingSec && String(existingSec.hashKey || '').trim() && String(existingSec.hashIv || '').trim());
  restoredEv.payuniConfigured = hasValidPayuniSecret;
  const payuniKeyMissing = Boolean(usesPayuni && !hasValidPayuniSecret);

  const cats = (Array.isArray(payload.categories) ? payload.categories : []).filter(function (c) { return c && String(c.eventId || '').trim() === eventId; });
  const sts = (Array.isArray(payload.stations) ? payload.stations : []).filter(function (s) { return s && String(s.eventId || '').trim() === eventId; });
  const parts = (Array.isArray(payload.participants) ? payload.participants : []).filter(function (p) { return p && String(p.eventId || '').trim() === eventId; });
  const logs = (Array.isArray(payload.timingLogs) ? payload.timingLogs : []).filter(function (l) { return l && String(l.eventId || '').trim() === eventId; });

  deleteRowsByFieldValue('Events', 'eventId', eventId);
  deleteRowsByFieldValue('Categories', 'eventId', eventId);
  deleteRowsByFieldValue('Stations', 'eventId', eventId);
  deleteRowsByFieldValue('Participants', 'eventId', eventId);
  deleteRowsByFieldValue('TimingLogs', 'eventId', eventId);

  handleUpsertRow('Events', 'eventId', restoredEv);
  if (cats.length) handleBatchAppendRows('Categories', cats);
  if (sts.length) handleBatchAppendRows('Stations', sts);
  if (parts.length) handleBatchAppendRows('Participants', parts);
  if (logs.length) handleBatchAppendRows('TimingLogs', logs);

  return {
    ok: true,
    eventId: eventId,
    payuniConfigured: restoredEv.payuniConfigured,
    payuniKeyMissing: payuniKeyMissing,
    restored: {
      events: 1,
      categories: cats.length,
      stations: sts.length,
      participants: parts.length,
      timingLogs: logs.length
    }
  };
}

function handleMemberLogin(payload) {
  const idCard = String(payload && payload.idCard || '').trim().toUpperCase();
  const pw = String(payload && payload.password || '').trim();
  if (!idCard || !pw) return { ok: false, error: '請輸入身分證字號與會員密碼' };

  const members = readSheetAsObjects('Members', 'memberId');
  const found = members.find(function (m) {
    if (String(m.idCard || '').trim().toUpperCase() !== idCard) return false;
    return verifyPasswordServer_(pw, m.passwordHash);
  });
  if (!found) return { ok: false, error: '身分證字號或會員密碼錯誤' };

  // 資安防護：若儲存的為舊版明文密碼，登入成功後自動升級為加鹽雜湊（絕不降級回明文）
  const storedPw = String(found.passwordHash || '').trim();
  if (storedPw && storedPw.indexOf('sh2$') !== 0) {
    try {
      const upgraded = Object.assign({}, found, { passwordHash: hashPasswordSaltedServer_(pw), updatedAt: formatNow() });
      handleUpsertRow('Members', 'memberId', upgraded);
    } catch (_) {}
  }

  const memberToken = signAuthToken_({
    u: String(found.memberId || '').trim(),
    r: 'member',
    id: idCard,
    exp: Date.now() + 24 * 3600 * 1000
  });
  const safeMember = stripPasswordHashObj_(found);

  // 一併回傳此會員本人（含身為團長之同團）未取消報名紀錄，確保手機端登入即可準確偵測重複報名並顯示一頁式總覽（零他人個資外洩）
  let myParticipants = [];
  try {
    const allParts = readSheetAsObjects('Participants', 'participantId');
    const own = allParts.filter(function (p) {
      if (String(p.payStatus || '').toUpperCase() === 'CANCELLED') return false;
      const idMatch = String(p.idCard || '').trim().toUpperCase() === idCard;
      const memMatch = found.memberId && String(p.memberId || '').trim() === String(found.memberId).trim();
      return idMatch || memMatch;
    });
    const map = {};
    own.forEach(function (m) {
      map[m.participantId] = m;
      if (m.groupCode && String(m.groupRole || '').toLowerCase() === 'leader') {
        allParts.forEach(function (gm) {
          if (gm.eventId === m.eventId && gm.groupCode === m.groupCode && String(gm.payStatus || '').toUpperCase() !== 'CANCELLED') {
            map[gm.participantId] = gm;
          }
        });
      }
    });
    myParticipants = Object.keys(map).map(function (k) { return map[k]; });
  } catch (_) {}

  return { ok: true, memberToken: memberToken, member: safeMember, myParticipants: myParticipants };
}

function generateStrongTempPassword_() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function handleMemberForgotPassword(payload) {
  const idCard = String(payload && payload.idCard || '').trim().toUpperCase();
  const email = String(payload && payload.email || '').trim().toLowerCase();
  if (!idCard || !email) return { ok: false, error: '請同時輸入身分證字號與註冊 Email' };

  const rateKey = 'TUR_FPW_' + idCard;
  try {
    if (CacheService.getScriptCache().get(rateKey)) {
      return { ok: false, error: '⏳ 1 小時內已寄發過密碼通知信，請檢查收件匣或垃圾郵件，稍後再試' };
    }
  } catch (_) {}

  const members = readSheetAsObjects('Members', 'memberId');
  const found = members.find(function (m) {
    return String(m.idCard || '').trim().toUpperCase() === idCard &&
      String(m.email || '').trim().toLowerCase() === email;
  });
  if (!found) return { ok: false, error: '查無相符之身分證字號與註冊 Email，請核對後再試或聯繫主辦單位' };

  // 忘記密碼一律重新核發臨時強密碼並以加鹽雜湊存回試算表（絕不以明文長期儲存）
  const plainPw = generateStrongTempPassword_();
  const updated = Object.assign({}, found, { passwordHash: hashPasswordSaltedServer_(plainPw), updatedAt: formatNow() });
  handleUpsertRow('Members', 'memberId', updated);

  const cfg = readGlobalConfigMap();
  const siteUrl = resolvePublicSiteUrl(payload, cfg);
  const mail = buildTurMemberWelcomeEmail({
    kind: 'password_reset',
    member: found,
    plainPassword: plainPw,
    siteUrl: siteUrl
  });
  const sent = mail ? sendTurMailSafe(found.email, mail.subject, mail.textBody, mail.htmlBody) : false;
  if (!sent) return { ok: false, error: '寄信服務暫時無法寄出，請稍後再試或聯繫管理員協助重設' };

  try { CacheService.getScriptCache().put(rateKey, '1', 3600); } catch (_) {}
  return {
    ok: true,
    wasReset: true,
    message: '✅ 已自動產生臨時新密碼並寄至您的註冊信箱（請查收收件匣或垃圾郵件）'
  };
}

function handleVerifySelfRunner(payload) {
  const eventId = String(payload && payload.eventId || '').trim();
  const idCard = String(payload && payload.idCard || '').trim().toUpperCase();
  const name = String(payload && payload.name || '').trim();
  const chipUid = String(payload && payload.chipUid || '').trim().toUpperCase();
  const requireName = Boolean(payload && payload.requireName);
  if (!eventId) return { ok: false, error: '缺少活動編號' };
  if (!idCard && !chipUid) return { ok: false, error: '請輸入身分證字號或感應晶片' };

  const all = readSheetAsObjects('Participants', 'participantId');
  const found = all.find(function (p) {
    if (String(p.eventId || '').trim() !== eventId) return false;
    if (String(p.payStatus || '').trim().toUpperCase() !== 'PAID') return false;
    const idOk = idCard && String(p.idCard || '').trim().toUpperCase() === idCard;
    const uidOk = chipUid && String(p.chipUid || '').trim().toUpperCase() === chipUid;
    if (!idOk && !uidOk) return false;
    if (requireName && !name) return false;
    if (name && String(p.name || '').trim() !== name) return false;
    return true;
  });
  if (!found) return { ok: false, error: '查無符合之已繳費參賽紀錄，請確認資料或洽承辦單位' };

  // 資安防護：僅憑 chipUid 查詢時絕不回傳明文身分證、電話、Email 或緊急聯絡人，防止公開端列舉竊取個資
  const verifiedByIdCard = Boolean(idCard && String(found.idCard || '').trim().toUpperCase() === idCard);
  if (!verifiedByIdCard) {
    return {
      ok: true,
      participant: Object.assign(sanitizePublicParticipant_(found), {
        idCardMasked: maskIdCardServer(found.idCard)
      })
    };
  }

  const selfToken = signAuthToken_({
    u: String(found.participantId || '').trim(),
    r: 'self_runner',
    e: String(found.eventId || '').trim(),
    b: String(found.bibNumber || '').trim().toUpperCase(),
    exp: Date.now() + 2 * 3600 * 1000
  });
  return {
    ok: true,
    selfToken: selfToken,
    participant: Object.assign(sanitizePublicParticipant_(found), {
      idCard: found.idCard || '',
      idCardMasked: maskIdCardServer(found.idCard),
      chipUid: found.chipUid || '',
      remark: found.remark || '',
      customFieldsJson: found.customFieldsJson || ''
    })
  };
}

function handleVerifyLookupRunner(payload) {
  const idCard = String(payload && payload.idCard || '').trim().toUpperCase();
  const cred = String(payload && payload.cred || '').trim().toUpperCase();
  if (!idCard || !cred) return { ok: false, error: '請同時輸入身分證／護照與序號／團報碼／Email' };

  const all = readSheetAsObjects('Participants', 'participantId');
  const matched = all.find(function (x) {
    return String(x.idCard || '').trim().toUpperCase() === idCard && (
      String(x.participantId || '').trim().toUpperCase() === cred ||
      String(x.email || '').trim().toUpperCase() === cred ||
      String(x.merTradeNo || '').trim().toUpperCase() === cred ||
      String(x.groupCode || '').trim().toUpperCase() === cred
    );
  });
  if (!matched) return { ok: false, error: '查無報名資料，請確認身分證與序號／團報碼／合併單號／Email' };

  const ownMatches = all.filter(function (x) {
    return String(x.idCard || '').trim().toUpperCase() === idCard && String(x.payStatus || '').toUpperCase() !== 'CANCELLED';
  });
  const map = {};
  (ownMatches.length ? ownMatches : [matched]).forEach(function (m) {
    map[m.participantId] = m;
    if (m.groupCode && String(m.groupRole || '').toLowerCase() === 'leader') {
      all.forEach(function (gm) {
        if (gm.eventId === m.eventId && gm.groupCode === m.groupCode) map[gm.participantId] = gm;
      });
    }
  });
  return { ok: true, participants: Object.keys(map).map(function (k) { return map[k]; }) };
}

/* ============================================================================
 * 5. GET 讀取接口：getBootstrapData（支援權限分級遮罩＋歷屆版本戳增量同步）
 * ============================================================================ */

function handleGetBootstrapData(eventId, noCache, clientHistoryVer, skipHistory, authToken, liteMode, clientDataVer) {
  const isLite = Boolean(liteMode);
  const serverDataVer = getCacheVersion();
  // 極速短路：若用戶端已有最新 dataVer 且未要求 nocache，0 次讀表秒回 notModified（< 100 bytes）
  if (!noCache && clientDataVer && String(clientDataVer) === String(serverDataVer)) {
    return {
      ok: true,
      notModified: true,
      dataVer: serverDataVer,
      historyVersion: getHistoryVersion(),
      serverTime: formatNow()
    };
  }
  const authCtx = verifyAuthToken_(authToken);
  const scopeTag = authCtx
    ? (authCtx.r === 'super_admin'
      ? 'SUPER'
      : ((isLite && authCtx.r === 'operator')
        ? ('OP_SHARED_' + String(authCtx.e || 'ALL').toUpperCase())
        : (authCtx.r.toUpperCase() + '_' + String(authCtx.u || '').toUpperCase())))
    : 'PUBLIC';

  const serverHistoryVer = getHistoryVersion();
  const shouldSkipHistory = Boolean(
    isLite || skipHistory || (clientHistoryVer && String(clientHistoryVer) === String(serverHistoryVer))
  );
  const cacheKey = 'BOOT_' + scopeTag + '_' + (eventId || 'ALL') + (isLite ? '_LITE' : (shouldSkipHistory ? '_CORE' : '_FULL'));
  if (!noCache) {
    const cached = getReadCache(cacheKey);
    if (cached) return cached;
  }

  let events = readSheetAsObjects('Events', 'eventId');
  const isSuperCtx = Boolean(authCtx && authCtx.r === 'super_admin');
  const isOrgCtx = Boolean(authCtx && authCtx.r === 'organizer');
  const secretRows = (!isLite && (isSuperCtx || isOrgCtx)) ? readSheetAsObjects('EventPayuniSecrets', 'eventId') : [];
  const secretByEvId = {};
  secretRows.forEach(function (s) {
    const eid = String(s.eventId || '').trim();
    if (eid) secretByEvId[eid] = s;
  });
  let categories = readSheetAsObjects('Categories', 'catId');
  let stations = readSheetAsObjects('Stations', 'stationId');
  let participants = readSheetAsObjects('Participants', 'participantId');
  let timingLogs = readSheetAsObjects('TimingLogs', 'logId');
  const historyResults = shouldSkipHistory ? [] : readSheetAsObjects('HistoryResults', 'historyId');
  // 效能＋安全優化：輕量同步（即時成績／站點執勤）直接跳過 Members／Users／GlobalConfig／Announcements／EventComments
  const allMembers = (!isLite && isSuperCtx) ? readSheetAsObjects('Members', 'memberId') : [];
  const allUsers = isLite ? [] : readSheetAsObjects('Users', 'username');
  const allGlobalConfig = isLite ? [] : readSheetAsObjects('GlobalConfig', 'configKey');
  const announcements = isLite ? [] : readSheetAsObjects('Announcements', 'newsId');
  let eventComments = isLite ? [] : readSheetAsObjects('EventComments', 'commentId');

  // 零密碼站點按鈕清單（供「📡 站點執勤」選站用，不含密碼與管理員帳號）
  const operatorHints = allUsers.filter(function (u) {
    return String(u.role || '').trim().toLowerCase() === 'operator' && isUserEnabledServer_(u);
  }).map(function (u) {
    return {
      username: u.username || '',
      displayName: u.displayName || u.username || '',
      role: 'operator',
      parentOrganizer: u.parentOrganizer || '',
      allowedEventId: u.allowedEventId || 'ALL',
      allowedStation: u.allowedStation || '',
      enabled: 1
    };
  });

  if (eventId) {
    events = events.filter(function (r) { return String(r.eventId) === String(eventId); });
    categories = categories.filter(function (r) { return String(r.eventId) === String(eventId); });
    stations = stations.filter(function (r) { return String(r.eventId) === String(eventId); });
    participants = participants.filter(function (r) { return String(r.eventId) === String(eventId); });
    timingLogs = timingLogs.filter(function (r) { return String(r.eventId) === String(eventId); });
    eventComments = eventComments.filter(function (r) { return String(r.eventId) === String(eventId); });
  }

  let outUsers = [];
  let outMembers = [];
  let outGlobalConfig = sanitizePublicGlobalConfig_(allGlobalConfig);
  let outParticipants = [];
  let outStations = stations;

  let outEvents = [];

  if (authCtx && authCtx.r === 'super_admin') {
    outUsers = allUsers.map(stripPasswordHashObj_);
    outMembers = allMembers.map(stripPasswordHashObj_);
    outGlobalConfig = sanitizeAdminGlobalConfig_(allGlobalConfig);
    outParticipants = participants;
    outStations = stations;
    outEvents = events.map(function (ev) {
      return sanitizeEventForClient_(ev, secretByEvId[String(ev.eventId || '').trim()], true);
    });
  } else if (authCtx && authCtx.r === 'organizer') {
    const ownedEvMap = {};
    events.forEach(function (ev) {
      if (String(ev.ownerUsername || '').trim().toLowerCase() === String(authCtx.u || '').trim().toLowerCase()) {
        ownedEvMap[ev.eventId] = true;
      }
    });
    outEvents = events.map(function (ev) {
      return sanitizeEventForClient_(ev, secretByEvId[String(ev.eventId || '').trim()], Boolean(ownedEvMap[ev.eventId]));
    });
    outUsers = allUsers.filter(function (u) {
      const r = String(u.role || '').trim().toLowerCase();
      const un = String(u.username || '').trim().toLowerCase();
      const par = String(u.parentOrganizer || '').trim().toLowerCase();
      const me = String(authCtx.u || '').trim().toLowerCase();
      return un === me || (r === 'operator' && (par === me || ownedEvMap[u.allowedEventId]));
    }).map(stripPasswordHashObj_);
    outMembers = [];
    outParticipants = participants.map(function (p) {
      return ownedEvMap[p.eventId] ? p : sanitizePublicParticipant_(p);
    });
    outStations = stations.map(function (s) {
      return ownedEvMap[s.eventId] ? s : sanitizePublicStation_(s);
    });
  } else if (authCtx && authCtx.r === 'operator') {
    const me = String(authCtx.u || '').trim().toLowerCase();
    outEvents = events.map(function (ev) {
      return sanitizeEventForClient_(ev, secretByEvId[String(ev.eventId || '').trim()], false);
    });
    outUsers = allUsers.filter(function (u) { return String(u.username || '').trim().toLowerCase() === me; }).map(stripPasswordHashObj_);
    outMembers = [];
    outParticipants = participants.map(function (p) {
      if (authCtx.e === 'ALL' || String(p.eventId) === String(authCtx.e)) {
        // 作業員端僅提供賽道感應、核對與棄賽救援定位所需欄位（遮蔽通訊與緊急聯絡敏感個資）
        let opDnfCoords = String(p.dnfCoords || '').trim();
        if (!opDnfCoords && p.customFieldsJson) {
          try {
            const pCf = JSON.parse(String(p.customFieldsJson));
            if (pCf && pCf.dnf && pCf.dnf.dnfCoords) opDnfCoords = String(pCf.dnf.dnfCoords).trim();
          } catch (_) {}
        }
        return Object.assign(sanitizePublicParticipant_(p), {
          idCard: p.idCard || '',
          chipUid: p.chipUid || '',
          dnfCoords: opDnfCoords
        });
      }
      return sanitizePublicParticipant_(p);
    });
    outStations = stations.map(sanitizePublicStation_);
  } else {
    // 公開未登入訪客：零帳密、零會員資料、全面遮罩選手敏感個資與站點密碼
    outEvents = events.map(function (ev) {
      return sanitizeEventForClient_(ev, secretByEvId[String(ev.eventId || '').trim()], false);
    });
    outUsers = [];
    outMembers = [];
    outParticipants = participants.map(sanitizePublicParticipant_);
    outStations = stations.map(sanitizePublicStation_);
  }

  const outHistoryResults = isSuperCtx ? historyResults : historyResults.map(sanitizePublicHistoryRow_);
  const outTimingLogs = (isSuperCtx || isOrgCtx) ? timingLogs : timingLogs.map(sanitizePublicTimingLog_);

  const outData = {
    events: outEvents,
    categories: categories,
    stations: outStations,
    participants: outParticipants,
    timingLogs: outTimingLogs
  };
  if (!isLite) {
    outData.historyResults = outHistoryResults;
    outData.members = outMembers;
    outData.users = outUsers;
    outData.operatorHints = operatorHints;
    outData.globalConfig = outGlobalConfig;
    outData.announcements = announcements;
    outData.eventComments = eventComments;
  }
  const res = {
    ok: true,
    authScope: scopeTag,
    liteMode: isLite,
    dataVer: serverDataVer,
    historySkipped: shouldSkipHistory,
    historyVersion: serverHistoryVer,
    data: outData,
    serverTime: formatNow()
  };
  setReadCache(cacheKey, res, isLite ? 15 : (shouldSkipHistory ? 30 : 20));
  return res;
}

// 場次級熱快取與增量版本戳工具（寫入順手 Write-Through 回填，徹底消滅多機快取雪崩）
function getEventGlobalEpoch_() {
  try {
    return CacheService.getScriptCache().get('TUR_EV_GLOBAL_EPOCH') || '1';
  } catch (_) { return '1'; }
}

function invalidateAllEventTimingHotCaches_() {
  try {
    const next = String(Date.now()) + '_' + Math.floor(Math.random() * 1000);
    CacheService.getScriptCache().put('TUR_EV_GLOBAL_EPOCH', next, 21600);
  } catch (_) {}
}

function getEventTimingVer_(evId) {
  try {
    const g = getEventGlobalEpoch_();
    const v = CacheService.getScriptCache().get('TUR_EV_VER_' + g + '_' + evId);
    return v || ('G' + g + '_0');
  } catch (_) { return getCacheVersion(); }
}

function bumpEventTimingVer_(evId) {
  try {
    const g = getEventGlobalEpoch_();
    const next = 'G' + g + '_' + String(Date.now()) + '_' + Math.floor(Math.random() * 1000);
    CacheService.getScriptCache().put('TUR_EV_VER_' + g + '_' + evId, next, 21600);
    return next;
  } catch (_) { return String(Date.now()); }
}

function getEventTimingHotCache_(evId) {
  try {
    const cache = CacheService.getScriptCache();
    const prefix = 'TUR_EV_HOT_G' + getEventGlobalEpoch_() + '_' + evId;
    const metaRaw = cache.get(prefix + '__META');
    if (metaRaw) {
      const meta = JSON.parse(metaRaw);
      const count = Number(meta && meta.chunks) || 0;
      if (count > 0 && count <= 30) {
        const keys = [];
        for (let i = 0; i < count; i++) keys.push(prefix + '__C' + i);
        const batch = cache.getAll(keys);
        let joined = '';
        for (let i = 0; i < count; i++) {
          const part = batch[keys[i]];
          if (typeof part !== 'string') return null;
          joined += part;
        }
        return JSON.parse(joined);
      }
      return null;
    }
    const raw = cache.get(prefix);
    return raw ? JSON.parse(raw) : null;
  } catch (_) { return null; }
}

function setEventTimingHotCache_(evId, obj, ttlSec) {
  try {
    const cache = CacheService.getScriptCache();
    const g = getEventGlobalEpoch_();
    const prefix = 'TUR_EV_HOT_G' + g + '_' + evId;
    const raw = JSON.stringify(obj);
    const ttl = ttlSec || 300;
    if (raw.length < 30000) {
      cache.put(prefix, raw, ttl);
      cache.remove(prefix + '__META');
    } else {
      const chunkSize = 30000;
      const chunks = Math.ceil(raw.length / chunkSize);
      if (chunks <= 30) {
        const payloadMap = {};
        for (let i = 0; i < chunks; i++) {
          payloadMap[prefix + '__C' + i] = raw.slice(i * chunkSize, (i + 1) * chunkSize);
        }
        payloadMap[prefix + '__META'] = JSON.stringify({ chunks: chunks });
        cache.putAll(payloadMap, ttl);
      }
    }
    if (obj && obj.ver) {
      cache.put('TUR_EV_VER_' + g + '_' + evId, String(obj.ver), 21600);
    }
  } catch (_) {}
}

function invalidateEventTimingHotCache_(evId, resetEpoch) {
  try {
    const cache = CacheService.getScriptCache();
    const g = getEventGlobalEpoch_();
    const prefix = 'TUR_EV_HOT_G' + g + '_' + evId;
    cache.removeAll([prefix, prefix + '__META']);
    bumpEventTimingVer_(evId);
    if (resetEpoch) {
      cache.put('TUR_EV_EPOCH_' + g + '_' + evId, String(Date.now()) + '_' + Math.floor(Math.random() * 1000), 21600);
    }
  } catch (_) {}
}

function buildParticipantStateObj_(p) {
  let dnfCoords = String(p.dnfCoords || '').trim();
  let dnfAt = '';
  let dnfNote = '';
  if (p.customFieldsJson) {
    try {
      const cf = JSON.parse(String(p.customFieldsJson));
      if (cf && cf.dnf) {
        if (!dnfCoords && cf.dnf.dnfCoords) dnfCoords = String(cf.dnf.dnfCoords).trim();
        if (cf.dnf.dnfAt) dnfAt = String(cf.dnf.dnfAt).trim();
        if (cf.dnf.dnfNote) dnfNote = String(cf.dnf.dnfNote).trim();
      }
    } catch (_) {}
  }
  return {
    participantId: String(p.participantId || ''),
    bibNumber: String(p.bibNumber || ''),
    payStatus: String(p.payStatus || ''),
    checkinStatus: String(p.checkinStatus || ''),
    raceStatus: String(p.raceStatus || ''),
    penaltySeconds: Number(p.penaltySeconds || 0),
    chipUid: String(p.chipUid || ''),
    dnfCoords: dnfCoords,
    dnfAt: dnfAt,
    dnfNote: dnfNote
  };
}

function buildEventTimingHotSnapshot_(evId) {
  const logSheet = ensureSheet('TimingLogs');
  const sheetLastRow = logSheet.getLastRow();
  const allLogs = readSheetAsObjects('TimingLogs', 'logId');
  const evLogs = [];
  for (let i = 0; i < allLogs.length; i++) {
    const l = allLogs[i];
    if (l && String(l.eventId || '').trim() === evId) {
      evLogs.push(sanitizePublicTimingLog_(l));
    }
  }
  const allParts = readSheetAsObjects('Participants', 'participantId');
  const pStates = [];
  for (let i = 0; i < allParts.length; i++) {
    const p = allParts[i];
    if (!p || String(p.eventId || '').trim() !== evId) continue;
    pStates.push(buildParticipantStateObj_(p));
  }
  const g = getEventGlobalEpoch_();
  let epoch = '1';
  try { epoch = CacheService.getScriptCache().get('TUR_EV_EPOCH_' + g + '_' + evId) || '1'; } catch (_) {}
  const ver = bumpEventTimingVer_(evId);
  const snap = {
    ver: ver,
    epoch: epoch,
    partVer: ver,
    sheetLastRow: sheetLastRow,
    timingLogs: evLogs,
    participantStates: pStates
  };
  setEventTimingHotCache_(evId, snap, 300);
  return snap;
}

// 執勤手機／戰情室極速增量同步端點：場次級 Write-Through 熱快取＋純新增增量回傳（0 次讀表，多機併發 0.25s 秒回）
function handleGetTimingDelta(eventId, noCache, authToken, clientDataVer, sinceLogCount, clientEpoch, clientPartVer) {
  const evId = String(eventId || '').trim();
  if (!evId) return { ok: false, error: '缺少 eventId' };
  const serverEvVer = getEventTimingVer_(evId);
  if (!noCache && clientDataVer && String(clientDataVer) === String(serverEvVer)) {
    return {
      ok: true,
      notModified: true,
      dataVer: serverEvVer,
      eventVer: serverEvVer,
      serverTime: formatNow()
    };
  }
  const authCtx = verifyAuthToken_(authToken);
  const isStaff = Boolean(authCtx && (authCtx.r === 'super_admin' || authCtx.r === 'organizer' || authCtx.r === 'operator'));

  let hot = !noCache ? getEventTimingHotCache_(evId) : null;
  if (!hot) {
    hot = buildEventTimingHotSnapshot_(evId);
  }

  const allEvLogs = Array.isArray(hot.timingLogs) ? hot.timingLogs : [];
  const sinceIdx = (typeof sinceLogCount === 'number' && !isNaN(sinceLogCount)) ? Math.floor(sinceLogCount) : -1;
  const canIncremental = Boolean(
    !noCache &&
    clientEpoch &&
    String(clientEpoch) === String(hot.epoch || '1') &&
    sinceIdx >= 0 &&
    sinceIdx <= allEvLogs.length
  );
  const outLogs = canIncremental ? allEvLogs.slice(sinceIdx) : allEvLogs;

  const partUnchanged = Boolean(!noCache && clientPartVer && String(clientPartVer) === String(hot.partVer || ''));
  let outParts = [];
  if (!partUnchanged) {
    const rawParts = Array.isArray(hot.participantStates) ? hot.participantStates : [];
    if (isStaff) {
      outParts = rawParts;
    } else {
      outParts = rawParts.map(function (ps) {
        return {
          participantId: ps.participantId,
          bibNumber: ps.bibNumber,
          payStatus: ps.payStatus,
          checkinStatus: ps.checkinStatus,
          raceStatus: ps.raceStatus,
          penaltySeconds: ps.penaltySeconds,
          chipUid: '',
          dnfCoords: '',
          dnfAt: ps.dnfAt || '',
          dnfNote: ps.dnfNote || ''
        };
      });
    }
  }

  return {
    ok: true,
    delta: true,
    incremental: canIncremental,
    eventId: evId,
    dataVer: hot.ver,
    eventVer: hot.ver,
    deltaEpoch: hot.epoch || '1',
    partVer: hot.partVer || hot.ver,
    totalLogsCount: allEvLogs.length,
    timingLogs: outLogs,
    participantStates: outParts,
    participantStatesUnchanged: partUnchanged,
    serverTime: formatNow()
  };
}

function handleGetHistoryData(noCache) {
  const serverHistoryVer = getHistoryVersion();
  const cacheKey = 'HIS_PUB_V' + serverHistoryVer;
  if (!noCache) {
    const cached = getReadCache(cacheKey);
    if (cached) return cached;
  }
  const historyResults = readSheetAsObjects('HistoryResults', 'historyId').map(sanitizePublicHistoryRow_);
  const res = {
    ok: true,
    historyVersion: serverHistoryVer,
    count: historyResults.length,
    historyResults: historyResults,
    serverTime: formatNow()
  };
  setReadCache(cacheKey, res, 60);
  return res;
}

/* ============================================================================
 * 5A-2. 輕量公開即時地圖動態 Feed（單場去個資精簡包＋20秒高併發快取）
 * ============================================================================ */
function handleGetLiveMapFeed(eventId, noCache) {
  const evId = String(eventId || '').trim();
  if (!evId) return { ok: false, error: '缺少 eventId 參數' };
  const cacheKey = 'LIVEMAP_' + evId;
  if (!noCache) {
    const cached = getReadCache(cacheKey);
    if (cached) return cached;
  }

  const allEvents = readSheetAsObjects('Events', 'eventId');
  const ev = allEvents.find(function (e) { return String(e.eventId) === evId; });
  if (!ev) return { ok: false, error: '找不到指定活動：' + evId };

  const categories = readSheetAsObjects('Categories', 'catId')
    .filter(function (c) { return String(c.eventId) === evId; })
    .map(function (c) {
      return {
        catId: c.catId, eventId: c.eventId, name: c.name,
        distanceKm: Number(c.distanceKm || 0), timeLimitHours: Number(c.timeLimitHours || 0),
        customRaceStart: c.customRaceStart || ''
      };
    });

  const stations = readSheetAsObjects('Stations', 'stationId')
    .filter(function (s) { return String(s.eventId) === evId; })
    .map(function (s) {
      return {
        stationId: s.stationId, eventId: s.eventId, stationCode: s.stationCode,
        name: s.name, distanceKm: Number(s.distanceKm || 0), stationType: s.stationType || 'checkpoint',
        orderIndex: Number(s.orderIndex || 0),
        lat: s.lat !== '' && s.lat !== undefined ? Number(s.lat) : '',
        lng: s.lng !== '' && s.lng !== undefined ? Number(s.lng) : '',
        routeKm: s.routeKm !== '' && s.routeKm !== undefined ? Number(s.routeKm) : '',
        cutoffTime: String(s.cutoffTime || '')
      };
    });

  // 嚴格去個資：僅回傳已繳費且已配號之正式選手公開欄位
  const participants = readSheetAsObjects('Participants', 'participantId')
    .filter(function (p) {
      return String(p.eventId) === evId &&
        String(p.payStatus || '').toUpperCase() === 'PAID' &&
        Boolean(String(p.bibNumber || '').trim());
    })
    .map(function (p) {
      return {
        participantId: p.participantId, eventId: p.eventId, catId: p.catId,
        bibNumber: String(p.bibNumber || ''), groupName: p.groupName || '',
        name: p.name || '', gender: p.gender || '', nationality: p.nationality || 'TWN',
        payStatus: 'PAID',
        checkinStatus: String(p.checkinStatus || '').toLowerCase() === 'checked_in' ? 'checked_in' : 'pending',
        raceStatus: p.raceStatus || 'dns',
        penaltySeconds: Number(p.penaltySeconds || 0)
      };
    });

  const timingLogs = readSheetAsObjects('TimingLogs', 'logId')
    .filter(function (l) {
      return String(l.eventId) === evId &&
        l.isValid !== false &&
        String(l.stationCode || '').toUpperCase() !== 'CHECKIN';
    })
    .map(function (l) {
      return {
        logId: l.logId, eventId: l.eventId, stationCode: l.stationCode,
        bibNumber: String(l.bibNumber || ''), sensedTime: l.sensedTime,
        lapCount: Number(l.lapCount || 0), source: l.source || 'nfc', isValid: true
      };
    });

  const res = {
    ok: true,
    eventId: evId,
    event: {
      eventId: ev.eventId, nameZh: ev.nameZh, nameEn: ev.nameEn || '',
      location: ev.location || '', raceType: ev.raceType || 'distance',
      lapDistanceKm: Number(ev.lapDistanceKm || 0), status: ev.status || 'open',
      raceStart: ev.raceStart || '', routeConfigJson: ev.routeConfigJson || ''
    },
    categories: categories,
    stations: stations,
    participants: participants,
    timingLogs: timingLogs,
    serverTime: formatNow()
  };
  setReadCache(cacheKey, res, 20);
  return res;
}

/* ============================================================================
 * 5B. 免費 Google LanguageApp 活動名稱中翻英接口（含 TUR 台灣超級跑者專名保護＋6小時快取）
 * ============================================================================ */

function formatOrdinalEnServer(n) {
  const num = Number(n);
  if (!num || num < 1) return '';
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return num + 'th';
  const mod10 = num % 10;
  if (mod10 === 1) return num + 'st';
  if (mod10 === 2) return num + 'nd';
  if (mod10 === 3) return num + 'rd';
  return num + 'th';
}

function handleTranslateText(rawText, fromLang, toLang) {
  const srcText = String(rawText || '').trim();
  if (!srcText) return { ok: true, text: '', engine: 'empty' };
  const srcLang = String(fromLang || 'zh-TW').trim() || 'zh-TW';
  const dstLang = String(toLang || 'en').trim() || 'en';
  const cacheKey = 'TR_' + srcLang + '_' + dstLang + '_' + srcText.slice(0, 120);
  try {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) return { ok: true, text: cached, cached: true, engine: 'google_cloud' };
  } catch (_) {}

  // 若本身已完全無中文字，直接清理空白回傳
  if (!/[\u4e00-\u9fff]/.test(srcText)) {
    const clean = srcText.replace(/\s+/g, ' ').trim();
    return { ok: true, text: clean, engine: 'passthrough' };
  }

  // 超馬專有名詞與易誤譯台灣地標預保護表（避免機翻成 Grandpa's Shop / Eight Hundred Heroes 等）
  const protectedTerms = [
    ['TUR 台灣超級跑者', 'TUR Taiwan Ultra Runners'],
    ['台灣超級跑者', 'TUR'],
    ['臺灣超級跑者', 'TUR'],
    ['台灣超級馬拉松運動協會', 'TUR'],
    ['台灣超馬協會', 'TUR'],
    ['臺灣超馬協會', 'TUR'],
    ['超級馬拉松', 'Ultra Marathon'],
    ['繞圈計時賽', 'Lap Timed Race'],
    ['越野挑戰賽', 'Trail Challenge'],
    ['阿公店水庫', 'Agongdian Reservoir'],
    ['曾文水庫', 'Zengwen Reservoir'],
    ['石門水庫', 'Shimen Reservoir'],
    ['冬山河', 'Dongshan River'],
    ['阿公店', 'Agongdian'],
    ['中寮山', 'Zhongliaoshan'],
    ['八百壯士', '800 Warriors'],
    ['太魯閣', 'Taroko'],
    ['陽明山', 'Yangmingshan'],
    ['日月潭', 'Sun Moon Lake'],
    ['合歡山', 'Hehuanshan'],
    ['大鵬灣', 'Dapeng Bay'],
    ['鯉魚潭', 'Liyu Lake'],
    ['七星潭', 'Qixingtan'],
    ['澄清湖', 'Chengcing Lake'],
    ['梅花湖', 'Meihua Lake'],
    ['伯朗大道', 'Brown Boulevard'],
    ['繞圈賽', 'Lap Ultra'],
    ['超馬賽', 'Ultra Marathon'],
    ['超馬', 'Ultra Marathon'],
    ['全馬', 'Full Marathon'],
    ['半馬', 'Half Marathon'],
    ['百K', '100K'],
    ['百k', '100K'],
    ['跑管家', 'TUR']
  ];

  let pre = srcText;
  // 轉換「第10屆」→ 10th
  pre = pre.replace(/第\s*(\d{1,3})\s*屆/g, function (_, d) { return ' ' + formatOrdinalEnServer(d) + ' '; });
  // 保護專有名詞為占位記號
  const tokenMap = [];
  protectedTerms.forEach(function (pair, idx) {
    if (pre.indexOf(pair[0]) >= 0) {
      const marker = 'TURTERM' + idx + 'Z';
      pre = pre.split(pair[0]).join(' ' + marker + ' ');
      tokenMap.push({ marker: marker, value: pair[1] });
    }
  });

  let translated = '';
  try {
    translated = LanguageApp.translate(pre, srcLang, dstLang);
  } catch (err) {
    return { ok: false, error: 'Google 翻譯服務暫時無法使用：' + (err.message || String(err)) };
  }

  let out = String(translated || '');
  tokenMap.forEach(function (it) {
    const re = new RegExp(it.marker, 'gi');
    out = out.replace(re, it.value);
  });

  // 賽事單位與標點正規化（符合 DUV 國際格式）
  out = out
    .replace(/[（【「『]/g, ' (')
    .replace(/[）】」』]/g, ') ')
    .replace(/[・‧、，。]/g, ' ')
    .replace(/(\d+)\s*[Kk]\b/g, '$1K')
    .replace(/(\d+)\s*(?:hours?|hrs?)\b/gi, '$1H')
    .replace(/\bUltra\s+Marathon\s+Race\b/gi, 'Ultra Marathon')
    .replace(/\bUltra\s+Marathon\s+Marathon\b/gi, 'Ultra Marathon')
    .replace(/\bMarathon\s+Marathon\b/gi, 'Marathon')
    .replace(/\s+/g, ' ')
    .trim();

  // 智慧 Title Case（保留縮寫與數字單位大寫，介系詞小寫）
  const minorWords = { of: 1, the: 1, in: 1, at: 1, on: 1, and: 1, for: 1, to: 1, by: 1 };
  const words = out.split(' ');
  out = words.map(function (w, idx) {
    if (!w) return '';
    if (/^(TUR|DUV|IAU|AIMS|TW|TWN|\d+(K|KM|H|M|ST|ND|RD|TH))$/i.test(w)) {
      if (/^\d+(st|nd|rd|th)$/i.test(w)) return w.toLowerCase();
      return w.toUpperCase();
    }
    const low = w.toLowerCase();
    if (idx > 0 && minorWords[low]) return low;
    if (/^[A-Z0-9-]{2,6}$/.test(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ').replace(/\s+/g, ' ').trim();

  try {
    if (out && out.length < 500) {
      CacheService.getScriptCache().put(cacheKey, out, 21600);
    }
  } catch (_) {}

  return { ok: true, text: out, engine: 'google_cloud' };
}

function handlePublicLookup(eventId, query) {
  const cacheKey = 'PUB_' + (eventId || 'ALL') + '_' + (query || '');
  const cached = getReadCache(cacheKey);
  if (cached) return cached;

  const events = readSheetAsObjects('Events', 'eventId').filter(function (e) {
    return !eventId || String(e.eventId) === String(eventId);
  }).map(function (ev) {
    return sanitizeEventForClient_(ev, null, false);
  });
  const categories = readSheetAsObjects('Categories', 'catId').filter(function (c) {
    return !eventId || String(c.eventId) === String(eventId);
  });
  const stations = readSheetAsObjects('Stations', 'stationId').filter(function (s) {
    return !eventId || String(s.eventId) === String(eventId);
  }).map(sanitizePublicStation_);
  const rawParts = readSheetAsObjects('Participants', 'participantId').filter(function (p) {
    return !eventId || String(p.eventId) === String(eventId);
  });
  const timingLogs = readSheetAsObjects('TimingLogs', 'logId').filter(function (l) {
    if (String(l.stationCode || '').toUpperCase() === 'CHECKIN') return false; // 公開成績頁不曝光報到時間
    return !eventId || String(l.eventId) === String(eventId);
  }).map(function (l) {
    const copy = Object.assign({}, l);
    copy.idCardHash = '';
    return copy;
  });
  const historyResults = readSheetAsObjects('HistoryResults', 'historyId').map(function (h) {
    const copy = Object.assign({}, h);
    copy.idCardHash = '';
    return copy;
  });

  // 嚴格去個資：公開查詢不回傳身分證、無加鹽身分證雜湊、手機、Email、住址、緊急聯絡人
  const q = String(query || '').trim().toUpperCase();
  const safeParts = rawParts.map(function (p) {
    return {
      participantId: p.participantId,
      eventId: p.eventId,
      catId: p.catId,
      bibNumber: p.bibNumber,
      name: p.name,
      lastName: p.lastName,
      firstName: p.firstName,
      idCardMasked: maskIdCardServer(p.idCard),
      gender: p.gender,
      nationality: p.nationality || 'TWN',
      payStatus: p.payStatus,
      checkinStatus: p.checkinStatus,
      raceStatus: p.raceStatus,
      penaltySeconds: Number(p.penaltySeconds || 0)
    };
  }).filter(function (p) {
    if (!q) return true;
    return String(p.bibNumber || '').toUpperCase().indexOf(q) >= 0 ||
      String(p.name || '').toUpperCase().indexOf(q) >= 0;
  });

  const res = {
    ok: true,
    data: {
      events: events,
      categories: categories,
      stations: stations,
      participants: safeParts,
      timingLogs: timingLogs,
      historyResults: historyResults
    },
    serverTime: formatNow()
  };
  setReadCache(cacheKey, res, 20);
  return res;
}

/* ============================================================================
 * 6. 自動配號與通知信核心（可由 GlobalConfig.autoSendEmail 控制）
 * ============================================================================ */

function getNextBibForCategory(allParts, cat) {
  const prefix = String((cat && cat.bibPrefix) || 'R').toUpperCase();
  const startStr = String((cat && cat.bibStartNum) || '001');
  const width = Math.max(3, startStr.length);
  const used = {};
  allParts.forEach(function (p) {
    if (String(p.eventId) === String(cat.eventId) && p.bibNumber) {
      used[String(p.bibNumber).toUpperCase()] = true;
    }
  });
  const parsedStart = parseInt(startStr, 10);
  let num = isNaN(parsedStart) ? 1 : parsedStart;
  let bib = prefix + String(num).padStart(width, '0');
  while (used[bib]) {
    num++;
    bib = prefix + String(num).padStart(width, '0');
  }
  return bib;
}

const DEFAULT_PUBLIC_SITE_URL = 'https://running-beta-ten.vercel.app/';

function escapeHtmlServer(str) {
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidPublicSiteUrl(url) {
  const s = String(url || '').trim();
  if (!/^https?:\/\//i.test(s)) return false;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(s)) return false;
  return true;
}

function resolvePublicSiteUrl(payload, cfg) {
  const cfgUrl = String((cfg && cfg.siteUrl) || '').trim();
  if (isValidPublicSiteUrl(cfgUrl)) return cfgUrl;
  const reqUrl = String((payload && payload.siteUrl) || '').trim();
  if (isValidPublicSiteUrl(reqUrl)) return reqUrl;
  return DEFAULT_PUBLIC_SITE_URL;
}

function sendTurMailSafe(toEmail, subject, bodyText, htmlBody) {
  try {
    const cfg = readGlobalConfigMap();
    if (String(cfg.autoSendEmail || '1') !== '1') return false;
    const to = String(toEmail || '').trim();
    if (!to || to.indexOf('@') < 0) return false;
    if (typeof MailApp !== 'undefined' && typeof MailApp.getRemainingDailyQuota === 'function') {
      if (MailApp.getRemainingDailyQuota() <= 0) {
        console.error('[sendTurMailSafe] Daily MailApp quota exhausted, skipped email to:', to);
        return false;
      }
    }
    const mailOpts = {
      to: to,
      subject: subject,
      body: bodyText
    };
    if (htmlBody) mailOpts.htmlBody = htmlBody;
    MailApp.sendEmail(mailOpts);
    return true;
  } catch (err) {
    console.error('[sendTurMailSafe] Failed to send email:', err && err.message ? err.message : String(err));
    return false;
  }
}

/**
 * 共用函式：取得指定活動與組別的專屬晶片管制站與過站順序
 * - 優先讀取 Categories.stationOrder（JSON 陣列，元素可為 stationId 或 stationCode）
 * - 向下相容舊版 Categories.stationRoute（逗號分隔 stationCode）
 * - 若未設定或空值，自動回退為該活動所有晶片管制站依里程 km 由小到大排序（報到優先、終點最後）
 */
function getCategoryStations(eventId, categoryName, preloaded) {
  const eid = String(eventId || '').trim();
  const catKey = (categoryName && typeof categoryName === 'object')
    ? String(categoryName.catId || categoryName.name || '').trim()
    : String(categoryName || '').trim();
  const opts = preloaded || {};
  const allStations = Array.isArray(opts.stations) ? opts.stations : readSheetAsObjects('Stations', 'stationId');
  const scopedStations = allStations
    .filter(function (s) {
      if (!s) return false;
      if (eid && String(s.eventId || '').trim() !== eid) return false;
      const cd = String(s.stationCode || '').trim().toUpperCase();
      const tp = String(s.stationType || '').trim().toLowerCase();
      return cd !== 'WRITER' && tp !== 'writer';
    })
    .slice()
    .sort(function (a, b) {
      const ac = String(a.stationCode || '').trim().toUpperCase();
      const bc = String(b.stationCode || '').trim().toUpperCase();
      const at = String(a.stationType || '').trim().toLowerCase();
      const bt = String(b.stationType || '').trim().toLowerCase();
      const aRank = (ac === 'CHECKIN' || at === 'checkin') ? -2 : ((ac === 'FINISH' || at === 'finish') ? 2 : 0);
      const bRank = (bc === 'CHECKIN' || bt === 'checkin') ? -2 : ((bc === 'FINISH' || bt === 'finish') ? 2 : 0);
      if (aRank !== bRank) return aRank - bRank;
      const aKm = Number(a.distanceKm || 0);
      const bKm = Number(b.distanceKm || 0);
      if (aKm !== bKm) return aKm - bKm;
      return Number(a.orderIndex || 0) - Number(b.orderIndex || 0);
    });

  let cat = (categoryName && typeof categoryName === 'object') ? categoryName : null;
  if (!cat && catKey) {
    if (opts.catMap && opts.catMap[catKey]) {
      cat = opts.catMap[catKey];
    } else {
      const allCats = Array.isArray(opts.cats) ? opts.cats : readSheetAsObjects('Categories', 'catId');
      for (let i = 0; i < allCats.length; i++) {
        const c = allCats[i];
        if (!c) continue;
        if (eid && String(c.eventId || '').trim() !== eid) continue;
        if (String(c.catId || '').trim() === catKey || String(c.name || '').trim() === catKey) {
          cat = c;
          break;
        }
      }
    }
  }

  const byId = {};
  const byCode = {};
  scopedStations.forEach(function (s) {
    const sid = String(s.stationId || '').trim();
    const sc = String(s.stationCode || '').trim().toUpperCase();
    if (sid) byId[sid] = s;
    if (sc) byCode[sc] = s;
  });

  // 1. 優先讀取 stationOrder（JSON 陣列字串或陣列）
  let orderRaw = cat ? cat.stationOrder : '';
  let orderTokens = [];
  if (Array.isArray(orderRaw)) {
    orderTokens = orderRaw;
  } else if (typeof orderRaw === 'string' && orderRaw.trim()) {
    const trimmed = orderRaw.trim();
    if (trimmed.charAt(0) === '[') {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) orderTokens = parsed;
      } catch (_) {
        orderTokens = trimmed.split(',');
      }
    } else {
      orderTokens = trimmed.split(',');
    }
  }
  orderTokens = orderTokens.map(function (x) { return String(x || '').trim(); }).filter(Boolean);
  if (orderTokens.length) {
    const picked = [];
    orderTokens.forEach(function (tok) {
      const hit = byId[tok] || byCode[tok.toUpperCase()];
      if (hit) picked.push(hit);
    });
    if (picked.length) return picked;
  }

  // 2. 向下相容舊版 stationRoute
  const legacyRaw = cat ? String(cat.stationRoute || '').trim() : '';
  if (legacyRaw) {
    const legacyCodes = legacyRaw.split(',').map(function (x) { return String(x || '').trim().toUpperCase(); }).filter(Boolean);
    const pickedLegacy = [];
    legacyCodes.forEach(function (cd) {
      if (byCode[cd]) pickedLegacy.push(byCode[cd]);
    });
    if (pickedLegacy.length) return pickedLegacy;
  }

  // 3. 預設回退：全場所有管制站依里程 km 由小到大排序
  return scopedStations;
}

function formatSingleStationLabelServer_(st) {
  if (!st) return '';
  const code = String(st.stationCode || '').trim().toUpperCase();
  const name = String(st.name || '').trim();
  const kmNum = Number(st.distanceKm || 0);
  const kmStr = isFinite(kmNum) ? (Number(kmNum.toFixed(2)) + 'K') : '0K';
  let title = name || code;
  if (code && name && name.toUpperCase().indexOf(code) < 0) {
    title = name + ' ' + code;
  }
  return title + ' (' + kmStr + ')';
}

function formatCategoryStationRoute_(eventId, categoryName, preloaded) {
  const list = getCategoryStations(eventId, categoryName, preloaded);
  if (!list || !list.length) return '（本活動尚未建立晶片管制站）';
  return list.map(formatSingleStationLabelServer_).join(' → ');
}

function computeRunnerProgressForDnf_(eventId, participant, category, preloaded) {
  const opts = preloaded || {};
  const stations = getCategoryStations(eventId, category || participant.catId, opts);
  const routeText = stations.length ? stations.map(formatSingleStationLabelServer_).join(' → ') : '（未設定管制站）';
  const trackStations = stations.filter(function (s) {
    return String(s.stationCode || '').trim().toUpperCase() !== 'CHECKIN';
  });
  const bibU = String((participant && participant.bibNumber) || '').trim().toUpperCase();
  const allLogs = Array.isArray(opts.timingLogs) ? opts.timingLogs : readSheetAsObjects('TimingLogs', 'logId');
  const myLogs = allLogs.filter(function (l) {
    if (!l || l.isValid === false) return false;
    if (String(l.eventId || '').trim() !== String(eventId || '').trim()) return false;
    return bibU && String(l.bibNumber || '').trim().toUpperCase() === bibU;
  });

  const logByCode = {};
  myLogs.forEach(function (l) {
    const cd = String(l.stationCode || '').trim().toUpperCase();
    const ts = String(l.sensedTime || '').trim();
    if (!cd) return;
    if (!logByCode[cd] || ts > logByCode[cd]) logByCode[cd] = ts;
  });

  const passedParts = [];
  let lastPassedIdx = -1;
  stations.forEach(function (st) {
    const cd = String(st.stationCode || '').trim().toUpperCase();
    let ts = logByCode[cd] || '';
    if (!ts && cd === 'CHECKIN' && String(participant.checkinStatus || '').toLowerCase() === 'checked_in') {
      ts = '已報到';
    }
    if (ts) {
      const shortT = ts.length >= 16 ? ts.slice(11, 19) : ts;
      passedParts.push(formatSingleStationLabelServer_(st) + ' [' + shortT + ']');
    }
  });
  trackStations.forEach(function (st, idx) {
    const cd = String(st.stationCode || '').trim().toUpperCase();
    if (logByCode[cd]) lastPassedIdx = idx;
  });

  let nextStationText = '無（已完成全部管制站）';
  if (trackStations.length) {
    if (lastPassedIdx < 0) {
      nextStationText = formatSingleStationLabelServer_(trackStations[0]);
    } else if (lastPassedIdx + 1 < trackStations.length) {
      nextStationText = formatSingleStationLabelServer_(trackStations[lastPassedIdx + 1]);
    }
  } else {
    nextStationText = '（無賽道管制站）';
  }

  return {
    routeText: routeText,
    passedText: passedParts.length ? passedParts.join(' → ') : '尚未通過任何檢查站',
    nextStationText: nextStationText
  };
}

/**
 * 統一產生報名成功／匯款入帳確認信（純文字＋手機友善 HTML 雙版本）
 * 自動辨識：個人報名 ／ 團體報名 ／ 聯合報名（多場統報）
 */
function buildTurRunnerEmail(opts) {
  const kind = opts.kind === 'paid' ? 'paid' : (opts.kind === 'modify' ? 'modify' : 'register');
  const runners = Array.isArray(opts.runners) ? opts.runners.filter(Boolean) : [];
  if (!runners.length) return null;
  const first = runners[0];
  const evMap = opts.evMap || {};
  const catMap = opts.catMap || {};
  const stationsList = Array.isArray(opts.stations) ? opts.stations : readSheetAsObjects('Stations', 'stationId');
  const cfg = opts.cfg || {};
  const siteUrl = isValidPublicSiteUrl(opts.siteUrl) ? String(opts.siteUrl).trim() : DEFAULT_PUBLIC_SITE_URL;
  const paidAt = String(opts.paidAt || first.paidAt || formatNow()).trim();

  const uniqEvIds = [];
  runners.forEach(function (r) {
    const eid = String(r.eventId || '').trim();
    if (eid && uniqEvIds.indexOf(eid) < 0) uniqEvIds.push(eid);
  });
  const isBundle = uniqEvIds.length >= 2 || runners.some(function (r) { return /^BND-/i.test(String(r.merTradeNo || '').trim()); });
  const isGroup = !isBundle && Boolean(String(first.groupCode || '').trim());
  const regModeLabel = isBundle ? '聯合報名（多場統報）' : (isGroup ? '團體報名' : '個人報名');

  const firstEv = evMap[first.eventId] || {};
  const firstEvName = firstEv.nameZh || first.eventId || 'TUR 路跑賽事';
  const evTitleSummary = isBundle
    ? (firstEvName + ' 等 ' + uniqEvIds.length + ' 場賽事')
    : firstEvName;

  const totalAmt = runners.reduce(function (sum, x) { return sum + Number(x.totalAmount || 0); }, 0);
  const isModify = kind === 'modify';
  const isPaid = kind === 'paid' || String(first.payStatus || '').toUpperCase() === 'PAID';
  const evSchema = parseJsonSafeServer(firstEv.formSchemaJson, {});
  const evBank = evSchema && evSchema.bankInfo ? evSchema.bankInfo : {};
  const bankCode = evBank.bankCode || cfg.bankCode || '';
  const bankName = evBank.bankName || cfg.bankName || '';
  const bankAccount = evBank.bankAccount || cfg.bankAccount || '';
  const bankAccountName = evBank.bankAccountName || cfg.bankAccountName || '';

  const subject = isModify
    ? ('【跑管家｜TUR 台灣超級跑者】報名資料修改確認通知（' + regModeLabel + '）- ' + evTitleSummary)
    : (isPaid
      ? ('【跑管家｜TUR 台灣超級跑者】報名暨付款確認通知（' + regModeLabel + '）- ' + evTitleSummary)
      : ('【跑管家｜TUR 台灣超級跑者】報名成功通知（' + regModeLabel + '）- ' + evTitleSummary));

  const detailTextLines = [];
  const detailHtmlRows = [];
  const routeSummaryMap = {};
  const routeSummaryList = [];
  runners.forEach(function (r, idx) {
    const ev = evMap[r.eventId] || {};
    const cat = catMap[r.catId] || {};
    const evName = ev.nameZh || r.eventId || '-';
    const evDate = ev.raceStart ? String(ev.raceStart).slice(0, 10) : '';
    const catName = cat.name || r.catId || '-';
    const roleTag = isGroup ? (String(r.groupRole || '').toLowerCase() === 'leader' || idx === 0 ? '[團長] ' : '[組員] ') : '';
    const bibText = r.bibNumber ? String(r.bibNumber) : (isPaid ? '待主辦統一配號公告' : '入帳後配號');
    const amt = Number(r.totalAmount || 0);
    const pid = String(r.participantId || '-');
    const routeKey = String(r.eventId || '') + '::' + String(r.catId || catName);
    let routeStr = routeSummaryMap[routeKey];
    if (routeStr === undefined) {
      routeStr = formatCategoryStationRoute_(r.eventId, cat.catId ? cat : (r.catId || catName), { catMap: catMap, stations: stationsList });
      routeSummaryMap[routeKey] = routeStr;
      if (routeStr && routeStr !== '（本活動尚未建立晶片管制站）') {
        routeSummaryList.push({
          label: (isBundle ? (evName + '｜') : '') + catName,
          route: routeStr
        });
      }
    }

    if (isBundle) {
      detailTextLines.push(
        '  ' + (idx + 1) + '. ' + evName + (evDate ? ('（' + evDate + '）') : '') +
        ' ｜ 組別：' + catName + ' ｜ 序號：' + pid +
        (isPaid ? (' ｜ 號碼布：' + bibText) : '') +
        ' ｜ NT$ ' + amt +
        (routeStr && routeStr !== '（本活動尚未建立晶片管制站）' ? ('\n     📍 本組晶片管制站與過站順序：' + routeStr) : '')
      );
    } else if (isGroup) {
      detailTextLines.push(
        '  ' + (idx + 1) + '. ' + roleTag + (r.name || '-') +
        ' ｜ 組別：' + catName + ' ｜ 序號：' + pid +
        (isPaid ? (' ｜ 號碼布：' + bibText) : '') +
        ' ｜ NT$ ' + amt
      );
    } else {
      detailTextLines.push(
        '  1. 活動名稱：' + evName + (evDate ? ('（比賽日期：' + evDate + '）') : '') +
        '\n     參賽組別：' + catName + ' ｜ 選手：' + (r.name || '-') +
        ' ｜ 報名序號：' + pid +
        (isPaid ? (' ｜ 號碼布：' + bibText) : '') +
        ' ｜ 金額：NT$ ' + amt +
        (routeStr && routeStr !== '（本活動尚未建立晶片管制站）' ? ('\n     📍 本組晶片管制站與過站順序：' + routeStr) : '')
      );
    }

    detailHtmlRows.push(
      '<tr>' +
      '<td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;">' + escapeHtmlServer(evName) + (evDate ? '<div style="font-size:11px;color:#64748b;">' + escapeHtmlServer(evDate) + '</div>' : '') + '</td>' +
      '<td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;"><b>' + escapeHtmlServer(roleTag + (r.name || '-')) + '</b><div style="font-size:11px;color:#475569;">' + escapeHtmlServer(catName) + '</div></td>' +
      '<td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:12px;font-family:monospace;">' + escapeHtmlServer(pid) + (isPaid ? '<div style="color:#047857;font-weight:bold;">號碼布：' + escapeHtmlServer(bibText) + '</div>' : '') + '</td>' +
      '<td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;text-align:right;font-family:monospace;white-space:nowrap;">NT$ ' + amt + '</td>' +
      '</tr>'
    );
  });

  const routeTextBlock = routeSummaryList.length
    ? ('\n\n【📍 各組別專屬晶片管制站與過站順序】\n' + routeSummaryList.map(function (item) {
      return '• ' + item.label + '：' + item.route;
    }).join('\n'))
    : '';
  const routeHtmlBlock = routeSummaryList.length
    ? ('<div style="border:1px solid #bae6fd;background:#f0f9ff;border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:13px;">' +
        '<div style="font-weight:bold;color:#0369a1;margin-bottom:6px;">📍 您的組別專屬晶片管制站與過站順序</div>' +
        routeSummaryList.map(function (item) {
          return '<div style="margin-bottom:4px;color:#0f172a;"><b>' + escapeHtmlServer(item.label) + '</b>：<span style="color:#0c4a6e;">' + escapeHtmlServer(item.route) + '</span></div>';
        }).join('') +
      '</div>')
    : '';

  const orderLines = [
    '• 報名方式：' + regModeLabel,
    isGroup ? ('• 團報代碼：' + first.groupCode + '（共 ' + runners.length + ' 人｜團長：' + (first.name || '-') + '）') : '',
    first.merTradeNo ? ('• 訂單 / 合併單號：' + first.merTradeNo + (isBundle ? ('（共 ' + uniqEvIds.length + ' 場）') : '')) : '',
    '• 繳費狀態：' + (isPaid ? '✅ 已確認入帳（PAID）' : '⏳ 待繳費 / 待對帳'),
    isPaid ? ('• 入帳確認時間：' + paidAt) : '',
    '• ' + (isPaid ? '實收總額' : '應繳總額') + '：NT$ ' + totalAmt,
    first.remittanceLast5 ? ('• 已填寫匯款末五碼：' + first.remittanceLast5) : '',
    (!isPaid && bankAccount) ? ('• 指定匯款帳號：' + bankCode + ' ' + bankName + ' ' + bankAccount + (bankAccountName ? ('（戶名：' + bankAccountName + '）') : '')) : ''
  ].filter(Boolean);

  const introLine = isModify
    ? '您的報名資料已更新完成！以下為最新報名明細與賽事當日自助作業指南，請妥善保存本信件（以本封最新確認信為準）。'
    : (isPaid
      ? '感謝您報名 TUR 台灣超級跑者賽事並完成線上付款！以下為您的報名明細、號碼布資訊與當日作業懶人包。'
      : '感謝您報名 TUR 台灣超級跑者賽事！以下為您的報名明細與賽事當日作業指南，請妥善保存本信件。');

  const section1Title = isModify
    ? '✏️ 一、最新報名資料明細（修改後確認）'
    : (isPaid ? '✅ 一、報名確認與訂單明細' : '📋 一、本次報名情形與訂單明細');
  const modifyText = isPaid
    ? '若需修改聯絡電話、Email、飲食習慣（葷／素）或緊急聯絡人，請至上方網站「活動報名 → 查詢與修改」，輸入身分證字號與報名序號即可線上辦理（活動結案前皆可微調個人聯絡與飲食資料）。'
    : '若需補充匯款末五碼，或修改聯絡電話、Email、飲食習慣（葷／素）、緊急聯絡人等資料：\n' +
      '1. 開啟上方網站 → 點選「活動報名」→「查詢與修改」。\n' +
      '2. 輸入「身分證字號」與「報名序號」（團報可由團長輸入團長身分證修改全團資料）。\n' +
      '3. 未入帳前可調整組別與補填匯款末五碼；已入帳後仍可於活動結案前修改聯絡與飲食資料。';

  const textBody = [
    (first.name || '跑者') + ' 您好：',
    '',
    introLine,
    '',
    '========================================',
    section1Title,
    '========================================',
    orderLines.join('\n'),
    '',
    '【報名明細】',
    detailTextLines.join('\n') + (isGroup ? routeTextBlock : ''),
    '',
    '========================================',
    '🌐 二、TUR 跑管家官方網站（查詢／修改／報到／即時成績）',
    '========================================',
    '👉 官方網頁網址：' + siteUrl,
    '',
    '========================================',
    '✏️ 三、報名資料查詢與修改方式',
    '========================================',
    modifyText,
    '',
    '========================================',
    '📡 四、賽前／當日自助報到、晶片作業與賽道戰情查詢指南',
    '========================================',
    '為縮短現場排隊時間，本賽事全面支援手機自助服務，請於首頁進入「🏃 選手專區」辦理：',
    '',
    '1. 【✍️ 自助寫卡與報到】（適用具備 NFC 功能之 Android 手機，請用 Chrome 開啟）',
    '   • 開啟上方網站 → 於首頁點選「🏃 選手專區」→ 選擇本場次 →「✍️ 自助寫卡/報到」。',
    '   • 輸入「姓名」與「身分證字號」，開啟手機 NFC 後將空白晶片卡貼近手機背面，即可完成寫卡並自動報到。',
    '   • 若使用 iPhone 或無 NFC 手機，請於報到時間至現場發卡櫃檯由工作人員協助寫卡報到。',
    '',
    '2. 【🔍 自助查詢晶片】',
    '   • 於首頁「🏃 選手專區」點選「🔍 自助查詢晶片」貼卡，即可立即核對卡片內寫入的姓名、組別與報到狀態。',
    '',
    '3. 【⚡ 賽道戰情室（即時成績、名次與各站通過進度）】',
    '   • 於首頁「🏃 選手專區」選擇場次後點擊「⚡ 賽道戰情室」（或由首頁進入「成績查詢 → 即時成績」）。',
    '   • 跑者與親友皆可即時查看分組動態名次、各檢查站通過時間與完賽成績，完賽並於活動結案後可於網站直接下載官方／客製化完賽證書。',
    '',
    '4. 【🛑 賽道棄賽回報（DNF）】',
    '   • 比賽途中若因身體不適須提前退賽，請至首頁「🏃 選手專區 → 🛑 棄賽回報」輸入身分證並感應晶片（或請現場志工／跑友代辦回報），以利大會即時掌握您的安全並協助接駁。',
    '',
    isPaid ? '期待在起跑線與您相見，預祝挑戰成功、平安完賽！' : '祝您備賽順利、平安完賽！',
    'TUR 台灣超級跑者｜跑管家賽事團隊 敬上'
  ].join('\n');

  const bannerBg = isModify ? '#1d4ed8' : (isPaid ? '#065f46' : '#0f172a');
  const htmlBody =
    '<div style="font-family:\'Noto Sans TC\',\'Microsoft JhengHei\',Arial,sans-serif;max-width:680px;margin:0 auto;color:#0f172a;background:#f8fafc;padding:16px;">' +
    '<div style="background:' + bannerBg + ';color:#ffffff;padding:20px 24px;border-radius:14px 14px 0 0;">' +
      '<div style="font-size:12px;color:#fbbf24;font-weight:bold;letter-spacing:1px;">跑管家｜TUR 台灣超級跑者賽事通知</div>' +
      '<h2 style="margin:6px 0 0;font-size:20px;line-height:1.35;">' + escapeHtmlServer(isModify ? '✏️ 報名資料修改確認通知' : (isPaid ? '✅ 報名暨付款確認通知' : '📋 報名成功通知')) + '（' + escapeHtmlServer(regModeLabel) + '）</h2>' +
    '</div>' +
    '<div style="background:#ffffff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 14px 14px;padding:22px 24px;line-height:1.7;font-size:14px;">' +
      '<p style="margin:0 0 10px;"><b>' + escapeHtmlServer(first.name || '跑者') + '</b> 您好：</p>' +
      '<p style="margin:0 0 16px;color:#334155;">' + escapeHtmlServer(introLine) + '</p>' +

      '<div style="background:#f1f5f9;border-radius:10px;padding:14px 16px;margin-bottom:16px;">' +
        '<div style="font-weight:bold;color:#0f172a;margin-bottom:8px;">' + escapeHtmlServer(section1Title) + '</div>' +
        '<div style="font-size:13px;color:#1e293b;white-space:pre-line;">' + escapeHtmlServer(orderLines.join('\n')) + '</div>' +
      '</div>' +

      '<table style="width:100%;border-collapse:collapse;margin-bottom:18px;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">' +
        '<thead><tr style="background:#1e293b;color:#ffffff;font-size:12px;text-align:left;">' +
          '<th style="padding:8px 10px;">活動名稱</th>' +
          '<th style="padding:8px 10px;">選手 / 組別</th>' +
          '<th style="padding:8px 10px;">報名序號' + (isPaid ? ' / 號碼布' : '') + '</th>' +
          '<th style="padding:8px 10px;text-align:right;">金額</th>' +
        '</tr></thead>' +
        '<tbody>' + detailHtmlRows.join('') + '</tbody>' +
      '</table>' +
      routeHtmlBlock +

      '<div style="text-align:center;margin:20px 0;padding:16px;background:#eff6ff;border:2px solid #38bdf8;border-radius:12px;">' +
        '<div style="font-size:12px;font-weight:bold;color:#0369a1;margin-bottom:8px;">🌐 TUR 跑管家官方網站（資料修改 / 自助報到 / 賽道戰情室）</div>' +
        '<a href="' + escapeHtmlServer(siteUrl) + '" target="_blank" style="display:inline-block;background:#0f172a;color:#fbbf24;text-decoration:none;font-weight:bold;padding:11px 24px;border-radius:10px;font-size:14px;">👉 立即開啟 TUR 跑管家網站</a>' +
        '<div style="margin-top:8px;font-size:12px;color:#334155;word-break:break-all;">網址：<a href="' + escapeHtmlServer(siteUrl) + '" style="color:#0284c7;">' + escapeHtmlServer(siteUrl) + '</a></div>' +
      '</div>' +

      '<div style="border-left:4px solid #f59e0b;background:#fffbeb;padding:12px 14px;border-radius:6px;margin-bottom:16px;font-size:13px;">' +
        '<div style="font-weight:bold;color:#92400e;margin-bottom:4px;">✏️ 報名資料查詢與修改方式</div>' +
        '<div style="color:#451a03;white-space:pre-line;">' + escapeHtmlServer(modifyText) + '</div>' +
      '</div>' +

      '<div style="border:1px solid #cbd5e1;border-radius:10px;padding:14px 16px;background:#f8fafc;font-size:13px;">' +
        '<div style="font-weight:bold;color:#0f172a;font-size:14px;margin-bottom:8px;">📡 賽前／當日自助報到、晶片作業與賽道戰情查詢指南（首頁「🏃 選手專區」）</div>' +
        '<ol style="margin:0;padding-left:20px;color:#334155;">' +
          '<li style="margin-bottom:8px;"><b>✍️ 自助寫卡與報到</b>（Android Chrome 支援 NFC）：開啟網站 → 首頁點選「<b>🏃 選手專區</b>」→ 選擇場次 →「自助寫卡/報到」→ 輸入姓名與身分證字號，手機貼近空白晶片卡即可秒速寫卡報到。（iPhone 或無 NFC 手機請至現場發卡櫃檯由工作人員協助。）</li>' +
          '<li style="margin-bottom:8px;"><b>🔍 自助查詢晶片</b>：於「<b>🏃 選手專區</b>」點選「自助查詢晶片」貼卡，立即核對姓名、組別與報到狀態。</li>' +
          '<li style="margin-bottom:8px;"><b>⚡ 賽道戰情室（即時成績與站點進度）</b>：於「<b>🏃 選手專區</b>」選場次後點擊「⚡ 賽道戰情室」（或首頁「成績查詢 → 即時成績」），跑者與親友皆可掌握分組動態名次與各站通過時間，結案後還可直接下載完賽證書。</li>' +
          '<li style="margin-bottom:0;"><b>🛑 賽道棄賽回報（DNF）</b>：賽途中若因身體不適須提前退賽，請至首頁「<b>🏃 選手專區 → 🛑 棄賽回報</b>」感應晶片或請志工代辦回報，以利大會即時掌握安全並安排接駁。</li>' +
        '</ol>' +
      '</div>' +

      '<p style="margin:18px 0 0;font-size:13px;color:#475569;">' + escapeHtmlServer(isPaid ? '期待在起跑線與您相見，預祝挑戰成功、平安完賽！' : '祝您備賽順利、平安完賽！') + '<br><b>TUR 台灣超級跑者｜跑管家賽事團隊 敬上</b></p>' +
    '</div></div>';

  return { subject: subject, textBody: textBody, htmlBody: htmlBody, regModeLabel: regModeLabel, siteUrl: siteUrl };
}

/* ============================================================================
 * 7. 報名、對帳、金流與選手異動處理函式
 * ============================================================================ */

function handleRegisterRunner(payload, authCtx) {
  const runners = Array.isArray(payload.runners) ? payload.runners : (payload.runner ? [payload.runner] : []);
  if (!runners.length) return { ok: false, error: '無報名選手資料' };

  const callerRole = authCtx ? String(authCtx.r || '').trim().toLowerCase() : '';
  const isAdminOrOrg = (callerRole === 'super_admin' || callerRole === 'organizer');

  // 高效能精準讀欄：僅讀取必要欄位做重複報名、名額與主鍵檢核，避免反序列化整張 Participants 表
  const pSheet = ensureSheet('Participants');
  const pLastRow = pSheet.getLastRow();
  const pLastCol = pSheet.getLastColumn();
  const pHeaders = pSheet.getRange(1, 1, 1, pLastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const idxPid = pHeaders.indexOf('participantId');
  const idxEv = pHeaders.indexOf('eventId');
  const idxCat = pHeaders.indexOf('catId');
  const idxIdCard = pHeaders.indexOf('idCard');
  const idxPayStatus = pHeaders.indexOf('payStatus');

  const targetEvSet = {};
  runners.forEach(function (r) {
    const eid = String((r && r.eventId) || '').trim();
    if (eid) targetEvSet[eid] = true;
  });

  const existingPidSet = {};
  const activeIdByEv = {};
  const evCountMap = {};
  const catCountMap = {};
  if (pLastRow > 1) {
    const numRows = pLastRow - 1;
    const pidVals = idxPid >= 0 ? pSheet.getRange(2, idxPid + 1, numRows, 1).getValues() : [];
    const evVals = idxEv >= 0 ? pSheet.getRange(2, idxEv + 1, numRows, 1).getValues() : [];
    const catVals = idxCat >= 0 ? pSheet.getRange(2, idxCat + 1, numRows, 1).getValues() : [];
    const idVals = idxIdCard >= 0 ? pSheet.getRange(2, idxIdCard + 1, numRows, 1).getValues() : [];
    const payVals = idxPayStatus >= 0 ? pSheet.getRange(2, idxPayStatus + 1, numRows, 1).getValues() : [];
    for (let r = 0; r < numRows; r++) {
      const pidVal = idxPid >= 0 ? String(pidVals[r][0] || '').trim() : '';
      if (pidVal) existingPidSet[pidVal] = true;
      const evVal = idxEv >= 0 ? String(evVals[r][0] || '').trim() : '';
      if (!evVal || !targetEvSet[evVal]) continue;
      const stVal = idxPayStatus >= 0 ? String(payVals[r][0] || '').trim().toUpperCase() : '';
      if (stVal === 'CANCELLED') continue;
      evCountMap[evVal] = (evCountMap[evVal] || 0) + 1;
      const catVal = idxCat >= 0 ? String(catVals[r][0] || '').trim() : '';
      if (catVal) catCountMap[catVal] = (catCountMap[catVal] || 0) + 1;
      const idVal = idxIdCard >= 0 ? String(idVals[r][0] || '').trim().toUpperCase() : '';
      if (idVal) activeIdByEv[evVal + '::' + idVal] = pidVal;
    }
  }

  const eventsList = readSheetAsObjects('Events', 'eventId');
  const evMap = {};
  eventsList.forEach(function (e) { evMap[String(e.eventId || '').trim()] = e; });
  const catsList = readSheetAsObjects('Categories', 'catId');
  const catMap = {};
  catsList.forEach(function (c) { catMap[String(c.catId || '').trim()] = c; });

  const batchSeenKeys = {};
  for (let i = 0; i < runners.length; i++) {
    const r = runners[i] || {};
    const targetEv = String(r.eventId || '').trim();
    const targetCat = String(r.catId || '').trim();
    const targetId = String(r.idCard || '').trim().toUpperCase();
    const targetPid = String(r.participantId || '').trim();
    if (!targetEv) return { ok: false, error: '缺少活動代碼 eventId' };
    const evObj = evMap[targetEv];
    const catObj = catMap[targetCat];
    if (!evObj) return { ok: false, error: '找不到對應活動：' + targetEv };

    if (!isAdminOrOrg) {
      const openChk = isEventOpenForRegServer(evObj);
      if (!openChk.ok) return { ok: false, error: openChk.error || '本活動目前非開放報名時段' };
      const maxQ = Number(evObj.maxQuota || 0);
      if (maxQ > 0 && (evCountMap[targetEv] || 0) >= maxQ) {
        return { ok: false, error: '本活動報名總名額已滿（上限 ' + maxQ + ' 人）' };
      }
      const catQ = Number((catObj && catObj.quota) || 0);
      if (catQ > 0 && (catCountMap[targetCat] || 0) >= catQ) {
        return { ok: false, error: '組別「' + (catObj.name || targetCat) + '」報名名額已滿（上限 ' + catQ + ' 人）' };
      }
      if (!targetId) return { ok: false, error: '缺少報名身分證字號' };
    } else if (callerRole === 'organizer') {
      const ownChk = assertEventOwnership_(authCtx, targetEv);
      if (!ownChk.ok) return ownChk;
    }

    if (targetEv && targetId) {
      const dupKey = targetEv + '::' + targetId;
      if (batchSeenKeys[dupKey]) {
        return { ok: false, error: '同批次報名包含重複身分證：' + maskIdCardServer(targetId) };
      }
      batchSeenKeys[dupKey] = true;
      const existPid = activeIdByEv[dupKey];
      if (existPid && (existPid !== targetPid || !isAdminOrOrg)) {
        return { ok: false, error: '本場已重複報名：身分證 ' + maskIdCardServer(targetId) + ' 已存在有效報名紀錄，不可重複存檔' };
      }
    }
    evCountMap[targetEv] = (evCountMap[targetEv] || 0) + 1;
    if (targetCat) catCountMap[targetCat] = (catCountMap[targetCat] || 0) + 1;
  }

  const savedIds = [];
  const toBatchInsert = [];
  const normalizedRunners = [];
  runners.forEach(function (rawRunner, idx) {
    const r = Object.assign({}, rawRunner);
    const evObj = evMap[String(r.eventId || '').trim()] || {};
    const catObj = catMap[String(r.catId || '').trim()] || null;
    if (!isAdminOrOrg) {
      // 資安防護：公開報名強制由後端重算金額、清零付款／號碼布／晶片欄位，且禁止覆寫既有 participantId
      let newPid = String(r.participantId || '').trim();
      if (!newPid || existingPidSet[newPid]) {
        do {
          newPid = 'TUR-' + Date.now() + '-' + Math.floor(1000 + Math.random() * 9000) + '-' + idx;
        } while (existingPidSet[newPid]);
      }
      r.participantId = newPid;
      r.payStatus = 'UNPAID';
      r.bibNumber = '';
      r.tradeNo = '';
      r.paidAt = '';
      r.chipUid = '';
      r.checkinStatus = 'pending';
      r.raceStatus = 'dns';
      r.penaltySeconds = 0;
      if (catObj) {
        const eff = recalcDraftMemberPriceServer(evObj, catObj, r);
        if (eff && Number.isFinite(eff.totalAmount) && eff.totalAmount >= 0) {
          r.totalAmount = eff.totalAmount;
        }
      }
    } else if (!r.participantId) {
      let genPid = '';
      do {
        genPid = 'TUR-' + Date.now() + '-' + Math.floor(1000 + Math.random() * 9000) + '-' + idx;
      } while (existingPidSet[genPid]);
      r.participantId = genPid;
    }
    if (!r.createdAt) r.createdAt = formatNow();
    if (isAdminOrOrg && existingPidSet[String(r.participantId).trim()]) {
      handleUpsertRow('Participants', 'participantId', r);
    } else {
      toBatchInsert.push(r);
      existingPidSet[String(r.participantId).trim()] = true;
    }
    normalizedRunners.push(r);
    savedIds.push(r.participantId);
  });
  if (toBatchInsert.length) {
    const rows = toBatchInsert.map(function (obj) {
      return pHeaders.map(function (col) { return formatWriteCell(col, obj[col]); });
    });
    pSheet.getRange(pSheet.getLastRow() + 1, 1, rows.length, pHeaders.length).setValues(rows);
  }

  // 外部匯入不自動寄信；一般報名（個人／團報僅寄給團長／聯合報名合併寄一封完整明細信）寄發確認信
  let emailSent = false;
  let emailTo = '';
  const skipMail = payload.skipMail === true || String((normalizedRunners[0] && normalizedRunners[0].payMethod) || '') === 'EXTERNAL_IMPORT';
  if (!skipMail) {
    try {
      const first = normalizedRunners[0];
      emailTo = String(first.email || '').trim();
      if (emailTo) {
        const cfg = readGlobalConfigMap();
        const siteUrl = resolvePublicSiteUrl(payload, cfg);
        const isPaid = String(first.payStatus || '').toUpperCase() === 'PAID';
        const mailObj = buildTurRunnerEmail({
          kind: isPaid ? 'paid' : 'register',
          runners: normalizedRunners,
          evMap: evMap,
          catMap: catMap,
          cfg: cfg,
          siteUrl: siteUrl
        });
        if (mailObj) {
          emailSent = Boolean(sendTurMailSafe(emailTo, mailObj.subject, mailObj.textBody, mailObj.htmlBody));
        }
      }
    } catch (_) {}
  }

  return { ok: true, count: savedIds.length, participantIds: savedIds, emailSent: emailSent, emailTo: emailTo };
}

function sendModifyConfirmationMailServer(runnersList, recipientEmail, payload) {
  const emailTo = String(recipientEmail || '').trim();
  if (!emailTo || !Array.isArray(runnersList) || !runnersList.length) return { sent: false, emailTo: '' };
  try {
    const cfg = readGlobalConfigMap();
    const siteUrl = resolvePublicSiteUrl(payload || {}, cfg);
    const evMap = {};
    readSheetAsObjects('Events', 'eventId').forEach(function (e) { evMap[e.eventId] = e; });
    const catMap = {};
    readSheetAsObjects('Categories', 'catId').forEach(function (c) { catMap[c.catId] = c; });
    const mailObj = buildTurRunnerEmail({
      kind: 'modify',
      runners: runnersList,
      evMap: evMap,
      catMap: catMap,
      cfg: cfg,
      siteUrl: siteUrl
    });
    if (mailObj) {
      const sentOk = Boolean(sendTurMailSafe(emailTo, mailObj.subject, mailObj.textBody, mailObj.htmlBody));
      return { sent: sentOk, emailTo: emailTo };
    }
  } catch (_) {}
  return { sent: false, emailTo: emailTo };
}

function handleUpdateSelfRegistration(payload) {
  const pid = String(payload.participantId || '').trim();
  const idCard = String(payload.idCard || '').trim().toUpperCase();
  const patch = payload.patch || {};
  if (!pid || !idCard) return { ok: false, error: '缺少驗證資料' };

  const all = readSheetAsObjects('Participants', 'participantId');
  const target = all.find(function (p) { return String(p.participantId) === pid; });
  if (!target) return { ok: false, error: '查無此報名紀錄' };

  // 驗證本人身分證，或同團團長身分證
  let authorized = String(target.idCard || '').trim().toUpperCase() === idCard;
  if (!authorized && target.groupCode) {
    const groupMembers = all.filter(function (p) {
      return String(p.eventId) === String(target.eventId) &&
        String(p.groupCode || '').trim().toUpperCase() === String(target.groupCode).trim().toUpperCase() &&
        String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
    });
    const leader = groupMembers.find(function (m) { return String(m.groupRole || '').toLowerCase() === 'leader'; }) || groupMembers[0];
    if (leader && String(leader.idCard || '').trim().toUpperCase() === idCard) {
      authorized = true;
    }
  }
  if (!authorized) return { ok: false, error: '身分驗證失敗，無權修改此筆資料' };

  const targetStatus = String(target.payStatus || '').toUpperCase();
  const targetRaceSt = String(target.raceStatus || '').toLowerCase();
  const allEvs = readSheetAsObjects('Events', 'eventId');
  const evObj = allEvs.find(function (e) { return String(e.eventId) === String(target.eventId); });
  if (targetStatus === 'CANCELLED' || targetRaceSt === 'finished' || (evObj && String(evObj.status || '').toLowerCase() === 'finished')) {
    return { ok: false, error: '本筆資料已取消、完賽或活動已結案鎖定，不可修改' };
  }

  const isPaid = targetStatus === 'PAID';
  const safeKeys = ['phone', 'email', 'city', 'emergencyName', 'emergencyPhone', 'diet', 'remark', 'customFieldsJson'];
  if (!isPaid && (!evObj || String(evObj.status || '').toLowerCase() !== 'closed')) {
    // 禁止前端直接竄改 totalAmount，若改組或改加購由後端重新計算
    safeKeys.push('catId', 'addonsDetail', 'remittanceLast5');
  }
  const merged = Object.assign({}, target);
  safeKeys.forEach(function (k) {
    if (patch.hasOwnProperty(k) && patch[k] !== undefined) merged[k] = patch[k];
  });
  if (!isPaid && (patch.hasOwnProperty('catId') || patch.hasOwnProperty('addonsDetail'))) {
    const allCats = readSheetAsObjects('Categories', 'catId');
    const nextCat = allCats.find(function (c) {
      return String(c.catId || '').trim() === String(merged.catId || '').trim() &&
        String(c.eventId || '').trim() === String(target.eventId || '').trim();
    });
    if (!nextCat) return { ok: false, error: '選擇的組別不存在或不屬於本活動' };
    const eff = recalcDraftMemberPriceServer(evObj || {}, nextCat, merged);
    if (eff && Number.isFinite(eff.totalAmount) && eff.totalAmount >= 0) {
      merged.totalAmount = eff.totalAmount;
    }
  }
  handleUpsertRow('Participants', 'participantId', merged);

  // 若團長修改 Email，同步更新全團成員 Email（一次批次寫入）
  const targetGroupCode = String(target.groupCode || '').trim().toUpperCase();
  if (targetGroupCode && patch.email && String(target.idCard || '').trim().toUpperCase() === idCard) {
    const emailUpdates = [];
    all.forEach(function (m) {
      if (String(m.participantId) !== pid &&
          String(m.eventId) === String(target.eventId) &&
          String(m.groupCode || '').trim().toUpperCase() === targetGroupCode) {
        m.email = patch.email;
        emailUpdates.push({ participantId: m.participantId, email: patch.email });
      }
    });
    if (emailUpdates.length) {
      handleBatchUpdateParticipants({ updates: emailUpdates, sendMail: false });
    }
  }

  // 補齊「修改報名資料重寄最新確認信」：個人寄本人；團報重寄整團最新明細給團長
  let mailInfo = { sent: false, emailTo: '' };
  if (targetGroupCode) {
    const groupMembers = all
      .filter(function (m) {
        return String(m.eventId) === String(target.eventId) &&
          String(m.groupCode || '').trim().toUpperCase() === targetGroupCode &&
          String(m.payStatus || '').toUpperCase() !== 'CANCELLED';
      })
      .map(function (m) { return String(m.participantId) === pid ? merged : m; });
    groupMembers.sort(function (a, b) {
      const al = String(a.groupRole || '').toLowerCase() === 'leader' ? 0 : 1;
      const bl = String(b.groupRole || '').toLowerCase() === 'leader' ? 0 : 1;
      return al - bl;
    });
    const leader = groupMembers[0] || merged;
    mailInfo = sendModifyConfirmationMailServer(groupMembers, leader.email || merged.email, payload);
  } else {
    mailInfo = sendModifyConfirmationMailServer([merged], merged.email, payload);
  }

  return { ok: true, participantId: pid, emailSent: mailInfo.sent, emailTo: mailInfo.emailTo };
}

/**
 * 取消報到一致性防護：當選手 checkinStatus 被明確設為 pending 時，
 * 伺服器端自動作廢 TimingLogs 中對應的 CHECKIN 有效紀錄，避免跨裝置／即時成績頁仍計入報到人數。
 */
function invalidateCheckinLogsForParticipants_(pairs) {
  if (!Array.isArray(pairs) || !pairs.length) return 0;
  const keySet = {};
  let hasAny = false;
  pairs.forEach(function (pair) {
    const evId = String((pair && pair.eventId) || '').trim();
    const bibU = String((pair && pair.bibNumber) || '').trim().toUpperCase();
    if (evId && bibU) {
      keySet[evId + '::' + bibU] = true;
      hasAny = true;
    }
  });
  if (!hasAny) return 0;

  const sheet = ensureSheet('TimingLogs');
  const headers = SHEET_SCHEMAS['TimingLogs'];
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 0;
  const lastCol = headers.length;
  const evIdx = headers.indexOf('eventId');
  const bibIdx = headers.indexOf('bibNumber');
  const stIdx = headers.indexOf('stationCode');
  const validIdx = headers.indexOf('isValid');
  if (evIdx < 0 || bibIdx < 0 || stIdx < 0 || validIdx < 0) return 0;

  const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  const dirtyRows = [];
  for (let r = 0; r < values.length; r++) {
    const evId = String(values[r][evIdx] || '').trim();
    const bibU = String(values[r][bibIdx] || '').trim().toUpperCase();
    const stCode = String(values[r][stIdx] || '').trim().toUpperCase();
    if (stCode !== 'CHECKIN') continue;
    if (!keySet[evId + '::' + bibU]) continue;
    const rawV = values[r][validIdx];
    const isCurrentlyInvalid = (rawV === false || rawV === 0 || String(rawV || '').trim().toLowerCase() === 'false' || String(rawV || '').trim() === '0');
    if (isCurrentlyInvalid) continue;
    values[r][validIdx] = false;
    dirtyRows.push(r);
  }
  if (!dirtyRows.length) return 0;
  if (dirtyRows.length <= 25) {
    dirtyRows.forEach(function (rIdx) {
      sheet.getRange(rIdx + 2, validIdx + 1).setValue(false);
    });
  } else {
    const validColVals = values.map(function (row) { return [row[validIdx]]; });
    sheet.getRange(2, validIdx + 1, values.length, 1).setValues(validColVals);
  }
  return dirtyRows.length;
}

function handleUpdateParticipant(payload, authCtx) {
  const pid = String(payload.participantId || '').trim();
  if (!pid) return { ok: false, error: '缺少 participantId' };
  const callerRole = authCtx ? String(authCtx.r || '').trim().toLowerCase() : '';
  const isCancelCheckin = payload.hasOwnProperty('checkinStatus') && String(payload.checkinStatus || '').trim().toLowerCase() === 'pending';
  let cachedTarget = null;
  const resolveTarget = function () {
    if (cachedTarget !== null) return cachedTarget;
    const all = readSheetAsObjects('Participants', 'participantId');
    cachedTarget = all.find(function (p) { return String(p.participantId || '').trim() === pid; }) || false;
    return cachedTarget;
  };
  const syncCancelCheckinLogs = function (res) {
    if (res && res.ok && isCancelCheckin) {
      const t = resolveTarget();
      const evId = String((t && t.eventId) || payload.eventId || '').trim();
      const bibU = String((t && t.bibNumber) || payload.bibNumber || '').trim().toUpperCase();
      if (evId && bibU) invalidateCheckinLogsForParticipants_([{ eventId: evId, bibNumber: bibU }]);
    }
    return res;
  };
  if (callerRole === 'self_runner') {
    const target = resolveTarget();
    if (!target || String(target.eventId || '').trim() !== String(authCtx.e || '').trim()) {
      return { ok: false, error: '🔐 權限隔離：自助報到僅可更新本場次參賽晶片狀態' };
    }
    const safeSelfPatch = { participantId: pid };
    if (payload.hasOwnProperty('chipUid') && payload.chipUid !== undefined) safeSelfPatch.chipUid = payload.chipUid;
    if (pid === String(authCtx.u || '').trim() && payload.hasOwnProperty('checkinStatus') && payload.checkinStatus !== undefined) {
      safeSelfPatch.checkinStatus = payload.checkinStatus;
    }
    return syncCancelCheckinLogs(handleUpsertRow('Participants', 'participantId', safeSelfPatch));
  }
  if (authCtx && callerRole !== 'super_admin') {
    const target = resolveTarget();
    const evId = (target && target.eventId) || payload.eventId || '';
    const ownChk = assertEventOwnership_(authCtx, evId, { allowOperator: true });
    if (!ownChk.ok) return ownChk;
    // 作業員僅可更新報到、晶片與賽事狀態，禁止修改金額與付款狀態
    if (callerRole === 'operator') {
      const safeOpPatch = { participantId: pid };
      ['chipUid', 'checkinStatus', 'raceStatus', 'remark', 'customFieldsJson', 'bibNumber'].forEach(function (k) {
        if (payload.hasOwnProperty(k) && payload[k] !== undefined) safeOpPatch[k] = payload[k];
      });
      return syncCancelCheckinLogs(handleUpsertRow('Participants', 'participantId', safeOpPatch));
    }
  }
  // 效能優化＋規則重整：單筆更新／後台入帳僅執行單次 Upsert，不再整表重讀亦不再自動寄發入帳確認信
  return syncCancelCheckinLogs(handleUpsertRow('Participants', 'participantId', payload));
}

function resolveOrganizerNotifyEmail(ev, cfg) {
  const users = readSheetAsObjects('Users');
  const ownerKey = String((ev && ev.ownerUsername) || '').trim().toLowerCase();
  if (ownerKey) {
    for (let i = 0; i < users.length; i++) {
      const u = users[i];
      if (String(u.username || '').trim().toLowerCase() === ownerKey) {
        const em = String(u.email || '').trim();
        if (em && em.indexOf('@') > 0) {
          return { email: em, name: String(u.displayName || u.username || ''), source: 'organizer' };
        }
      }
    }
  }
  const c = cfg || readGlobalConfigMap();
  const cfgFallback = String(c.notifyEmail || c.adminEmail || c.contactEmail || '').trim();
  if (cfgFallback && cfgFallback.indexOf('@') > 0) {
    return { email: cfgFallback, name: '系統預設信箱', source: 'config' };
  }
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    if (String(u.role || '').trim().toLowerCase() === 'super_admin' && normalizeEnabledServer(u.enabled) === 1) {
      const em = String(u.email || '').trim();
      if (em && em.indexOf('@') > 0) {
        return { email: em, name: String(u.displayName || u.username || ''), source: 'super_admin' };
      }
    }
  }
  try {
    const activeEm = String(Session.getActiveUser().getEmail() || '').trim();
    if (activeEm && activeEm.indexOf('@') > 0) {
      return { email: activeEm, name: '系統管理信箱', source: 'session' };
    }
  } catch (_) {}
  return { email: '', name: '', source: 'none' };
}

function stripDowngradeRemarkServer(remarkStr) {
  return String(remarkStr || '')
    .replace(/\s*\[(?:賽前)?降組[（(:：][^\]]*\]/g, '')
    .trim();
}

function parseDnfCoordsServer_(raw) {
  const empty = { valid: false, latLng: '', accuracy: null, formatted: '', mapsUrl: '', navUrl: '' };
  const s = String(raw || '').trim();
  if (!s) return empty;
  const m = s.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (!m) return empty;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return empty;
  let accuracy = null;
  const accM = s.match(/±\s*(\d+(?:\.\d+)?)\s*m/i);
  if (accM) {
    const a = Number(accM[1]);
    if (isFinite(a) && a > 0) accuracy = Math.round(a);
  }
  const latLng = lat.toFixed(6) + ',' + lng.toFixed(6);
  const formatted = accuracy ? (latLng + ' (±' + accuracy + 'm)') : latLng;
  const enc = encodeURIComponent(latLng);
  return {
    valid: true,
    latLng: latLng,
    accuracy: accuracy,
    formatted: formatted,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=' + enc,
    navUrl: 'https://www.google.com/maps/dir/?api=1&destination=' + enc
  };
}

function handleReportRunnerDnf(payload, authCtx) {
  const pid = String(payload.participantId || '').trim();
  const evId = String(payload.eventId || '').trim();
  const idCard = String(payload.idCard || '').trim().toUpperCase();
  const reqName = String(payload.name || '').trim();
  const dnfNote = String(payload.dnfNote || payload.note || '').trim().slice(0, 200);
  const dnfAt = String(payload.dnfAt || formatNow()).trim();
  const source = String(payload.source || 'self_service').trim();
  const parsedGps = parseDnfCoordsServer_(payload.dnfCoords);
  const dnfCoordsVal = parsedGps.valid ? parsedGps.formatted : '';

  const parts = readSheetAsObjects('Participants');
  let target = null;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (pid && String(p.participantId || '').trim() === pid) {
      target = p;
      break;
    }
    if (!pid && evId && idCard && String(p.eventId || '').trim() === evId && String(p.idCard || '').trim().toUpperCase() === idCard && String(p.payStatus || '').toUpperCase() === 'PAID') {
      target = p;
      break;
    }
  }
  if (!target) return { ok: false, error: '查無此參賽紀錄，無法回報棄賽' };

  // 安全驗證：須為本活動工作人員 Token，或提供相符的本人身分證字號（防範僅靠公開 participantId 惡意棄賽）
  const staffOk = authCtx && assertEventOwnership_(authCtx, target.eventId, { allowOperator: true }).ok;
  if (!staffOk) {
    const targetIdCard = String(target.idCard || '').trim().toUpperCase();
    if (!idCard || !targetIdCard || idCard !== targetIdCard) {
      return { ok: false, error: '身分驗證失敗：選手自助棄賽須驗證本人身分證字號' };
    }
    if (reqName && String(target.name || '').trim() && reqName !== String(target.name || '').trim()) {
      return { ok: false, error: '身分驗證失敗：姓名與報名紀錄不符' };
    }
  }

  if (String(target.payStatus || '').toUpperCase() !== 'PAID') {
    return { ok: false, error: '僅限已繳費參賽選手回報棄賽（DNF）' };
  }
  if (!staffOk && String(target.raceStatus || '').toLowerCase() === 'finished') {
    return { ok: false, error: '本選手已完賽，無法透過自助棄賽覆寫完賽狀態' };
  }

  const evs = readSheetAsObjects('Events');
  let ev = null;
  for (let i = 0; i < evs.length; i++) {
    if (String(evs[i].eventId || '').trim() === String(target.eventId || '').trim()) { ev = evs[i]; break; }
  }
  if (ev && String(ev.status || '').toLowerCase() === 'finished') {
    return { ok: false, error: '本活動已結案鎖定，無法異動棄賽狀態' };
  }
  const cats = readSheetAsObjects('Categories');
  let cat = null;
  for (let i = 0; i < cats.length; i++) {
    if (String(cats[i].catId || '').trim() === String(target.catId || '').trim()) { cat = cats[i]; break; }
  }

  let cf = {};
  try {
    const parsed = JSON.parse(String(target.customFieldsJson || '{}'));
    if (parsed && typeof parsed === 'object') cf = parsed;
  } catch (_) {}
  cf.dnf = {
    dnfAt: dnfAt,
    dnfNote: dnfNote,
    source: source
  };
  if (dnfCoordsVal) cf.dnf.dnfCoords = dnfCoordsVal;
  const nextCfJson = JSON.stringify(cf);
  const cleanRem = String(target.remark || '').replace(/\s*\[棄賽回報 DNF[^\]]*\]/g, '').trim();
  const dnfTag = '[棄賽回報 DNF ' + dnfAt.slice(11) + (dnfNote ? '：' + dnfNote : '') + ']';
  const nextRemark = cleanRem ? (cleanRem + ' ' + dnfTag) : dnfTag;

  const updObj = {
    participantId: target.participantId,
    raceStatus: 'dnf',
    remark: nextRemark,
    customFieldsJson: nextCfJson
  };
  if (dnfCoordsVal) updObj.dnfCoords = dnfCoordsVal;
  const updRes = handleUpsertRow('Participants', 'participantId', updObj);
  if (!updRes.ok) return updRes;

  // 若系統啟用自動寄信，寄發棄賽通報給本場活動承辦人信箱（無則退回系統預設信箱）
  let emailSent = false;
  let emailTo = '';
  try {
    const cfg = readGlobalConfigMap();
    if (String(cfg.autoSendEmail || '1') === '1') {
      const dest = resolveOrganizerNotifyEmail(ev, cfg);
      if (dest && dest.email) {
        const evName = (ev && ev.nameZh) ? ev.nameZh : String(target.eventId || '路跑賽事');
        const bib = String(target.bibNumber || '未配號');
        const runnerName = String(target.name || '');
        const catName = (cat && cat.name) ? cat.name : String(target.catId || '-');
        const phone = String(target.phone || '未填');
        const dnfProg = computeRunnerProgressForDnf_(target.eventId, target, cat, { cats: cats });
        const subject = '【棄賽通報】' + evName + '｜號碼布 ' + bib + ' ' + runnerName;
        const bodyText = [
          '您好（' + (dest.name || '活動承辦人') + '）：',
          '',
          '系統收到一筆現場／選手自助棄賽通報（DNF），請立即確認選手安全狀況並通知賽道志工：',
          '',
          '• 活動名稱：' + evName,
          '• 選手姓名：' + runnerName,
          '• 號碼布編號：' + bib,
          '• 參賽組別：' + catName,
          '• 聯絡電話：' + phone,
          '• 棄賽回報時間：' + dnfAt,
          '• 目前位置／簡要原因：' + (dnfNote || '（未填寫）'),
          '• 📍 棄賽定位導航：' + (parsedGps.valid ? (parsedGps.navUrl + '（座標 ' + parsedGps.formatted + '）') : '未提供 GPS 定位'),
          '• 該組別應經管制站順序：' + dnfProg.routeText,
          '• 目前最新過站進度（已通過站點）：' + dnfProg.passedText,
          '• 原定下一站：' + dnfProg.nextStationText,
          '',
          '— 跑管家｜TUR 台灣超級跑者 系統自動通報'
        ].join('\n');
        const htmlBody = [
          '<div style="font-family:sans-serif;max-width:560px;margin:0 auto;border:2px solid #f43f5e;border-radius:12px;overflow:hidden;">',
          '<div style="background:#881337;color:#ffffff;padding:14px 18px;font-weight:bold;font-size:16px;">🛑 賽道棄賽通報（DNF）</div>',
          '<div style="padding:16px 18px;font-size:14px;color:#0f172a;line-height:1.7;">',
          '<p style="margin:0 0 10px;">請立即確認以下選手安全狀況並留意賽道收容：</p>',
          '<table style="width:100%;border-collapse:collapse;font-size:13px;">',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;width:36%;">活動名稱</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtmlServer(evName) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">選手姓名</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;color:#be123c;">' + escapeHtmlServer(runnerName) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">號碼布編號</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-family:monospace;font-weight:bold;">' + escapeHtmlServer(bib) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">參賽組別</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtmlServer(catName) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">聯絡電話</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-family:monospace;">' + escapeHtmlServer(phone) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">棄賽時間</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-family:monospace;">' + escapeHtmlServer(dnfAt) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#fff1f2;border:1px solid #fecdd3;font-weight:bold;">位置／原因</td><td style="padding:6px 8px;background:#fff1f2;border:1px solid #fecdd3;font-weight:bold;">' + escapeHtmlServer(dnfNote || '（未填寫）') + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f0f9ff;border:1px solid #bae6fd;font-weight:bold;">📍 棄賽定位導航</td><td style="padding:6px 8px;background:#f0f9ff;border:1px solid #bae6fd;">' + (parsedGps.valid ? ('<a href="' + parsedGps.navUrl + '" target="_blank" rel="noopener noreferrer" style="color:#0369a1;font-weight:bold;text-decoration:underline;">📍 一鍵開啟 Google Maps 路線導航</a><div style="color:#475569;font-size:12px;margin-top:2px;">座標：' + escapeHtmlServer(parsedGps.formatted) + '</div>') : '<span style="color:#64748b;">未提供 GPS 定位</span>') + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f0f9ff;border:1px solid #bae6fd;font-weight:bold;">本組應經站點</td><td style="padding:6px 8px;background:#f0f9ff;border:1px solid #bae6fd;color:#0c4a6e;">' + escapeHtmlServer(dnfProg.routeText) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#fffbeb;border:1px solid #fde68a;font-weight:bold;">最新過站進度</td><td style="padding:6px 8px;background:#fffbeb;border:1px solid #fde68a;"><div><b>已通過：</b>' + escapeHtmlServer(dnfProg.passedText) + '</div><div style="margin-top:3px;color:#b45309;"><b>原定下一站：</b>' + escapeHtmlServer(dnfProg.nextStationText) + '</div></td></tr>',
          '</table>',
          '<p style="margin:14px 0 0;font-size:12px;color:#64748b;">— 跑管家｜TUR 台灣超級跑者 系統自動通報</p>',
          '</div></div>'
        ].join('');
        emailSent = sendTurMailSafe(dest.email, subject, bodyText, htmlBody);
        if (emailSent) emailTo = dest.email;
      }
    }
  } catch (_) {}

  return {
    ok: true,
    participantId: target.participantId,
    raceStatus: 'dnf',
    dnfAt: dnfAt,
    dnfNote: dnfNote,
    dnfCoords: dnfCoordsVal,
    mapsUrl: parsedGps.mapsUrl,
    navUrl: parsedGps.navUrl,
    remark: nextRemark,
    customFieldsJson: nextCfJson,
    emailSent: emailSent,
    emailTo: emailTo
  };
}

function getEffectiveCategoryDistanceKmServer_(cat) {
  if (!cat || typeof cat !== 'object') return 0;
  const raw = Number(cat.distanceKm);
  if (isFinite(raw) && raw > 0) return raw;
  const rawStr = String(cat.distanceKm !== undefined && cat.distanceKm !== null ? cat.distanceKm : '').trim();
  if (rawStr) {
    const mRaw = rawStr.match(/(\d+(?:\.\d+)?)/);
    if (mRaw) {
      const parsedRaw = Number(mRaw[1]);
      if (isFinite(parsedRaw) && parsedRaw > 0) return parsedRaw;
    }
  }
  const nameStr = String(cat.name || '').trim();
  if (nameStr) {
    const mName = nameStr.match(/(\d+(?:\.\d+)?)\s*(?:km|k|公里)/i);
    if (mName) {
      const parsedName = Number(mName[1]);
      if (isFinite(parsedName) && parsedName > 0) return parsedName;
    }
  }
  return 0;
}

function parseTaipeiDateTimeMsServer_(str) {
  const s = String(str || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const hh = m[4] !== undefined ? Number(m[4]) : 0;
  const mm = m[5] !== undefined ? Number(m[5]) : 0;
  const ss = m[6] !== undefined ? Number(m[6]) : 0;
  return Date.UTC(y, mo, d, hh, mm, ss) - 8 * 3600000;
}

function reconcileRunnerTimingLogsOnDowngradeServer_(ev, participant, newCat, preloaded) {
  const empty = { restoredCount: 0, archivedCount: 0, updatedLogs: [] };
  if (!ev || !participant || !newCat) return empty;
  if (String(ev.raceType || '').toLowerCase() === 'lap_timed') return empty;
  const evId = String(ev.eventId || '').trim();
  const bibU = String(participant.bibNumber || '').trim().toUpperCase();
  if (!bibU) return empty;

  const opts = preloaded || {};
  const allLogs = Array.isArray(opts.timingLogs) ? opts.timingLogs : readSheetAsObjects('TimingLogs', 'logId');
  const expectedStations = getCategoryStations(evId, newCat, opts);
  const expectedCodeSet = {};
  for (let i = 0; i < expectedStations.length; i++) {
    const cd = String(expectedStations[i].stationCode || '').trim().toUpperCase();
    if (cd) expectedCodeSet[cd] = true;
  }
  const hasExpectedList = expectedStations.length > 0;
  const stripTags = function (s) {
    return String(s || '')
      .replace(/\s*\[(非本組站點|降組前原組紀錄|降組恢復有效|還原組別恢復有效)\]/g, '')
      .trim();
  };

  let restoredCount = 0;
  let archivedCount = 0;
  const updatedLogs = [];

  for (let i = 0; i < allLogs.length; i++) {
    const l = allLogs[i];
    if (!l || String(l.eventId || '').trim() !== evId) continue;
    if (String(l.bibNumber || '').trim().toUpperCase() !== bibU) continue;
    const stCode = String(l.stationCode || '').trim().toUpperCase();
    if (!stCode || stCode === 'CHECKIN' || stCode === 'WRITER' || stCode === 'START') continue;

    const isExpected = !hasExpectedList || Boolean(expectedCodeSet[stCode]);
    const noteStr = String(l.note || '');
    const isOffOrArchived = l.isValid === false && (
      noteStr.indexOf('[非本組站點]') >= 0 ||
      noteStr.indexOf('[降組前原組紀錄]') >= 0 ||
      noteStr.indexOf('非本站應經組別') >= 0
    );

    if (isExpected && isOffOrArchived) {
      const cleanNote = stripTags(noteStr);
      const nextNote = cleanNote ? (cleanNote + ' [降組恢復有效]') : '[降組恢復有效]';
      const upd = handleUpsertRow('TimingLogs', 'logId', { logId: l.logId, isValid: true, note: nextNote });
      if (upd && upd.ok) {
        restoredCount++;
        updatedLogs.push(Object.assign({}, l, { isValid: true, note: nextNote }));
      }
    } else if (!isExpected && l.isValid !== false) {
      const cleanNote = stripTags(noteStr);
      const nextNote = cleanNote ? (cleanNote + ' [降組前原組紀錄]') : '[降組前原組紀錄]';
      const upd = handleUpsertRow('TimingLogs', 'logId', { logId: l.logId, isValid: false, note: nextNote });
      if (upd && upd.ok) {
        archivedCount++;
        updatedLogs.push(Object.assign({}, l, { isValid: false, note: nextNote }));
      }
    }
  }
  return { restoredCount: restoredCount, archivedCount: archivedCount, updatedLogs: updatedLogs };
}

function handleApplySelfDowngrade(payload) {
  const evId = String(payload.eventId || '').trim();
  const idCard = String(payload.idCard || '').trim().toUpperCase();
  const name = String(payload.name || '').trim();
  const targetCatId = String(payload.targetCatId || '').trim();
  const notes = String(payload.notes || payload.reason || '').trim().slice(0, 200);
  if (!evId || !idCard || !name || !targetCatId) {
    return { ok: false, error: '請提供完整活動、身分證字號、姓名與目標組別' };
  }

  const evs = readSheetAsObjects('Events');
  let ev = null;
  for (let i = 0; i < evs.length; i++) {
    if (String(evs[i].eventId || '').trim() === evId) { ev = evs[i]; break; }
  }
  if (!ev) return { ok: false, error: '找不到指定活動' };
  if (String(ev.status || '').toLowerCase() === 'finished') {
    return { ok: false, error: '本活動已結案鎖定，不可再申請降組' };
  }

  let schema = {};
  try {
    const parsed = JSON.parse(String(ev.formSchemaJson || '{}'));
    if (parsed && typeof parsed === 'object') schema = parsed;
  } catch (_) {}
  const legacyDgOn = Boolean(schema.allowDowngradeAfterPaid);
  const allowPreRaceDg = typeof schema.allowPreRaceDowngrade === 'boolean' ? schema.allowPreRaceDowngrade : legacyDgOn;
  const allowLateDg = typeof schema.allowLateDowngrade === 'boolean' ? schema.allowLateDowngrade : legacyDgOn;
  if (!allowPreRaceDg && !allowLateDg) {
    return { ok: false, error: '本活動未開放選手自助申請降組，請聯繫活動承辦單位' };
  }

  const parts = readSheetAsObjects('Participants');
  let target = null;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (
      String(p.eventId || '').trim() === evId &&
      String(p.payStatus || '').toUpperCase() !== 'CANCELLED' &&
      String(p.idCard || '').trim().toUpperCase() === idCard &&
      String(p.name || '').trim() === name
    ) {
      target = p;
      break;
    }
  }
  if (!target) return { ok: false, error: '查無符合身分證字號與姓名之本場報名資料' };
  if (String(target.payStatus || '').toUpperCase() !== 'PAID') {
    return { ok: false, error: '您尚未完成繳費入帳，請直接前往「報名查詢與修改」自行修改組別' };
  }

  const cats = readSheetAsObjects('Categories').filter(function (c) {
    return String(c.eventId || '').trim() === evId;
  });
  let curCat = null;
  let nextCat = null;
  for (let i = 0; i < cats.length; i++) {
    if (String(cats[i].catId || '').trim() === String(target.catId || '').trim()) curCat = cats[i];
    if (String(cats[i].catId || '').trim() === targetCatId) nextCat = cats[i];
  }
  if (!curCat || !nextCat) return { ok: false, error: '找不到原組別或目標組別設定' };
  if (curCat.catId === nextCat.catId) return { ok: false, error: '目標組別不可與目前組別相同' };

  const isLap = String(ev.raceType || '').toLowerCase() === 'lap_timed';
  const curDist = getEffectiveCategoryDistanceKmServer_(curCat);
  const nextDist = getEffectiveCategoryDistanceKmServer_(nextCat);
  const curHrs = Number(curCat.timeLimitHours || 0);
  const nextHrs = Number(nextCat.timeLimitHours || 0);
  const isStrictDowngrade = isLap
    ? (nextHrs > 0 && curHrs > 0 && nextHrs < curHrs)
    : (curDist > 0 && ((nextDist > 0 && nextDist < curDist) || (nextDist === curDist && curHrs > 0 && nextHrs > 0 && nextHrs < curHrs)));
  if (!isStrictDowngrade) {
    return { ok: false, error: '僅限申請「降組」（目標組別距離或時數須短於目前組別），禁止升組或換回原組' };
  }

  // 依承辦人設定之「活動日前 N 天」自動判定賽前降組（計名次）vs 逾期降組（不計名次）
  const rawDeadline = Number(schema.downgradeDeadlineDays);
  const deadlineDays = (!isNaN(rawDeadline) && rawDeadline >= 0) ? Math.round(rawDeadline) : 5;
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
  const raceDateStr = String(ev.raceStart || '').trim().slice(0, 10);
  let downgradeType = 'pre_race';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raceDateStr)) {
    const tParts = todayStr.split('-').map(Number);
    const rParts = raceDateStr.split('-').map(Number);
    const todayMs = Date.UTC(tParts[0], tParts[1] - 1, tParts[2]);
    const raceMs = Date.UTC(rParts[0], rParts[1] - 1, rParts[2]);
    const daysBeforeRace = Math.round((raceMs - todayMs) / 86400000);
    downgradeType = daysBeforeRace >= deadlineDays ? 'pre_race' : 'late';
  }
  const excludeFromRank = downgradeType !== 'pre_race';
  if (downgradeType === 'pre_race' && !allowPreRaceDg) {
    return { ok: false, error: '本活動未開放「賽前降組（期限內）」，僅開放規定時間後／賽中臨時降組' };
  }
  if (downgradeType === 'late' && !allowLateDg) {
    return { ok: false, error: '本活動已逾賽前降組期限，且未開放規定時間後／賽中臨時降組，請聯繫活動承辦單位' };
  }
  const nowStr = formatNow();

  let cf = {};
  try {
    const parsed = JSON.parse(String(target.customFieldsJson || '{}'));
    if (parsed && typeof parsed === 'object') cf = parsed;
  } catch (_) {}
  const prevDg = (cf.downgrade && typeof cf.downgrade === 'object') ? cf.downgrade : null;
  const origCatId = (prevDg && prevDg.fromCatId) ? String(prevDg.fromCatId) : String(curCat.catId);
  const origCatName = (prevDg && (prevDg.originalCategory || prevDg.fromCatName)) ? String(prevDg.originalCategory || prevDg.fromCatName) : String(curCat.name);
  const origDistKm = (prevDg && prevDg.fromDistanceKm) ? Number(prevDg.fromDistanceKm) : Number(curCat.distanceKm || 0);
  const origBib = (prevDg && prevDg.originalBibNumber) ? String(prevDg.originalBibNumber) : String(target.bibNumber || '');
  let origCatObj = curCat;
  for (let i = 0; i < cats.length; i++) {
    if (String(cats[i].catId || '').trim() === origCatId) { origCatObj = cats[i]; break; }
  }

  // 精準判定是否已開賽（賽中降組）：僅於「已達原組起跑時間」或「已有賽道感應紀錄」才沿用原組起跑時間；
  // 賽前逾期降組一律改跟隨降組組別之起跑時間與限時管制。
  const allTimingLogs = readSheetAsObjects('TimingLogs', 'logId');
  const bibUpper = String(target.bibNumber || '').trim().toUpperCase();
  const hasTrackLog = Boolean(bibUpper) && allTimingLogs.some(function (l) {
    if (!l || l.isValid === false) return false;
    if (String(l.eventId || '').trim() !== evId) return false;
    if (String(l.bibNumber || '').trim().toUpperCase() !== bibUpper) return false;
    const sc = String(l.stationCode || '').trim().toUpperCase();
    return sc && sc !== 'CHECKIN' && sc !== 'WRITER';
  });
  const origStartStr = String((origCatObj && origCatObj.customRaceStart) || ev.raceStart || '').trim();
  const origStartMs = parseTaipeiDateTimeMsServer_(origStartStr);
  const isRaceStartedForOrig = origStartMs !== null && Date.now() >= origStartMs;
  const isMidRaceNow = hasTrackLog || isRaceStartedForOrig || String(target.raceStatus || '').toLowerCase() === 'on_track' || String(target.raceStatus || '').toLowerCase() === 'finished';
  const keepOriginalStart = Boolean(downgradeType !== 'pre_race' && isMidRaceNow);

  const dgObj = {
    downgradeType: downgradeType,
    excludeFromRank: excludeFromRank,
    originalCategory: origCatName,
    downgradedAt: nowStr,
    notes: notes,
    fromCatId: origCatId,
    fromCatName: origCatName,
    fromDistanceKm: origDistKm,
    toCatId: String(nextCat.catId),
    toCatName: String(nextCat.name),
    stage: downgradeType === 'pre_race' ? 'pre_race' : (isMidRaceNow ? 'mid_race' : 'late_pre_race'),
    excludeRanking: excludeFromRank,
    keepOriginalStart: keepOriginalStart,
    originalBibNumber: origBib,
    source: 'self',
    operator: 'self_service',
    reason: notes
  };
  cf.downgrade = dgObj;
  const nextCfJson = JSON.stringify(cf);

  const cleanRem = stripDowngradeRemarkServer(target.remark);
  const prefixLabel = downgradeType === 'pre_race' ? '賽前降組' : '降組';
  const dgTag = '[' + prefixLabel + '（原：' + origCatName + ' → ' + nextCat.name + '）' + (notes ? '｜' + notes : '') + ']';
  const nextRemark = cleanRem ? (cleanRem + ' ' + dgTag) : dgTag;

  const updRes = handleUpsertRow('Participants', 'participantId', {
    participantId: target.participantId,
    catId: nextCat.catId,
    remark: nextRemark,
    customFieldsJson: nextCfJson
  });
  if (!updRes.ok) return updRes;

  // 依降組後目標組別自動重算既有 CP 站點感應紀錄（恢復新組有效站點、封存原組專屬站點）
  const evStationsAll = readSheetAsObjects('Stations', 'stationId');
  const reconciled = reconcileRunnerTimingLogsOnDowngradeServer_(ev, target, nextCat, {
    cats: cats,
    stations: evStationsAll,
    timingLogs: allTimingLogs
  });
  const newCatRouteText = formatCategoryStationRoute_(evId, nextCat, { cats: cats, stations: evStationsAll });

  // 若啟用自動寄信，寄發降組通知給本場活動承辦人信箱與申請跑者本人（附新組別專屬管制站與過站順序）
  let emailSent = false;
  let emailTo = '';
  try {
    const cfg = readGlobalConfigMap();
    if (String(cfg.autoSendEmail || '1') === '1') {
      const dest = resolveOrganizerNotifyEmail(ev, cfg);
      const typeTitle = downgradeType === 'pre_race' ? '賽前降組' : '逾期降組・不計名次';
      const rankRuleTxt = downgradeType === 'pre_race'
        ? '🟢 賽前降組（活動日前 ' + deadlineDays + ' 天含以上）：列入目標組別總名次與分組名次計算，並依目標組別管制 CP 站點'
        : '🟡 逾期／賽中降組（不計名次）：一律依降組組別之 CP 管制站與限時規範管制，紀錄完賽時間並核發趣味鼓勵證書';
      const subject = '【選手降組通知】' + ev.nameZh + '｜' + target.name + '（' + typeTitle + '）';
      const buildDgMailContent = function (greetingLine, introLine) {
        const text = [
          greetingLine,
          '',
          introLine,
          '',
          '• 活動名稱：' + ev.nameZh,
          '• 選手姓名：' + target.name,
          '• 號碼布編號：' + (target.bibNumber || '待配號'),
          '• 降組變更：' + origCatName + ' → ' + nextCat.name,
          '• 新組別專屬管制站與過站順序：' + newCatRouteText,
          '• 判定類型：' + rankRuleTxt,
          '• 聯絡電話：' + (target.phone || '未填'),
          '• 申請時間：' + nowStr,
          '• 備註說明：' + (notes || '（無）'),
          '',
          '— 跑管家｜TUR 台灣超級跑者 系統自動通知'
        ].join('\n');
        const html = [
          '<div style="font-family:sans-serif;max-width:560px;margin:0 auto;border:2px solid #7c3aed;border-radius:12px;overflow:hidden;">',
          '<div style="background:#4c1d95;color:#ffffff;padding:14px 18px;font-weight:bold;font-size:16px;">⬇️ 選手自助降組通知（' + escapeHtmlServer(typeTitle) + '）</div>',
          '<div style="padding:16px 18px;font-size:14px;color:#0f172a;line-height:1.7;">',
          '<p style="margin:0 0 10px;">' + escapeHtmlServer(introLine) + '</p>',
          '<table style="width:100%;border-collapse:collapse;font-size:13px;">',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;width:36%;">活動名稱</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtmlServer(ev.nameZh) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">選手姓名</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">' + escapeHtmlServer(target.name) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">號碼布（保留原號）</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-family:monospace;font-weight:bold;">' + escapeHtmlServer(target.bibNumber || '待配號') + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">組別異動</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;color:#6d28d9;">' + escapeHtmlServer(origCatName) + ' → ' + escapeHtmlServer(nextCat.name) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f0f9ff;border:1px solid #bae6fd;font-weight:bold;">新組別管制站順序</td><td style="padding:6px 8px;background:#f0f9ff;border:1px solid #bae6fd;color:#0c4a6e;font-weight:bold;">' + escapeHtmlServer(newCatRouteText) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f5f3ff;border:1px solid #ddd6fe;font-weight:bold;">名次判定</td><td style="padding:6px 8px;background:#f5f3ff;border:1px solid #ddd6fe;font-weight:bold;">' + escapeHtmlServer(rankRuleTxt) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">申請時間</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-family:monospace;">' + escapeHtmlServer(nowStr) + '</td></tr>',
          '<tr><td style="padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:bold;">備註</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtmlServer(notes || '（無）') + '</td></tr>',
          '</table>',
          '<p style="margin:14px 0 0;font-size:12px;color:#64748b;">— 跑管家｜TUR 台灣超級跑者 系統自動通知</p>',
          '</div></div>'
        ].join('');
        return { text: text, html: html };
      };
      if (dest && dest.email) {
        const orgMail = buildDgMailContent(
          '您好（' + (dest.name || '活動承辦人') + '）：',
          '以下已繳費選手已透過「選手專區」自助申請降組，系統已自動更新組別並維持原號碼布與已繳費用：'
        );
        emailSent = sendTurMailSafe(dest.email, subject, orgMail.text, orgMail.html);
        if (emailSent) emailTo = dest.email;
      }
      const runnerEmail = String(target.email || '').trim();
      if (runnerEmail && runnerEmail.indexOf('@') > 0 && (!dest || runnerEmail.toLowerCase() !== String(dest.email || '').toLowerCase())) {
        const runnerMail = buildDgMailContent(
          (target.name || '跑者') + ' 您好：',
          '您的自助降組申請已完成！系統已自動更新您的參賽組別並保留原號碼布，請確認以下新組別應經過的晶片管制站順序：'
        );
        const runnerSent = sendTurMailSafe(runnerEmail, subject, runnerMail.text, runnerMail.html);
        if (runnerSent) {
          emailSent = true;
          emailTo = emailTo ? (emailTo + ', ' + runnerEmail) : runnerEmail;
        }
      }
    }
  } catch (_) {}

  const updatedParticipant = Object.assign({}, target, {
    catId: nextCat.catId,
    remark: nextRemark,
    customFieldsJson: nextCfJson
  });
  return {
    ok: true,
    participant: updatedParticipant,
    downgrade: dgObj,
    reconciledLogs: reconciled,
    newCatRouteText: newCatRouteText,
    emailSent: emailSent,
    emailTo: emailTo
  };
}

/* ============================================================================
 * 6B. 已結案活動剪影連結（不受 LOCK 結案鎖定限制）與各活動專屬留言板（模式 A）
 * ============================================================================ */
function sanitizePlainTextServer(str, maxLen) {
  let s = String(str || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

function handleUpdateEventPhotoAlbum(payload) {
  const evId = String((payload && payload.eventId) || '').trim();
  if (!evId) return { ok: false, error: '缺少 eventId' };
  const rawUrl = String((payload && payload.photoAlbumUrl) || '').trim();
  if (rawUrl && !/^https?:\/\//i.test(rawUrl)) {
    return { ok: false, error: '活動剪影相簿連結須以 http:// 或 https:// 開頭' };
  }
  const label = sanitizePlainTextServer((payload && payload.photoAlbumLabel) || '', 80);
  // 不受 LOCK 結案鎖定限制，僅更新剪影相簿兩欄
  return handleUpsertRow('Events', 'eventId', {
    eventId: evId,
    photoAlbumUrl: rawUrl,
    photoAlbumLabel: label
  });
}

function verifyStaffPermissionForEventServer(username, eventId) {
  const un = String(username || '').trim().toLowerCase();
  if (!un) return { ok: false, error: '請先以管理員或承辦人身分登入' };
  const users = readSheetAsObjects('Users', 'username');
  let actor = null;
  for (let i = 0; i < users.length; i++) {
    if (String(users[i].username || '').trim().toLowerCase() === un) {
      actor = users[i];
      break;
    }
  }
  if (!actor || normalizeEnabledServer(actor.enabled) !== 1) {
    return { ok: false, error: '帳號不存在或已停用' };
  }
  const role = String(actor.role || '').trim().toLowerCase();
  if (role === 'super_admin') return { ok: true, user: actor, isSuper: true };
  if (role !== 'organizer') return { ok: false, error: '權限不足：僅限管理員或活動承辦人操作' };
  const evs = readSheetAsObjects('Events', 'eventId');
  let ev = null;
  for (let i = 0; i < evs.length; i++) {
    if (String(evs[i].eventId || '').trim() === String(eventId || '').trim()) { ev = evs[i]; break; }
  }
  if (!ev) return { ok: false, error: '找不到對應活動' };
  if (String(ev.ownerUsername || '').trim().toLowerCase() !== un) {
    return { ok: false, error: '權限不足：承辦人僅能管理本人名下活動之留言' };
  }
  return { ok: true, user: actor, isSuper: false, event: ev };
}

function handleGetEventComments(params, authCtx) {
  ensureSheet('EventComments');
  const eventId = String((params && params.eventId) || '').trim();
  const wantHidden = String((params && params.includeHidden) || '') === '1' || (params && params.includeHidden === true);
  const resolvedAuth = authCtx || verifyAuthToken_(params && (params.authToken || params.token));
  let allowHidden = false;
  if (wantHidden && resolvedAuth) {
    const r = String(resolvedAuth.r || '').toLowerCase();
    if (r === 'super_admin') allowHidden = true;
    else if (r === 'organizer' && eventId && assertEventOwnership_(resolvedAuth, eventId).ok) allowHidden = true;
  }
  let rows = readSheetAsObjects('EventComments', 'commentId');
  if (eventId) {
    rows = rows.filter(function (c) { return String(c.eventId || '').trim() === eventId; });
  }
  if (!allowHidden) {
    rows = rows.filter(function (c) { return String(c.status || 'VISIBLE').toUpperCase() === 'VISIBLE'; });
  }
  rows.sort(function (a, b) {
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
  return { ok: true, comments: rows };
}

function handleAddEventComment(payload) {
  ensureSheet('EventComments');
  const eventId = String((payload && payload.eventId) || '').trim();
  const memberTokenCtx = verifyAuthToken_(payload && payload.memberToken);
  const memberId = String((memberTokenCtx && memberTokenCtx.r === 'member' ? memberTokenCtx.u : '') || (payload && payload.memberId) || '').trim();
  const reqIdCard = String((payload && payload.idCard) || '').trim().toUpperCase();
  const content = sanitizePlainTextServer((payload && payload.content) || '', 500);
  if (!eventId) return { ok: false, error: '缺少活動編號' };
  if (!memberId) return { ok: false, error: '請先登入跑者會員後再留言' };
  if (!content) return { ok: false, error: '留言內容不可為空白' };

  const evs = readSheetAsObjects('Events', 'eventId');
  let ev = null;
  for (let i = 0; i < evs.length; i++) {
    if (String(evs[i].eventId || '').trim() === eventId) { ev = evs[i]; break; }
  }
  if (!ev) return { ok: false, error: '找不到此活動' };

  const members = readSheetAsObjects('Members', 'memberId');
  let mem = null;
  for (let i = 0; i < members.length; i++) {
    if (String(members[i].memberId || '').trim() === memberId) { mem = members[i]; break; }
  }
  if (!mem) return { ok: false, error: '查無此會員資料，請重新登入會員' };
  // 防冒名留言：驗證簽章 memberToken 或相符之身分證字號
  const tokenOk = Boolean(memberTokenCtx && memberTokenCtx.r === 'member' && String(memberTokenCtx.u || '').trim() === memberId);
  const idOk = Boolean(reqIdCard && String(mem.idCard || '').trim().toUpperCase() === reqIdCard);
  if (!tokenOk && !idOk) {
    return { ok: false, code: 'MEMBER_AUTH_REQUIRED', error: '🔐 會員身分驗證失敗，請重新登入會員後再留言' };
  }

  // 防洗版冷卻：同一會員連續留言間隔須滿 30 秒
  const existingComments = readSheetAsObjects('EventComments', 'commentId');
  const nowMs = Date.now();
  for (let i = existingComments.length - 1; i >= 0; i--) {
    const cm = existingComments[i];
    if (String(cm.memberId || '').trim() === memberId && cm.createdAt) {
      const m = String(cm.createdAt).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
      if (m) {
        const prevMs = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])).getTime();
        const diffSec = Math.floor((nowMs - prevMs) / 1000);
        if (diffSec >= 0 && diffSec < 30) {
          return { ok: false, error: '留言太頻繁，請於 ' + (30 - diffSec) + ' 秒後再試（30 秒防洗版保護）' };
        }
      }
      break;
    }
  }

  // 自動比對該場 Participants 決定徽章：本場完賽 / 本場參賽 / 會員
  let authorBadge = '會員';
  const memIdCard = String(mem.idCard || '').trim().toUpperCase();
  if (memIdCard) {
    const parts = readSheetAsObjects('Participants', 'participantId');
    let matchedPart = null;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (
        String(p.eventId || '').trim() === eventId &&
        String(p.payStatus || '').toUpperCase() !== 'CANCELLED' &&
        String(p.idCard || '').trim().toUpperCase() === memIdCard
      ) {
        matchedPart = p;
        break;
      }
    }
    if (matchedPart) {
      const rSt = String(matchedPart.raceStatus || '').toLowerCase();
      if (rSt === 'finished') {
        authorBadge = '本場完賽';
      } else if (String(ev.status || '').toLowerCase() === 'finished' && matchedPart.bibNumber) {
        const logs = readSheetAsObjects('TimingLogs', 'logId');
        const bibU = String(matchedPart.bibNumber).trim().toUpperCase();
        const hasFinOrLap = logs.some(function (l) {
          return String(l.eventId || '').trim() === eventId &&
            l.isValid !== false &&
            String(l.bibNumber || '').trim().toUpperCase() === bibU &&
            (String(l.stationCode || '').toUpperCase() === 'FINISH' || (String(ev.raceType || '').toLowerCase() === 'lap_timed' && String(l.stationCode || '').toUpperCase() === 'LAP'));
        });
        authorBadge = (hasFinOrLap && rSt !== 'dnf') ? '本場完賽' : '本場參賽';
      } else {
        authorBadge = '本場參賽';
      }
    }
  }

  const nowStr = formatNow();
  const commentObj = {
    commentId: 'CMT-' + nowMs + '-' + Math.floor(Math.random() * 900 + 100),
    eventId: eventId,
    memberId: memberId,
    authorName: String(mem.name || '跑者會員').trim(),
    authorBadge: authorBadge,
    content: content,
    createdAt: nowStr,
    replyContent: '',
    replyBy: '',
    repliedAt: '',
    status: 'VISIBLE'
  };
  const up = handleUpsertRow('EventComments', 'commentId', commentObj);
  if (!up.ok) return up;
  return { ok: true, comment: commentObj };
}

function handleUpdateOrDeleteComment(payload) {
  ensureSheet('EventComments');
  const commentId = String((payload && payload.commentId) || '').trim();
  const memberTokenCtx = verifyAuthToken_(payload && payload.memberToken);
  const memberId = String((memberTokenCtx && memberTokenCtx.r === 'member' ? memberTokenCtx.u : '') || (payload && payload.memberId) || '').trim();
  const reqIdCard = String((payload && payload.idCard) || '').trim().toUpperCase();
  const op = String((payload && payload.op) || 'update').trim().toLowerCase();
  if (!commentId || !memberId) return { ok: false, error: '缺少 commentId 或會員身分' };

  const rows = readSheetAsObjects('EventComments', 'commentId');
  let target = null;
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i].commentId || '').trim() === commentId) { target = rows[i]; break; }
  }
  if (!target) return { ok: false, error: '找不到該筆留言' };
  if (String(target.memberId || '').trim() !== memberId) {
    return { ok: false, error: '僅原留言會員可編輯或刪除自己的留言' };
  }
  const tokenOk = Boolean(memberTokenCtx && memberTokenCtx.r === 'member' && String(memberTokenCtx.u || '').trim() === memberId);
  if (!tokenOk) {
    const mem = readSheetAsObjects('Members', 'memberId').find(function (m) {
      return String(m.memberId || '').trim() === memberId;
    });
    if (!mem || !reqIdCard || String(mem.idCard || '').trim().toUpperCase() !== reqIdCard) {
      return { ok: false, code: 'MEMBER_AUTH_REQUIRED', error: '🔐 會員身分驗證失敗，請重新登入會員後再編輯或刪除留言' };
    }
  }
  if (String(target.replyContent || '').trim()) {
    return { ok: false, error: '承辦單位已回覆此留言，不可再自行編輯或刪除' };
  }

  if (op === 'delete') {
    const sheet = ensureSheet('EventComments');
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
    const idIdx = headers.indexOf('commentId');
    if (lastRow > 1 && idIdx >= 0) {
      const vals = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
      for (let r = vals.length - 1; r >= 0; r--) {
        if (String(vals[r][idIdx] || '').trim() === commentId) {
          sheet.deleteRow(r + 2);
          break;
        }
      }
    }
    return { ok: true, deleted: true, commentId: commentId };
  }

  const content = sanitizePlainTextServer((payload && payload.content) || '', 500);
  if (!content) return { ok: false, error: '留言內容不可為空白' };
  const up = handleUpsertRow('EventComments', 'commentId', {
    commentId: commentId,
    content: content
  });
  if (!up.ok) return up;
  return { ok: true, comment: Object.assign({}, target, { content: content }) };
}

function handleReplyEventComment(payload, authCtx) {
  ensureSheet('EventComments');
  const commentId = String((payload && payload.commentId) || '').trim();
  const username = String((authCtx && authCtx.u) || '').trim();
  const replyContent = sanitizePlainTextServer((payload && payload.replyContent) || '', 1000);
  if (!commentId) return { ok: false, error: '缺少 commentId' };
  if (!username) return { ok: false, code: 'AUTH_REQUIRED', error: '🔐 缺少有效管理憑證' };
  if (!replyContent) return { ok: false, error: '回覆內容不可為空白' };

  const rows = readSheetAsObjects('EventComments', 'commentId');
  let target = null;
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i].commentId || '').trim() === commentId) { target = rows[i]; break; }
  }
  if (!target) return { ok: false, error: '找不到該筆留言' };

  const perm = verifyStaffPermissionForEventServer(username, target.eventId);
  if (!perm.ok) return perm;

  const replyBy = String(perm.user.displayName || perm.user.username || '承辦單位').trim();
  const repliedAt = formatNow();
  const up = handleUpsertRow('EventComments', 'commentId', {
    commentId: commentId,
    replyContent: replyContent,
    replyBy: replyBy,
    repliedAt: repliedAt
  });
  if (!up.ok) return up;

  let emailSent = false;
  let emailTo = '';
  try {
    const cfg = readGlobalConfigMap();
    if (String(cfg.autoSendEmail || '1') === '1' && target.memberId) {
      const members = readSheetAsObjects('Members', 'memberId');
      let mem = null;
      for (let i = 0; i < members.length; i++) {
        if (String(members[i].memberId || '').trim() === String(target.memberId).trim()) { mem = members[i]; break; }
      }
      if (mem && mem.email && String(mem.email).indexOf('@') > 0) {
        const evs = readSheetAsObjects('Events', 'eventId');
        let evName = String(target.eventId || '路跑賽事');
        for (let i = 0; i < evs.length; i++) {
          if (String(evs[i].eventId || '').trim() === String(target.eventId).trim()) { evName = evs[i].nameZh || evName; break; }
        }
        const siteUrl = resolvePublicSiteUrl(payload, cfg);
        const subject = '【活動留言回覆通知】' + evName + '｜承辦單位已回覆您的留言';
        const bodyText = [
          (mem.name || '跑友') + ' 您好：',
          '',
          '您在「' + evName + '」活動留言板的留言已收到承辦單位回覆：',
          '',
          '【您的留言】',
          String(target.content || ''),
          '',
          '【承辦單位回覆（' + replyBy + ' · ' + repliedAt + '）】',
          replyContent,
          '',
          '立即前往查看：' + siteUrl,
          '',
          '— 跑管家｜TUR 台灣超級跑者'
        ].join('\n');
        const htmlBody = [
          '<div style="font-family:sans-serif;max-width:560px;margin:0 auto;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;">',
          '<div style="background:#0f172a;color:#fbbf24;padding:14px 18px;font-weight:bold;font-size:15px;">💬 活動留言回覆通知｜' + escapeHtmlServer(evName) + '</div>',
          '<div style="padding:16px 18px;font-size:14px;color:#0f172a;line-height:1.7;">',
          '<p style="margin:0 0 10px;">' + escapeHtmlServer(mem.name || '跑友') + ' 您好，承辦單位已回覆您的留言：</p>',
          '<div style="padding:10px 12px;background:#f8fafc;border-left:4px solid #94a3b8;border-radius:6px;margin-bottom:10px;font-size:13px;"><b>您的留言：</b><br/>' + escapeHtmlServer(target.content || '').replace(/\n/g, '<br/>') + '</div>',
          '<div style="padding:10px 12px;background:#eff6ff;border-left:4px solid #0284c7;border-radius:6px;margin-bottom:12px;font-size:13px;"><b>🏟️ 承辦單位回覆（' + escapeHtmlServer(replyBy) + ' · ' + escapeHtmlServer(repliedAt) + '）：</b><br/>' + escapeHtmlServer(replyContent).replace(/\n/g, '<br/>') + '</div>',
          '<p style="margin:0;"><a href="' + escapeHtmlServer(siteUrl) + '" style="display:inline-block;padding:8px 14px;background:#0284c7;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:13px;">前往跑管家查看 →</a></p>',
          '<p style="margin:14px 0 0;font-size:12px;color:#64748b;">— 跑管家｜TUR 台灣超級跑者</p>',
          '</div></div>'
        ].join('');
        emailSent = sendTurMailSafe(mem.email, subject, bodyText, htmlBody);
        if (emailSent) emailTo = mem.email;
      }
    }
  } catch (_) {}

  return {
    ok: true,
    comment: Object.assign({}, target, { replyContent: replyContent, replyBy: replyBy, repliedAt: repliedAt }),
    emailSent: emailSent,
    emailTo: emailTo
  };
}

function handleToggleCommentStatus(payload, authCtx) {
  ensureSheet('EventComments');
  const commentId = String((payload && payload.commentId) || '').trim();
  const username = String((authCtx && authCtx.u) || '').trim();
  if (!commentId) return { ok: false, error: '缺少 commentId' };
  if (!username) return { ok: false, code: 'AUTH_REQUIRED', error: '🔐 缺少有效管理憑證' };

  const rows = readSheetAsObjects('EventComments', 'commentId');
  let target = null;
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i].commentId || '').trim() === commentId) { target = rows[i]; break; }
  }
  if (!target) return { ok: false, error: '找不到該筆留言' };

  const perm = verifyStaffPermissionForEventServer(username, target.eventId);
  if (!perm.ok) return perm;

  const curSt = String(target.status || 'VISIBLE').toUpperCase();
  const nextSt = (payload && payload.status)
    ? (String(payload.status).toUpperCase() === 'HIDDEN' ? 'HIDDEN' : 'VISIBLE')
    : (curSt === 'HIDDEN' ? 'VISIBLE' : 'HIDDEN');

  const up = handleUpsertRow('EventComments', 'commentId', {
    commentId: commentId,
    status: nextSt
  });
  if (!up.ok) return up;
  return { ok: true, comment: Object.assign({}, target, { status: nextSt }) };
}

function getPartStructVer_() {
  try {
    return CacheService.getScriptCache().get('TUR_TM_PART_STRUCT_VER') || '1';
  } catch (_) { return '1'; }
}

function bumpPartStructVer_() {
  try {
    CacheService.getScriptCache().put('TUR_TM_PART_STRUCT_VER', String(Date.now()) + '_' + Math.floor(Math.random() * 1000), 21600);
  } catch (_) {}
}

function getParticipantRowMapCache_() {
  try {
    const cache = CacheService.getScriptCache();
    const prefix = 'TUR_PART_ROWMAP_' + getPartStructVer_();
    const metaRaw = cache.get(prefix + '__META');
    if (metaRaw) {
      const meta = JSON.parse(metaRaw);
      const count = Number(meta && meta.chunks) || 0;
      if (count > 0 && count <= 15) {
        const keys = [];
        for (let i = 0; i < count; i++) keys.push(prefix + '__C' + i);
        const batch = cache.getAll(keys);
        let joined = '';
        for (let i = 0; i < count; i++) {
          const part = batch[keys[i]];
          if (typeof part !== 'string') return null;
          joined += part;
        }
        return JSON.parse(joined);
      }
      return null;
    }
    const raw = cache.get(prefix);
    return raw ? JSON.parse(raw) : null;
  } catch (_) { return null; }
}

function setParticipantRowMapCache_(rowMap) {
  try {
    const cache = CacheService.getScriptCache();
    const prefix = 'TUR_PART_ROWMAP_' + getPartStructVer_();
    const raw = JSON.stringify(rowMap);
    if (raw.length < 30000) {
      cache.put(prefix, raw, 300);
      cache.remove(prefix + '__META');
    } else {
      const chunkSize = 30000;
      const chunks = Math.ceil(raw.length / chunkSize);
      if (chunks <= 15) {
        const payloadMap = {};
        for (let i = 0; i < chunks; i++) {
          payloadMap[prefix + '__C' + i] = raw.slice(i * chunkSize, (i + 1) * chunkSize);
        }
        payloadMap[prefix + '__META'] = JSON.stringify({ chunks: chunks });
        cache.putAll(payloadMap, 300);
      }
    }
  } catch (_) {}
}

function writeThroughParticipantsToHotCache_(updatedStatesByEv, invalidateEvSet) {
  try {
    Object.keys(invalidateEvSet || {}).forEach(function (eid) {
      invalidateEventTimingHotCache_(eid, true);
    });
    Object.keys(updatedStatesByEv || {}).forEach(function (eid) {
      if (invalidateEvSet && invalidateEvSet[eid]) return;
      const patchList = updatedStatesByEv[eid];
      if (!patchList || !patchList.length) return;
      const hot = getEventTimingHotCache_(eid);
      if (!hot || !Array.isArray(hot.participantStates)) {
        bumpEventTimingVer_(eid);
        return;
      }
      const idxByPid = {};
      for (let i = 0; i < hot.participantStates.length; i++) {
        const pid = String(hot.participantStates[i].participantId || '');
        if (pid) idxByPid[pid] = i;
      }
      for (let i = 0; i < patchList.length; i++) {
        const ps = patchList[i];
        if (idxByPid.hasOwnProperty(ps.participantId)) {
          hot.participantStates[idxByPid[ps.participantId]] = ps;
        } else {
          hot.participantStates.push(ps);
        }
      }
      const nextVer = bumpEventTimingVer_(eid);
      hot.ver = nextVer;
      hot.partVer = nextVer;
      setEventTimingHotCache_(eid, hot, 300);
    });
  } catch (_) {}
}

function handleBatchUpdateParticipants(payload, authCtx) {
  const updates = Array.isArray(payload.updates) ? payload.updates : [];
  if (!updates.length) return { ok: true, updated: 0 };

  const sheet = ensureSheet('Participants');
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const pidIdx = headers.indexOf('participantId');
  const evIdx = headers.indexOf('eventId');
  const bibIdx = headers.indexOf('bibNumber');

  // 極速單列精準定位：異動 <= 20 筆且命中 participantId->rowIdx 快取時，僅讀寫目標列（免整表掃描數千列）
  let useTargetedRows = false;
  let targetedRowData = {};
  let rowMap = {};
  let values = [];
  if (lastRow > 1 && pidIdx >= 0 && updates.length <= 20) {
    const cachedRowMap = getParticipantRowMapCache_();
    if (cachedRowMap) {
      let allMapped = true;
      const uniqueRowIndices = {};
      for (let i = 0; i < updates.length; i++) {
        const pid = String((updates[i] && updates[i].participantId) || '').trim();
        if (!pid || !cachedRowMap.hasOwnProperty(pid)) { allMapped = false; break; }
        const rIdx = Number(cachedRowMap[pid]);
        if (isNaN(rIdx) || rIdx < 0 || (rIdx + 2) > lastRow) { allMapped = false; break; }
        uniqueRowIndices[rIdx] = pid;
      }
      if (allMapped) {
        let allVerified = true;
        const rKeys = Object.keys(uniqueRowIndices).map(Number);
        for (let k = 0; k < rKeys.length; k++) {
          const rIdx = rKeys[k];
          const rowVals = sheet.getRange(rIdx + 2, 1, 1, lastCol).getValues()[0];
          const actualPid = String(rowVals[pidIdx] || '').trim();
          if (actualPid !== uniqueRowIndices[rIdx]) {
            allVerified = false;
            break;
          }
          targetedRowData[rIdx] = rowVals;
        }
        if (allVerified) {
          useTargetedRows = true;
          rowMap = cachedRowMap;
        }
      }
    }
  }

  if (!useTargetedRows) {
    values = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
    for (let r = 0; r < values.length; r++) {
      const id = String(values[r][pidIdx] || '').trim();
      if (id) rowMap[id] = r;
    }
    if (values.length > 0) setParticipantRowMapCache_(rowMap);
  }

  const getRowRef = function (rIdx) {
    return useTargetedRows ? targetedRowData[rIdx] : values[rIdx];
  };

  // 權限隔離：非 super_admin 逐筆檢核所屬活動權限，支援部分成功避免單筆他場舊資料卡死整批
  const callerRole = authCtx ? String(authCtx.r || '').trim().toLowerCase() : '';
  const opAllowedCols = { participantId: true, chipUid: true, checkinStatus: true, raceStatus: true, remark: true, customFieldsJson: true, bibNumber: true };
  const selfAllowedCols = { participantId: true, chipUid: true, checkinStatus: true };
  const eligibleUpdates = [];
  const rejected = [];
  if (authCtx && callerRole !== 'super_admin') {
    const checkedEvRes = {};
    for (let i = 0; i < updates.length; i++) {
      const upd = updates[i] || {};
      const pid = String(upd.participantId || '').trim();
      const rowRef = (pid && rowMap.hasOwnProperty(pid)) ? getRowRef(rowMap[pid]) : null;
      const targetEvId = (rowRef && evIdx >= 0)
        ? String(rowRef[evIdx] || '').trim()
        : String(upd.eventId || '').trim();
      if (callerRole === 'self_runner') {
        if (!targetEvId || targetEvId !== String(authCtx.e || '').trim()) {
          rejected.push({ participantId: pid, code: 'FORBIDDEN', error: '🔐 權限隔離：自助報到僅可更新本場次參賽晶片狀態' });
          continue;
        }
        eligibleUpdates.push(upd);
        continue;
      }
      if (targetEvId) {
        if (!checkedEvRes.hasOwnProperty(targetEvId)) {
          checkedEvRes[targetEvId] = assertEventOwnership_(authCtx, targetEvId, { allowOperator: true });
        }
        if (!checkedEvRes[targetEvId].ok) {
          rejected.push({ participantId: pid, code: 'FORBIDDEN', error: checkedEvRes[targetEvId].error || '🔐 權限隔離：非目前登入帳號所屬場次選手' });
          continue;
        }
      }
      eligibleUpdates.push(upd);
    }
  } else {
    for (let i = 0; i < updates.length; i++) eligibleUpdates.push(updates[i] || {});
  }

  if (!eligibleUpdates.length) {
    return {
      ok: false,
      updated: 0,
      acceptedIds: [],
      rejected: rejected,
      code: (rejected[0] && rejected[0].code) || '',
      error: (rejected[0] && rejected[0].error) || '無可更新之合法選手資料'
    };
  }

  const dirtyRowsMap = {};
  const appends = [];
  const cancelCheckinPairs = [];
  const acceptedIds = [];
  const updatedStatesByEv = {};
  const invalidateEvSet = {};

  eligibleUpdates.forEach(function (upd) {
    const pid = String((upd && upd.participantId) || '').trim();
    if (!pid) return;
    if (rowMap.hasOwnProperty(pid)) {
      const rIdx = rowMap[pid];
      const rowArr = getRowRef(rIdx);
      const rowObj = {};
      headers.forEach(function (col, cIdx) {
        if (callerRole === 'self_runner' && !selfAllowedCols[col]) {
          if (TEXT_PROTECTED_COLUMNS[col]) rowArr[cIdx] = formatWriteCell(col, rowArr[cIdx]);
          rowObj[col] = coerceReadCell(col, rowArr[cIdx], '');
          return;
        }
        if (callerRole === 'operator' && !opAllowedCols[col]) {
          if (TEXT_PROTECTED_COLUMNS[col]) rowArr[cIdx] = formatWriteCell(col, rowArr[cIdx]);
          rowObj[col] = coerceReadCell(col, rowArr[cIdx], '');
          return;
        }
        if (upd.hasOwnProperty(col) && upd[col] !== undefined) {
          rowArr[cIdx] = formatWriteCell(col, upd[col]);
          rowObj[col] = upd[col];
        } else {
          if (TEXT_PROTECTED_COLUMNS[col]) {
            rowArr[cIdx] = formatWriteCell(col, rowArr[cIdx]);
          }
          rowObj[col] = coerceReadCell(col, rowArr[cIdx], '');
        }
      });
      const targetEv = evIdx >= 0 ? String(rowObj.eventId || rowArr[evIdx] || '').trim() : String(upd.eventId || '').trim();
      if (upd.hasOwnProperty('checkinStatus') && String(upd.checkinStatus || '').trim().toLowerCase() === 'pending') {
        const targetBib = bibIdx >= 0 ? String(rowObj.bibNumber || rowArr[bibIdx] || '').trim().toUpperCase() : String(upd.bibNumber || '').trim().toUpperCase();
        if (targetEv && targetBib) {
          cancelCheckinPairs.push({ eventId: targetEv, bibNumber: targetBib });
          invalidateEvSet[targetEv] = true;
        }
      }
      if (targetEv) {
        if (!updatedStatesByEv[targetEv]) updatedStatesByEv[targetEv] = [];
        updatedStatesByEv[targetEv].push(buildParticipantStateObj_(rowObj));
      }
      dirtyRowsMap[rIdx] = true;
      acceptedIds.push(pid);
    } else if (callerRole !== 'operator' && callerRole !== 'self_runner' && upd.eventId && upd.name) {
      appends.push(headers.map(function (col) { return formatWriteCell(col, upd[col]); }));
      acceptedIds.push(pid);
      const aEv = String(upd.eventId || '').trim();
      if (aEv) invalidateEvSet[aEv] = true;
    } else {
      // 試算表已無此選手列（例如已取消／刪除），標記已處理避免佇列永久重試
      acceptedIds.push(pid);
    }
  });

  // 效能優化：異動列數 <= 25 列時僅逐列寫回異動列，避免每次入帳或微調都重寫整張工作表
  const dirtyIndices = Object.keys(dirtyRowsMap).map(Number);
  if (dirtyIndices.length > 0) {
    if (useTargetedRows || dirtyIndices.length <= 25) {
      dirtyIndices.forEach(function (rIdx) {
        sheet.getRange(rIdx + 2, 1, 1, lastCol).setValues([getRowRef(rIdx)]);
      });
    } else if (values.length > 0) {
      for (let r = 0; r < values.length; r++) {
        for (let c = 0; c < headers.length; c++) {
          if (TEXT_PROTECTED_COLUMNS[headers[c]]) {
            values[r][c] = formatWriteCell(headers[c], values[r][c]);
          }
        }
      }
      sheet.getRange(2, 1, values.length, lastCol).setValues(values);
    }
  }
  if (appends.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, appends.length, lastCol).setValues(appends);
    bumpPartStructVer_();
  }
  if (cancelCheckinPairs.length > 0) {
    invalidateCheckinLogsForParticipants_(cancelCheckinPairs);
  }
  // Write-Through 順手更新場次熱快取，讓戰情室秒回最新狀態
  writeThroughParticipantsToHotCache_(updatedStatesByEv, invalidateEvSet);

  // 規則重整：取消後台匯款入帳自動寄信以節省 GAS 每日寄信額度
  return { ok: true, updated: acceptedIds.length, acceptedIds: acceptedIds, rejected: rejected };
}

function handleSaveEvent(payload, authCtx) {
  const rawEv = payload && payload.event;
  if (!rawEv || typeof rawEv !== 'object') return { ok: false, error: '缺少活動資料 (event)' };
  const eventId = String(rawEv.eventId || '').trim();
  if (!eventId) return { ok: false, error: '缺少活動代碼 eventId' };

  // 權限隔離：既有活動僅允許本人或最高管理員異動，防止跨承辦人劫持活動或篡改金鑰
  const allEvents = readSheetAsObjects('Events', 'eventId');
  const existingEv = allEvents.find(function (e) { return String(e.eventId || '').trim() === eventId; }) || null;
  const callerRole = String((authCtx && authCtx.r) || '').trim().toLowerCase();
  const callerUser = String((authCtx && authCtx.u) || '').trim();
  if (callerRole === 'organizer') {
    if (existingEv && String(existingEv.ownerUsername || '').trim() &&
        String(existingEv.ownerUsername || '').trim().toLowerCase() !== callerUser.toLowerCase()) {
      return { ok: false, error: '⛔ 權限隔離：此活動歸屬其他承辦人，禁止修改或覆寫金流設定' };
    }
  }

  const secPayload = (payload && payload.payuniSecret && typeof payload.payuniSecret === 'object') ? payload.payuniSecret : {};
  const inKey = String(payload.payuniHashKey || secPayload.hashKey || rawEv.payuniHashKey || '').trim();
  const inIv = String(payload.payuniHashIv || payload.payuniHashIV || secPayload.hashIv || secPayload.hashIV || rawEv.payuniHashIv || rawEv.payuniHashIV || '').trim();

  const safeEv = Object.assign({}, rawEv);
  stripEventPayuniSecretsInPlace_(safeEv);
  if (callerRole === 'organizer' && callerUser) {
    safeEv.ownerUsername = callerUser;
  }

  const allSecrets = readSheetAsObjects('EventPayuniSecrets', 'eventId');
  const existingSec = allSecrets.find(function (s) { return String(s.eventId || '').trim() === eventId; }) || null;

  const merId = String(safeEv.payuniMerId || (existingSec && existingSec.merId) || '').trim();
  const mode = String(safeEv.payuniMode || (existingSec && existingSec.mode) || 'sandbox').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
  const updatedBy = String(callerUser || safeEv.ownerUsername || '').trim();

  // 防跨商戶 MerID 劫持：非 super_admin 不可將其他承辦人已註冊的 MerID 綁定至自己活動並覆寫金鑰
  if (merId && callerRole === 'organizer') {
    const evOwnerById = {};
    allEvents.forEach(function (e) { evOwnerById[String(e.eventId || '').trim()] = String(e.ownerUsername || '').trim().toLowerCase(); });
    const conflictSec = allSecrets.find(function (s) {
      const sid = String(s.eventId || '').trim();
      if (!sid || sid === eventId) return false;
      if (String(s.merId || '').trim().toUpperCase() !== merId.toUpperCase()) return false;
      const otherOwner = evOwnerById[sid] || String(s.updatedBy || '').trim().toLowerCase();
      return Boolean(otherOwner && otherOwner !== callerUser.toLowerCase());
    });
    if (conflictSec) {
      return { ok: false, error: '⛔ 安全阻擋：此商店代號（MerID）已由其他承辦人使用，禁止重複綁定' };
    }
  }

  let finalSec = existingSec;
  if (inKey || inIv) {
    const nextKey = inKey || (existingSec ? decryptPayuniSecretValue_(existingSec.hashKey) : '');
    const nextIv = inIv || (existingSec ? decryptPayuniSecretValue_(existingSec.hashIv) : '');
    if (!nextKey || !nextIv) {
      return { ok: false, error: '首次設定統一金流須同時填寫 Hash Key（32 碼）與 Hash IV（16 碼）' };
    }
    if (!/^[\x20-\x7E]{32}$/.test(nextKey)) {
      return { ok: false, error: 'PAYUNi Hash Key 須為 32 碼半形英數符號（目前 ' + nextKey.length + ' 碼）' };
    }
    if (!/^[\x20-\x7E]{16}$/.test(nextIv)) {
      return { ok: false, error: 'PAYUNi Hash IV 須為 16 碼半形英數符號（目前 ' + nextIv.length + ' 碼）' };
    }
    finalSec = {
      eventId: eventId,
      merId: merId,
      hashKey: encryptPayuniSecretValue_(nextKey),
      hashIv: encryptPayuniSecretValue_(nextIv),
      mode: mode,
      updatedAt: formatNow(),
      updatedBy: updatedBy
    };
    handleUpsertRow('EventPayuniSecrets', 'eventId', finalSec);
  } else if (existingSec && (String(existingSec.merId || '').trim() !== merId || String(existingSec.mode || '').trim().toLowerCase() !== mode)) {
    finalSec = Object.assign({}, existingSec, {
      merId: merId,
      mode: mode,
      hashKey: encryptPayuniSecretValue_(decryptPayuniSecretValue_(existingSec.hashKey)),
      hashIv: encryptPayuniSecretValue_(decryptPayuniSecretValue_(existingSec.hashIv)),
      updatedAt: formatNow(),
      updatedBy: updatedBy
    });
    handleUpsertRow('EventPayuniSecrets', 'eventId', finalSec);
  }

  const isConfigured = Boolean(merId && finalSec && String(finalSec.hashKey || '').trim() && String(finalSec.hashIv || '').trim());
  safeEv.payuniMerId = merId;
  safeEv.payuniMode = mode;
  safeEv.payuniConfigured = isConfigured;

  const upsertRes = handleUpsertRow('Events', 'eventId', safeEv);
  if (!upsertRes || !upsertRes.ok) return upsertRes;

  return {
    ok: true,
    sheetName: 'Events',
    key: eventId,
    updated: upsertRes.updated,
    payuniMerId: safeEv.payuniMerId,
    payuniMode: safeEv.payuniMode,
    payuniConfigured: safeEv.payuniConfigured,
    payuniKeyMask: isConfigured ? maskPayuniSecretServer_(finalSec.hashKey) : '',
    payuniIvMask: isConfigured ? maskPayuniSecretServer_(finalSec.hashIv) : ''
  };
}

function handleGetPayuniSecret(params) {
  const providedSecret = (params && (params.internalSecret || params.internalApiSecret || params.secret)) || '';
  const authRes = verifyInternalApiSecret_(providedSecret);
  if (!authRes.ok) return authRes;

  const eventId = String((params && params.eventId) || '').trim();
  const merIdQuery = String((params && (params.merId || params.MerID)) || '').trim();
  const orderId = String((params && (params.orderId || params.merTradeNo)) || '').trim().toUpperCase();
  if (!eventId && !merIdQuery) {
    return { ok: false, status: 400, error: '必須提供 eventId 或 merId 其中之一進行查詢' };
  }

  const allSecrets = readSheetAsObjects('EventPayuniSecrets', 'eventId');
  const allEvents = readSheetAsObjects('Events', 'eventId');
  const evById = {};
  allEvents.forEach(function (e) { evById[String(e.eventId || '').trim()] = e; });

  let matchedSec = null;
  if (eventId) {
    matchedSec = allSecrets.find(function (s) {
      return String(s.eventId || '').trim() === eventId &&
        String(s.hashKey || '').trim() && String(s.hashIv || '').trim();
    }) || null;
  } else if (merIdQuery) {
    const targetMer = merIdQuery.toUpperCase();
    const candidates = allSecrets.filter(function (s) {
      const ev = evById[String(s.eventId || '').trim()];
      const rowMer = String(s.merId || (ev && ev.payuniMerId) || '').trim().toUpperCase();
      return rowMer === targetMer && String(s.hashKey || '').trim() && String(s.hashIv || '').trim();
    });
    candidates.sort(function (a, b) {
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    matchedSec = candidates[0] || null;
  }

  if (!matchedSec) {
    return { ok: false, status: 404, code: 'SECRET_NOT_FOUND', error: '查無對應活動或商店之統一金流金鑰設定' };
  }

  const resolvedEvId = String(matchedSec.eventId || eventId || '').trim();
  const evObj = evById[resolvedEvId] || null;
  const resolvedMerId = String(matchedSec.merId || (evObj && evObj.payuniMerId) || merIdQuery || '').trim();
  const resolvedMode = String((evObj && evObj.payuniMode) || matchedSec.mode || 'sandbox').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';

  let orderSummary = null;
  if (orderId) {
    const allParts = readSheetAsObjects('Participants', 'participantId');
    const matchedParts = allParts.filter(function (p) {
      if (String(p.payStatus || '').trim().toUpperCase() === 'CANCELLED') return false;
      const mtn = String(p.merTradeNo || '').trim().toUpperCase();
      const pid = String(p.participantId || '').trim().toUpperCase();
      return mtn === orderId || pid === orderId;
    });
    if (!matchedParts.length) {
      orderSummary = { found: false, orderId: orderId };
    } else {
      let verifiedAmount = 0;
      const evIdSet = {};
      const merIdSet = {};
      const modeSet = {};
      let allPaid = true;
      matchedParts.forEach(function (p) {
        const isRowPaid = String(p.payStatus || '').trim().toUpperCase() === 'PAID';
        if (!isRowPaid) {
          allPaid = false;
          // 僅加總尚未付款筆數金額，防止部分已付合併單重複收款
          verifiedAmount += Number(p.totalAmount || 0);
        }
        const peid = String(p.eventId || '').trim();
        if (peid) {
          evIdSet[peid] = true;
          const pev = evById[peid];
          const psec = allSecrets.find(function (s) { return String(s.eventId || '').trim() === peid; });
          const pmer = String((pev && pev.payuniMerId) || (psec && psec.merId) || '').trim().toUpperCase();
          const pmode = String((pev && pev.payuniMode) || (psec && psec.mode) || 'sandbox').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
          merIdSet[pmer || '__EMPTY__'] = true;
          modeSet[pmode] = true;
        }
      });
      const evIds = Object.keys(evIdSet);
      const uniqueMerIds = Object.keys(merIdSet);
      const uniqueModes = Object.keys(modeSet);
      const eventNames = evIds.map(function (id) { return (evById[id] && evById[id].nameZh) || id; });
      const first = matchedParts[0];
      orderSummary = {
        found: true,
        orderId: orderId,
        merTradeNo: String(first.merTradeNo || orderId).trim(),
        verifiedAmount: Math.round(verifiedAmount),
        itemCount: matchedParts.length,
        payStatus: allPaid ? 'PAID' : 'UNPAID',
        paymentType: String(first.paymentType || 'CREDIT').trim(),
        buyerName: String(first.name || '').trim(),
        buyerEmail: String(first.email || '').trim(),
        eventIds: evIds,
        eventNames: eventNames,
        merIdMismatch: uniqueMerIds.length > 1 || uniqueModes.length > 1 || (resolvedMerId && !merIdSet[resolvedMerId.toUpperCase()])
      };
    }
  }

  return {
    ok: true,
    eventId: resolvedEvId,
    eventName: evObj ? String(evObj.nameZh || '') : '',
    merId: resolvedMerId,
    hashKey: decryptPayuniSecretValue_(matchedSec.hashKey),
    hashIv: decryptPayuniSecretValue_(matchedSec.hashIv),
    mode: resolvedMode,
    order: orderSummary
  };
}

/**
 * 統一金流重試結帳時輪換未付款訂單之 merTradeNo（嚴控 20 碼內），避免 PAYUNi 拒收「商店訂單編號重複」
 */
function handleRotatePayuniTradeNo(payload) {
  const providedSecret = (payload && (payload.internalSecret || payload.internalApiSecret || payload.secret)) || '';
  const authRes = verifyInternalApiSecret_(providedSecret);
  if (!authRes.ok) return authRes;

  const orderId = String((payload && (payload.orderId || payload.merTradeNo)) || '').trim().toUpperCase();
  if (!orderId) return { ok: false, error: '缺少 orderId' };

  const allParts = readSheetAsObjects('Participants', 'participantId');
  const matched = allParts.filter(function (p) {
    const st = String(p.payStatus || '').trim().toUpperCase();
    if (st === 'CANCELLED' || st === 'PAID') return false;
    const mtn = String(p.merTradeNo || '').trim().toUpperCase();
    const pid = String(p.participantId || '').trim().toUpperCase();
    return mtn === orderId || pid === orderId;
  });
  if (!matched.length) return { ok: false, error: '查無可輪換單號之未付款訂單' };

  // 產生新 18 碼商店訂單編號（PU + 13位毫秒 + 3位隨機英數，嚴格 <= 20 碼）
  const rnd = Math.random().toString(36).slice(2, 5).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  const newTradeNo = ('PU' + Date.now() + rnd).slice(0, 20);
  const updates = matched.map(function (p) {
    return { participantId: p.participantId, merTradeNo: newTradeNo };
  });
  handleBatchUpdateParticipants({ updates: updates, sendMail: false });
  return { ok: true, oldTradeNo: orderId, merTradeNo: newTradeNo, updated: updates.length };
}

/**
 * 最高管理員專用：已結案活動單場月結瘦身
 * 精準清除 TimingLogs、GroupDrafts、GroupDraftMembers 對應 eventId 列；
 * 嚴格保留 Events、Categories、Stations、Participants、EventComments、HistoryResults。
 */
function handlePruneFinishedEventLogs(payload, authCtx) {
  if (!authCtx || String(authCtx.r || '').toLowerCase() !== 'super_admin') {
    return { ok: false, code: 'AUTH_REQUIRED', error: '⛔ 僅最高管理員（super_admin）可執行單場月結瘦身' };
  }
  const eventId = String((payload && payload.eventId) || '').trim();
  if (!eventId) return { ok: false, error: '缺少 eventId' };
  const events = readSheetAsObjects('Events', 'eventId');
  const ev = events.find(function (e) { return String(e.eventId || '').trim() === eventId; });
  if (!ev) return { ok: false, error: '找不到指定活動：' + eventId };
  if (String(ev.status || '').trim().toLowerCase() !== 'finished') {
    return { ok: false, error: '🔒 僅「已結案 (finished)」活動可執行晶片明細瘦身' };
  }

  const deleted = {
    timingLogs: deleteRowsByFieldValue('TimingLogs', 'eventId', eventId),
    groupDrafts: deleteRowsByFieldValue('GroupDrafts', 'eventId', eventId),
    groupDraftMembers: deleteRowsByFieldValue('GroupDraftMembers', 'eventId', eventId)
  };
  const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Taipei', 'yyyy-MM-dd');
  const pruneNote = '已於 ' + todayStr + ' 完成晶片明細瘦身';
  const schema = parseJsonSafeServer(ev.formSchemaJson, {});
  schema.prunedAt = todayStr;
  schema.pruneNote = pruneNote;
  ev.formSchemaJson = JSON.stringify(schema);
  handleUpsertRow('Events', 'eventId', ev);

  return {
    ok: true,
    eventId: eventId,
    prunedAt: todayStr,
    pruneNote: pruneNote,
    deleted: deleted
  };
}

function handlePayuniConfirm(payload) {
  const merTradeNo = String(payload.merTradeNo || payload.orderId || '').trim().toUpperCase();
  if (!merTradeNo) return { ok: false, error: '缺少 merTradeNo' };

  const allParts = readSheetAsObjects('Participants', 'participantId');
  const cats = readSheetAsObjects('Categories', 'catId');
  const catMap = {};
  cats.forEach(function (c) { catMap[c.catId] = c; });

  const matched = allParts.filter(function (p) {
    return String(p.merTradeNo || '').trim().toUpperCase() === merTradeNo &&
      String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
  });
  if (!matched.length) return { ok: false, error: '查無對應訂單 merTradeNo: ' + merTradeNo };

  // 防偽雙重核對：驗證 MerID 與訂單活動設定一致，且 PAID 實付金額相符
  const reqMerId = String(payload.merId || '').trim().toUpperCase();
  if (reqMerId) {
    const allEvs = readSheetAsObjects('Events', 'eventId');
    const allSecs = readSheetAsObjects('EventPayuniSecrets', 'eventId');
    const evMap = {};
    allEvs.forEach(function (e) { evMap[String(e.eventId || '').trim()] = e; });
    const secMap = {};
    allSecs.forEach(function (s) { secMap[String(s.eventId || '').trim()] = s; });
    for (let i = 0; i < matched.length; i++) {
      const eid = String(matched[i].eventId || '').trim();
      const expectedMer = String((secMap[eid] && secMap[eid].merId) || (evMap[eid] && evMap[eid].payuniMerId) || '').trim().toUpperCase();
      if (expectedMer && expectedMer !== reqMerId) {
        return { ok: false, error: '商店代號（MerID）與訂單活動設定不符，拒絕入帳' };
      }
    }
  }

  const nextStatus = String(payload.payStatus || 'PAID').toUpperCase();
  const reqTradeAmt = Math.round(Number(payload.tradeAmt || 0));
  if (nextStatus === 'PAID' && reqTradeAmt > 0) {
    const unpaidSum = Math.round(matched.reduce(function (s, p) {
      return String(p.payStatus || '').toUpperCase() === 'PAID' ? s : (s + Number(p.totalAmount || 0));
    }, 0));
    const totalSum = Math.round(matched.reduce(function (s, p) { return s + Number(p.totalAmount || 0); }, 0));
    if (reqTradeAmt !== unpaidSum && reqTradeAmt !== totalSum) {
      return { ok: false, error: '實付金額核對不符（實付 ' + reqTradeAmt + ' vs 應繳 ' + (unpaidSum || totalSum) + '）' };
    }
  }

  const paidAt = payload.paidAt || formatNow();
  const updates = [];

  matched.forEach(function (p) {
    const curStatus = String(p.payStatus || '').toUpperCase();
    // 狀態機保護：已入帳訂單絕不可被遲到的 PENDING_PAY 通知降級
    if (curStatus === 'PAID' && nextStatus !== 'PAID') return;
    const upd = {
      participantId: p.participantId,
      payStatus: curStatus === 'PAID' ? 'PAID' : nextStatus,
      paymentType: payload.paymentType || p.paymentType || 'CREDIT',
      tradeNo: payload.tradeNo || p.tradeNo || '',
      payInfo: payload.payInfo || p.payInfo || '',
      paidAt: (curStatus === 'PAID' || nextStatus === 'PAID') ? (p.paidAt || paidAt) : (p.paidAt || '')
    };
    if (upd.payStatus === 'PAID' && !p.bibNumber && catMap[p.catId]) {
      const bib = getNextBibForCategory(allParts, catMap[p.catId]);
      upd.bibNumber = bib;
      p.bibNumber = bib;
    }
    updates.push(upd);
  });

  if (updates.length) {
    handleBatchUpdateParticipants({ updates: updates, sendMail: false, siteUrl: payload.siteUrl });
  }
  return { ok: true, merTradeNo: merTradeNo, updated: updates.length, payStatus: nextStatus };
}

function handleMarkBundlePaid(payload, authCtx) {
  const code = String(payload.bundleCode || '').trim().toUpperCase();
  if (!code) return { ok: false, error: '缺少 bundleCode' };
  const paidAt = payload.paidAt || formatNow();
  const bibMap = payload.bibMap || {};

  const allParts = readSheetAsObjects('Participants', 'participantId');
  const cats = readSheetAsObjects('Categories', 'catId');
  const catMap = {};
  cats.forEach(function (c) { catMap[c.catId] = c; });

  const matched = allParts.filter(function (p) {
    return String(p.merTradeNo || '').trim().toUpperCase() === code &&
      String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
  });
  if (!matched.length) return { ok: false, error: '查無合併單 ' + code };

  // 權限與結案／配號鎖定防呆檢核
  const allEvs = readSheetAsObjects('Events', 'eventId');
  const evMap = {};
  allEvs.forEach(function (e) { evMap[String(e.eventId || '').trim()] = e; });
  for (let i = 0; i < matched.length; i++) {
    const eid = String(matched[i].eventId || '').trim();
    if (authCtx) {
      const ownChk = assertEventOwnership_(authCtx, eid);
      if (!ownChk.ok) return ownChk;
    }
    const ev = evMap[eid];
    if (ev && String(ev.status || '').toLowerCase() === 'finished') {
      return { ok: false, error: '合併單包含已結案活動（' + (ev.nameZh || eid) + '），禁止異動入帳' };
    }
  }

  const updates = matched.map(function (p) {
    let bib = bibMap[p.participantId] || p.bibNumber || '';
    if (!bib && catMap[p.catId]) {
      bib = getNextBibForCategory(allParts, catMap[p.catId]);
      p.bibNumber = bib;
    }
    return {
      participantId: p.participantId,
      payStatus: 'PAID',
      paidAt: paidAt,
      bibNumber: bib
    };
  });

  handleBatchUpdateParticipants({ updates: updates, sendMail: false, siteUrl: payload.siteUrl });
  return { ok: true, bundleCode: code, updated: updates.length };
}

function handleUpdateBundleLast5(payload) {
  const idCard = String(payload.idCard || '').trim().toUpperCase();
  const code = String(payload.bundleCode || '').trim().toUpperCase();
  const last5 = String(payload.remittanceLast5 || '').trim();
  if (!idCard || !code || !/^\d{5}$/.test(last5)) return { ok: false, error: '匯款末五碼格式不正確' };

  const allParts = readSheetAsObjects('Participants', 'participantId');
  const targets = allParts.filter(function (p) {
    return String(p.idCard || '').trim().toUpperCase() === idCard &&
      String(p.merTradeNo || '').trim().toUpperCase() === code &&
      String(p.payStatus || '').toUpperCase() !== 'PAID' &&
      String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
  });
  const updates = targets.map(function (p) {
    p.remittanceLast5 = last5;
    return { participantId: p.participantId, remittanceLast5: last5 };
  });
  handleBatchUpdateParticipants({ updates: updates, sendMail: false });
  const mailInfo = targets.length
    ? sendModifyConfirmationMailServer(targets, targets[0].email, payload)
    : { sent: false, emailTo: '' };
  return { ok: true, updated: updates.length, emailSent: mailInfo.sent, emailTo: mailInfo.emailTo };
}

function handleUpdateGroupLast5(payload) {
  const idCard = String(payload.idCard || '').trim().toUpperCase();
  const eventId = String(payload.eventId || '').trim();
  const groupCode = String(payload.groupCode || '').trim().toUpperCase();
  const last5 = String(payload.remittanceLast5 || '').trim();
  if (!idCard || !eventId || !groupCode || !/^\d{5}$/.test(last5)) return { ok: false, error: '團報末五碼參數不正確' };

  const allParts = readSheetAsObjects('Participants', 'participantId');
  const members = allParts.filter(function (p) {
    return String(p.eventId) === eventId &&
      String(p.groupCode || '').trim().toUpperCase() === groupCode &&
      String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
  });
  const leader = members.find(function (m) { return String(m.groupRole || '').toLowerCase() === 'leader'; }) || members[0];
  const hasAuth = Boolean(leader && String(leader.idCard || '').trim().toUpperCase() === idCard);
  if (!hasAuth) return { ok: false, error: '身分驗證失敗，僅限團長更新整團統一匯款末五碼' };

  const updates = members
    .filter(function (m) { return String(m.payStatus || '').toUpperCase() !== 'PAID'; })
    .map(function (m) {
      m.remittanceLast5 = last5;
      return { participantId: m.participantId, remittanceLast5: last5 };
    });
  handleBatchUpdateParticipants({ updates: updates, sendMail: false });
  members.sort(function (a, b) {
    const al = String(a.groupRole || '').toLowerCase() === 'leader' ? 0 : 1;
    const bl = String(b.groupRole || '').toLowerCase() === 'leader' ? 0 : 1;
    return al - bl;
  });
  const mailInfo = sendModifyConfirmationMailServer(members, leader.email, payload);
  return { ok: true, updated: updates.length, emailSent: mailInfo.sent, emailTo: mailInfo.emailTo };
}

/* ============================================================================
 * 7B. 協作式團體報名（GroupDrafts / GroupDraftMembers）
 *     團長開團 -> 各地團員自助增設資料 -> 團長彙整確認並統一報名匯款
 * ============================================================================ */

function isEventOpenForRegServer(ev) {
  if (!ev) return { ok: false, reason: '查無此活動' };
  const st = String(ev.status || '').toLowerCase();
  if (st === 'finished') return { ok: false, reason: '本活動已結案鎖定' };
  const sc = parseJsonSafeServer(ev.formSchemaJson, {});
  if (st === 'closed' || sc.bibConfirmed === true) {
    return { ok: false, reason: '本活動已截止報名或完成最終配號鎖定' };
  }
  const todayStr = formatNow().slice(0, 10);
  const rs = String(ev.regStart || '').trim().slice(0, 10);
  const re = String(ev.regEnd || '').trim().slice(0, 10);
  if (rs && todayStr < rs) return { ok: false, reason: '本活動尚未開放報名（' + rs + ' 起開放）' };
  if (re && todayStr > re) return { ok: false, reason: '本活動已超過報名截止日（' + re + ' 截止）' };
  return { ok: true, reason: '' };
}

function getEffectiveCatPriceServer(ev, cat) {
  const regularFee = Number((cat && cat.fee) || 0);
  const earlyBirdFee = Number((cat && cat.earlyBirdFee) || 0);
  const sc = parseJsonSafeServer(ev && ev.formSchemaJson, {});
  let ebActive = false;
  if (sc && sc.earlyBirdEnabled && sc.earlyBirdEnd) {
    let endStr = String(sc.earlyBirdEnd).trim().replace('T', ' ');
    if (/^\d{4}-\d{2}-\d{2}$/.test(endStr)) endStr += ' 23:59:59';
    else if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(endStr)) endStr += ':59';
    const nowStr = formatNow();
    ebActive = nowStr <= endStr;
  }
  const useEb = Boolean(ebActive && earlyBirdFee > 0 && earlyBirdFee < regularFee);
  return {
    fee: useEb ? earlyBirdFee : regularFee,
    regularFee: regularFee,
    isEarlyBird: useEb
  };
}

function recalcDraftMemberPriceServer(ev, cat, member) {
  const pr = getEffectiveCatPriceServer(ev, cat);
  const sc = parseJsonSafeServer(ev && ev.formSchemaJson, {});
  const addonDefs = Array.isArray(sc.addons) ? sc.addons : [];
  const chosenAddons = parseJsonSafeServer(member.addonsDetail, []);
  const cf = parseJsonSafeServer(member.customFieldsJson, {});
  let addonSum = 0;
  if (Array.isArray(chosenAddons)) {
    chosenAddons.forEach(function (label) {
      const s = String(label || '').trim();
      if (!s) return;
      const def = addonDefs.find(function (a) {
        return a && (s === a.name || s.indexOf(a.name) === 0);
      });
      const isLodg = (def && (def.code === 'lodging' || /住宿/.test(String(def.name || '')))) || /住宿/.test(s);
      const isGear = (def && (def.code === 'sport_gear' || /運動用品|體育用品/.test(String(def.name || '')))) || /運動用品|體育用品/.test(s);
      if (isLodg) {
        addonSum += Math.max(0, Number(cf.lodging_amount || (def && def.price) || 0));
      } else if (isGear) {
        addonSum += Math.max(0, Number(cf.gear_amount || (def && def.price) || 0));
      } else if (def) {
        addonSum += Math.max(0, Number(def.price || 0));
      }
    });
  }
  return {
    totalAmount: pr.fee + addonSum,
    isEarlyBird: pr.isEarlyBird,
    catFee: pr.fee
  };
}

function generateUniqueGroupCodeServer(existingDrafts, existingParts) {
  const used = {};
  (existingDrafts || []).forEach(function (d) {
    if (d && d.groupCode) used[String(d.groupCode).trim().toUpperCase()] = true;
  });
  (existingParts || []).forEach(function (p) {
    if (p && p.groupCode) used[String(p.groupCode).trim().toUpperCase()] = true;
  });
  const yy = String(new Date().getFullYear()).slice(-2);
  let code = '';
  for (let i = 0; i < 40; i++) {
    const candidate = 'GRP' + yy + '-' + Math.floor(1000 + Math.random() * 9000);
    if (!used[candidate]) {
      code = candidate;
      break;
    }
  }
  return code || ('GRP' + yy + '-' + String(Date.now()).slice(-5));
}

function sortGroupDraftMembersServer(members) {
  return (members || []).slice().sort(function (a, b) {
    const al = String(a.groupRole || '').toLowerCase() === 'leader' ? 0 : 1;
    const bl = String(b.groupRole || '').toLowerCase() === 'leader' ? 0 : 1;
    if (al !== bl) return al - bl;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  });
}

function sanitizePublicDraftPayload(draft, members, ev, cats) {
  const catMap = {};
  (cats || []).forEach(function (c) { catMap[c.catId] = c; });
  const ordered = sortGroupDraftMembersServer(members);
  const safeMembers = ordered.map(function (m) {
    const cat = catMap[m.catId] || null;
    const eff = (ev && cat && String(draft.status || 'OPEN').toUpperCase() === 'OPEN')
      ? recalcDraftMemberPriceServer(ev, cat, m)
      : { totalAmount: Number(m.totalAmount || 0), isEarlyBird: false };
    return {
      draftMemberId: m.draftMemberId,
      groupRole: String(m.groupRole || 'member').toLowerCase(),
      name: m.name || '',
      catId: m.catId || '',
      catName: (cat && cat.name) || m.catId || '',
      totalAmount: eff.totalAmount,
      savedAmount: Number(m.totalAmount || 0),
      addonsDetail: m.addonsDetail || '[]',
      createdAt: m.createdAt || ''
    };
  });
  const totalAmount = safeMembers.reduce(function (s, x) { return s + Number(x.totalAmount || 0); }, 0);
  return {
    groupCode: draft.groupCode,
    eventId: draft.eventId,
    groupName: draft.groupName || '',
    leaderName: draft.leaderName || '',
    status: String(draft.status || 'OPEN').toUpperCase(),
    payMethod: draft.payMethod || 'MANUAL_ATM',
    createdAt: draft.createdAt || '',
    updatedAt: draft.updatedAt || '',
    submittedAt: draft.submittedAt || '',
    memberCount: safeMembers.length,
    totalAmount: totalAmount,
    members: safeMembers
  };
}

function handleGetGroupDraft(groupCode) {
  const gc = String(groupCode || '').trim().toUpperCase();
  if (!gc) return { ok: false, error: '請輸入團報代碼' };
  const cacheKey = 'GRPDRAFT_' + gc;
  const cached = getReadCache(cacheKey);
  if (cached) return cached;

  const drafts = readSheetAsObjects('GroupDrafts', 'groupCode');
  const draft = drafts.find(function (d) { return String(d.groupCode || '').trim().toUpperCase() === gc; });
  if (!draft) return { ok: false, error: '查無此團報代碼：' + gc };

  const allMembers = readSheetAsObjects('GroupDraftMembers', 'draftMemberId');
  const members = allMembers.filter(function (m) {
    return String(m.groupCode || '').trim().toUpperCase() === gc;
  });
  const ev = readSheetAsObjects('Events', 'eventId').find(function (e) { return String(e.eventId) === String(draft.eventId); }) || null;
  const cats = readSheetAsObjects('Categories', 'catId').filter(function (c) { return String(c.eventId) === String(draft.eventId); });

  const res = {
    ok: true,
    draft: sanitizePublicDraftPayload(draft, members, ev, cats),
    serverTime: formatNow()
  };
  setReadCache(cacheKey, res, 15);
  return res;
}

function isActiveGroupDraftStatus_(status) {
  const st = String(status || 'OPEN').trim().toUpperCase();
  return st !== 'SUBMITTED' && st !== 'CANCELLED';
}

function isEffectiveParticipantRow_(p) {
  if (!p) return false;
  const paySt = String(p.payStatus || '').trim().toUpperCase();
  const raceSt = String(p.raceStatus || '').trim().toUpperCase();
  return paySt !== 'CANCELLED' && paySt !== 'VOID' && raceSt !== 'CANCELLED' && raceSt !== 'VOID';
}

function handleCreateGroupDraft(payload) {
  const evId = String(payload.eventId || '').trim();
  const groupName = String(payload.groupName || '').trim();
  const leader = payload.leader || null;
  if (!evId || groupName.length < 2 || !leader) {
    return { ok: false, error: '開團資料不完整（需填寫活動、團體名稱與團長資料）' };
  }

  const events = readSheetAsObjects('Events', 'eventId');
  const ev = events.find(function (e) { return String(e.eventId) === evId; });
  const openChk = isEventOpenForRegServer(ev);
  if (!openChk.ok) return { ok: false, error: openChk.reason };

  const leaderId = String(leader.idCard || '').trim().toUpperCase();
  const leaderEmail = String(leader.email || '').trim();
  if (!leaderId || !leaderEmail) return { ok: false, error: '團長身分證字號與 Email 為必填' };

  // 1. 檢查未結單草稿（GroupDrafts）：同活動、同團長僅允許一個進行中協作團報
  const existingDrafts = readSheetAsObjects('GroupDrafts', 'groupCode');
  const activeEventDrafts = existingDrafts.filter(function (d) {
    return String(d.eventId || '').trim() === evId && isActiveGroupDraftStatus_(d.status);
  });
  const dupLeaderDraft = activeEventDrafts.find(function (d) {
    return String(d.leaderIdCard || '').trim().toUpperCase() === leaderId;
  });
  if (dupLeaderDraft) {
    const dupCode = String(dupLeaderDraft.groupCode || '').trim().toUpperCase();
    const allDraftMembers = readSheetAsObjects('GroupDraftMembers', 'draftMemberId');
    const memberCount = allDraftMembers.filter(function (m) {
      return String(m.groupCode || '').trim().toUpperCase() === dupCode;
    }).length;
    return {
      ok: false,
      errorCode: 'DUPLICATE_LEADER_DRAFT',
      error: '您在本場活動已建立過協作團報，同活動限開一團。',
      existingDraft: {
        groupCode: dupCode,
        groupName: String(dupLeaderDraft.groupName || '').trim(),
        eventId: evId,
        memberCount: memberCount,
        status: String(dupLeaderDraft.status || 'OPEN').trim().toUpperCase()
      }
    };
  }

  // 1B. 連帶防呆：檢查該身分證是否已加入本場其他「未結單」團報草稿
  if (activeEventDrafts.length) {
    const activeDraftByCode = {};
    activeEventDrafts.forEach(function (d) {
      activeDraftByCode[String(d.groupCode || '').trim().toUpperCase()] = d;
    });
    const allDraftMembers = readSheetAsObjects('GroupDraftMembers', 'draftMemberId');
    const joinedOther = allDraftMembers.find(function (m) {
      const mCode = String(m.groupCode || '').trim().toUpperCase();
      return Boolean(activeDraftByCode[mCode]) &&
        String(m.idCard || '').trim().toUpperCase() === leaderId;
    });
    if (joinedOther) {
      const otherDraft = activeDraftByCode[String(joinedOther.groupCode || '').trim().toUpperCase()];
      return {
        ok: false,
        errorCode: 'DUPLICATE_MEMBER_OTHER_DRAFT',
        error: '您已加入本場另一未結單團報「' + String(otherDraft.groupName || '') + '」（代碼：' + String(otherDraft.groupCode || '') + '），請先退出原團草稿才可另行開團',
        otherDraft: {
          groupCode: String(otherDraft.groupCode || '').trim().toUpperCase(),
          groupName: String(otherDraft.groupName || '').trim()
        }
      };
    }
  }

  // 2. 檢查已正式報名（Participants）：同活動已有有效報名紀錄不可重複開團
  const existingParts = readSheetAsObjects('Participants', 'participantId');
  const dupOfficial = existingParts.some(function (p) {
    return String(p.eventId || '').trim() === evId &&
      String(p.idCard || '').trim().toUpperCase() === leaderId &&
      isEffectiveParticipantRow_(p);
  });
  if (dupOfficial) {
    return {
      ok: false,
      errorCode: 'ALREADY_REGISTERED',
      error: '您已報名本場活動，無法重複開團（身分證 ' + maskIdCardServer(leaderId) + '）'
    };
  }

  const groupCode = generateUniqueGroupCodeServer(existingDrafts, existingParts);
  const now = formatNow();
  const sc = parseJsonSafeServer(ev.formSchemaJson, {});
  const payMethod = sc && sc.paymentMode === 'ONLINE_PAYUNi' ? 'ONLINE_PAYUNi' : 'MANUAL_ATM';

  const draftRow = {
    groupCode: groupCode,
    eventId: evId,
    groupName: groupName,
    leaderName: String(leader.name || '').trim(),
    leaderIdCard: leaderId,
    leaderEmail: leaderEmail,
    leaderPhone: String(leader.phone || '').trim(),
    status: 'OPEN',
    payMethod: payMethod,
    remittanceLast5: '',
    createdAt: now,
    updatedAt: now,
    submittedAt: ''
  };

  const dmId = 'GDM-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900);
  const leaderMember = {
    draftMemberId: dmId,
    groupCode: groupCode,
    eventId: evId,
    catId: String(leader.catId || '').trim(),
    groupRole: 'leader',
    name: String(leader.name || '').trim(),
    lastName: String(leader.lastName || '').trim(),
    firstName: String(leader.firstName || '').trim(),
    idCard: leaderId,
    gender: String(leader.gender || '').trim(),
    birthday: String(leader.birthday || '').trim(),
    age: Number(leader.age || 0),
    nationality: String(leader.nationality || 'TWN').trim().toUpperCase(),
    phone: String(leader.phone || '').trim(),
    email: leaderEmail,
    city: String(leader.city || '').trim(),
    emergencyName: String(leader.emergencyName || '').trim(),
    emergencyPhone: String(leader.emergencyPhone || '').trim(),
    diet: String(leader.diet || '').trim(),
    remark: String(leader.remark || '').trim(),
    totalAmount: Number(leader.totalAmount || 0),
    addonsDetail: typeof leader.addonsDetail === 'string' ? leader.addonsDetail : JSON.stringify(leader.addonsDetail || []),
    customFieldsJson: typeof leader.customFieldsJson === 'string' ? leader.customFieldsJson : JSON.stringify(leader.customFieldsJson || {}),
    memberId: String(leader.memberId || '').trim(),
    createdAt: now,
    updatedAt: now
  };

  handleUpsertRow('GroupDrafts', 'groupCode', draftRow);
  handleUpsertRow('GroupDraftMembers', 'draftMemberId', leaderMember);

  const cats = readSheetAsObjects('Categories', 'catId').filter(function (c) { return String(c.eventId) === evId; });
  return {
    ok: true,
    groupCode: groupCode,
    draft: sanitizePublicDraftPayload(draftRow, [leaderMember], ev, cats),
    leaderView: {
      draft: draftRow,
      members: [leaderMember]
    },
    serverTime: now
  };
}

function handleUpsertGroupDraftMember(payload) {
  const gc = String(payload.groupCode || '').trim().toUpperCase();
  const member = payload.member || null;
  const authIdCard = String(payload.authIdCard || '').trim().toUpperCase();
  if (!gc || !member) return { ok: false, error: '缺少團報代碼或團員資料' };

  const drafts = readSheetAsObjects('GroupDrafts', 'groupCode');
  const draft = drafts.find(function (d) { return String(d.groupCode || '').trim().toUpperCase() === gc; });
  if (!draft) return { ok: false, error: '查無此團報代碼：' + gc };
  if (String(draft.status || 'OPEN').toUpperCase() !== 'OPEN') {
    return { ok: false, error: '本團已' + (String(draft.status).toUpperCase() === 'SUBMITTED' ? '由團長完成正式送單' : '取消') + '，無法再新增或修改團員' };
  }

  const ev = readSheetAsObjects('Events', 'eventId').find(function (e) { return String(e.eventId) === String(draft.eventId); });
  const openChk = isEventOpenForRegServer(ev);
  if (!openChk.ok) return { ok: false, error: openChk.reason };

  const targetIdCard = String(member.idCard || '').trim().toUpperCase();
  if (!targetIdCard) return { ok: false, error: '團員身分證字號為必填' };

  const allMembers = readSheetAsObjects('GroupDraftMembers', 'draftMemberId');
  const groupMembers = allMembers.filter(function (m) {
    return String(m.groupCode || '').trim().toUpperCase() === gc;
  });
  const reqDmId = String(member.draftMemberId || '').trim();
  let existing = reqDmId ? groupMembers.find(function (m) { return String(m.draftMemberId) === reqDmId; }) : null;

  const isLeaderAuth = Boolean(authIdCard && authIdCard === String(draft.leaderIdCard || '').trim().toUpperCase());
  if (existing) {
    const isSelfAuth = Boolean(authIdCard && authIdCard === String(existing.idCard || '').trim().toUpperCase());
    if (!isLeaderAuth && !isSelfAuth) {
      return { ok: false, error: '身分驗證失敗，僅限團員本人或團長修改此筆草稿資料' };
    }
  } else {
    if (groupMembers.length >= 50) {
      return { ok: false, error: '本團人數已達 50 人上限，無法再加入' };
    }
  }

  const dupInGroup = groupMembers.some(function (m) {
    return String(m.idCard || '').trim().toUpperCase() === targetIdCard &&
      (!existing || String(m.draftMemberId) !== String(existing.draftMemberId));
  });
  if (dupInGroup) {
    return { ok: false, error: '身分證 ' + maskIdCardServer(targetIdCard) + ' 已在本團名單中，不可重複加入（如需修改請點「修改我的資料」）' };
  }

  // 檢查是否已在同活動的其他「未結單」團報草稿中，避免結單衝突
  const otherActiveDraftByCode = {};
  drafts.forEach(function (d) {
    const code = String(d.groupCode || '').trim().toUpperCase();
    if (code && code !== gc && String(d.eventId || '').trim() === String(draft.eventId || '').trim() && isActiveGroupDraftStatus_(d.status)) {
      otherActiveDraftByCode[code] = d;
    }
  });
  const dupOtherDraftMember = allMembers.find(function (m) {
    const mCode = String(m.groupCode || '').trim().toUpperCase();
    return Boolean(otherActiveDraftByCode[mCode]) &&
      String(m.idCard || '').trim().toUpperCase() === targetIdCard;
  });
  if (dupOtherDraftMember) {
    const otherDraft = otherActiveDraftByCode[String(dupOtherDraftMember.groupCode || '').trim().toUpperCase()];
    return {
      ok: false,
      errorCode: 'DUPLICATE_MEMBER_OTHER_DRAFT',
      error: '身分證 ' + maskIdCardServer(targetIdCard) + ' 已加入本場另一未結單團報「' + String(otherDraft.groupName || '') + '」（代碼：' + String(otherDraft.groupCode || '') + '），請先退出原團草稿才可加入新團',
      otherDraft: {
        groupCode: String(otherDraft.groupCode || '').trim().toUpperCase(),
        groupName: String(otherDraft.groupName || '').trim()
      }
    };
  }

  const existingParts = readSheetAsObjects('Participants', 'participantId');
  const dupOfficial = existingParts.some(function (p) {
    return String(p.eventId || '').trim() === String(draft.eventId) &&
      String(p.idCard || '').trim().toUpperCase() === targetIdCard &&
      isEffectiveParticipantRow_(p);
  });
  if (dupOfficial) {
    return { ok: false, error: '身分證 ' + maskIdCardServer(targetIdCard) + ' 已於本場完成正式報名，不可重複報名' };
  }

  const now = formatNow();
  const isEditingLeader = Boolean(existing && String(existing.groupRole || '').toLowerCase() === 'leader');
  const finalEmail = isEditingLeader
    ? (String(member.email || draft.leaderEmail || '').trim())
    : String(draft.leaderEmail || member.email || '').trim();

  const rowObj = {
    draftMemberId: existing ? existing.draftMemberId : ('GDM-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900)),
    groupCode: gc,
    eventId: draft.eventId,
    catId: String(member.catId || '').trim(),
    groupRole: isEditingLeader ? 'leader' : 'member',
    name: String(member.name || '').trim(),
    lastName: String(member.lastName || '').trim(),
    firstName: String(member.firstName || '').trim(),
    idCard: isEditingLeader ? existing.idCard : targetIdCard,
    gender: String(member.gender || '').trim(),
    birthday: String(member.birthday || '').trim(),
    age: Number(member.age || 0),
    nationality: String(member.nationality || 'TWN').trim().toUpperCase(),
    phone: String(member.phone || '').trim(),
    email: finalEmail,
    city: String(member.city || '').trim(),
    emergencyName: String(member.emergencyName || '').trim(),
    emergencyPhone: String(member.emergencyPhone || '').trim(),
    diet: String(member.diet || '').trim(),
    remark: String(member.remark || '').trim(),
    totalAmount: Number(member.totalAmount || 0),
    addonsDetail: typeof member.addonsDetail === 'string' ? member.addonsDetail : JSON.stringify(member.addonsDetail || []),
    customFieldsJson: typeof member.customFieldsJson === 'string' ? member.customFieldsJson : JSON.stringify(member.customFieldsJson || {}),
    memberId: String(member.memberId || (existing ? existing.memberId : '') || '').trim(),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  };

  handleUpsertRow('GroupDraftMembers', 'draftMemberId', rowObj);

  const draftPatch = { groupCode: gc, updatedAt: now };
  if (isEditingLeader) {
    draftPatch.leaderName = rowObj.name;
    draftPatch.leaderPhone = rowObj.phone;
    if (finalEmail && finalEmail !== draft.leaderEmail) {
      draftPatch.leaderEmail = finalEmail;
      groupMembers.forEach(function (m) {
        if (String(m.draftMemberId) !== String(rowObj.draftMemberId)) {
          handleUpsertRow('GroupDraftMembers', 'draftMemberId', { draftMemberId: m.draftMemberId, email: finalEmail, updatedAt: now });
        }
      });
    }
  }
  handleUpsertRow('GroupDrafts', 'groupCode', draftPatch);

  const nextMembers = groupMembers.filter(function (m) { return String(m.draftMemberId) !== String(rowObj.draftMemberId); });
  nextMembers.push(rowObj);
  const nextDraft = Object.assign({}, draft, draftPatch);
  const cats = readSheetAsObjects('Categories', 'catId').filter(function (c) { return String(c.eventId) === String(draft.eventId); });

  return {
    ok: true,
    updated: Boolean(existing),
    draftMemberId: rowObj.draftMemberId,
    draft: sanitizePublicDraftPayload(nextDraft, nextMembers, ev, cats),
    serverTime: now
  };
}

function handleGetGroupDraftMemberSelf(payload) {
  const gc = String(payload.groupCode || '').trim().toUpperCase();
  const idCard = String(payload.idCard || '').trim().toUpperCase();
  if (!gc || !idCard) return { ok: false, error: '請輸入團報碼與本人身分證字號' };

  const drafts = readSheetAsObjects('GroupDrafts', 'groupCode');
  const draft = drafts.find(function (d) { return String(d.groupCode || '').trim().toUpperCase() === gc; });
  if (!draft) return { ok: false, error: '查無此團報代碼：' + gc };

  const allMembers = readSheetAsObjects('GroupDraftMembers', 'draftMemberId');
  const matched = allMembers.find(function (m) {
    return String(m.groupCode || '').trim().toUpperCase() === gc &&
      String(m.idCard || '').trim().toUpperCase() === idCard;
  });
  if (!matched) return { ok: false, error: '本團名單查無此身分證字號，請確認是否已加入本團' };

  return {
    ok: true,
    status: String(draft.status || 'OPEN').toUpperCase(),
    isLeader: String(matched.groupRole || '').toLowerCase() === 'leader',
    member: matched,
    serverTime: formatNow()
  };
}

function handleGetGroupDraftLeaderView(payload) {
  const gc = String(payload.groupCode || '').trim().toUpperCase();
  const leaderIdCard = String(payload.leaderIdCard || '').trim().toUpperCase();
  if (!gc || !leaderIdCard) return { ok: false, error: '請輸入團報碼與團長身分證字號' };

  const drafts = readSheetAsObjects('GroupDrafts', 'groupCode');
  const draft = drafts.find(function (d) { return String(d.groupCode || '').trim().toUpperCase() === gc; });
  if (!draft) return { ok: false, error: '查無此團報代碼：' + gc };
  if (String(draft.leaderIdCard || '').trim().toUpperCase() !== leaderIdCard) {
    return { ok: false, error: '團長身分證驗證失敗，僅限本團團長進入管理與送單' };
  }

  const allMembers = readSheetAsObjects('GroupDraftMembers', 'draftMemberId');
  const members = sortGroupDraftMembersServer(allMembers.filter(function (m) {
    return String(m.groupCode || '').trim().toUpperCase() === gc;
  }));
  const ev = readSheetAsObjects('Events', 'eventId').find(function (e) { return String(e.eventId) === String(draft.eventId); }) || null;
  const cats = readSheetAsObjects('Categories', 'catId').filter(function (c) { return String(c.eventId) === String(draft.eventId); });
  const catMap = {};
  cats.forEach(function (c) { catMap[c.catId] = c; });

  const enriched = members.map(function (m) {
    const cat = catMap[m.catId] || null;
    const eff = (ev && cat && String(draft.status || 'OPEN').toUpperCase() === 'OPEN')
      ? recalcDraftMemberPriceServer(ev, cat, m)
      : { totalAmount: Number(m.totalAmount || 0), isEarlyBird: false };
    return Object.assign({}, m, {
      effectiveTotalAmount: eff.totalAmount,
      effectiveIsEarlyBird: eff.isEarlyBird,
      catName: (cat && cat.name) || m.catId || ''
    });
  });

  return {
    ok: true,
    draft: draft,
    members: enriched,
    totalAmount: enriched.reduce(function (s, m) { return s + Number(m.effectiveTotalAmount || 0); }, 0),
    serverTime: formatNow()
  };
}

function handleRemoveGroupDraftMember(payload) {
  const gc = String(payload.groupCode || '').trim().toUpperCase();
  const dmId = String(payload.draftMemberId || '').trim();
  const authIdCard = String(payload.authIdCard || '').trim().toUpperCase();
  if (!gc || !dmId || !authIdCard) return { ok: false, error: '缺少必要驗證參數' };

  const drafts = readSheetAsObjects('GroupDrafts', 'groupCode');
  const draft = drafts.find(function (d) { return String(d.groupCode || '').trim().toUpperCase() === gc; });
  if (!draft) return { ok: false, error: '查無此團報代碼：' + gc };
  if (String(draft.status || 'OPEN').toUpperCase() !== 'OPEN') {
    return { ok: false, error: '本團已送出或已取消，不可移除團員' };
  }

  const sheet = ensureSheet('GroupDraftMembers');
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { ok: false, error: '查無此團員紀錄' };
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const idxId = headers.indexOf('draftMemberId');
  const idxGc = headers.indexOf('groupCode');
  const idxCard = headers.indexOf('idCard');
  const idxRole = headers.indexOf('groupRole');

  let targetRow = -1;
  let targetCard = '';
  let targetRole = '';
  for (let r = values.length - 1; r >= 1; r--) {
    if (String(values[r][idxId] || '').trim() === dmId && String(values[r][idxGc] || '').trim().toUpperCase() === gc) {
      targetRow = r + 1;
      targetCard = String(values[r][idxCard] || '').trim().toUpperCase();
      targetRole = String(values[r][idxRole] || '').trim().toLowerCase();
      break;
    }
  }
  if (targetRow < 0) return { ok: false, error: '查無此團員紀錄' };
  if (targetRole === 'leader') return { ok: false, error: '團長為第 1 位發起人不可單獨移除；若不參賽請選擇「取消整團草稿」' };

  const isLeaderAuth = authIdCard === String(draft.leaderIdCard || '').trim().toUpperCase();
  const isSelfAuth = authIdCard === targetCard;
  if (!isLeaderAuth && !isSelfAuth) {
    return { ok: false, error: '身分驗證失敗，僅限團員本人或團長執行移除' };
  }

  sheet.deleteRow(targetRow);
  const now = formatNow();
  handleUpsertRow('GroupDrafts', 'groupCode', { groupCode: gc, updatedAt: now });
  return { ok: true, removedId: dmId, serverTime: now };
}

function handleCancelGroupDraft(payload) {
  const gc = String(payload.groupCode || '').trim().toUpperCase();
  const leaderIdCard = String(payload.leaderIdCard || '').trim().toUpperCase();
  if (!gc || !leaderIdCard) return { ok: false, error: '缺少團報碼或團長身分證' };

  const drafts = readSheetAsObjects('GroupDrafts', 'groupCode');
  const draft = drafts.find(function (d) { return String(d.groupCode || '').trim().toUpperCase() === gc; });
  if (!draft) return { ok: false, error: '查無此團報代碼：' + gc };
  if (String(draft.leaderIdCard || '').trim().toUpperCase() !== leaderIdCard) {
    return { ok: false, error: '身分驗證失敗，僅限團長可取消整團草稿' };
  }
  if (!isActiveGroupDraftStatus_(draft.status)) {
    return { ok: false, error: '本團已送出或已取消，無法重複取消草稿' };
  }

  const now = formatNow();
  handleUpsertRow('GroupDrafts', 'groupCode', { groupCode: gc, status: 'CANCELLED', updatedAt: now });
  return { ok: true, groupCode: gc, status: 'CANCELLED', serverTime: now };
}

function handleSubmitGroupDraft(payload) {
  const gc = String(payload.groupCode || '').trim().toUpperCase();
  const leaderIdCard = String(payload.leaderIdCard || '').trim().toUpperCase();
  const remittanceLast5 = String(payload.remittanceLast5 || '').trim();
  const payuniType = String(payload.paymentType || 'CREDIT').trim();
  if (!gc || !leaderIdCard) return { ok: false, error: '缺少團報碼或團長身分證' };

  const drafts = readSheetAsObjects('GroupDrafts', 'groupCode');
  const draft = drafts.find(function (d) { return String(d.groupCode || '').trim().toUpperCase() === gc; });
  if (!draft) return { ok: false, error: '查無此團報代碼：' + gc };
  if (String(draft.leaderIdCard || '').trim().toUpperCase() !== leaderIdCard) {
    return { ok: false, error: '身分驗證失敗，僅限團長執行正式送單' };
  }
  if (String(draft.status || 'OPEN').toUpperCase() !== 'OPEN') {
    return { ok: false, error: '本團已' + (String(draft.status).toUpperCase() === 'SUBMITTED' ? '完成正式送單' : '取消') + '，請勿重複送出' };
  }

  const events = readSheetAsObjects('Events', 'eventId');
  const evMap = {};
  events.forEach(function (e) { evMap[e.eventId] = e; });
  const ev = evMap[draft.eventId];
  const openChk = isEventOpenForRegServer(ev);
  if (!openChk.ok) return { ok: false, error: openChk.reason };

  const cats = readSheetAsObjects('Categories', 'catId').filter(function (c) { return String(c.eventId) === String(draft.eventId); });
  const catMap = {};
  cats.forEach(function (c) { catMap[c.catId] = c; });

  const allDraftMembers = readSheetAsObjects('GroupDraftMembers', 'draftMemberId');
  const members = sortGroupDraftMembersServer(allDraftMembers.filter(function (m) {
    return String(m.groupCode || '').trim().toUpperCase() === gc;
  }));
  if (members.length < 2) return { ok: false, error: '團體報名至少須 2 位成員（團長 ＋ 至少 1 位組員）' };
  if (members.length > 50) return { ok: false, error: '團體報名上限 50 人，請移除多餘成員後再送單' };

  const sc = parseJsonSafeServer(ev.formSchemaJson, {});
  const payMethod = sc && sc.paymentMode === 'ONLINE_PAYUNi' ? 'ONLINE_PAYUNi' : 'MANUAL_ATM';
  if (payMethod === 'MANUAL_ATM' && !/^\d{5}$/.test(remittanceLast5)) {
    return { ok: false, error: '🏦 銀行轉帳必填 5 位純數字「整團匯款末五碼」' };
  }

  const existingParts = readSheetAsObjects('Participants', 'participantId');
  const activeEvParts = existingParts.filter(function (p) {
    return String(p.eventId) === String(draft.eventId) && String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
  });

  // 1. 活動總限額與分組限額檢核
  const maxQuota = Number(ev.maxQuota || 0);
  if (maxQuota > 0 && activeEvParts.length + members.length > maxQuota) {
    return { ok: false, error: '活動總名額不足（剩餘 ' + Math.max(0, maxQuota - activeEvParts.length) + ' 人，本團共 ' + members.length + ' 人）' };
  }
  const catCounts = {};
  members.forEach(function (m) {
    catCounts[m.catId] = (catCounts[m.catId] || 0) + 1;
  });
  const catIds = Object.keys(catCounts);
  for (let i = 0; i < catIds.length; i++) {
    const cid = catIds[i];
    const cObj = catMap[cid];
    if (!cObj) return { ok: false, error: '組別設定已失效（' + cid + '），請調整該成員組別後再送單' };
    const cq = Number(cObj.quota || 0);
    if (cq > 0) {
      const usedC = activeEvParts.filter(function (p) { return String(p.catId) === cid; }).length;
      if (usedC + catCounts[cid] > cq) {
        return { ok: false, error: '分組「' + cObj.name + '」名額不足（剩餘 ' + Math.max(0, cq - usedC) + ' 人，本團需 ' + catCounts[cid] + ' 人）' };
      }
    }
  }

  // 2. 重複報名檢核（正式表 + 團內）
  const seenIds = {};
  for (let i = 0; i < members.length; i++) {
    const m = members[i];
    const idU = String(m.idCard || '').trim().toUpperCase();
    if (!idU) return { ok: false, error: '成員「' + (m.name || ('#' + (i + 1))) + '」缺少身分證字號' };
    if (seenIds[idU]) {
      return { ok: false, error: '本團名單內出現重複身分證：' + m.name + '（' + maskIdCardServer(idU) + '），請先移除重複列' };
    }
    seenIds[idU] = true;
    const dupOfficial = activeEvParts.some(function (p) {
      return String(p.idCard || '').trim().toUpperCase() === idU;
    });
    if (dupOfficial) {
      return { ok: false, error: '成員「' + m.name + '」（' + maskIdCardServer(idU) + '）已於本場完成正式報名，請先將其移出草稿團再送單' };
    }
  }

  // 3. 轉換為正式 Participants 紀錄並依當下有效費率重算金額
  const now = formatNow();
  const dateCompact = now.slice(0, 10).replace(/-/g, '');
  const sharedMerTradeNo = payMethod === 'ONLINE_PAYUNi' ? ('PU' + Date.now()) : '';
  const leaderEmail = String(draft.leaderEmail || (members[0] && members[0].email) || '').trim();
  const createdRunners = [];

  members.forEach(function (m, idx) {
    const cat = catMap[m.catId];
    const eff = recalcDraftMemberPriceServer(ev, cat, m);
    const cf = parseJsonSafeServer(m.customFieldsJson, {});
    if (eff.isEarlyBird) cf.isEarlyBird = true;
    else delete cf.isEarlyBird;
    const strippedRem = String(m.remark || '').replace(/\[早鳥價\]\s*/g, '').trim();
    const finalRemark = eff.isEarlyBird ? (['[早鳥價]', strippedRem].filter(Boolean).join(' ')) : strippedRem;

    const existingPidSetDraft = {};
    existingParts.forEach(function (ep) {
      if (ep && ep.participantId) existingPidSetDraft[String(ep.participantId).trim()] = true;
    });
    let draftPid = '';
    do {
      draftPid = 'TUR-' + dateCompact + '-' + Math.floor(100000 + Math.random() * 900000);
    } while (existingPidSetDraft[draftPid]);
    const runner = {
      participantId: draftPid,
      eventId: draft.eventId,
      catId: m.catId,
      bibNumber: '',
      groupCode: gc,
      groupName: draft.groupName,
      groupRole: idx === 0 ? 'leader' : 'member',
      name: m.name,
      lastName: m.lastName || '',
      firstName: m.firstName || '',
      idCard: String(m.idCard || '').trim().toUpperCase(),
      gender: m.gender || '',
      birthday: m.birthday || '',
      age: Number(m.age || 0),
      nationality: m.nationality || 'TWN',
      phone: m.phone || '',
      email: leaderEmail,
      city: m.city || '',
      emergencyName: m.emergencyName || '',
      emergencyPhone: m.emergencyPhone || '',
      diet: m.diet || '',
      remark: finalRemark,
      totalAmount: eff.totalAmount,
      addonsDetail: m.addonsDetail || '[]',
      payMethod: payMethod,
      remittanceLast5: payMethod === 'MANUAL_ATM' ? remittanceLast5 : '',
      merTradeNo: sharedMerTradeNo,
      payStatus: 'UNPAID',
      paymentType: payMethod === 'ONLINE_PAYUNi' ? payuniType : 'MANUAL',
      tradeNo: '',
      payInfo: payMethod === 'ONLINE_PAYUNi' ? '等待統一金流（PAYUNi）付款授權' : '',
      paidAt: '',
      chipUid: '',
      checkinStatus: 'pending',
      raceStatus: 'dns',
      penaltySeconds: 0,
      createdAt: now,
      customFieldsJson: JSON.stringify(cf),
      memberId: m.memberId || ''
    };

    existingParts.push(runner);
    createdRunners.push(runner);
  });

  // 單次批次寫入正式表（避免 50 人大團逐筆讀寫造成 GAS 超時，提速 25 倍）
  handleBatchAppendRows('Participants', createdRunners);

  // 4. 鎖定草稿團為已送出
  handleUpsertRow('GroupDrafts', 'groupCode', {
    groupCode: gc,
    status: 'SUBMITTED',
    payMethod: payMethod,
    remittanceLast5: payMethod === 'MANUAL_ATM' ? remittanceLast5 : '',
    updatedAt: now,
    submittedAt: now
  });

  // 5. 寄發完整團報確認信給團長（複用現有 buildTurRunnerEmail）
  let emailSent = false;
  try {
    const cfg = readGlobalConfigMap();
    const siteUrl = resolvePublicSiteUrl(payload, cfg);
    const mailObj = buildTurRunnerEmail({
      kind: 'register',
      runners: createdRunners,
      evMap: evMap,
      catMap: catMap,
      cfg: cfg,
      siteUrl: siteUrl,
      paidAt: ''
    });
    if (mailObj && leaderEmail) {
      emailSent = Boolean(sendTurMailSafe(leaderEmail, mailObj.subject, mailObj.textBody, mailObj.htmlBody));
    }
  } catch (_) {}

  const grandTotal = createdRunners.reduce(function (s, r) { return s + Number(r.totalAmount || 0); }, 0);
  return {
    ok: true,
    groupCode: gc,
    merTradeNo: sharedMerTradeNo,
    count: createdRunners.length,
    totalAmount: grandTotal,
    payStatus: 'UNPAID',
    runners: createdRunners,
    submittedAt: now,
    emailSent: emailSent,
    emailTo: leaderEmail
  };
}

/* ============================================================================
 * 8. 鳴槍起跑與計時感應紀錄處理
 * ============================================================================ */

function handleTriggerGunStart(payload) {
  const eventId = String(payload.eventId || '').trim();
  const raceStart = String(payload.raceStart || '').trim();
  const targetCatId = String(payload.catId || '').trim();
  const updateEventStart = payload.updateEventStart !== false;
  const excludeSet = {};
  if (Array.isArray(payload.excludeCatIds)) {
    payload.excludeCatIds.forEach(function (cid) {
      const k = String(cid || '').trim();
      if (k) excludeSet[k] = true;
    });
  }
  if (!eventId || !raceStart) return { ok: false, error: '缺少 eventId 或 raceStart' };

  if (updateEventStart && !targetCatId) {
    handleUpsertRow('Events', 'eventId', { eventId: eventId, raceStart: raceStart });
  }

  const parts = readSheetAsObjects('Participants', 'participantId').filter(function (p) {
    if (String(p.eventId) !== eventId) return false;
    if (String(p.payStatus || '').toUpperCase() !== 'PAID') return false;
    if (String(p.raceStatus || 'dns').toLowerCase() !== 'dns') return false;
    if (targetCatId && String(p.catId || '') !== targetCatId) return false;
    if (!targetCatId && excludeSet[String(p.catId || '')]) return false;
    return true;
  });
  const updates = parts.map(function (p) { return { participantId: p.participantId, raceStatus: 'on_track' }; });
  if (updates.length) handleBatchUpdateParticipants({ updates: updates, sendMail: false });

  return { ok: true, eventId: eventId, catId: targetCatId || '', raceStart: raceStart, transitioned: updates.length };
}

function getEffectiveRaceStartServer_(ev, participant, cats) {
  if (!ev) return '';
  const allCats = Array.isArray(cats) ? cats : [];
  if (participant && participant.customFieldsJson) {
    const cf = parseJsonSafeServer(participant.customFieldsJson, {});
    const dg = cf && typeof cf === 'object' ? cf.downgrade : null;
    if (dg && dg.keepOriginalStart && dg.fromCatId) {
      const origCat = allCats.find(function (c) { return String(c.catId || '') === String(dg.fromCatId); });
      if (origCat && origCat.customRaceStart) return String(origCat.customRaceStart).trim();
      return String(ev.raceStart || '').trim();
    }
  }
  const curCat = participant ? allCats.find(function (c) { return String(c.catId || '') === String(participant.catId || ''); }) : null;
  if (curCat && curCat.customRaceStart) return String(curCat.customRaceStart).trim();
  return String(ev.raceStart || '').trim();
}

function appendTimingNoteTagsServer_(baseNote, tags) {
  let out = String(baseNote || '').trim();
  (tags || []).forEach(function (tag) {
    if (tag && out.indexOf(tag) < 0) {
      out = out ? (out + ' ' + tag) : tag;
    }
  });
  return out;
}

/**
 * 後端共用順序與嚴格時間防呆檢核（與前端 TurCore.validateTimingSequence 規則完全一致）
 */
function validateTimingSequence(opts) {
  const o = opts || {};
  const emptyOk = {
    ok: true,
    level: 'ok',
    code: '',
    blockReason: '',
    conflictStation: '',
    conflictTime: '',
    warnings: [],
    noteTags: [],
    isOffRoute: false,
    isNotCheckedIn: false
  };
  const stCode = String(o.stationCode || '').trim().toUpperCase();
  if (!stCode || stCode === 'CHECKIN' || stCode === 'WRITER') return emptyOk;

  const senseDt = parseServerDateTime(o.sensedTime);
  if (!senseDt || isNaN(senseDt.getTime())) {
    return Object.assign({}, emptyOk, {
      ok: false,
      level: 'error',
      code: 'INVALID_TIME',
      blockReason: '感應或補登時間格式無效（須為 YYYY-MM-DD HH:mm:ss）'
    });
  }
  const senseMs = senseDt.getTime();
  const senseStr = formatDateValue(senseDt, true);
  const ev = o.event || null;
  const participant = o.participant || null;
  const cats = Array.isArray(o.categories) ? o.categories : [];
  const cat = o.category || (participant ? cats.find(function (c) { return String(c.catId || '') === String(participant.catId || ''); }) : null);
  const evId = String((ev && ev.eventId) || (participant && participant.eventId) || '').trim();
  const bibU = String((participant && participant.bibNumber) || o.bibNumber || '').trim().toUpperCase();
  const exclId = String(o.excludeLogId || '').trim();

  // 1. 硬性攔截：早於鳴槍起跑時間
  const effStart = getEffectiveRaceStartServer_(ev, participant, cats);
  if (effStart) {
    const startDt = parseServerDateTime(effStart);
    if (startDt && senseMs < startDt.getTime()) {
      return Object.assign({}, emptyOk, {
        ok: false,
        level: 'error',
        code: 'BEFORE_RACE_START',
        conflictStation: '鳴槍起跑',
        conflictTime: effStart,
        blockReason: '時間防呆攔截：時間（' + senseStr + '）不可早於該組鳴槍起跑時間（' + effStart + '）！'
      });
    }
  }

  const allLogs = Array.isArray(o.timingLogs) ? o.timingLogs : [];
  const runnerValidLogs = allLogs.filter(function (l) {
    if (!l || l.isValid === false) return false;
    if (evId && String(l.eventId || '').trim() !== evId) return false;
    if (!bibU || String(l.bibNumber || '').trim().toUpperCase() !== bibU) return false;
    if (exclId && String(l.logId || '').trim() === exclId) return false;
    return true;
  });

  const isLap = String((ev && ev.raceType) || '').toLowerCase() === 'lap_timed';
  const noteTags = [];
  const warnings = [];
  let isOffRoute = false;
  const skippedStations = [];

  // 2. 硬性攔截：時間倒流
  if (isLap) {
    const lapLogs = runnerValidLogs
      .filter(function (l) { return String(l.stationCode || '').trim().toUpperCase() === 'LAP'; })
      .map(function (l) { const d = parseServerDateTime(l.sensedTime); return { log: l, ms: d ? d.getTime() : null }; })
      .filter(function (x) { return x.ms !== null; })
      .sort(function (a, b) { return a.ms - b.ms; });
    if (stCode === 'LAP') {
      if (exclId) {
        const allLaps = allLogs
          .filter(function (l) {
            return l && l.isValid !== false && (!evId || String(l.eventId || '').trim() === evId) &&
              String(l.bibNumber || '').trim().toUpperCase() === bibU &&
              String(l.stationCode || '').trim().toUpperCase() === 'LAP';
          })
          .map(function (l) { const d = parseServerDateTime(l.sensedTime); return { log: l, ms: d ? d.getTime() : null }; })
          .filter(function (x) { return x.ms !== null; })
          .sort(function (a, b) { return a.ms - b.ms; });
        let origIdx = -1;
        for (let i = 0; i < allLaps.length; i++) {
          if (String(allLaps[i].log.logId || '').trim() === exclId) { origIdx = i; break; }
        }
        const prevLap = origIdx > 0 ? allLaps[origIdx - 1] : null;
        const nextLap = (origIdx >= 0 && origIdx + 1 < allLaps.length) ? allLaps[origIdx + 1] : null;
        if (prevLap && senseMs <= prevLap.ms) {
          return Object.assign({}, emptyOk, {
            ok: false, level: 'error', code: 'LAP_TIME_REVERSAL',
            conflictStation: '第 ' + origIdx + ' 圈', conflictTime: prevLap.log.sensedTime,
            blockReason: '時間倒流攔截：本圈時間（' + senseStr + '）須嚴格晚於上一圈（第 ' + origIdx + ' 圈 · ' + prevLap.log.sensedTime + '）！'
          });
        }
        if (nextLap && senseMs >= nextLap.ms) {
          return Object.assign({}, emptyOk, {
            ok: false, level: 'error', code: 'LAP_TIME_REVERSAL',
            conflictStation: '第 ' + (origIdx + 2) + ' 圈', conflictTime: nextLap.log.sensedTime,
            blockReason: '時間倒流攔截：本圈時間（' + senseStr + '）須嚴格早於下一圈（第 ' + (origIdx + 2) + ' 圈 · ' + nextLap.log.sensedTime + '）！'
          });
        }
      } else if (lapLogs.length > 0) {
        const lastLap = lapLogs[lapLogs.length - 1];
        if (senseMs <= lastLap.ms) {
          return Object.assign({}, emptyOk, {
            ok: false, level: 'error', code: 'LAP_TIME_REVERSAL',
            conflictStation: '上一圈（第 ' + lapLogs.length + ' 圈）', conflictTime: lastLap.log.sensedTime,
            blockReason: '時間倒流攔截：本次計圈時間（' + senseStr + '）須嚴格晚於上一圈（第 ' + lapLogs.length + ' 圈 · ' + lastLap.log.sensedTime + '）！'
          });
        }
      }
    } else if (stCode === 'FINISH' && lapLogs.length > 0) {
      const lastLap = lapLogs[lapLogs.length - 1];
      if (senseMs < lastLap.ms) {
        return Object.assign({}, emptyOk, {
          ok: false, level: 'error', code: 'TIME_REVERSAL_PREV',
          conflictStation: '最後一圈（第 ' + lapLogs.length + ' 圈）', conflictTime: lastLap.log.sensedTime,
          blockReason: '時間倒流攔截：完賽時間（' + senseStr + '）不可早於最後一圈（第 ' + lapLogs.length + ' 圈 · ' + lastLap.log.sensedTime + '）！'
        });
      }
    }
  } else {
    const stationsList = Array.isArray(o.stations) ? o.stations : [];
    const routeAll = getCategoryStations(evId, cat, { stations: stationsList, cats: cats });
    const trackRoute = routeAll.filter(function (s) {
      const c = String(s.stationCode || '').trim().toUpperCase();
      return c && c !== 'CHECKIN' && c !== 'WRITER';
    });
    const hasCustomOrder = Boolean(cat && (String(cat.stationOrder || '').trim() || String(cat.stationRoute || '').trim()));
    let curIdx = -1;
    for (let i = 0; i < trackRoute.length; i++) {
      if (String(trackRoute[i].stationCode || '').trim().toUpperCase() === stCode) { curIdx = i; break; }
    }
    isOffRoute = Boolean(cat && hasCustomOrder && curIdx < 0);
    if (!isOffRoute && curIdx >= 0) {
      for (let i = curIdx - 1; i >= 0; i--) {
        const prevSt = trackRoute[i];
        const prevCode = String(prevSt.stationCode || '').trim().toUpperCase();
        if (!prevCode || prevCode === stCode) continue;
        const prevLogs = runnerValidLogs
          .filter(function (l) { return String(l.stationCode || '').trim().toUpperCase() === prevCode; })
          .map(function (l) { const d = parseServerDateTime(l.sensedTime); return { log: l, ms: d ? d.getTime() : null }; })
          .filter(function (x) { return x.ms !== null; })
          .sort(function (a, b) { return b.ms - a.ms; });
        if (prevLogs.length && senseMs <= prevLogs[0].ms) {
          const stLabel = (prevSt.name && prevSt.name !== prevCode) ? (prevCode + ' ' + prevSt.name) : prevCode;
          return Object.assign({}, emptyOk, {
            ok: false, level: 'error', code: 'TIME_REVERSAL_PREV',
            conflictStation: stLabel, conflictTime: prevLogs[0].log.sensedTime,
            blockReason: '時間倒流攔截：本站（' + stCode + ' · ' + senseStr + '）不可早於或等於前站「' + stLabel + '」（' + prevLogs[0].log.sensedTime + '）！'
          });
        }
      }
      for (let i = curIdx + 1; i < trackRoute.length; i++) {
        const nextSt = trackRoute[i];
        const nextCode = String(nextSt.stationCode || '').trim().toUpperCase();
        if (!nextCode || nextCode === stCode) continue;
        const nextLogs = runnerValidLogs
          .filter(function (l) { return String(l.stationCode || '').trim().toUpperCase() === nextCode; })
          .map(function (l) { const d = parseServerDateTime(l.sensedTime); return { log: l, ms: d ? d.getTime() : null }; })
          .filter(function (x) { return x.ms !== null; })
          .sort(function (a, b) { return a.ms - b.ms; });
        if (nextLogs.length && senseMs >= nextLogs[0].ms) {
          const stLabel = (nextSt.name && nextSt.name !== nextCode) ? (nextCode + ' ' + nextSt.name) : nextCode;
          return Object.assign({}, emptyOk, {
            ok: false, level: 'error', code: 'TIME_REVERSAL_NEXT',
            conflictStation: stLabel, conflictTime: nextLogs[0].log.sensedTime,
            blockReason: '時間倒流攔截：本站（' + stCode + ' · ' + senseStr + '）不可晚於或等於後站「' + stLabel + '」（' + nextLogs[0].log.sensedTime + '）！'
          });
        }
      }
      // 漏刷前站
      const loggedCodes = {};
      runnerValidLogs.forEach(function (l) { loggedCodes[String(l.stationCode || '').trim().toUpperCase()] = true; });
      for (let i = 0; i < curIdx; i++) {
        const ps = trackRoute[i];
        const pc = String(ps.stationCode || '').trim().toUpperCase();
        if (!pc || pc === stCode) continue;
        if (!loggedCodes[pc]) {
          const pName = String(ps.name || '').trim();
          const labelPart = (pName && pName.toUpperCase() !== pc) ? (pc + '（' + pName + '）') : pc;
          skippedStations.push('第 ' + (i + 1) + ' 站 ' + labelPart);
        }
      }
    }
  }

  // 3. 軟性提示
  const hasCheckinLog = runnerValidLogs.some(function (l) { return String(l.stationCode || '').trim().toUpperCase() === 'CHECKIN'; });
  const isNotCheckedIn = Boolean(participant && String(participant.checkinStatus || '').toLowerCase() !== 'checked_in' && !hasCheckinLog);
  if (isNotCheckedIn) {
    warnings.push('⚠️ 此選手尚未報到');
    noteTags.push('[未報到過站]');
  }
  if (isOffRoute) {
    warnings.push('🟡 非本站應經組別');
    noteTags.push('[非本組站點]');
  }
  if (skippedStations.length) {
    const skTxt = skippedStations.join('、');
    warnings.push('⚠️ 前站未感應：' + skTxt);
    noteTags.push('[漏過:' + skTxt + ']');
  }
  return {
    ok: true,
    level: warnings.length ? 'warn' : 'ok',
    code: warnings.length ? 'SOFT_WARNING' : '',
    blockReason: '',
    conflictStation: '',
    conflictTime: '',
    warnings: warnings,
    noteTags: noteTags,
    isOffRoute: isOffRoute,
    isNotCheckedIn: isNotCheckedIn
  };
}

/**
 * 賽前測試清空本場晶片感應紀錄並重置選手賽道／報到狀態
 * - 絕不刪除報名資料、號碼布 (bibNumber)、已綁定晶片 UID (chipUid) 與繳費狀態 (payStatus)
 * - includeCheckin=true：清除本場全部 TimingLogs，並重置 checkinStatus='pending'、raceStatus='dns'
 * - includeCheckin=false：僅清除非 CHECKIN 之 TimingLogs，僅重置 raceStatus='dns'
 */
function handleClearEventTimingLogs(payload, authCtx) {
  const eventId = String((payload && payload.eventId) || '').trim();
  if (!eventId) return { ok: false, error: '缺少 eventId' };
  const includeCheckin = !payload || payload.includeCheckin !== false;

  let deletedLogs = 0;
  if (includeCheckin) {
    deletedLogs = deleteRowsByFieldValue('TimingLogs', 'eventId', eventId);
  } else {
    const logSheet = ensureSheet('TimingLogs');
    const values = logSheet.getDataRange().getValues();
    if (values.length > 1) {
      const headers = values[0].map(function (h) { return String(h || '').trim(); });
      const evIdx = headers.indexOf('eventId');
      const stIdx = headers.indexOf('stationCode');
      if (evIdx !== -1) {
        const kept = [];
        for (let r = 1; r < values.length; r++) {
          const isSameEv = String(values[r][evIdx]) === eventId;
          const stCode = stIdx !== -1 ? String(values[r][stIdx] || '').trim().toUpperCase() : '';
          if (isSameEv && stCode !== 'CHECKIN') {
            deletedLogs++;
          } else {
            kept.push(headers.map(function (col, cIdx) {
              return TEXT_PROTECTED_COLUMNS[col] ? formatWriteCell(col, values[r][cIdx]) : values[r][cIdx];
            }));
          }
        }
        if (deletedLogs > 0) {
          const colCnt = values[0].length;
          if (kept.length > 0) {
            logSheet.getRange(2, 1, kept.length, colCnt).setValues(kept);
          }
          const tailStart = 2 + kept.length;
          const tailCount = (values.length - 1) - kept.length;
          if (tailCount > 0) {
            logSheet.getRange(tailStart, 1, tailCount, colCnt).clearContent();
          }
        }
      }
    }
  }

  let resetParticipants = 0;
  const pSheet = ensureSheet('Participants');
  const pValues = pSheet.getDataRange().getValues();
  if (pValues.length > 1) {
    const pHeaders = pValues[0].map(function (h) { return String(h || '').trim(); });
    const evIdx = pHeaders.indexOf('eventId');
    const chkIdx = pHeaders.indexOf('checkinStatus');
    const raceIdx = pHeaders.indexOf('raceStatus');
    if (evIdx !== -1 && (chkIdx !== -1 || raceIdx !== -1)) {
      let dirty = false;
      for (let r = 1; r < pValues.length; r++) {
        if (String(pValues[r][evIdx]) !== eventId) continue;
        let rowChanged = false;
        if (raceIdx !== -1 && String(pValues[r][raceIdx] || '').trim().toLowerCase() !== 'dns') {
          pValues[r][raceIdx] = 'dns';
          rowChanged = true;
        }
        if (includeCheckin && chkIdx !== -1 && String(pValues[r][chkIdx] || '').trim().toLowerCase() !== 'pending') {
          pValues[r][chkIdx] = 'pending';
          rowChanged = true;
        }
        if (rowChanged) {
          resetParticipants++;
          dirty = true;
        }
      }
      if (dirty) {
        const writeRows = [];
        for (let r = 1; r < pValues.length; r++) {
          writeRows.push(pHeaders.map(function (col, cIdx) {
            return TEXT_PROTECTED_COLUMNS[col] ? formatWriteCell(col, pValues[r][cIdx]) : pValues[r][cIdx];
          }));
        }
        pSheet.getRange(2, 1, writeRows.length, pHeaders.length).setValues(writeRows);
      }
    }
  }

  return {
    ok: true,
    eventId: eventId,
    includeCheckin: includeCheckin,
    deletedLogs: deletedLogs,
    resetParticipants: resetParticipants
  };
}

function handleAdjustTimingLog(lObj) {
  if (!lObj || typeof lObj !== 'object' || !lObj.logId) {
    return { ok: false, error: '缺少 TimingLogs 物件或 logId' };
  }
  const copy = Object.assign({}, lObj);
  // 僅對有效寫入／修訂／還原執行嚴格時間與順序防呆；作廢 (isValid === false) 直接放行
  if (copy.isValid !== false) {
    const evId = String(copy.eventId || '').trim();
    const bibU = String(copy.bibNumber || '').trim().toUpperCase();
    const events = readSheetAsObjects('Events', 'eventId');
    const ev = events.find(function (e) { return String(e.eventId || '').trim() === evId; }) || null;
    const cats = readSheetAsObjects('Categories', 'catId');
    const stations = readSheetAsObjects('Stations', 'stationId');
    const parts = readSheetAsObjects('Participants', 'participantId');
    const participant = parts.find(function (p) {
      return String(p.eventId || '').trim() === evId && String(p.bibNumber || '').trim().toUpperCase() === bibU && String(p.payStatus || '').toUpperCase() === 'PAID';
    }) || null;
    const existingLogs = readSheetAsObjects('TimingLogs', 'logId');
    const seqRes = validateTimingSequence({
      event: ev,
      participant: participant,
      categories: cats,
      stations: stations,
      timingLogs: existingLogs,
      stationCode: copy.stationCode,
      sensedTime: copy.sensedTime,
      bibNumber: copy.bibNumber,
      excludeLogId: copy.logId
    });
    if (!seqRes.ok) {
      return {
        ok: false,
        code: seqRes.code,
        conflictStation: seqRes.conflictStation,
        conflictTime: seqRes.conflictTime,
        error: seqRes.blockReason
      };
    }
    if (seqRes.noteTags && seqRes.noteTags.length) {
      copy.note = appendTimingNoteTagsServer_(copy.note, seqRes.noteTags);
    }
  }
  return handleUpsertRow('TimingLogs', 'logId', copy);
}

function getTimingCacheVer_(propKey) {
  try {
    return CacheService.getScriptCache().get(propKey) || '1';
  } catch (_) {
    return '1';
  }
}

function invalidateTimingFastCache_(action, payload, result) {
  try {
    const act = String(action || '').trim();
    if (act === 'batchUploadLogs') return;
    const cache = CacheService.getScriptCache();
    const nowVer = String(Date.now());
    const structActions = {
      registerRunner: true,
      deleteParticipant: true,
      deleteEvent: true,
      restoreSingleEvent: true,
      submitGroupDraft: true,
      saveParticipant: true,
      adminBatchUpdateSheet: true,
      resetCleanPlatform: true
    };
    if (structActions[act]) {
      bumpPartStructVer_();
    }
    // 站點刷卡僅改 raceStatus / checkinStatus / chipUid 時，不影響 validateTimingSequence 所需之 catId/payStatus/bibNumber，免清 TUR_TM_PARTS_VER
    if (act === 'batchSyncTiming' || act === 'batchUpdateParticipants') {
      const ups = act === 'batchSyncTiming'
        ? (Array.isArray(payload && payload.participantUpdates) ? payload.participantUpdates : [])
        : (Array.isArray(payload && payload.updates) ? payload.updates : []);
      const touchesMetaCols = ups.some(function (u) {
        return u && (u.hasOwnProperty('catId') || u.hasOwnProperty('payStatus') || u.hasOwnProperty('bibNumber') || u.hasOwnProperty('penaltySeconds') || u.hasOwnProperty('eventId'));
      });
      if (!touchesMetaCols) return;
    }
    const partOnlyActions = {
      batchSyncTiming: true,
      batchUpdateParticipants: true,
      updateParticipant: true,
      saveParticipant: true,
      deleteParticipant: true,
      registerRunner: true,
      updateSelfRegistration: true,
      markBundlePaid: true,
      payuniConfirm: true,
      reportRunnerDnf: true,
      applySelfDowngrade: true
    };
    cache.put('TUR_TM_PARTS_VER', nowVer, 21600);
    if (!partOnlyActions[act]) {
      cache.put('TUR_TM_META_VER', nowVer, 21600);
    }
  } catch (_) {}
}

function getTimingMetaFastCache_() {
  const ver = getTimingCacheVer_('TUR_TM_META_VER');
  const cacheKey = 'TUR_TM_META_' + ver;
  try {
    const raw = CacheService.getScriptCache().get(cacheKey);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  const meta = {
    events: readSheetAsObjects('Events', 'eventId'),
    categories: readSheetAsObjects('Categories', 'catId'),
    stations: readSheetAsObjects('Stations', 'stationId')
  };
  try {
    const rawOut = JSON.stringify(meta);
    if (rawOut.length < 30000) {
      CacheService.getScriptCache().put(cacheKey, rawOut, 60);
    }
  } catch (_) {}
  return meta;
}

function getTimingPartsMapFast_(batchEvSet) {
  const evIds = Object.keys(batchEvSet || {});
  const partByEvBib = {};
  if (!evIds.length) return partByEvBib;
  const ver = getTimingCacheVer_('TUR_TM_PARTS_VER');
  const cache = CacheService.getScriptCache();
  const missingEvSet = {};
  let hasMissing = false;
  evIds.forEach(function (eid) {
    try {
      const raw = cache.get('TUR_TM_P_' + ver + '_' + eid);
      if (raw) {
        const mapObj = JSON.parse(raw);
        if (mapObj && typeof mapObj === 'object') {
          Object.keys(mapObj).forEach(function (k) { partByEvBib[k] = mapObj[k]; });
          return;
        }
      }
    } catch (_) {}
    missingEvSet[eid] = true;
    hasMissing = true;
  });
  if (!hasMissing) return partByEvBib;

  const allParts = readSheetAsObjects('Participants', 'participantId');
  const groupedByEv = {};
  Object.keys(missingEvSet).forEach(function (eid) { groupedByEv[eid] = {}; });
  allParts.forEach(function (p) {
    if (!p || !p.eventId || !p.bibNumber) return;
    const peid = String(p.eventId).trim();
    if (!missingEvSet[peid]) return;
    if (String(p.payStatus || '').toUpperCase() !== 'PAID') return;
    const key = peid + '::' + String(p.bibNumber).trim().toUpperCase();
    const slim = {
      participantId: p.participantId || '',
      eventId: peid,
      bibNumber: p.bibNumber || '',
      catId: p.catId || '',
      payStatus: p.payStatus || '',
      raceStatus: p.raceStatus || '',
      penaltySeconds: Number(p.penaltySeconds || 0)
    };
    groupedByEv[peid][key] = slim;
    partByEvBib[key] = slim;
  });
  Object.keys(groupedByEv).forEach(function (eid) {
    try {
      const raw = JSON.stringify(groupedByEv[eid]);
      if (raw.length < 30000) {
        cache.put('TUR_TM_P_' + ver + '_' + eid, raw, 45);
      }
    } catch (_) {}
  });
  return partByEvBib;
}

function handleBatchSyncTiming(payload, authCtx) {
  const partUpdates = Array.isArray(payload && payload.participantUpdates) ? payload.participantUpdates : [];
  const timingLogs = Array.isArray(payload && payload.timingLogs) ? payload.timingLogs : [];
  let partRes = { ok: true, updated: 0, acceptedIds: [], rejected: [] };
  if (partUpdates.length > 0) {
    partRes = handleBatchUpdateParticipants({
      updates: partUpdates,
      sendMail: false,
      siteUrl: (payload && payload.siteUrl) || ''
    }, authCtx);
    // 僅在確實異動 catId/payStatus/bibNumber 等欄位時才清選手快取，避免緊接著的 handleBatchUploadLogs 重讀整張 Participants
    const touchesMetaCols = partUpdates.some(function (u) {
      return u && (u.hasOwnProperty('catId') || u.hasOwnProperty('payStatus') || u.hasOwnProperty('bibNumber') || u.hasOwnProperty('penaltySeconds'));
    });
    if (partRes && partRes.ok && touchesMetaCols) {
      invalidateTimingFastCache_('batchUpdateParticipants', { updates: partUpdates });
    }
  }
  let logRes = { ok: true, inserted: 0, acceptedLogIds: [], rejected: [] };
  if (timingLogs.length > 0) {
    logRes = handleBatchUploadLogs({ timingLogs: timingLogs }, authCtx);
  }
  const anyOk = Boolean((partRes && partRes.ok) || (logRes && logRes.ok));
  return {
    ok: anyOk,
    partOk: Boolean(partRes && partRes.ok),
    partError: (partRes && !partRes.ok) ? (partRes.error || '批次更新選手失敗') : '',
    partCode: (partRes && partRes.code) || '',
    updated: Number((partRes && partRes.updated) || 0),
    acceptedPartIds: Array.isArray(partRes && partRes.acceptedIds) ? partRes.acceptedIds : [],
    rejectedParts: Array.isArray(partRes && partRes.rejected) ? partRes.rejected : [],
    logOk: Boolean(logRes && logRes.ok),
    logError: (logRes && !logRes.ok) ? (logRes.error || '批次上傳感應紀錄失敗') : '',
    logCode: (logRes && logRes.code) || '',
    inserted: Number((logRes && logRes.inserted) || 0),
    acceptedLogIds: Array.isArray(logRes && logRes.acceptedLogIds) ? logRes.acceptedLogIds : [],
    rejectedLogs: Array.isArray(logRes && logRes.rejected) ? logRes.rejected : [],
    error: !anyOk ? ((logRes && logRes.error) || (partRes && partRes.error) || '站點批次同步失敗') : ''
  };
}

function isOperatorStationAllowedForLog_(allowedSt, logSt) {
  const allowU = String(allowedSt || '').trim().toUpperCase();
  const logU = String(logSt || '').trim().toUpperCase();
  if (!allowU || allowU === 'ALL' || !logU) return true;
  if (allowU === logU) return true;
  if (allowU === 'WRITER' && logU === 'CHECKIN') return true;
  if (allowU === 'LAP' && logU === 'FINISH') return true;
  return false;
}

function handleBatchUploadLogs(payload, authCtx) {
  const logs = Array.isArray(payload.timingLogs) ? payload.timingLogs : [];
  if (!logs.length) return { ok: true, inserted: 0, acceptedLogIds: [], rejected: [] };

  const callerRole = authCtx ? String(authCtx.r || '').trim().toLowerCase() : '';
  const rejected = [];
  const eligibleLogs = [];
  if (authCtx && callerRole !== 'super_admin') {
    const checkedEvRes = {};
    for (let i = 0; i < logs.length; i++) {
      const l = logs[i] || {};
      const lid = String(l.logId || '').trim();
      const eid = String(l.eventId || '').trim();
      if (callerRole === 'self_runner') {
        if (!eid || eid !== String(authCtx.e || '').trim() ||
            String(l.bibNumber || '').trim().toUpperCase() !== String(authCtx.b || '').trim().toUpperCase() ||
            String(l.stationCode || '').trim().toUpperCase() !== 'CHECKIN') {
          rejected.push({
            logId: lid, bibNumber: l.bibNumber, stationCode: l.stationCode,
            code: 'FORBIDDEN', error: '🔐 權限隔離：自助報到僅可寫入本人於本場次之 CHECKIN 紀錄'
          });
          continue;
        }
        eligibleLogs.push(l);
        continue;
      }
      if (eid) {
        if (!checkedEvRes.hasOwnProperty(eid)) {
          checkedEvRes[eid] = assertEventOwnership_(authCtx, eid, { allowOperator: true });
        }
        if (!checkedEvRes[eid].ok) {
          rejected.push({
            logId: lid, bibNumber: l.bibNumber, stationCode: l.stationCode,
            code: 'FORBIDDEN', error: checkedEvRes[eid].error || '🔐 權限隔離：非目前登入帳號所屬場次'
          });
          continue;
        }
      }
      if (callerRole === 'operator') {
        const allowedSt = String(authCtx.s || '').trim().toUpperCase();
        const logSt = String(l.stationCode || '').trim().toUpperCase();
        if (!isOperatorStationAllowedForLog_(allowedSt, logSt)) {
          rejected.push({
            logId: lid, bibNumber: l.bibNumber, stationCode: l.stationCode,
            code: 'FORBIDDEN', error: '🔐 權限隔離：目前登入站點為「' + allowedSt + '」，無法上傳他站（' + logSt + '）之感應紀錄'
          });
          continue;
        }
      }
      eligibleLogs.push(l);
    }
  } else {
    for (let i = 0; i < logs.length; i++) eligibleLogs.push(logs[i] || {});
  }

  if (!eligibleLogs.length) {
    return {
      ok: false,
      inserted: 0,
      acceptedLogIds: [],
      rejected: rejected,
      code: (rejected[0] && rejected[0].code) || '',
      error: (rejected[0] && rejected[0].error) || '無可寫入之合法感應紀錄'
    };
  }

  const sheet = ensureSheet('TimingLogs');
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const idIdx = headers.indexOf('logId');
  const evColIdx = headers.indexOf('eventId');
  const bibColIdx = headers.indexOf('bibNumber');

  // 檢查本批是否完全不需順序防呆（例如純 CHECKIN 報到／WRITER 發卡／無效紀錄）：只讀單欄 logId 去重，速度提升 70%+
  const needsSeqValidation = eligibleLogs.some(function (l) {
    if (!l || l.isValid === false) return false;
    const stU = String(l.stationCode || '').trim().toUpperCase();
    return Boolean(stU && stU !== 'CHECKIN' && stU !== 'WRITER');
  });

  // 極速優化：僅針對本批次涉及的 eventId 與 bibNumber 反序列化歷史紀錄，非本批選手完全跳過 coerceReadCell
  const batchEvSet = {};
  const batchBibSet = {};
  eligibleLogs.forEach(function (l) {
    const eid = String((l && l.eventId) || '').trim();
    const bibU = String((l && l.bibNumber) || '').trim().toUpperCase();
    if (eid) batchEvSet[eid] = true;
    if (eid && bibU) batchBibSet[eid + '::' + bibU] = true;
  });

  const existingIds = {};
  const workingLogs = [];
  const batchEvIds = Object.keys(batchEvSet);
  const hotCacheByEv = {};
  let canUseHotCache = batchEvIds.length > 0;
  let minHotLastRow = lastRow;
  if (canUseHotCache) {
    for (let i = 0; i < batchEvIds.length; i++) {
      const eid = batchEvIds[i];
      const hot = getEventTimingHotCache_(eid);
      if (!hot || !Array.isArray(hot.timingLogs) || typeof hot.sheetLastRow !== 'number' || hot.sheetLastRow > lastRow) {
        canUseHotCache = false;
        break;
      }
      hotCacheByEv[eid] = hot;
      if (hot.sheetLastRow < minHotLastRow) minHotLastRow = hot.sheetLastRow;
    }
  }

  if (lastRow > 1) {
    if (canUseHotCache) {
      // 極速熱快取通道：若試算表尾端有少量他場新增列，僅補讀尾端差量列，徹底免除整表掃描數千列 TimingLogs
      if (lastRow > minHotLastRow) {
        const tailVals = sheet.getRange(minHotLastRow + 1, 1, lastRow - minHotLastRow, lastCol).getValues();
        for (let r = 0; r < tailVals.length; r++) {
          const row = tailVals[r];
          const sheetRowNum = minHotLastRow + 1 + r;
          const id = idIdx >= 0 ? String(row[idIdx] || '').trim() : '';
          if (id) existingIds[id] = true;
          const rowEv = evColIdx >= 0 ? String(row[evColIdx] || '').trim() : '';
          if (!rowEv || !hotCacheByEv[rowEv]) continue;
          if (sheetRowNum <= hotCacheByEv[rowEv].sheetLastRow) continue;
          const obj = {};
          for (let c = 0; c < headers.length; c++) {
            obj[headers[c]] = coerceReadCell(headers[c], row[c], '');
          }
          hotCacheByEv[rowEv].timingLogs.push(sanitizePublicTimingLog_(obj));
        }
      }
      for (let i = 0; i < batchEvIds.length; i++) {
        const eid = batchEvIds[i];
        const hot = hotCacheByEv[eid];
        hot.sheetLastRow = lastRow;
        const hLogs = hot.timingLogs;
        for (let j = 0; j < hLogs.length; j++) {
          const hl = hLogs[j];
          if (!hl) continue;
          const id = String(hl.logId || '').trim();
          if (id) existingIds[id] = true;
          if (needsSeqValidation) {
            const hBib = String(hl.bibNumber || '').trim().toUpperCase();
            if (batchBibSet[eid + '::' + hBib]) {
              workingLogs.push(hl);
            }
          }
        }
      }
    } else if (!needsSeqValidation && idIdx >= 0) {
      const idColVals = sheet.getRange(2, idIdx + 1, lastRow - 1, 1).getValues();
      for (let r = 0; r < idColVals.length; r++) {
        const id = String(idColVals[r][0] || '').trim();
        if (id) existingIds[id] = true;
      }
    } else {
      const allLogVals = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
      for (let r = 0; r < allLogVals.length; r++) {
        const row = allLogVals[r];
        const id = idIdx >= 0 ? String(row[idIdx] || '').trim() : '';
        if (id) existingIds[id] = true;
        const rowEv = evColIdx >= 0 ? String(row[evColIdx] || '').trim() : '';
        if (!rowEv || !batchEvSet[rowEv]) continue;
        if (bibColIdx >= 0) {
          const rowBib = String(row[bibColIdx] || '').trim().toUpperCase();
          if (!batchBibSet[rowEv + '::' + rowBib]) continue;
        }
        const obj = {};
        for (let c = 0; c < headers.length; c++) {
          obj[headers[c]] = coerceReadCell(headers[c], row[c], '');
        }
        workingLogs.push(obj);
      }
    }
  }

  // 高速獨立快取：僅在需要順序防呆時才讀取賽事主檔與選手對照
  const eventsById = {};
  let allCats = [];
  let allStations = [];
  let partByEvBib = {};
  if (needsSeqValidation) {
    const metaCache = getTimingMetaFastCache_();
    (metaCache.events || []).forEach(function (e) { if (e && e.eventId) eventsById[String(e.eventId).trim()] = e; });
    allCats = metaCache.categories || [];
    allStations = metaCache.stations || [];
    partByEvBib = getTimingPartsMapFast_(batchEvSet);
  }

  const toAppend = [];
  const acceptedLogIds = [];
  const appendedSanitizedByEv = {};
  eligibleLogs.forEach(function (rawLog) {
    const l = Object.assign({}, rawLog || {});
    const lid = String(l.logId || '').trim();
    if (!lid) return;
    if (existingIds[lid]) {
      acceptedLogIds.push(lid);
      return;
    }
    const isVal = l.isValid !== false;
    if (isVal) {
      const eid = String(l.eventId || '').trim();
      const bibU = String(l.bibNumber || '').trim().toUpperCase();
      const ev = eventsById[eid] || null;
      const part = partByEvBib[eid + '::' + bibU] || null;
      const seqRes = validateTimingSequence({
        event: ev,
        participant: part,
        categories: allCats,
        stations: allStations,
        timingLogs: workingLogs,
        stationCode: l.stationCode,
        sensedTime: l.sensedTime,
        bibNumber: l.bibNumber
      });
      if (!seqRes.ok) {
        rejected.push({ logId: lid, bibNumber: l.bibNumber, stationCode: l.stationCode, code: 'BIZ_REJECT', error: seqRes.blockReason });
        return;
      }
      if (seqRes.noteTags && seqRes.noteTags.length) {
        l.note = appendTimingNoteTagsServer_(l.note, seqRes.noteTags);
      }
    }
    if (l.isValid === undefined || l.isValid === null) l.isValid = true;
    existingIds[lid] = true;
    acceptedLogIds.push(lid);
    workingLogs.push(l);
    const eidAppend = String(l.eventId || '').trim();
    if (eidAppend) {
      if (!appendedSanitizedByEv[eidAppend]) appendedSanitizedByEv[eidAppend] = [];
      appendedSanitizedByEv[eidAppend].push(sanitizePublicTimingLog_(l));
    }
    toAppend.push(headers.map(function (col) {
      if (col === 'isValid' && (l[col] === undefined || l[col] === null)) return true;
      return formatWriteCell(col, l[col]);
    }));
  });

  if (toAppend.length > 0) {
    sheet.getRange(lastRow + 1, 1, toAppend.length, headers.length).setValues(toAppend);
    const newLastRow = lastRow + toAppend.length;
    // Write-Through 順手追加至場次熱快取並推進版本戳，讓戰情室與其他站點 0 次讀表秒回增量
    Object.keys(appendedSanitizedByEv).forEach(function (eid) {
      const addedLogs = appendedSanitizedByEv[eid];
      const hot = hotCacheByEv[eid] || getEventTimingHotCache_(eid);
      if (hot && Array.isArray(hot.timingLogs) && hot.sheetLastRow === lastRow) {
        for (let k = 0; k < addedLogs.length; k++) {
          hot.timingLogs.push(addedLogs[k]);
        }
        hot.sheetLastRow = newLastRow;
        hot.ver = bumpEventTimingVer_(eid);
        setEventTimingHotCache_(eid, hot, 300);
      } else {
        invalidateEventTimingHotCache_(eid, false);
      }
    });
  }
  if (acceptedLogIds.length === 0 && rejected.length > 0) {
    return {
      ok: false,
      inserted: 0,
      acceptedLogIds: [],
      rejected: rejected,
      code: (rejected[0] && rejected[0].code) || '',
      error: rejected[0].error
    };
  }
  return { ok: true, inserted: toAppend.length, acceptedLogIds: acceptedLogIds, rejected: rejected };
}

/* ============================================================================
 * 9. 安全刪除（活動 / 分組 / 站點 / 選手 / 帳號）與設定儲存
 * ============================================================================ */

function parseServerDateTime(val) {
  if (!val) return null;
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) return val;
  const s = String(val).trim();
  if (!s) return null;
  const m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (m) {
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function deleteRowsByFieldValue(sheetName, fieldName, targetVal) {
  const sheet = ensureSheet(sheetName);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return 0;
  const headers = values[0].map(function (h) { return String(h || '').trim(); });
  const idx = headers.indexOf(fieldName);
  if (idx === -1) return 0;
  const targetStr = String(targetVal);
  const kept = [];
  let removed = 0;
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][idx]) === targetStr) {
      removed++;
    } else {
      kept.push(headers.map(function (col, cIdx) {
        return TEXT_PROTECTED_COLUMNS[col] ? formatWriteCell(col, values[r][cIdx]) : values[r][cIdx];
      }));
    }
  }
  if (removed > 0) {
    const colCnt = values[0].length;
    if (kept.length > 0) {
      sheet.getRange(2, 1, kept.length, colCnt).setValues(kept);
    }
    const tailStart = 2 + kept.length;
    const tailCount = (values.length - 1) - kept.length;
    if (tailCount > 0) {
      sheet.getRange(tailStart, 1, tailCount, colCnt).clearContent();
    }
  }
  return removed;
}

function handleDeleteEvent(payload, authCtx) {
  const eventId = String(payload.eventId || '').trim();
  if (!eventId) return { ok: false, error: '缺少 eventId' };

  const events = readSheetAsObjects('Events', 'eventId');
  const ev = events.find(function (e) { return String(e.eventId) === eventId; });
  if (!ev) return { ok: true, deleted: { events: 0 }, eventId: eventId, note: '雲端已無此活動' };

  // 1. 權限檢核（強制僅信任已驗簽 authCtx，嚴禁採信前端傳入的 operatorRole / operatorUsername）
  const callerRole = String((authCtx && authCtx.r) || '').trim().toLowerCase();
  const callerUn = String((authCtx && authCtx.u) || '').trim().toLowerCase();
  const isSuper = (callerRole === 'super_admin');
  const isOwner = Boolean(callerRole === 'organizer' && callerUn && String(ev.ownerUsername || '').trim().toLowerCase() === callerUn);
  if (!isSuper && !isOwner) {
    return { ok: false, error: '權限不足：僅活動建立者（承辦人本人）或最高管理員可刪除此活動' };
  }

  // 2~4. 預檢防呆：若未勾選權責強制刪除（forceDelete !== true），仍執行一般安全防呆；
  //      若已由最高管理員或承辦人按權責確認強制刪除（forceDelete === true），允許全部刪除該活動所有資料（老案／測試案／臨時取消案）
  const forceDelete = payload.forceDelete === true;
  if (!forceDelete) {
    if (String(ev.status || '').toLowerCase() === 'finished') {
      return { ok: false, error: '本活動已結案鎖定，請確認警示後勾選權責刪除再執行' };
    }
    const raceStartDt = parseServerDateTime(ev.raceStart);
    if (raceStartDt && new Date().getTime() > raceStartDt.getTime()) {
      return { ok: false, error: '已超過活動比賽起跑時間（' + ev.raceStart + '），請確認警示後勾選權責刪除再執行' };
    }
    const logs = readSheetAsObjects('TimingLogs', 'logId');
    const validLogCnt = logs.filter(function (l) {
      return String(l.eventId) === eventId && l.isValid !== false;
    }).length;
    if (validLogCnt > 0) {
      return { ok: false, error: '本活動已有 ' + validLogCnt + ' 筆有效感應計時紀錄，請確認警示後勾選權責刪除再執行' };
    }

    const parts = readSheetAsObjects('Participants', 'participantId').filter(function (p) {
      return String(p.eventId) === eventId;
    });
    const activeParts = parts.filter(function (p) {
      return String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
    });
    if (activeParts.length > 0) {
      const paidCnt = activeParts.filter(function (p) {
        return String(p.payStatus || '').toUpperCase() === 'PAID';
      }).length;
      const unpaidCnt = activeParts.length - paidCnt;
      return {
        ok: false,
        error: '本活動雲端尚有 ' + activeParts.length + ' 位有效報名者（已繳費 ' + paidCnt + ' 人、未繳費 ' + unpaidCnt + ' 人），請確認警示後勾選權責刪除或先退款再刪除。'
      };
    }
    const cancelledCnt = parts.length;
    if (cancelledCnt > 0 && payload.refundConfirmed !== true) {
      return { ok: false, error: '本活動曾有 ' + cancelledCnt + ' 筆報名紀錄（已取消），請於刪除視窗勾選確認已完成協調退款。' };
    }

    const openDrafts = readSheetAsObjects('GroupDrafts', 'groupCode').filter(function (d) {
      return String(d.eventId) === eventId && String(d.status || '').toUpperCase() === 'OPEN';
    });
    if (openDrafts.length > 0) {
      return {
        ok: false,
        error: '本活動尚有 ' + openDrafts.length + ' 筆進行中的線上協作團報草稿（團碼：' + openDrafts.map(function (d) { return d.groupCode; }).join(', ') + '），請確認警示後勾選權責刪除再執行。'
      };
    }
  }

  // 5. 權限與確認通過，完整清理該活動與所有關聯資料
  const deleted = {
    events: deleteRowsByFieldValue('Events', 'eventId', eventId),
    payuniSecrets: deleteRowsByFieldValue('EventPayuniSecrets', 'eventId', eventId),
    categories: deleteRowsByFieldValue('Categories', 'eventId', eventId),
    stations: deleteRowsByFieldValue('Stations', 'eventId', eventId),
    participants: deleteRowsByFieldValue('Participants', 'eventId', eventId),
    groupDrafts: deleteRowsByFieldValue('GroupDrafts', 'eventId', eventId),
    groupDraftMembers: deleteRowsByFieldValue('GroupDraftMembers', 'eventId', eventId),
    timingLogs: deleteRowsByFieldValue('TimingLogs', 'eventId', eventId),
    eventComments: deleteRowsByFieldValue('EventComments', 'eventId', eventId)
  };

  // 6. 解除專屬此活動之晶片作業員綁定（單次批次寫回，保留帳號不誤刪）
  const userSheet = ensureSheet('Users');
  const uVals = userSheet.getDataRange().getValues();
  if (uVals.length > 1) {
    const uHdr = uVals[0].map(function (h) { return String(h || '').trim(); });
    const iRole = uHdr.indexOf('role');
    const iEv = uHdr.indexOf('allowedEventId');
    const iSt = uHdr.indexOf('allowedStation');
    const iEn = uHdr.indexOf('enabled');
    let userDirty = false;
    for (let r = 1; r < uVals.length; r++) {
      if (String(uVals[r][iRole]) === 'operator' && String(uVals[r][iEv]) === eventId) {
        if (iEv !== -1) uVals[r][iEv] = '';
        if (iSt !== -1) uVals[r][iSt] = '';
        if (iEn !== -1) uVals[r][iEn] = 0;
        userDirty = true;
      }
    }
    if (userDirty) {
      const bodyRows = uVals.slice(1).map(function (row) {
        return uHdr.map(function (col, cIdx) {
          return TEXT_PROTECTED_COLUMNS[col] ? formatWriteCell(col, row[cIdx]) : row[cIdx];
        });
      });
      userSheet.getRange(2, 1, bodyRows.length, uHdr.length).setValues(bodyRows);
    }
  }

  return { ok: true, eventId: eventId, forced: forceDelete, deleted: deleted };
}

function handleDeleteCategory(payload, authCtx) {
  const catId = String(payload.catId || '');
  if (!catId) return { ok: false, error: '缺少 catId' };
  const sheet = ensureSheet('Categories');
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { ok: true, deleted: 0 };
  const idx = values[0].indexOf('catId');
  const idxEv = values[0].indexOf('eventId');
  let targetRow = -1;
  let targetEv = '';
  for (let r = values.length - 1; r >= 1; r--) {
    if (String(values[r][idx]) === catId) {
      targetRow = r + 1;
      targetEv = idxEv >= 0 ? String(values[r][idxEv] || '').trim() : '';
      break;
    }
  }
  if (targetRow === -1) return { ok: true, deleted: 0, catId: catId };
  if (authCtx && targetEv) {
    const ownChk = assertEventOwnership_(authCtx, targetEv);
    if (!ownChk.ok) return ownChk;
  }
  const parts = readSheetAsObjects('Participants', 'participantId');
  const inUse = parts.filter(function (p) {
    return String(p.catId) === catId && String(p.payStatus || '').toUpperCase() !== 'CANCELLED';
  }).length;
  if (inUse > 0) return { ok: false, error: '此分組尚有 ' + inUse + ' 位已報名選手，禁止刪除以免造成資料孤兒！' };
  sheet.deleteRow(targetRow);
  return { ok: true, deleted: 1, catId: catId };
}

function handleDeleteStation(payload, authCtx) {
  const stationId = String(payload.stationId || '');
  if (!stationId) return { ok: false, error: '缺少 stationId' };
  const sheet = ensureSheet('Stations');
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { ok: true, deleted: 0 };
  const idxId = values[0].indexOf('stationId');
  const idxEv = values[0].indexOf('eventId');
  const idxCode = values[0].indexOf('stationCode');
  let targetRow = -1, targetEv = '', targetCode = '';
  for (let r = values.length - 1; r >= 1; r--) {
    if (String(values[r][idxId]) === stationId) {
      targetRow = r + 1;
      targetEv = String(values[r][idxEv] || '');
      targetCode = String(values[r][idxCode] || '');
      break;
    }
  }
  if (targetRow === -1) return { ok: true, deleted: 0, stationId: stationId };
  if (authCtx && targetEv) {
    const ownChk = assertEventOwnership_(authCtx, targetEv);
    if (!ownChk.ok) return ownChk;
  }
  const logs = readSheetAsObjects('TimingLogs', 'logId');
  const hasLogs = logs.some(function (l) {
    return String(l.eventId) === targetEv && String(l.stationCode) === targetCode && l.isValid !== false;
  });
  if (hasLogs) return { ok: false, error: '站點 ' + targetCode + ' 已有感應計時紀錄，禁止刪除以免影響成績計算！' };
  sheet.deleteRow(targetRow);
  return { ok: true, deleted: 1, stationId: stationId };
}

function handleDeleteUser(payload) {
  const username = String(payload.username || '').trim();
  if (!username) return { ok: false, error: '缺少 username' };
  const sheet = ensureSheet('Users');
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { ok: true, deleted: 0 };
  const idxUser = values[0].indexOf('username');
  const idxRole = values[0].indexOf('role');
  const idxEn = values[0].indexOf('enabled');
  let targetRow = -1;
  let targetRole = '';
  let enabledSuperCount = 0;
  for (let r = 1; r < values.length; r++) {
    const u = String(values[r][idxUser] || '').trim();
    const role = String(values[r][idxRole] || '').trim();
    const en = normalizeEnabledServer(values[r][idxEn]);
    if (role === 'super_admin' && en) enabledSuperCount++;
    if (u === username) { targetRow = r + 1; targetRole = role; }
  }
  if (targetRow === -1) return { ok: true, deleted: 0, username: username };
  if (targetRole === 'super_admin' && enabledSuperCount <= 1) {
    return { ok: false, error: '系統至少須保留 1 位啟用中之最高管理員，禁止刪除！' };
  }
  sheet.deleteRow(targetRow);
  return { ok: true, deleted: 1, username: username };
}

function handleDeleteParticipant(payload, authCtx) {
  const pid = String(payload.participantId || '').trim();
  if (!pid) return { ok: false, error: '缺少 participantId' };
  const sheet = ensureSheet('Participants');
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return { ok: true, deleted: 0, participantId: pid };
  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const idxPid = headers.indexOf('participantId');
  const idxEv = headers.indexOf('eventId');
  if (idxPid < 0) return { ok: true, deleted: 0, participantId: pid };
  // 效能優化：僅讀取 participantId 與 eventId 兩欄快速定位並驗證活動歸屬權
  const pidColVals = sheet.getRange(2, idxPid + 1, lastRow - 1, 1).getValues();
  const evColVals = idxEv >= 0 ? sheet.getRange(2, idxEv + 1, lastRow - 1, 1).getValues() : [];
  let deleted = 0;
  for (let r = pidColVals.length - 1; r >= 0; r--) {
    if (String(pidColVals[r][0] || '').trim() === pid) {
      if (authCtx && idxEv >= 0) {
        const ownChk = assertEventOwnership_(authCtx, String(evColVals[r][0] || '').trim());
        if (!ownChk.ok) return ownChk;
      }
      sheet.deleteRow(r + 2);
      deleted++;
    }
  }
  return { ok: true, deleted: deleted, participantId: pid };
}

/**
 * 產生跑者會員建立成功／密碼重設通知信（純文字＋手機友善 HTML 雙版本，含登入帳號與密碼）
 */
function buildTurMemberWelcomeEmail(opts) {
  const member = opts && opts.member ? opts.member : null;
  if (!member) return null;
  const isReset = opts.kind === 'password_reset';
  const plainPassword = String(opts.plainPassword || '').trim();
  const siteUrl = isValidPublicSiteUrl(opts.siteUrl) ? String(opts.siteUrl).trim() : DEFAULT_PUBLIC_SITE_URL;
  const name = String(member.name || '跑者').trim();
  const idCard = String(member.idCard || '').trim().toUpperCase();
  const genderLabel = String(member.gender || '') === 'F' ? '女 (F)' : '男 (M)';
  const createdAt = String(member.createdAt || formatNow()).trim();
  const updatedAt = String(member.updatedAt || formatNow()).trim();

  const subject = isReset
    ? '【TUR 跑管家】會員密碼重設通知（含新登入資訊）- ' + name
    : '【TUR 跑管家】會員建立成功通知（含登入資訊）- ' + name;

  const introLine = isReset
    ? '管理員已協助您重設「TUR 跑管家」跑者會員密碼，以下為您更新後的登入資訊，請妥善保存。'
    : '恭喜您已完成「TUR 跑管家」跑者會員註冊！以下為您的會員登入資訊與基本資料，請妥善保存以免忘記。';

  const loginLines = [
    '• 會員編號：' + String(member.memberId || '-'),
    '• 登入帳號（身分證字號）：' + idCard,
    plainPassword ? ('• ' + (isReset ? '新會員密碼' : '會員密碼') + '：' + plainPassword) : '',
    '• ' + (isReset ? '更新時間' : '建立時間') + '：' + (isReset ? updatedAt : createdAt)
  ].filter(Boolean);

  const profileLines = [
    '• 姓名：' + name + '（' + genderLabel + '）',
    '• 出生年月日：' + String(member.birthday || '-'),
    '• 手機：' + String(member.phone || '-'),
    '• Email：' + String(member.email || '-'),
    '• 飲食習慣：' + String(member.diet || '葷'),
    '• 緊急聯絡人：' + String(member.emergencyName || '-') + '（' + String(member.emergencyPhone || '-') + '）'
  ];

  const textBody = [
    name + ' 您好：',
    '',
    introLine,
    '',
    '========================================',
    '🔐 一、您的會員登入資訊（請妥善保存）',
    '========================================',
    loginLines.join('\n'),
    '',
    '※ 安全提醒：本信件包含您的登入密碼，請妥善保管並切勿轉傳他人。',
    '',
    '========================================',
    '📋 二、會員登記基本資料',
    '========================================',
    profileLines.join('\n'),
    '',
    '========================================',
    '🌐 三、立即登入使用「一鍵帶入報名」',
    '========================================',
    '👉 官方網頁網址：' + siteUrl,
    '1. 開啟上方網站，點擊右上方「👤 會員」→「🔐 會員登入」。',
    '2. 輸入您的「身分證字號」與「會員密碼」即可登入。',
    '3. 未來報名任何賽事時，系統將自動帶入您的基本資料，大幅縮短填表時間！',
    '4. 參賽資料快照原則：日後於會員中心修改個資僅套用於新報名，不影響已報名的歷史賽事紀錄。',
    '',
    '祝您練跑愉快、場場破 PB！',
    'TUR 台灣超級跑者｜跑管家賽事團隊 敬上'
  ].join('\n');

  const bannerBg = isReset ? '#b45309' : '#065f46';
  const htmlBody =
    '<div style="font-family:\'Noto Sans TC\',\'Microsoft JhengHei\',Arial,sans-serif;max-width:640px;margin:0 auto;color:#0f172a;background:#f8fafc;padding:16px;">' +
    '<div style="background:' + bannerBg + ';color:#ffffff;padding:20px 24px;border-radius:14px 14px 0 0;">' +
      '<div style="font-size:12px;color:#fde68a;font-weight:bold;letter-spacing:1px;">跑管家｜TUR 台灣超級跑者會員服務通知</div>' +
      '<h2 style="margin:6px 0 0;font-size:20px;line-height:1.35;">' + escapeHtmlServer(isReset ? '🔑 會員密碼重設通知' : '🎉 跑者會員建立成功通知') + '</h2>' +
    '</div>' +
    '<div style="background:#ffffff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 14px 14px;padding:22px 24px;line-height:1.7;font-size:14px;">' +
      '<p style="margin:0 0 10px;"><b>' + escapeHtmlServer(name) + '</b> 您好：</p>' +
      '<p style="margin:0 0 16px;color:#334155;">' + escapeHtmlServer(introLine) + '</p>' +

      '<div style="background:#ecfdf5;border:2px solid #10b981;border-radius:12px;padding:16px;margin-bottom:16px;">' +
        '<div style="font-weight:bold;color:#065f46;font-size:14px;margin-bottom:8px;">🔐 您的會員登入資訊（請妥善保存以免忘記）</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:14px;">' +
          '<tr><td style="padding:5px 0;color:#475569;width:140px;">會員編號</td><td style="padding:5px 0;font-family:monospace;font-weight:bold;color:#0f172a;">' + escapeHtmlServer(String(member.memberId || '-')) + '</td></tr>' +
          '<tr><td style="padding:5px 0;color:#475569;">登入帳號（身分證）</td><td style="padding:5px 0;font-family:monospace;font-weight:bold;font-size:16px;color:#065f46;">' + escapeHtmlServer(idCard) + '</td></tr>' +
          (plainPassword ? '<tr><td style="padding:5px 0;color:#475569;">' + (isReset ? '新會員密碼' : '會員密碼') + '</td><td style="padding:5px 0;font-family:monospace;font-weight:bold;font-size:16px;color:#b45309;">' + escapeHtmlServer(plainPassword) + '</td></tr>' : '') +
          '<tr><td style="padding:5px 0;color:#475569;">' + (isReset ? '更新時間' : '建立時間') + '</td><td style="padding:5px 0;font-family:monospace;color:#334155;">' + escapeHtmlServer(isReset ? updatedAt : createdAt) + '</td></tr>' +
        '</table>' +
        '<div style="margin-top:10px;padding-top:8px;border-top:1px dashed #6ee7b7;font-size:12px;color:#047857;">⚠️ 安全提醒：本信件含您的登入密碼，請妥善保存或備份於個人密碼管理工具，切勿轉傳他人。</div>' +
      '</div>' +

      '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin-bottom:18px;">' +
        '<div style="font-weight:bold;color:#0f172a;margin-bottom:6px;">📋 會員登記基本資料</div>' +
        '<div style="font-size:13px;color:#334155;white-space:pre-line;">' + escapeHtmlServer(profileLines.join('\n')) + '</div>' +
      '</div>' +

      '<div style="text-align:center;margin:20px 0;padding:16px;background:#eff6ff;border:2px solid #38bdf8;border-radius:12px;">' +
        '<div style="font-size:12px;font-weight:bold;color:#0369a1;margin-bottom:8px;">🌐 TUR 跑管家官方網站（會員登入・一鍵帶入報名）</div>' +
        '<a href="' + escapeHtmlServer(siteUrl) + '" target="_blank" style="display:inline-block;background:#0f172a;color:#fbbf24;text-decoration:none;font-weight:bold;padding:11px 24px;border-radius:10px;font-size:14px;">👉 立即前往 TUR 跑管家</a>' +
        '<div style="margin-top:8px;font-size:12px;color:#334155;word-break:break-all;">網址：<a href="' + escapeHtmlServer(siteUrl) + '" style="color:#0284c7;">' + escapeHtmlServer(siteUrl) + '</a></div>' +
      '</div>' +

      '<div style="font-size:12px;color:#64748b;line-height:1.6;">' +
        '📌 <b>使用提示</b>：日後報名任何活動時，只要點擊右上角「👤 會員」登入，即可自動帶入個資並鎖定免重填；修改會員個資僅套用於未來新報名，不影響您先前已報名賽事紀錄。' +
      '</div>' +
      '<p style="margin:18px 0 0;font-size:13px;color:#334155;">祝您練跑愉快、場場破 PB！<br/><b>TUR 台灣超級跑者｜跑管家賽事團隊 敬上</b></p>' +
    '</div></div>';

  return { subject: subject, textBody: textBody, htmlBody: htmlBody };
}

function verifyTaiwanIdChecksumServer(id) {
  const s = String(id || '').trim().toUpperCase();
  if (!/^[A-Z][1289]\d{8}$/.test(s)) return false;
  const letters = 'ABCDEFGHJKLMNPQRSTUVXYWZIO';
  const n = letters.indexOf(s.charAt(0)) + 10;
  const weights = [1, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1];
  const digits = [Math.floor(n / 10), n % 10].concat(s.slice(1).split('').map(Number));
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += digits[i] * weights[i];
  return sum % 10 === 0;
}

function validateNewMemberProfileServer(member) {
  const nat = String(member.nationality || 'TWN').trim().toUpperCase();
  const name = String(member.name || '').trim();
  const idCard = String(member.idCard || '').trim().toUpperCase();
  const gender = String(member.gender || '').trim().toUpperCase();
  const birthday = String(member.birthday || '').trim();
  const phone = String(member.phone || '').trim();
  const email = String(member.email || '').trim();
  const diet = String(member.diet || '').trim();
  const emergName = String(member.emergencyName || '').trim();
  const emergPhone = String(member.emergencyPhone || '').trim();

  if (!/^[A-Z]{3}$/.test(nat)) return '須為三碼國際國籍（如 TWN）';
  if (name.length < 2 || name.length > 40 || /[<>|\d]/.test(name)) return '姓名須 2~40 字且不可含數字或特殊符號';
  if (!/^[A-Z0-9]{10}$/.test(idCard)) return '身分證字號強制限制 10 碼大寫英數字';
  if (nat === 'TWN' && /^[A-Z][1289]\d{8}$/.test(idCard) && !verifyTaiwanIdChecksumServer(idCard)) {
    return '台灣身分證檢核碼錯誤';
  }
  if (gender !== 'M' && gender !== 'F') return '請選擇性別';
  if (nat === 'TWN' && /^[A-Z][1289]/.test(idCard)) {
    const exp = /^[A-Z][18]/.test(idCard) ? 'M' : 'F';
    if (gender !== exp) return '性別與台灣身分證第2碼不符，應為 ' + exp;
  }
  const dob = birthday ? new Date(birthday) : null;
  if (!dob || isNaN(dob.getTime())) return '請選取有效的出生年月日';
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const mDiff = today.getMonth() - dob.getMonth();
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < dob.getDate())) age--;
  if (age < 10 || age > 80) return '年齡 ' + age + ' 歲，須為 10~80 歲';
  if (!/^09\d{8}$/.test(phone)) return '手機號碼須為 09 開頭 10 碼';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return 'Email 格式錯誤';
  if (diet !== '葷' && diet !== '素') return '請選擇飲食習慣（葷或素）';
  if (!emergName || emergName === name) return '請填寫緊急聯絡人（不可與本人同名）';
  if (!/^0\d{8,9}$/.test(emergPhone) || emergPhone === phone) return '緊急聯絡電話格式錯誤或不可同本人手機';
  return '';
}

function handleSaveMember(payload, authCtx) {
  const member = payload && payload.member ? payload.member : null;
  if (!member || !member.memberId) return { ok: false, error: '缺少會員資料或 memberId' };
  const mid = String(member.memberId).trim();
  const idCard = String(member.idCard || '').trim().toUpperCase();
  if (!idCard) return { ok: false, error: '缺少身分證字號' };

  const existingList = readSheetAsObjects('Members', 'memberId');
  const existingById = existingList.find(function (m) { return String(m.memberId || '').trim() === mid; });
  const isNewRecord = !existingById;

  // 資安防護：修改既有會員必須驗證 super_admin Token、會員本人簽章 memberToken、或提供既有正確密碼
  if (!isNewRecord) {
    const isSuper = Boolean(authCtx && String(authCtx.r || '').toLowerCase() === 'super_admin');
    const memTokenCtx = verifyAuthToken_(payload && payload.memberToken);
    const isSelfToken = Boolean(memTokenCtx && memTokenCtx.r === 'member' && String(memTokenCtx.u || '').trim() === mid);
    const curPw = String((payload && payload.currentPassword) || '').trim();
    const isPwVerified = Boolean(curPw && verifyPasswordServer_(curPw, existingById.passwordHash));
    if (!isSuper && !isSelfToken && !isPwVerified) {
      return { ok: false, code: 'MEMBER_AUTH_REQUIRED', error: '🔐 修改既有會員資料須先完成會員登入驗證或由最高管理員操作' };
    }
  }

  if (isNewRecord) {
    const profileErr = validateNewMemberProfileServer(member);
    if (profileErr) return { ok: false, error: profileErr };
  }

  // 防止身分證重複註冊或與其他會員衝突
  const dupId = existingList.find(function (m) {
    return String(m.memberId || '').trim() !== mid && String(m.idCard || '').trim().toUpperCase() === idCard;
  });
  if (dupId) {
    return { ok: false, error: '此身分證字號已註冊過會員，請直接登入或聯繫管理員確認' };
  }

  // 密碼統一於後端加鹽雜湊存儲（更新時若前端未變更密碼則保留原雜湊）
  const rawNewPw = String((payload && payload.plainPassword) || member.passwordHash || '').trim();
  let finalPwHash = existingById ? String(existingById.passwordHash || '').trim() : '';
  if (rawNewPw) {
    finalPwHash = rawNewPw.indexOf('sh2$') === 0 ? rawNewPw : hashPasswordSaltedServer_(rawNewPw);
  }
  if (isNewRecord && !finalPwHash) {
    return { ok: false, error: '請設定會員登入密碼' };
  }

  const normalized = Object.assign({}, existingById || {}, member, {
    memberId: mid,
    idCard: idCard,
    passwordHash: finalPwHash,
    updatedAt: String(member.updatedAt || formatNow())
  });
  if (isNewRecord && !normalized.createdAt) normalized.createdAt = formatNow();

  const upsertRes = handleUpsertRow('Members', 'memberId', normalized);
  if (!upsertRes || !upsertRes.ok) return upsertRes || { ok: false, error: '寫入會員資料失敗' };

  let emailSent = false;
  const shouldSendWelcome = isNewRecord && payload.sendWelcomeEmail !== false;
  const shouldSendReset = !isNewRecord && payload.sendPasswordResetEmail === true && Boolean(String(payload.plainPassword || '').trim());
  if ((shouldSendWelcome || shouldSendReset) && normalized.email) {
    const cfg = readGlobalConfigMap();
    const siteUrl = resolvePublicSiteUrl(payload, cfg);
    const mail = buildTurMemberWelcomeEmail({
      kind: shouldSendReset ? 'password_reset' : 'welcome',
      member: normalized,
      plainPassword: String(payload.plainPassword || '').trim(),
      siteUrl: siteUrl
    });
    if (mail) {
      emailSent = Boolean(sendTurMailSafe(normalized.email, mail.subject, mail.textBody, mail.htmlBody));
    }
  }

  const issuedMemberToken = signAuthToken_({
    u: mid,
    r: 'member',
    id: idCard,
    exp: Date.now() + 24 * 3600 * 1000
  });

  return {
    ok: true,
    memberId: mid,
    memberToken: issuedMemberToken,
    isNew: isNewRecord,
    emailSent: emailSent
  };
}

function handleDeleteMember(payload, authCtx) {
  const mid = String(payload.memberId || '').trim();
  if (!mid) return { ok: false, error: '缺少 memberId' };

  // 最高管理權限檢核（僅信任已驗簽 authCtx）
  const isSuper = Boolean(authCtx && String(authCtx.r || '').toLowerCase() === 'super_admin');
  if (!isSuper) {
    return { ok: false, error: '權限不足：僅最高管理員可刪除跑者會員資料' };
  }

  const sheet = ensureSheet('Members');
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { ok: true, deleted: 0 };
  const idxMid = values[0].indexOf('memberId');
  for (let r = values.length - 1; r >= 1; r--) {
    if (String(values[r][idxMid] || '').trim() === mid) {
      sheet.deleteRow(r + 1);
      return { ok: true, deleted: 1, memberId: mid };
    }
  }
  return { ok: true, deleted: 0, memberId: mid };
}

function handleSaveAnnouncement(payload) {
  const rec = payload.announcement || payload.record || {};
  const title = String(rec.title || '').trim();
  if (!title) return { ok: false, error: '最新消息主旨不可為空' };
  const nowStr = formatNow();
  const todayStr = nowStr.slice(0, 10);
  const item = {
    newsId: String(rec.newsId || '').trim() || ('NEWS-' + Date.now() + '-' + Math.floor(Math.random() * 900 + 100)),
    publishDate: String(rec.publishDate || '').trim().slice(0, 10) || todayStr,
    expireDate: String(rec.expireDate || '').trim().slice(0, 10) || todayStr,
    title: title,
    contentHtml: String(rec.contentHtml || '').trim(),
    linkUrl: String(rec.linkUrl || '').trim(),
    linkLabel: String(rec.linkLabel || '').trim(),
    publisherUsername: String(rec.publisherUsername || '').trim(),
    publisherName: String(rec.publisherName || '').trim() || String(rec.publisherUsername || '').trim() || '承辦人',
    createdAt: String(rec.createdAt || '').trim() || nowStr,
    updatedAt: nowStr,
    isPinned: rec.isPinned === true || rec.isPinned === 1 || String(rec.isPinned || '').trim().toLowerCase() === 'true' || String(rec.isPinned || '').trim() === '1'
  };
  const res = handleUpsertRow('Announcements', 'newsId', item);
  return { ok: Boolean(res && res.ok), announcement: item, updated: res?.updated };
}

function handleDeleteAnnouncement(payload) {
  const newsId = String(payload.newsId || '').trim();
  if (!newsId) return { ok: false, error: '缺少 newsId' };
  const sheet = ensureSheet('Announcements');
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { ok: true, deleted: 0, newsId: newsId };
  const idxId = values[0].indexOf('newsId');
  if (idxId < 0) return { ok: true, deleted: 0, newsId: newsId };
  let deleted = 0;
  for (let r = values.length - 1; r >= 1; r--) {
    if (String(values[r][idxId] || '').trim() === newsId) {
      sheet.deleteRow(r + 1);
      deleted++;
    }
  }
  return { ok: true, deleted: deleted, newsId: newsId };
}

function handleSaveGlobalConfig(payload) {
  const items = Array.isArray(payload.items) ? payload.items : (payload.config ? [payload.config] : []);
  if (!items.length) return { ok: true, updated: 0 };
  const now = formatNow();
  const sheet = ensureSheet('GlobalConfig');
  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(sheet.getLastColumn(), SHEET_SCHEMAS.GlobalConfig.length);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const keyIdx = headers.indexOf('configKey');
  const values = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  const rowMap = {};
  for (let r = 0; r < values.length; r++) {
    const k = String(values[r][keyIdx] || '').trim();
    if (k) rowMap[k] = r;
  }
  const appends = [];
  let count = 0;
  items.forEach(function (it) {
    if (!it || !it.configKey) return;
    const obj = {
      configKey: String(it.configKey).trim(),
      configValue: it.configValue,
      description: it.description || '',
      updatedAt: it.updatedAt || now
    };
    const rowArr = headers.map(function (col) { return formatWriteCell(col, obj[col]); });
    if (rowMap.hasOwnProperty(obj.configKey)) {
      values[rowMap[obj.configKey]] = rowArr;
    } else {
      rowMap[obj.configKey] = values.length + appends.length;
      appends.push(rowArr);
    }
    count++;
  });
  if (values.length > 0) {
    const formatted = values.map(function (row) {
      return headers.map(function (col, cIdx) {
        return TEXT_PROTECTED_COLUMNS[col] ? formatWriteCell(col, row[cIdx]) : row[cIdx];
      });
    });
    sheet.getRange(2, 1, formatted.length, lastCol).setValues(formatted);
  }
  if (appends.length > 0) {
    sheet.getRange(2 + values.length, 1, appends.length, lastCol).setValues(appends);
  }
  return { ok: true, updated: count };
}

/* ============================================================================
 * 10. 歷屆成績批次匯入與最高管理員試算表直通 BatchUpdate
 * ============================================================================ */

function handleBatchImportHistory(payload) {
  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  if (!rows.length) return { ok: true, imported: 0, mode: 'noop' };

  const sheet = ensureSheet('HistoryResults');
  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(sheet.getLastColumn(), SHEET_SCHEMAS.HistoryResults.length);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const keyIdx = headers.indexOf('historyId');

  // 先將本批資料依 historyId 去重（保留最後一筆）
  const dedupMap = {};
  const dedupOrder = [];
  rows.forEach(function (item) {
    if (!item || typeof item !== 'object') return;
    const k = String(item.historyId || '').trim();
    if (!k) return;
    if (!dedupMap[k]) dedupOrder.push(k);
    dedupMap[k] = item;
  });
  const dedupRows = dedupOrder.map(function (k) { return dedupMap[k]; });
  if (!dedupRows.length) return { ok: true, imported: 0, mode: 'noop' };

  // 快速檢查是否全為全新 historyId：僅讀取第 1 欄（keyIdx），免讀整表 6000+ 列
  let hasOverlap = false;
  if (lastRow > 1 && keyIdx >= 0) {
    const existingKeys = sheet.getRange(2, keyIdx + 1, lastRow - 1, 1).getValues();
    const keySet = {};
    for (let i = 0; i < existingKeys.length; i++) {
      const ek = String(existingKeys[i][0] || '').trim();
      if (ek) keySet[ek] = true;
    }
    for (let j = 0; j < dedupOrder.length; j++) {
      if (keySet[dedupOrder[j]]) {
        hasOverlap = true;
        break;
      }
    }
  }

  // Fast-Append：全為新匯入紀錄時，直接尾端追加（零重寫舊列，提速 10 倍以上）
  if (!hasOverlap) {
    const matrix = dedupRows.map(function (item) {
      return headers.map(function (col) { return formatWriteCell(col, item[col]); });
    });
    sheet.getRange(lastRow + 1, 1, matrix.length, headers.length).setValues(matrix);
    return { ok: true, sheetName: 'HistoryResults', mode: 'fast_append', imported: matrix.length, updatedRows: Math.max(0, lastRow - 1) + matrix.length };
  }

  // 含既有紀錄修改（例如改名／標示八百壯士）時走單次 Upsert 寫回
  return handleAdminBatchUpdateSheet({ sheetName: 'HistoryResults', rows: dedupRows, mode: 'upsert' });
}

function handleDeleteHistoryEvent(payload) {
  return handleBatchDeleteHistoryEvents({
    events: [{
      eventDate: String(payload.eventDate || '').trim(),
      eventName: String(payload.eventName || '').trim()
    }]
  });
}

function handleBatchDeleteHistoryEvents(payload) {
  const rawEvents = Array.isArray(payload.events) ? payload.events : [];
  const targets = rawEvents
    .map(function (it) {
      return {
        targetDate: String((it && it.eventDate) || '').trim(),
        targetName: String((it && it.eventName) || '').trim()
      };
    })
    .filter(function (it) { return Boolean(it.targetName); });

  if (!targets.length) return { ok: false, error: '缺少欲刪除之歷年活動名稱' };

  const sheet = ensureSheet('HistoryResults');
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return { ok: true, deleted: 0, remaining: 0, eventCount: targets.length };

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const dateIdx = headers.indexOf('eventDate');
  const nameIdx = headers.indexOf('eventName');
  const vals = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();

  // 以活動名稱建快速索引，O(1) 比對多場刪除條件
  const targetByName = {};
  targets.forEach(function (t) {
    if (!targetByName[t.targetName]) targetByName[t.targetName] = [];
    targetByName[t.targetName].push(t.targetDate);
  });

  const kept = [];
  let deleted = 0;
  for (let i = 0; i < vals.length; i++) {
    const row = vals[i];
    const rName = nameIdx >= 0 ? String(row[nameIdx] || '').trim() : '';
    const dateConds = targetByName[rName];
    let hit = false;
    if (dateConds) {
      const rDate = dateIdx >= 0 ? formatDateValue(row[dateIdx], false) : '';
      for (let j = 0; j < dateConds.length; j++) {
        if (!dateConds[j] || rDate === dateConds[j]) {
          hit = true;
          break;
        }
      }
    }
    if (hit) deleted++;
    else kept.push(row);
  }

  if (deleted > 0) {
    if (kept.length > 0) {
      const formattedKept = kept.map(function (row) {
        return headers.map(function (col, cIdx) {
          return TEXT_PROTECTED_COLUMNS[col] ? formatWriteCell(col, row[cIdx]) : row[cIdx];
        });
      });
      sheet.getRange(2, 1, formattedKept.length, headers.length).setValues(formattedKept);
    }
    const tailStart = 2 + kept.length;
    const tailCount = (lastRow - 1) - kept.length;
    if (tailCount > 0) {
      sheet.getRange(tailStart, 1, tailCount, headers.length).clearContent();
    }
  }
  return { ok: true, deleted: deleted, remaining: kept.length, eventCount: targets.length };
}

function handleAdminBatchUpdateSheet(payload) {
  const sheetName = String(payload.sheetName || '').trim();
  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  const mode = String(payload.mode || 'replace').toLowerCase();
  if (sheetName.toLowerCase() === 'eventpayunisecrets') {
    return { ok: false, error: '⛔ 敏感金鑰資料表 EventPayuniSecrets 禁止透過通用工作表批次介面讀寫' };
  }
  if (!SHEET_SCHEMAS[sheetName]) return { ok: false, error: '不支援的工作表：' + sheetName };

  const sheet = ensureSheet(sheetName);
  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(sheet.getLastColumn(), SHEET_SCHEMAS[sheetName].length);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h || '').trim(); });
  const kf = KEY_FIELDS[sheetName];

  const existingList = readSheetAsObjects(sheetName, kf);
  const existingMap = {};
  existingList.forEach(function (item) {
    const k = String(item[kf] || '').trim();
    if (k) existingMap[k] = item;
  });

  // 若批次更新 Events，先讀取現有 EventPayuniSecrets，強制校驗 payuniConfigured 防止假性開通
  const validPayuniSecretSet = {};
  if (sheetName === 'Events') {
    readSheetAsObjects('EventPayuniSecrets', 'eventId').forEach(function (s) {
      const eid = String(s.eventId || '').trim();
      if (eid && String(s.hashKey || '').trim() && String(s.hashIv || '').trim()) {
        validPayuniSecretSet[eid] = true;
      }
    });
  }
  const payuniMissingEvents = [];
  const missingSeen = {};

  const protectSensitiveFields_ = function (item, prev) {
    const out = Object.assign({}, item);
    if (sheetName === 'Users') {
      const incomingPw = String(out.passwordHash || '').trim();
      if (!incomingPw) {
        if (prev && prev.passwordHash) out.passwordHash = prev.passwordHash;
      } else if (incomingPw.indexOf('sh2$') !== 0) {
        out.passwordHash = hashPasswordSaltedServer_(incomingPw);
      }
    } else if (sheetName === 'GlobalConfig') {
      const cfgKey = String(out.configKey || '').trim().toLowerCase();
      const cfgVal = String(out.configValue || '').trim();
      if (/hashkey|hashiv|secret/.test(cfgKey) && cfgVal.indexOf('****') === 0 && prev && prev.configValue) {
        out.configValue = prev.configValue;
      }
    } else if (sheetName === 'Events') {
      const eid = String(out.eventId || '').trim();
      let sc = {};
      try {
        const parsedSc = JSON.parse(String(out.formSchemaJson || '{}'));
        if (parsedSc && typeof parsedSc === 'object') sc = parsedSc;
      } catch (_) {}
      const usesPayuni = String(sc.paymentMode || '').trim() === 'ONLINE_PAYUNi' ||
        Boolean(out.payuniConfigured === true || String(out.payuniConfigured || '').trim().toLowerCase() === 'true') ||
        Boolean(String(out.payuniMerId || '').trim());
      stripEventPayuniSecretsInPlace_(out);
      const hasSecret = Boolean(eid && validPayuniSecretSet[eid]);
      out.payuniConfigured = hasSecret;
      if (usesPayuni && !hasSecret && eid && !missingSeen[eid]) {
        missingSeen[eid] = true;
        payuniMissingEvents.push({
          eventId: eid,
          nameZh: String(out.nameZh || eid),
          ownerUsername: String(out.ownerUsername || '')
        });
      }
    }
    return out;
  };

  let finalRows = [];
  if (mode === 'upsert') {
    const map = Object.assign({}, existingMap);
    rows.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      if (sheetName === 'Events') normalizeEventRecordServer(item);
      const k = String(item[kf] || '').trim();
      if (!k) return;
      const merged = Object.assign({}, map[k] || {}, item);
      map[k] = protectSensitiveFields_(merged, existingMap[k]);
    });
    finalRows = Object.keys(map).map(function (k) { return map[k]; });
  } else {
    finalRows = rows.filter(function (item) {
      if (!item || typeof item !== 'object') return false;
      if (sheetName === 'Events') normalizeEventRecordServer(item);
      return Boolean(String(item[kf] || '').trim());
    }).map(function (item) {
      const k = String(item[kf] || '').trim();
      return protectSensitiveFields_(item, existingMap[k]);
    });
  }

  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (finalRows.length > 0) {
    const matrix = finalRows.map(function (item) {
      return headers.map(function (col) { return formatWriteCell(col, item[col]); });
    });
    sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  }

  const resObj = { ok: true, sheetName: sheetName, mode: mode, updatedRows: finalRows.length };
  if (sheetName === 'Events') resObj.payuniMissingEvents = payuniMissingEvents;
  return resObj;
}
