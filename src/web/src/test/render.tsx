import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { App } from "../App";
import { ToastProvider } from "../components/ui";
import { AppProvider } from "../context";

/** 把整個 App 畫出來，從 `path` 這個網址開始；`router` 用來模擬按上一頁。 */
export function renderApp(path = "/", history: string[] = []) {
  const element = (
    <AppProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </AppProvider>
  );
  const router = createMemoryRouter([{ path: "*", element }], { initialEntries: [...history, path] });
  return { ...render(<RouterProvider router={router} />), router };
}
