import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Chess } from "chess.js";
import { parseInfo, winChance } from "../src/lib/chess/engine.ts";
import { swing } from "../src/lib/chess/position.ts";
import { graded, makePuzzles, puzzleAt } from "../src/lib/chess/puzzles.ts";
import { family, change, headline, reportOf, rival, story } from "../src/lib/chess/report.ts";
import { clocksOf, control, movesOf, reviewGame, turningPoint } from "../src/lib/chess/review.ts";
import type { LostGame } from "../src/lib/chess/types.ts";
import { nodeEngine } from "./node-engine.ts";

const engines = [nodeEngine(), nodeEngine()];
const [engine] = engines;
after(() => engines.forEach((e) => e.close()));

const lost = (moves: string, extra: Partial<LostGame> = {}): LostGame => ({
  id: "g1", url: "https://www.chess.com/game/live/1", pgn: `[Event "Live Chess"]\n[Result "*"]\n\n${moves} *`, color: "b",
  me: { name: "me", rating: 800 }, opponent: { name: "them", rating: 820 }, how: "checkmated", timeClass: "rapid", timeControl: "600",
  endedAt: 1, opening: "Kings Pawn Opening", ...extra,
});

test("reads the engine's lines", () => {
  const i = parseInfo("info depth 12 seldepth 20 multipv 2 score cp -35 upperbound nodes 1 nps 1 time 1 pv e2e4 e7e5")!;
  assert.deepEqual([i.index, i.bound, i.line.cp, i.line.pv], [2, true, -35, ["e2e4", "e7e5"]]);
  assert.equal(parseInfo("info depth 9 score mate -3 pv a1a2")!.line.mate, -3);
  assert.equal(Math.round(winChance(0)), 50);
});

test("clocks and time controls", () => {
  assert.deepEqual(clocksOf("1. e4 {[%clk 0:09:58.9]} 1... e5 {[%clk 1:00:01]}"), [598.9, 3601]);
  assert.deepEqual(control("180+2"), { base: 180, inc: 2 });
  assert.equal(control("1/86400"), null);
  assert.equal(movesOf("1. e4 {[%clk 0:09:58.9]} 1... e5 {[%clk 0:10:00]} *").length, 2);
});

test("the turning point is the drop you never came back from", () => {
  const m = (ply: number, winBefore: number, winAfter: number) => ({ ply, winBefore, winAfter });
  // The bigger blunder was let off: the game was level again before the second one.
  assert.equal(turningPoint([m(2, 80, 25), m(6, 50, 18)], [50, 60, 80, 25, 40, 48, 50, 18, 10]), 1);
  assert.equal(turningPoint([m(0, 20, 3)], [20, 3]), null);
  assert.equal(turningPoint([], [50, 48]), null);
});

test("the habit that decided games comes before many small slips", () => {
  const slip = (ply: number, kind: string, winBefore: number, winAfter: number) => ({ ply, kind, winBefore, winAfter, grade: "mistake", phase: "middlegame", spent: null });
  const small = [2, 4, 6, 8, 10].map((p) => slip(p, "position", 60, 45));
  const r = { game: { how: "resigned", color: "w", opening: "Italian Game" }, mistakes: [...small, slip(20, "hung", 60, 10)], turning: 5, peak: 60 } as unknown as Parameters<typeof reportOf>[0][number];
  const rep = reportOf([r]);
  assert.deepEqual(rep.habits.map((h) => [h.kind, h.decided, h.count]), [["hung", 1, 1], ["position", 0, 5]]);
  assert.match(headline(rep), /leave pieces unprotected/);
});

test("material is read once a trade is over", () => {
  // Queen takes a guarded pawn and is taken: down eight, not up one.
  const fen = "4k3/2p5/3p4/8/8/8/3Q4/4K3 w - - 0 1";
  assert.equal(swing(fen, ["d2d6", "c7d6", "e1e2"], "w"), -8);
  assert.equal(swing(fen, ["d2d6", "c7d6"], "w"), -8);
});

