import assert from "node:assert/strict";
import { test } from "node:test";
import { Chess } from "chess.js";
import { classOf, formatWords, nameOf, readGame, resultFor, splitGames, toGame } from "../src/lib/chess/pgn.ts";
import { moveBetween } from "../src/lib/chess/position.ts";
import { endedFor, keyMistake } from "../src/lib/chess/report.ts";
import { clocksOf, movesOf, reviewGame } from "../src/lib/chess/review.ts";
import { cueOf, render, type Cue } from "../src/lib/chess/sound.ts";
import { nodeEngine } from "./node-engine.ts";

const LICHESS = `[Event "Rated Blitz game"]
[Site "https://lichess.org/abcd1234"]
[White "Ann"]
[Black "Ben \\"B\\""]
[Result "1-0"]
[UTCDate "2026.01.02"]
[UTCTime "10:11:12"]
[WhiteElo "1500"]
[BlackElo "?"]
[TimeControl "180+2"]
[Termination "Normal"]
[Opening "Italian Game: Scotch Gambit"]

1. e4 { [%eval 0.2] [%clk 0:03:00] } 1... e5 $1 { [%clk 0:03:00] } (1... c5 { [%clk 9:09:09] } 2. Nf3 (2. c3) 2... d6) 2. Bc4 { [%clk 0:02:59] } 2... Nc6 { [%clk 0:02:58] }
3. Qh5?! { [%clk 0:02:50] [%x a] } 3... Nf6?? { [%clk 0:02:55] } 4. Qxf7# { [%clk 0:02:48] } 1-0`;

test("reads a PGN with clocks, notes and side lines", () => {
  const r = readGame(LICHESS);
  assert.equal(r.moves.map((m) => m.san).join(" "), "e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#");
  assert.deepEqual(r.clocks, [180, 180, 179, 178, 170, 175, 168]);
  const g = toGame(r, "b");
  assert.deepEqual([g.me, g.opponent], [{ name: 'Ben "B"', rating: 0 }, { name: "Ann", rating: 1500 }]);
  assert.deepEqual([g.result, g.how, g.timeClass, g.opening, g.url], ["lost", "checkmated", "blitz", "Italian Game: Scotch Gambit", "https://lichess.org/abcd1234"]);
  assert.equal(new Date(g.endedAt).toISOString(), "2026-01-02T10:11:12.000Z");
  // What the review reads back is the same game.
  assert.equal(movesOf(g.pgn).length, 7);
  assert.deepEqual(clocksOf(g.pgn), r.clocks);
  assert.equal(toGame(r, "b").id, g.id);
  assert.notEqual(toGame(r, "w").id, g.id);
});

test("reads bare moves, squares, old castling and several games", () => {
  const san = (t: string) => readGame(t).moves.map((m) => m.san).join(" ");
  assert.equal(san("e4 e5 Nf3 Nc6 Bc4 Bc5 0-0 Nf6"), "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6");
  assert.equal(san("1.e4 e5 2.Nf3 Nc6 1/2-1/2"), "e4 e5 Nf3 Nc6");
  assert.equal(san("e2e4 e7e5 g1f3"), "e4 e5 Nf3");
  assert.equal(readGame("1. f3 e5 2. g4 Qh4").score, "0-1", "checkmate decides, whatever is written");
  const two = splitGames(`\uFEFF${LICHESS}\r\n\r\n[White "C"]\r\n[Black "D"]\r\n\r\n1. d4 d5 *\r\n`);
  assert.equal(two.length, 2);
  assert.equal(nameOf(readGame(two[1]), "w"), "C");
  const late = readGame('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4 Ke7 2. e5 *');
  assert.equal(movesOf(toGame(late, "w").pgn).length, 3);
});

test("says what is wrong with a game it can't read", () => {
  const no = (t: string, re: RegExp) => assert.throws(() => readGame(t), re);
  no("", /Paste a game/);
  no("https://www.chess.com/game/live/1", /link/);
  no("hello there", /No chess moves/);
  no("1. e4 e5 2. Ke4 d6", /Move 2 for White, "Ke4"/);
  no("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", /position/);
  no('[Variant "Chess960"]\n\n1. e4 e5', /Chess960/);
  assert.equal(toGame(readGame('[Site "javascript:alert(1)"]\n[Link "http://x.test"]\n\n1. e4 e5'), "w").url, "");
});

test("format and result in words", () => {
  assert.deepEqual(["60", "180+2", "600", "5400+30", "1/86400", "-"].map(classOf), ["bullet", "blitz", "rapid", "classical", "daily", ""]);
  assert.equal(formatWords("600+5"), "Rapid, 10 minutes + 5 seconds a move");
  assert.equal(formatWords("-"), "");
  assert.deepEqual([resultFor("1-0", "b"), resultFor("*", "w"), resultFor("1/2-1/2", "w")], ["lost", "unknown", "drawn"]);
  assert.equal(endedFor({ how: "timeout", result: "won" }), " and won on time");
  assert.equal(endedFor({ how: "resigned" }), " and gave up");
  assert.equal(toGame(readGame("1. e4 e5"), "w", "300").timeClass, "blitz");
});

test("reviews a game you won, and finds the mistake in it", async () => {
  const engine = nodeEngine();
  try {
    // White hangs the queen on move 4 and wins anyway.
    const g = toGame(readGame("1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. Qg4 Bxg4 1-0"), "w", "600");
    const r = await reviewGame(g, engine);
    assert.equal(r.game.result, "won");
    assert.equal(keyMistake(r)?.san, "Qg4");
  } finally { engine.close(); }
});

test("every sound is short, clean and different", () => {
  const m = (fen: string, san: string) => cueOf(new Chess(fen).move(san));
  assert.deepEqual(m("4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1", "O-O"), { cue: "castle", over: null });
  assert.deepEqual(m("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", "exd5"), { cue: "capture", over: null });
  assert.deepEqual(m("4k3/8/8/8/8/8/8/R3K3 w - - 0 1", "Ra8+"), { cue: "move", over: "check" });
  const heard = new Set<string>();
  const cues: Cue[] = ["pick", "move", "capture", "castle", "promote", "back", "right", "wrong"];
  for (const cue of cues) for (const over of [null, "check", "mate"] as const) for (const p of ["p", "q"] as const) {
    const s = render(cue, p, over);
    const top = s.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    assert.ok(s.every(Number.isFinite) && top > 0.1 && top < 0.95, `${cue} ${over} ${p}: ${top}`);
    assert.ok(Math.abs(s.at(-1)!) < 0.001 && s.length < 44_100 * 1.2);
    if (!over) heard.add(`${cue}:${s.slice(200, 5000).map((v) => Math.round(v * 50)).join()}`);
  }
  assert.ok(heard.size >= 12);
  // A key click, not a bell: nearly all of a move's sound is over in a twentieth of a second.
  const loud = (a: Float32Array) => a.reduce((n, v) => n + v * v, 0);
  for (const p of ["p", "n", "b", "r", "q", "k"] as const) { const s = render("move", p); assert.ok(loud(s.slice(0, 2205)) / loud(s) > 0.97, p); }
});

test("finds the move between two positions", () => {
  const c = new Chess(), a = c.fen();
  c.move("e4");
  assert.equal(moveBetween(a, c.fen())?.san, "e4");
  assert.equal(moveBetween(c.fen(), a), null);
  c.move("e5"); c.move("Nf3");
  assert.equal(moveBetween(a, c.fen()), null);
});
