"use client";
// Advanced chart forms drawn as plain SVG, shared by every screen: treemap, flow (Sankey), bridge (waterfall),
// small multiples, dumbbell, box plot, bullet and funnel. Each takes plain data (no functions, so server pages can
// pass it), shows a hover box with exact values, and carries a `summary` that is its text alternative.
// Colour rules: one hue for size, blue and amber for up and down, grey for totals and "before"; text stays in ink colours.
import { useEffect, useRef, useState } from "react";
import { AMBER, BLUE, GREY, PALETTE, SURFACE } from "@/lib/colors";

const INK = "#eef2fb", INK2 = "#9aa8c7", LINE = "#2a3a63", GRID = "#1c2a4d", W0 = 720;
export type Fmt = "int" | "pct" | "pts" | "m" | "qar" | "num1";
const show = (fmt: Fmt, v: number) => fmt === "pct" ? `${(v * 100).toFixed(1)}%` : fmt === "pts" ? `${(v * 100).toFixed(1)} pts` : fmt === "m" ? `QAR ${(v / 1e6).toFixed(1)}m` : fmt === "qar" ? `QAR ${Math.round(v).toLocaleString("en-US")}` : fmt === "num1" ? v.toFixed(1) : Math.round(v).toLocaleString("en-US");
const short = (fmt: Fmt, v: number) => fmt === "pct" ? `${(v * 100).toFixed(0)}%` : fmt === "m" ? `${(v / 1e6).toFixed(0)}m` : fmt === "qar" || fmt === "int" ? (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : Math.abs(v) >= 1e4 ? `${Math.round(v / 1e3)}k` : Math.round(v).toLocaleString("en-US")) : v.toFixed(1);
/** Room for row labels: as wide as the longest label, up to 42% of the chart. */
const labelRoom = (labels: string[], W: number) => Math.round(Math.min(W * 0.42, Math.max(90, Math.max(0, ...labels.map((l) => l.length)) * 6.9 + 18)));
const clip = (s: string, room: number, per = 6.4) => (s.length * per <= room ? s : room < per * 4 ? "" : `${s.slice(0, Math.max(1, Math.floor(room / per) - 1))}…`);

function useTip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; flip: boolean; title: string; lines: string[] } | null>(null);
  // Draw at the card's real width, so text stays the same size in a narrow card and a wide one.
  const [w, setW] = useState(W0);
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(() => setW(Math.max(320, Math.round(el.clientWidth)))); ro.observe(el); return () => ro.disconnect(); }, []);
  const on = (title: string, lines: (string | undefined | null | false)[] = []) => ({
    onMouseMove: (e: React.MouseEvent) => { const b = ref.current?.getBoundingClientRect(); if (b) setTip({ x: e.clientX - b.left, y: e.clientY - b.top, flip: e.clientX - b.left > b.width * 0.6, title, lines: lines.filter(Boolean) as string[] }); },
    onMouseLeave: () => setTip(null),
  });
  const box = tip ? <div className={tip.flip ? "viz-tip flip" : "viz-tip"} style={{ left: tip.x, top: tip.y }}><b>{tip.title}</b>{tip.lines.map((l) => <span key={l}>{l}</span>)}</div> : null;
  return { ref, on, box, w };
}
const Frame = ({ tip, summary, height, children }: { tip: ReturnType<typeof useTip>; summary: string; height: number; children: React.ReactNode }) => (
  <figure className="viz" ref={tip.ref} role="img" aria-label={summary}><svg viewBox={`0 0 ${tip.w} ${height}`} width={tip.w} height={height}>{children}</svg>{tip.box}</figure>
);
function ticks(min: number, max: number, n = 4) { const out: number[] = []; for (let i = 0; i <= n; i++) out.push(min + ((max - min) * i) / n); return out; }

