import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { App } from "./App";
import { ToastProvider } from "./components/ui";
import { AppProvider } from "./context";

// 字型的 @font-face 有一百多段；不擋第一次畫面，載入後再換上
void import("@fontsource-variable/noto-sans-tc/index.css");

// 頁面的路由都在 App 裡；外面這一層只為了能在離開頁面前攔下來（useBlocker）
const router = createBrowserRouter([
  {
    path: "*",
    element: (
      <ToastProvider>
        <AppProvider>
          <App />
        </AppProvider>
      </ToastProvider>
    ),
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
