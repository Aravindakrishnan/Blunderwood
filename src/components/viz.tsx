"use client";

import { useState } from "react";
import { cn } from "@/ui/cn";
import { KINDS, type Mistake, type Review } from "@/lib/chess/types";
import { Piece } from "./pieces";


/** One king per game; the ones a habit decided are red. */
export function Kings({ total, hit, className }: { total: number; hit: number; className?: string }) {
  return (
    <span className={cn("flex flex-wrap gap-0.5", className)} role="img" aria-label={`It decided ${hit} of ${total} games`}>
      {Array.from({ length: Math.min(50, total) }, (_, i) => (
        <span key={i} className={cn("h-7 w-7", i < hit ? "[&_g]:fill-[var(--bad)] [&_g]:stroke-[var(--bad)] [&_g_g]:!fill-none [&_g_g]:!stroke-white" : "opacity-40")}>
          <Piece type="k" color={i < hit ? "b" : "w"} className="h-full w-full" />
        </span>
      ))}
    </span>
  );
}

/** Your winning chances through every lost game at once: where games stay level, and where they fall. */
export function LossLines({ reviews, names, onPick }: { reviews: Review[]; names?: string[]; onPick?: (review: number, ply: number) => void }) {
  const [on, setOn] = useState<{ i: number; ply: number } | null>(null);
  const W = 1000, H = 300, most = Math.max(20, ...reviews.map((r) => r.moves.length));
  const x = (p: number) => (p / most) * W, y = (c: number) => H - (c / 100) * H;
  const path = (r: Review) => r.chances.map((c, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(c).toFixed(1)}`).join("");
  const label = (i: number) => names?.[i] ?? `Against ${reviews[i].game.opponent.name}`;
  function near(e: React.PointerEvent | React.MouseEvent) {
    const b = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * most, py = 100 - ((e.clientY - b.top) / b.height) * 100;
    let best = { i: 0, ply: 0 }, far = Infinity;
    reviews.forEach((r, i) => {
      const p = Math.max(0, Math.min(r.chances.length - 1, Math.round(px)));
      const d = Math.abs(r.chances[p] - py) + Math.abs(p - px) * 3;
      if (d < far) { far = d; best = { i, ply: p }; }
    });
    return best;
  }
  const r = on && reviews[on.i], step = most > 80 ? 40 : 20;
  return (
    <figure>
      <div className="flex min-h-7 flex-wrap items-baseline justify-between gap-x-6 text-body" aria-live="off">
        <span className="text-muted-foreground">{r ? <><b className="font-bold text-foreground">{label(on.i)}</b>, {on.ply ? `after move ${Math.floor((on.ply - 1) / 2) + 1}` : "at the start"}: <b className="font-bold text-foreground tabular-nums">{Math.round(r.chances[on.ply])}%</b></> : "Your winning chances, one line for each game"}</span>
        <span className="flex items-center gap-2 text-small text-muted-foreground"><span className="h-3 w-3 rounded-full bg-bad" /> The move that lost it</span>
      </div>
      <div className="mt-3 grid grid-cols-[2.750rem_minmax(0,1fr)]">
        <div className="relative text-small text-muted-foreground tabular-nums" aria-hidden>{[100, 50, 0].map((n) => <span key={n} className="absolute right-2.5 -translate-y-1/2" style={{ top: `${100 - n}%` }}>{n}%</span>)}</div>
        <div className={cn("relative h-56 touch-pan-y sm:h-72", onPick && "cursor-pointer")} role="img" aria-label={`Winning chances in ${reviews.length} lost games. ${reviews.filter((v) => v.peak >= 75).length} of them were clearly winning at some point.`}
          onPointerMove={(e) => setOn(near(e))} onPointerLeave={() => setOn(null)} onClick={(e) => { const n = near(e); onPick?.(n.i, n.ply); }}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
            {[0, 50, 100].map((n) => <line key={n} x1="0" x2={W} y1={y(n)} y2={y(n)} stroke="var(--border-strong)" strokeDasharray={n === 50 ? "3 5" : undefined} vectorEffect="non-scaling-stroke" />)}
            {reviews.map((v, i) => <path key={v.game.id} d={path(v)} fill="none" stroke="var(--graph-you)" strokeWidth="2" opacity={on ? 0.28 : 0.8} vectorEffect="non-scaling-stroke" strokeLinejoin="round" className="transition-opacity duration-150" data-i={i} />)}
            {r && <path d={path(r)} fill="none" stroke="var(--foreground)" strokeWidth="2.500" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
          </svg>
          {reviews.map((v, i) => {
            const m = v.turning === null ? null : v.mistakes[v.turning];
            return m && <span key={v.game.id} className={cn("pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-bad transition-opacity", on && on.i !== i && "opacity-35")} style={{ left: `${(m.ply / most) * 100}%`, top: `${100 - v.chances[m.ply]}%` }} />;
          })}
          {r && <span className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground" style={{ left: `${(on.ply / most) * 100}%`, top: `${100 - r.chances[on.ply]}%` }} />}
        </div>
        <span />
        <div className="relative mt-2 h-5 text-small text-muted-foreground tabular-nums" aria-hidden>
          {Array.from({ length: Math.floor(most / step) + 1 }, (_, i) => i * step).map((p) => <span key={p} className={cn("absolute whitespace-nowrap", p > 0 && "-translate-x-1/2")} style={{ left: `${(p / most) * 100}%` }}>{p ? p / 2 : "Move 0"}</span>)}
        </div>
      </div>
    </figure>
  );
}

type Spot = { review: number; m: Mistake };
/** Where on the board mistakes land, seen from your side in every game. Pick a square to see them. */
export function MistakeMap({ reviews, onOpen }: { reviews: Review[]; onOpen: (review: number, ply: number) => void }) {
  const by = new Map<string, Spot[]>();
  reviews.forEach((r, review) => r.mistakes.forEach((m) => {
    const f = "abcdefgh".indexOf(m.uci[2]), k = Number(m.uci[3]) - 1;
    const key = r.game.color === "w" ? `${f}${7 - k}` : `${7 - f}${k}`;
    by.set(key, [...(by.get(key) ?? []), { review, m }]);
  }));
  const top = [...by.entries()].sort((a, b) => b[1].length - a[1].length);
  const most = Math.max(1, top[0]?.[1].length ?? 1);
  const [pick, setPick] = useState<string | null>(null);
  const chosen = pick ?? top[0]?.[0] ?? null, spots = chosen ? by.get(chosen) ?? [] : [];
  if (!top.length) return null;
  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
      <div>
        <div className="grid aspect-square grid-cols-8 grid-rows-[repeat(8,minmax(0,1fr))] overflow-hidden rounded-md" role="group" aria-label="Board of your mistakes, your side at the bottom">
          {Array.from({ length: 64 }, (_, i) => {
            const x = i % 8, y = Math.floor(i / 8), key = `${x}${y}`, n = by.get(key)?.length ?? 0;
            const ground = `var(--sq-${(x + y) % 2 ? "dark" : "light"})`, fill = `color-mix(in srgb, var(--bad) ${Math.round(45 + (n / most) * 55)}%, var(--sq-light))`;
            return n ? <button key={key} type="button" aria-pressed={chosen === key} aria-label={`${n} mistake${n > 1 ? "s" : ""} here, row ${8 - y}, column ${x + 1}`} onClick={() => setPick(key)}
              className={cn("relative flex items-center justify-center text-body font-bold text-white tabular-nums focus-visible:z-1 focus-visible:-outline-offset-3", chosen === key && "z-1 shadow-[inset_0_0_0_3px_var(--gold)]")} style={{ background: fill }}><span className="[text-shadow:0_1px_2px_rgb(0_0_0/.55)]">{n}</span></button>
              : <span key={key} style={{ background: ground }} className="opacity-60" />;
          })}
        </div>
        <p className="mt-2 text-center text-small text-muted-foreground">Your side</p>
      </div>
      <div className="min-w-0">
        <p className="font-semibold">{spots.length === 1 ? "One mistake landed here" : `${spots.length} mistakes landed here`}</p>
        <ul className="mt-1 divide-y divide-border">
          {spots.slice(0, 5).map(({ review, m }) => (
            <li key={`${review}-${m.ply}`}><button type="button" onClick={() => onOpen(review, m.ply)} className="flex min-h-11 w-full flex-wrap items-center gap-x-3 py-2 text-left hover:text-primary"><b className="font-bold tabular-nums">Move {Math.floor(m.ply / 2) + 1}</b><span className="text-muted-foreground">{KINDS[m.kind].label}, against {reviews[review].game.opponent.name}</span></button></li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const BINS = [[5, "Under 5 s"], [15, "5 to 15 s"], [30, "15 to 30 s"], [60, "30 to 60 s"], [Infinity, "Over a minute"]] as const;
/** How long you thought before each mistake. */
export function Pace({ reviews }: { reviews: Review[] }) {
  const all = reviews.flatMap((r) => r.mistakes).filter((m) => m.spent !== null);
  if (all.length < 3) return null;
  const n = BINS.map(([end], i) => all.filter((m) => m.spent! < end && m.spent! >= (i ? BINS[i - 1][0] : 0)).length);
  const most = Math.max(...n);
  return <Bars rows={BINS.map(([, label], i) => ({ label, n: n[i], strong: n[i] === most }))} />;
}
export function Bars({ rows }: { rows: { label: string; n: number; strong?: boolean }[] }) {
  const most = Math.max(1, ...rows.map((r) => r.n));
  return (
    <dl className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[7.250rem_minmax(0,1fr)_2rem] items-center gap-3">
          <dt>{r.label}</dt>
          <dd className="contents"><span className="h-5" aria-hidden><span className={cn("block h-full rounded-r-[4px]", r.strong ? "bg-primary" : "bg-[var(--graph-you)] opacity-60")} style={{ width: r.n ? `${Math.max(2, (r.n / most) * 100)}%` : 2 }} /></span><span className="text-right font-semibold tabular-nums">{r.n}</span></dd>
        </div>
      ))}
    </dl>
  );
}
