/**
 * ============================================================================
 * 跑管家｜TUR 台灣超級跑者 路跑賽事管理系統 雲端連線設定檔 (config.js)
 * ============================================================================
 * 說明：
 * 1. 可於系統「四、後台管理 → 五、資料庫專區 → 📋 複製 config.js」一鍵產生並貼上本檔。
 * 2. 系統讀取順序：本機瀏覽器設定 (localStorage) ＞ 本檔 (window.TUR_CONFIG) ＞ 內建預設值。
 * 3. 部署於網頁空間後，所有現場新手機免手動輸入網址即可自動套用本設定。
 * ============================================================================
 */
window.TUR_CONFIG = {
  gasUrl: '',
  defaultSyncMode: 'cloud', // 'cloud' (🌐 雲端連線) | 'offline' (📴 單機離線)
  enableLiveMap: true,      // 設為 false 即可一鍵完全隱藏全站即時地圖功能（無痛關閉）
  mapProvider: 'auto',      // 'auto' (有填 Key 用 Google，無 Key 自動用免費 OSM) | 'osm' | 'google'
  googleMapsApiKey: '',     // 選填：Google Maps JavaScript API Key（未填時自動啟用免費台灣/OSM 圖資）
  allowPublicMapSwitch: true, // 有填 Google Key 時，允許民眾在地圖右上角自由切換 Google / 免費圖資
  mapPollSeconds: 30,       // 公開即時地圖背景刷新秒數（預設 30 秒，內建防併發快取）
  version: 'v8.0.21'
};
