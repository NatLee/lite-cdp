import { RefreshCw } from "lucide-react";
import { Component, Suspense, type ReactNode } from "react";
import { Empty, Loading } from "./ui";

/**
 * 分開載入的頁面用：載入中顯示一行字；程式檔拿不到（多半是伺服器剛更新，舊檔名不在了）
 * 或頁面出錯時，留一個重新整理的按鈕，不要整頁空白。
 */
export class LoadBoundary extends Component<{ children: ReactNode; at: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(before: { at: string }) {
    // 換到別頁就再試一次
    if (this.state.failed && before.at !== this.props.at) this.setState({ failed: false });
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="page-body">
          <div className="card" role="alert">
            <Empty icon={RefreshCw} title="這一頁沒有載入成功">
              可能是網路中斷，或是系統剛更新。重新整理通常就好了。
              <div className="mt-4">
                <button className="btn btn-primary" onClick={() => window.location.reload()}>
                  重新整理
                </button>
              </div>
            </Empty>
          </div>
        </div>
      );
    }
    return (
      <Suspense
        fallback={
          <div className="page-body">
            <Loading />
          </div>
        }
      >
        {this.props.children}
      </Suspense>
    );
  }
}
