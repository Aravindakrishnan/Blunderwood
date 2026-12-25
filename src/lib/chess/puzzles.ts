import { Chess, type Move, type Square } from "chess.js";
import { lineChance, type Engine, type Line } from "./engine.ts";
import { VALUE, other, phaseOf, play, swing } from "./position.ts";
import type { Color, Puzzle, Review, Theme } from "./types.ts";

/**
 * Puzzles. A position is one only when the engine, looking long, sees a single good move: the next best has to be
 * clearly worse. That's checked again at each of your moves in the solution, so what's marked wrong really is.
 */
const LOOK = 60_000;
const SURE = 400_000;
const GAP = 22;
const LONGEST = 4;
const KEY = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

/** Is the first line the only good one? */
export function onlyMove(lines: Line[]): boolean {
  const [a, b] = lines;
  if (!a?.pv.length) return false;
  if (!b) return false; // one legal move is no puzzle
  if (a.mate !== null && a.mate > 0) {
    if (a.mate === 1) return true; // any other mate in one is taken too
    return a.mate <= LONGEST && !(b.mate !== null && b.mate > 0);
  }
  const best = lineChance(a);
  return best >= 45 && best - lineChance(b) >= GAP;
}

export type Found = Pick<Puzzle, "fen" | "color" | "solution" | "follow" | "themes" | "mateIn" | "level">;

/** Makes a puzzle from a position, or null when it isn't one. `last` is the move that led here. */
export async function puzzleAt(engine: Engine, fen: string, last?: { to: string; captured?: string }): Promise<Found | null> {
  const chess = new Chess(fen);
  if (chess.isGameOver() || chess.moves().length < 3) return null;
  const color = chess.turn();
  let lines = await engine.search({ fen, nodes: SURE, multipv: 2 });
  if (!onlyMove(lines)) return null;
  const first = lines[0];
  // Taking straight back is no puzzle.
  if (last?.captured && first.pv[0].slice(2, 4) === last.to && first.mate === null) return null;
  // Just moving on in a won game isn't one either: the move has to win something, mate, or hold.
  const holds = lineChance(first) < 62;
  const gain = swing(fen, first.pv, color);
  if (first.mate === null && !holds && gain < 2 && !first.pv.some((m) => m.length === 5)) return null;

  const solution: string[] = [];
  let mated = false;
  let follow: string[] = [];
  for (let n = 0; n < LONGEST; n++) {
    const best = lines[0].pv[0];
    if (!play(chess, best)) break;
    solution.push(best);
    follow = lines[0].pv.slice(1, 5);
    if (chess.isGameOver()) { mated = chess.isCheckmate(); break; }
    if (n === LONGEST - 1) break;
    const reply = lines[0].pv[1] ?? (await engine.search({ fen: chess.fen(), nodes: LOOK }))[0]?.pv[0];
    if (!reply) break;
    const after = new Chess(chess.fen());
    if (!play(after, reply) || after.isGameOver()) break;
    lines = await engine.search({ fen: after.fen(), nodes: SURE, multipv: 2 });
    if (!onlyMove(lines)) break;
    // Once it's won, stop: only a mate is played to the end.
    if (first.mate === null && solution.length >= 3) break;
    play(chess, reply);
    solution.push(reply);
  }
  // A mate is a puzzle only when the solution gets there.
  if (first.mate !== null && !mated) return null;
  const mateIn = mated ? (solution.length + 1) / 2 : null;
  const themes = themesOf(fen, solution, first.pv, { gain, holds, mateIn });
  return { fen, color, solution, follow: mated ? [] : follow, themes, mateIn, level: levelOf(fen, solution) };
}

