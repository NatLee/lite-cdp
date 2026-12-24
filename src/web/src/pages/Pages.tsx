import { FileText, Search, Tag } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { api } from "../api";
import { PageBody, useSite } from "../components/Layout";
import { LabelChips } from "../components/people";
import { Empty, ErrorBanner, Loading, PageHeader, Refreshing } from "../components/ui";
import { num, timeAgo } from "../lib/format";
import { useAsync, useSearchText } from "../lib/hooks";

const RANGES = [7, 30, 90];
/** 伺服器一次最多回這麼多頁 */
const LIMIT = 200;

export function Pages() {
  const site = useSite();
  // 期間和搜尋都寫在網址裡：重新整理、按上一頁、分享連結都還在
  const [params, setParams] = useSearchParams();
  const days = RANGES.find((d) => d === Number(params.get("days"))) ?? 30;
  const q = params.get("q") ?? "";
  const set = (next: { days?: number; q?: string }) => {
    const query = { days, q, ...next };
    setParams({ ...(query.days !== 30 && { days: String(query.days) }), ...(query.q && { q: query.q }) }, { replace: true });
  };
  const [search, setSearch] = useSearchText(q, (q) => set({ q }));
  const { data, error, loading } = useAsync(() => api.pages(site.id, { days, q: q || undefined }), [site.id, days, q]);

  return (
    <PageBody>
      <PageHeader title="頁面" subtitle="哪些頁面有人看、多少人看；也能看出每一頁會讓訪客得到哪些標籤。" />
      <div className="filter-bar card">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
          <input
            className="input pl-9"
            type="search"
            aria-label="搜尋"
            placeholder="搜尋路徑或標題"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input w-auto" aria-label="期間" value={days} onChange={(e) => set({ days: Number(e.target.value) })}>
          {RANGES.map((d) => (
            <option key={d} value={d}>
              最近 {d} 天
            </option>
          ))}
        </select>
      </div>
      {error && <ErrorBanner message={error} />}
      {!data && !error && <Loading />}
      {data && !error && (
        <Refreshing active={loading}>
        <div className="card overflow-hidden">
          {data.length === 0 ? (
            <Empty icon={FileText} title={q ? "沒有符合的頁面" : "這段期間沒有人看過任何頁面"} />
          ) : (
            <div className="overflow-x-auto">
              <table className="stack-table stack-table-pages w-full">
                <thead>
                  <tr className="border-b border-zinc-100 dark:border-zinc-800">
                    <th className="th">頁面</th>
                    <th className="th">會得到的標籤</th>
                    <th className="th text-right">訪客</th>
                    <th className="th text-right">瀏覽</th>
                    <th className="th">最近一次</th>
                    <th className="th" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {data.map((p) => (
                    <tr key={p.path} className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                      <td className="td sm:max-w-80">
                        <p className="truncate font-semibold">{p.title || p.path}</p>
                        <a
                          className="block truncate font-mono text-xs text-zinc-500 hover:underline dark:text-zinc-400"
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {p.path}
                        </a>
                      </td>
                      <td className="td">
                        <LabelChips labels={p.labels} />
                      </td>
                      <td className="td tabular-nums sm:text-right" data-label="訪客">{num(p.visitors)}</td>
                      <td className="td tabular-nums sm:text-right" data-label="瀏覽">{num(p.pageviews)}</td>
                      <td className="td whitespace-nowrap text-zinc-600 dark:text-zinc-300" data-label="最近一次">{timeAgo(p.last_at)}</td>
                      <td className="td text-right whitespace-nowrap">
                        <Link
                          className="btn btn-ghost btn-sm"
                          to={`/s/${site.id}/labels?path=${encodeURIComponent(p.path)}`}
                          title="用這個路徑建一個標籤"
                        >
                          <Tag className="size-4" /> 建標籤
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.length >= LIMIT && (
            <p className="border-t border-zinc-100 px-4 py-3 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              只列出瀏覽最多的 {LIMIT} 頁；用上面的搜尋找其他頁面。
            </p>
          )}
        </div>
        </Refreshing>
      )}
    </PageBody>
  );
}
