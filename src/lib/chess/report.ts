import { Chess } from "chess.js";
import type { Color, PieceSymbol } from "chess.js";
import { PIECE, VALUE, play, points } from "./position.ts";
import { KINDS, type Kind, type LostGame, type Mistake, type Phase, type Review } from "./types.ts";

export type Habit = {
  kind: Kind;
  count: number;
  games: number;
  /** How many of the games it decided: it was the turning point. */
  decided: number;
  /** Winning chances given away by it, added up. */
  cost: number;
  /** Where to see it: the ones that decided a game first, then the costliest. */
  examples: { review: number; mistake: number }[];
};
export type Report = {
  losses: number;
  habits: Habit[];
  phases: Record<Phase, number>;
  how: { how: string; count: number }[];
  openings: { name: string; count: number; color: "w" | "b" }[];
  /** Losses where you were clearly winning after the opening. */
  thrown: number;
  rushed: number;
  lowTime: number;
  timed: number;
  mistakes: number;
  blunders: number;
};

export const HOW: Record<string, string> = {
  checkmated: "Checkmate", resigned: "Resigned", timeout: "Ran out of time", abandoned: "Left the game", lose: "Lost",
};

/** How the game ended, said to you. */
export const ENDED: Record<string, string> = {
  checkmated: "were checkmated", resigned: "gave up", timeout: "ran out of time", abandoned: "left the game", lose: "lost",
};

const BEAT: Record<string, string> = { checkmated: "won by checkmate", resigned: "won, because they gave up", timeout: "won on time", abandoned: "won, because they left" };
/** How a game ended for you, to go after "You played White": " and drew". */
export function endedFor(g: Pick<LostGame, "how"> & { result?: LostGame["result"] }): string {
  return g.result === "unknown" ? "" : ` and ${g.result === "drawn" ? "drew" : g.result === "won" ? BEAT[g.how] ?? "won" : ENDED[g.how] ?? "lost"}`;
}
/** The mistake to look at first: the one that lost the game, or else the biggest. */
export function keyMistake(r: Pick<Review, "mistakes" | "turning">): Mistake | null {
  if (r.turning !== null) return r.mistakes[r.turning];
  return r.mistakes.reduce<Mistake | null>((a, m) => (!a || m.winBefore - m.winAfter > a.winBefore - a.winAfter ? m : a), null);
}

/** A chance of winning in everyday words. */
export function standing(chance: number): string {
  return chance >= 90 ? "almost won" : chance >= 70 ? "winning" : chance >= 58 ? "a little ahead" : chance >= 42 ? "about even"
    : chance >= 25 ? "a little behind" : chance >= 10 ? "losing" : "almost lost";
}
export function change(before: number, after: number): string {
  const a = standing(before), b = standing(after);
  return a === b ? `You were ${a}, and this made it worse.` : `You went from ${a} to ${b}.`;
}

/** How strong the opponent was, without rating numbers to compare. */
export function rival(gap: number): string {
  const d = Math.abs(gap);
  return d < 75 ? "about as strong as you" : `${d < 250 ? "a bit" : "much"} ${gap > 0 ? "stronger" : "weaker"} than you`;
}

/** "Sicilian Defense Najdorf Variation" as its family, "Sicilian Defense", so games group. */
export function family(name: string): string {
  return /^(.*?\b(?:Defense|Defence|Game|Opening|Gambit|Attack|System|Countergambit)\b)/.exec(name)?.[1] ?? name;
}

const tally = <T extends string>(list: T[]) => {
  const n = new Map<T, number>();
  for (const x of list) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]);
};

/** Only from what the engine found. Small slips in games already lost never get this far, so they don't count here. */
export function reportOf(reviews: Review[]): Report {
  const by = new Map<Kind, Habit>();
  const phases: Report["phases"] = { opening: 0, middlegame: 0, endgame: 0 };
  let rushed = 0, lowTime = 0, timed = 0, mistakes = 0, blunders = 0;
  reviews.forEach((r, review) => {
    const seen = new Set<Kind>();
    r.mistakes.forEach((m, mistake) => {
      mistakes++;
      if (m.grade === "blunder") blunders++;
      phases[m.phase]++;
      if (m.spent !== null) timed++;
      if (m.rushed) rushed++;
      if (m.lowTime) lowTime++;
      const h = by.get(m.kind) ?? { kind: m.kind, count: 0, games: 0, decided: 0, cost: 0, examples: [] };
      h.count++;
      h.cost += m.winBefore - m.winAfter;
      if (r.turning === mistake) h.decided++;
      if (!seen.has(m.kind)) h.games++;
      seen.add(m.kind);
      h.examples.push({ review, mistake });
      by.set(m.kind, h);
    });
  });
  const cost = (e: { review: number; mistake: number }) => { const m = reviews[e.review].mistakes[e.mistake]; return m.winBefore - m.winAfter; };
  // What decided games comes first: many small slips add up, but they aren't why you lost.
  const habits = [...by.values()].sort((a, b) => b.decided - a.decided || b.cost - a.cost);
  const decisive = (e: { review: number; mistake: number }) => Number(reviews[e.review].turning === e.mistake);
  for (const h of habits) h.examples.sort((a, b) => decisive(b) - decisive(a) || cost(b) - cost(a));
  return {
    losses: reviews.length, habits, phases, rushed, lowTime, timed, mistakes, blunders,
    how: tally(reviews.map((r) => r.game.how)).map(([how, count]) => ({ how, count })),
    openings: tally(reviews.map((r) => `${r.game.color}${family(r.game.opening)}`)).map(([k, count]) => ({ name: k.slice(1), color: k[0] as "w" | "b", count })),
    thrown: reviews.filter((r) => r.peak >= 75).length,
  };
}

