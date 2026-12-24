[English](development.md) | 繁體中文 · [回到 README](../README.zh_tw.md)

# 開發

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

API 和收資料的格式在 [docs/api.md](api.md)。

## 重拍截圖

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

三支腳本都會檢查沒有頁面錯誤與水平溢出，並套用 [前端樣式稽核](frontend_style_audit.py)（4px 間距、兩種字重、圖示尺寸）。

## 設計與驗證

[產業介面設計與驗證](industry-design.md) 說明這次的專用元件與真實資料互動；[視覺分析設計與驗證](visual-insights.md) 說明分布定義與驗證；[原版型紀錄](design.md) 說明版型、響應式、後端修正及驗證範圍。三份都是寫下當時的設計紀錄。封面是可編輯的 SVG，分成[淺色](images/cover.svg)與[深色](images/cover-dark.svg)兩版，依瀏覽器的配色設定顯示；應用畫面由 [擷取腳本](capture-screenshots.py) 對隔離的 demo 執行個體重拍。介面的共用色彩、圓角與陰影設定集中在 `src/web/src/styles/tokens.css`。
