/**
 * Vercel / Node.js Serverless Checkout Endpoint: /api/payuni-checkout
 * 功能：依活動 eventId 與訂單編號 orderId 向 GAS 查詢該場專屬 PAYUNi 金鑰並核對金額防竄改，
 *       執行 AES-256-GCM 加密與 SHA-256 簽章後回傳統一金流 UPP 跳轉網址與加密表單欄位。
 *
 * 環境變數需求：
 *  - GAS_WEBAPP_URL       (Google Apps Script /exec 網址)
 *  - INTERNAL_API_SECRET  (與 GAS PropertiesService 內設定一致的內部伺服器密鑰)
 *  - PUBLIC_SITE_URL      (選填，覆寫預設站點網址供 ReturnURL / NotifyURL 使用)
 *  - PAYUNI_NOTIFY_URL    (選填，覆寫預設 NotifyURL)
 */
import { buildPayuniUppPayload, fetchPayuniSecretFromGas, rotatePayuniTradeNoInGas } from '../lib/payuni.js';

const DEFAULT_SITE_HOST = 'roadrunning-mu.vercel.app';

function resolveBaseHost(req) {
  const configured = String(process.env.PUBLIC_SITE_URL || '').trim();
  if (configured) {
    try {
      const normalized = /^https?:\/\//i.test(configured) ? configured : `https://${configured}`;
      const u = new URL(normalized);
      if (u.host) return u.host.toLowerCase();
    } catch (_) {
      const stripped = configured.replace(/^https?:\/\//i, '').replace(/\/+.*$/, '').trim().toLowerCase();
      if (/^[a-z0-9.-]+(?::\d{1,5})?$/.test(stripped)) return stripped;
    }
  }
  const rawHost = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  // 防範 Host Header Injection：僅允許合法主機名稱與選填連接埠
  return /^[a-z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : DEFAULT_SITE_HOST;
}

function normalizeHttpsUrl(rawUrl) {
  const raw = String(rawUrl || '').trim();
  if (!raw) return '';
  try {
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/+/, '')}`;
    const u = new URL(normalized);
    const cleanPath = u.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
    return `https://${u.host.toLowerCase()}${cleanPath}${u.search}${u.hash}`;
  } catch (_) {
    return '';
  }
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  try {
    const gasUrl = String(process.env.GAS_WEBAPP_URL || '').trim();
    const internalSecret = String(process.env.INTERNAL_API_SECRET || '').trim();
    if (!gasUrl || !internalSecret) {
      return res.status(500).json({ ok: false, error: '伺服器尚未設定 GAS_WEBAPP_URL 或 INTERNAL_API_SECRET' });
    }

    let body = {};
    if (typeof req.body === 'string') {
      try {
        body = JSON.parse(req.body || '{}');
      } catch (_) {
        return res.status(400).json({ ok: false, error: '請求 JSON 格式不正確' });
      }
    } else {
      body = req.body || {};
    }

    const eventId = String(body.eventId || '').trim();
    const orderId = String(body.orderId || body.merTradeNo || '').trim();
    const clientAmount = body.amount !== undefined && body.amount !== null && body.amount !== ''
      ? Math.round(Number(body.amount))
      : null;
    const requestedPaymentType = String(body.paymentType || '').trim().toUpperCase();

    if (!eventId || !orderId) {
      return res.status(400).json({ ok: false, error: '缺少必要參數 eventId 或 orderId' });
    }

    const secretRes = await fetchPayuniSecretFromGas({
      gasUrl,
      internalSecret,
      eventId,
      orderId
    });

    if (!secretRes || !secretRes.ok) {
      const status = Number(secretRes?.status) || (secretRes?.code === 'FORBIDDEN' ? 403 : 404);
      console.error('[payuni-checkout] GAS secret lookup failed:', {
        eventId,
        orderId,
        code: secretRes?.code || '',
        error: secretRes?.error || 'unknown'
      });
      return res.status(status).json({
        ok: false,
        error: secretRes?.error || '查無此活動之統一金流設定，請洽活動承辦人確認金鑰狀態'
      });
    }

    const { merId, hashKey, hashIv, mode, eventName, order } = secretRes;
    if (!merId || !hashKey || !hashIv) {
      return res.status(400).json({ ok: false, error: '本活動尚未完成統一金流商店代號或金鑰設定' });
    }

    // 伺服器端訂單與金額防竄改檢核
    if (!order || !order.found) {
      return res.status(404).json({ ok: false, error: '雲端查無此訂單編號，請稍候再試或聯繫承辦人' });
    }
    if (String(order.payStatus || '').toUpperCase() === 'PAID') {
      return res.status(409).json({ ok: false, error: '此訂單已完成付款，請勿重複結帳' });
    }
    if (order.merIdMismatch) {
      return res.status(400).json({ ok: false, error: '合併訂單包含不同收款商店（MerID）之活動，請分開報名結帳' });
    }

    const verifiedAmt = Math.round(Number(order.verifiedAmount || 0));
    if (!Number.isFinite(verifiedAmt) || verifiedAmt <= 0) {
      return res.status(400).json({ ok: false, error: '訂單應繳金額異常，無法建立金流交易' });
    }
    if (clientAmount !== null && Number.isFinite(clientAmount) && clientAmount !== verifiedAmt) {
      console.warn('[payuni-checkout] Amount mismatch blocked:', { eventId, orderId, clientAmount, verifiedAmt });
      return res.status(400).json({ ok: false, error: '訂單金額核對不符，請重新整理頁面後再結帳' });
    }

    let resolvedTradeNo = String(order.merTradeNo || orderId).trim();
    // 若為重試付款或前次取號狀態為 PENDING_PAY，自動輪換新商店單號避免 PAYUNi 拒收「商店訂單編號重複」
    const shouldRotate = Boolean(body.retry) || String(order.payStatus || '').toUpperCase() === 'PENDING_PAY';
    if (shouldRotate && resolvedTradeNo) {
      const rotRes = await rotatePayuniTradeNoInGas({ gasUrl, internalSecret, orderId: resolvedTradeNo });
      if (rotRes && rotRes.ok && rotRes.merTradeNo) {
        resolvedTradeNo = String(rotRes.merTradeNo).trim();
      }
    }
    if (!resolvedTradeNo || resolvedTradeNo.length > 20) {
      return res.status(400).json({ ok: false, error: '訂單商店編號長度超過統一金流 20 碼上限，請聯繫承辦人重新產生單號' });
    }

    const baseUrl = resolveBaseHost(req);
    const notifyUrl = normalizeHttpsUrl(process.env.PAYUNI_NOTIFY_URL) || `https://${baseUrl}/api/payuni-webhook`;
    const returnUrl = `https://${baseUrl}/api/payuni-return`;
    const prodDesc = String(
      body.prodDesc ||
      (Array.isArray(order.eventNames) && order.eventNames.length > 1
        ? `${order.eventNames[0]} 等 ${order.eventNames.length} 場聯合報名`
        : (eventName || order.eventNames?.[0] || 'TUR 路跑賽事報名費'))
    ).trim().slice(0, 50);

    const upp = buildPayuniUppPayload({
      merId,
      hashKey,
      hashIV: hashIv,
      mode,
      merTradeNo: resolvedTradeNo,
      tradeAmt: verifiedAmt,
      prodDesc,
      usrMail: order.buyerEmail || '',
      returnUrl,
      notifyUrl,
      paymentType: requestedPaymentType || order.paymentType || 'CREDIT'
    });

    // 資安鐵律：僅回傳加密後表單參數與跳轉網址，絕不回傳 hashKey / hashIv
    return res.status(200).json({
      ok: true,
      actionUrl: upp.actionUrl,
      mode: upp.mode,
      merId,
      orderId: resolvedTradeNo,
      tradeAmt: verifiedAmt,
      formFields: upp.formFields
    });
  } catch (err) {
    console.error('[payuni-checkout] Error:', err?.message || String(err));
    return res.status(500).json({ ok: false, error: err?.message || '建立統一金流付款頁失敗' });
  }
}
