import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

WORKSPACE = Path(__file__).resolve().parent.parent
ASSETS_DIR = WORKSPACE / "assets"
OUT_HTML = WORKSPACE / "video-studio" / "tutorials" / "payuni_guide_print.html"
OUT_PDF = WORKSPACE / "跑管家v8.0.23_統一金流設定教學.pdf"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def img_uri(path: Path) -> str:
    if not path.exists():
        return ""
    mime = "image/png" if path.suffix.lower() == ".png" else "image/jpeg"
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def build_html() -> str:
    logo_uri = img_uri(ASSETS_DIR / "tur-logo-official.png")
    return f"""<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
<meta charset="UTF-8" />
<title>跑管家 v8.0.23 統一金流（PAYUNi）設定教學</title>
<style>
  @page {{
    size: A4 portrait;
    margin: 14mm 14mm 15mm 14mm;
  }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    font-family: "Microsoft JhengHei", "Noto Sans TC", "PingFang TC", "Segoe UI", sans-serif;
    color: #0f172a;
    font-size: 9.6pt;
    line-height: 1.56;
    background: #ffffff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }}
  code {{
    font-family: "Consolas", "Cascadia Mono", monospace;
    background: #f1f5f9;
    color: #0f172a;
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 8.6pt;
    border: 1px solid #cbd5e1;
  }}

  /* Header Hero */
  .hero {{
    background: linear-gradient(135deg, #061830 0%, #0e3463 58%, #07203d 100%);
    color: #ffffff;
    border-radius: 10px;
    padding: 16px 20px;
    margin-bottom: 14px;
    border-bottom: 4px solid #f59e0b;
  }}
  .hero-top {{
    display: flex; align-items: center; justify-content: space-between;
    margin-bottom: 10px;
  }}
  .hero-brand {{ display: flex; align-items: center; gap: 10px; }}
  .hero-brand img {{ height: 32px; width: auto; }}
  .hero-brand span {{ font-size: 9.5pt; font-weight: 800; color: #bae6fd; }}
  .hero-pill {{
    background: linear-gradient(90deg, #fbbf24, #f97316);
    color: #091322; font-weight: 900; font-size: 8.8pt;
    padding: 3px 12px; border-radius: 999px;
  }}
  .hero h1 {{ font-size: 20pt; font-weight: 900; letter-spacing: 0.02em; margin-bottom: 4px; }}
  .hero p {{ font-size: 9.6pt; color: #cbd5e1; }}

  /* Flow Diagram */
  .flow-box {{
    background: #f8fafc;
    border: 1.5px solid #cbd5e1;
    border-radius: 9px;
    padding: 11px 12px;
    margin: 10px 0 12px 0;
    page-break-inside: avoid;
  }}
  .flow-title {{ font-size: 9.4pt; font-weight: 900; color: #0b2447; margin-bottom: 8px; text-align: center; }}
  .flow-row {{
    display: grid; grid-template-columns: 1fr auto 1fr auto 1fr auto 1fr;
    gap: 6px; align-items: center;
  }}
  .f-node {{
    background: #ffffff; border: 1.5px solid #0284c7; border-radius: 8px;
    padding: 7px 6px; text-align: center;
  }}
  .f-node.n2 {{ border-color: #6366f1; }}
  .f-node.n3 {{ border-color: #10b981; }}
  .f-node.n4 {{ border-color: #f59e0b; }}
  .f-node strong {{ display: block; font-size: 9pt; color: #0f172a; margin-bottom: 2px; }}
  .f-node span {{ display: block; font-size: 7.6pt; color: #475569; line-height: 1.3; }}
  .f-arrow {{ font-size: 13pt; font-weight: 900; color: #64748b; }}

  h2 {{
    font-size: 11.8pt; font-weight: 900; color: #0b2447;
    border-left: 4px solid #f59e0b;
    padding: 2px 0 2px 9px;
    margin: 14px 0 7px 0;
    background: #f8fafc;
    page-break-after: avoid;
  }}
  h3 {{
    font-size: 10.2pt; font-weight: 800; color: #1e3a8a;
    margin: 9px 0 4px 0;
    page-break-after: avoid;
  }}
  p {{ margin-bottom: 5px; }}
  ul, ol {{ margin: 4px 0 8px 18px; }}
  li {{ margin-bottom: 3px; }}
  .page-break {{ page-break-before: always; }}

  table {{
    width: 100%; border-collapse: collapse; margin: 7px 0 11px 0;
    font-size: 8.6pt; page-break-inside: avoid;
  }}
  th {{
    background: #0f172a; color: #ffffff; font-weight: 800;
    text-align: left; padding: 6px 8px; border: 1px solid #334155;
  }}
  td {{
    padding: 5.5px 8px; border: 1px solid #cbd5e1; vertical-align: top;
  }}
  tr:nth-child(even) td {{ background: #f8fafc; }}
  td.c, th.c {{ text-align: center; }}

  .callout {{
    border-radius: 7px; padding: 8px 11px; margin: 7px 0 10px 0;
    font-size: 8.9pt; page-break-inside: avoid;
  }}
  .callout.info {{ background: #eff6ff; border-left: 4px solid #2563eb; color: #1e3a8a; }}
  .callout.warn {{ background: #fffbeb; border-left: 4px solid #f59e0b; color: #78350f; }}
  .callout.danger {{ background: #fef2f2; border-left: 4px solid #dc2626; color: #7f1d1d; }}
  .callout.ok {{ background: #ecfdf5; border-left: 4px solid #10b981; color: #065f46; }}

  .step-grid {{
    display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 7px 0 10px 0;
    page-break-inside: avoid;
  }}
  .step-box {{
    border: 1.5px solid #cbd5e1; border-top: 3.5px solid #0284c7;
    border-radius: 8px; padding: 8px 10px; background: #f8fafc;
  }}
  .step-box strong {{ display: block; font-size: 9.4pt; color: #0b2447; margin-bottom: 3px; }}
  .step-box span {{ font-size: 8.5pt; color: #334155; }}
</style>
</head>
<body>

<div class="hero">
  <div class="hero-top">
    <div class="hero-brand">
      <img src="{logo_uri}" alt="TUR" />
      <span>TUR 台灣超級跑者｜跑管家系統維運專刊</span>
    </div>
    <span class="hero-pill">v8.0.23 多商戶加密版</span>
  </div>
  <h1>💳 跑管家｜統一金流（PAYUNi）設定教學指南</h1>
  <p>從統一金流申請、GAS 靜態加密、Vercel Serverless 部署、承辦人多商戶設定到 Sandbox 驗收上線一次搞懂</p>
</div>

<h2>一、系統交易與多商戶安全架構總覽</h2>
<p>跑管家 v8.0.23 採用「<strong>一活動一商店</strong>」多商戶動態金鑰架構，承辦人金鑰絕不暴露於前端瀏覽器，並於後端自動完成金額防竄改檢核與秒級銷帳配號：</p>

<div class="flow-box">
  <div class="flow-title">🔐 跑管家 × 統一金流（PAYUNi UPP）四層加密交易流程</div>
  <div class="flow-row">
    <div class="f-node"><strong>① 前端 PWA</strong><span>送出 eventId＋orderId<br/>（全程不含金鑰）</span></div>
    <div class="f-arrow">⇄</div>
    <div class="f-node n2"><strong>② Vercel API</strong><span>/api/payuni-checkout<br/>/api/payuni-webhook</span></div>
    <div class="f-arrow">⇄</div>
    <div class="f-node n3"><strong>③ GAS 後端</strong><span>EventPayuniSecrets<br/>ENC: 加密與秒級配號</span></div>
    <div class="f-arrow">⇄</div>
    <div class="f-node n4"><strong>④ 統一金流 UPP</strong><span>AES-256-GCM 加密<br/>SHA-256 雙向驗簽</span></div>
  </div>
</div>

<ul>
  <li><strong>專區 5 唯讀 Notify URL 與還原防假性開通</strong>：管理員可於專區 5 一鍵複製全站共用 Notify URL；備份 JSON 絕不含明文金鑰，單場或全庫還原時若雲端查無金鑰，系統自動重置 <code>payuniConfigured = false</code> 並提醒承辦人回專區 1 補填。</li>
  <li><strong>後端靜態加密（<code>ENC:</code>）</strong>：各活動專屬 <code>HashKey</code> / <code>HashIV</code> 存入專用表 <code>EventPayuniSecrets</code> 並加密儲存，所有公開 API 與備份 JSON 皆自動剝除。</li>
  <li><strong>嚴格入帳判定</strong>：Webhook 必須同時驗證簽章正確、<code>Status === 'SUCCESS'</code> 且 <code>TradeStatus === '1'</code>，徹底杜絕 ATM／超商取號（<code>TradeStatus=0</code>）誤判為已付款。</li>
</ul>

<h2>二、事前準備：取得統一金流 3 組金鑰</h2>
<p>請先於統一金流商戶後台取得下列 3 組資料（<strong>測試環境 Sandbox</strong> 與 <strong>正式環境 Production</strong> 之金鑰彼此獨立，請分開保存）：</p>
<table>
  <thead>
    <tr><th style="width:24%;">金鑰欄位</th><th style="width:24%;">格式與長度規格</th><th>統一金流後台查詢位置</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>MerID（商店代號）</strong></td><td>英數字串（如 <code>U00000001</code>）</td><td>商店管理 → 商店資料 → 商店代號</td></tr>
    <tr><td><strong>HashKey</strong></td><td><strong>嚴格 32 bytes</strong>（32 碼英數）</td><td>商店管理 → 串接金鑰（API Key）</td></tr>
    <tr><td><strong>HashIV</strong></td><td><strong>嚴格 16 bytes</strong>（16 碼英數）</td><td>商店管理 → 串接金鑰（API Key）</td></tr>
  </tbody>
</table>
<div class="callout info">
  <strong>🌐 系統內建端點（免手動輸入）：</strong>測試環境自動指向 <code>https://sandbox-api.payuni.com.tw/api/upp</code>；正式環境自動指向 <code>https://api.payuni.com.tw/api/upp</code>。
</div>

<div class="page-break"></div>
<h2>三、管理員一次性基礎建置（GAS ＋ Vercel）</h2>
<h3>步驟 1｜產生內部伺服器溝通密鑰（<code>INTERNAL_API_SECRET</code>）</h3>
<p>請自行產生一組 <strong>32 碼以上高強度隨機英數字串</strong>（例如 <code>tur_sec_9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c</code>），用來保護 Vercel ⇄ GAS 的內部金鑰查詢與銷帳呼叫，兩端必須<strong>完全相同、前後無空白</strong>。</p>

<h3>步驟 2｜設定 Google Apps Script（GAS）指令碼屬性</h3>
<ol>
  <li>開啟 Google 試算表 → <strong>擴充功能 → Apps Script</strong>，貼入最新 <code>Code.gs</code> 並執行一次 <code>setupSheets</code>（自動建立 <code>EventPayuniSecrets</code> 表）。</li>
  <li>點擊左側「⚙️ <strong>專案設定</strong>」→ 滑至底部「<strong>指令碼屬性</strong>」→ 新增下列屬性並儲存：</li>
</ol>
<table>
  <thead>
    <tr><th style="width:28%;">指令碼屬性名稱</th><th class="c" style="width:14%;">必填</th><th>設定說明</th></tr>
  </thead>
  <tbody>
    <tr><td><code>INTERNAL_API_SECRET</code></td><td class="c"><strong>必填</strong></td><td>填入步驟 1 產生之 32+ 碼密鑰（須與 Vercel 完全一致）</td></tr>
    <tr><td><code>SECRET_ENC_KEY</code></td><td class="c">選填（建議）</td><td>獨立的 32 碼靜態加密主金鑰（未設定時自動由 <code>INTERNAL_API_SECRET</code> 安全衍生）</td></tr>
  </tbody>
</table>
<p>確認已將 GAS 部署為「網頁應用程式」（執行身分：<strong>我</strong>；誰可以存取：<strong>所有人</strong>）並複製 <code>/exec</code> 網址。</p>

<h3>步驟 3｜設定 Vercel 專案環境變數</h3>
<p>將本專案部署於 <strong>Vercel</strong>（自動掛載 <code>/api/payuni-checkout</code> 與 <code>/api/payuni-webhook</code>），進入專案 <strong>Settings → Environment Variables</strong> 新增以下變數：</p>
<table>
  <thead>
    <tr><th style="width:26%;">Vercel 環境變數</th><th class="c" style="width:14%;">必填</th><th>設定說明</th></tr>
  </thead>
  <tbody>
    <tr><td><code>GAS_WEBAPP_URL</code></td><td class="c"><strong>必填</strong></td><td>步驟 2 複製之 GAS 網頁應用程式 <code>/exec</code> 完整網址</td></tr>
    <tr><td><code>INTERNAL_API_SECRET</code></td><td class="c"><strong>必填</strong></td><td>與 GAS 指令碼屬性完全一致的內部伺服器密鑰</td></tr>
    <tr><td><code>PUBLIC_SITE_URL</code></td><td class="c">選填（建議）</td><td>正式站點網址（如 <code>https://tur-runner.vercel.app</code>，末尾不加 <code>/</code>），用於組裝 <code>ReturnURL</code></td></tr>
    <tr><td><code>PAYUNI_NOTIFY_URL</code></td><td class="c">選填</td><td>背景通知網址，預設自動使用 <code>&#36;&#123;PUBLIC_SITE_URL&#125;/api/payuni-webhook</code></td></tr>
    <tr><td><code>PAYUNI_HASH_KEY</code> / <code>_IV</code></td><td class="c">選填（備援）</td><td>僅作向下相容備援；多商戶架構下由 GAS 依活動動態提供，一般免填</td></tr>
  </tbody>
</table>
<div class="callout warn">
  <strong>⚠️ 重要提醒：</strong>每次修改 Vercel 環境變數後，必須至 <strong>Deployments → Redeploy</strong> 重新部署才會生效！
</div>

<h2>四、承辦人各活動金流設定（每場賽事獨立設定）</h2>
<p>管理員完成第三章一次性建置後，往後每位承辦人即可直接在後台幫自己的活動開通統一金流：</p>
<div class="step-grid">
  <div class="step-box"><strong>1. 進入活動明細</strong><span>登入「👤 承辦人」→ 賽事管理 → 專區 1 → 點選活動「⚙️ 進入細部管理 → 階段 1 活動明細」。</span></div>
  <div class="step-box"><strong>2. 切換線上金流</strong><span>於收款方式切換為「<b>💳 線上金流（統一金流 PAYUNi）</b>」，即展開商店金鑰欄位。</span></div>
  <div class="step-box"><strong>3. 填入商店代號與金鑰</strong><span>依序填入 <code>MerID</code>、32 碼 <code>HashKey</code>、16 碼 <code>HashIV</code>，測試期先選 <code>sandbox</code>。</span></div>
  <div class="step-box"><strong>4. 儲存自動靜態加密</strong><span>按儲存後 GAS 自動加密寫入 <code>EventPayuniSecrets</code>，畫面僅顯示遮罩 <code>****XXXX</code> 確保安全。</span></div>
</div>
<ul>
  <li><strong>多場聯合報名規則</strong>：選手勾選多場活動合併結帳時，系統會強制核對所有場次的 <code>MerID</code> 必須相同，若跨不同收款商店將自動攔截並提示分開結帳。</li>
  <li><strong>訂單編號限制</strong>：統一金流規定 <code>MerTradeNo</code> 上限為 20 碼，系統預設自動產生合規單號。</li>
</ul>

<h2>五、Sandbox 測試驗收 5 步驟（正式開賣前必做）</h2>
<ol>
  <li><strong>確認測試環境</strong>：該場活動 <code>payuniMode</code> 設為 <code>sandbox</code>，並已填入統一金流測試後台的 <code>MerID / HashKey / HashIV</code>。</li>
  <li><strong>前台模擬報名</strong>：以會員身分報名該測試活動，送出後點「💳 前往統一金流付款」。</li>
  <li><strong>核對跳轉畫面</strong>：確認順利導向 <code>sandbox-api.payuni.com.tw/api/upp</code>，且商品名稱與應繳金額完全正確。</li>
  <li><strong>測試刷卡與自動銷帳</strong>：使用統一金流官方測試卡號完成付款，確認返回跑管家成功頁，且承辦人「階段 2 名單對帳」於數秒內自動轉為 <strong>已付款（PAID）</strong> 並配發號碼布。</li>
  <li><strong>切換正式上線</strong>：驗收無誤後，回到活動明細將 <code>payuniMode</code> 改為 <code>production</code>，換填 <strong>正式環境</strong> 的 <code>MerID / HashKey / HashIV</code> 並儲存即可開賣！</li>
</ol>

<h2>六、常見錯誤與快速排解（Troubleshooting）</h2>
<table>
  <thead>
    <tr><th style="width:32%;">錯誤訊息／異常現象</th><th style="width:28%;">常見原因</th><th>標準排解方式</th></tr>
  </thead>
  <tbody>
    <tr><td><code>伺服器尚未設定 GAS_WEBAPP_URL 或 INTERNAL_API_SECRET</code></td><td>Vercel 漏填變數或尚未重新部署</td><td>至 Vercel Settings 補齊變數並點擊 <strong>Redeploy</strong></td></tr>
    <tr><td><code>403 Forbidden: INTERNAL_API_SECRET 驗證失敗</code></td><td>GAS 與 Vercel 兩端密鑰不一致</td><td>重新複製相同密鑰貼至兩端，確認前後無空白字元</td></tr>
    <tr><td><code>Invalid PAYUNi HashKey length (expected 32 bytes)</code></td><td>HashKey 非 32 碼或 HashIV 非 16 碼</td><td>重新自統一金流後台複製，檢查是否截斷或多貼換行</td></tr>
    <tr><td><code>Invalid PAYUNi HashInfo signature</code></td><td>測試與正式金鑰混用，或商店代號不符</td><td>確認 <code>sandbox</code> 配測試金鑰、<code>production</code> 配正式金鑰</td></tr>
    <tr><td>刷卡完成但後台未自動銷帳</td><td>Webhook 無法連通，或屬 ATM／超商僅取號（<code>TradeStatus=0</code>）</td><td>檢視 Vercel Logs <code>/api/payuni-webhook</code> 紀錄；確認 <code>PUBLIC_SITE_URL</code> 為公開 HTTPS</td></tr>
  </tbody>
</table>

<div class="callout ok">
  <strong>✅ 上線前最終檢核：</strong>① GAS 已執行 <code>setupSheets</code> 且設妥 <code>INTERNAL_API_SECRET</code> → ② Vercel 已設妥環境變數並 Redeploy → ③ Sandbox 模擬刷卡自動銷帳配號成功 → ④ 正式活動已切換 <code>production</code> 並填入正式環境三組金鑰！
</div>

</body>
</html>
"""


