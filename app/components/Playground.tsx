"use client";

import { useRef, useState } from "react";
import { LLAMA_SERVERS } from "@/lib/llama-config";

export function Playground() {
  const [serverId, setServerId] = useState(LLAMA_SERVERS[0].id);
  const [prompt, setPrompt] = useState("llama.cpp について一文で説明して。");
  const [output, setOutput] = useState("");
  const [tokenCount, setTokenCount] = useState(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function run() {
    if (running || !prompt.trim()) return;
    setRunning(true);
    setOutput("");
    setTokenCount(0);
    setError(null);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId, prompt }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) {
        setError(`エラー: ${res.status} ${await res.text()}`);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = ""; // SSE フレーム境界をまたぐバッファ
      let stop = false;
      while (!stop) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) !== -1) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") {
            stop = true;
            break;
          }
          try {
            const { c } = JSON.parse(data) as { c?: string };
            if (c) {
              setOutput((o) => o + c);
              setTokenCount((n) => n + 1); // delta 数 ≈ トークン数
            }
          } catch {
            /* 不完全フレームはスキップ */
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setError(`エラー: ${(e as Error).message}`);
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  return (
    <section className="rounded-lg border border-black/10 dark:border-white/15 p-4 flex flex-col gap-3">
      <h2 className="text-lg font-semibold">プロンプト実行欄</h2>
      <p className="text-xs text-zinc-500">
        生成すると、対象サーバーのパネルが約1秒でトークン量・稼働スロットに反応します。
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm flex items-center gap-2">
          サーバー
          <select
            value={serverId}
            onChange={(e) => setServerId(e.target.value)}
            disabled={running}
            className="rounded border border-black/15 dark:border-white/20 bg-transparent px-2 py-1 text-sm"
          >
            {LLAMA_SERVERS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label} — {s.name}
              </option>
            ))}
          </select>
        </label>
        <span className="text-sm font-mono text-zinc-500">
          ≈ {tokenCount} tokens
        </span>
      </div>

      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        rows={3}
        className="w-full rounded border border-black/15 dark:border-white/20 bg-transparent p-2 text-sm font-mono"
      />

      <div className="flex gap-2">
        <button
          onClick={run}
          disabled={running}
          className="rounded bg-foreground text-background px-4 py-1.5 text-sm font-medium disabled:opacity-50"
        >
          {running ? "生成中…" : "実行"}
        </button>
        <button
          onClick={stop}
          disabled={!running}
          className="rounded border border-black/15 dark:border-white/20 px-4 py-1.5 text-sm disabled:opacity-40"
        >
          停止
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400 font-mono break-all">
          {error}
        </p>
      )}

      <pre className="min-h-24 max-h-80 overflow-auto rounded bg-black/[.04] dark:bg-white/[.06] p-3 text-sm font-mono whitespace-pre-wrap">
        {output || <span className="text-zinc-500">出力がここに表示されます</span>}
      </pre>
    </section>
  );
}
