"use client";

import { useEffect, useRef, useState } from "react";
import type { MetricsTick, PropsInfo } from "@/lib/llama-types";
import { CHART_WINDOW_POINTS } from "@/lib/llama-config";
import { ServerPanel } from "./ServerPanel";

export function Dashboard() {
  const [tick, setTick] = useState<MetricsTick | null>(null);
  const [history, setHistory] = useState<Record<string, number[]>>({});
  const [connected, setConnected] = useState(false);
  const [props, setProps] = useState<PropsInfo[]>([]);
  const historyRef = useRef<Record<string, number[]>>({});

  useEffect(() => {
    fetch("/api/props")
      .then((r) => r.json())
      .then((p: PropsInfo[]) => setProps(p))
      .catch(() => setProps([]));
  }, []);

  useEffect(() => {
    const es = new EventSource("/api/metrics-stream");
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false); // EventSource は自動再接続する
    es.onmessage = (e) => {
      const data = JSON.parse(e.data) as MetricsTick;
      setTick(data);
      const next = { ...historyRef.current };
      for (const s of data.servers) {
        const arr = [...(next[s.id] ?? []), s.tokensPerSec];
        next[s.id] = arr.slice(-CHART_WINDOW_POINTS);
      }
      historyRef.current = next;
      setHistory(next);
    };
    return () => es.close();
  }, []);

  // 両パネル比較用に y 軸最大値を共有
  const chartMax = Math.max(
    1,
    ...Object.values(history).flat(),
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm">
        <span
          className={`inline-block w-2.5 h-2.5 rounded-full ${
            connected ? "bg-green-500" : "bg-amber-500"
          }`}
          aria-hidden
        />
        <span className="text-zinc-500">
          {connected ? "ライブ接続中" : "接続待ち / 再接続中…"}
          {tick ? ` · 更新 ${new Date(tick.t).toLocaleTimeString()}` : ""}
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {(tick?.servers ?? []).map((s) => (
          <ServerPanel
            key={s.id}
            snapshot={s}
            info={props.find((p) => p.id === s.id)}
            history={history[s.id] ?? []}
            chartMax={chartMax}
          />
        ))}
        {!tick && (
          <p className="text-sm text-zinc-500 col-span-full">
            メトリクスを待機しています…
          </p>
        )}
      </div>
    </div>
  );
}
