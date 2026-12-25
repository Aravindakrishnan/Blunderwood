import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Chess } from "chess.js";
import { clipsOf, mistakeClip, openingClip, tally } from "../src/lib/chess/clips.ts";
import type { Review } from "../src/lib/chess/types.ts";

const reviews = (JSON.parse(readFileSync(new URL("../src/lib/samples.json", import.meta.url), "utf8")).games as { review: Review }[]).map((g) => g.review);

test("every frame is a real position with a chance, and no clip comes twice", () => {
  const clips = clipsOf(reviews);
  assert.equal(new Set(clips.map((c) => c.id)).size, clips.length);
  for (const c of clips) for (const f of c.frames) { new Chess(f.fen); assert.equal(typeof f.chance, "number"); }
});

test("each game's worst moment comes before any smaller mistake", () => {
  assert.deepEqual(clipsOf(reviews).slice(0, reviews.length).map((c) => c.game), reviews.map((r) => r.game.id));
});

test("a clip shows the mistake, takes it back, and plays the better move", () => {
  const r = reviews.find((x) => x.turning !== null)!, m = r.mistakes[r.turning!], f = mistakeClip(r, m).frames;
  assert.deepEqual(f.slice(-3).map((x) => [x.tone, x.arrow]), [["bad", m.uci], [undefined, undefined], ["good", m.bestUci]]);
  assert.equal(f.at(-4)!.fen, m.fen);
  assert.equal(f.at(-2)!.fen, m.fen);
  assert.match(f.at(-1)!.says!, /^Better: /);
});

test("before the engine knows anything, a game plays from its first move", () => {
  const f = openingClip({ id: "x", color: "b", opponent: { name: "rival" } }, undefined, ["e2e4", "e7e5"]).frames;
  assert.equal(f.length, 3);
  assert.equal(f[0].fen, new Chess().fen());
  assert.equal(openingClip(undefined, undefined, []).frames.length, 1);
});

test("the tally counts every mistake, most often first", () => {
  const t = tally(reviews);
  assert.equal(t.reduce((n, x) => n + x.n, 0), reviews.reduce((n, r) => n + r.mistakes.length, 0));
  assert.ok(t.every((x, i) => !i || t[i - 1].n >= x.n));
});