// ---------- Treemap: area shows size; every tile is part of one whole ----------
export type Tile = { label: string; value: number; text: string; note?: string };
type Rect = { x: number; y: number; w: number; h: number };
function squarify(values: number[], box: Rect): Rect[] {
  const total = values.reduce((a, b) => a + b, 0), out: Rect[] = new Array(values.length), area = box.w * box.h;
  let { x, y, w, h } = box, i = 0;
  const worst = (row: number[], side: number) => { const s = row.reduce((a, b) => a + b, 0), mx = Math.max(...row), mn = Math.min(...row); return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn)); };
  while (i < values.length) {
    const side = Math.min(w, h), row: number[] = [];
    let j = i;
    while (j < values.length) { const next = (values[j] / total) * area; if (row.length && worst([...row, next], side) > worst(row, side)) break; row.push(next); j++; }
    const sum = row.reduce((a, b) => a + b, 0), thick = sum / side;
    let off = 0;
    row.forEach((a, k) => { const len = a / thick; out[i + k] = w >= h ? { x, y: y + off, w: thick, h: len } : { x: x + off, y, w: len, h: thick }; off += len; });
    if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
    i = j;
  }
  return out;
}
/** Tiles sized by value, largest first. Use for "what is the whole made of". Values must be positive. */
export function Treemap({ items, summary, height = 300 }: { items: Tile[]; summary: string; height?: number }) {
  const tip = useTip(), W = tip.w, sorted = [...items].filter((t) => t.value > 0).sort((a, b) => b.value - a.value), total = sorted.reduce((t, x) => t + x.value, 0);
  const rects = sorted.length ? squarify(sorted.map((t) => t.value), { x: 0, y: 0, w: W, h: height }) : [], max = sorted[0]?.value ?? 1;
  return (
    <Frame tip={tip} summary={summary} height={height}>
      {sorted.map((t, i) => { const r = rects[i], big = r.w > 64 && r.h > 34, share = `${((t.value / total) * 100).toFixed(1)}% of the total`; return (
        <g key={t.label} {...tip.on(t.label, [t.text, share, t.note])}>
          <rect x={r.x + 1} y={r.y + 1} width={Math.max(0, r.w - 2)} height={Math.max(0, r.h - 2)} rx={4} fill={BLUE} fillOpacity={0.28 + 0.72 * (t.value / max)} stroke={SURFACE} strokeWidth={2} />
          {big ? <><text x={r.x + 10} y={r.y + 20} fill={INK} fontSize={13} fontWeight={600}>{clip(t.label, r.w - 18, 7.2)}</text><text x={r.x + 10} y={r.y + 37} fill={INK} fillOpacity={0.85} fontSize={12}>{clip(t.text, r.w - 18)}</text></> : null}
        </g>
      ); })}
    </Frame>
  );
}

// ---------- Flow (Sankey): where a quantity goes from one stage to the next ----------
export type Flow = { from: string; to: string; value: number; text: string };
/** Bands whose width is the quantity flowing between named stages, left to right. `columns` lists the stages in each column, top to bottom. */
export function Sankey({ columns, links, summary, height = 320 }: { columns: string[][]; links: Flow[]; summary: string; height?: number }) {
  const tip = useTip(), W = tip.w, pad = 12, nodeW = 12, left = Math.min(labelRoom(columns[0], W), W * 0.3), right = Math.min(labelRoom(columns[columns.length - 1], W), W * 0.3), usable = W - left - right;
  const size = (n: string) => Math.max(links.filter((l) => l.from === n).reduce((t, l) => t + l.value, 0), links.filter((l) => l.to === n).reduce((t, l) => t + l.value, 0));
  const scale = Math.min(...columns.map((c) => (height - pad * (c.length - 1) - 16) / Math.max(1, c.reduce((t, n) => t + size(n), 0))));
  const pos = new Map<string, { x: number; y: number; h: number; col: number; out: number; in: number }>();
  columns.forEach((c, ci) => { const total = c.reduce((t, n) => t + size(n), 0) * scale + pad * (c.length - 1); let y = (height - total) / 2; c.forEach((n) => { const h = size(n) * scale; pos.set(n, { x: left + (usable - nodeW) * (columns.length === 1 ? 0 : ci / (columns.length - 1)), y, h, col: ci, out: 0, in: 0 }); y += h + pad; }); });
  const colour = (n: string) => { const i = columns[0].indexOf(n); return i >= 0 && i < PALETTE.length ? PALETTE[i] : GREY; };
  const origin = (n: string): string => (columns[0].includes(n) ? n : (links.find((l) => l.to === n)?.from ? origin(links.find((l) => l.to === n)!.from) : n));
  const sorted = [...links].sort((a, b) => (pos.get(a.from)!.y - pos.get(b.from)!.y) || (pos.get(a.to)!.y - pos.get(b.to)!.y));
  return (
    <Frame tip={tip} summary={summary} height={height}>
      {sorted.map((l) => { const a = pos.get(l.from)!, b = pos.get(l.to)!, h = Math.max(1, l.value * scale), y0 = a.y + a.out + h / 2, y1 = b.y + b.in + h / 2; a.out += h; b.in += h; const x0 = a.x + nodeW, x1 = b.x, mid = (x0 + x1) / 2; return (
        <path key={l.from + l.to} d={`M${x0},${y0} C${mid},${y0} ${mid},${y1} ${x1},${y1}`} fill="none" stroke={colour(origin(l.from))} strokeOpacity={0.38} strokeWidth={h} {...tip.on(`${l.from} → ${l.to}`, [l.text])} />
      ); })}
      {[...pos.entries()].map(([n, p]) => { const first = p.col === 0, last = p.col === columns.length - 1; return (
        <g key={n} {...tip.on(n, [short("int", size(n))])}>
          <rect x={p.x} y={p.y} width={nodeW} height={Math.max(2, p.h)} rx={3} fill={first ? colour(n) : INK2} />
          <text x={first ? p.x - 8 : last ? p.x + nodeW + 8 : p.x + nodeW / 2} y={first || last ? p.y + p.h / 2 + 4 : p.y - 6} textAnchor={first ? "end" : last ? "start" : "middle"} fill={INK} fontSize={12} stroke={SURFACE} strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke">{clip(n, first ? left - 10 : last ? right - 10 : 160)}</text>
        </g>
      ); })}
    </Frame>
  );
}

