import { Chess, type Move } from "chess.js";
import { lineChance, winChance, type Engine, type Line } from "./engine.ts";
import { phaseOf, swing, toSan } from "./position.ts";
import type { Grade, Kind, LostGame, Mistake, Review } from "./types.ts";

/** How long the engine looks: a quick pass over every position, then longer where something went wrong. */
const QUICK = 60_000;
const DEEP = 350_000;

const seconds = (h: string, m: string, s: string) => Number(h) * 3600 + Number(m) * 60 + Number(s);

/** Seconds left after each move, from the clock notes chess.com writes into the PGN. */
export function clocksOf(pgn: string): number[] {
  return [...pgn.matchAll(/\[%clk (\d+):(\d+):([\d.]+)\]/g)].map((m) => seconds(m[1], m[2], m[3]));
}
/** "600+5" as start and increment; null for daily games ("1/86400"). */
export function control(tc: string): { base: number; inc: number } | null {
  const m = /^(\d+)(?:\+(\d+))?$/.exec(tc);
  return m ? { base: Number(m[1]), inc: Number(m[2] ?? 0) } : null;
}

export function movesOf(pgn: string): Move[] {
  const chess = new Chess();
  chess.loadPgn(pgn);
  return chess.history({ verbose: true });
}

const gradeOf = (drop: number): Grade => (drop >= 30 ? "blunder" : drop >= 20 ? "mistake" : "inaccuracy");

/**
 * What kind of mistake it was, read from the engine's lines: what the better move would have won, and what the move
 * played let them win.
 */
export function kindOf(move: Move, best: Line, punish: Line | undefined, ply: number): Kind {
  const me = move.color;
  // `punish` is from their side: a mate for them is above zero.
  if (punish?.mate != null && punish.mate > 0 && !(best.mate !== null && best.mate < 0)) return "allowed_mate";
  if (best.mate !== null && best.mate > 0 && best.mate <= 5 && !(punish?.mate != null && punish.mate <= 0)) return "missed_mate";
  const played = swing(move.before, [move.from + move.to + (move.promotion ?? ""), ...(punish?.pv ?? [])], me);
  const better = swing(move.before, best.pv, me);
  if (played <= -2 && better - played >= 2) {
    if (move.captured) return "bad_trade";
    const reply = punish?.pv[0];
    return reply && new Chess(move.after).get(reply.slice(2, 4) as Move["to"]) ? "hung" : "missed_threat";
  }
  if (better >= 2 && better - played >= 2) return "missed_tactic";
  const phase = phaseOf(move.before, ply);
  return phase === "opening" ? "opening" : phase === "endgame" ? "endgame" : "position";
}

/** The score of a finished position, or null when there's still a game to look at. From the side to move. */
function finished(fen: string): number | null {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) return 0;
  return chess.isStalemate() || chess.isInsufficientMaterial() ? 50 : null;
}

/**
 * The move that lost the game: the biggest drop, from a game you could still save, that you never came back from. A
 * blunder the opponent let you off for isn't it.
 */
export function turningPoint(mistakes: Pick<Mistake, "ply" | "winBefore" | "winAfter">[], chances: number[]): number | null {
  let turning: number | null = null;
  mistakes.forEach((m, i) => {
    if (m.winBefore < 35 || Math.max(0, ...chances.slice(m.ply + 1)) >= 45) return;
    const best = turning === null ? null : mistakes[turning];
    if (!best || m.winBefore - m.winAfter > best.winBefore - best.winAfter) turning = i;
  });
  return turning;
}

export async function reviewGame(game: LostGame, engine: Engine, onStep?: (done: number, total: number, fen: string) => void): Promise<Review> {
  const moves = movesOf(game.pgn);
  const clocks = clocksOf(game.pgn);
  const timed = control(game.timeControl);
  const { pgn: _pgn, ...info } = game;
  void _pgn;
  const startFen = moves[0]?.before ?? new Chess().fen();
  const fens = [startFen, ...moves.map((m) => m.after)];

  const chances: number[] = [];
  for (let i = 0; i < fens.length; i++) {
    const end = finished(fens[i]);
    const toMove = fens[i].split(" ")[1];
    const theirs = end ?? lineChance((await engine.search({ fen: fens[i], nodes: QUICK }))[0] ?? { cp: 0, mate: null, pv: [], depth: 0 });
    chances.push(toMove === game.color ? theirs : 100 - theirs);
    onStep?.(i + 1, fens.length, fens[i]);
  }

  const mistakes: Mistake[] = [];
  for (let ply = 0; ply < moves.length; ply++) {
    const move = moves[ply];
    if (move.color !== game.color || chances[ply] - chances[ply + 1] < 8) continue;
    const [best] = await engine.search({ fen: move.before, nodes: DEEP });
    const uci = move.from + move.to + (move.promotion ?? "");
    if (!best?.pv.length || best.pv[0] === uci) continue;
    const end = finished(move.after);
    const punish = end === null ? (await engine.search({ fen: move.after, nodes: DEEP }))[0] : undefined;
    const before = lineChance(best);
    const after = 100 - (end ?? (punish ? lineChance(punish) : 50));
    // The longer look has the last word, in the graph too.
    chances[ply] = before;
    chances[ply + 1] = after;
    const drop = before - after;
    if (drop < 10) continue;
    const clock = timed ? clocks[ply] ?? null : null;
    const earlier = ply >= 2 ? clocks[ply - 2] : timed?.base;
    const spent = timed && clock !== null && earlier !== undefined ? Math.max(0, Math.round((earlier + timed.inc - clock) * 10) / 10) : null;
    const lowTime = timed !== null && clock !== null && clock < Math.max(10, timed.base * 0.1);
    mistakes.push({
      ply, fen: move.before, fenAfter: move.after, san: move.san, uci,
      bestSan: toSan(move.before, best.pv, 1)[0], bestUci: best.pv[0],
      bestLine: toSan(move.before, best.pv, 7), punishLine: punish ? toSan(move.after, punish.pv, 6) : [],
      winBefore: Math.round(before), winAfter: Math.round(after),
      grade: gradeOf(drop), kind: kindOf(move, best, punish, ply), phase: phaseOf(move.before, ply),
      clock, spent, lowTime,
      rushed: !lowTime && timed !== null && spent !== null && spent <= Math.min(5, Math.max(1.5, timed.base / 120)),
    });
  }

  const turning = turningPoint(mistakes, chances);

  return {
    game: info,
    moves: moves.map((m, i) => ({ san: m.san, uci: m.from + m.to + (m.promotion ?? ""), clock: timed ? clocks[i] ?? null : null })),
    startFen,
    chances: chances.map((c) => Math.round(c * 10) / 10),
    mistakes,
    turning,
    peak: Math.round(Math.max(winChance(0), ...chances.slice(16))),
  };
}

