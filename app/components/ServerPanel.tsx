"use client";

import type { ServerSnapshot, PropsInfo } from "@/lib/llama-types";
import { CHART_WINDOW_POINTS } from "@/lib/llama-config";
import { LineChart } from "./LineChart";

interface Props {
  snapshot: ServerSnapshot;
  info?: PropsInfo;
  history: number[];
  chartMax: number;
}

function Card({
  label,
  value,
  big = false,
}: {
  label: string;
  value: string;
  big?: boolean;
}) {
  return (
    <div className="rounded-md border border-black/10 dark:border-white/15 p-3">
      <div className="text-xs tracking-wide text-zinc-500">{label}</div>
      <div
        className={`font-mono ${big ? "text-2xl" : "text-base"} mt-1 tabular-nums`}
      >
        {value}
      </div>
    </div>
  );
}

export function ServerPanel({ snapshot: s, info, history, chartMax }: Props) {
  return (
    <section
      className={`rounded-lg border border-black/10 dark:border-white/15 p-4 flex flex-col gap-4 ${
        s.online ? "" : "opacity-60"
      }`}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full ${
                s.online ? "bg-green-500" : "bg-red-500"
              }`}
              aria-hidden
            />
            {s.name}
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            {s.label}
            {info?.modelAlias ? ` · ${info.modelAlias}` : ""}
            {info?.nCtx ? ` · ctx ${info.nCtx.toLocaleString()}` : ""}
          </p>
        </div>
        <div className="text-right text-xs text-zinc-500">
          slots {s.slotsBusy}/{s.slotsTotal || info?.totalSlots || 0}
        </div>
      </header>

      {!s.online && (
        <p className="text-sm text-red-600 dark:text-red-400 font-mono break-all">
          {s.error ?? "offline"}
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <Card
          label="生成速度（現在 tok/s）"
          value={s.tokensPerSec.toFixed(1)}
          big
        />
        <Card
          label="生成速度（平均 tok/s）"
          value={s.predictedTokensSecondsGauge.toFixed(1)}
        />
        <Card
          label="プロンプト速度（現在 tok/s）"
          value={s.promptTokensPerSec.toFixed(1)}
        />
        <Card
          label="処理中リクエスト"
          value={String(s.requestsProcessing)}
        />
        <Card
          label="待機中リクエスト"
          value={String(s.requestsDeferred)}
        />
        {s.kvCacheUsageRatio !== null && (
          <Card
            label="KV キャッシュ使用率"
            value={`${(s.kvCacheUsageRatio * 100).toFixed(1)}%`}
          />
        )}
        <Card
          label="生成トークン累計"
          value={s.tokensPredictedTotal.toLocaleString()}
        />
        <Card
          label="プロンプトトークン累計"
          value={s.promptTokensTotal.toLocaleString()}
        />
        <Card
          label="デコード呼び出し累計"
          value={s.nDecodeTotal.toLocaleString()}
        />
      </div>

      <div>
        <div className="text-xs tracking-wide text-zinc-500 mb-1">
          生成速度 tok/s — 直近 {CHART_WINDOW_POINTS} 秒
        </div>
        <div className="text-zinc-700 dark:text-zinc-300">
          <LineChart data={history} max={chartMax} />
        </div>
      </div>
    </section>
  );
}
