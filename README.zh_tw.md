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

流量分析工具會告訴你「這個月有幾個人來」，但行銷和業務想知道的通常是另一件事：**哪些人**看了價格頁三次卻沒留資料、上個月買過東西的人最近有沒有再回來、放進購物車沒結帳的是誰。

**Lite CDP 是一個自己架的小型顧客資料平台**，適合一個或幾個網站。在網頁裡加一行程式碼，每次來訪就會記成一條看得懂的路徑。訪客登入後，由你的網站傳入會員 ID，之前的匿名紀錄就會接到這個人身上。接著用規則貼標籤、組出名單，匯出去寄信或投廣告。

資料留在你自己的機器上，都在一個 SQLite 檔案裡。

## 它能做什麼

| 功能 | 做什麼 |
|---|---|
| **一行程式碼就能裝** | 自動記錄瀏覽、點擊和捲動深度，單頁式網站也行；附 React、Next.js、Vue、Nuxt 和 GTM 範例 |
| **看得懂的旅程** | 一次來訪的瀏覽、互動和登入排成一條路徑，每個人都有自己的時間軸 |
| **說得清楚的身分** | 只用網站傳入的會員 ID 合併人物，不拿 IP、瀏覽器特徵或 LLM 去猜 |
| **標籤** | 「看過價格頁至少 3 次」這類規則，連舊資料一起算 |
| **分群** | 組合標籤、來源、最近活躍和瀏覽頁數，即時看到符合的人，可匯出 CSV |
| **隱私控制** | 每個網站各自設定同意和「不要追蹤」；不存 IP、可設保留天數、可整個刪掉一個人 |
| **多個網站和成員** | 每個網站有自己的金鑰和允許來源，成員只看得到指定給他的網站 |
| **API 與 MCP** | 用有範圍的金鑰或 OAuth 讀報表，留下用量和稽核紀錄 |

## 畫面

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-overview-light.png"><img src="docs/images/gallery/overview.webp" alt="總覽：重點數字與單次來訪的行為航圖" width="100%"></a>
      <br><b>總覽</b><br>從一次來訪開始，沿著路徑讀下去
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-people-light.png"><img src="docs/images/gallery/people.webp" alt="訪客名單、標籤與篩選" width="100%"></a>
      <br><b>名單</b><br>用標籤、分群和活躍時間篩選，再匯出
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-person-light.png"><img src="docs/images/gallery/person.webp" alt="個人旅程" width="100%"></a>
      <br><b>個人旅程</b><br>每次來訪、每個事件，一步一步看
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-segment-light.png"><img src="docs/images/gallery/segment.webp" alt="分群編輯與即時預覽" width="100%"></a>
      <br><b>分群編輯</b><br>一邊改條件，一邊看誰符合
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-install-light.png"><img src="docs/images/gallery/install.webp" alt="安裝與設定：各框架的追蹤程式碼" width="100%"></a>
      <br><b>安裝與設定</b><br>複製一行程式碼，再決定收什麼
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/signal-identity-light.png"><img src="docs/images/gallery/identity.webp" alt="身分模擬器：兩個瀏覽器送出相同會員 ID 後合流" width="100%"></a>
      <br><b>身分模擬器</b><br>試試兩台裝置怎麼變成同一位會員
    </td>
  </tr>
</table>

畫面中的人物和數字都來自內建的虛構 demo，點圖片可以看完整畫面。深色模式、手機版和其他畫面見[畫面導覽](docs/tour.zh_tw.md)。

## 快速開始

```bash
git clone https://github.com/NatLee/lite-cdp.git
cd lite-cdp
docker compose up -d --build
```

打開 <http://127.0.0.1:8585>，建立管理員帳號；系統沒有預設帳號或密碼。新增一個網站，把它給你的這一行貼進每一頁的 `<head>`：

```html
<script async src="http://127.0.0.1:8585/t.js" data-key="你的追蹤金鑰"></script>
```

想先看有資料的樣子，可以在**空的**資料庫裡建立範例資料，密碼會印在畫面上：

```bash
docker compose run --rm lite-cdp lite-cdp demo
```

接下來：[接上同意、登入和自訂事件](docs/configuration.zh_tw.md#追蹤程式碼)，或[放到網路上](docs/configuration.zh_tw.md#放到網路上)。

> Lite CDP 存的是個人資料，請依所在地的法律告知訪客並取得同意。軟體本身會留什麼、不留什麼，見[隱私](docs/configuration.zh_tw.md#隱私)。

## 適合和不適合

適合：一個或幾個網站、想知道「誰」做了什麼、想自己保管資料的團隊。只要一台小機器和一個 SQLite 檔案。

不適合：需要即時串接廣告平台、跨 App 和線下資料整合、或每天上億筆事件的情境。那是大型 CDP 的工作。

## 文件

| 文件 | 內容 |
|---|---|
| [畫面導覽](docs/tour.zh_tw.md) | 每個畫面的淺色、深色和手機版，以及完整功能清單 |
| [安裝與設定](docs/configuration.zh_tw.md) | 第一次啟動、追蹤程式碼、放到網路上、隱私、環境變數、備份 |
| [追蹤與身分契約](docs/tracking.md) | 圖解操作、各框架範例、同意流程、會員 ID 簽署、安裝測試回執（英文） |
| [帳號與註冊](docs/accounts.zh_tw.md) | 第一位管理員、成員註冊與審核、連接外部應用 |
| [開發](docs/development.zh_tw.md) | 本機執行、檢查指令、重拍截圖 |
| [存取指南](docs/access.md) | GitHub／Google 登入、API 金鑰、OAuth 與 MCP |
| [nginx 部署](docs/nginx-deployment.md) | HTTPS 網域、代理路由、升級方式（英文） |
| [API](docs/api.md) | 收資料的格式和所有端點 |
| [變更紀錄](CHANGELOG.md) | 各版本改了什麼 |

## 授權

[MIT](LICENSE) © Nat Lee
