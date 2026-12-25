"use client";

import { Chess, type PieceSymbol, type Square } from "chess.js";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/ui/cn";
import { PIECE } from "@/lib/chess/position";
import type { Color } from "@/lib/chess/types";
import { soundMove, soundPick, soundPut } from "@/lib/play-sound";
import { Piece } from "./pieces";

type Placed = { id: number; type: string; color: Color; sq: string };
export type Arrow = { from: string; to: string; tone: "good" | "bad" };

const FILES = "abcdefgh";
const xy = (sq: string, side: Color) => {
  const f = FILES.indexOf(sq[0]), r = Number(sq[1]) - 1;
  return side === "w" ? { x: f, y: 7 - r } : { x: 7 - f, y: r };
};
const at = (x: number, y: number, side: Color) => (side === "w" ? `${FILES[x]}${8 - y}` : `${FILES[7 - x]}${y + 1}`);

function placed(fen: string): Omit<Placed, "id">[] {
  const out: Omit<Placed, "id">[] = [];
  fen.split(" ")[0].split("/").forEach((row, i) => {
    let f = 0;
    for (const c of row) {
      if (/\d/.test(c)) f += Number(c);
      else out.push({ type: c.toLowerCase(), color: c === c.toLowerCase() ? "b" : "w", sq: `${FILES[f++]}${8 - i}` });
    }
  });
  return out;
}
/** Keeps each piece's identity from one position to the next, so a move slides instead of jumping. */
function follow(before: Placed[], fen: string): Placed[] {
  const left = [...before];
  let id = before.reduce((n, p) => Math.max(n, p.id), 0);
  const take = (test: (p: Placed) => boolean) => { const i = left.findIndex(test); return i < 0 ? null : left.splice(i, 1)[0]; };
  const now = placed(fen).map((n) => ({ n, old: take((p) => p.sq === n.sq && p.type === n.type && p.color === n.color) }));
  return now.map(({ n, old }) => ({ ...n, id: (old ?? take((p) => p.type === n.type && p.color === n.color))?.id ?? ++id })).sort((a, b) => a.id - b.id);
}

/**
 * A chess board. Give it `onMove` and the side to move can be played by dragging, by tapping a piece and then a square,
 * or with the arrow keys and Enter. Only legal moves come through.
 */