// ---------- Bridge (waterfall): how a total became another total ----------
export type BridgeStep = { label: string; value: number; text: string; total?: boolean };
/** A start total, the steps that moved it (up in blue, down in amber), and the end total. Steps must add up. */
export function Waterfall({ steps, summary, height = 280 }: { steps: BridgeStep[]; summary: string; height?: number }) {
  const tip = useTip(), W = tip.w, top = 26, bottom = 46, left = 8, slot = (W - left * 2) / steps.length, bar = Math.min(84, slot * 0.62);
  let run = 0;
  const bars = steps.map((s) => { const from = s.total ? 0 : run, to = s.total ? s.value : run + s.value; run = to; return { s, lo: Math.min(from, to), hi: Math.max(from, to), end: to }; });
  const lo = Math.min(0, ...bars.map((b) => b.lo)), all = bars.map((b) => b.hi), floor = lo < 0 ? lo : Math.max(0, Math.min(...bars.filter((b) => !b.s.total).map((b) => b.lo), ...bars.filter((b) => b.s.total).map((b) => b.hi)) * 0.9 - (Math.max(...all) - Math.min(...bars.map((b) => b.hi))) * 0.5);
  const base = lo < 0 ? lo : floor, max = Math.max(...all), y = (v: number) => top + (height - top - bottom) * (1 - (v - base) / (max - base || 1));
  return (
    <Frame tip={tip} summary={summary} height={height}>
      <line x1={left} x2={W - left} y1={height - bottom} y2={height - bottom} stroke={LINE} />
      {bars.map((b, i) => { const x = left + slot * i + (slot - bar) / 2, y0 = y(b.hi), y1 = b.s.total ? height - bottom : y(b.lo), fill = b.s.total ? GREY : b.s.value >= 0 ? BLUE : AMBER, next = bars[i + 1]; return (
        <g key={b.s.label} {...tip.on(b.s.label, [b.s.text])}>
          <rect x={x} y={y0} width={bar} height={Math.max(2, y1 - y0)} rx={4} fill={fill} />
          <text x={x + bar / 2} y={y0 - 7} textAnchor="middle" fill={INK} fontSize={12} fontWeight={600}>{b.s.text}</text>
          {next ? <line x1={x + bar} x2={left + slot * (i + 1) + (slot - bar) / 2} y1={y(b.end)} y2={y(b.end)} stroke={INK2} strokeDasharray="3 3" strokeOpacity={0.6} /> : null}
          {b.s.label.split("\n").slice(0, 2).map((line, k) => <text key={k} x={x + bar / 2} y={height - bottom + 17 + k * 14} textAnchor="middle" fill={INK2} fontSize={11.5}>{clip(line, slot - 6, 6)}</text>)}
        </g>
      ); })}
      {base > 0 ? <text x={W - left} y={height - 4} textAnchor="end" fill={INK2} fontSize={10.5}>Bars for totals are cut short at the bottom so the steps can be seen.</text> : null}
    </Frame>
  );
}

