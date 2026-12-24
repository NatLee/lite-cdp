[English](README.md) | 繁體中文

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/cover-dark.svg">
    <img src="docs/images/cover.svg" alt="Lite CDP Signal Console：清楚看見資料與身分如何連接" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/NatLee/lite-cdp/actions/workflows/ci.yml"><img src="https://github.com/NatLee/lite-cdp/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/backend-Rust%20%2B%20axum-b7410e" alt="Rust + axum">
  <img src="https://img.shields.io/badge/frontend-React%20%2B%20Tailwind-596d00" alt="React + Tailwind">
  <img src="https://img.shields.io/badge/docker-nginx%20%2B%20API-2496ed" alt="Docker">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT">
</p>

流量分析工具會告訴你「這個月有幾個人來」，但行銷和業務想知道的通常是另一件事：**哪些人**看了價格頁三次卻沒留資料、上個月買過咖啡豆的人最近有沒有再回來、放進購物車沒結帳的是誰。

Lite CDP 是一個自己架的小型顧客資料平台。每個網站有自己的採集設定，決定何時可以記錄、收哪些資料。登入後由網站明確傳入穩定的 `user_id`，把該瀏覽器的匿名紀錄接到會員身上；不以 IP、瀏覽器特徵或 LLM 猜測身分。接著用規則幫人貼標籤，再用標籤和條件組出名單，匯出成 CSV 拿去寄信或投廣告。

一份 Docker Compose 啟動 nginx 前端與內部 Rust API，資料存於 SQLite。資料留在你自己的機器上。

> 介面是繁體中文。截圖保留原始標籤；英文版說明會在需要的地方附上對照。

## 畫面導覽

Signal Console 回答三件事：**送進來什麼、為什麼認為是同一個人、哪些事件真的收到**。淺色模式從頭到尾都是淺色：白色的頁首與導覽、白底的行為航圖配深橄欖色路徑與萊姆色重點，安裝頁狀態列與登入頁故事區則用淡橄欖色；深色模式保留石墨黑的外觀。網站切換和功能導覽固定在上方，其餘寬度留給名單、身分與行為時間軸。以下畫面都來自隔離的虛構 demo（`lite-cdp demo`），所有數字由 API 算出；淺色、深色與手機版使用同一組色彩與間距設定。

### 總覽：從一次來訪開始

最上方是四張指標卡：累計訪客，以及最近 7 天的訪客、瀏覽頁數與認出的會員。下面的行為航圖列出最近出現的六位訪客。選一位、再選一次來訪，最近 50 筆事件會依實際記錄的 `session_id` 分組，把瀏覽、互動與辨識排成一條事件路徑；點節點查看時間、頁面、來源與屬性。節點等距只代表先後順序，不是時間比例；資料可能跨多頁，畫面會明示單次來訪可能尚未完整。

![總覽：指標卡、行為航圖、每日流量與目前身分分布](docs/images/screenshot-overview-light.png)

航圖下方是每日曲線與回訪座標：

- **每日訊號**：切換瀏覽頁數／每日訪客，點圖表或拖動日期軸查看當天數據，鍵盤也能操作。每日訪客按當天去重，跨日數字不能加總成全期人數。
- **回訪座標**：把已辨識會員／匿名訪客，按最後造訪分成 7 天內、7–30 天、超過 30 天。每人只在一格，百分比以全站訪客為分母；點格子進入同條件的名單。這是目前的分布，不是轉換率。

![航圖局部：以實際 session 分組的顧客旅程](docs/images/screenshot-journey-light.png)

### 名單與個人旅程

名單可用搜尋、身分、標籤、分群和最近活躍時間篩選，結果可直接匯出 CSV。一次最多匯出 50,000 人；符合的人更多時，頁面會說明並建議分批。手機上次要欄位會收起，標籤改顯示在名稱下方，不需要左右捲動。

![訪客名單](docs/images/screenshot-people-light.png)

個人頁先說這個人多久沒來、來過幾次。航圖可切換來訪與事件種類，往下是逐筆紀錄與載入更早事件；身分、標籤、最常看的頁面、來源和裝置排在旁邊。管理員可在這裡刪除整個人的資料。

![個人旅程](docs/images/screenshot-person-light.png)

### 頁面、標籤與分群

「頁面」列出每個路徑的訪客與瀏覽數，以及看了這一頁會得到哪些標籤，可從任一列直接建立標籤。

