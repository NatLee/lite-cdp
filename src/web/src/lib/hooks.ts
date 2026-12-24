import { useCallback, useEffect, useRef, useState } from "react";

/** 載入資料：回傳 data、錯誤、是否載入中，以及重新載入的函式。 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const load = useCallback(fn, deps);

  const reload = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    try {
      const v = await load();
      if (id === seq.current) {
        setData(v);
        setError(null);
      }
    } catch (e) {
      if (id === seq.current) setError(errorText(e));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, error, loading, reload };
}

/** 停止輸入 `ms` 毫秒後才更新的值（搜尋框、即時檢查語法用）。 */
export function useDebounced<T>(value: T, ms = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/**
 * 搜尋框：打字先記在自己這裡，停一下才用 `commit` 寫進網址；
 * 網址從別的地方變了（上一頁、點選單、清除）就跟著換。
 */
export function useSearchText(inUrl: string, commit: (q: string) => void) {
  const [text, setText] = useState(inUrl);
  const [shown, setShown] = useState(inUrl);
  if (shown !== inUrl) {
    setShown(inUrl);
    if (text.trim() !== inUrl) setText(inUrl);
  }
  const settled = useDebounced(text.trim(), 300);
  useEffect(() => {
    if (settled === text.trim() && settled !== inUrl) commit(settled);
    // 只在打完字的時候同步
  }, [settled]);
  return [text, setText] as const;
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * 表單的草稿：伺服器上的值換了（別張表單存檔、重新載入），沒動過的欄位跟著更新，
 * 改到一半的欄位留著。存檔成功之後用 `setDraft` 放進伺服器回來的值。
 */
export function useDraft<T extends object>(server: T) {
  const [draft, setDraft] = useState(server);
  const [base, setBase] = useState(server);
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  if (!same(server, base)) {
    setBase(server);
    const next = { ...server };
    for (const key of Object.keys(server) as (keyof T)[]) {
      if (!same(draft[key], base[key])) next[key] = draft[key];
    }
    setDraft(next);
  }
  return { draft, setDraft, dirty: !same(draft, server) };
}
