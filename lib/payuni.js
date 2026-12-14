/**
 * TUR Race Management System - PAYUNi 多商戶 AES-256-GCM 加解密、驗簽與 GAS 金鑰查詢模組
 * 規格：AES-256-GCM（密文 Base64 + ":::" + AuthTag Base64，整串轉 Hex）+ SHA-256 大寫 HashInfo
 * 資安鐵律：本模組僅限 Vercel Serverless 後端執行，嚴禁引入前端瀏覽器
 */
import crypto from 'crypto';

export const PAYUNI_UPP_ENDPOINTS = {
  production: 'https://api.payuni.com.tw/api/upp',
  sandbox: 'https://sandbox-api.payuni.com.tw/api/upp'
};

export function normalizePayuniMode(mode) {
  return String(mode || '').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
}

export function getPayuniUppUrl(mode) {
  return PAYUNI_UPP_ENDPOINTS[normalizePayuniMode(mode)];
}

export function validatePayuniKeys(hashKey, hashIV) {
  const key = String(hashKey || '').trim();
  const iv = String(hashIV || '').trim();
  if (Buffer.byteLength(key, 'utf8') !== 32) {
    throw new Error('Invalid PAYUNi HashKey length (expected 32 bytes)');
  }
  if (Buffer.byteLength(iv, 'utf8') !== 16) {
    throw new Error('Invalid PAYUNi HashIV length (expected 16 bytes)');
  }
  return { key, iv };
}

export function encryptPayuni(params, hashKey, hashIV) {
  const { key, iv } = validatePayuniKeys(hashKey, hashIV);
  const cleanParams = {};
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null && v !== '') {
      cleanParams[k] = String(v);
    }
  }
  const queryString = new URLSearchParams(cleanParams).toString();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(queryString, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const tag = cipher.getAuthTag().toString('base64');
  return Buffer.from(`${encrypted}:::${tag}`, 'utf8').toString('hex');
}

