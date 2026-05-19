import { LLAMA_SERVERS, FETCH_TIMEOUT_MS } from "@/lib/llama-config";
import type { PropsInfo } from "@/lib/llama-types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const out: PropsInfo[] = await Promise.all(
    LLAMA_SERVERS.map(async (s): Promise<PropsInfo> => {
      try {
        const r = await fetch(`${s.baseUrl}/props`, {
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          cache: "no-store",
        });
        if (!r.ok) throw new Error(`/props HTTP ${r.status}`);
        const j = (await r.json()) as {
          model_alias?: string;
          n_ctx?: number;
          total_slots?: number;
          default_generation_settings?: { n_ctx?: number };
        };
        return {
          id: s.id,
          online: true,
          modelAlias: j.model_alias,
          nCtx: j.n_ctx ?? j.default_generation_settings?.n_ctx,
          totalSlots: j.total_slots,
        };
      } catch (e) {
        return {
          id: s.id,
          online: false,
          error: e instanceof Error ? e.message : String(e),
        };
      }
    }),
  );
  return Response.json(out);
}
