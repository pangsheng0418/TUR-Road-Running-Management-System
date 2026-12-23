import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

WORKSPACE = Path(__file__).resolve().parent.parent
MEDIA_DIR = WORKSPACE / "video-studio" / "tutorials" / "media"
ASSETS_DIR = WORKSPACE / "assets"
OUT_HTML = WORKSPACE / "video-studio" / "tutorials" / "manual_v8_0_21_print.html"
OUT_PDF = WORKSPACE / "跑管家v8.0.23_詳細操作說明書.pdf"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def img_uri(path: Path) -> str:
    if not path.exists():
        return ""
    mime = "image/png" if path.suffix.lower() == ".png" else "image/jpeg"
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def fig(filename: str, caption: str, max_h: str = "245px") -> str:
    uri = img_uri(MEDIA_DIR / filename)
    if not uri:
        return ""
    return f"""
    <figure class="fig">
      <div class="fig-frame"><img src="{uri}" style="max-height:{max_h};" /></div>
      <figcaption>{caption}</figcaption>
    </figure>
    """


def fig_pair(f1: str, c1: str, f2: str, c2: str, max_h: str = "195px") -> str:
    u1 = img_uri(MEDIA_DIR / f1)
    u2 = img_uri(MEDIA_DIR / f2)
    return f"""
    <div class="fig-pair">
      <figure class="fig">
        <div class="fig-frame"><img src="{u1}" style="max-height:{max_h};" /></div>
        <figcaption>{c1}</figcaption>
      </figure>
      <figure class="fig">
        <div class="fig-frame"><img src="{u2}" style="max-height:{max_h};" /></div>
        <figcaption>{c2}</figcaption>
      </figure>
    </div>
    """


