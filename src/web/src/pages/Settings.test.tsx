import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { fakeApi } from "../test/fakeApi";
import { accounts, admin, meta, site } from "../test/fixtures";
import { renderApp } from "../test/render";

const routes = {
  "GET /meta": () => meta,
  "GET /auth/state": () => ({ setup_required: false, user: admin }),
  "GET /sites": () => [site],
  "GET /users": () => accounts,
  "GET /auth/registration-policy": () => ({ mode: "closed", password_enabled: false, providers: [], setup_required: false }),
  "GET /auth/registrations": () => ({ items: [], next_cursor: null }),
  "GET /auth/registration-events": () => ({ items: [], next_cursor: null }),
};

test("改角色和停用都先說明後果，確認才送出", async () => {
  const calls = fakeApi({ ...routes, "PATCH /users/2": (body) => ({ ...accounts[1], ...(body as object) }) });
  renderApp("/settings");

  const role = await screen.findByLabelText("amy 的角色");
  await userEvent.selectOptions(role, "管理員");
  let dialog = screen.getByRole("dialog", { name: "把 amy 改成管理員？" });
  await userEvent.click(within(dialog).getByRole("button", { name: "取消" }));
  expect(role).toHaveValue("member");
  expect(calls.some((c) => c.method === "PATCH")).toBe(false);

  await userEvent.click(screen.getByRole("button", { name: "停用" }));
  dialog = screen.getByRole("dialog", { name: "停用 amy？" });
  await userEvent.click(within(dialog).getByRole("button", { name: "停用" }));
  await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ disabled: true }));
});

test("新增帳號的名稱規則和伺服器一樣：3 到 64 個字元", async () => {
  fakeApi(routes);
  renderApp("/settings");
  await userEvent.click(await screen.findByRole("button", { name: "新增帳號" }));
  const dialog = screen.getByRole("dialog", { name: "新增帳號" });
  await userEvent.type(within(dialog).getByLabelText("密碼"), "long enough");
  const name = within(dialog).getByLabelText("帳號");
  await userEvent.type(name, "a b c");
  expect(within(dialog).getByRole("button", { name: "建立" })).toBeDisabled();
  await userEvent.clear(name);
  await userEvent.type(name, "a".repeat(70));
  expect(name).toHaveValue("a".repeat(64));
  expect(within(dialog).getByRole("button", { name: "建立" })).toBeEnabled();
});
