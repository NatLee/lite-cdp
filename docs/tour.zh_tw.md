[English](tour.md) | 繁體中文 · [回到 README](../README.zh_tw.md)

# Lite CDP 畫面導覽

Signal Console 回答三件事：**送進來什麼、為什麼認為是同一個人、哪些事件真的收到**。淺色模式從頭到尾都是淺色：白色的頁首與導覽、白底的行為航圖配深橄欖色路徑與萊姆色重點，安裝頁主視覺與登入頁故事區則用淡橄欖色；深色模式保留石墨黑的外觀。網站切換和功能導覽固定在上方，其餘寬度留給名單、身分與行為時間軸。以下畫面都來自隔離的虛構 demo（`lite-cdp demo`），所有數字由 API 算出；淺色、深色與手機版使用同一組色彩與間距設定。

## 總覽：從一次來訪開始

最上方的行為航圖列出最近出現的六位訪客。選一位、再選一次來訪，最近 50 筆事件會依實際記錄的 `session_id` 分組，把瀏覽、互動與辨識排成一條事件路徑；點節點查看時間、頁面、來源與屬性。節點等距只代表先後順序，不是時間比例；資料可能跨多頁，畫面會明示單次來訪可能尚未完整。

![總覽：行為航圖、指標卡、每日流量與目前身分分布](images/screenshot-overview-light.png)

航圖下方是四張指標卡、每日曲線與回訪座標：

- **每日訊號**：切換瀏覽頁數／每日訪客，點圖表或拖動日期軸查看當天數據，鍵盤也能操作。每日訪客按當天去重，跨日數字不能加總成全期人數。
- **回訪座標**：把已辨識會員／匿名訪客，按最後造訪分成 7 天內、7–30 天、超過 30 天。每人只在一格，百分比以全站訪客為分母；點格子進入同條件的名單。這是目前的分布，不是轉換率。

![航圖局部：以實際 session 分組的顧客旅程](images/screenshot-journey-light.png)

## 名單與個人旅程

名單可用搜尋、身分、標籤、分群和最近活躍時間篩選，結果可直接匯出 CSV。手機上次要欄位會收起，標籤改顯示在名稱下方，不需要左右捲動。

![訪客名單](images/screenshot-people-light.png)

個人頁的寬幅航圖可切換來訪與事件種類，往下保留逐筆紀錄、載入更早事件，以及身分、標籤、裝置和來源。管理員可在這裡刪除整個人的資料。

![個人旅程](images/screenshot-person-light.png)

## 頁面、標籤與分群

「頁面」列出每個路徑的訪客與瀏覽數，以及看了這一頁會得到哪些標籤，可從任一列直接建立標籤。

![頁面](images/screenshot-pages-light.png)

標籤用規則描述「做過什麼事的人」：看過某個路徑底下的頁面、網址或標題含某些字、觸發過某個事件，並可設定要符合幾次。規則改了，舊資料會跟著重算。

![標籤](images/screenshot-labels-light.png)

分群把標籤、來源、email、最近有沒有來、看過幾頁組成一份名單，分成「每一條都要符合／至少符合一條／一條都不能符合」三組。右側會隨條件更新符合人數與名單預覽；對象是「所有人」時要先加一個條件才開始計算。存起來之後，每次打開都是當下的結果。

![分群清單](images/screenshot-segments-light.png)
![分群編輯與即時預覽](images/screenshot-segment-light.png)

## 安裝與設定：先看清楚，再開始採集

每個網站在這裡設定同意、DNT、自動瀏覽／點擊／捲動、SPA 模式、query 與來源清理、忽略區塊、traits 白名單和身分政策。可直接選最少採集設定；必須按儲存才會套用。HTML、React/Vite、Next.js、Vue/Vite、Nuxt 3/4 與 GTM 都有範例與生命週期說明。

![安裝與設定](images/screenshot-install-light.png)
![框架安裝與同意／登入生命週期教學](images/signal-install-light.png)