def main():
    OUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    OUT_HTML.write_text(build_html(), encoding="utf-8")

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME_PATH,
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        page = browser.new_page()
        page.goto(OUT_HTML.as_uri(), wait_until="load")
        page.wait_for_timeout(500)

        header_tpl = """
        <div style="width:100%; font-family:'Microsoft JhengHei',sans-serif; font-size:7.5pt; color:#64748b;
                    padding:0 14mm; display:flex; justify-content:space-between; border-bottom:0.5px solid #cbd5e1; padding-bottom:3px;">
          <span>跑管家 v8.0.23｜統一金流（PAYUNi）設定教學指南</span>
          <span>多商戶靜態加密架構</span>
        </div>
        """
        footer_tpl = """
        <div style="width:100%; font-family:'Microsoft JhengHei',sans-serif; font-size:7.5pt; color:#64748b;
                    padding:0 14mm; display:flex; justify-content:space-between; border-top:0.5px solid #cbd5e1; padding-top:3px;">
          <span>TUR 台灣超級跑者（Taiwan Ultra Runners）</span>
          <span>第 <span class="pageNumber"></span> / <span class="totalPages"></span> 頁</span>
        </div>
        """
        page.pdf(
            path=str(OUT_PDF),
            format="A4",
            print_background=True,
            display_header_footer=True,
            header_template=header_tpl,
            footer_template=footer_tpl,
            margin={"top": "14mm", "bottom": "15mm", "left": "14mm", "right": "14mm"},
        )
        browser.close()

    kb = OUT_PDF.stat().st_size / 1024
    print(f"[PDF OK] {OUT_PDF.name} ({kb:.1f} KB)")


if __name__ == "__main__":
    main()
