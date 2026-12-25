import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";
import type { Color, Phase } from "./types.ts";

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const PIECE: Record<PieceSymbol, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
export const other = (c: Color): Color => (c === "w" ? "b" : "w");

export function play(chess: Chess, uci: string): Move | null {
  try {
    return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return null;
  }
}

/** The moves of a UCI line as they're written (Nf3), as far as they're legal. */
export function toSan(fen: string, line: string[], most = 8): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of line.slice(0, most)) {
    const m = play(chess, uci);
    if (!m) break;
    out.push(m.san);
  }
  return out;
}

/** Points of material `color` is ahead by. */
export function balance(chess: Chess, color: Color): number {
  let sum = 0;
  for (const row of chess.board()) for (const p of row) if (p) sum += p.color === color ? VALUE[p.type] : -VALUE[p.type];
  return sum;
}

/** What a line wins or loses for `color`, read at its last quiet moment, so half a trade never counts. */
export function swing(fen: string, line: string[], color: Color, most = 10): number {
  const chess = new Chess(fen);
  const start = balance(chess, color);
  let settled = 0;
  const moves = line.slice(0, most);
  for (let i = 0; i < moves.length; i++) {
    const m = play(chess, moves[i]);
    if (!m) break;
    const next = moves[i + 1];
    const loud = next && chess.get(next.slice(2, 4) as Square);
    if (!loud && !(i === moves.length - 1 && m.captured && chess.attackers(m.to, other(m.color)).length)) settled = balance(chess, color) - start;
  }
  return settled;
}

/** Points a written line (from `fen`) wins or loses for `color`. */
export function points(fen: string, sans: string[], color: Color): number {
  const chess = new Chess(fen);
  const line: string[] = [];
  for (const san of sans) {
    try {
      const m = chess.move(san);
      line.push(m.from + m.to + (m.promotion ?? ""));
    } catch {
      break;
    }
  }
  return swing(fen, line, color);
}

/** Opening for the first 10 moves each while most pieces are on; endgame once few are left. */
export function phaseOf(fen: string, ply: number): Phase {
  const heavy = [...fen.split(" ")[0]].reduce((n, c) => n + ("nbrqNBRQ".includes(c) ? VALUE[c.toLowerCase() as PieceSymbol] : 0), 0);
  if (heavy <= 26) return "endgame";
  return ply < 20 ? "opening" : "middlegame";
}

/** A move in words: "knight takes pawn on e5, check". */
export function say(fen: string, uci: string): string {
  const chess = new Chess(fen);
  const m = play(chess, uci);
  if (!m) return "";
  if (m.isKingsideCastle() || m.isQueensideCastle()) return "castles";
  const base = m.captured ? `${PIECE[m.piece]} takes ${PIECE[m.captured]} on ${m.to}` : `${PIECE[m.piece]} to ${m.to}`;
  return `${base}${m.promotion ? `, becoming a ${PIECE[m.promotion]}` : ""}${chess.isCheckmate() ? ", checkmate" : chess.isCheck() ? ", check" : ""}`;
}

/** The same for a written line (Nf3, exd5…), move by move. */
export function sayLine(fen: string, sans: string[]): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const san of sans) {
    try {
      const before = chess.fen();
      const m = chess.move(san);
      out.push(say(before, m.from + m.to + (m.promotion ?? "")));
    } catch {
      break;
    }
  }
  return out;
}

/** The one legal move that turns `before` into `after`, or null. */
export function moveBetween(before: string, after: string): Move | null {
  const men = after.split(" ")[0];
  if (before.split(" ")[1] === after.split(" ")[1]) return null;
  return new Chess(before).moves({ verbose: true }).find((m) => m.after.split(" ")[0] === men) ?? null;
}
