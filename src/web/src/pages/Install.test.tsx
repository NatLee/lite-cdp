import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { fakeApi } from "../test/fakeApi";
import { accounts, admin, emptyOverview, member, meta, site } from "../test/fixtures";
import { renderApp } from "../test/render";

const common = {
  "GET /meta": () => meta,
  "GET /sites": () => [site],
};

test("追蹤程式碼用對外的網址和這個網站的金鑰；成員看不到設定", async () => {
  fakeApi({ ...common, "GET /auth/state": () => ({ setup_required: false, user: member }) });
  renderApp("/s/7/install");

  expect(await screen.findByLabelText("追蹤程式碼")).toHaveTextContent(
    '<script async src="https://cdp.example.com/t.js" data-key="abcd1234abcd1234"></script>',
  );
  expect(screen.getByText(/已收到資料/)).toBeInTheDocument();
  expect(screen.queryByRole("tab", { name: "網站設定" })).not.toBeInTheDocument();
});

test("管理員可以改允許的來源和成員；只送改過的欄位", async () => {
  const calls = fakeApi({
    ...common,
    "GET /auth/state": () => ({ setup_required: false, user: admin }),
    "GET /users": () => accounts,
    "PATCH /sites/7": () => site,
  });
  renderApp("/s/7/install");

  await userEvent.click(await screen.findByRole("tab", { name: "網站設定" }));
  await userEvent.type(screen.getByLabelText("允許的來源"), "\nhttps://shop.example.com");
  await userEvent.click(await screen.findByRole("checkbox", { name: /Amy/ }));
  await userEvent.click(screen.getByRole("button", { name: "儲存" }));

  await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
  expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({
    allowed_origins: ["https://www.example.com", "https://shop.example.com"],
    member_ids: [2],
  });
});

test("沒有上次看的網站時，首頁進第一個網站的總覽；還沒有資料時帶去看追蹤程式碼", async () => {
  fakeApi({
    ...common,
    "GET /auth/state": () => ({ setup_required: false, user: admin }),
    "GET /sites/7/overview": () => emptyOverview,
  });
  renderApp("/");

  expect(await screen.findByText("還沒有收到資料")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /看追蹤程式碼/ })).toHaveAttribute("href", "/s/7/install");
});

test("網址裡的網站看不到時說找不到", async () => {
  fakeApi({ ...common, "GET /auth/state": () => ({ setup_required: false, user: member }) });
  renderApp("/s/99/people");

  expect(await screen.findByText("找不到這個網站")).toBeInTheDocument();
});

test("框架教學提供 Next 根版型且不重複送 router pageview", async () => {
  fakeApi({ ...common, "GET /auth/state": () => ({ setup_required: false, user: member }) });
  renderApp("/s/7/install");
  await userEvent.click(await screen.findByRole("tab", { name: "Next.js" }));
  expect(screen.getByLabelText("追蹤程式碼")).toHaveTextContent('strategy="afterInteractive"');
  expect(screen.getByLabelText("追蹤程式碼")).toHaveTextContent('data-key="abcd1234abcd1234"');
  expect(screen.getByText(/不要再加 router/)).toBeInTheDocument();
});

test("模擬器只在明確相同會員 ID 登入後合併裝置", async () => {
  const calls = fakeApi({ ...common, "GET /auth/state": () => ({ setup_required: false, user: member }) });
  renderApp("/s/7/install?tab=identity");
  await userEvent.click(await screen.findByRole("button", { name: "登入同一會員" }));
  await userEvent.click(screen.getByRole("button", { name: "另一台裝置" }));
  expect(screen.getByLabelText("模擬人物數")).toHaveTextContent("2");
  await userEvent.click(screen.getByRole("button", { name: "登入同一會員" }));
  expect(screen.getByLabelText("模擬人物數")).toHaveTextContent("1");
  expect(calls.filter(c => c.method === "POST")).toHaveLength(0);
});

test("站點採集政策明確儲存並生成可見設定", async () => {
  const calls = fakeApi({ ...common, "GET /auth/state": () => ({ setup_required: false, user: admin }), "GET /users": () => accounts, "PATCH /sites/7": () => site });
  renderApp("/s/7/install?tab=policy");
  await userEvent.click(await screen.findByRole("button", { name: "使用最少採集設定" }));
  expect(screen.getByRole("checkbox", { name: "要求訪客同意" })).toBeChecked();
  await userEvent.click(screen.getByRole("button", { name: "儲存採集設定" }));
  await waitFor(() => expect(calls.some(c => c.method === "PATCH")).toBe(true));
  expect(calls.find(c => c.method === "PATCH")?.body).toMatchObject({ collection_policy: {consent_required:true,auto_click:false,query_mode:"strip"} });
});

test("模擬器拒絕期間不建立編號，再次同意從新匿名開始", async () => {
  fakeApi({ ...common, "GET /auth/state": () => ({ setup_required: false, user: member }) });
  renderApp("/s/7/install?tab=identity");
  await userEvent.click(await screen.findByRole("button", { name: "登入同一會員" }));
  await userEvent.click(screen.getByRole("button", { name: "拒絕同意" }));
  await userEvent.click(screen.getByRole("button", { name: "另一台裝置" }));
  expect(screen.getByLabelText("模擬人物數")).toHaveTextContent("1");
  expect(screen.getByLabelText("模擬 payload")).toHaveTextContent("沒有 ID");
  await userEvent.click(screen.getByRole("button", { name: "同意採集" }));
  expect(screen.getByLabelText("模擬 payload")).not.toHaveTextContent('"identify"');
  expect(screen.getByLabelText("模擬 payload")).toHaveTextContent("demo-consent");
});