同一頁的身分模擬器展示再次造訪、跨裝置登入、登出、清除儲存、拒絕同意與重複安裝。左側改輸入，中間看送出前的 payload，右側看身分匹配。所有操作都留在本機示範，不寫入 analytics。

![身分模擬器：兩個瀏覽器明確送出相同會員 ID 後合流](images/signal-identity-light.png)

正式採集前，也可建立 15 分鐘安裝測試碼、在被追蹤網站載入測試 snippet，再回來檢查 collector 回執。回執顯示清理後的事件、來源和身分簽署狀態，**不建立人物或增加瀏覽數**；操作與排錯見 [安裝回執步驟](tracking.md#real-installation-receipt)。

[圖解操作與整合指南](tracking.md#illustrated-walkthrough) · [驗證與重拍方式](signal-console-verification.md)

## 連線與存取、帳號設定

「連線與存取」可綁定 GitHub／Google、建立與撤銷 API 金鑰、管理 OAuth 應用授權，並從實際請求核對用量。部署端沒有設定供應商憑證時，綁定按鈕會停用並說明原因。細節見[帳號綁定、OAuth、API 與 MCP](accounts.zh_tw.md#帳號綁定oauthapi-與-mcp)。

![連線與存取](images/screenshot-connections-light.png)

「帳號設定」管理個人資料與密碼；管理員另可新增帳號，以及設定註冊與審核方式。

![帳號設定](images/screenshot-settings-light.png)

## 登入、深色與手機

![登入頁](images/screenshot-login-light.png)

深色模式讓同一組 token 換成深色值：石墨底、較亮的卡片面與萊姆重點色。兩種主題的內文與次要文字都符合 WCAG AA 對比，並在 1440 與 390 px 寬度逐頁檢查。

![深色總覽](images/screenshot-overview-dark.png)
![深色名單](images/screenshot-people-dark.png)
![深色航圖局部](images/screenshot-journey-dark.png)

390px 寬的手機版頁面不會左右捲動：導覽收進選單，名單、頁面與標籤列表改成直向堆疊的列，只有行為航圖本身可在面板內左右捲動。

<p>
  <img src="images/screenshot-mobile.png" alt="手機總覽" width="300">
  <img src="images/screenshot-people-mobile.png" alt="手機名單" width="300">
</p>

## 功能

- **一行程式碼就能裝**：可設定自動記錄瀏覽、點擊和捲動深度，支援 history、hash 與手動 SPA。追蹤器不建立 cookie，不載入第三方程式。
- **把匿名訪客認出來**：以網站內穩定的 `user_id` 連接多個裝置；舊版 email-only identify 保持相容且可關閉。不同會員 ID 不會因共用 email 而合併。
- **顧客行為航圖與個人時間軸**：看了哪些頁、從哪裡來、用什麼裝置、觸發過哪些事件，一次來訪一段。
- **標籤與分群**：規則式標籤會回溯重算；分群即時預覽人數，名單永遠是當下結果。
- **回訪座標與每日訊號**：一眼看出會員／匿名訪客的活躍分布與每日流量。
- **CSV 匯出**：名單和分群都可以匯出，包含身分、活躍時間、搜尋、標籤與分群條件。
- **多個網站、多個帳號**：每個網站有自己的追蹤金鑰和允許的來源。成員只看得到指定給他的網站。
- **隱私**：不存訪客的 IP；可以設定事件只留幾天；可以整個刪掉某個人；可以尊重瀏覽器的「不要追蹤」。
- **帳號**：第一個打開網頁的人建立管理員，沒有預設帳號，也沒有預設密碼。密碼用 Argon2 雜湊，登入是 HttpOnly cookie。之後的成員由管理員新增，或依註冊設定申請、審核。
- **API 與 MCP**：以有範圍的金鑰或 OAuth 授權讀取報表，每次請求都有用量與稽核紀錄。
- 淺色、深色與跟隨系統三種外觀。
