import { openingOf } from "./pgn.ts";
import type { Color, LostGame } from "./types.ts";

/**
 * chess.com's public API: finished games of any player, no sign-in. Read one month at a time, newest first, one
 * request after another, the way chess.com asks. Only the player's name is sent, straight from your browser.
 * https://www.chess.com/news/view/published-data-api
 */
const API = "https://api.chess.com/pub/player";
/** How far back to look for losses, so a quick look never turns into reading ten years of games. */
const MONTHS = 24;
export const NAME = /^[A-Za-z0-9_-]{2,30}$/;
export const CLASSES = ["all", "bullet", "blitz", "rapid", "daily"] as const;
export type TimeClass = (typeof CLASSES)[number];

const LOST = new Set(["checkmated", "resigned", "timeout", "abandoned", "lose"]);
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

type Side = { username: string; rating: number; result: string };
type Raw = { url: string; pgn?: string; rules: string; time_class: string; time_control: string; end_time: number; uuid?: string; eco?: string; initial_setup?: string; white: Side; black: Side };

export type Fetched = { player: string; losses: LostGame[]; scanned: { games: number; won: number; lost: number; drawn: number; months: number }; more: boolean };

export class ChessComError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function get<T>(url: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<T> {
  let res: Response;
  try {
    res = await fetcher(url, { signal });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ChessComError("chess.com can't be reached. Check your internet connection.", 502);
  }
  if (res.status === 404 || res.status === 410) throw new ChessComError("There's no chess.com player with that name.", 404);
  if (res.status === 429) throw new ChessComError("chess.com asked us to slow down. Try again in a minute.", 429);
  if (!res.ok) throw new ChessComError(`chess.com had a problem (${res.status}). Try again in a minute.`, 502);
  return (await res.json()) as T;
}

export function lossOf(g: Raw, player: string): LostGame | null {
  const me = player.toLowerCase();
  const color: Color = g.white.username.toLowerCase() === me ? "w" : "b";
  const mine = color === "w" ? g.white : g.black;
  const them = color === "w" ? g.black : g.white;
  if (!LOST.has(mine.result) || !g.pgn) return null;
  return {
    id: g.uuid ?? g.url.split("/").pop() ?? String(g.end_time), url: g.url, pgn: g.pgn, color,
    me: { name: mine.username, rating: mine.rating }, opponent: { name: them.username, rating: them.rating },
    how: mine.result, timeClass: g.time_class, timeControl: g.time_control, endedAt: g.end_time * 1000, opening: openingOf(g.eco),
  };
}

export async function lastLosses(player: string, wanted: number, cls: TimeClass, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<Fetched> {
  const { archives } = await get<{ archives: string[] }>(`${API}/${encodeURIComponent(player.toLowerCase())}/games/archives`, signal, fetcher);
  const months = archives.filter((u) => u.startsWith(`${API}/`)).reverse();
  const out: Fetched = { player, losses: [], scanned: { games: 0, won: 0, lost: 0, drawn: 0, months: 0 }, more: false };
  for (const url of months.slice(0, MONTHS)) {
    const { games } = await get<{ games: Raw[] }>(url, signal, fetcher);
    out.scanned.months++;
    for (const g of games.sort((a, b) => b.end_time - a.end_time)) {
      // Standard chess from the usual start; variants have other rules.
      if (g.rules !== "chess" || (g.initial_setup && g.initial_setup !== START) || (cls !== "all" && g.time_class !== cls)) continue;
      const mine = g.white.username.toLowerCase() === player.toLowerCase() ? g.white : g.black;
      out.player = mine.username;
      out.scanned.games++;
      if (mine.result === "win") out.scanned.won++;
      else if (LOST.has(mine.result)) out.scanned.lost++;
      else out.scanned.drawn++;
      const loss = lossOf(g, player);
      if (loss) out.losses.push(loss);
      if (out.losses.length >= wanted) return { ...out, more: true };
    }
  }
  out.more = months.length > MONTHS;
  return out;
}