/** The report's opening line, in plain words. */
export function headline(r: Report): string {
  if (!r.losses) return "No losses to look at yet";
  return r.habits[0] ? KINDS[r.habits[0].kind].habit : "No single move lost these games";
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** What a line costs `color` once it has settled: the biggest piece lost, and the biggest won back. Null when it's nearly even. */
function costs(fen: string, sans: string[], color: Color): { lost: PieceSymbol; got: PieceSymbol | null } | null {
  if (points(fen, sans, color) > -2) return null;
  const board = new Chess(fen);
  let lost: PieceSymbol | null = null, got: PieceSymbol | null = null;
  for (const san of sans) {
    let mv;
    try { mv = board.move(san); } catch { break; }
    if (!mv.captured) continue;
    if (mv.color === color) { if (!got || VALUE[mv.captured] > VALUE[got]) got = mv.captured; }
    else if (!lost || VALUE[mv.captured] > VALUE[lost]) lost = mv.captured;
  }
  return lost && VALUE[lost] > (got ? VALUE[got] : 0) ? { lost, got } : null;
}

/** One mistake told without chess notation: what you did, what it led to, and what was better. Only from the engine's lines. */
export function story(m: Pick<Mistake, "kind" | "fen" | "uci" | "fenAfter" | "punishLine" | "bestUci" | "bestLine">): { you: string; then: string; better: string } {
  const board = new Chess(m.fen), mine = play(board, m.uci);
  if (!mine) return { you: "", then: "", better: "" };
  const you = mine.isKingsideCastle() || mine.isQueensideCastle() ? "You castled"
    : mine.captured ? `You took the ${PIECE[mine.captured]} on ${mine.to} with your ${PIECE[mine.piece]}` : `You moved your ${PIECE[mine.piece]} to ${mine.to}`;

  const mates = (line: string[]) => (line.at(-1)?.endsWith("#") ? Math.ceil(line.length / 2) : 0);
  const inMoves = (n: number) => (n === 1 ? "at once" : `in ${n} moves`);
  let then = "";
  const lost = mates(m.punishLine);
  if (lost) then = `Your opponent can now checkmate you ${inMoves(lost)}`;
  else if (m.punishLine[0]) {
    try {
      const reply = new Chess(m.fenAfter).move(m.punishLine[0]);
      const cost = costs(m.fen, [mine.san, ...m.punishLine], mine.color);
      if (cost && VALUE[cost.lost] > (reply.captured ? VALUE[reply.captured] : 0)) then = cost.lost === "p" ? "A few moves later you lose pawns" : `A few moves later you lose your ${PIECE[cost.lost]}${cost.got ? " for less than it is worth" : ""}`;
      else if (reply.captured) then = `Your opponent can then take your ${PIECE[reply.captured]} on ${reply.to}`;
    } catch { /* An odd line says nothing. */ }
  }

  // Nothing to win or lose right away: say in general what this kind of mistake does.
  if (!then) then = KINDS[m.kind].what.replace(/\.$/, "");

  const best = play(new Chess(m.fen), m.bestUci), won = mates(m.bestLine);
  let better = "";
  if (best) {
    better = best.isKingsideCastle() || best.isQueensideCastle() ? "castle"
      : best.captured ? `take the ${PIECE[best.captured]} on ${best.to} with your ${PIECE[best.piece]}` : `move your ${PIECE[best.piece]} from ${best.from} to ${best.to}`;
    if (won) better += `, with checkmate ${inMoves(won)}`;
  }
  return { you: `${you}.`, then: then && `${then}.`, better: better && `${cap(better)}.` };
}
