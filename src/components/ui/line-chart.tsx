"use client";

import { useState } from "react";

/** Lightweight responsive SVG line chart for score trends (0–100). */
export function LineChart({
  points,
  height = 200,
  label,
}: {
  points: { x: string; y: number; caption?: string }[];
  height?: number;
  label: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const H = height;
  const pad = { l: 34, r: 12, t: 12, b: 28 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const xAt = (i: number) => pad.l + (points.length <= 1 ? innerW / 2 : (i * innerW) / (points.length - 1));
  const yAt = (v: number) => pad.t + innerH - (v / 100) * innerH;
  const path = points.map((p, i) => `${i ? "L" : "M"}${xAt(i)},${yAt(p.y)}`).join(" ");
  const area = points.length > 1 ? `${path} L${xAt(points.length - 1)},${pad.t + innerH} L${xAt(0)},${pad.t + innerH} Z` : "";

  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
        {[0, 25, 50, 75, 100].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={yAt(g)} y2={yAt(g)} stroke="#e2e8f0" strokeDasharray={g ? "3 4" : undefined} />
            <text x={pad.l - 8} y={yAt(g) + 4} textAnchor="end" fontSize="11" fill="#64748b">
              {g}
            </text>
          </g>
        ))}
        {area && <path d={area} fill="url(#lc-fill)" />}
        <defs>
          <linearGradient id="lc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#406aa8" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#406aa8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={path} fill="none" stroke="#30538c" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <circle cx={xAt(i)} cy={yAt(p.y)} r={hover === i ? 6 : 4} fill="white" stroke="#30538c" strokeWidth="2.5" />
            <circle cx={xAt(i)} cy={yAt(p.y)} r={14} fill="transparent" />
            {(points.length <= 8 || i % Math.ceil(points.length / 8) === 0) && (
              <text x={xAt(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#64748b">
                {p.x}
              </text>
            )}
          </g>
        ))}
        {hover !== null && (
          <g>
            <rect
              x={Math.min(Math.max(xAt(hover) - 70, 0), W - 140)}
              y={Math.max(yAt(points[hover].y) - 44, 0)}
              width="140"
              height="32"
              rx="6"
              fill="#1d2f4c"
            />
            <text
              x={Math.min(Math.max(xAt(hover), 70), W - 70)}
              y={Math.max(yAt(points[hover].y) - 24, 20)}
              textAnchor="middle"
              fontSize="12"
              fill="white"
            >
              {points[hover].caption ?? points[hover].x}: {points[hover].y}
            </text>
          </g>
        )}
      </svg>
      <figcaption className="sr-only">
        {label}: {points.map((p) => `${p.caption ?? p.x} ${p.y}`).join(", ")}
      </figcaption>
    </figure>
  );
}

/** Horizontal bar list (used for category and criterion breakdowns). */
export function BarList({ items, max }: { items: { label: string; value: number; suffix?: string }[]; max?: number }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li key={it.label}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate text-slate-700">{it.label}</span>
            <span className="shrink-0 font-medium tabular-nums text-slate-900">
              {it.value}
              {it.suffix}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${(it.value / m) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