![頁面](docs/images/screenshot-pages-light.png)

標籤用規則描述「做過什麼事的人」：看過某個路徑底下的頁面、網址或標題含某些字、觸發過某個事件，並可設定要符合幾次。規則改了，舊資料會跟著重算。

![標籤](docs/images/screenshot-labels-light.png)

分群把標籤、來源、email、最近有沒有來、看過幾頁組成一份名單，分成「每一條都要符合／至少符合一條／一條都不能符合」三組。右側會隨條件更新符合人數與名單預覽；對象是「所有人」時要先加一個條件才開始計算。存起來之後，每次打開都是當下的結果。

![分群清單](docs/images/screenshot-segments-light.png)
![分群編輯與即時預覽](docs/images/screenshot-segment-light.png)

### 安裝與設定：先看清楚，再開始採集

「安裝與設定」一個分頁做一件事，打開先看到要貼進網站的程式碼。HTML、React/Vite、Next.js、Vue/Vite、Nuxt 3/4 與 GTM 都有範例與生命週期說明。表單有還沒存的變更時會標「未儲存」；換分頁、存別張表單都不會不見，離開頁面前會先問。

![安裝與設定](docs/images/screenshot-install-light.png)
![框架安裝與同意／登入生命週期教學](docs/images/signal-install-light.png)

每個網站在「採集政策」設定同意、DNT、自動瀏覽／點擊／捲動、SPA 模式、query 與來源清理、忽略區塊、traits 白名單和身分政策。可直接選最少採集設定；必須按儲存才會套用。管理員另有「網站設定」，管理允許的來源、誰看得到、追蹤金鑰與刪除網站。

「身分演練」的模擬器展示再次造訪、跨裝置登入、登出、清除儲存、拒絕同意與重複安裝。左側改輸入，中間看送出前的 payload，右側看身分匹配。所有操作都留在本機示範，不寫入 analytics。

![身分模擬器：兩個瀏覽器明確送出相同會員 ID 後合流](docs/images/signal-identity-light.png)

