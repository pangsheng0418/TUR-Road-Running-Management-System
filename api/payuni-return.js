/**
 * Vercel / Node.js Serverless Return Endpoint: /api/payuni-return
 * 功能：接收統一金流 PAYUNi 付款完成後之前景 ReturnURL（POST 或 GET）導回請求，
 *       直接以 HTTP 302 轉址回跑管家首頁並附帶 ?payuni_return=1 提示參數，
 *       避免靜態首頁拒絕外部 POST 請求導致 HTTP 405。
 */
const DEFAULT_RETURN_HOST = 'roadrunning-mu.vercel.app';

function resolveReturnHost(req) {
  const rawHost = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  // 防範 Host Header Injection：僅允許合法主機名稱與選填連接埠
  return /^[a-z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : DEFAULT_RETURN_HOST;
}

export default function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).end();
  }

  const host = resolveReturnHost(req);
  const location = `https://${host}/index.html?payuni_return=1`;

  res.writeHead(302, { Location: location });
  res.end();
}
