"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/** Firing types, in fixed order. Checked for colour-blind separation and 3:1 contrast on white. */
export const SERIES = { bisque: "#d0683a", glaze: "#2a6fb0" } as const;
const INK = "#0a0f0e";
const MUTED = "#5b6662";
const GRID = "#e1e5e1";

/** The chart's width follows its container. */
function useWidth(fallback = 640) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceStep(range: number, target: number) {
  const raw = range / Math.max(1, target);
  const p = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw) ?? 10) * p;
}

function ticks(max: number, target: number) {
  const step = niceStep(max, target);
  const top = Math.ceil(max / step) * step;
  return { top, values: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) };
}

const hm = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`;
};

function Tooltip({ x, width, children }: { x: number; width: number; children: React.ReactNode }) {
  const left = Math.min(Math.max(x - 90, 0), width - 180);
  return (
    <div role="status" className="pointer-events-none absolute top-1 z-10 w-[180px] rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"
      style={{ left }}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// One firing: temperature over time
// ---------------------------------------------------------------------------

export type ChartReading = { t: number; v: number; time: string };
export type ChartEvent = { t: number; label: string; time: string };

export function FiringChart({ readings, events, unit, type }: {
  readings: ChartReading[];
  events: ChartEvent[];
  unit: string;
  type: "bisque" | "glaze";
}) {
  const [box, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const height = 240;
  const m = { l: 48, r: 14, t: 26, b: 34 };
  const pw = width - m.l - m.r;
  const ph = height - m.t - m.b;
  const xMax = Math.max(60, ...readings.map((r) => r.t), ...events.map((e) => e.t));
  const xs = ticks(xMax / 60, Math.max(3, Math.floor(pw / 80)));
  const ys = ticks(Math.max(...readings.map((r) => r.v)) * 1.05, 5);
  const x = (t: number) => m.l + (t / (xs.top * 60)) * pw;
  const y = (v: number) => m.t + ph - (v / ys.top) * ph;
  const color = SERIES[type];

  // Everything the crosshair can land on, in time order.
  const stops = [...new Set([...readings.map((r) => r.t), ...events.map((e) => e.t)])].sort((a, b) => a - b);
  const at = hover === null ? null : stops[hover];
  const reading = at === null ? null : readings.find((r) => r.t === at) ?? null;
  const here = at === null ? [] : events.filter((e) => e.t === at);

  function onMove(e: PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const t = ((e.clientX - r.left - m.l) / pw) * xs.top * 60;
    let best = 0;
    stops.forEach((s, i) => { if (Math.abs(s - t) < Math.abs(stops[best] - t)) best = i; });
    setHover(best);
  }
  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key === "ArrowRight") { e.preventDefault(); setHover((h) => Math.min(stops.length - 1, (h ?? -1) + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setHover((h) => Math.max(0, (h ?? stops.length) - 1)); }
  }

  const peak = readings.reduce((p, r) => (r.v > p.v ? r : p), readings[0]);
  const path = readings.map((r, i) => `${i ? "L" : "M"}${x(r.t).toFixed(1)},${y(r.v).toFixed(1)}`).join("");

  return (
    <div ref={box} className="relative" data-firing-chart>
      <svg width={width} height={height} role="img" tabIndex={0}
        aria-label={`Temperature over time: ${readings.length} readings, peak ${peak.v}${unit} after ${hm(peak.t)}. Use the arrow keys to step through.`}
        onPointerMove={onMove} onPointerLeave={() => setHover(null)} onFocus={() => setHover((h) => h ?? 0)} onBlur={() => setHover(null)} onKeyDown={onKey}
        className="touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-brand">
        {ys.values.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={width - m.r} y1={y(v)} y2={y(v)} stroke={GRID} />
            <text x={m.l - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={MUTED}>{v}</text>
          </g>
        ))}
        <text x={m.l - 6} y={m.t - 14} textAnchor="end" fontSize={11} fill={MUTED}>{unit}</text>
        {xs.values.map((h) => (
          <text key={h} x={x(h * 60)} y={height - m.b + 16} textAnchor="middle" fontSize={11} fill={MUTED}>{h} h</text>
        ))}
        {/* Log entries without a temperature (switches, vent, shut-off) sit on the time axis. */}
        {events.map((e, i) => (
          <rect key={i} x={x(e.t) - 4} y={m.t + ph - 4} width={8} height={8} transform={`rotate(45 ${x(e.t)} ${m.t + ph})`}
            fill={MUTED} stroke="#fff" strokeWidth={2} />
        ))}
        <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {readings.map((r) => (
          <circle key={r.t} cx={x(r.t)} cy={y(r.v)} r={4} fill={color} stroke="#fff" strokeWidth={2} />
        ))}
        <text x={x(peak.t)} y={y(peak.v) - 10} textAnchor="middle" fontSize={11} fontWeight={600} fill={INK}>{peak.v}{unit}</text>
        {at !== null && (
          <line x1={x(at)} x2={x(at)} y1={m.t} y2={m.t + ph} stroke={INK} strokeOpacity={0.5} />
        )}
        {reading && <circle cx={x(reading.t)} cy={y(reading.v)} r={5} fill={color} stroke="#fff" strokeWidth={2} />}
      </svg>
      {at !== null && (
        <Tooltip x={x(at)} width={width}>
          {reading && <p className="text-sm font-bold text-foreground">{reading.v}{unit}</p>}
          {here.map((e, i) => <p key={i} className="font-semibold text-foreground">{e.label}</p>)}
          <p className="text-muted">{(reading ?? here[0])?.time} · +{hm(at)}</p>
        </Tooltip>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// A kiln's health: heating rate, firing after firing
// ---------------------------------------------------------------------------

export type HealthPoint = {
  id: string; href: string; date: string; dateLabel: string; name: string;
  type: "bisque" | "glaze"; rate: number; peak: string | null; time: string | null;
};

export function KilnHealthChart({ points, unit, elements, elementsLabel }: {
  points: HealthPoint[];
  unit: string;
  elements: string | null;
  elementsLabel: string | null;
}) {
  const router = useRouter();
  const [box, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const height = 220;
  const m = { l: 48, r: 56, t: 28, b: 30 };
  const pw = width - m.l - m.r;
  const ph = height - m.t - m.b;
  const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
  const dates = points.map((p) => day(p.date)).concat(elements ? [day(elements)] : []);
  const x0 = Math.min(...dates) - 86_400_000 * 2;
  const x1 = Math.max(...dates) + 86_400_000 * 2;
  const x = (d: string) => m.l + ((day(d) - x0) / (x1 - x0)) * pw;
  const ys = ticks(Math.max(...points.map((p) => p.rate)) * 1.1, 4);
  const y = (v: number) => m.t + ph - (v / ys.top) * ph;
  const types = (["bisque", "glaze"] as const).filter((t) => points.some((p) => p.type === t));
  const p = hover === null ? null : points[hover];

  function onMove(e: PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    let best: number | null = null;
    let dist = 40 * 40; // nearest point within 40px
    points.forEach((q, i) => {
      const d = (x(q.date) - px) ** 2 + (y(q.rate) - py) ** 2;
      if (d < dist) { dist = d; best = i; }
    });
    setHover(best);
  }
  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key === "ArrowRight") { e.preventDefault(); setHover((h) => Math.min(points.length - 1, (h ?? -1) + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setHover((h) => Math.max(0, (h ?? points.length) - 1)); }
    if (e.key === "Enter" && hover !== null) router.push(points[hover].href);
  }
  const months = (() => {
    const out: string[] = [];
    const d = new Date(x0);
    d.setUTCDate(1);
    while (d.getTime() <= x1) {
      if (d.getTime() >= x0) out.push(d.toISOString().slice(0, 10));
      d.setUTCMonth(d.getUTCMonth() + 1);
    }
    const every = Math.ceil(out.length / Math.max(2, Math.floor(pw / 70)));
    return out.filter((_, i) => i % every === 0);
  })();

  return (
    <div className="space-y-2">
      <ul className="flex flex-wrap gap-4 text-xs text-muted" aria-label="Legend">
        {types.map((t) => (
          <li key={t} className="flex items-center gap-1.5">
            <svg width="16" height="8" aria-hidden><line x1="0" x2="16" y1="4" y2="4" stroke={SERIES[t]} strokeWidth="2" /></svg>
            {t === "bisque" ? "Bisque" : "Glaze"}
          </li>
        ))}
      </ul>
      <div ref={box} className="relative">
        <svg width={width} height={height} role="img" tabIndex={0}
          aria-label={`Average heating rate per firing, ${points.length} firings. Use the arrow keys to step through, Enter to open one.`}
          onPointerMove={onMove} onPointerLeave={() => setHover(null)} onFocus={() => setHover((h) => h ?? 0)} onBlur={() => setHover(null)} onKeyDown={onKey}
          onClick={() => { if (p) router.push(p.href); }}
          className={`touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-brand ${p ? "cursor-pointer" : ""}`}>
          {ys.values.map((v) => (
            <g key={v}>
              <line x1={m.l} x2={width - m.r} y1={y(v)} y2={y(v)} stroke={GRID} />
              <text x={m.l - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={MUTED}>{v}</text>
            </g>
          ))}
          <text x={m.l - 6} y={m.t - 14} textAnchor="end" fontSize={11} fill={MUTED}>{unit}/h</text>
          {months.map((d) => (
            <text key={d} x={x(d)} y={height - 10} textAnchor="middle" fontSize={11} fill={MUTED}>
              {new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", year: "2-digit", timeZone: "UTC" })}
            </text>
          ))}
          {elements && (
            <g>
              <line x1={x(elements)} x2={x(elements)} y1={m.t - 16} y2={m.t + ph} stroke={MUTED} />
              <text x={x(elements) + 4} y={m.t - 6} fontSize={11} fill={MUTED}>{elementsLabel}</text>
            </g>
          )}
          {types.map((t) => {
            const s = points.filter((q) => q.type === t);
            const last = s.at(-1)!;
            return (
              <g key={t}>
                <path d={s.map((q, i) => `${i ? "L" : "M"}${x(q.date).toFixed(1)},${y(q.rate).toFixed(1)}`).join("")}
                  fill="none" stroke={SERIES[t]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {s.map((q) => <circle key={q.id} cx={x(q.date)} cy={y(q.rate)} r={4} fill={SERIES[t]} stroke="#fff" strokeWidth={2} />)}
                <text x={x(last.date) + 8} y={y(last.rate)} dy="0.32em" fontSize={11} fill={INK}>{t === "bisque" ? "Bisque" : "Glaze"}</text>
              </g>
            );
          })}
          {p && <circle cx={x(p.date)} cy={y(p.rate)} r={6} fill={SERIES[p.type]} stroke="#fff" strokeWidth={2} />}
        </svg>
        {p && (
          <Tooltip x={x(p.date)} width={width}>
            <p className="text-sm font-bold text-foreground">{p.rate}{unit}/h</p>
            <p className="font-semibold text-foreground">{p.name}</p>
            <p className="text-muted">{p.dateLabel}{p.peak ? ` · peak ${p.peak}` : ""}{p.time ? ` · ${p.time}` : ""}</p>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