export function themesOf(fen: string, solution: string[], pv: string[], f: { gain: number; holds: boolean; mateIn: number | null }): Theme[] {
  const out = new Set<Theme>();
  const chess = new Chess(fen);
  const me = chess.turn();
  if (f.mateIn) out.add("mate");
  const line = pv.length > solution.length ? pv : solution;
  solution.forEach((uci, i) => {
    const mine = i % 2 === 0;
    const target = chess.get(uci.slice(2, 4) as Square);
    const guarded = target ? chess.attackers(uci.slice(2, 4) as Square, other(me)).length : 0;
    const m = play(chess, uci);
    if (!m || !mine) return;
    if (i === 0 && target && target.type !== "p" && !guarded && !f.mateIn) out.add("hanging");
    if (m.promotion) out.add("promotion");
    if (!f.mateIn && f.gain >= 2 && isFork(chess, m)) out.add("fork");
    if (chess.isCheck() && !chess.attackers(kingOf(chess, other(me)), me).includes(m.to)) out.add("discovered");
  });
  if (line.slice(0, 7).some((m, i) => i % 2 === 0 && m.length === 5)) out.add("promotion");
  if (f.gain >= 2 && !f.mateIn) out.add("material");
  if (f.holds) out.add("defence");
  if (phaseOf(fen, 99) === "endgame") out.add("endgame");
  if (!out.size) out.add("material");
  return [...out];
}

function kingOf(chess: Chess, color: Color): Square {
  return chess.findPiece({ type: "k", color })[0];
}

/** One piece attacking two things worth taking: the king, something bigger, or something nobody guards. */
export function isFork(chess: Chess, m: Move): boolean {
  const them = other(m.color);
  const mine = VALUE[(m.promotion ?? m.piece) as Move["piece"]];
  if (chess.attackers(m.to, them).length && !chess.attackers(m.to, m.color).length && !chess.isCheck()) return false;
  let hits = 0;
  for (const row of chess.board()) for (const p of row) {
    if (!p || p.color !== them || !chess.attackers(p.square, m.color).includes(m.to)) continue;
    if (p.type === "k" || (p.type !== "p" && (VALUE[p.type] > mine || !chess.attackers(p.square, them).length))) hits++;
  }
  return hits >= 2;
}

