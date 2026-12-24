/**
 * 複製文字；回傳有沒有成功。`navigator.clipboard` 只有 HTTPS 和 localhost 才有，
 * 用內網 http 位址開的時候改走 `execCommand`。
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithSelection(text);
  }
}

function copyWithSelection(text: string): boolean {
  const back = document.activeElement as HTMLElement | null;
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true;
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  // 放在按鈕旁邊：對話框打開時，外面的元素拿不到焦點
  (back?.parentElement ?? document.body).append(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    // 瀏覽器不給複製：交給呼叫的人改用選取
  }
  area.remove();
  back?.focus();
  return ok;
}

/** 複製不了的時候把內容選起來，按 Ctrl/⌘+C 就好。 */
export function selectContents(element: HTMLElement) {
  if (element instanceof HTMLInputElement) {
    element.select();
    return;
  }
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(element);
  selection?.removeAllRanges();
  selection?.addRange(range);
}

export const COPY_FAILED = "瀏覽器不讓這個頁面複製，內容已經選好，請按 Ctrl+C（Mac 按 ⌘+C）。";
