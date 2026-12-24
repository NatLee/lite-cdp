import { ArrowUpRight, Check, Copy, ShieldCheck } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { api } from "../api";
import { useSites } from "../components/Layout";
import { ErrorBanner, Spinner, useToast } from "../components/ui";
import { COPY_FAILED, copyText, selectContents } from "../lib/clipboard";
import { dateTime, parseLines } from "../lib/format";
import { errorText } from "../lib/hooks";
import type { Site } from "../types";
import { legacyPolicy, minimalPolicy, previewUrl, type CollectionPolicy } from "./policy";
import { frameworkNotes, frameworks, installationTemplate, lifecycleTemplate, type Framework } from "./templates";

function PanelHeading({ id, kicker, title, aside }: { id: string; kicker: string; title: string; aside?: ReactNode }) {
  return (
    <div className="signal-section-heading">
      <div>
        <p className="signal-kicker">{kicker}</p>
        <h2 id={id}>{title}</h2>
      </div>
      {aside}
    </div>
  );
}

function Code({ label, code }: { label: string; code: string }) {
  const block = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = async () => {
    const ok = await copyText(code);
    setCopied(ok);
    if (ok) window.setTimeout(() => setCopied(null), 1500);
    else if (block.current) selectContents(block.current);
  };
  return (
    <>
      <div className="signal-code">
        <pre ref={block} aria-label={label}>
          {code}
        </pre>
        <button type="button" aria-label={`複製${label}`} onClick={() => void copy()}>
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "已複製" : "複製"}
        </button>
      </div>
      {copied === false && (
        <p role="alert" className="hint">
          {COPY_FAILED}
        </p>
      )}
    </>
  );
}

const TOGGLES: [keyof CollectionPolicy, string, string][] = [
  ["consent_required", "要求訪客同意", "同意前不建立 ID、不累積佇列。CMP 每次開頁通知選擇。"],
  ["respect_dnt", "尊重 Do Not Track", "啟用時，瀏覽器 DNT 優先於同意。"],
  ["auto_page", "自動頁面瀏覽", "關閉後只在應用主動呼叫 page() 時記錄。"],
  ["auto_click", "自動點擊", "只收連結、按鈕和 data-cdp-click。"],
  ["auto_scroll", "自動捲動深度", "記錄 25 / 50 / 75 / 100%，每頁各一次。"],
  ["click_text", "包含點擊文字", "文字可能含個人資訊；關閉時使用一般 click 名稱。"],
  ["legacy_email", "相容舊版 email 識別", "只匹配尚無 user_id 的舊版人物。不同會員 ID 永不因 email 合併。"],
  ["require_signed_identity", "要求伺服器簽署會員 ID", "啟用前先完成後端簽章；一般瀏覽器 identify 屬於網站宣告身分。"],
];

/** 一行一個的清單。自己記著打到一半的字，不然每按一次 Enter 換行都會被吃掉。 */
function ListField({
  label,
  value,
  placeholder,
  disabled,
  onChange,
  children,
}: {
  label: string;
  value: string[];
  placeholder: string;
  disabled?: boolean;
  onChange: (value: string[]) => void;
  children?: ReactNode;
}) {
  const [text, setText] = useState(value.join("\n"));
  const key = JSON.stringify(value);
  const [shown, setShown] = useState(key);
  if (shown !== key) {
    setShown(key);
    if (JSON.stringify(parseLines(text)) !== key) setText(value.join("\n"));
  }
  return (
    <div className="policy-field">
      <label>
        {label}
        <textarea
          className="input"
          rows={2}
          disabled={disabled}
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseLines(e.target.value));
          }}
        />
      </label>
      {children}
    </div>
  );
}

