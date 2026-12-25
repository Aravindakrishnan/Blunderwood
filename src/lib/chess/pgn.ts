import { Chess, type Move } from "chess.js";
import type { Color, LostGame } from "./types.ts";

/**
 * Games you bring yourself: PGN from any site or program, a bare list of moves (1. e4 e5 2. Nf3), or moves as squares
 * (e2e4 e7e5). Read strictly, and when something is wrong, said in words with the move it went wrong at.
 */
export type Result = "won" | "lost" | "drawn" | "unknown";
export type Read = {
  tags: Record<string, string>;
  startFen: string;
  moves: Move[];
  /** Seconds left after each move; empty unless every move has one. */
  clocks: number[];
  score: "1-0" | "0-1" | "1/2-1/2" | "*";
};
export class PgnError extends Error {}

/** The formats to choose from when the PGN doesn't say, as PGN writes them: seconds, and seconds added per move. */
export const FORMATS = [
  ["60", "1 minute (bullet)"], ["120+1", "2 minutes + 1 second (bullet)"], ["180", "3 minutes (blitz)"], ["180+2", "3 minutes + 2 seconds (blitz)"],
  ["300", "5 minutes (blitz)"], ["300+3", "5 minutes + 3 seconds (blitz)"], ["600", "10 minutes (rapid)"], ["900+10", "15 minutes + 10 seconds (rapid)"],
  ["1800", "30 minutes (rapid)"], ["5400+30", "90 minutes + 30 seconds (classical)"], ["-", "No clock, or days per move"],
] as const;

