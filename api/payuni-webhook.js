/**
 * Vercel / Node.js Serverless Webhook Endpoint: /api/payuni-webhook
 * 功能：接收統一金流 PAYUNi NotifyURL 背景通知 -> 依明文 MerID 向 GAS 查詢對應承辦人金鑰
 *       -> 驗簽 -> AES-256-GCM 解密 -> 轉拋 GAS 秒級自動銷帳與配號
 *
 * 環境變數需求：
 *  - GAS_WEBAPP_URL       (Google Apps Script /exec 網址)
 *  - INTERNAL_API_SECRET  (向 GAS 查詢多商戶金鑰用之內部伺服器密鑰)
 *  - PAYUNI_HASH_KEY      (選填向下相容：當 GAS 查無對應 MerID 時降級使用)
 *  - PAYUNI_HASH_IV       (選填向下相容：當 GAS 查無對應 MerID 時降級使用)
 */
import {
  decryptPayuni,
  fetchPayuniSecretFromGas,
  verifyPayuniSignature
} from '../lib/payuni.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  try {
    const gasUrl = String(process.env.GAS_WEBAPP_URL || '').trim();
    const internalSecret = String(process.env.INTERNAL_API_SECRET || '').trim();
    const envFallbackKey = String(process.env.PAYUNI_HASH_KEY || '').trim();
    const envFallbackIV = String(process.env.PAYUNI_HASH_IV || '').trim();

    if (!gasUrl) {
      console.error('[payuni-webhook] Missing GAS_WEBAPP_URL environment variable');
      return res.status(500).json({ ok: false, error: 'Missing GAS_WEBAPP_URL environment variable' });
    }

    const body = typeof req.body === 'string'
      ? Object.fromEntries(new URLSearchParams(req.body))
      : (req.body || {});
    const merId = String(body.MerID || body.merId || '').trim();
    const { EncryptInfo, HashInfo } = body;

    if (!EncryptInfo || !HashInfo) {
      console.warn('[payuni-webhook] Missing EncryptInfo or HashInfo', { merId });
      return res.status(400).json({ ok: false, error: 'Missing EncryptInfo or HashInfo' });
    }

    let hashKey = '';
    let hashIV = '';
    let keySource = '';

    // 1. 優先依明文 MerID 透過 INTERNAL_API_SECRET 向 GAS 查詢該場承辦人專屬金鑰
    if (merId && internalSecret) {
      const secretRes = await fetchPayuniSecretFromGas({
        gasUrl,
        internalSecret,
        merId
      });
      if (secretRes && secretRes.ok && secretRes.hashKey && secretRes.hashIv) {
        hashKey = String(secretRes.hashKey).trim();
        hashIV = String(secretRes.hashIv).trim();
        keySource = 'gas_multi_merchant';
      } else {
        console.warn('[payuni-webhook] GAS secret lookup miss for MerID, checking env fallback:', {
          merId,
          code: secretRes?.code || '',
          error: secretRes?.error || 'not_found'
        });
      }
    } else {
      console.warn('[payuni-webhook] MerID or INTERNAL_API_SECRET absent, checking env fallback:', {
        hasMerId: Boolean(merId),
        hasInternalSecret: Boolean(internalSecret)
      });
    }

    // 2. 查無對應 MerID 時安全降級檢查環境變數（向下相容）
    if ((!hashKey || !hashIV) && envFallbackKey && envFallbackIV) {
      hashKey = envFallbackKey;
      hashIV = envFallbackIV;
      keySource = 'env_fallback';
    }

    if (!hashKey || !hashIV) {
      console.error('[payuni-webhook] Unable to resolve PAYUNi secret keys:', { merId });
      return res.status(404).json({
        ok: false,
        error: `Unable to resolve PAYUNi credentials for MerID: ${merId || '(empty)'}`
      });
    }

    // 3. 驗證 HashInfo 簽章與 AES-256-GCM 解密
    if (!verifyPayuniSignature(EncryptInfo, HashInfo, hashKey, hashIV)) {
      console.error('[payuni-webhook] Invalid HashInfo signature:', { merId, keySource });
      return res.status(403).json({ ok: false, error: 'Invalid PAYUNi HashInfo signature' });
    }

    const tradeData = decryptPayuni(EncryptInfo, hashKey, hashIV);
    const decryptedMerId = String(tradeData.MerID || '').trim();
    if (merId && decryptedMerId && decryptedMerId.toUpperCase() !== merId.toUpperCase()) {
      console.error('[payuni-webhook] Decrypted MerID mismatch:', { merId, decryptedMerId });
      return res.status(403).json({ ok: false, error: 'PAYUNi MerID mismatch' });
    }
    const resolvedMerId = decryptedMerId || merId;

    // 嚴格付款判定：必須同時為 Status === 'SUCCESS' 且 TradeStatus === '1'（避免 ATM/CVS 取號 TradeStatus=0 誤判已付款）
    const isPaid =
      String(tradeData.Status || '').toUpperCase() === 'SUCCESS' &&
      String(tradeData.TradeStatus || '').trim() === '1';
    const tradeAmt = Math.round(Number(tradeData.TradeAmt || 0));

    if (!internalSecret) {
      console.error('[payuni-webhook] Missing INTERNAL_API_SECRET for GAS payuniConfirm');
      return res.status(500).json({ ok: false, error: 'Missing INTERNAL_API_SECRET environment variable' });
    }

    // 4. 呼叫 GAS 自動將訂單更新為 PAID 並秒級配發號碼布（附帶內部密鑰與實付金額防偽）
    const gasResp = await fetch(gasUrl, {
      method: 'POST',
      redirect: 'follow',
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8500) : undefined,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'payuniConfirm',
        internalSecret,
        merId: resolvedMerId,
        merTradeNo: tradeData.MerTradeNo || '',
        tradeNo: tradeData.TradeNo || '',
        tradeAmt: Number.isFinite(tradeAmt) ? tradeAmt : 0,
        paymentType: tradeData.PaymentType || 'CREDIT',
        payInfo: tradeData.PayInfo || tradeData.BankCode || '',
        payStatus: isPaid ? 'PAID' : 'PENDING_PAY',
        paidAt: tradeData.PayTime || ''
      })
    });

    const gasText = await gasResp.text();
    let gasResult = null;
    try {
      gasResult = JSON.parse(gasText);
    } catch (_) {
      console.error('[payuni-webhook] GAS returned non-JSON response:', { status: gasResp.status, snippet: gasText.slice(0, 200) });
      return res.status(502).json({ ok: false, error: 'GAS payuniConfirm returned non-JSON response' });
    }

    if (!gasResp.ok || !gasResult || !gasResult.ok) {
      console.error('[payuni-webhook] GAS payuniConfirm failed:', { status: gasResp.status, gasResult });
      return res.status(502).json({
        ok: false,
        merId: resolvedMerId,
        error: gasResult?.error || 'GAS payuniConfirm failed',
        gasResult
      });
    }

    return res.status(200).json({
      ok: true,
      merId: resolvedMerId,
      keySource,
      tradeStatus: isPaid ? 'PAID' : 'PENDING_PAY',
      gasResult
    });
  } catch (err) {
    console.error('[payuni-webhook] Unexpected error:', err?.message || String(err));
    return res.status(500).json({ ok: false, error: err?.message || String(err) });
  }
}
