[English](configuration.md) | 繁體中文 · [回到 README](../README.zh_tw.md)

# 安裝與設定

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

瀏覽器網址須與 `ACCESS_PUBLIC_URL` 完全相同；預設使用 `http://127.0.0.1:8585`。正式 HTTPS 網域、既有 URL 變數、代理路由與升級方式見 [nginx 部署說明](nginx-deployment.md)。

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

`user_id` 是明確主張的身分，不是訪客驗證；可啟用伺服器 HMAC 簽署會員 ID。舊的 `identify({ email })` 仍可使用，但不會把不同 `user_id` 的人物合併。`name`、`account` 是基本欄位，其他平面欄位依 traits 白名單採集。詳細的資料界線、登出、跨分頁行為、簽署方法與所有框架範例見 [追蹤契約](tracking.md)。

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

都是環境變數，全部可以不設。用 docker compose 時寫在同一個資料夾的 `.env`（[.env.example](../.env.example) 有範例）。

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
