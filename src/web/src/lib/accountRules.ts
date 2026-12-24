/**
 * One rule for account names on every form: first-run setup, self-registration,
 * the administrator's account dialog and the profile page. The API enforces the
 * same limits (src/api/src/auth.rs and the vendored access-kit registration).
 */
export const USERNAME_MAX = 64;
export const DISPLAY_NAME_MAX = 100;

export const USERNAME_HINT = "3 到 64 個字元：英文字母、數字、. _ -";
export const USERNAME_ERROR = "帳號要 3 到 64 個字元，只能用英數字和 _ . -";
export const DISPLAY_NAME_ERROR = "顯示名稱最多 100 個字元";

export const usernameOk = (username: string) => /^[A-Za-z0-9._-]{3,64}$/.test(username);
export const displayNameOk = (name: string) => [...name].length <= DISPLAY_NAME_MAX;
