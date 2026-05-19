// 依存ゼロの Prometheus テキスト exposition フォーマットパーサ。
// llama.cpp の /metrics はほぼラベルなし単一系列なので、これで十分。

const LINE_RE = /^(\S+?)(\{[^}]*\})?\s+(-?[0-9eE.+]+|NaN|[+-]?Inf)$/;

/**
 * Prometheus テキストをパースして metric 名 -> 値 の Map を返す。
 * - `#`（HELP/TYPE）行と空行は無視
 * - ラベルは除去（同名は最後の値を採用）
 * - NaN / Inf は 0 に丸める
 */
export function parsePrometheus(text: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = LINE_RE.exec(line);
    if (!m) continue;
    const name = m[1];
    const rawVal = m[3];
    let val = Number(rawVal);
    if (!Number.isFinite(val)) val = 0;
    out.set(name, val);
  }
  return out;
}

/** 安全なゲッター（未定義はデフォルト値）。 */
export function metric(
  m: Map<string, number>,
  name: string,
  dflt = 0,
): number {
  const v = m.get(name);
  return v === undefined ? dflt : v;
}
