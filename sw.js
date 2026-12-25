/**
 * 跑管家 PWA Service Worker (Network-First 輕量版)
 * - 支援 Android Chrome「安裝應用程式」與 iOS 全螢幕主畫面啟動
 * - 連網一律優先取最新程式，絕不卡舊快取；離線時自動回退本機快取
 * - 完全略過 GAS / 外部網域與非 GET 請求，確保同步與金流/報名不受干擾
 */
const CACHE_NAME = 'tur-run-manager-v8.0.25-20261225i';
// 僅預快取首屏必備核心檔案（成績/後台/地圖/350KB Logo 改由 fetch 執行期按需快取，大幅瘦身首屏安裝流量）
const CORE_ASSETS = [
  './',
  './index.html',
  './public.html',
  './assets/tailwind.min.css?v=8.0.25-20261225i',
  './config.js?v=8.0.25-20261225i',
  './js/tur-core.js?v=8.0.25-20261225i',
  './js/tur-app.js?v=8.0.25-20261225i',
  './manifest.webmanifest?v=8.0.25-20261225i',
  './assets/icon-180.png?v=6.3-icon2',
  './assets/icon-192.png?v=6.3-icon2',
  './assets/icon-512.png?v=6.3-icon2'
];

self.addEventListener('install', (event) => {
  // 預快取時強制繞過瀏覽器舊 HTTP 快取（cache: 'reload'），安裝完畢立即 skipWaiting 接管，避免手機卡舊版
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(
        CORE_ASSETS.map((url) => fetch(new Request(url, { cache: 'reload' }))
          .then((res) => (res && res.ok ? cache.put(url, res) : null))
          .catch(() => null))
      ))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('message', (event) => {
  if (event && event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => (k.startsWith('tur-run-manager-') || k.startsWith('tur-timing-king-')) && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // 僅處理同源靜態資源；外部 API（如 GAS、CDN）與同源 /api/ Serverless 金流端點一律直連網路不快取
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // 分流快取策略：
  // 1. manifest.webmanifest 與 HTML 導覽頁 → Network-First（永遠優先取得最新版，斷網自動回退快取）
  // 2. 帶版本號 ?v= 或 /assets/ /js/ 靜態資源 → Cache-First（二次開啟 App < 200ms 秒開）
  const isManifestReq = url.pathname.endsWith('/manifest.webmanifest');
  const isVersionedAsset = !isManifestReq && (url.search.includes('v=') || url.pathname.startsWith('/assets/') || url.pathname.startsWith('/js/'));
  if (isVersionedAsset && req.mode !== 'navigate') {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => caches.match(req, { ignoreSearch: true }).then((fb) => fb || Response.error()));
      })
    );
    return;
  }

  const fetchOpts = (req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html'))
    ? { cache: 'no-cache' }
    : undefined;
  event.respondWith(
    (fetchOpts ? fetch(req, fetchOpts) : fetch(req))
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match(req, { ignoreSearch: true })).then((cached) => {
        if (cached) return cached;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      }))
  );
});
