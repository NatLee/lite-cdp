export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "cdp.theme";

export function storedTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function systemPrefersDark(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
}

/** 選「跟系統」時，作業系統換了外觀就跟著換；回傳取消監聽的函式。 */
export function followSystemTheme(): () => void {
  if (typeof matchMedia !== "function") return () => {};
  const query = matchMedia("(prefers-color-scheme: dark)");
  const update = () => applyTheme("system");
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

/** 套用到 `<html class="dark">`（index.html 在載入前也做了一次，避免閃白）。 */
export function applyTheme(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && systemPrefersDark());
  document.documentElement.classList.toggle("dark", dark);
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // 存不了就只在這次生效
  }
}
