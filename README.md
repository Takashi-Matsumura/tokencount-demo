# llama.cpp トークン生成モニター

ローカルに常駐する [llama.cpp](https://github.com/ggml-org/llama.cpp) サーバーの**トークン生成量をリアルタイムに監視**する Next.js デモアプリです。複数のサーバーを並べて比較表示でき、ブラウザからプロンプトを実行してその場で負荷をかけながら挙動を観察できます。

## 機能

- **リアルタイムモニター** — `/metrics`（Prometheus）と `/slots` を約1秒ごとにポーリングし、Server-Sent Events でブラウザへ配信
- **2サーバー比較** — 複数の llama.cpp サーバーをカード＋時系列グラフで並べて表示
- **生成速度の可視化** — カウンタ差分から瞬間 tok/s を算出し、依存ゼロの SVG 折れ線グラフで直近 90 秒を描画
- **プロンプト実行欄** — サーバーを選んでプロンプトを送信、生成トークンを SSE でストリーミング表示。実行するとモニターが約1秒で反応
- **依存パッケージ追加なし** — `EventSource` / `ReadableStream` / `fetch` などプラットフォーム標準 API のみ

## 表示メトリクス

| カード | 由来 |
|---|---|
| 生成速度（現在 tok/s） | `llamacpp:tokens_predicted_total` の差分 |
| 生成速度（平均 tok/s） | `llamacpp:predicted_tokens_seconds` |
| プロンプト速度（現在 tok/s） | `llamacpp:prompt_tokens_total` の差分 |
| 処理中 / 待機中リクエスト | `llamacpp:requests_processing` / `requests_deferred` |
| 生成 / プロンプトトークン累計 | `llamacpp:tokens_predicted_total` / `prompt_tokens_total` |
| デコード呼び出し累計 | `llamacpp:n_decode_total` |
| KV キャッシュ使用率 | `llamacpp:kv_cache_usage_ratio`（存在する場合） |

## 前提

llama.cpp の `llama-server` が **`--metrics` 付き**で起動している必要があります。デフォルト設定は 2 台構成です。

```sh
llama-server -m model-a.gguf --host 127.0.0.1 --port 8080 --metrics
llama-server -m model-b.gguf --host 127.0.0.1 --port 8081 --metrics
```

ブラウザは llama.cpp に直接アクセスせず、すべて Next.js のルートハンドラ経由で取得します（CORS 回避・ポートをサーバー側に隠蔽）。

## セットアップ

```sh
npm install
npm run dev
```

ブラウザで http://localhost:3000 を開きます。

## 設定

監視対象サーバーやポーリング間隔は [`lib/llama-config.ts`](lib/llama-config.ts) に集約しています。サーバーの追加・ポート変更はこのファイルだけ編集すれば反映されます。

```ts
export const LLAMA_SERVERS: LlamaServer[] = [
  { id: "a", name: "model-a", label: "srv-8080", baseUrl: "http://127.0.0.1:8080" },
  { id: "b", name: "model-b", label: "srv-8081", baseUrl: "http://127.0.0.1:8081" },
];

export const POLL_INTERVAL_MS = 1000;   // ポーリング間隔
export const CHART_WINDOW_POINTS = 90;  // グラフ保持点数
export const FETCH_TIMEOUT_MS = 4000;   // fetch タイムアウト
```

## 構成

```
lib/
  llama-config.ts        サーバー一覧・チューニング値
  llama-types.ts         共有型
  prometheus.ts          Prometheus テキストパーサ
app/
  api/metrics-stream/    GET  両サーバーのスナップショットを SSE 配信
  api/props/             GET  モデル名 / コンテキスト長 / スロット数
  api/chat/              POST 選択サーバーへ streaming chat をプロキシ（SSE）
  components/            Dashboard / ServerPanel / LineChart / Playground
  page.tsx               ダッシュボード＋プレイグラウンドの構成
```

## 技術スタック

- Next.js 16（App Router）/ React 19 / TypeScript
- Tailwind CSS v4
- Server-Sent Events によるリアルタイム配信

## ライセンス

[MIT](LICENSE)