/** 採集政策：草稿由安裝頁保管，換分頁、存別的表單都不會不見。 */
export function PolicyEditor({
  site,
  policy,
  dirty,
  onChange,
}: {
  site: Site;
  policy: CollectionPolicy;
  dirty: boolean;
  onChange: (policy: CollectionPolicy) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { reloadSites } = useSites();
  const toast = useToast();
  const change = (next: Partial<CollectionPolicy>) => onChange({ ...policy, ...next });

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      for (const selector of policy.ignore_selectors) {
        try {
          document.querySelector(selector);
        } catch {
          throw new Error(`無效的 CSS selector：${selector}`);
        }
      }
      const saved = await api.updateSite(site.id, { collection_policy: policy });
      onChange(saved.collection_policy ?? legacyPolicy);
      await reloadSites();
      toast("採集政策已儲存");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="signal-panel policy-editor" aria-labelledby="policy-title">
      <PanelHeading
        id="policy-title"
        kicker="COLLECTION POLICY / 採集政策"
        title="每個網站，明確決定收什麼。"
        aside={
          <button type="button" className="btn btn-secondary" onClick={() => onChange({ ...minimalPolicy })}>
            使用最少採集設定
          </button>
        }
      />
      <p className="signal-intro">按儲存之後，新打開的頁面就用新的設定。「身分演練」會先預覽還沒儲存的選擇。</p>
      <div className="policy-grid">
        {TOGGLES.map(([field, label, hint]) => (
          <label className="policy-toggle" key={field}>
            <input
              type="checkbox"
              aria-label={label}
              checked={Boolean(policy[field])}
              onChange={(e) => change({ [field]: e.target.checked })}
            />
            <span>
              <strong>{label}</strong>
              <small>{hint}</small>
            </span>
          </label>
        ))}
      </div>
      <div className="policy-fields">
        <label className="policy-field">
          SPA 換頁模式
          <select
            className="input"
            value={policy.spa_mode}
            onChange={(e) => change({ spa_mode: e.target.value as CollectionPolicy["spa_mode"] })}
          >
            <option value="history">History（React / Next / Vue）</option>
            <option value="hash">Hash（#/route）</option>
            <option value="manual">Manual（自己呼叫 page）</option>
          </select>
        </label>
        <label className="policy-field">
          網址參數
          <select
            className="input"
            value={policy.query_mode}
            onChange={(e) => change({ query_mode: e.target.value as CollectionPolicy["query_mode"] })}
          >
            <option value="strip">全部移除 query</option>
            <option value="allowlist">只保留清單內參數</option>
            <option value="keep">保留全部（舊版）</option>
          </select>
        </label>
        <label className="policy-field">
          來源網址
          <select
            className="input"
            value={policy.referrer_scope}
            onChange={(e) => change({ referrer_scope: e.target.value as CollectionPolicy["referrer_scope"] })}
          >
            <option value="none">不收</option>
            <option value="origin">只收 origin</option>
            <option value="full">完整網址（仍套參數設定）</option>
          </select>
        </label>
        <ListField
          label="允許的 query 名稱"
          placeholder="campaign"
          value={policy.query_allowlist}
          onChange={(query_allowlist) => change({ query_allowlist })}
        />
        <ListField
          label="略過點擊的 CSS selectors"
          placeholder=".private-area"
          value={policy.ignore_selectors}
          onChange={(ignore_selectors) => change({ ignore_selectors })}
        />
        <ListField
          label="允許的會員 traits"
          placeholder={"plan\ncompany_size"}
          disabled={policy.allowed_traits === null}
          value={policy.allowed_traits ?? []}
          onChange={(allowed_traits) => change({ allowed_traits })}
        >
          <label className="policy-legacy">
            <input
              type="checkbox"
              checked={policy.allowed_traits === null}
              onChange={(e) => change({ allowed_traits: e.target.checked ? null : [] })}
            />
            相容舊版任意 scalar traits
          </label>
        </ListField>
      </div>
      <div className="policy-preview">
        <ShieldCheck size={20} />
        <span>送出前預覽</span>
        <code>{previewUrl("https://shop.example/pricing?email=private&campaign=spring#details", policy)}</code>
      </div>
      {error && <ErrorBanner message={error} />}
      <div className="form-footer">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>
          {busy && <Spinner />} 儲存採集設定
        </button>
        <span role="status">{dirty ? "有尚未儲存的變更" : "使用已儲存設定"}</span>
      </div>
      <details className="signal-details">
        <summary>伺服器簽章、信任範圍與資料界線</summary>
        <p>
          公開 key 不驗證登入身分。要標記「伺服器驗證」，請由自己的後端以 HMAC-SHA256 簽署本站 key、user_id、到期秒數；最長一小時。簽章只驗證會員
          ID，email 和 traits 仍是網站提供的屬性。
        </p>
        <Code
          label="伺服器簽章範例"
          code={`// Node.js server only. CDP_IDENTITY_SECRET 必須留在伺服器。\nimport { createHmac } from "node:crypto";\nconst userId = String(authenticatedUser.id);\nconst expires_at = Math.floor(Date.now() / 1000) + 900;\nconst message = [${JSON.stringify(site.key)}, userId, expires_at].join("\\n");\nconst signature = createHmac("sha256", process.env.CDP_IDENTITY_SECRET)\n  .update(message).digest("hex");\n// 將這個短效 proof 回傳給已登入的瀏覽器，再呼叫 identify：\nconst identity = { user_id: userId, proof: { expires_at, signature } };`}
        />
        <p>
          管理員可透過已登入的 <code>GET /api/sites/{site.id}/identity-secret</code>{" "}
          取得本站簽章密鑰，放進自己的伺服器環境變數；不要貼進網站或 GTM。不同站點、子網域與裝置預設隔離。未實作跨站匿名串接。
        </p>
      </details>
    </section>
  );
}