/** Harder: longer, and starting with a move that neither checks nor takes. */
function levelOf(fen: string, solution: string[]): 1 | 2 | 3 {
  const chess = new Chess(fen);
  const first = play(chess, solution[0]);
  const loud = !!first && (!!first.captured || chess.isCheck());
  const n = (solution.length + 1) / 2 + (loud ? 0 : 1);
  return n <= 1 ? 1 : n === 2 ? 2 : 3;
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export function dress(found: Found, source: Puzzle["source"], from: Puzzle["from"]): Puzzle {
  return { ...found, id: uid(), source, from, createdAt: Date.now(), tries: 0, solved: 0, streak: 0, due: 0 };
}

type Spot = { fen: string; last?: { to: string; captured?: string }; source: Puzzle["source"]; from: Puzzle["from"] };

/** The spots in your games worth checking: what you missed first, then what your opponent could have done to you. */
export function spotsOf(reviews: Review[]): Spot[] {
  const mine: (Spot & { drop: number })[] = [];
  const theirs: Spot[] = [];
  for (const r of reviews) {
    const chess = new Chess(r.startFen);
    const missed = new Map(r.mistakes.map((m) => [m.ply, m]));
    const from = (ply: number, played?: string) => ({ gameId: r.game.id, url: r.game.url, opponent: r.game.opponent.name, move: Math.floor(ply / 2) + 1, played });
    let last: Spot["last"];
    r.moves.forEach((mv, ply) => {
      const m = missed.get(ply);
      const fen = chess.fen();
      if (m) mine.push({ fen, last, source: "mine", from: from(ply, m.san), drop: m.winBefore - m.winAfter });
      // Your chances just fell and it's their move: is there one move that proves it?
      else if (chess.turn() !== r.game.color && missed.has(ply - 1)) theirs.push({ fen, last, source: "theirs", from: from(ply) });
      const done = play(chess, mv.uci);
      if (done) last = { to: done.to, captured: done.captured };
    });
  }
  return [...mine.sort((a, b) => b.drop - a.drop), ...theirs];
}

export type Making = { found: number; wanted: number; tried: number };

/**
 * Makes `wanted` puzzles. Your own spots come first; when those run out, new positions are grown from your games:
 * play on from a real position with believable, sometimes careless moves until one of them leaves a puzzle behind.
 */
export async function makePuzzles(opts: {
  reviews: Review[];
  engines: Engine[];
  wanted: number;
  theme: Theme | "all";
  /** Positions already made or checked. */
  known: Iterable<string>;
  stopped?: () => boolean;
  onFound?: (p: Puzzle, m: Making) => void;
  onTry?: (fen: string, m: Making) => void;
  random?: () => number;
}): Promise<Puzzle[]> {
  const { reviews, engines, wanted, theme, stopped = () => false, random = Math.random } = opts;
  const known = new Set([...opts.known].map(KEY));
  const spots = spotsOf(reviews).filter((s) => !known.has(KEY(s.fen)));
  const seeds = seedsOf(reviews);
  const out: Puzzle[] = [];
  const m: Making = { found: 0, wanted, tried: 0 };
  // Something rare (a promotion, say) might hardly turn up: stop looking rather than run forever.
  const most = 800 + wanted * (theme === "all" ? 60 : 500);
  const done = () => stopped() || out.length >= wanted || m.tried >= most;

  const keep = (found: Found | null, spot: Spot) => {
    if (!found || done() || (theme !== "all" && !found.themes.includes(theme))) return false;
    const p = dress(found, spot.source, spot.from);
    out.push(p);
    m.found = out.length;
    opts.onFound?.(p, { ...m });
    return true;
  };
  const check = async (engine: Engine, spot: Spot) => {
    if (known.has(KEY(spot.fen))) return false;
    known.add(KEY(spot.fen));
    const found = await puzzleAt(engine, spot.fen, spot.last);
    // One move that takes a piece left for free teaches little, unless that's what you asked for.
    if (spot.source === "new" && theme !== "hanging" && found?.solution.length === 1 && found.themes.includes("hanging")) return false;
    return keep(found, spot);
  };

  await Promise.all(engines.map(async (engine) => {
    while (!done()) {
      const spot = spots.shift();
      if (spot) {
        m.tried++;
        opts.onTry?.(spot.fen, { ...m });
        await check(engine, spot);
        continue;
      }
      if (!seeds.length) return;
      const seed = seeds[Math.floor(random() * seeds.length)];
      const chess = new Chess(seed.fen);
      let last: Spot["last"];
      for (let step = 0; step < 12 && !done() && !chess.isGameOver(); step++) {
        const fen = chess.fen();
        const lines = (await engine.search({ fen, nodes: LOOK / 2, multipv: 4 })).filter((l) => l.pv.length);
        if (!lines.length) break;
        m.tried++;
        opts.onTry?.(fen, { ...m });
        if (step > 0 && onlyMove(lines) && (await check(engine, { fen, last, source: "new", from: seed.from }))) break;
        const chance = lineChance(lines[0]);
        if (chance > 97 || chance < 3) break; // decided: nothing left to learn here
        const legal = chess.moves({ verbose: true });
        const slip = random() < 0.2 ? legal[Math.floor(random() * legal.length)] : null;
        const pick = slip ? slip.from + slip.to + (slip.promotion ?? "") : lines[Math.min(lines.length - 1, Math.floor(random() ** 1.5 * lines.length))].pv[0];
        const played = play(chess, pick);
        if (!played) break;
        last = { to: played.to, captured: played.captured };
      }
    }
  }));
  return out;
}

/** Real positions from your games to grow from: past the first moves, and still a contest. */
export function seedsOf(reviews: Review[]): { fen: string; from: Puzzle["from"] }[] {
  const out: { fen: string; from: Puzzle["from"] }[] = [];
  for (const r of reviews) {
    const chess = new Chess(r.startFen);
    r.moves.forEach((mv, ply) => {
      if (ply >= 10 && r.chances[ply] > 8 && r.chances[ply] < 92) {
        out.push({ fen: chess.fen(), from: { gameId: r.game.id, url: r.game.url, opponent: r.game.opponent.name, move: Math.floor(ply / 2) + 1 } });
      }
      play(chess, mv.uci);
    });
  }
  return out;
}

const DAY = 86_400_000;
/** After an attempt: a puzzle solved at once comes back later each time (1, 3, 7, 21 days); a missed one, in ten minutes. */
export function graded(p: Puzzle, clean: boolean, now = Date.now()): Puzzle {
  const streak = clean ? p.streak + 1 : 0;
  const wait = clean ? [1, 3, 7, 21][Math.min(3, streak - 1)] * DAY : 600_000;
  return { ...p, tries: p.tries + 1, solved: p.solved + (clean ? 1 : 0), streak, due: now + wait };
}
