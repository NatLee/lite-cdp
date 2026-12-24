import { useCallback, useEffect, useRef } from "react";
import { useBlocker, useLocation } from "react-router";
import { Dialog } from "../components/ui";

/**
 * 有沒存的內容時，離開這一頁先問一次：點連結、換網站、按上一頁和關分頁都算。
 * 換分頁（同一個路徑、不同的 `?tab=`）不算離開。回傳要放進畫面的對話框，
 * 和 `leave`：自己要帶使用者離開（例如剛把這筆刪掉）時，先呼叫它就不會再問。
 */
export function useUnsavedGuard(dirty: boolean) {
  const leaving = useRef(false);
  const leave = useCallback(() => {
    leaving.current = true;
  }, []);
  // 還留在同一個元件上（例如新增變成編輯）：到了新的網址就重新開始看
  const { pathname } = useLocation();
  useEffect(() => {
    leaving.current = false;
  }, [pathname]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  const stay = () => blocker.reset?.();
  const dialog = (
    <Dialog
      open={blocker.state === "blocked"}
      title="還有沒儲存的變更"
      onClose={stay}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={stay}>
            取消
          </button>
          <button type="button" className="btn btn-danger" onClick={() => blocker.proceed?.()}>
            放棄變更並離開
          </button>
        </>
      }
    >
      <p className="text-sm text-zinc-600 dark:text-zinc-300">離開之後，這一頁剛才改的內容不會留下來。</p>
    </Dialog>
  );
  return { dialog, leave };
}
