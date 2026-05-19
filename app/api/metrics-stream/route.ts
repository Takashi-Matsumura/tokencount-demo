import {
  LLAMA_SERVERS,
  POLL_INTERVAL_MS,
  FETCH_TIMEOUT_MS,
} from "@/lib/llama-config";
import { parsePrometheus, metric } from "@/lib/prometheus";
import type { MetricsTick, ServerSnapshot } from "@/lib/llama-types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface SlotInfo {
  is_processing?: boolean;
}

async function pollServer(
  server: (typeof LLAMA_SERVERS)[number],
  prev: Map<string, { tokens: number; prompt: number; t: number }>,
  now: number,
): Promise<ServerSnapshot> {
  try {
    const [metricsRes, slotsRes] = await Promise.all([
      fetch(`${server.baseUrl}/metrics`, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        cache: "no-store",
      }),
      fetch(`${server.baseUrl}/slots`, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        cache: "no-store",
      }).catch(() => null),
    ]);

    if (!metricsRes.ok) throw new Error(`/metrics HTTP ${metricsRes.status}`);
    const m = parsePrometheus(await metricsRes.text());

    let slots: SlotInfo[] = [];
    if (slotsRes && slotsRes.ok) {
      try {
        slots = (await slotsRes.json()) as SlotInfo[];
      } catch {
        slots = [];
      }
    }

    const tokensTotal = metric(m, "llamacpp:tokens_predicted_total");
    const promptTotal = metric(m, "llamacpp:prompt_tokens_total");
    const p = prev.get(server.id);
    const dt = p ? (now - p.t) / 1000 : 0;
    const tokensPerSec =
      p && dt > 0 ? Math.max(0, (tokensTotal - p.tokens) / dt) : 0;
    const promptTokensPerSec =
      p && dt > 0 ? Math.max(0, (promptTotal - p.prompt) / dt) : 0;
    prev.set(server.id, { tokens: tokensTotal, prompt: promptTotal, t: now });

    const slotsBusy = slots.filter((s) => s.is_processing).length;

    return {
      id: server.id,
      name: server.name,
      label: server.label,
      online: true,
      tokensPerSec,
      promptTokensPerSec,
      predictedTokensSecondsGauge: metric(
        m,
        "llamacpp:predicted_tokens_seconds",
      ),
      promptTokensSecondsGauge: metric(m, "llamacpp:prompt_tokens_seconds"),
      requestsProcessing: metric(m, "llamacpp:requests_processing"),
      requestsDeferred: metric(m, "llamacpp:requests_deferred"),
      kvCacheUsageRatio: m.has("llamacpp:kv_cache_usage_ratio")
        ? metric(m, "llamacpp:kv_cache_usage_ratio")
        : null,
      tokensPredictedTotal: tokensTotal,
      promptTokensTotal: promptTotal,
      nDecodeTotal: metric(m, "llamacpp:n_decode_total"),
      slotsBusy,
      slotsTotal: slots.length,
    };
  } catch (e) {
    return {
      id: server.id,
      name: server.name,
      label: server.label,
      online: false,
      error: e instanceof Error ? e.message : String(e),
      tokensPerSec: 0,
      promptTokensPerSec: 0,
      predictedTokensSecondsGauge: 0,
      promptTokensSecondsGauge: 0,
      requestsProcessing: 0,
      requestsDeferred: 0,
      kvCacheUsageRatio: null,
      tokensPredictedTotal: 0,
      promptTokensTotal: 0,
      nDecodeTotal: 0,
      slotsBusy: 0,
      slotsTotal: 0,
    };
  }
}

export async function GET(request: Request) {
  const encoder = new TextEncoder();
  // 接続ごとの差分計算用。クライアント間で状態が混ざらない。
  const prev = new Map<string, { tokens: number; prompt: number; t: number }>();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      // tick → safeClose → timer → tick の循環をこの holder で断ち切る
      const state: { timer?: ReturnType<typeof setInterval> } = {};

      const safeClose = () => {
        if (closed) return;
        closed = true;
        if (state.timer) clearInterval(state.timer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      const tick = async () => {
        if (closed) return;
        const now = Date.now();
        const servers = await Promise.all(
          LLAMA_SERVERS.map((s) => pollServer(s, prev, now)),
        );
        if (closed) return;
        const payload: MetricsTick = { t: now, servers };
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
          );
        } catch {
          safeClose();
        }
      };

      // ストリームを即座に開き、プロキシのバッファリングを抑止
      controller.enqueue(encoder.encode(`: connected\n\n`));
      void tick(); // 初回 tick（差分なしなので tokensPerSec は 0）
      state.timer = setInterval(() => void tick(), POLL_INTERVAL_MS);

      request.signal.addEventListener("abort", safeClose);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
