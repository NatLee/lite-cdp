import { AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge, ErrorBanner, Loading } from "../components/ui";
import { dateTime } from "../lib/format";
import { errorText } from "../lib/hooks";
import { accessRequest } from "./api";
import type { Consent } from "./types";

const SCOPE_TEXT: Record<string, string> = {
  "reports:read": "讀取站台、流量、頁面與分群摘要",
  "people:read": "讀取個人的完整事件、網址與事件屬性",
};

export function Authorize({ requestId }: { requestId?: string }) {
  const id = requestId ?? new URLSearchParams(window.location.search).get("request_id") ?? "";
  const [consent, setConsent] = useState<Consent | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    if (!id || id.length > 256) {
      setError("授權請求不存在或已失效，請回到原應用重新開始。");
      return;
    }
    accessRequest<Consent>(`/consents/${encodeURIComponent(id)}`)
      .then((data) => {
        if (current) setConsent(data);
      })
      .catch((e) => {
        if (current) setError(errorText(e));
      });
    return () => {
      current = false;
    };
  }, [id]);

  return (
    <main className="access-workspace access-consent">
      <p className="access-rubric">應用授權 / OAUTH CONSENT</p>
      {error ? (
        <div className="mt-4">
          <ErrorBanner message={error} />
        </div>
      ) : !consent ? (
        <Loading label="正在核對授權請求…" />
      ) : (
        <>
          <h1>授權 {consent.client_name}</h1>
          <p>
            以 {consent.user.display_name}（{consent.user.username}）的身分授權此應用。
          </p>
          {consent.self_registered && (
            <div role="note" className="access-warning">
              <AlertTriangle size={20} />
              <p>
                <strong>這個應用是自己登記的，管理員沒有查證過。</strong>
                名稱可以隨便取，請先確認下面的網站是你認得的；不確定就拒絕。
              </p>
            </div>
          )}
          <dl>
            <dt>授權後前往</dt>
            <dd className="access-wrap font-mono">{consent.redirect_host}</dd>
            <dt>允許的操作範圍</dt>
            <dd>
              <ul className="grid gap-2">
                {consent.scopes.map((scope) => (
                  <li key={scope}>
                    {SCOPE_TEXT[scope] && `${SCOPE_TEXT[scope]} `}
                    <code>{scope}</code>{" "}
                    {consent.mutating_scopes.includes(scope) && <Badge tone="amber">可以改動資料</Badge>}
                  </li>
                ))}
              </ul>
            </dd>
            <dt>限定資源</dt>
            <dd className="access-wrap">{consent.resource}</dd>
            <dt>請求到期時間</dt>
            <dd title={consent.expires_at}>{dateTime(consent.expires_at)}</dd>
          </dl>
          <p>應用仍受目前帳號與資料權限限制；可在「連線與存取」撤銷授權。</p>
          <form
            method="post"
            action={`/oauth/consent/${encodeURIComponent(consent.request_id)}`}
            className="access-actions"
          >
            <button className="btn btn-primary" name="decision" value="approve">
              同意授權
            </button>
            <button className="btn btn-secondary" name="decision" value="deny">
              拒絕
            </button>
          </form>
        </>
      )}
      <a className="access-back" href="/connections">
        返回連線與存取
      </a>
    </main>
  );
}
