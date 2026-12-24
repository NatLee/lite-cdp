import type {
  Account,
  AuthState,
  EventType,
  EventsPage,
  Label,
  LabelInput,
  Meta,
  Overview,
  PageRow,
  PeopleFilter,
  PeoplePage,
  PersonDetail,
  PersonKind,
  Role,
  Segment,
  SegmentInput,
  SegmentPreview,
  SegmentRules,
  Site,
  SiteInput,
  User,
} from "./types";

/** session 過期或沒登入會收到 401；App 聽到這個事件就回到登入頁。 */
export const UNAUTHORIZED_EVENT = "cdp:unauthorized";

/** 後端回 `{"error": "訊息"}` 時丟出這個，訊息直接給使用者看。 */
export class ApiError extends Error {
  readonly status: number;
  /** 完整的回應內容 */
  readonly data: unknown;
  constructor(status: number, message: string, data: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

/** 這幾個請求回 401 是「這次送的資料不對」，不是登入過期。 */
const SIGN_IN_PATHS = ["/auth/login", "/auth/setup", "/auth/register"];

/** 後端沒說原因（代理伺服器的錯誤頁、空的回應）時，用人看得懂的話講。 */
function statusMessage(status: number): string {
  if (status === 401) return "登入已經過期，請重新登入。";
  if (status === 413) return "送出的內容太大了。";
  if (status === 429) return "操作太頻繁，請稍等一下再試。";
  if (status >= 502 && status <= 504) return "伺服器暫時沒有回應，請稍後再試。";
  return `伺服器回應 ${status}`;
}

/** 存取管理和註冊的錯誤是英文加上固定的 `code`；照 `code` 換成中文。 */
const CODE_TEXT: Record<string, string> = {
  access_unavailable: "存取服務暫時無法使用，請稍後再試。",
  account_limit: "帳號數量已經到上限，請聯絡管理員。",
  already_signed_in: "請先登出，再註冊其他帳號。",
  client_limit: "等待授權的應用太多了，請改由管理員登記。",
  credential_limit: "金鑰數量已經到上限，請先撤銷不用的金鑰。",
  flow_limit: "同時進行的登入或授權太多，請稍後再試。",
  identity_conflict: "這個外部帳號已綁定其他帳號。",
  invalid_client_metadata: "應用名稱或回呼網址不符合規定。",
  invalid_credential: "金鑰的名稱、有效天數或通道不符合規定。",
  invalid_redirect: "回呼網址不符合規定：要用 HTTPS，或本機的 http 位址。",
  last_login_method: "這是最後一種登入方式，請先設定密碼或綁定另一個帳號再解除。",
  not_found: "找不到這筆資料，可能已經被刪除。",
  provider_disabled: "部署端尚未設定這個登入供應商。",
  rate_limited: "操作太頻繁，請稍等一下再試。",
  registration_already_reviewed: "這筆申請已由其他管理員處理。",
  registration_closed: "目前未開放註冊，請聯絡管理員。",
  setup_required: "請先建立第一位管理員。",
  username_taken: "這個帳號已經有人用了。",
};

/** 整個前端只有這一個 `fetch`；存取管理和註冊的模組也走這裡，錯誤的處理才會一樣。 */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "連不上伺服器，請確認網路後再試。", undefined);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown;
  let json = true;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = text;
    json = false;
  }
  if (res.status === 401 && !SIGN_IN_PATHS.includes(path)) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  if (!res.ok) {
    const { error, code } = (typeof data === "object" && data !== null ? data : {}) as { error?: unknown; code?: unknown };
    const known = typeof code === "string" && Object.hasOwn(CODE_TEXT, code) ? CODE_TEXT[code] : error;
    throw new ApiError(res.status, typeof known === "string" && known ? known : statusMessage(res.status), data);
  }
  if (!json) throw new ApiError(res.status, "伺服器回應的內容看不懂，請重新整理後再試。", data);
  return data as T;
}

const get = <T>(path: string) => request<T>("GET", path);
const post = <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {});
const patch = <T>(path: string, body: unknown) => request<T>("PATCH", path, body);
const del = <T = void>(path: string) => request<T>("DELETE", path);

