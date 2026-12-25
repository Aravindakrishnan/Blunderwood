import assert from "node:assert/strict";
import { test } from "node:test";
import { openingOf } from "../src/lib/chess/pgn.ts";
import { ChessComError, lastLosses } from "../src/lib/chess/chesscom.ts";

const side = (username: string, result: string) => ({ username, rating: 900, result });
const game = (n: number, mine: string, extra = {}) => ({
  url: `https://www.chess.com/game/live/${n}`, uuid: `u${n}`, pgn: "1. e4 e5 *", rules: "chess", time_class: "rapid", time_control: "600", end_time: n,
  eco: "https://www.chess.com/openings/Italian-Game-Two-Knights-Defense-4.d3", white: side("Me_1", mine), black: side("rival", mine === "win" ? "resigned" : "win"), ...extra,
});
const months: Record<string, unknown[]> = {
  "2026/11": [game(1, "resigned"), game(2, "win"), game(3, "checkmated")],
  "2026/12": [game(4, "agreed"), game(5, "timeout"), game(6, "resigned", { rules: "chess960" }), game(7, "resigned", { time_class: "bullet" })],
};
const seen: string[] = [];
const fake = (async (url: string, init: RequestInit) => {
  seen.push(url);
  assert.equal(init.headers, undefined, "nothing but the name is sent");
  if (url.includes("/nobody/")) return new Response("{}", { status: 404 });
  if (url.endsWith("/archives")) return Response.json({ archives: Object.keys(months).map((m) => `https://api.chess.com/pub/player/me_1/games/${m}`) });
  return Response.json({ games: structuredClone(months[url.split("/games/")[1]]) });
}) as unknown as typeof fetch;

test("the newest losses first, only standard chess", async () => {
  const r = await lastLosses("me_1", 10, "all", undefined, fake);
  assert.deepEqual(r.losses.map((g) => g.id), ["u7", "u5", "u3", "u1"]);
  assert.equal(r.player, "Me_1");
  assert.deepEqual(r.scanned, { games: 6, won: 1, lost: 4, drawn: 1, months: 2 });
  assert.deepEqual([r.losses[0].color, r.losses[0].opponent.name, r.losses[1].how], ["w", "rival", "timeout"]);
});

test("stops as soon as it has enough, and keeps to one speed", async () => {
  seen.length = 0;
  const r = await lastLosses("me_1", 1, "rapid", undefined, fake);
  assert.deepEqual(r.losses.map((g) => g.id), ["u5"]);
  assert.equal(seen.length, 2);
});

test("says so when there's no such player", async () => {
  await assert.rejects(lastLosses("nobody", 5, "all", undefined, fake), (e: ChessComError) => e.status === 404 && /no chess.com player/.test(e.message));
});

test("opening names read like words", () => {
  assert.equal(openingOf("https://www.chess.com/openings/Four-Knights-Game-Glek-Variation-4...Bc5-5.Bg2"), "Four Knights Game Glek Variation");
  assert.equal(openingOf("https://www.chess.com/openings/Kings-Pawn-Opening"), "Kings Pawn Opening");
  assert.equal(openingOf("https://www.chess.com/openings/Owens-Defense...3.d4"), "Owens Defense");
  assert.equal(openingOf(undefined), "Unnamed opening");
});
