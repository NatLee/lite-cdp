import { RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { api } from "../api";
import { PageBody, useSite, useSites } from "../components/Layout";
import { CardHeader } from "../components/people";
import { ErrorBanner, Loading, PageHeader, Spinner, useConfirm, useToast } from "../components/ui";
import { useApp, useUser } from "../context";
import { IdentitySimulator } from "../installation/IdentitySimulator";
import { legacyPolicy } from "../installation/policy";
import { DataBoundary, PolicyEditor, PolicySummary, Receipt, Snippet } from "../installation/Workbench";
import type { Framework } from "../installation/templates";
import { parseLines, timeAgo } from "../lib/format";
import { errorText, useAsync, useDraft } from "../lib/hooks";
import { useUnsavedGuard } from "../lib/unsaved";
import type { Site, SiteInput } from "../types";

type Tab = "code" | "policy" | "identity" | "settings";

/** 網站設定表單的內容；和伺服器上的值比，就知道改了哪幾項。 */
const formOf = (site: Site) => ({
  name: site.name,
  url: site.url,
  origins: site.allowed_origins.join("\n"),
  active: site.active,
  memberIds: site.members.map((m) => m.id).sort((a, b) => a - b),
});
type SiteForm = ReturnType<typeof formOf>;

/** 只送改過的欄位：沒動成員就不送成員，別人剛改的也不會被舊的值蓋掉。 */
function changesOf(form: SiteForm, site: Site): SiteInput {
  const saved = formOf(site);
  return {
    ...(form.name !== saved.name && { name: form.name.trim() }),
    ...(form.url !== saved.url && { url: form.url.trim() }),
    ...(form.origins !== saved.origins && { allowed_origins: parseLines(form.origins) }),
    ...(form.active !== saved.active && { active: form.active }),
    ...(form.memberIds.join() !== saved.memberIds.join() && { member_ids: form.memberIds }),
  };
}

/** 管理員才看得到：名稱、允許的來源、成員、停收、換金鑰、刪除。 */
function SiteSettings({
  site,
  form,
  dirty,
  onChange,
  onLeave,
}: {
  site: Site;
  form: SiteForm;
  dirty: boolean;
  onChange: (form: SiteForm) => void;
  /** 網站刪掉了，沒存的內容不用再問 */
  onLeave: () => void;
}) {
  const { reloadSites } = useSites();
  const navigate = useNavigate();
  const toast = useToast();
  const { ask, dialog } = useConfirm();
  const users = useAsync(() => api.users(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const change = (next: Partial<SiteForm>) => onChange({ ...form, ...next });

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const saved = await api.updateSite(site.id, changesOf(form, site));
      onChange(formOf(saved));
      await reloadSites();
      toast("設定存好了");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const members = users.data?.filter((u) => u.role !== "admin" && !u.disabled) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <section className="card">
        <CardHeader title="網站設定" />
        <form
          className="flex flex-col gap-5 p-4 sm:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="set-name">
                名稱
              </label>
              <input
                id="set-name"
                className="input"
                maxLength={60}
                value={form.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="set-url">
                網址
              </label>
              <input
                id="set-url"
                className="input"
                type="url"
                value={form.url}
                onChange={(e) => change({ url: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="set-origins">
              允許的來源
            </label>
            <textarea
              id="set-origins"
              className="input font-mono"
              rows={3}
              placeholder={"https://www.example.com\nhttps://shop.example.com"}
              value={form.origins}
              onChange={(e) => change({ origins: e.target.value })}
            />
            <p className="hint">
              一行一個，只收這些網址的網頁送來的資料。留白就是都收（金鑰被抄走的話，別人也能送假資料進來）。
            </p>
          </div>
          <fieldset>
            <legend className="label">誰看得到</legend>
            <p className="hint mt-0 mb-2">管理員看得到所有網站；成員要勾了才看得到。</p>
            {users.error && <ErrorBanner message={users.error} />}
            {!users.data && !users.error && <Loading label="正在讀取帳號…" />}
            {users.data && members.length === 0 && (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">還沒有成員帳號，可以到「帳號設定」新增。</p>
            )}
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {members.map((u) => (
                <label key={u.id} className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={form.memberIds.includes(u.id)}
                    onChange={(e) =>
                      change({
                        memberIds: e.target.checked
                          ? [...form.memberIds, u.id].sort((a, b) => a - b)
                          : form.memberIds.filter((id) => id !== u.id),
                      })
                    }
                  />
                  {u.display_name}
                  <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{u.username}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-4 shrink-0"
              checked={form.active}
              onChange={(e) => change({ active: e.target.checked })}
            />
            <span>
              收資料
              <span className="ml-2 text-zinc-500 dark:text-zinc-400">取消勾選就先停收，已經收到的都還在</span>
            </span>
          </label>
          {error && <ErrorBanner message={error} />}
          <div className="form-footer">
            <button className="btn btn-primary" disabled={busy || !dirty || !form.name.trim()}>
              {busy && <Spinner />} 儲存
            </button>
            <span role="status">{dirty ? "有尚未儲存的變更" : "沒有未儲存的變更"}</span>
          </div>
        </form>
      </section>

      <section className="card border-rose-200 dark:border-rose-900/60">
        <CardHeader title="危險的操作" />
        <div className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              換一把金鑰。舊的馬上失效，網站上的追蹤程式碼沒更新之前收不到資料。
            </p>
            <button
              className="btn btn-secondary"
              onClick={() =>
                ask({
                  title: `換掉「${site.name}」的金鑰？`,
                  body: "舊的金鑰馬上失效，沒辦法換回來。換完之後要把新的追蹤程式碼貼到網站上，在那之前收不到資料。",
                  action: "換金鑰",
                  run: async () => {
                    await api.rotateKey(site.id);
                    await reloadSites();
                    toast("換了新的金鑰，記得更新網站上的追蹤程式碼");
                  },
                })
              }
            >
              <RefreshCw className="size-4" /> 換金鑰
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <p className="text-sm text-zinc-600 dark:text-zinc-300">刪除這個網站，連同所有人、事件、標籤和分群。</p>
            <button
              className="btn btn-danger"
              onClick={() =>
                ask({
                  title: `刪除「${site.name}」？`,
                  body: "所有人、事件、標籤和分群都會刪掉，沒辦法復原。",
                  action: "刪除",
                  run: async () => {
                    await api.deleteSite(site.id);
                    toast(`刪掉了「${site.name}」`);
                    onLeave();
                    navigate("/sites");
                    await reloadSites();
                  },
                })
              }
            >
              <Trash2 className="size-4" /> 刪除網站
            </button>
          </div>
        </div>
      </section>
      {dialog}
    </div>
  );
}

/**
 * 安裝與設定：一個分頁做一件事，先看到的是要貼進網站的程式碼。
 * 每張表單的草稿放在這裡，換分頁或存別張表單都不會不見。
 */
export function Install() {
  const site = useSite();
  const { meta } = useApp();
  const admin = useUser().role === "admin";
  const [params, setParams] = useSearchParams();
  const [framework, setFramework] = useState<Framework>("HTML");
  const policy = useDraft(site.collection_policy ?? legacyPolicy);
  const settings = useDraft(formOf(site));
  const guard = useUnsavedGuard(policy.dirty || settings.dirty);
  const origin = (meta?.public_url || window.location.origin).replace(/\/$/, "");

  const tabs: { id: Tab; label: string; dirty?: boolean }[] = [
    { id: "code", label: "安裝" },
    { id: "policy", label: "採集政策", dirty: policy.dirty },
    { id: "identity", label: "身分演練" },
    ...(admin ? [{ id: "settings" as const, label: "網站設定", dirty: settings.dirty }] : []),
  ];
  const tab = tabs.find((t) => t.id === params.get("tab"))?.id ?? "code";
  const open = (id: Tab) => setParams(id === "code" ? {} : { tab: id }, { replace: true });
  const panel = (id: Tab) => ({
    id: `install-${id}`,
    role: "tabpanel",
    "aria-labelledby": `install-tab-${id}`,
    hidden: tab !== id,
    className: "signal-workbench",
  });

  return (
    <PageBody>
      <PageHeader title="安裝與設定" subtitle={`把「${site.name}」的追蹤程式碼裝到網站上，決定收什麼、誰看得到。`} />
      <div className="signal-status">
        <span className={site.last_event_at ? "status-dot" : "status-dot idle"} />
        <strong>{site.last_event_at ? `已收到資料 · 最近一筆 ${timeAgo(site.last_event_at)}` : "尚未收到正式資料"}</strong>
        {!site.active && <span>已停止收資料</span>}
        <small>本站 key：{site.key.slice(0, 8)}…</small>
      </div>
      <div role="tablist" aria-label="安裝與設定" className="section-tabs">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`install-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`install-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => open(t.id)}
            onKeyDown={(e) => {
              const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!step) return;
              e.preventDefault();
              const next = tabs[(i + step + tabs.length) % tabs.length];
              open(next.id);
              document.getElementById(`install-tab-${next.id}`)?.focus();
            }}
          >
            {t.label}{" "}
            {t.dirty && <span className="unsaved-mark">未儲存</span>}
          </button>
        ))}
      </div>

      <div {...panel("code")}>
        <Snippet site={site} origin={origin} policy={policy.draft} framework={framework} onFramework={setFramework} />
        {admin && <Receipt site={site} origin={origin} framework={framework} />}
      </div>
      <div {...panel("policy")}>
        {admin ? (
          <PolicyEditor site={site} policy={policy.draft} dirty={policy.dirty} onChange={policy.setDraft} />
        ) : (
          <PolicySummary policy={policy.draft} />
        )}
        <DataBoundary retentionDays={meta?.retention_days} />
      </div>
      <div {...panel("identity")}>
        <IdentitySimulator policy={policy.draft} />
      </div>
      {admin && (
        <div {...panel("settings")}>
          <SiteSettings site={site} form={settings.draft} dirty={settings.dirty} onChange={settings.setDraft} onLeave={guard.leave} />
        </div>
      )}
      {guard.dialog}
    </PageBody>
  );
}