test("首頁回到上次看的網站", async () => {
  localStorage.setItem("cdp.site", "8");
  const calls = fakeApi({
    ...common,
    "GET /sites": () => [site, { ...site, id: 8, name: "線上商店" }],
    "GET /auth/state": () => ({ setup_required: false, user: member }),
    "GET /sites/8/overview": () => emptyOverview,
  });
  renderApp("/");

  expect(await screen.findByRole("heading", { name: "線上商店" })).toBeInTheDocument();
  expect(calls.some((c) => c.path === "/sites/7/overview")).toBe(false);
});

test("只改名稱時不送成員，停用中的帳號才不會被移出網站", async () => {
  const calls = fakeApi({
    ...common,
    "GET /auth/state": () => ({ setup_required: false, user: admin }),
    "GET /users": () => accounts,
    "PATCH /sites/7": (body) => ({ ...site, ...(body as object) }),
  });
  renderApp("/s/7/install?tab=settings");

  await userEvent.type(await screen.findByLabelText("名稱"), "二館");
  await userEvent.click(screen.getByRole("button", { name: "儲存" }));
  await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ name: "官方網站二館" }));
});

test("存採集政策不會丟掉網站設定裡還沒存的內容", async () => {
  let saved = site;
  fakeApi({
    ...common,
    "GET /sites": () => [saved],
    "GET /auth/state": () => ({ setup_required: false, user: admin }),
    "GET /users": () => accounts,
    "PATCH /sites/7": (body) => (saved = { ...saved, ...(body as object) }),
  });
  renderApp("/s/7/install?tab=settings");

  await userEvent.type(await screen.findByLabelText("允許的來源"), "\nhttps://shop.example.com");
  expect(screen.getByRole("tab", { name: "網站設定 未儲存" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: "採集政策" }));
  await userEvent.click(screen.getByRole("checkbox", { name: "要求訪客同意" }));
  await userEvent.click(screen.getByRole("button", { name: "儲存採集設定" }));
  await screen.findByText("使用已儲存設定");

  await userEvent.click(screen.getByRole("tab", { name: "網站設定 未儲存" }));
  expect(screen.getByLabelText("允許的來源")).toHaveValue("https://www.example.com\nhttps://shop.example.com");
  expect(screen.getByRole("button", { name: "儲存" })).toBeEnabled();
});

test("有沒存的變更時，點連結離開會先問", async () => {
  fakeApi({
    ...common,
    "GET /auth/state": () => ({ setup_required: false, user: admin }),
    "GET /users": () => accounts,
  });
  renderApp("/s/7/install?tab=settings");

  await userEvent.type(await screen.findByLabelText("名稱"), "二館");
  await userEvent.click(screen.getAllByRole("link", { name: "所有網站" })[0]);
  const dialog = screen.getByRole("dialog", { name: "還有沒儲存的變更" });
  await userEvent.click(within(dialog).getByRole("button", { name: "取消" }));
  expect(screen.getByLabelText("名稱")).toHaveValue("官方網站二館");

  await userEvent.click(screen.getAllByRole("link", { name: "所有網站" })[0]);
  await userEvent.click(screen.getByRole("button", { name: "放棄變更並離開" }));
  expect(await screen.findByRole("heading", { name: "所有網站" })).toBeInTheDocument();
});

test("不能用剪貼簿時改用選取複製；連這個也不行就說清楚", async () => {
  fakeApi({ ...common, "GET /auth/state": () => ({ setup_required: false, user: member }) });
  renderApp("/s/7/install");
  const button = await screen.findByRole("button", { name: "複製追蹤程式碼" });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
  const exec = vi.fn(() => true);
  document.execCommand = exec;

  fireEvent.click(button);
  await waitFor(() => expect(button).toHaveTextContent("已複製"));
  expect(exec).toHaveBeenCalledWith("copy");

  exec.mockReturnValue(false);
  fireEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("內容已經選好");
  expect(window.getSelection()?.toString()).toContain("abcd1234abcd1234");
});

test("換網站和按上一頁也會先問，不會默默丟掉沒存的內容", async () => {
  const other = { ...site, id: 8, name: "線上商店" };
  fakeApi({
    ...common,
    "GET /sites": () => [site, other],
    "GET /auth/state": () => ({ setup_required: false, user: admin }),
    "GET /users": () => accounts,
  });
  const { router } = renderApp("/s/7/install?tab=settings", ["/sites"]);
  await userEvent.type(await screen.findByLabelText("名稱"), "二館");

  const switcher = screen.getByLabelText("網站");
  await userEvent.selectOptions(switcher, "線上商店");
  await userEvent.click(within(screen.getByRole("dialog", { name: "還有沒儲存的變更" })).getByRole("button", { name: "取消" }));
  expect(switcher).toHaveValue("7");
  expect(screen.getByLabelText("名稱")).toHaveValue("官方網站二館");

  void router.navigate(-1);
  await screen.findByRole("dialog", { name: "還有沒儲存的變更" });
  expect(router.state.location.pathname).toBe("/s/7/install");
  await userEvent.click(screen.getByRole("button", { name: "放棄變更並離開" }));
  expect(await screen.findByRole("heading", { name: "所有網站" })).toBeInTheDocument();
});

test("刪掉網站之後直接離開，不會再問沒存的內容", async () => {
  let sites = [site];
  fakeApi({
    ...common,
    "GET /sites": () => sites,
    "GET /auth/state": () => ({ setup_required: false, user: admin }),
    "GET /users": () => accounts,
    "DELETE /sites/7": () => {
      sites = [];
      return { ok: true };
    },
  });
  renderApp("/s/7/install?tab=settings");
  await userEvent.type(await screen.findByLabelText("名稱"), "二館");
  await userEvent.click(screen.getByRole("button", { name: "刪除網站" }));
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "刪除" }));
  expect(await screen.findByRole("heading", { name: "所有網站" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
