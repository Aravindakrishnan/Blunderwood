import { Chess } from "chess.js";
import { play, say } from "./position.ts";
import { KINDS, type Color, type Kind, type Mistake, type Review } from "./types.ts";

/** One still of a replay. The board slides the pieces from one to the next. */
export type Frame = {
  fen: string;
  last: [string, string] | null;
  tone?: "bad" | "good";
  /** Drawn on the board in the frame's tone. */
  arrow?: string;
  says?: string;
  /** Your winning chances here; null when the engine hasn't looked yet. */
  chance: number | null;
  /** Milliseconds it stays. */
  hold: number;
};
/** A short piece of one of your games: the moves before a mistake, the mistake, and what was better. */
export type Clip = { id: string; game: string; side: Color; title: string; note: string; frames: Frame[] };

const START = new Chess().fen();
const squares = (uci: string): [string, string] => [uci.slice(0, 2), uci.slice(2, 4)];
const short = (fen: string, uci: string) => say(fen, uci).replace(/ on [a-h][1-8]/, "").replace(/, check$/, "");
export const moveNo = (r: Review, ply: number) => { const f = r.startFen.split(" "); return Number(f[5] ?? 1) + Math.floor((ply + (f[1] === "b" ? 1 : 0)) / 2); };

/** The mistake to show first: the one that lost the game, or else the biggest. */
export const worst = (r: Review): Mistake | undefined => (r.turning !== null ? r.mistakes[r.turning] : [...r.mistakes].sort((a, b) => b.winBefore - b.winAfter - (a.winBefore - a.winAfter))[0]);

/** The positions from `from` up to, not including, `to`: one frame before the first move and one after each. */
function walk(start: string, moves: string[], from: number, to: number, hold: number, chances?: number[]): Frame[] {
  const c = new Chess(start), out: Frame[] = [];
  for (let i = 0; i <= to; i++) {
    if (i >= from) out.push({ fen: c.fen(), last: i ? squares(moves[i - 1]) : null, chance: chances?.[i] ?? null, hold });
    if (i < to) play(c, moves[i]);
  }
  return out;
}

export function mistakeClip(r: Review, m: Mistake): Clip {
  const lost = r.turning !== null && r.mistakes[r.turning] === m, c = new Chess(m.fen);
  play(c, m.bestUci);
  const lead = walk(r.startFen, r.moves.map((x) => x.uci), Math.max(0, m.ply - 3), m.ply, 750, r.chances);
  return {
    id: `${r.game.id}:${m.ply}`, game: r.game.id, side: r.game.color, title: `Against ${r.game.opponent.name}, move ${moveNo(r, m.ply)}`, note: KINDS[m.kind].label,
    frames: [
      ...lead,
      { fen: m.fenAfter, last: squares(m.uci), tone: "bad", arrow: m.uci, says: lost ? "This move lost the game" : "This was a mistake", chance: m.winAfter, hold: 2300 },
      { fen: m.fen, last: null, chance: m.winBefore, hold: 650 },
      { fen: c.fen(), last: squares(m.bestUci), tone: "good", arrow: m.bestUci, says: `Better: ${short(m.fen, m.bestUci)}`, chance: m.winBefore, hold: 2300 },
    ],
  };
}

/** The last moves of a game in which no mistake stood out. */
function endClip(r: Review): Clip {
  const n = r.moves.length;
  return { id: `${r.game.id}:end`, game: r.game.id, side: r.game.color, title: `Against ${r.game.opponent.name}`, note: "No single move lost this one", frames: walk(r.startFen, r.moves.map((x) => x.uci), Math.max(0, n - 6), n, 750, r.chances) };
}

/** A game from its first move, for before the engine knows anything about it. */
export function openingClip(game: { id: string; color: Color; opponent: { name: string } } | undefined, start: string | undefined, moves: string[]): Clip {
  return { id: `${game?.id ?? ""}:open`, game: game?.id ?? "", side: game?.color ?? "w", title: game ? `Your game against ${game.opponent.name}` : "", note: game ? "Looking for the move that decided it" : "", frames: walk(start ?? START, moves, 0, moves.length, 650) };
}

/** What to show, in order: the worst moment of every game, then the other mistakes. */
export function clipsOf(reviews: Review[]): Clip[] {
  const first = reviews.filter((r) => r.moves.length).map((r) => { const m = worst(r); return m ? mistakeClip(r, m) : endClip(r); });
  return [...first, ...reviews.flatMap((r) => r.mistakes.filter((m) => m !== worst(r)).map((m) => mistakeClip(r, m)))];
}

/** How often each kind of mistake has turned up, most often first. */
export function tally(reviews: Review[]): { kind: Kind; n: number }[] {
  const n = new Map<Kind, number>();
  for (const r of reviews) for (const m of r.mistakes) n.set(m.kind, (n.get(m.kind) ?? 0) + 1);
  return [...n].map(([kind, n]) => ({ kind, n })).sort((a, b) => b.n - a.n);
}