// ---------- Small multiples: the same small chart repeated, one per group, on one scale ----------
export type Panel = { title: string; text: string; values: (number | null)[]; note?: string };
/** One small line chart per group. With `shared` (the default) every panel uses the same vertical scale, so heights compare. */
export function SmallMultiples({ panels, labels, fmt, summary, shared = true, columns = 4 }: { panels: Panel[]; labels: string[]; fmt: Fmt; summary: string; shared?: boolean; columns?: number }) {
  const tip = useTip(), W = tip.w, w = 220, h = 92, top = 8, bottom = 8;
  const nums = (p: Panel) => p.values.filter((v): v is number => v !== null), allMin = Math.min(...panels.flatMap(nums)), allMax = Math.max(...panels.flatMap(nums));
  return (
    <figure className="viz" ref={tip.ref} role="img" aria-label={summary}>
      <div className="viz-multiples" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {panels.map((p) => {
          const v = nums(p), lo = shared ? Math.min(0, allMin) : Math.min(...v), hi = shared ? allMax : Math.max(...v), n = p.values.length;
          const x = (i: number) => (n === 1 ? w / 2 : (i / (n - 1)) * (w - 8) + 4), y = (val: number) => top + (h - top - bottom) * (1 - (val - lo) / (hi - lo || 1));
          const pts = p.values.map((val, i) => (val === null ? null : [x(i), y(val)] as const)).filter((q): q is readonly [number, number] => q !== null);
          const path = pts.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" "), last = pts[pts.length - 1];
          return (
            <div key={p.title} className="viz-panel">
              <p><b>{p.title}</b><span>{p.text}</span></p>
              <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ height: h }}>
                <line x1={0} x2={w} y1={h - bottom} y2={h - bottom} stroke={GRID} />
                {pts.length > 1 ? <path d={`${path} L${last[0]},${h - bottom} L${pts[0][0]},${h - bottom} Z`} fill={BLUE} fillOpacity={0.12} /> : null}
                <path d={path} fill="none" stroke={BLUE} strokeWidth={2} vectorEffect="non-scaling-stroke" />
                {p.values.map((val, i) => (val === null ? null : <rect key={i} x={x(i) - w / n / 2} y={0} width={w / n} height={h} fill="transparent" {...tip.on(`${p.title}, ${labels[i] ?? ""}`, [show(fmt, val), p.note])} />))}
              </svg>
              <p className="ends"><span>{labels[0]}</span><span>{labels[labels.length - 1]}</span></p>
            </div>
          );
        })}
      </div>
      {tip.box}
    </figure>
  );
}