function query(params: object): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** 瀏覽器的時區比 UTC 快幾分鐘（台北是 480）；每天的統計照這個切日。 */
const tzOffset = () => -new Date().getTimezoneOffset();

export const api = {
  meta: () => get<Meta>("/meta"),

  authState: () => get<AuthState>("/auth/state"),
  // 顯示名稱沒填就不送，後端會用帳號當名字
  setup: (input: { username: string; display_name: string; password: string }) =>
    post<User>("/auth/setup", { ...input, display_name: input.display_name || undefined }),
  login: (username: string, password: string) => post<User>("/auth/login", { username, password }),
  logout: () => post<void>("/auth/logout"),
  updateMe: (input: { display_name: string }) => patch<User>("/auth/me", input),
  changePassword: (currentPassword: string, newPassword: string) =>
    post<void>("/auth/password", { current_password: currentPassword, new_password: newPassword }),

  users: () => get<Account[]>("/users"),
  createUser: (input: { username: string; display_name: string; password: string; role: Role }) =>
    post<Account>("/users", { ...input, display_name: input.display_name || undefined }),
  updateUser: (id: number, input: { display_name?: string; role?: Role; disabled?: boolean; password?: string }) =>
    patch<Account>(`/users/${id}`, input),

  sites: () => get<Site[]>("/sites"),
  createSite: (input: SiteInput) => post<Site>("/sites", input),
  updateSite: (id: number, input: SiteInput) => patch<Site>(`/sites/${id}`, input),
  deleteSite: (id: number) => del(`/sites/${id}`),
  createInstallationTest: (id: number) => post<{token:string;expires_at:string}>(`/sites/${id}/installation-tests`),
  installationReceipt: (id:number, token:string) => get<{expired:boolean;received_at:string|null;receipt:null|{events:Record<string,unknown>[];origin:string;analytics_written:boolean;identity:unknown;bot:boolean}}>(`/sites/${id}/installation-tests/${encodeURIComponent(token)}`),
  rotateKey: (id: number) => post<Site>(`/sites/${id}/rotate-key`),

  overview: (site: number) => get<Overview>(`/sites/${site}/overview${query({ tz_offset: tzOffset() })}`),

  people: (site: number, filter: PeopleFilter = {}) => get<PeoplePage>(`/sites/${site}/people${query(filter)}`),
  person: (site: number, id: number) => get<PersonDetail>(`/sites/${site}/people/${id}`),
  deletePerson: (site: number, id: number) => del(`/sites/${site}/people/${id}`),
  events: (site: number, id: number, options: { before?: number; type?: EventType; limit?: number } = {}) =>
    get<EventsPage>(`/sites/${site}/people/${id}/events${query(options)}`),
  exportUrl: (site: number, filter: PeopleFilter) =>
    `/api/sites/${site}/people/export${query({ ...filter, page: undefined, per_page: undefined })}`,

  pages: (site: number, options: { days?: number; q?: string } = {}) =>
    get<PageRow[]>(`/sites/${site}/pages${query(options)}`),

  labels: (site: number) => get<Label[]>(`/sites/${site}/labels`),
  createLabel: (site: number, input: LabelInput) => post<Label>(`/sites/${site}/labels`, input),
  updateLabel: (site: number, id: number, input: LabelInput) => patch<Label>(`/sites/${site}/labels/${id}`, input),
  deleteLabel: (site: number, id: number) => del(`/sites/${site}/labels/${id}`),

  segments: (site: number) => get<Segment[]>(`/sites/${site}/segments`),
  segment: (site: number, id: number) => get<Segment>(`/sites/${site}/segments/${id}`),
  previewSegment: (site: number, kind: PersonKind, rules: SegmentRules) =>
    post<SegmentPreview>(`/sites/${site}/segments/preview`, { kind, rules }),
  createSegment: (site: number, input: SegmentInput) => post<Segment>(`/sites/${site}/segments`, input),
  updateSegment: (site: number, id: number, input: SegmentInput) =>
    patch<Segment>(`/sites/${site}/segments/${id}`, input),
  deleteSegment: (site: number, id: number) => del(`/sites/${site}/segments/${id}`),
};