正式採集前，也可建立 15 分鐘安裝測試碼、在被追蹤網站載入測試 snippet，再回來檢查 collector 回執。回執顯示清理後的事件、來源和身分簽署狀態，**不建立人物或增加瀏覽數**；操作與排錯見 [安裝回執步驟](docs/tracking.md#real-installation-receipt)。

[圖解操作與整合指南](docs/tracking.md#illustrated-walkthrough) · [驗證與重拍方式](docs/signal-console-verification.md)

### 連線與存取、帳號設定

「連線與存取」可綁定 GitHub／Google、建立與撤銷 API 金鑰、管理 OAuth 應用授權，並從實際請求核對用量。部署端沒有設定供應商憑證時，綁定按鈕會停用並說明原因。細節見下方[帳號綁定、OAuth、API 與 MCP](#帳號綁定oauthapi-與-mcp)。

![連線與存取](docs/images/screenshot-connections-light.png)

「帳號設定」管理個人資料與密碼；管理員另可新增帳號，以及設定註冊與審核方式。

![帳號設定](docs/images/screenshot-settings-light.png)

### 登入、深色與手機

![登入頁](docs/images/screenshot-login-light.png)

深色模式讓同一組 token 換成深色值：石墨底、較亮的卡片面與萊姆重點色。兩種主題的內文與次要文字都符合 WCAG AA 對比，並在 1440 與 390 px 寬度逐頁檢查。

![深色總覽](docs/images/screenshot-overview-dark.png)
![深色名單](docs/images/screenshot-people-dark.png)
![深色航圖局部](docs/images/screenshot-journey-dark.png)

390px 寬的手機版頁面不會左右捲動：導覽收進選單，名單、頁面與標籤列表改成直向堆疊的列，只有行為航圖本身可在面板內左右捲動。

<p>
  <img src="docs/images/screenshot-mobile.png" alt="手機總覽" width="300">
  <img src="docs/images/screenshot-people-mobile.png" alt="手機名單" width="300">
</p>

## 功能

- **一行程式碼就能裝**：可設定自動記錄瀏覽、點擊和捲動深度，支援 history、hash 與手動 SPA。追蹤器不建立 cookie，不載入第三方程式。
- **把匿名訪客認出來**：以網站內穩定的 `user_id` 連接多個裝置；舊版 email-only identify 保持相容且可關閉。不同會員 ID 不會因共用 email 而合併。
- **顧客行為航圖與個人時間軸**：看了哪些頁、從哪裡來、用什麼裝置、觸發過哪些事件，一次來訪一段。
- **標籤與分群**：規則式標籤會回溯重算；分群即時預覽人數，名單永遠是當下結果。
- **回訪座標與每日訊號**：一眼看出會員／匿名訪客的活躍分布與每日流量。
- **CSV 匯出**：名單和分群都可以匯出，包含身分、活躍時間、搜尋、標籤與分群條件。每一列都有 email 和 `user_id`。
- **多個網站、多個帳號**：每個網站有自己的追蹤金鑰和允許的來源。成員只看得到指定給他的網站。
- **隱私**：不存訪客的 IP；可以設定事件只留幾天；可以整個刪掉某個人；可以尊重瀏覽器的「不要追蹤」。
- **帳號**：第一個打開網頁的人建立管理員，沒有預設帳號，也沒有預設密碼。密碼用 Argon2 雜湊，登入是 HttpOnly cookie。之後的成員由管理員新增，或依註冊設定申請、審核。
- **API 與 MCP**：以有範圍的金鑰或 OAuth 授權讀取報表，每次請求都有用量與稽核紀錄。
- 淺色、深色與跟隨系統三種外觀。

## 快速開始

```bash
git clone https://github.com/NatLee/lite-cdp.git
cd lite-cdp
docker compose up -d --build
```

只有 nginx 發布 `8585`；前端資產由 nginx 提供，API、OAuth 與 MCP 轉送至內部 `lite-cdp`。資料保存在一個 SQLite volume。

```mermaid
flowchart LR
  Browser[瀏覽器 / API / MCP] -->|:8585| Nginx[nginx]
  Nginx --> Static[前端靜態檔案]
  Nginx --> API[內部 Rust API]
  API --> SQLite[(SQLite volume)]
```

瀏覽器網址須與 `ACCESS_PUBLIC_URL` 完全相同；預設使用 `http://127.0.0.1:8585`。正式 HTTPS 網域、既有 URL 變數、代理路由與升級方式見 [nginx 部署說明](docs/nginx-deployment.md)。

打開 <http://127.0.0.1:8585>，第一次會請你建立管理員帳號。接著：

1. 到「所有網站」新增一個網站。
2. 「安裝與設定」頁有一行追蹤程式碼，貼進網站每一頁的 `<head>`：

   ```html
   <script async src="http://127.0.0.1:8585/t.js" data-key="你的追蹤金鑰"></script>
   ```

3. 在同一頁的「採集政策」選擇要收什麼並儲存。建議從「最少採集設定」開始，並接上下面的同意回呼；一直沒有儲存政策的網站，會不經同意就記錄瀏覽、點擊和捲動。
4. 先用安裝測試回執確認來源與事件；移除測試碼後，正式瀏覽才會進入名單。

想先看有資料的樣子，可以在**空的**資料庫裡建立範例帳號、網站和訪客（密碼會印在畫面上）：

```bash
docker compose run --rm lite-cdp lite-cdp demo
```

忘記密碼的時候：

```bash
docker compose exec lite-cdp lite-cdp reset-password <帳號>
```

## 追蹤程式碼

安裝一次 loader。設定載入完成後再接上你的 CMP 和登入系統；**同意決策由網站保存，並在每次載入時重新提供**。

```js
function send(command, ...args) {
  (window.cdpq = window.cdpq || []).push([command, ...args]);
}

// 接在網站自己的 CMP 更新回呼；required consent 期間不建立 ID 或緩存事件。
function onAnalyticsConsent(granted) {
  send("ready", tracker => tracker.consent(granted));
}

// 同意後、登入成功時呼叫；user.id 必須是本站穩定會員 ID。
function onLogin(user) {
  send("ready", tracker => tracker.identify({
    user_id: String(user.id), email: user.email, name: user.name, plan: user.plan
  }));
}

function onLogout() {
  send("ready", tracker => tracker.reset());
}

// 只在實際動作發生時呼叫，不能放在每次 render 的函式裡。
send("track", "add_to_cart", { sku: "A-1001", price: 1280 });
```

`user_id` 是明確主張的身分，不是訪客驗證；可啟用伺服器 HMAC 簽署會員 ID。舊的 `identify({ email })` 仍可使用，但不會把不同 `user_id` 的人物合併。`name`、`account` 是基本欄位，其他平面欄位依 traits 白名單採集。詳細的資料界線、登出、跨分頁行為、簽署方法與所有框架範例見 [追蹤契約](docs/tracking.md)。

| script 屬性 | 說明 |
|---|---|
| `data-key` | 必填，公開的網站追蹤金鑰 |
| `data-respect-dnt="true"` | 額外限制：尊重瀏覽器 DNT |
| `data-auto-page="false"` | 停用初始與自動 route pageview；可手動 `page()` |
| `data-auto-click="false"`、`data-auto-scroll="false"` | 額外停用自動點擊／捲動 |
| `data-spa-mode="history\|hash\|manual"` | 選擇 router 生命週期；手動模式勿再同時使用自動 route |
| `data-endpoint="https://…/collect"` | 自訂 collector；公開設定仍從 script 的 origin 讀取 |
| `data-test-token="…"` | 安裝回執模式；過期或錯站會拒收，不會轉成正式資料 |

`data-cdp-ignore` 排除區塊點擊，`data-cdp-click="add_to_cart"` 命名點擊。關閉點擊文字時伺服器將名稱統一為 `click`。手動事件 `props` 由網站提供，URL 清理不會遞迴遮罩 props 中的文字。可用 `cdp.status()` 或 `cdp:diagnostic` 事件查看重複安裝、衝突、過期身分順序、傳輸失敗與丟棄數。新版追蹤器以跨分頁序列保護登入順序；舊版沒有 mutation metadata 的 identify-only 呼叫仍按抵達順序處理，詳見追蹤契約。

### 放到網路上

前面放一個有 HTTPS 的反向代理（Caddy、nginx…），然後設定：

- `CDP_PUBLIC_URL`：外部看到的網址。「安裝與設定」頁的追蹤程式碼用它組，是 https 時登入 cookie 會加 `Secure`。
- `ACCESS_TRUSTED_PROXIES`：請求到伺服器之前剛好經過幾層反向代理。你的 HTTPS 代理放在內建 nginx 前面時設 `2`，代理直接接到伺服器時設 `1`。登入和流量限制都是照訪客的位址算：設太小，所有訪客會共用同一份限制；設太大，訪客可以假造位址。每一層代理都要把自己看到的位址加進 `X-Forwarded-For`。
- 每個網站的「允許的來源」填上自己的網址。追蹤金鑰本來就寫在網頁原始碼裡，誰都看得到；填了之後，別的網站拿你的金鑰也送不進資料。

## 隱私

Lite CDP 存的是個人資料，請照你所在地的法規告知訪客並取得同意。它自己做了這幾件事：

- **不存 IP。** IP 只在記憶體裡用來限制流量，不會進資料庫，也不會出現在內附的 nginx 和 API 記錄檔裡；自己在前面加的反向代理有它自己的記錄檔。
- **不以 cookie 或指紋認人。** 追蹤器以 crypto 隨機編號存於 first-party `localStorage`，再依 site ID 隔離。不同 origin（含子網域）、裝置、無痕或清除儲存後都不會自動相認。登入相同 `user_id` 才能在同一 CDP 網站下連起來。管理台登入另外使用 HttpOnly cookie。
- **可以設定保留期限。** `CDP_RETENTION_DAYS=365` 每 6 小時清理一年以前的事件；預設不刪。
- **可以刪掉一個人。** 管理員在那個人的頁面按刪除，他的資料、事件和標籤會一起刪掉。
- **同意與 DNT。** 每站可要求同意、尊重 DNT；同意撤回會丟棄佇列與識別碼並通知同 origin 的已開分頁。已收到的歷史資料另以刪除人物功能處理。
- **按站縮減資料。** query 可移除或保留白名單，referrer 可只收 origin，traits 可明確列允許欄位。
- 認得出來的爬蟲不會被記錄。

## 設定

都是環境變數，全部可以不設。用 docker compose 時寫在同一個資料夾的 `.env`（[.env.example](.env.example) 有範例）。

| 變數 | 預設 | 說明 |
|---|---|---|
| `CDP_PORT` | `8585` | docker compose 對外的 port |
| `CDP_PUBLIC_URL` | | 外部看到的網址，例如 `https://cdp.example.com` |
| `CDP_COOKIE_SECURE` | 看 `CDP_PUBLIC_URL` | `true` / `false`，強制指定 cookie 要不要加 `Secure` |
| `ACCESS_TRUSTED_PROXIES` | `0`；Docker Compose 是 `1` | 前面有幾層可信任的反向代理，0 到 8；內建 nginx 前面再放一層 HTTPS 代理就設 `2` |
| `CDP_RATE_LIMIT` | `600` | 同一個位址一分鐘最多送幾次資料（IPv6 以 /64 為一個），`0` 是不限制 |
| `CDP_RETENTION_DAYS` | `0` | 事件留幾天，過期自動刪除；`0` 是不刪 |
| `CDP_BIND` | `0.0.0.0:8585` | 伺服器聽的位址 |
| `CDP_DATA_DIR` | `data`（映像檔裡是 `/app/data`） | 放 SQLite 資料庫的資料夾 |
| `CDP_DATABASE_PATH` | `<CDP_DATA_DIR>/lite-cdp.db` | 資料庫檔案 |
| `CDP_STATIC_DIR` | `src/web/dist`（映像檔裡是 `/app/web`） | 前端檔案的位置 |
| `CDP_DEMO_PASSWORD` | 隨機產生 | `demo` 指令建立的範例帳號要用的密碼 |

### 備份

資料都在 `lite-cdp-data` 這個 volume 的一個 SQLite 資料庫裡。伺服器執行時，最近寫入的資料會先放在另一個檔案 `lite-cdp.db-wal`，只複製 `lite-cdp.db` 會漏掉這些資料。請先停下 API，再複製整個資料夾：

```bash
docker compose stop lite-cdp
docker compose cp lite-cdp:/app/data ./lite-cdp-backup
docker compose start lite-cdp
```

不想停機的話，用 SQLite 自己的線上備份（需要 `sqlite3` 工具）：`sqlite3 lite-cdp.db ".backup 'lite-cdp-backup.db'"`。不要直接複製執行中伺服器的檔案。

## 適合和不適合

適合：一個或幾個網站、想知道「誰」做了什麼、想自己保管資料的團隊。只要一台小機器和一個 SQLite 檔案。

不適合：需要即時串接廣告平台、跨 App 和線下資料整合、或每天上億筆事件的情境。那是大型 CDP 的工作。

## 帳號綁定、OAuth、API 與 MCP

原生「連線與存取」可綁定 GitHub／Google、建立與撤銷金鑰、管理應用授權及核對真正用量。`reports:read` 只讀取站台與彙總報表；`people:read` 才能讀取個人事件、完整事件網址與屬性。建立金鑰預設不含個人事件，需另外勾選。 設定與協定見 [存取指南](docs/access.md)，本機真實操作見 [錄影](docs/images/access-workflow.webm) 與 [稽核截圖](docs/images/access-03-usage.png)。


## 首次登入與建立管理員

第一次開啟空白安裝時，首頁、登入頁和需要登入的頁面都會自動導向 `/first-login`。輸入 3–64 個英文字母、數字或 `. _ -` 的帳號、選填顯示名稱，以及 8–200 個字元的密碼與確認密碼，按「建立管理員」後即以新管理員身份進入工作空間。密碼不一致時不會送出請求。

這個頁面只用來建立第一位管理員。有帳號的安裝會改顯示 `/login`；其他成員可由管理員新增，或依註冊設定自行申請。若另一位管理員已先完成設定，舊頁面會自動轉成登入。透過 OAuth 登入的合法本站授權流程會在建立帳號後接續進行。

Docker 對外網址請維持 `CDP_PUBLIC_URL` 與 `ACCESS_PUBLIC_URL` 同源。操作與實際瀏覽器驗證見 [首次登入驗證紀錄](docs/first-login-verification.md)。

![首次登入頁](docs/images/first-login-1440-light.png)

## 成員註冊與審核

`/first-login` 只用來建立第一位管理員。後續成員可從登入頁的「註冊帳號」進入 `/register`，開放申請時才會顯示這個連結；新安裝預設關閉註冊。管理員可在「設定 → 註冊與審核」選擇關閉、審核後開通，或開放立即註冊。關閉只停止新申請，仍可處理已送出的申請。

密碼註冊包含確認密碼；帳號為 3–64 個英數字或 `. _ -`，密碼為 8–200 個字元（帳號和密碼都與首次設定、管理員建立帳號同一規則），顯示名稱選填、最多 100 個字元。設定 Google／GitHub 後，註冊頁只顯示可用的供應商。第三方註冊會建立一般成員，不會依電子郵件合併既有帳號；原有第三方「登入」入口仍只登入已綁定的帳號。

待審核或已拒絕的帳號無法進入工作區，也無法使用 API／MCP。管理員可依狀態分頁查看申請、核准或填寫原因後拒絕；下方處理紀錄保留申請、審核及註冊設定變更的時間與操作者。既有帳號的停用／啟用不會取代註冊審核。

[註冊與審核驗證紀錄](docs/registration-verification.md) 提供測試範圍與實際瀏覽器截圖。

實際 Chrome 畫面：[註冊頁・桌面淺色](docs/images/registration-register-desktop-light.png) · [管理員審核・手機深色](docs/images/registration-review-mobile-dark.png)。完整桌面／手機、淺色／深色共八張截圖見驗證紀錄。 可在建置後執行 `python docs/verify-registration.py --binary /path/to/binary` 重現完整流程；需安裝 Python Playwright 與 Google Chrome（或設定 `PLAYWRIGHT_CHROMIUM_EXECUTABLE`）。

## 開發

需要 Rust（stable）、Node 24、pnpm。開發固定使用 `http://127.0.0.1:5173`；後端的 `ACCESS_PUBLIC_URL` 必須與前端相同。若另設 `CDP_PUBLIC_URL`，也必須同 origin。

```bash
# 後端：http://127.0.0.1:8585
ACCESS_PUBLIC_URL=http://127.0.0.1:5173 cargo run

# 前端：http://127.0.0.1:5173，/api、/collect、/tracker-config 和 /t.js 會轉給後端
cd src/web && pnpm install && pnpm dev --host 127.0.0.1 --port 5173 --strictPort
```

```bash
cargo fmt --all --check && cargo clippy --workspace --all-targets --locked -- -D warnings && cargo test --workspace --locked
cd src/web && pnpm test && pnpm build
bash docs/smoke-test.sh http://127.0.0.1:8585   # 對一個空的執行個體跑一輪
```

API 和收資料的格式在 [docs/api.md](docs/api.md)。

### 重拍 README 截圖

截圖腳本需要 Python Playwright。預設使用本機的 Google Chrome；沒有安裝時，把 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 指到任何 Chromium 執行檔即可。先建置前後端，再對一個只放 demo 資料的隔離執行個體執行：

```bash
# 終端機 1：隔離的 demo 執行個體
export CDP_DATABASE_PATH=/tmp/lite-cdp-demo.db CDP_BIND=127.0.0.1:8586 \
  CDP_PUBLIC_URL=http://127.0.0.1:8586 ACCESS_PUBLIC_URL=http://127.0.0.1:8586 \
  CDP_DEMO_PASSWORD='換成一次性的密碼'
target/debug/lite-cdp demo && target/debug/lite-cdp

# 終端機 2
export DEMO_URL=http://127.0.0.1:8586 DEMO_PASSWORD='換成一次性的密碼'
python docs/capture-screenshots.py        # screenshot-*：各主要畫面、深色與手機
python docs/verify-signal-console.py      # signal-*：自行啟動伺服器，驗證追蹤流程並重拍安裝／身分模擬器
python docs/verify-registration.py        # registration-*：自行啟動空白執行個體
```

三支腳本都會檢查沒有頁面錯誤與水平溢出，並套用 [前端樣式稽核](docs/frontend_style_audit.py)（4px 間距、兩種字重、圖示尺寸）。

## 設計與驗證

[產業介面設計與驗證](docs/industry-design.md) 說明這次的專用元件與真實資料互動；[視覺分析設計與驗證](docs/visual-insights.md) 說明分布定義與驗證；[原版型紀錄](docs/design.md) 說明版型、響應式、後端修正及驗證範圍。三份都是寫下當時的設計紀錄。封面是可編輯的 SVG，分成[淺色](docs/images/cover.svg)與[深色](docs/images/cover-dark.svg)兩版，依瀏覽器的配色設定顯示；應用畫面由 [擷取腳本](docs/capture-screenshots.py) 對隔離的 demo 執行個體重拍。介面的共用色彩、圓角與陰影設定集中在 `src/web/src/styles/tokens.css`。

## 授權

[MIT](LICENSE) © Nat Lee