// ---------- Dumbbell: two values per row and the gap between them ----------
export type Pair = { label: string; a: number; b: number; note?: string };
/** For each row a grey dot (before, or the comparison) and a blue dot (now), joined by a line. The line's length is the change. */
export function Dumbbell({ rows, aName, bName, fmt, summary }: { rows: Pair[]; aName: string; bName: string; fmt: Fmt; summary: string }) {
  const tip = useTip(), W = tip.w, left = labelRoom(rows.map((r) => r.label), W), right = W < 520 ? 84 : 120, top = 30, rowH = 30, height = top + rows.length * rowH + 26;
  const lo0 = Math.min(...rows.flatMap((r) => [r.a, r.b])), hi0 = Math.max(...rows.flatMap((r) => [r.a, r.b])), padV = (hi0 - lo0) * 0.08 || Math.abs(hi0) * 0.05 || 1, lo = lo0 >= 0 ? Math.max(0, lo0 - padV) : lo0 - padV, hi = hi0 + padV;
  const x = (v: number) => left + ((v - lo) / (hi - lo)) * (W - left - right);
  return (
    <Frame tip={tip} summary={summary} height={height}>
      <g fontSize={11.5} fill={INK2}><circle cx={left} cy={12} r={5} fill={GREY} /><text x={left + 10} y={16}>{aName}</text><circle cx={left + 20 + aName.length * 6.6} cy={12} r={5} fill={BLUE} /><text x={left + 30 + aName.length * 6.6} y={16}>{bName}</text></g>
      {ticks(lo, hi).map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={top - 4} y2={height - 22} stroke={GRID} /><text x={x(t)} y={height - 7} textAnchor="middle" fill={INK2} fontSize={11}>{short(fmt, t)}</text></g>)}
      {rows.map((r, i) => { const y = top + i * rowH + rowH / 2, d = r.b - r.a, change = fmt === "pct" ? `${d >= 0 ? "+" : "−"}${Math.abs(d * 100).toFixed(1)} pts` : r.a ? `${d >= 0 ? "+" : "−"}${Math.abs((d / r.a) * 100).toFixed(1)}%` : ""; return (
        <g key={r.label} {...tip.on(r.label, [`${aName}: ${show(fmt, r.a)}`, `${bName}: ${show(fmt, r.b)}`, change && `Change: ${change}`, r.note])}>
          <rect x={0} y={y - rowH / 2} width={W} height={rowH} fill="transparent" />
          <text x={left - 12} y={y + 4} textAnchor="end" fill={INK} fontSize={12.5}>{clip(r.label, left - 16, 6.8)}</text>
          <line x1={x(r.a)} x2={x(r.b)} y1={y} y2={y} stroke={d >= 0 ? BLUE : AMBER} strokeWidth={3} strokeOpacity={0.55} />
          <circle cx={x(r.a)} cy={y} r={5.5} fill={GREY} stroke={SURFACE} strokeWidth={2} /><circle cx={x(r.b)} cy={y} r={6.5} fill={BLUE} stroke={SURFACE} strokeWidth={2} />
          <text x={W - right + 14} y={y + 4} fill={INK2} fontSize={11.5}>{change}</text>
        </g>
      ); })}
    </Frame>
  );
}

// ---------- Box plot: the spread of many values, not just their average ----------
export type { Box } from "@/lib/stats";
import type { Box } from "@/lib/stats";
/** One row per group: the box holds the middle half of the values, the white line is the middle value, the whiskers reach the 5th and 95th percentiles. */
export function BoxPlot({ rows, fmt, summary }: { rows: Box[]; fmt: Fmt; summary: string }) {
  const tip = useTip(), W = tip.w, left = labelRoom(rows.map((r) => r.label), W), right = 24, top = 10, rowH = 34, height = top + rows.length * rowH + 26;
  const lo0 = Math.min(...rows.map((r) => r.min)), hi0 = Math.max(...rows.map((r) => r.max)), padV = (hi0 - lo0) * 0.05 || 1, lo = Math.max(lo0 >= 0 ? 0 : -Infinity, lo0 - padV), hi = hi0 + padV;
  const x = (v: number) => left + ((v - lo) / (hi - lo)) * (W - left - right);
  return (
    <Frame tip={tip} summary={summary} height={height}>
      {ticks(lo, hi).map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={top} y2={height - 22} stroke={GRID} /><text x={x(t)} y={height - 7} textAnchor="middle" fill={INK2} fontSize={11}>{short(fmt, t)}</text></g>)}
      {rows.map((r, i) => { const y = top + i * rowH + rowH / 2; return (
        <g key={r.label} {...tip.on(r.label, [`Middle value: ${show(fmt, r.median)}`, `Middle half: ${show(fmt, r.q1)} to ${show(fmt, r.q3)}`, `9 in 10 fall between ${show(fmt, r.min)} and ${show(fmt, r.max)}`, `${r.n.toLocaleString("en-US")} values`])}>
          <rect x={0} y={y - rowH / 2} width={W} height={rowH} fill="transparent" />
          <text x={left - 12} y={y + 4} textAnchor="end" fill={INK} fontSize={12.5}>{clip(r.label, left - 16, 6.8)}</text>
          <line x1={x(r.min)} x2={x(r.max)} y1={y} y2={y} stroke={INK2} strokeWidth={1.5} /><line x1={x(r.min)} x2={x(r.min)} y1={y - 5} y2={y + 5} stroke={INK2} strokeWidth={1.5} /><line x1={x(r.max)} x2={x(r.max)} y1={y - 5} y2={y + 5} stroke={INK2} strokeWidth={1.5} />
          <rect x={x(r.q1)} y={y - 9} width={Math.max(2, x(r.q3) - x(r.q1))} height={18} rx={4} fill={BLUE} fillOpacity={0.75} />
          <line x1={x(r.median)} x2={x(r.median)} y1={y - 9} y2={y + 9} stroke={INK} strokeWidth={2} />
        </g>
      ); })}
    </Frame>
  );
}