export function Board({ fen, side, last, arrows = [], hint, onMove, label, className, silent }: {
  fen: string;
  side: Color;
  last?: [string, string] | null;
  arrows?: Arrow[];
  hint?: string | null;
  onMove?: (uci: string) => void;
  label: string;
  className?: string;
  /** No sound for its moves: for a board nobody is playing on. */
  silent?: boolean;
}) {
  const [men, setMen] = useState<{ fen: string; list: Placed[] }>(() => ({ fen, list: follow([], fen) }));
  const [pick, setPick] = useState<string | null>(null);
  const [promote, setPromote] = useState<string | null>(null);
  const [held, setHeld] = useState<{ sq: string; x: number; y: number } | null>(null);
  const [focus, setFocus] = useState("e4");
  const box = useRef<HTMLDivElement>(null);
  const press = useRef<{ sq: string; again: boolean; moved: boolean } | null>(null);
  const dropped = useRef(false);
  const heard = useRef(fen);
  useEffect(() => {
    if (heard.current === fen) return;
    if (!silent) soundMove(heard.current, fen, dropped.current);
    heard.current = fen;
    dropped.current = false;
  }, [fen, silent]);
  if (men.fen !== fen) {
    setMen({ fen, list: follow(men.list, fen) });
    setPick(null);
    setPromote(null);
    setHeld(null);
  }
  const chess = useMemo(() => new Chess(fen), [fen]);
  const turn = chess.turn();
  const targets = useMemo(() => new Set(pick && onMove ? chess.moves({ square: pick as Square, verbose: true }).map((m) => m.to as string) : []), [chess, pick, onMove]);
  const check = chess.isCheck() ? men.list.find((p) => p.type === "k" && p.color === turn)?.sq : null;
  const on = (sq: string) => men.list.find((p) => p.sq === sq);
  const mine = (sq: string) => !!onMove && on(sq)?.color === turn;

  function go(from: string, to: string) {
    const all = chess.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    if (!all.length) return false;
    if (all.length > 1) setPromote(from + to);
    else { setPick(null); onMove?.(from + to); }
    return true;
  }
  const tap = (sq: string) => { if (!silent) soundPick(on(sq)!.type as PieceSymbol); };
  /** A tap or Enter on a square. */
  function choose(sq: string) {
    if (!onMove || promote) return;
    if (pick && pick !== sq && go(pick, sq)) return;
    const lift = mine(sq) && pick !== sq;
    if (lift) tap(sq);
    setPick(lift ? sq : null);
  }
  function where(e: PointerEvent) {
    const r = box.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 8, y = ((e.clientY - r.top) / r.height) * 8;
    return { x, y, sq: x >= 0 && y >= 0 && x < 8 && y < 8 ? at(Math.floor(x), Math.floor(y), side) : null };
  }
  function down(e: PointerEvent) {
    if (!onMove || promote || e.button) return;
    const p = where(e);
    if (!p.sq || !mine(p.sq)) return;
    press.current = { sq: p.sq, again: pick === p.sq, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pick !== p.sq) tap(p.sq);
    setPick(p.sq);
  }
  function move(e: PointerEvent) {
    const d = press.current;
    if (!d) return;
    const p = where(e), c = xy(d.sq, side);
    if (!d.moved && Math.hypot(p.x - c.x - 0.5, p.y - c.y - 0.5) < 0.55) return;
    d.moved = true;
    setHeld({ sq: d.sq, x: p.x - 0.5, y: p.y - 0.5 });
  }
  function up(e: PointerEvent) {
    const d = press.current;
    press.current = null;
    setHeld(null);
    if (!onMove || promote) return;
    const p = where(e);
    if (d) {
      if (d.moved) { dropped.current = !!p.sq && p.sq !== d.sq && go(d.sq, p.sq); if (!dropped.current && !silent) soundPut(on(d.sq)!.type as PieceSymbol); }
      else if (d.again) setPick(null);
    } else if (p.sq) choose(p.sq);
  }
  function keys(e: KeyboardEvent) {
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (e.key === "Escape") { setPick(null); setPromote(null); return; }
    if (!step[e.key]) return;
    e.preventDefault();
    e.stopPropagation();
    const c = xy(focus, side);
    const next = at(Math.max(0, Math.min(7, c.x + step[e.key][0])), Math.max(0, Math.min(7, c.y + step[e.key][1])), side);
    setFocus(next);
    box.current?.querySelector<HTMLElement>(`[data-sq="${next}"]`)?.focus();
  }

  const spot = (sq: string) => { const c = xy(sq, side); return { left: `${c.x * 12.5}%`, top: `${c.y * 12.5}%` }; };
  return (
    <div ref={box} role={onMove ? "grid" : "img"} aria-label={label}
      className={cn("relative aspect-square w-full overflow-hidden rounded-md select-none", !!onMove && "touch-none", className)}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { press.current = null; setHeld(null); }}
      onKeyDown={onMove ? keys : undefined}>
      {Array.from({ length: 64 }, (_, i) => {
        const x = i % 8, y = Math.floor(i / 8), sq = at(x, y, side), dark = (x + y) % 2 === 1;
        const man = on(sq);
        const look = {
          ...spot(sq),
          background: `var(--sq-${dark ? "dark" : "light"})`,
          boxShadow: pick === sq || hint === sq ? "inset 0 0 0 100px color-mix(in srgb, var(--sq-pick) 85%, transparent)"
            : check === sq ? "inset 0 0 0 100px color-mix(in srgb, var(--bad) 60%, transparent)"
              : last?.includes(sq) ? "inset 0 0 0 100px color-mix(in srgb, var(--sq-last) 60%, transparent)" : undefined,
        };
        const inside = (
          <>
            {x === 0 && <span aria-hidden className={cn("absolute top-0.5 left-1 text-[clamp(9px,1.500cqi,12px)] leading-tight font-semibold", dark ? "text-[#f4f2e8]" : "text-[#5b5548]")}>{sq[1]}</span>}
            {y === 7 && <span aria-hidden className={cn("absolute right-1 bottom-0.5 text-[clamp(9px,1.500cqi,12px)] leading-tight font-semibold", dark ? "text-[#f4f2e8]" : "text-[#5b5548]")}>{sq[0]}</span>}
            {targets.has(sq) && <span aria-hidden className={cn("absolute rounded-full", man ? "inset-[3%] border-[5px] border-black/50" : "inset-[33%] bg-black/45")} />}
          </>
        );
        return onMove ? (
          <button key={sq} type="button" role="gridcell" data-sq={sq} tabIndex={focus === sq ? 0 : -1} aria-selected={pick === sq}
            aria-label={`${sq}${man ? `, ${man.color === "w" ? "white" : "black"} ${PIECE[man.type as keyof typeof PIECE]}` : ""}${targets.has(sq) ? ", can move here" : ""}`}
            onFocus={() => setFocus(sq)} onClick={(e) => { if (e.detail === 0) choose(sq); }}
            className="absolute h-1/8 w-1/8 cursor-default focus-visible:z-1 focus-visible:outline-3 focus-visible:-outline-offset-3" style={look}>{inside}</button>
        ) : <span key={sq} className="absolute h-1/8 w-1/8" style={look}>{inside}</span>;
      })}
      {men.list.map((p) => {
        const h = held?.sq === p.sq ? held : null;
        const c = h ?? xy(p.sq, side);
        return (
          <span key={p.id} className={cn("piece pointer-events-none absolute top-0 left-0 z-2 h-1/8 w-1/8", !!h && "held")}
            style={{ transform: `translate(${c.x * 100}%, ${c.y * 100}%)${h ? " scale(1.12)" : ""}` }}>
            <Piece type={p.type} color={p.color} className="h-full w-full" />
          </span>
        );
      })}
      {arrows.length > 0 && (
        <svg viewBox="0 0 8 8" className="pointer-events-none absolute inset-0 z-2 h-full w-full" aria-hidden>
          {arrows.map((a) => <Shaft key={a.from + a.to + a.tone} arrow={a} side={side} />)}
        </svg>
      )}
      {promote && (
        <div className="absolute inset-0 z-4 flex items-center justify-center bg-black/45">
          <div role="group" aria-label="Turn the pawn into" className="flex gap-1 rounded-md bg-card p-2 shadow-float">
            {["q", "r", "b", "n"].map((t, i) => (
              <button key={t} type="button" autoFocus={i === 0} aria-label={PIECE[t as keyof typeof PIECE]} className="h-14 w-14 rounded-md hover:bg-muted"
                onPointerUp={(e) => e.stopPropagation()}
                onClick={() => { const u = promote + t; setPromote(null); setPick(null); onMove?.(u); }}>
                <Piece type={t} color={turn} className="h-full w-full" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** The same on every theme: the board hardly changes. */
const TONE = { good: "#17803f", bad: "#d0342a" };
function Shaft({ arrow, side }: { arrow: Arrow; side: Color }) {
  const a = xy(arrow.from, side), b = xy(arrow.to, side);
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  const x1 = a.x + 0.5 + ux * 0.3, y1 = a.y + 0.5 + uy * 0.3, tx = b.x + 0.5 - ux * 0.12, ty = b.y + 0.5 - uy * 0.12;
  const hx = tx - ux * 0.38, hy = ty - uy * 0.38;
  return (
    <g fill={TONE[arrow.tone]} stroke={TONE[arrow.tone]} opacity="0.92">
      <line x1={x1} y1={y1} x2={hx} y2={hy} strokeWidth="0.17" strokeLinecap="round" />
      <polygon points={`${tx},${ty} ${hx - uy * 0.25},${hy + ux * 0.25} ${hx + uy * 0.25},${hy - ux * 0.25}`} stroke="none" />
    </g>
  );
}

/** A small still picture of a position, seen from your side: the move that went wrong in red, the better one in green. */
export function BoardPicture({ fen, side, bad, good, className }: { fen: string; side: Color; bad?: string; good?: string; className?: string }) {
  const arrow = (uci: string, tone: Arrow["tone"]) => <Shaft arrow={{ from: uci.slice(0, 2), to: uci.slice(2, 4), tone }} side={side} />;
  return (
    <span aria-hidden className={cn("relative block aspect-square overflow-hidden rounded-md", className)} style={{ background: "repeating-conic-gradient(var(--sq-dark) 0 25%, var(--sq-light) 0 50%) 0 0 / 25% 25%" }}>
      {new Chess(fen).board().flat().map((p) => {
        if (!p) return null;
        const s = xy(p.square, side);
        return <span key={p.square} className="absolute h-1/8 w-1/8" style={{ left: `${s.x * 12.5}%`, top: `${s.y * 12.5}%` }}><Piece type={p.type} color={p.color} className="h-full w-full" /></span>;
      })}
      <svg viewBox="0 0 8 8" className="absolute inset-0 h-full w-full">{good && arrow(good, "good")}{bad && arrow(bad, "bad")}</svg>
    </span>
  );
}
