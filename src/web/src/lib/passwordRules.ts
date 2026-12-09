/**
 * One password rule for every account path: first-run setup, self-registration,
 * account settings and the administrator's account dialog. The API enforces the
 * same range (src/api/src/auth.rs and the vendored access-kit registration).
 */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

/** Hint shown under every new-password field. */
export const PASSWORD_HINT = "8 到 200 個字元。";

/** Message shown when a password is outside the range. */
export const PASSWORD_ERROR = "密碼需為 8 到 200 個字元";

/** Counts characters (Unicode code points), not bytes, the same way the API does. */
export function passwordLength(password: string): number {
  return [...password].length;
}

export function passwordOk(password: string): boolean {
  const length = passwordLength(password);
  return length >= PASSWORD_MIN && length <= PASSWORD_MAX;
}