// ---------- Bullet: a value against its target ----------
export type BulletRow = { label: string; value: number; target: number; text: string; targetText: string; note?: string };
/** A bar for the value, a tick for the target, on a track that runs to `max` (or 1.25 times the larger of the two). */
export function Bullet({ rows, summary, lowerIsBetter }: { rows: BulletRow[]; summary: string; lowerIsBetter?: boolean }) {
  const tip = useTip(), W = tip.w, left = labelRoom(rows.map((r) => r.label), W), right = 150, top = 8, rowH = 32, height = top + rows.length * rowH + 6;
  return (
    <Frame tip={tip} summary={summary} height={height}>
      {rows.map((r, i) => { const y = top + i * rowH + rowH / 2, max = Math.max(r.value, r.target) * 1.25 || 1, x = (v: number) => left + (v / max) * (W - left - right), ok = lowerIsBetter ? r.value <= r.target : r.value >= r.target; return (
        <g key={r.label} {...tip.on(r.label, [`Now: ${r.text}`, `Target: ${r.targetText}`, ok ? "Target met" : "Target not met", r.note])}>
          <rect x={0} y={y - rowH / 2} width={W} height={rowH} fill="transparent" />
          <text x={left - 12} y={y + 4} textAnchor="end" fill={INK} fontSize={12.5}>{clip(r.label, left - 16, 6.8)}</text>
          <rect x={left} y={y - 9} width={W - left - right} height={18} rx={4} fill={INK2} fillOpacity={0.14} />
          <rect x={left} y={y - 5} width={Math.max(2, x(r.value) - left)} height={10} rx={3} fill={ok ? BLUE : AMBER} />
          <line x1={x(r.target)} x2={x(r.target)} y1={y - 11} y2={y + 11} stroke={INK} strokeWidth={2.5} />
          <text x={W - right + 12} y={y + 4} fill={INK} fontSize={12}>{r.text}<tspan fill={INK2}> / {r.targetText}</tspan></text>
        </g>
      ); })}
    </Frame>
  );
}

// ---------- Funnel: how many are left at each stage ----------
export type Stage = { label: string; value: number; text: string; note?: string };
/** Centred bars that narrow stage by stage, with the share kept from the stage before. Stages must be in order. */
export function Funnel({ stages, summary }: { stages: Stage[]; summary: string }) {
  const tip = useTip(), W = tip.w, rowH = 46, gap = 8, height = stages.length * (rowH + gap), max = Math.max(...stages.map((s) => s.value)) || 1, room = W - 260;
  return (
    <Frame tip={tip} summary={summary} height={height}>
      {stages.map((s, i) => { const w = Math.max(6, (s.value / max) * room), x = 130 + (room - w) / 2, y = i * (rowH + gap), prev = stages[i - 1], kept = prev && prev.value ? `${((s.value / prev.value) * 100).toFixed(0)}% of the stage before` : undefined, ofFirst = i ? `${((s.value / (stages[0].value || 1)) * 100).toFixed(0)}% of the start` : undefined; return (
        <g key={s.label} {...tip.on(s.label, [s.text, kept, ofFirst, s.note])}>
          <rect x={x} y={y} width={w} height={rowH} rx={6} fill={BLUE} fillOpacity={1 - i * (0.55 / Math.max(1, stages.length - 1))} />
          <text x={W / 2 - 65 + 65} y={y + rowH / 2 - 3} textAnchor="middle" fill={INK} fontSize={13} fontWeight={600}>{w > 150 ? clip(s.label, w - 16, 7.2) : ""}</text>
          <text x={W / 2} y={y + rowH / 2 + 14} textAnchor="middle" fill={INK} fontSize={12}>{w > 90 ? s.text : ""}</text>
          {w <= 150 ? <text x={x + w + 10} y={y + rowH / 2 + 4} fill={INK} fontSize={12.5}>{s.label}{w <= 90 ? `: ${s.text}` : ""}</text> : null}
          {kept ? <text x={126} y={y + rowH / 2 + 4} textAnchor="end" fill={INK2} fontSize={11.5}>{kept.replace(" of the stage before", " kept")}</text> : null}
        </g>
      ); })}
    </Frame>
  );
}