test("scholar's mate: names the move that walked into it", async () => {
  const r = await reviewGame(lost("1. e4 {[%clk 0:09:59]} 1... e5 {[%clk 0:09:59]} 2. Bc4 {[%clk 0:09:55]} 2... Nc6 {[%clk 0:09:55]} 3. Qh5 {[%clk 0:09:50]} 3... Nf6 {[%clk 0:09:54]} 4. Qxf7# {[%clk 0:09:48]}"), engine);
  const m = r.mistakes[r.turning!];
  assert.equal(m.san, "Nf6");
  assert.equal(m.kind, "allowed_mate");
  assert.equal(m.grade, "blunder");
  assert.deepEqual(m.punishLine, ["Qxf7#"]);
  assert.ok(m.rushed && m.spent === 1 && !m.lowTime);
  assert.equal(r.chances.at(-1), 0);
  assert.equal(r.chances.length, r.moves.length + 1);
  const rep = reportOf([r]);
  assert.equal(rep.habits[0].kind, "allowed_mate");
  assert.match(headline(rep), /don't see checkmate coming/);
});

test("a queen left to be taken is called that", async () => {
  const r = await reviewGame(lost("1. e4 e5 2. Nf3 Qf6 3. Nc3 c6 4. d4 d6 5. Bg5 Qg6 6. d5 Qxg5 7. Nxg5 Be7", { how: "resigned" }), engine);
  const m = r.mistakes.find((x) => x.san === "Qxg5")!;
  assert.equal(m.kind, "bad_trade");
  const s = await reviewGame(lost("1. e4 e5 2. Nf3 Qh4 3. Nxh4 d6", { how: "resigned" }), engine);
  assert.equal(s.mistakes.find((x) => x.san === "Qh4")!.kind, "hung");
});

test("puzzles: a mate, a fork, and nothing where nothing is", async () => {
  const mate = (await puzzleAt(engine, "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1"))!;
  assert.deepEqual([mate.solution, mate.mateIn, mate.level], [["d1d8"], 1, 1]);
  assert.ok(mate.themes.includes("mate"));
  const fork = (await puzzleAt(engine, "r3k3/pp3ppp/8/3N4/8/8/PP3PPP/6K1 w - - 0 1"))!;
  assert.equal(fork.solution[0], "d5c7");
  assert.ok(fork.themes.includes("fork"), String(fork.themes));
  assert.equal(await puzzleAt(engine, new Chess().fen()), null);
});

test("makes as many as asked, new ones too, each legal to the end", async () => {
  const r = await reviewGame(lost("1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#", { color: "w" }), engine);
  const made = await makePuzzles({ reviews: [r], engines, wanted: 6, theme: "all", known: [] });
  assert.equal(made.length, 6);
  assert.ok(made.some((p) => p.source === "new"));
  assert.equal(new Set(made.map((p) => p.fen)).size, 6);
  for (const p of made) {
    const c = new Chess(p.fen);
    assert.equal(c.turn(), p.color);
    assert.equal(p.solution.length % 2, 1);
    for (const u of p.solution) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    if (p.mateIn) assert.ok(c.isCheckmate());
  }
  assert.equal((await makePuzzles({ reviews: [r], engines, wanted: 5, theme: "all", known: [], stopped: () => true })).length, 0);
});

test("your own miss comes first", async () => {
  const r = await reviewGame(lost("1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. a3 Nxh5", { color: "w", how: "resigned" }), engine);
  const [p] = await makePuzzles({ reviews: [r], engines, wanted: 1, theme: "all", known: [] });
  assert.deepEqual([p.source, p.solution, p.from.played, p.from.move], ["mine", ["h5f7"], "a3", 4]);
  assert.equal(r.mistakes[0].kind, "missed_mate");
});

test("a solved puzzle comes back later each time, a missed one soon", () => {
  const p = { streak: 0, tries: 0, solved: 0, due: 0 } as Parameters<typeof graded>[0];
  const one = graded(p, true, 0);
  assert.equal(one.due, 86_400_000);
  assert.equal(graded(one, true, 0).due, 3 * 86_400_000);
  assert.equal(graded(one, false, 0).due, 600_000);
  assert.equal(family("Sicilian Defense Najdorf Variation"), "Sicilian Defense");
});

test("a mistake is told in plain words, from the engine's lines only", () => {
  const trade = story({
    kind: "bad_trade",    fen: "rnbqkbnr/ppp2ppp/8/4pQ2/8/8/PPP1PPPP/RNB1KBNR w KQkq - 0 5", fenAfter: "rnQqkbnr/ppp2ppp/8/4p3/8/8/PPP1PPPP/RNB1KBNR b KQkq - 0 5",
    uci: "f5c8", punishLine: ["Qxc8", "Nc3"], bestUci: "f5e5", bestLine: ["Qxe5+", "Be6"],
  });
  assert.deepEqual(trade, { you: "You took the bishop on c8 with your queen.", then: "Your opponent can then take your queen on c8.", better: "Take the pawn on e5 with your queen." });
  const mate = story({
    kind: "allowed_mate",    fen: "3r3k/1R4p1/4Qp1p/p3p3/q7/7P/5PPK/8 w - - 7 39", fenAfter: "3r3k/1R3Qp1/5p1p/p3p3/q7/7P/5PPK/8 b - - 8 39",
    uci: "e6f7", punishLine: ["Qf4+", "g3", "Qxf2+", "Kh1", "Rd1#"], bestUci: "b7g7", bestLine: ["Rxg7", "Kxg7"],
  });
  assert.equal(mate.you, "You moved your queen to f7.");
  assert.equal(mate.then, "Your opponent can now checkmate you in 3 moves.");
});

test("chances and opponents are said in everyday words", () => {
  assert.equal(change(50, 3), "You went from about even to almost lost.");
  assert.equal(change(41, 29), "You were a little behind, and this made it worse.");
  assert.equal(rival(11), "about as strong as you");
  assert.equal(rival(-92), "a bit weaker than you");
  assert.equal(rival(939), "much stronger than you");
});

test("the reason comes from the moves that follow, or in general words", () => {
  const base = { bestUci: "a1b1", bestLine: [] };
  const later = story({ ...base, kind: "bad_trade", fen: "4r1k1/8/8/8/8/4p3/3Q4/R5K1 w - - 0 1", fenAfter: "4r1k1/8/8/8/8/4Q3/8/R5K1 b - - 0 1", uci: "d2e3", punishLine: ["Kg7", "Kh1", "Rxe3"] });
  assert.equal(later.then, "A few moves later you lose your queen for less than it is worth.");
  const quiet = story({ ...base, kind: "position", fen: "4r1k1/8/8/8/8/8/8/R5K1 w - - 0 1", fenAfter: "4r1k1/8/8/8/8/8/8/R4K2 b - - 0 1", uci: "g1f1", punishLine: ["Kg7"] });
  assert.match(quiet.then, /Nothing was taken/);
});
