import { LLAMA_SERVERS } from "@/lib/llama-config";
import type { ChatRequestBody } from "@/lib/llama-types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return new Response("invalid JSON body", { status: 400 });
  }

  const server = LLAMA_SERVERS.find((s) => s.id === body.serverId);
  if (!server) return new Response("unknown serverId", { status: 400 });
  if (!body.prompt?.trim())
    return new Response("empty prompt", { status: 400 });

  let upstream: Response;
  try {
    upstream = await fetch(`${server.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store", // Next の fetch によるレスポンス全体バッファ/キャッシュを抑止
      signal: request.signal, // クライアント中断を upstream まで伝播
      body: JSON.stringify({
        model: server.name,
        stream: true,
        max_tokens: body.maxTokens ?? 512,
        messages: [{ role: "user", content: body.prompt }],
      }),
    });
  } catch (e) {
    return new Response(
      `upstream fetch failed: ${e instanceof Error ? e.message : String(e)}`,
      { status: 502 },
    );
  }

  if (!upstream.ok || !upstream.body) {
    return new Response(`upstream error ${upstream.status}`, { status: 502 });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();

  // upstream を能動的にポンプして再ストリームする。
  // `pull` のバックプレッシャ再呼び出しに依存しないので確実に進む。
  const stream = new ReadableStream({
    async start(controller) {
      let buffer = ""; // チャンク境界をまたぐ SSE 行を保持
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") {
              controller.enqueue(encoder.encode("data: [DONE]\n\n"));
              controller.close();
              return;
            }
            try {
              const delta = (
                JSON.parse(data) as {
                  choices?: { delta?: { content?: string } }[];
                }
              )?.choices?.[0]?.delta?.content;
              // SSE で再フレーミング（text/event-stream は Next dev が確実に
              // 逐次フラッシュする。text/plain はバッファされてしまう）
              if (delta)
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ c: delta })}\n\n`),
                );
            } catch {
              /* パース不能な断片はスキップ */
            }
          }
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (e) {
        // クライアント切断（request.signal abort）等はここに来る
        try {
          controller.error(e);
        } catch {
          /* already closed */
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
