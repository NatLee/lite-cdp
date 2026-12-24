import { expect, test, vi } from "vitest";
import { accessRequest } from "./access/api";
import { UNAUTHORIZED_EVENT, api } from "./api";
import { registrationRequest } from "./registration/api";

const modules = [
  ["api", () => api.sites()],
  ["access", () => accessRequest("/overview")],
  ["registration", () => registrationRequest("registrations")],
] as const;

test.each(modules)("%s：代理伺服器的錯誤頁變成看得懂的訊息", async (_name, call) => {
  vi.stubGlobal("fetch", async () => new Response("<html>502 Bad Gateway</html>", { status: 502 }));
  await expect(call()).rejects.toMatchObject({ status: 502, message: "伺服器暫時沒有回應，請稍後再試。" });
});

test.each(modules)("%s：連不上伺服器", async (_name, call) => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("Failed to fetch");
  });
  await expect(call()).rejects.toMatchObject({ message: "連不上伺服器，請確認網路後再試。" });
});

test.each(modules)("%s：登入過期會通知整個畫面", async (_name, call) => {
  const expired = vi.fn();
  window.addEventListener(UNAUTHORIZED_EVENT, expired);
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: "請先登入" }), { status: 401 }));
  await expect(call()).rejects.toMatchObject({ message: "請先登入" });
  window.removeEventListener(UNAUTHORIZED_EVENT, expired);
  expect(expired).toHaveBeenCalledTimes(1);
});

test("登入失敗不會被當成登入過期", async () => {
  const expired = vi.fn();
  window.addEventListener(UNAUTHORIZED_EVENT, expired);
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: "帳號或密碼不對" }), { status: 401 }));
  await expect(api.login("nat", "wrong password")).rejects.toMatchObject({ message: "帳號或密碼不對" });
  window.removeEventListener(UNAUTHORIZED_EVENT, expired);
  expect(expired).not.toHaveBeenCalled();
});

test("存取和註冊模組的英文錯誤照代碼換成中文", async () => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: "Rate limit reached", code: "rate_limited" }), { status: 429 }));
  await expect(accessRequest("/credentials", "POST", {})).rejects.toMatchObject({ status: 429, message: "操作太頻繁，請稍等一下再試。" });
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: "登入失敗太多次，請 5 分鐘後再試" }), { status: 429 }));
  await expect(api.login("nat", "wrong")).rejects.toMatchObject({ message: "登入失敗太多次，請 5 分鐘後再試" });
});
