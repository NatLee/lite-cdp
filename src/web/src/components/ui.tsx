import { AlertTriangle, Loader2, X, type LucideIcon } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { errorText } from "../lib/hooks";

export function Spinner({ className = "size-4" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function Loading({ label = "載入中…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-zinc-500 dark:text-zinc-400">
      <Spinner /> {label}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
    >
      <AlertTriangle className="mt-1 size-4 shrink-0" />
      <span className="min-w-0">{message}</span>
    </div>
  );
}

/** 換了條件、新的結果還沒回來：舊的內容先變淡，並說正在更新，免得當成新的數字。 */
export function Refreshing({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <div aria-busy={active} className={active ? "pointer-events-none opacity-50 transition-opacity" : ""}>
      {children}
    </div>
  );
}

export function Empty({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="grid size-12 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
        <Icon className="size-6" />
      </div>
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-md text-sm text-zinc-500 dark:text-zinc-400">{children}</div>}
    </div>
  );
}

const BADGE_TONES = {
  neutral: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  brand: "bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-200",
  green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  red: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  sky: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  violet: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  pink: "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function Badge({ tone = "neutral", children, title }: { tone?: BadgeTone; children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold whitespace-nowrap ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-header">
      <div className="min-w-0">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const FOCUSABLE = "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex='0']";

/**
 * 對話框：打開時焦點進第一個欄位、Tab 不會跑到後面的頁面，關掉之後回到原本的按鈕。
 * `dirty` 是「有打了還沒存的內容」，這時按 Esc、點背景或關閉會先問一次。
 * 有 `onSubmit` 的話整個內容是一張表單，在欄位裡按 Enter 就送出。
 */
export function Dialog({
  open,
  title,
  onClose,
  onSubmit,
  children,
  footer,
  wide,
  dirty = false,
  keepOnBackdrop = false,
  fallbackFocus,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  dirty?: boolean;
  /** 關掉就拿不回來的內容：不小心點到背景時不關 */
  keepOnBackdrop?: boolean;
  /** 打開對話框的按鈕已經不能按時，焦點改放到這個 id */
  fallbackFocus?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState(false);
  const requestClose = () => (dirty ? setAsking(true) : onClose());
  // 每次 render 都是新的函式；放在 ref 裡，才不會每打一個字就把焦點搶回第一個欄位
  const escape = useRef(requestClose);
  escape.current = asking ? () => setAsking(false) : requestClose;

  useEffect(() => {
    if (!open) return;
    setAsking(false);
    const root = host.current!;
    const opener = document.activeElement as HTMLElement | null;
    const behind = [...document.body.children].filter(
      (el) => el !== root && !el.hasAttribute("inert") && !el.hasAttribute("data-toasts"),
    );
    for (const el of behind) el.setAttribute("inert", "");
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // 先找欄位，再找下面的按鈕；標題列的關閉鈕排在最前面，不能讓它搶走焦點
    const first =
      root.querySelector<HTMLElement>("input:not(:disabled), textarea:not(:disabled), select:not(:disabled)") ??
      root.querySelector<HTMLElement>(".dialog-footer button:not(:disabled)") ??
      root.querySelector<HTMLElement>("button");
    first?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        escape.current();
      }
      if (e.key !== "Tab") return;
      const items = [...root.querySelectorAll<HTMLElement>("*")].filter((el) => el.matches(FOCUSABLE));
      const from = items.indexOf(document.activeElement as HTMLElement);
      const edge = e.shiftKey ? 0 : items.length - 1;
      if (from === -1 || from === edge) {
        e.preventDefault();
        items[e.shiftKey ? items.length - 1 : 0]?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      for (const el of behind) el.removeAttribute("inert");
      document.body.style.overflow = overflow;
      const usable = opener?.isConnected && opener !== document.body && !opener.matches(":disabled");
      (usable ? opener : fallbackFocus ? document.getElementById(fallbackFocus) : null)?.focus();
    };
  }, [open, fallbackFocus]);

  if (!open) return null;
  const content = (
    <>
      {children}
      {asking ? (
        <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
          <span>剛才填的內容還沒儲存，要放棄嗎？</span>
          <span className="flex gap-2">
            <button type="button" className="btn btn-secondary" autoFocus onClick={() => setAsking(false)}>
              繼續編輯
            </button>
            <button type="button" className="btn btn-danger" onClick={onClose}>
              放棄
            </button>
          </span>
        </div>
      ) : (
        footer && <div className="dialog-footer mt-5 flex flex-wrap justify-end gap-2">{footer}</div>
      )}
    </>
  );
  return createPortal(
    <div ref={host} className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:pt-20">
      <div className="fixed inset-0 bg-zinc-950/40" onClick={keepOnBackdrop ? undefined : requestClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`card relative w-full ${wide ? "max-w-2xl" : "max-w-md"} p-5`}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" className="btn btn-ghost -mr-2 px-2" onClick={requestClose} aria-label="關閉">
            <X className="size-4" />
          </button>
        </div>
        {onSubmit ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            {content}
          </form>
        ) : (
          content
        )}
      </div>
    </div>,
    document.body,
  );
}

export interface Confirmation {
  /** 說清楚對象：「刪除標籤「看過定價」？」 */
  title: string;
  /** 會發生什麼事、能不能復原 */
  body: ReactNode;
  /** 確定的按鈕上的字 */
  action: string;
  /** 丟出錯誤時對話框留著，並顯示訊息 */
  run: () => Promise<void> | void;
}

/** 刪除、撤銷、停用這類動作先問一次。把 `dialog` 放進畫面，要問的時候呼叫 `ask`。 */
export function useConfirm() {
  const [request, setRequest] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ask = useCallback((next: Confirmation) => {
    setError(null);
    setRequest(next);
  }, []);
  const close = () => {
    if (!busy) setRequest(null);
  };
  const run = async () => {
    if (!request || busy) return;
    setBusy(true);
    setError(null);
    try {
      await request.run();
      setRequest(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const dialog = (
    <Dialog
      open={request !== null}
      title={request?.title ?? ""}
      onClose={close}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={close}>
            取消
          </button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void run()}>
            {busy && <Spinner />} {request?.action}
          </button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{request?.body}</div>
      {error && (
        <div className="mt-3">
          <ErrorBanner message={error} />
        </div>
      )}
    </Dialog>
  );
  return { ask, dialog };
}

/** 數字欄位：打字時可以先清空，離開欄位才收進 `min`–`max` 之間。 */
export function NumberInput({
  value,
  min,
  max,
  onChange,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "min" | "max" | "onChange" | "type"> & {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    if (Number(text) !== value) setText(String(value));
  }
  return (
    <input
      {...rest}
      type="number"
      min={min}
      max={max}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== "" && Number.isInteger(n) && n >= min && n <= max) onChange(n);
      }}
      onBlur={() => {
        const n = text === "" ? value : Math.min(max, Math.max(min, Math.round(Number(text)) || min));
        setText(String(n));
        if (n !== value) onChange(n);
      }}
    />
  );
}

// ───────────────────────────── 提示訊息 ─────────────────────────────

interface Toast {
  id: number;
  message: string;
  tone: "ok" | "error";
}

const ToastContext = createContext<(message: string, tone?: Toast["tone"]) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const push = useCallback((message: string, tone: Toast["tone"] = "ok") => {
    const id = next.current++;
    setToasts((t) => [...t, { id, message, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 6000 : 3000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      {/* 放在 body 底下：對話框打開、後面的頁面不能操作時，提示還是看得到也唸得出來 */}
      {createPortal(
      <div data-toasts className="pointer-events-none fixed right-4 bottom-4 z-[60] flex flex-col items-end gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto max-w-sm rounded-lg px-4 py-3 text-sm ${
              t.tone === "error"
                ? "bg-rose-600 text-white"
                : "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>,
      document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
