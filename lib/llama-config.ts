// 監視対象の llama.cpp サーバー一覧とチューニング値。
// サーバーの追加・ポート変更はこのファイルだけ編集すればよい。

export interface LlamaServer {
  id: string; // 'a' | 'b' — React key / SSE マップ用の安定キー
  name: string; // モデル表示名
  label: string; // パネル見出し（ポート等）
  baseUrl: string; // llama.cpp のベース URL（サーバー側からのみアクセス）
}

export const LLAMA_SERVERS: LlamaServer[] = [
  {
    id: "a",
    name: "gemma-4-e4b-it-Q4_K_M",
    label: "srv-8080",
    baseUrl: "http://127.0.0.1:8080",
  },
  {
    id: "b",
    name: "gemma-3-4b-it",
    label: "srv-8081",
    baseUrl: "http://127.0.0.1:8081",
  },
];

export const POLL_INTERVAL_MS = 1000; // /metrics ポーリング間隔
export const CHART_WINDOW_POINTS = 90; // クライアント側で保持する折れ線の点数
export const FETCH_TIMEOUT_MS = 4000; // 1 ポーリングあたりの fetch タイムアウト