export function decryptPayuni(encryptInfoHex, hashKey, hashIV) {
  const { key, iv } = validatePayuniKeys(hashKey, hashIV);
  const raw = Buffer.from(String(encryptInfoHex || '').trim(), 'hex').toString('utf8');
  const sepIdx = raw.indexOf(':::');
  if (sepIdx <= 0) {
    throw new Error('Invalid PAYUNi EncryptInfo payload format');
  }
  const encrypted = raw.slice(0, sepIdx);
  const tag = raw.slice(sepIdx + 3);
  if (!encrypted || !tag) {
    throw new Error('Missing PAYUNi ciphertext or auth tag');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  let decrypted = decipher.update(encrypted, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return Object.fromEntries(new URLSearchParams(decrypted));
}

export function createHashInfo(encryptInfo, hashKey, hashIV) {
  const { key, iv } = validatePayuniKeys(hashKey, hashIV);
  return crypto
    .createHash('sha256')
    .update(`${key}${String(encryptInfo || '').trim()}${iv}`)
    .digest('hex')
    .toUpperCase();
}

export function verifyPayuniSignature(encryptInfo, receivedHashInfo, hashKey, hashIV) {
  try {
    const expected = createHashInfo(encryptInfo, hashKey, hashIV);
    const received = String(receivedHashInfo || '').trim().toUpperCase();
    if (!received || expected.length !== received.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(received, 'utf8'));
  } catch (_) {
    return false;
  }
}

export function buildPayuniUppPayload({
  merId,
  hashKey,
  hashIV,
  mode = 'sandbox',
  merTradeNo,
  tradeAmt,
  prodDesc,
  usrMail = '',
  returnUrl = '',
  notifyUrl = '',
  paymentType = 'CREDIT',
  version = '1.0',
  timestamp = Math.floor(Date.now() / 1000)
}) {
  const cleanMerId = String(merId || '').trim();
  const cleanTradeNo = String(merTradeNo || '').trim();
  const cleanAmt = Math.round(Number(tradeAmt || 0));
  if (!cleanMerId) throw new Error('Missing PAYUNi MerID');
  if (!cleanTradeNo) throw new Error('Missing MerTradeNo');
  if (cleanTradeNo.length > 20) {
    throw new Error(`MerTradeNo exceeds PAYUNi 20-character limit (${cleanTradeNo.length} chars)`);
  }
  if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) throw new Error('Invalid TradeAmt');

  const resolvedMode = normalizePayuniMode(mode);
  const payTypeUpper = String(paymentType || '').trim().toUpperCase();
  const uppParams = {
    MerID: cleanMerId,
    MerTradeNo: cleanTradeNo,
    TradeAmt: String(cleanAmt),
    Timestamp: String(timestamp),
    ProdDesc: String(prodDesc || 'TUR 路跑賽事報名費').trim().slice(0, 50)
  };
  if (usrMail) uppParams.UsrMail = String(usrMail).trim();
  if (returnUrl) uppParams.ReturnURL = String(returnUrl).trim();
  if (notifyUrl) uppParams.NotifyURL = String(notifyUrl).trim();

  if (payTypeUpper === 'CREDIT') {
    uppParams.Credit = '1';
  } else if (payTypeUpper === 'ATM') {
    uppParams.ATM = '1';
  } else if (payTypeUpper === 'CVS') {
    uppParams.CVS = '1';
  } else {
    uppParams.Credit = '1';
    uppParams.ATM = '1';
    uppParams.CVS = '1';
  }

  const encryptInfo = encryptPayuni(uppParams, hashKey, hashIV);
  const hashInfo = createHashInfo(encryptInfo, hashKey, hashIV);

  return {
    actionUrl: getPayuniUppUrl(resolvedMode),
    mode: resolvedMode,
    formFields: {
      MerID: cleanMerId,
      Version: String(version || '1.0'),
      EncryptInfo: encryptInfo,
      HashInfo: hashInfo
    }
  };
}

export async function fetchPayuniSecretFromGas({
  gasUrl,
  internalSecret,
  eventId = '',
  merId = '',
  orderId = ''
}) {
  const cleanGasUrl = String(gasUrl || '').trim();
  const cleanSecret = String(internalSecret || '').trim();
  if (!cleanGasUrl) {
    return { ok: false, status: 500, error: 'Missing GAS_WEBAPP_URL environment variable' };
  }
  if (!cleanSecret) {
    return { ok: false, status: 500, error: 'Missing INTERNAL_API_SECRET environment variable' };
  }

  const resp = await fetch(cleanGasUrl, {
    method: 'POST',
    redirect: 'follow',
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8500) : undefined,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'getPayuniSecret',
      internalSecret: cleanSecret,
      eventId: String(eventId || '').trim(),
      merId: String(merId || '').trim(),
      orderId: String(orderId || '').trim()
    })
  });

  const text = await resp.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (_) {
    return { ok: false, status: 502, error: 'GAS returned non-JSON response' };
  }
  return json;
}

export async function rotatePayuniTradeNoInGas({ gasUrl, internalSecret, orderId = '' }) {
  const cleanGasUrl = String(gasUrl || '').trim();
  const cleanSecret = String(internalSecret || '').trim();
  const cleanOrderId = String(orderId || '').trim();
  if (!cleanGasUrl || !cleanSecret || !cleanOrderId) {
    return { ok: false, error: 'Missing required parameters for trade number rotation' };
  }
  const resp = await fetch(cleanGasUrl, {
    method: 'POST',
    redirect: 'follow',
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8500) : undefined,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'rotatePayuniTradeNo',
      internalSecret: cleanSecret,
      orderId: cleanOrderId
    })
  });
  const text = await resp.text();
  try {
    return JSON.parse(text);
  } catch (_) {
    return { ok: false, error: 'GAS rotatePayuniTradeNo returned non-JSON response' };
  }
}
