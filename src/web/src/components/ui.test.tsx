import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { Dialog, NumberInput, useConfirm } from "./ui";

function Editor({ onSubmit = () => {} }: { onSubmit?: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  return (
    <>
      <button onClick={() => setOpen(true)}>新增標籤</button>
      <Dialog
        open={open}
        title="新增標籤"
        dirty={name !== ""}
        onClose={() => setOpen(false)}
        onSubmit={onSubmit}
        footer={<button>建立</button>}
      >
        <input aria-label="名稱" value={name} onChange={(e) => setName(e.target.value)} />
      </Dialog>
    </>
  );
}

test("對話框從第一個欄位開始，Tab 繞在裡面，關掉後回到原本的按鈕", async () => {
  render(<Editor />);
  const opener = screen.getByRole("button", { name: "新增標籤" });
  await userEvent.click(opener);
  expect(screen.getByLabelText("名稱")).toHaveFocus();
  // 後面的頁面不能操作
  expect(opener.closest("[inert]")).not.toBeNull();

  await userEvent.tab();
  expect(screen.getByRole("button", { name: "建立" })).toHaveFocus();
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "關閉" })).toHaveFocus();
  await userEvent.tab({ shift: true });
  expect(screen.getByRole("button", { name: "建立" })).toHaveFocus();

  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
  expect(opener.closest("[inert]")).toBeNull();
});

test("打了字還沒存，按 Esc 會先問；Enter 送出", async () => {
  const onSubmit = vi.fn();
  render(<Editor onSubmit={onSubmit} />);
  await userEvent.click(screen.getByRole("button", { name: "新增標籤" }));
  await userEvent.keyboard("看過定價{Enter}");
  expect(onSubmit).toHaveBeenCalledTimes(1);

  await userEvent.keyboard("{Escape}");
  expect(screen.getByRole("alert")).toHaveTextContent("還沒儲存");
  await userEvent.click(screen.getByRole("button", { name: "繼續編輯" }));
  expect(screen.getByLabelText("名稱")).toHaveValue("看過定價");
  await userEvent.keyboard("{Escape}");
  await userEvent.click(screen.getByRole("button", { name: "放棄" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("確認對話框先停在取消；動作失敗時留著並顯示原因", async () => {
  const run = vi.fn().mockRejectedValueOnce(new Error("還有分群用到它")).mockResolvedValueOnce(undefined);
  function Page() {
    const { ask, dialog } = useConfirm();
    return (
      <>
        <button onClick={() => ask({ title: "刪除標籤「看過定價」？", body: "沒辦法復原。", action: "刪除", run })}>垃圾桶</button>
        {dialog}
      </>
    );
  }
  render(<Page />);
  await userEvent.click(screen.getByRole("button", { name: "垃圾桶" }));
  expect(screen.getByRole("button", { name: "取消" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "刪除" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("還有分群用到它");
  await userEvent.click(screen.getByRole("button", { name: "刪除" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(run).toHaveBeenCalledTimes(2);
});

test("數字欄位可以先清空再打，離開時收進範圍", async () => {
  function Field() {
    const [value, setValue] = useState(30);
    return (
      <>
        <NumberInput aria-label="天數" min={1} max={3650} value={value} onChange={setValue} />
        <output>{value}</output>
      </>
    );
  }
  render(<Field />);
  const input = screen.getByLabelText("天數");
  await userEvent.clear(input);
  expect(input).toHaveValue(null);
  await userEvent.type(input, "7");
  expect(screen.getByRole("status")).toHaveTextContent("7");
  await userEvent.type(input, "0000");
  await userEvent.tab();
  expect(input).toHaveValue(3650);
  expect(screen.getByRole("status")).toHaveTextContent("3650");
  await userEvent.clear(input);
  await userEvent.tab();
  expect(input).toHaveValue(3650);
});