def build_html() -> str:
    logo_uri = img_uri(ASSETS_DIR / "tur-logo-official.png")
    hero_uri = img_uri(ASSETS_DIR / "hero-runner.png")
    home_desk = img_uri(MEDIA_DIR / "home_desktop.png")
    home_mob = img_uri(MEDIA_DIR / "home_mobile.png")

    return f"""<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
<meta charset="UTF-8" />
<title>跑管家 v8.0.23 詳細操作說明書</title>
<style>
  @page {{
    size: A4 portrait;
    margin: 15mm 14mm 16mm 14mm;
  }}
  @page :first {{
    margin: 0;
  }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    font-family: "Microsoft JhengHei", "Noto Sans TC", "PingFang TC", "Segoe UI", sans-serif;
    color: #0f172a;
    font-size: 9.8pt;
    line-height: 1.58;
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
    font-size: 8.8pt;
    border: 1px solid #e2e8f0;
  }}

  /* ==================== COVER PAGE ==================== */
  .cover {{
    width: 210mm;
    height: 297mm;
    position: relative;
    overflow: hidden;
    background: linear-gradient(155deg, #061830 0%, #0b2a52 46%, #051124 100%);
    color: #ffffff;
    padding: 20mm 18mm 18mm 18mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    page-break-after: always;
  }}
  .cover-grid {{
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(56, 189, 248, 0.07) 1px, transparent 1px),
      linear-gradient(90deg, rgba(56, 189, 248, 0.07) 1px, transparent 1px);
    background-size: 14mm 14mm;
    pointer-events: none;
  }}
  .cover-orb1 {{
    position: absolute; width: 130mm; height: 130mm; border-radius: 50%;
    background: radial-gradient(circle, rgba(56,189,248,0.28) 0%, transparent 70%);
    top: -30mm; right: -25mm;
  }}
  .cover-orb2 {{
    position: absolute; width: 120mm; height: 120mm; border-radius: 50%;
    background: radial-gradient(circle, rgba(249,115,22,0.25) 0%, transparent 70%);
    bottom: -30mm; left: -20mm;
  }}
  .cover-top {{
    position: relative; z-index: 2;
    display: flex; align-items: center; justify-content: space-between;
    border-bottom: 1px solid rgba(148,163,184,0.28);
    padding-bottom: 6mm;
  }}
  .cover-brand {{ display: flex; align-items: center; gap: 4mm; }}
  .cover-brand img {{ height: 15mm; width: auto; }}
  .cover-brand-txt {{ font-size: 11pt; font-weight: 800; color: #bae6fd; letter-spacing: 0.06em; }}
  .cover-ver {{
    background: linear-gradient(90deg, #fbbf24, #f97316);
    color: #091322; font-weight: 900; font-size: 10pt;
    padding: 2mm 5mm; border-radius: 999px;
  }}
  .cover-main {{ position: relative; z-index: 2; margin-top: 6mm; }}
  .cover-kicker {{
    display: inline-block; font-size: 10pt; font-weight: 800;
    color: #7dd3fc; letter-spacing: 0.12em; margin-bottom: 3mm;
  }}
  .cover-title {{
    font-size: 32pt; font-weight: 900; line-height: 1.18;
    letter-spacing: 0.02em; margin-bottom: 4mm;
  }}
  .cover-title span {{
    background: linear-gradient(90deg, #38bdf8, #fbbf24, #fb923c);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }}
  .cover-sub {{
    font-size: 12.5pt; color: #cbd5e1; font-weight: 600; margin-bottom: 7mm;
  }}
  .cover-roles {{
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; margin-bottom: 8mm;
  }}
  .role-chip {{
    background: rgba(15, 34, 62, 0.85);
    border: 1px solid rgba(56, 189, 248, 0.42);
    border-radius: 3mm; padding: 3mm 3.5mm; text-align: center;
  }}
  .role-chip strong {{ display: block; font-size: 10pt; color: #ffffff; margin-bottom: 1mm; }}
  .role-chip span {{ font-size: 8pt; color: #94a3b8; }}
  .cover-preview {{
    position: relative; z-index: 2;
    display: grid; grid-template-columns: 1.55fr 0.65fr; gap: 4mm; align-items: end;
    margin-bottom: 6mm;
  }}
  .cover-shot {{
    border-radius: 3.5mm; overflow: hidden;
    border: 1.5px solid rgba(148,163,184,0.45);
    box-shadow: 0 10px 26px rgba(0,0,0,0.55);
    background: #0f172a;
  }}
  .cover-shot img {{ width: 100%; height: 68mm; object-fit: cover; object-position: top; display: block; }}
  .cover-shot.mob img {{ height: 68mm; object-fit: cover; object-position: top; }}
  .cover-highlights {{
    position: relative; z-index: 2;
    background: rgba(7, 22, 44, 0.86);
    border: 1px solid rgba(251, 191, 36, 0.48);
    border-radius: 3.5mm; padding: 4.5mm 5.5mm;
  }}
  .cover-highlights h4 {{
    font-size: 10pt; font-weight: 900; color: #fde68a; margin-bottom: 2.5mm;
  }}
  .cover-hl-grid {{
    display: grid; grid-template-columns: 1fr 1fr; gap: 2mm 5mm;
    font-size: 8.6pt; color: #e2e8f0;
  }}
  .cover code {{
    background: rgba(56, 189, 248, 0.18);
    color: #fde68a;
    border: 1px solid rgba(251, 191, 36, 0.45);
  }}
  .cover-footer {{
    position: relative; z-index: 2;
    display: flex; justify-content: space-between; align-items: center;
    font-size: 8.5pt; color: #94a3b8;
    border-top: 1px solid rgba(148,163,184,0.25); padding-top: 4mm;
  }}

  /* ==================== CONTENT PAGES ==================== */
  .part-banner {{
    background: linear-gradient(135deg, #0b2447 0%, #19376d 100%);
    color: #ffffff;
    border-left: 5px solid #f59e0b;
    border-radius: 8px;
    padding: 10px 14px;
    margin: 16px 0 12px 0;
    page-break-after: avoid;
  }}
  .part-banner.runner {{ border-left-color: #10b981; }}
  .part-banner.operator {{ border-left-color: #f97316; }}
  .part-banner.organizer {{ border-left-color: #6366f1; }}
  .part-banner.admin {{ border-left-color: #0ea5e9; }}
  .part-kicker {{ font-size: 8pt; font-weight: 800; color: #bae6fd; letter-spacing: 0.08em; }}
  .part-title {{ font-size: 15pt; font-weight: 900; margin-top: 2px; }}

  h2 {{
    font-size: 12pt; font-weight: 900; color: #0b2447;
    border-bottom: 2px solid #e2e8f0;
    padding-bottom: 4px;
    margin: 14px 0 8px 0;
    page-break-after: avoid;
  }}
  h3 {{
    font-size: 10.4pt; font-weight: 800; color: #1e3a8a;
    margin: 10px 0 5px 0;
    page-break-after: avoid;
  }}
  p {{ margin-bottom: 6px; }}
  ul, ol {{ margin: 4px 0 8px 18px; }}
  li {{ margin-bottom: 3px; }}

  .page-break {{ page-break-before: always; }}
  .avoid-break {{ page-break-inside: avoid; break-inside: avoid; }}

  /* Tables */
  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 12px 0;
    font-size: 8.8pt;
    page-break-inside: avoid;
  }}
  th {{
    background: #0f172a;
    color: #ffffff;
    font-weight: 800;
    text-align: left;
    padding: 6px 8px;
    border: 1px solid #334155;
  }}
  td {{
    padding: 5.5px 8px;
    border: 1px solid #cbd5e1;
    vertical-align: top;
  }}
  tr:nth-child(even) td {{ background: #f8fafc; }}
  td.c, th.c {{ text-align: center; }}

  /* Callout Boxes */
  .callout {{
    border-radius: 7px;
    padding: 8px 11px;
    margin: 8px 0 10px 0;
    font-size: 9pt;
    page-break-inside: avoid;
  }}
  .callout.info {{ background: #eff6ff; border-left: 4px solid #2563eb; color: #1e3a8a; }}
  .callout.warn {{ background: #fffbeb; border-left: 4px solid #f59e0b; color: #78350f; }}
  .callout.danger {{ background: #fef2f2; border-left: 4px solid #dc2626; color: #7f1d1d; }}
  .callout.ok {{ background: #ecfdf5; border-left: 4px solid #10b981; color: #065f46; }}
  .callout strong {{ font-weight: 900; }}

  /* Figures */
  .fig {{
    margin: 8px 0 11px 0;
    text-align: center;
    page-break-inside: avoid;
  }}
  .fig-frame {{
    display: inline-block;
    border: 1.5px solid #cbd5e1;
    border-radius: 8px;
    overflow: hidden;
    background: #0f172a;
    box-shadow: 0 3px 10px rgba(15, 23, 42, 0.12);
  }}
  .fig-frame img {{
    display: block;
    max-width: 100%;
    height: auto;
    object-fit: contain;
  }}
  figcaption {{
    font-size: 8.3pt;
    color: #475569;
    font-weight: 700;
    margin-top: 4px;
  }}
  .fig-pair {{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin: 8px 0 11px 0;
    page-break-inside: avoid;
  }}
  .fig-pair .fig {{ margin: 0; }}

  /* TOC Cards */
  .toc-grid {{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
    margin: 10px 0 14px 0;
  }}
  .toc-card {{
    border: 1.5px solid #cbd5e1;
    border-top: 4px solid #0284c7;
    border-radius: 8px;
    padding: 9px 11px;
    background: #f8fafc;
    page-break-inside: avoid;
  }}
  .toc-card.c-run {{ border-top-color: #10b981; }}
  .toc-card.c-op {{ border-top-color: #f97316; }}
  .toc-card.c-org {{ border-top-color: #6366f1; }}
  .toc-card.c-adm {{ border-top-color: #0ea5e9; }}
  .toc-card.c-app {{ border-top-color: #64748b; }}
  .toc-num {{ font-size: 8pt; font-weight: 900; color: #64748b; }}
  .toc-title {{ font-size: 10.5pt; font-weight: 900; color: #0f172a; margin: 2px 0 5px 0; }}
  .toc-card ul {{ margin: 0 0 0 15px; font-size: 8.6pt; color: #334155; }}

  /* Checklist Grid */
  .chk-grid {{
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 9px;
    margin: 8px 0;
    page-break-inside: avoid;
  }}
  .chk-col {{
    border: 1.5px solid #cbd5e1;
    border-top: 4px solid #0f172a;
    border-radius: 8px;
    padding: 9px 10px;
    background: #f8fafc;
  }}
  .chk-col h4 {{ font-size: 9.8pt; font-weight: 900; color: #0b2447; margin-bottom: 5px; }}
  .chk-col ul {{ margin: 0 0 0 15px; font-size: 8.5pt; }}
</style>
</head>
<body>

<!-- ==================== COVER PAGE ==================== -->
<section class="cover">
  <div class="cover-grid"></div>
  <div class="cover-orb1"></div>
  <div class="cover-orb2"></div>

  <div class="cover-top">
    <div class="cover-brand">
      <img src="{logo_uri}" alt="TUR 台灣超級跑者" />
      <div class="cover-brand-txt">TUR 台灣超級跑者｜路跑賽事管理系統</div>
    </div>
    <div class="cover-ver">v8.0.23 · 2026-12 強化版</div>
  </div>

  <div class="cover-main">
    <div class="cover-kicker">OFFICIAL OPERATIONS MANUAL</div>
    <div class="cover-title">跑管家 <span>v8.0.23</span><br />詳細操作說明書</div>
    <div class="cover-sub">涵蓋四層角色權限・全流程實機操作圖解・計時防呆・DNF 定位導航・部署維護指南</div>

    <div class="cover-roles">
      <div class="role-chip"><strong>🏃 跑者／團長</strong><span>報名・協作團報・自助報到</span></div>
      <div class="role-chip"><strong>📡 現場作業員</strong><span>發卡・NFC 計時・斷網補傳</span></div>
      <div class="role-chip"><strong>🏟️ 賽事承辦人</strong><span>五階段把關・LOCK・發證</span></div>
      <div class="role-chip"><strong>🛡️ 最高管理員</strong><span>帳號・歷年歸戶・資料庫部署</span></div>
    </div>

    <div class="cover-preview">
      <div class="cover-shot"><img src="{home_desk}" alt="跑管家桌機大廳" /></div>
      <div class="cover-shot mob"><img src="{home_mob}" alt="跑管家手機大廳" /></div>
    </div>

    <div class="cover-highlights">
      <h4>✨ 2026-12 最新 v8.0.23 六大強化重點</h4>
      <div class="cover-hl-grid">
        <div>1. <strong>雲端校時與順序防呆</strong>：RTT/2 補償誤差，前後端紅黃燈攔截異常時間。</div>
        <div>2. <strong>DNF 選填 GPS 定位導航</strong>：12 秒紅底警示＋授權端一鍵 Google Maps 導航。</div>
        <div>3. <strong>協作團報防重複開團</strong>：同活動限開一團、攔截跨團加入、支援取消重開。</div>
        <div>4. <strong>雙軌降組與趣味鼓勵證書</strong>：賽前／賽中獨立開關，棄賽與降組核發趣味官章。</div>
        <div>5. <strong>單場深連結與遮蔽名單</strong>：<code>?event=</code> 分享、配號自動公告姓名遮蔽名單。</div>
        <div>6. <strong>GPX 自動抽稀與金流加密</strong>：自動抽稀 400～800 點、金鑰 <code>ENC:</code> 靜態加密。</div>
      </div>
    </div>
  </div>

  <div class="cover-footer">
    <span>發行單位：TUR 台灣超級跑者（Taiwan Ultra Runners）</span>
    <span>文件版本：v8.0.23 詳細操作說明書（2026 年 12 月編印）</span>
  </div>
</section>

<!-- ==================== TOC & OVERVIEW ==================== -->
<h2>📑 目錄與角色閱讀導覽</h2>
<p>本手冊為「跑管家 v8.0.23」完整操作與維運參考書。不同角色可依下表快速翻閱對應章節：</p>

<div class="toc-grid">
  <div class="toc-card">
    <div class="toc-num">PART 01 · 全體適用</div>
    <div class="toc-title">系統總覽、PWA 安裝與四層權限</div>
    <ul>
      <li>五大主入口與按需極速載入架構</li>
      <li>Android / iPhone 桌面安裝與高對比</li>
      <li>四層角色權限矩陣與資安防護</li>
    </ul>
  </div>
  <div class="toc-card c-run">
    <div class="toc-num">PART 02 · 跑者／團長</div>
    <div class="toc-title">選手報名、專區與成績證書</div>
    <ul>
      <li>個人報名、多場聯報與 45 分鐘查改</li>
      <li>協作式線上團報 3 步驟與防呆</li>
      <li>選手專區（NFC 報到／DNF／雙軌降組）</li>
      <li>即時戰情室、動態地圖、歷年與證書</li>
    </ul>
  </div>
  <div class="toc-card c-op">
    <div class="toc-num">PART 03 · 現場志工</div>
    <div class="toc-title">現場作業員執勤操作須知</div>
    <ul>
      <li>三步驟安全進站與單一站點鎖定</li>
      <li>發卡組（WRITER）寫入與舊卡覆寫</li>
      <li>自動校時、紅黃燈防呆與計圈鎖定</li>
      <li>12 秒棄賽導航、斷網補傳與收站檢核</li>
    </ul>
  </div>
  <div class="toc-card c-org">
    <div class="toc-num">PART 04 · 賽事主辦</div>
    <div class="toc-title">承辦人五階段把關與專區 2</div>
    <ul>
      <li>階段 1：活動明細、雙軌降組、GPX 抽稀</li>
      <li>階段 2：對帳入帳、11 欄匯入與配號交棒</li>
      <li>階段 3～4：起跑站點密碼與賽道管制</li>
      <li>階段 5 LOCK 結案與專區 2 報表證書</li>
    </ul>
  </div>
  <div class="toc-card c-adm">
    <div class="toc-num">PART 05 · 最高管理員</div>
    <div class="toc-title">專區 3～5、資料庫與部署指南</div>
    <ul>
      <li>專區 3 帳號管理、專區 4 歷年歸戶</li>
      <li>專區 5 綁定、二次密碼還原、月結瘦身</li>
      <li>13 張核心試算表與 Email 節流規則</li>
      <li>GAS 後端、靜態前端與 PAYUNi 部署</li>
    </ul>
  </div>
  <div class="toc-card c-app">
    <div class="toc-num">PART 06 · 附錄速查</div>
    <div class="toc-title">標準匯入欄位、FAQ 與檢核清單</div>
    <ul>
      <li>11 欄外部已繳費名單欄位速查</li>
      <li>13 欄歷年活動成績匯入欄位速查</li>
      <li>高頻常見問題（FAQ）快速排解</li>
      <li>賽前／賽中／賽後三階段檢核清單</li>
    </ul>
  </div>
</div>

<!-- ==================== PART 1 ==================== -->
<div class="part-banner">
  <div class="part-kicker">PART 01 · SYSTEM OVERVIEW &amp; PERMISSIONS</div>
  <div class="part-title">一、系統總覽、PWA 安裝與四層角色權限</div>
</div>

<h2>1.1 五大主入口模組速覽</h2>
<table>
  <thead>
    <tr><th style="width:18%;">主入口</th><th style="width:18%;">適用對象</th><th>核心功能說明</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>📝 活動報名</strong></td><td>跑者／團長</td><td>切換「🏁 開放報名」與「📦 已結案」；個人／單機團報／協作線上團報／多場聯報、45 分鐘雙因子查改、活動剪影與留言板。</td></tr>
    <tr><td><strong>🏆 成績查詢</strong></td><td>所有人（免登入）</td><td>即時成績戰情室、GPX/KML 動態賽道地圖追蹤、彈性跨年歷年成績查詢、八百壯士英雄榜、官方／客製化與趣味鼓勵證書下載。</td></tr>
    <tr><td><strong>🏃 選手專區</strong></td><td>參賽跑者</td><td>Android NFC 自助寫卡報到、自助查卡、棄賽回報（DNF＋選填 GPS）、雙軌自助申請降組；頂部直達單場即時戰情室。</td></tr>
    <tr><td><strong>📡 站點執勤</strong></td><td>現場作業員</td><td>三步驟安全登入鎖定單一場次與單一站點，執行發卡寫入、NFC 防連刷感應、手動補登、計圈鎖定與 12 秒即時棄賽警示。</td></tr>
    <tr><td><strong>⚙️ 賽事管理</strong></td><td>承辦人／管理員</td><td>專區 1 五階段把關作業、專區 2 已結案報表與證書設計器、最新消息管理、專區 3 帳號、專區 4 歷年匯入、專區 5 資料庫備份。</td></tr>
  </tbody>
</table>

<h2>1.2 PWA 桌面安裝與頂部全域工具列</h2>
<ul>
  <li><strong>Android（Chrome）</strong>：點頁首「<strong>📲 安裝 App</strong>」或瀏覽器選單「安裝應用程式」，即可全螢幕獨立執行並支援 Web NFC 寫卡感應。</li>
  <li><strong>iPhone（Safari）</strong>：點底部「<strong>分享（↑）</strong>」→「<strong>加入主畫面</strong>」→「新增」，建立桌面捷徑。</li>
  <li><strong>頂部工具列</strong>：提供 <code>A / A+ / A++</code> 三段字體縮放、<strong>☀️ 高對比</strong>（全站戶外強光高反差模式）、<strong>🔗 分享</strong>；工作人員登入後展開 <code>📴 單機離線 / 🌐 雲端連線</code> 與 <code>☁️ 同步 (N)</code>。</li>
  <li><strong>按需極速載入（v8.0+）</strong>：前台初始僅載入精簡核心，後台模組（<code>tur-zones.js</code>）、地圖模組（<code>tur-map.js</code>）與 <code>XLSX / JSZip / jsPDF</code> 皆按需動態載入。</li>
</ul>

{fig_pair("home_desktop.png", "圖 1-1：跑管家首頁五大主入口大廳（標準深海藍介面）", "home_outdoor.png", "圖 1-2：一鍵切換「☀️ 戶外強光高對比模式」介面")}

<h2>1.3 四層角色權限矩陣與資安防護</h2>
<table>
  <thead>
    <tr><th>功能模組</th><th class="c">民眾／會員<br/><code>public</code></th><th class="c">作業人員<br/><code>operator</code></th><th class="c">承辦人<br/><code>organizer</code></th><th class="c">最高管理員<br/><code>super_admin</code></th></tr>
  </thead>
  <tbody>
    <tr><td>瀏覽賽事、公告、即時／歷年成績、動態地圖、證書</td><td class="c">✅ 免登入</td><td class="c">🔒 鎖定單站</td><td class="c">✅</td><td class="c">✅</td></tr>
    <tr><td>線上報名（個人／團報／協作／聯報）、活動留言板</td><td class="c">✅ 須登入會員</td><td class="c">—</td><td class="c">✅</td><td class="c">✅</td></tr>
    <tr><td>🏃 選手專區（自助寫卡／查卡／DNF／降組）</td><td class="c">✅</td><td class="c">—</td><td class="c">✅</td><td class="c">✅</td></tr>
    <tr><td>📡 站點執勤（NFC 感應／發卡／補登／12 秒警示）</td><td class="c">❌</td><td class="c">✅ 限指派站點</td><td class="c">✅ 限本人活動</td><td class="c">✅ 全平台</td></tr>
    <tr><td>專區 1（賽事五階段）＆ 專區 2（報表／證書／剪影）</td><td class="c">❌</td><td class="c">❌</td><td class="c">✅ 限本人活動</td><td class="c">✅ 全平台</td></tr>
    <tr><td>📢 最新消息管理（📌 置頂與上下架排程）</td><td class="c">❌</td><td class="c">❌</td><td class="c">✅ 限本人發布</td><td class="c">✅ 全站管理</td></tr>
    <tr><td>專區 3（帳號管理）＆ 專區 4（歷年成績智慧匯入）</td><td class="c">❌</td><td class="c">❌</td><td class="c">❌ 隱藏禁止</td><td class="c">✅ 專屬</td></tr>
    <tr><td>專區 5（GAS 綁定、地圖設定、還原、平台重置）</td><td class="c">❌</td><td class="c">❌</td><td class="c">⚠️ 精簡＋單案下載</td><td class="c">✅ 完整（二次密碼）</td></tr>
  </tbody>
</table>
<div class="callout info">
  <strong>🛡️ 資安與防呆基線：</strong>工作人員採零紀錄工作階段登入（不外洩預設帳密）；強制防弱密碼檢核（攔截 &lt;4 碼、重複字元與連號）；高風險全庫還原／重置須二次密碼＋大寫確認字（<code>RESTORE / RESET</code>）。
</div>

<!-- ==================== PART 2: RUNNER ==================== -->
<div class="part-banner runner page-break">
  <div class="part-kicker">PART 02 · RUNNER &amp; GROUP LEADER GUIDE</div>
  <div class="part-title">二、選手與跑團團長操作指南</div>
</div>

<h2>2.1 會員中心、個人報名、多場聯報與 45 分鐘查改</h2>
<ol>
  <li><strong>瀏覽免會員・報名自動帶入</strong>：瀏覽公告、成績、地圖與證書免登入；點擊報名時引導登入／註冊會員（含身分證字號驗證與飲食習慣 <code>葷 / 素</code> 正規化），往後自動帶入所有基本資料；各組剩餘名額即時連動後台上限。</li>
  <li><strong>單一活動專屬連結 ＆ 遮蔽參賽名單</strong>：每場賽事皆有 <code>?event=&#123;eventId&#125;</code> 深連結與「🔗 複製連結／📤 分享活動」；承辦人確認最終配號後，活動頁自動開放姓名遮蔽（如 <code>王○明</code>）之「📋 參賽名單與注意事項」。</li>
  <li><strong>個人線上報名</strong>：點選組別即可預覽該組專屬路線與軌跡連結；住宿費與運動用品支援自填總金額＋明細備註；送出後進入一頁式唯讀報名確認頁並寄發確認信。</li>
  <li><strong>多場聯合報名</strong>：於「活動報名 → <strong>🛒 聯合報名</strong>」鎖定單一承辦人與金流模式，一次勾選多場賽事並合併單筆匯款，產出唯一合併單號（<code>TURM-</code> / <code>BND-</code>）。</li>
  <li><strong>45 分鐘雙因子查詢與修改</strong>：輸入「身分證／護照」＋「報名序號／團報碼／合併單號／Email 任一項」驗證通過，即可於 45 分鐘安全視窗內修改聯絡資訊（未入帳前可改組別、加購與末五碼；已入帳鎖定費用欄；儲存後自動重寄確認信）。</li>
</ol>

{fig("runner_events.png", "圖 2-1：活動報名清單（開放報名／已結案／單場分享連結／查詢與修改入口）", "240px")}

<h2>2.2 團體報名（單機代填 ＆ 協作式線上團報 3 步驟）</h2>
<p>團體報名（2～50 人，第 1 位為團長）提供「<strong>⚡ 單機一次填寫</strong>」與「<strong>🌐 協作式線上團報</strong>」兩種模式：</p>
<ol>
  <li><strong>步驟 ① 團長線上開團（防重複開團）</strong>：切至「🌐 線上開團」，輸入團名與團長資料（免先填末五碼）→ 產生專屬團報碼（<code>GRP26-XXXX</code>）與 <code>#group/&lt;團報碼&gt;</code> 深連結，一鍵複製 LINE 揪團文案。<strong>同活動每位團長限開一團</strong>（已開團未結單時跳引導彈窗提供「👑 進入原團長管理頁」與「🔗 複製原團報邀請連結」；已正式報名本場者亦不可重複開團）。</li>
  <li><strong>步驟 ② 各地團員自助填報（防跨團重複加入）</strong>：團員點連結進入去個資名單頁自助加入（免填末五碼、自動沿用團長信箱）；若同一身分證已加入同活動其他未結單團報草稿，須先退出原團才可加入新團；送單前憑本人身分證隨時可修改或退出。</li>
  <li><strong>步驟 ③ 團長彙整統一送單（支援取消重開）</strong>：輸入「團報碼＋團長身分證」進入團長管理頁，可核對／編輯／移除／代填長輩；未結單前可點「<strong>🗑️ 取消本次開團</strong>」（若已有團員填報會二次提醒，取消後即可重新開團）；完成統一匯款填入整團末五碼後原子轉正式報名，寄出 1 封全團明細確認信給團長。</li>
</ol>
{fig("runner_group_collab.png", "圖 2-3：協作式線上團報管理中心（團員加入／查詢 ＆ 團長統一結單）", "210px")}

<h2>2.3 選手專區（自助寫卡報到、查卡、棄賽回報與雙軌降組）</h2>
<table>
  <thead>
    <tr><th style="width:24%;">功能頁籤</th><th>適用裝置與標準操作規則</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>✍️ 自助寫卡 / 報到</strong></td><td><strong>Android Chrome（具 NFC）</strong>：輸入姓名與身分證核對配號身分 → 按「👆 啟動感應」輕貼 NTAG 晶片，一次完成寫卡與報到；感應到舊卡直接覆寫免詢問並顯示「✅ 已覆寫並完成報到／寫卡」。（iPhone／無 NFC 跑者請至會場櫃檯由志工協助）</td></tr>
    <tr><td><strong>🔍 自助查詢晶片</strong></td><td>靠卡即讀出卡內寫入之姓名、號碼布、組別與報到狀態，方便開賽前複檢。</td></tr>
    <tr><td><strong>🛑 棄賽回報（DNF）<br/>＋選填 GPS 定位</strong></td><td>輸入身分證與位置／原因，可手動點「<strong>📍 帶入目前 GPS 定位</strong>」（8 秒逾時不阻擋、離線相容；<strong>無 NFC 遠端代辦請留空勿點</strong>）。不論 NFC 或「🤝 無 NFC 代辦棄賽」皆即時寄信通報承辦人（附 Google Maps 導航）並於 12 秒內觸發全站紅底警示。GPS 座標僅限授權人員查看，公開戰情室嚴格隔離。</td></tr>
    <tr><td><strong>⬇️ 申請降組<br/>（雙軌獨立開關）</strong></td><td>依承辦人獨立開關動態顯示：<strong>賽前期限內降組</strong>納入新組計名次；<strong>逾期限／賽中臨時降組</strong>不計名次、留存紀錄並核發「降組官章」趣味鼓勵證書。兩種模式皆保留原號碼布、不退差額。</td></tr>
  </tbody>
</table>

{fig_pair("runner_zone_nfc.png", "圖 2-4：選手專區（Android NFC 自助寫卡報到）", "runner_zone_dnf.png", "圖 2-5：棄賽回報（DNF）與選填 GPS 定位表單")}

<h2>2.4 成績查詢、彈性歷年查詢、動態地圖與完賽證書</h2>
<ul>
  <li><strong>📊 即時成績戰情室 ＆ 🗺️ 動態賽道地圖（免登入）</strong>：分組進度統計涵蓋有效人數、報到、臨時降組、棄賽、各管制點通過人數、完賽與完賽率；雙地圖引擎（免費台灣 OSM / Google Maps）呈現多組分色 GPX 軌跡與站點，配速推估位置<strong>嚴格鎖定於實質站點區間</strong>（尚未感應下一站時最高停在下一站前 <code>0.1 km</code> 並標註「尚未感應下一站」）。</li>
  <li><strong>📚 彈性歷年成績查詢（含無身分證智慧歸戶）</strong>：年度支援「📅 全年度（不限）」、場次支援「🏁 全部場次（不限）」、姓名支援部分字模糊查詢，不限順序自由組合；查詢含身分證跑者時自動合併舊歷年「身分證留空但姓名完全相符」之紀錄並累計總里程。</li>
  <li><strong>🏅 八百壯士英雄榜 ＆ 🏆 完賽與趣味鼓勵證書</strong>：自動歸併 100K+ 完賽累積紀錄；完賽選手可下載官方證書與 3 模式客製化照片證書（含晶片分段與 5 款向量官印）；<strong>棄賽（DNF）與逾期限／賽中臨時降組</strong>亦保留當場紀錄（名次留空），自動蓋上「棄賽官章」或「降組官章」與跑者幽默鼓勵金句。</li>
  <li><strong>📦 已結案（剪影 ＆ 留言板）</strong>：集中呈現賽後「📸 活動剪影相簿」、「🏆 查成績／載證書」與「💬 活動留言板」（會員登入發言，承辦人回覆後自動寄信通知）。</li>
</ul>
{fig_pair("runner_scores_live.png", "圖 2-6：免登入即時成績戰情室與分組進度統計", "runner_history_cert.png", "圖 2-7：彈性跨年歷年成績查詢與完賽證書中心")}

<!-- ==================== PART 3: OPERATOR ==================== -->
<div class="part-banner operator page-break">
  <div class="part-kicker">PART 03 · ON-SITE OPERATOR DUTY GUIDE</div>
  <div class="part-title">三、現場作業員執勤操作須知（發卡與各計時站點）</div>
</div>

<h2>3.1 三步驟安全進站與單一站點鎖定</h2>
<ol>
  <li><strong>行前設備確認</strong>：確認 Android 手機已開啟 NFC，使用 Chrome 開啟系統並加入桌面；遇烈日強光時可點擊頂部「<strong>☀️ 高對比</strong>」切換高反差介面。</li>
  <li><strong>三步驟安全登入</strong>：首頁點「<strong>📡 站點執勤</strong>」→ ① 選擇今日執勤場次 → ② 點選指派站點卡片（<code>WRITER / CHECKIN / CP / LAP / FINISH</code>）→ ③ 輸入承辦人提供之站點專屬密碼點「📡 進入站點執勤」。</li>
  <li><strong>單站鎖定與開站同步</strong>：進站後系統自動鎖定於該場次與該站點，避免誤刷或誤改其他站點資料；開賽前請先點一次右上角「<strong>☁️ 同步</strong>」拉取最新參賽名單。</li>
</ol>
{fig_pair("op_login_desktop.png", "圖 3-1：站點執勤三步驟登入頁（選場次→選站點→輸入密碼）", "op_duty_writer.png", "圖 3-2：發卡組（WRITER）執勤介面與未寫卡篩選")}

<h2>3.2 發卡組（WRITER）寫入與舊卡覆寫</h2>
<ul>
  <li>利用上方搜尋欄與篩選按鈕快速定位「未寫卡」或「未報到」選手。</li>
  <li>勾選「<strong>同步報到</strong>」後按下「✍️ 寫入 NTAG 晶片」，將晶片輕貼手機背面 NFC 感應區。</li>
  <li><strong>舊卡自動覆寫免詢問</strong>：感應到先前賽事使用過的舊卡片時，系統自動解除原綁定並直接覆寫，顯示「✅ 已覆寫並完成報到／寫卡」，大幅提升現場發卡流暢度。</li>
</ul>

<h2>3.3 計時站點執勤：自動校時補償、紅黃燈防呆與計圈鎖定</h2>
<ul>
  <li><strong>雲端自動校時補償</strong>：同步時自動以雲端 <code>serverTime</code>（含 RTT/2 網路延遲補償）校正本機時鐘並延續至離線狀態；若手機誤差超過 3 秒，頂部顯示橘／紅底校時警示條提醒對時。</li>
  <li><strong>NFC 防連刷與手動補登</strong>：開啟連續感應後輕觸晶片即毫秒記錄，內建防連刷冷卻秒數避免同位選手重複刷卡；若跑者晶片遺失，可於右側「本站名單（點列補登）」搜尋號碼布直接手動補登。</li>
  <li><strong>計圈賽防呆（<code>lap_timed</code>）</strong>：限時未到前一律維持 <code>on_track</code> 繼續計圈；僅於限時已到或現場手動點擊「🏁 標記 FINISH 完賽」才轉為完賽，完賽後立即鎖定禁止再計圈。</li>
</ul>

<table>
  <thead>
    <tr><th style="width:16%;">防呆等級</th><th style="width:28%;">觸發情境</th><th>系統處理方式與作業員應對</th></tr>
  </thead>
  <tbody>
    <tr><td class="c"><strong>🔴 紅燈<br/>硬性攔截</strong></td><td>早於起跑鳴槍時間<br/>過站時間倒流（早於前站）</td><td>前後端共用 <code>validateTimingSequence</code> 嚴格拒收並跳出紅燈警示，避免異常時間污染成績排名。</td></tr>
    <tr><td class="c"><strong>🟡 黃燈<br/>軟性提示</strong></td><td>未報到過站、跑錯站點<br/>漏刷前一站點</td><td>允許記錄過站時間以保留跑者證據，並自動寫入異常備註（<code>[未報到過站]</code>、<code>[非本組站點]</code>、<code>[漏過:站名]</code>）供承辦人賽後查核。</td></tr>
  </tbody>
</table>

{fig_pair("op_duty_cp1.png", "圖 3-3：CP1 計時站點執勤介面（NFC 感應＋點列補登＋棄賽膠囊）", "op_duty_cp1_outdoor.png", "圖 3-4：計時站點切換「☀️ 戶外強光高對比模式」效果")}

<h2>3.4 12 秒智慧棄賽警示、山區斷網補傳與收站 SOP</h2>
<ul>
  <li><strong>12 秒即時棄賽警示＋地圖導航</strong>：執勤頂部常駐已報到／棄賽膠囊，每 12 秒自動同步；只要有跑者回報棄賽（含無 NFC 代辦），全站頂部跳出 6 秒紅底警示橫幅（具座標者標註 <code>📍 含定位</code>），展開棄賽名單可一鍵點「<strong>📍 地圖導航</strong>」開啟 Google Maps 支援救援。</li>
  <li><strong>山區斷網離線暫存</strong>：無訊號時請放心繼續刷卡，系統自動寫入本機 IndexedDB 待傳佇列，恢復訊號後自動去重補傳。</li>
</ul>
<div class="callout danger">
  <strong>🚨 收站黃金檢核：</strong>撤站離開現場前，務必移動至有網路訊號處點擊右上角同步按鈕，確認顯示 <strong><code>☁️ 同步 (0)</code></strong> 待傳歸零後再登出！
</div>

<!-- ==================== PART 4: ORGANIZER ==================== -->
<div class="part-banner organizer page-break">
  <div class="part-kicker">PART 04 · EVENT ORGANIZER HANDBOOK</div>
  <div class="part-title">四、賽事承辦人後台管理手冊（專區 1 五階段 ＆ 專區 2）</div>
</div>

<h2>4.1 階段 1｜活動明細、雙軌降組與 GPX 自動抽稀</h2>
<p>承辦人採零紀錄安全登入（帳密不留存），進入「⚙️ 賽事管理 → 專區 1 賽事作業區」後可管理本人名下所有活動：</p>
<ul>
  <li><strong>標準簡章與收款設定</strong>：填妥活動名稱、組別距離限時與管制站點，簡章自動帶入承辦人聯絡信箱與站點明細；銀行轉帳 4 欄強制必填，或切換線上金流 PAYUNi。</li>
  <li><strong>雙軌降組獨立開關</strong>：承辦人可分別開關「賽前期限內降組（計名次）」與「逾期限／賽中臨時降組（不計名次、發趣味鼓勵證書）」。</li>
  <li><strong>GPX/KML 自動抽稀預覽</strong>：上傳軌跡檔自動以 Douglas-Peucker 演算法抽稀至 400～800 點，先於本機即時預覽再以「💾 儲存路線與標示設定」單次批次儲存；完成後可複製 <code>?event=</code> 單場專屬連結宣傳報名。</li>
</ul>

<h2>4.2 階段 2｜名單對帳、11 欄外部匯入與最終配號交棒</h2>
<ul>
  <li><strong>一鍵對帳入帳</strong>：核對匯款末五碼一鍵標記「已入帳」（支援個人、團報、多場聯報；系統節流不重複寄信，跑者可於前台隨時查詢狀態）。</li>
  <li><strong>外部 11 欄嚴格匯入</strong>：支援匯入外部已繳費 Excel 名單，採「<strong>全批零錯誤才寫入</strong>」機制，逐列檢核組別、身分證、手機與格式，確保名單零污染。</li>
  <li><strong>確認完成最終配號交棒</strong>：配號完成後務必按下「<strong>✅ 確認完成最終配號</strong>」，正式解鎖選手專區報到、即時成績戰情室，並於活動頁自動公告姓名遮蔽之參賽名單。</li>
</ul>
{fig_pair("org_zone1_setup.png", "圖 4-1：專區 1 階段 1 活動明細與五階段導覽列", "org_zone1_recon.png", "圖 4-2：專區 1 階段 2 名單對帳、匯入與配號交棒")}

<h2>4.3 階段 3～4｜起跑與站點密碼整合設定、賽道管制救援</h2>
<ul>
  <li><strong>站點專屬密碼制（免另建作業員帳號）</strong>：於「🏁 起跑與站點設定」整合設定各組起跑時間與各站點專屬密碼（如 <code>CHECKIN / CP1 / CP2 / FINISH</code>），現場志工憑密碼即可三步驟進站鎖定。</li>
  <li><strong>賽道管制原地刷新與補登防呆</strong>：賽中點擊頂部「<strong>🔄 更新最新進度</strong>」即可原地刷新全場過站與完賽戰況；後台手動補登同樣強制走 <code>validateTimingSequence</code> 時間順序防呆；DNF 選手附帶定位時直接提供「<strong>📍 定位</strong>」Google Maps 導航連結。</li>
</ul>

<h2>4.4 階段 5｜雙軌降組審查、3 大阻塞檢核與 LOCK 結案</h2>
<ul>
  <li>可於成績結案頁進行雙軌降組管理、恢復原組別、狀態與加罰秒數微調。</li>
  <li><strong>3 大阻塞檢核</strong>：系統自動檢查 ① 各組皆具完整起跑時間、② 待傳佇列歸零、③ 具已繳費選手；全數通過後輸入大寫 <code>LOCK</code> 正式結案並移入專區 2（必要時管理員／承辦人可解鎖退回微調）。</li>
</ul>
{fig("org_zone1_chip.png", "圖 4-3：起跑基準時間控制、站點專屬密碼設定與各組管制站順序", "235px")}

<h2>4.5 專區 2 已結案區、最新消息與精簡版專區 5</h2>
<ul>
  <li><strong>📦 專區 2 已結案區</strong>：一鍵匯出完整 3 表／去識別化 Excel、八百壯士表、DUV 國際認證翻譯與匯出檔；內建客製化證書設計器（含棄賽／降組趣味鼓勵證書預覽）；<strong>不受 LOCK 限制</strong>隨時補貼「📸 活動剪影相簿」與管理回覆「💬 活動留言板」（回覆後自動寄信通知跑者）。</li>
  <li><strong>📢 最新消息管理</strong>：支援富文本公告、📌 置頂公告、刊登與自動下架排程、外部連結按鈕。</li>
  <li><strong>🗄️ 精簡版專區 5（單案備份／還原）</strong>：強烈建議承辦人於「賽前配號完成」與「賽後 LOCK 結案」各下載一次單案 JSON 備份（自動排除金流明文金鑰；還原時自動校驗雲端金鑰並提醒補填）。</li>
</ul>
{fig("org_zone2_closed.png", "圖 4-5：專區 2 已結案區（報表匯出、證書設計器、活動剪影與留言板管理）", "205px")}

<!-- ==================== PART 5: ADMIN & DEPLOY ==================== -->
<div class="part-banner admin page-break">
  <div class="part-kicker">PART 05 · SUPER ADMIN, DATABASE &amp; DEPLOYMENT</div>
  <div class="part-title">五、最高管理員專區、資料庫架構與部署維護指南</div>
</div>

<h2>5.1 最高管理員專屬功能（專區 2 月結瘦身、專區 3～5）</h2>
<table>
  <thead>
    <tr><th style="width:22%;">後台專區</th><th>最高管理員核心維運能力</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>🧹 專區 2 月結瘦身</strong></td><td><code>super_admin</code> 專屬「備份並清除本場晶片明細」工具：強制先下載完整備份檔，再精準清除已結案賽事的細部過站紀錄，維持 Google 試算表長期輕盈高速。</td></tr>
    <tr><td><strong>👥 專區 3 帳號管理</strong></td><td>4 類分頁管理（管理員／承辦人／作業員／會員）、設定承辦人通報信箱 <code>Users.email</code>（接收 DNF 與降組通報）、強制弱密碼阻擋與防誤刪最後管理員。</td></tr>
    <tr><td><strong>📚 專區 4 歷年匯入</strong></td><td>四步驟智慧清洗精靈＋18 欄查詢匯出＋「<strong>🔗 整合無身分證歷年紀錄</strong>」一鍵歸戶工具（自動比對現有會員／報名表並補齊身分證字號）。</td></tr>
    <tr><td><strong>🗄️ 專區 5 資料庫專區</strong></td><td>GAS <code>/exec</code> 綁定測試、一鍵複製 <code>config.js</code>、自動寄信獨立開關、雙引擎地圖設定、統一金流 Webhook 唯讀狀態卡、單案／全庫隔離備份與二次密碼還原（自動校驗 <code>EventPayuniSecrets</code> 防假性開通）、平台重置（含清空金鑰表）、雙向／單向同步。</td></tr>
  </tbody>
</table>

<h2>5.2 Google 試算表核心資料表與隱私／加密設計</h2>
<ul>
  <li><strong>13 張核心工作表</strong>：<code>Participants</code>（含選填 <code>dnfCoords</code> 棄賽定位欄，公開 API 嚴格剝除不外洩）、<code>Events</code>、<code>Categories</code>、<code>Stations</code>、<code>TimingLogs</code>、<code>HistoryResults</code>、<code>Members</code>、<code>Users</code>、<code>GlobalConfig</code>、<code>Announcements</code>、<code>GroupDrafts</code>、<code>GroupDraftMembers</code>、<code>EventComments</code>。</li>
  <li><strong>金流靜態加密表</strong>：另設後端專用 <code>EventPayuniSecrets</code>，以 <code>ENC:</code> 靜態加密儲存 PAYUNi 商店金鑰，嚴禁外洩至前端或匯出備份檔。</li>
  <li>執行 GAS 函式 <code>setupSheets</code> 即可自動建表補欄並套用純文字防吃零格式。</li>
</ul>

<h2>5.3 Email 自動寄信節流規則</h2>
<table>
  <thead>
    <tr><th style="width:22%;">分類</th><th>觸發動作與設計目的</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>✅ 會自動寄信</strong></td><td>會員註冊／重設密碼、送出報名（團報僅寄團長 1 封彙整信）、45 分鐘查改儲存、棄賽回報（通報承辦人 <code>Users.email</code> 附 Google Maps 導航）、自助申請降組、承辦人回覆活動留言板。</td></tr>
    <tr><td><strong>❌ 節流不寄信</strong></td><td>後台對帳標記「已入帳」、自助／現場寫卡報到（大幅節省免費 GAS 每日寄信額度，跑者可於前台隨時查詢最新狀態）。</td></tr>
  </tbody>
</table>

<h2>5.4 系統部署標準作業程序（SOP）</h2>
<ol>
  <li><strong>GAS 後端部署</strong>：於 Google 試算表開啟 Apps Script，貼入最新 <code>Code.gs</code> → 執行 <code>setupSheets</code> → 部署為網頁應用程式（執行身分：<strong>我</strong>；誰可以存取：<strong>所有人</strong>）→ 複製 <code>/exec</code> 網址。</li>
  <li><strong>前端靜態發布</strong>：於專區 5 貼入 <code>/exec</code> 網址完成綁定測試，一鍵複製 <code>config.js</code> 內容存檔 → 將靜態檔案上傳至 Vercel／GitHub Pages／靜態主機（<strong>⚠️ 切勿上傳 <code>manual-admin.html</code> 至公開網站</strong>）。</li>
  <li><strong>PAYUNi Webhook（選配）</strong>：若啟用線上金流，於部署環境設定 <code>PAYUNI_HASH_KEY</code>、<code>PAYUNI_HASH_IV</code> 與 <code>GAS_WEBAPP_URL</code> 環境變數。</li>
</ol>

<!-- ==================== PART 6: APPENDIX ==================== -->
<div class="part-banner page-break">
  <div class="part-kicker">PART 06 · IMPORT SCHEMAS, FAQ &amp; CHECKLIST</div>
  <div class="part-title">六、標準匯入欄位速查、常見問題與全流程檢核清單</div>
</div>

<h2>6.1 專區 1 外部已繳費名單標準欄位（11 欄 · 全批零錯誤才寫入）</h2>
<table>
  <thead>
    <tr><th class="c" style="width:8%;">欄序</th><th style="width:24%;">標準欄位名稱</th><th class="c" style="width:10%;">必填</th><th>格式說明與填寫範例</th></tr>
  </thead>
  <tbody>
    <tr><td class="c">1</td><td><code>組別名稱*</code></td><td class="c">必填</td><td>須與本場次已建立之組別名稱完全一致（如 <code>100K 八百壯士組</code>）</td></tr>
    <tr><td class="c">2</td><td><code>姓名*</code></td><td class="c">必填</td><td>跑者真實姓名</td></tr>
    <tr><td class="c">3</td><td><code>身分證字號*</code></td><td class="c">必填</td><td>台灣身分證或護照號碼（系統自動轉大寫檢核）</td></tr>
    <tr><td class="c">4</td><td><code>性別*</code></td><td class="c">必填</td><td><code>男 / 女</code> 或 <code>M / F</code></td></tr>
    <tr><td class="c">5</td><td><code>出生年月日*</code></td><td class="c">必填</td><td><code>YYYY-MM-DD</code>（如 <code>1985-06-15</code>）</td></tr>
    <tr><td class="c">6</td><td><code>國籍</code></td><td class="c">選填</td><td>預設 <code>TWN</code>（支援中文國名與 ISO 碼自動正規化）</td></tr>
    <tr><td class="c">7</td><td><code>手機號碼*</code></td><td class="c">必填</td><td>純文字格式防吃零（如 <code>0912345678</code>）</td></tr>
    <tr><td class="c">8</td><td><code>Email</code></td><td class="c">選填</td><td>電子郵件信箱</td></tr>
    <tr><td class="c">9</td><td><code>飲食習慣（葷/素）</code></td><td class="c">選填</td><td><code>葷</code> 或 <code>素</code></td></tr>
    <tr><td class="c">10</td><td><code>緊急聯絡人</code></td><td class="c">選填</td><td>建議格式：姓名＋關係＋電話</td></tr>
    <tr><td class="c">11</td><td><code>號碼布/備註</code></td><td class="c">選填</td><td>留空由系統自動配號，或填入指定號碼布與備註</td></tr>
  </tbody>
</table>

<h2>6.2 專區 4 歷年活動成績標準欄位（13 欄 · 智慧校對清洗）</h2>
<p>依序為：<code>活動日期*</code>、<code>活動名稱*</code>、<code>組別名稱*</code>、<code>號碼布</code>、<code>姓名*</code>、<code>身分證/識別碼</code>、<code>完賽時間*</code>、<code>完賽距離(km)*</code>、<code>完賽圈數</code>、<code>總名次</code>、<code>分組名次</code>、<code>完賽狀態*</code>、<code>八百壯士/備註</code>。</p>

<h2>6.3 常見問題（FAQ）快速排解</h2>
<table>
  <thead>
    <tr><th style="width:32%;">常見問題</th><th>標準解答與處理建議</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>Q1：查詢成績、動態地圖或下載證書需要登入會員嗎？</strong></td><td>完全免登入！僅「線上報名」與「活動留言板發言」需登入會員，歡迎直接將戰情室連結分享給親友。</td></tr>
    <tr><td><strong>Q2：歷年成績查詢點進去預設空白？</strong></td><td>為加速載入預設不列出全庫，選好任意條件（含「全年度＋部分姓名」）按「🔍 查詢成績」即可顯示，不限順序。</td></tr>
    <tr><td><strong>Q3：iPhone 手機可以做 NFC 自助寫卡報到嗎？</strong></td><td>iOS 瀏覽器尚未開放 Web NFC，iPhone 跑者請直接至會場發卡櫃檯由現場志工協助感應寫卡。</td></tr>
    <tr><td><strong>Q4：山區沒有網路訊號，計時站點還能繼續刷卡嗎？</strong></td><td>可以！離線刷卡會毫秒暫存於手機 IndexedDB，復網後自動去重補傳；撤站前確認右上角 <code>☁️ 同步 (0)</code> 即可。</td></tr>
    <tr><td><strong>Q5：棄賽或賽中臨時降組還有成績證書嗎？</strong></td><td>有的！系統會保留當場過站／完賽紀錄（名次留空），並核發蓋有「棄賽官章」或「降組官章」的趣味鼓勵證書。</td></tr>
  </tbody>
</table>

<h2>6.4 賽事全流程三階段黃金檢核清單</h2>
<div class="chk-grid">
  <div class="chk-col">
    <h4>📌 一、賽前籌備檢核</h4>
    <ul>
      <li>完成活動明細、銀行 4 欄與 GPX 抽稀儲存</li>
      <li>核對所有報名款項並點「✅ 確認最終配號交棒」</li>
      <li>於起跑與站點設定配妥各站專屬密碼</li>
      <li>確認承辦人 <code>Users.email</code> 正確無誤</li>
      <li>下載一份賽前單案 JSON 備份留存</li>
    </ul>
  </div>
  <div class="chk-col">
    <h4>⚡ 二、賽事當天檢核</h4>
    <ul>
      <li>確認各站作業員進站前皆已拉取最新名單</li>
      <li>準點設定各組起跑時間並同步全場</li>
      <li>烈日執勤切換「☀️ 高對比」並留意校時警示</li>
      <li>即時留意 12 秒棄賽紅底警示與 GPS 導航</li>
      <li>撤站前逐站確認 <code>☁️ 同步 (0)</code> 待傳歸零</li>
    </ul>
  </div>
  <div class="chk-col">
    <h4>🏆 三、賽後結案檢核</h4>
    <ul>
      <li>清查在途、DNF 與雙軌降組名單</li>
      <li>通過 3 大阻塞檢核輸入大寫 <code>LOCK</code> 結案</li>
      <li>專區 2 匯出完整 Excel、八百壯士與 DUV</li>
      <li>客製證書設計器確認版面並補貼活動剪影</li>
      <li>回覆活動留言板並下載賽後最終備份</li>
    </ul>
  </div>
</div>

<h2>6.5 配套系統操作教學影片一覽</h2>
<p>本手冊同步提供四支 1080p 高畫質實機操作教學影片（附台灣繁體中文語音旁白與燒錄字幕），建議於賽前透過 LINE 群組分眾提供給對應角色觀看：</p>
<table>
  <thead>
    <tr><th style="width:14%;">影片編號</th><th style="width:20%;">適用對象</th><th>檔案名稱</th><th class="c" style="width:12%;">片長</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>教學 01</strong></td><td>跑者／跑團團長</td><td><code>跑管家v8.0.23_教學01_選手操作篇.mp4</code></td><td class="c">02:55</td></tr>
    <tr><td><strong>教學 02</strong></td><td>現場發卡／計時志工</td><td><code>跑管家v8.0.23_教學02_作業員執勤篇.mp4</code></td><td class="c">02:37</td></tr>
    <tr><td><strong>教學 03</strong></td><td>賽事主辦／承辦人</td><td><code>跑管家v8.0.23_教學03_承辦人管理篇.mp4</code></td><td class="c">02:54</td></tr>
    <tr><td><strong>完整合輯</strong></td><td>全體人員教育訓練</td><td><code>跑管家v8.0.23_完整系統操作教學合輯.mp4</code></td><td class="c">08:27</td></tr>
  </tbody>
</table>

</body>
</html>
"""


def main():
    OUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    html = build_html()
    OUT_HTML.write_text(html, encoding="utf-8")
    print(f"[HTML OK] {OUT_HTML} ({len(html):,} chars)")

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME_PATH,
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        page = browser.new_page()
        page.goto(OUT_HTML.as_uri(), wait_until="load")
        page.wait_for_timeout(800)

        header_tpl = """
        <div style="width:100%; font-family:'Microsoft JhengHei',sans-serif; font-size:7.5pt; color:#64748b;
                    padding:0 14mm; display:flex; justify-content:space-between; border-bottom:0.5px solid #cbd5e1; padding-bottom:3px;">
          <span>跑管家 v8.0.23｜TUR 路跑賽事管理系統 詳細操作說明書</span>
          <span>2026-12 最新強化版</span>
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
            margin={"top": "15mm", "bottom": "16mm", "left": "14mm", "right": "14mm"},
        )
        browser.close()

    mb = OUT_PDF.stat().st_size / (1024 * 1024)
    print(f"[PDF OK] {OUT_PDF.name} ({mb:.2f} MB)")


if __name__ == "__main__":
    main()