const TAG = /^\s*\[([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\s*\]\s*$/;

/** "…/openings/Four-Knights-Game-Glek-Variation-4...Bc5-5.Bg2" as "Four Knights Game Glek Variation". */
export function openingOf(eco?: string): string {
  const slug = eco?.split("/openings/")[1];
  if (!slug) return "Unnamed opening";
  let name = slug;
  try { name = decodeURIComponent(slug); } catch { /* kept as written */ }
  name = name.replace(/(-?\d+)?\.{1,3}.*$/, "").replace(/-/g, " ").trim();
  return name && name !== "Undefined" ? name : "Unnamed opening";
}

/** One text per game: a new one starts at a tag that comes after moves. */
export function splitGames(text: string): string[] {
  const out: string[][] = [[]];
  let moved = false;
  for (const line of text.replace(/^\uFEFF/, "").split(/\r\n?|\n/)) {
    if (TAG.test(line)) { if (moved) { out.push([]); moved = false; } }
    else if (line.trim()) moved = true;
    out[out.length - 1].push(line);
  }
  return out.map((l) => l.join("\n").trim()).filter(Boolean);
}

/** The moves with everything around them taken away; each keeps the clock written after it. */
function tokens(body: string): { text: string; clock: number | null }[] {
  const out: { text: string; clock: number | null }[] = [];
  let depth = 0;
  const parts = body.replace(/^%.*$/gm, "").matchAll(/\{([^}]*)\}?|;[^\n]*|\(|\)|[^\s{}();]+/g);
  for (const [t, note] of parts) {
    if (t === "(") { depth++; continue; }
    if (t === ")") { depth = Math.max(0, depth - 1); continue; }
    if (depth || t[0] === ";") continue;
    if (t[0] === "{") {
      const c = /\[%clk\s+(\d+):(\d+):([\d.]+)\s*\]/.exec(note ?? "");
      if (c && out.length) out[out.length - 1].clock = Number(c[1]) * 3600 + Number(c[2]) * 60 + Number(c[3]);
      continue;
    }
    if (/^(1-0|0-1|1\/2-1\/2|½-½|\*)$/.test(t)) { out.push({ text: t, clock: null }); continue; }
    const text = t.replace(/^\d+\.+/, "").replace(/^\.+/, "").replace(/[!?]+$/, "");
    if (!text || /^\d+$/.test(text) || text[0] === "$" || text === "e.p.") continue;
    out.push({ text: text.replace(/^0-0-0/, "O-O-O").replace(/^0-0/, "O-O"), clock: null });
  }
  return out;
}

export function readGame(text: string): Read {
  const plain = text.trim();
  if (!plain) throw new PgnError("Paste a game first.");
  if (/^https?:\/\/\S+$/.test(plain)) throw new PgnError("That is a link to a game. Open it, choose Share, copy the PGN, and paste that here.");
  if (/^([pnbrqkPNBRQK1-8]+\/){7}[pnbrqkPNBRQK1-8]+(\s|$)/.test(plain)) throw new PgnError("That is one position (a FEN), not a game. Blunderwood needs the moves.");
  const tags: Record<string, string> = {};
  const body = plain.split(/\r\n?|\n/).filter((l) => { const m = TAG.exec(l); if (m) tags[m[1]] = m[2].replace(/\\(.)/g, "$1"); return !m; }).join("\n");
  if (tags.Variant && !/^(standard|chess|from position)$/i.test(tags.Variant)) throw new PgnError(`This game is ${tags.Variant}. Blunderwood only knows standard chess.`);

  let chess: Chess;
  try { chess = tags.FEN ? new Chess(tags.FEN) : new Chess(); } catch { throw new PgnError("The starting position in this PGN can't be read."); }
  if (chess.turn() === "b") throw new PgnError("This game starts in the middle, with Black to move. Blunderwood needs one where White moves first.");
  const startFen = chess.fen();
  const moves: Move[] = [], clocks: (number | null)[] = [];
  let score = tags.Result as Read["score"];
  for (const t of tokens(body)) {
    if (/^(1-0|0-1|1\/2-1\/2|½-½|\*)$/.test(t.text)) { score = t.text === "½-½" ? "1/2-1/2" : t.text as Read["score"]; break; }
    let m: Move | null = null;
    const u = /^([a-h][1-8])[-x]?([a-h][1-8])=?([qrbnQRBN])?$/.exec(t.text);
    try { m = chess.move(u ? { from: u[1], to: u[2], promotion: u[3]?.toLowerCase() } : t.text); } catch { /* said below */ }
    if (!m) {
      const n = Math.floor(moves.length / 2) + 1, who = moves.length % 2 ? "Black" : "White";
      if (!moves.length) throw new PgnError("No chess moves found. A game looks like this: 1. e4 e5 2. Nf3 Nc6");
      throw new PgnError(`Move ${n} for ${who}, "${t.text.slice(0, 12)}", isn't possible in this game. Check that the whole PGN was copied.`);
    }
    moves.push(m);
    clocks.push(t.clock);
    if (moves.length > 600) throw new PgnError("This game is too long.");
  }
  if (moves.length < 2) throw new PgnError("No chess moves found. A game looks like this: 1. e4 e5 2. Nf3 Nc6");
  if (chess.isCheckmate()) score = chess.turn() === "w" ? "0-1" : "1-0";
  else if (chess.isStalemate()) score = "1/2-1/2";
  if (!["1-0", "0-1", "1/2-1/2"].includes(score)) score = "*";
  return { tags, startFen, moves, clocks: clocks.every((c) => c !== null) ? clocks as number[] : [], score };
}

const known = (s?: string) => (s && !/^[?\s-]*$/.test(s) ? s.trim() : "");
export const nameOf = (g: Read, c: Color) => known(c === "w" ? g.tags.White : g.tags.Black).slice(0, 60);
export function resultFor(score: Read["score"], c: Color): Result {
  return score === "*" ? "unknown" : score === "1/2-1/2" ? "drawn" : (score === "1-0") === (c === "w") ? "won" : "lost";
}

/** Bullet, blitz, rapid, classical or daily, the way chess sites count: the start plus forty moves' extra time. */
export function classOf(tc: string): string {
  const m = /^(\d+)(?:\+(\d+))?$/.exec(tc);
  if (!m) return /^\d+\/\d+$/.test(tc) ? "daily" : "";
  const all = Number(m[1]) + 40 * Number(m[2] ?? 0);
  return all < 180 ? "bullet" : all < 600 ? "blitz" : all < 3600 ? "rapid" : "classical";
}
/** "600+5" as "Rapid, 10 minutes + 5 seconds a move". Empty when it isn't known. */
export function formatWords(tc: string): string {
  const cls = classOf(tc), m = /^(\d+)(?:\+(\d+))?$/.exec(tc);
  if (cls === "daily") return "Daily";
  if (!m) return "";
  const base = Number(m[1]), inc = Number(m[2] ?? 0);
  const time = base >= 60 ? `${Math.round(base / 6) / 10} minute${base === 60 ? "" : "s"}` : `${base} seconds`;
  return `${cls[0].toUpperCase()}${cls.slice(1)}, ${time}${inc ? ` + ${inc} second${inc > 1 ? "s" : ""} a move` : ""}`;
}

function endOf(g: Read): string {
  if (g.moves.at(-1)!.san.endsWith("#")) return "checkmated";
  const t = (g.tags.Termination ?? "").toLowerCase();
  return /\btime\b|timeout|forfeit/.test(t) ? "timeout" : /resign/.test(t) ? "resigned" : /abandon/.test(t) ? "abandoned" : "lose";
}
function dateOf(tags: Record<string, string>): number {
  const d = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(tags.UTCDate ?? tags.Date ?? "");
  const t = /^(\d{2}):(\d{2}):(\d{2})/.exec(tags.UTCTime ?? "");
  return d ? Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t?.[1] ?? 12), Number(t?.[2] ?? 0), Number(t?.[3] ?? 0)) : 0;
}
function linkOf(tags: Record<string, string>): string {
  for (const s of [tags.Link, tags.Site]) {
    try { const u = new URL(s ?? ""); if (u.protocol === "https:") return u.href; } catch { /* not a link */ }
  }
  return "";
}
const hash = (s: string) => { let h = 0x811c9dc5; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h.toString(36); };
const clk = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** The game as the review takes it, seen from `color`. `format` replaces the time control written in the PGN. */
export function toGame(g: Read, color: Color, format?: string): LostGame {
  const other: Color = color === "w" ? "b" : "w";
  const rating = (c: Color) => { const n = Number(c === "w" ? g.tags.WhiteElo : g.tags.BlackElo); return n > 0 && n <= 4000 ? Math.round(n) : 0; };
  const moves = g.moves.map((m, i) => `${i % 2 ? "" : `${i / 2 + 1}. `}${m.san}${g.clocks.length ? ` {[%clk ${clk(g.clocks[i])}]}` : ""}`).join(" ");
  const setup = g.startFen === new Chess().fen() ? "" : `[SetUp "1"]\n[FEN "${g.startFen}"]\n\n`;
  const timeControl = format ?? (known(g.tags.TimeControl) || "-");
  return {
    id: `own-${hash(`${color}|${g.startFen}|${g.moves.map((m) => m.lan).join(" ")}|${nameOf(g, "w")}|${nameOf(g, "b")}|${g.tags.UTCDate ?? g.tags.Date ?? ""}|${g.tags.UTCTime ?? ""}`)}`,
    url: linkOf(g.tags), pgn: `${setup}${moves} ${g.score}`, color,
    me: { name: nameOf(g, color) || "You", rating: rating(color) },
    opponent: { name: nameOf(g, other) || "your opponent", rating: rating(other) },
    how: endOf(g), result: resultFor(g.score, color), timeClass: classOf(timeControl), timeControl, endedAt: dateOf(g.tags),
    opening: known(g.tags.Opening).slice(0, 120) || (g.tags.ECOUrl ? openingOf(g.tags.ECOUrl) : ""),
  };
}