/** 貼進網站的那一段程式：打開安裝頁第一個看到的就是它。 */
export function Snippet({
  site,
  origin,
  policy,
  framework,
  onFramework,
}: {
  site: Site;
  origin: string;
  policy: CollectionPolicy;
  framework: Framework;
  onFramework: (framework: Framework) => void;
}) {
  return (
    <section className="signal-panel integration-panel" aria-labelledby="snippet-title">
      <PanelHeading id="snippet-title" kicker="ONE LOADER / 追蹤程式碼" title="用你的框架，裝一次就好。" />
      <div role="tablist" aria-label="網站框架" className="framework-tabs">
        {frameworks.map((name) => (
          <button
            type="button"
            role="tab"
            aria-selected={framework === name}
            aria-controls="framework-example"
            key={name}
            onClick={() => onFramework(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div id="framework-example" role="tabpanel" aria-label={framework}>
        <Code label="追蹤程式碼" code={installationTemplate(framework, origin, site.key)} />
        <p className="integration-note">{frameworkNotes[framework]}</p>
      </div>
      <div className="integration-rules">
        <p>
          <b>SPA / {policy.spa_mode}</b>{" "}
          {policy.spa_mode === "manual"
            ? "請在 router 完成且標題更新後呼叫 cdp.page()；關閉自動頁面瀏覽可避免初始頁重複。"
            : "自動監聽已啟用的 router 模式；不要再加 router hook 呼叫 page()，以免重複。"}
        </p>
        <p>
          <b>同意與登入</b> 載入 script 可以先讀取公開設定。未同意時不建立追蹤 ID。登入後明確提供 user_id；登出輪替所有已開分頁的匿名識別。
        </p>
        <p>
          <b>單例</b> 相同 key 再次載入安全略過；不同 key 或 endpoint 會在 Console 與 <code>cdp.status()</code> 顯示衝突。
        </p>
      </div>
      <details className="signal-details">
        <summary>串接 CMP、登入、登出與自訂事件</summary>
        <Code label="生命週期範例" code={lifecycleTemplate} />
        <p>
          在 consent grant 後再呼叫 identify。任意 props 是網站主動提供的自訂事件資料；請不要放密碼、卡號或不需要的個人資訊。用{" "}
          <code>data-cdp-ignore</code> 排除區塊點擊，不能當作自訂 props 遮罩。
        </p>
      </details>
      <div className="integration-reference">
        <a href="https://nextjs.org/docs/app/guides/scripts" target="_blank" rel="noreferrer">
          Next Script <ArrowUpRight size={16} />
        </a>
        <a href="https://react.dev/reference/react/StrictMode" target="_blank" rel="noreferrer">
          React StrictMode <ArrowUpRight size={16} />
        </a>
        <a href="https://nuxt.com/docs/4.x/directory-structure/app/plugins" target="_blank" rel="noreferrer">
          Nuxt Plugins <ArrowUpRight size={16} />
        </a>
        <a href="https://support.google.com/tagmanager/answer/10718549" target="_blank" rel="noreferrer">
          GTM Consent <ArrowUpRight size={16} />
        </a>
      </div>
    </section>
  );
}

/** 裝好之後用短效測試碼確認真的有收到，不寫進正式資料。 */
export function Receipt({ site, origin, framework }: { site: Site; origin: string; framework: Framework }) {
  const [test, setTest] = useState<{ token: string; expires_at: string } | null>(null);
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof api.installationReceipt>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const start = () =>
    run(async () => {
      setTest(await api.createInstallationTest(site.id));
      setReceipt(null);
    });
  const refresh = () =>
    run(async () => {
      if (test) setReceipt(await api.installationReceipt(site.id, test.token));
    });

  return (
    <section className="signal-panel receipt-panel" aria-labelledby="receipt-title">
      <PanelHeading id="receipt-title" kicker="REAL RECEIPT / 安裝收據" title="讓真實網站回傳一張收據。" />
      <p className="signal-intro">
        用短效測試碼暫時換掉網站測試頁上的程式碼，就能確認有沒有收到。只寫診斷收據，不會建立人物、事件或標籤；允許的來源、同意和採集政策照樣檢查。
      </p>
      <button type="button" className={`btn ${test ? "btn-secondary" : "btn-primary"}`} disabled={busy} onClick={() => void start()}>
        {busy && !test && <Spinner />} {test ? "建立新的測試碼" : "建立 15 分鐘測試碼"}
      </button>
      {test && (
        <div className="receipt-body">
          <p>到期：{dateTime(test.expires_at)}。安裝後依網站 CMP 授予採集同意並瀏覽一頁。</p>
          <Code label="安裝測試碼" code={installationTemplate(framework, origin, site.key, test.token)} />
          <p>網站已載入 tracker 時，可在瀏覽器 Console 執行以下指令；此頁之後的事件會進測試收據，重新整理回到正式設定。</p>
          <Code
            label="已載入網站測試"
            code={`cdp.test(${JSON.stringify(test.token)});\n// 僅在訪客已同意時通知：\ncdp.consent(true);\ncdp.page();\ncdp.flush();`}
          />
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void refresh()}>
            {busy && <Spinner />} 檢查收據
          </button>
          <div className="receipt-result" role="status">
            {receipt?.expired ? (
              "測試碼已過期，請建立新的測試。"
            ) : receipt?.receipt ? (
              <>
                <strong>已收到測試資料</strong>
                <p>
                  來源：{receipt.receipt.origin || "未提供 Origin（例如同源或伺服器請求）"} · {receipt.receipt.events.length} 筆事件 ·
                  正式分析未寫入
                </p>
                <pre aria-label="實際安裝收據">{JSON.stringify(receipt.receipt, null, 2)}</pre>
              </>
            ) : (
              "尚未收到這次測試的資料。"
            )}
          </div>
        </div>
      )}
      {error && (
        <div className="mt-4">
          <ErrorBanner message={error} />
        </div>
      )}
      <details className="signal-details">
        <summary>沒有收到時，依序檢查</summary>
        <ol>
          <li>
            在網站 Console 查看 <code>cdp.status()</code>：是否等待同意、DNT、重複 key 或網路失敗。
          </li>
          <li>確認網站 origin 在允許清單，站點仍啟用；CSP 的 script-src / connect-src 允許 CDP 網址。</li>
          <li>Network 應先有 tracker-config，允許採集後才有 collect。4xx 不重試；429／5xx／網路錯誤最多三次。</li>
          <li>Headless／bot User-Agent 正式資料會略過；測試收據會標記 bot。不要用舊的「最後收到事件」時間判定這次安裝。</li>
        </ol>
      </details>
    </section>
  );
}

const QUERY_TEXT = { strip: "移除網址參數", allowlist: "只留清單內的參數", keep: "保留網址參數" } as const;

/** 沒有權限改的人看得到目前收些什麼。 */
export function PolicySummary({ policy }: { policy: CollectionPolicy }) {
  return (
    <div className="signal-policy-summary">
      <ShieldCheck size={20} />
      <span>
        目前政策：{policy.consent_required ? "訪客同意後才收" : "開頁就開始收"}・{QUERY_TEXT[policy.query_mode]}・SPA {policy.spa_mode}
        。採集設定由管理員調整。
      </span>
    </div>
  );
}

export function DataBoundary({ retentionDays }: { retentionDays: number | undefined }) {
  return (
    <section className="signal-data-note">
      <h3>資料界線，是產品的一部分。</h3>
      <p>
        不採集 IP 資料庫紀錄、canvas／字型指紋、整份 DOM 或表單輸入。User-Agent 用於瀏覽器類型與 bot
        過濾。事件時間來自瀏覽器，另存伺服器收到時間；舊版事件只有收到時間。
        {retentionDays
          ? `事件保留 ${retentionDays} 天；人物資料另行管理。`
          : "目前未設定事件自動刪除；管理員可設定 CDP_RETENTION_DAYS。"}
      </p>
    </section>
  );
}
