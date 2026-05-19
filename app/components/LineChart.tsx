"use client";

interface Props {
  data: number[];
  max: number;
  width?: number;
  height?: number;
}

// 依存ゼロの SVG 折れ線。props 純粋描画で state/effect なし。
export function LineChart({ data, max, width = 300, height = 96 }: Props) {
  const padY = 6;
  const yMax = Math.max(max, 1);
  const n = data.length;

  const toX = (i: number) => (n <= 1 ? 0 : (i / (n - 1)) * width);
  const toY = (v: number) =>
    height - padY - (Math.min(v, yMax) / yMax) * (height - padY * 2);

  const points = data.map((v, i) => `${toX(i)},${toY(v)}`).join(" ");
  const areaPoints =
    n > 0
      ? `0,${height} ${points} ${toX(n - 1)},${height}`
      : "";
  const latest = n > 0 ? data[n - 1] : 0;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="w-full h-24"
      role="img"
      aria-label={`tokens/sec chart, latest ${latest.toFixed(1)}`}
    >
      {/* グリッド */}
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={0}
          x2={width}
          y1={height - padY - f * (height - padY * 2)}
          y2={height - padY - f * (height - padY * 2)}
          stroke="currentColor"
          strokeOpacity={0.1}
          strokeWidth={1}
        />
      ))}
      {n > 0 && (
        <>
          <polygon
            points={areaPoints}
            fill="currentColor"
            fillOpacity={0.12}
          />
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </svg>
  );
}
