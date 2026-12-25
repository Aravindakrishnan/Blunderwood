import assert from "node:assert/strict";
import { test } from "node:test";
import samples from "../src/lib/samples.json" with { type: "json" };
import { readBackup } from "../src/lib/store.ts";

const review = samples.games[0].review;
const report = { player: "Me_1", at: 1, cls: "all", scanned: { games: 1, won: 0, lost: 1, drawn: 0, months: 1 }, reviews: [review], coach: null, notes: {} };
const file = (saved: unknown, more = {}) => JSON.stringify({ app: "blunderwood", version: 1, saved, ...more });

test("a good backup comes back whole", () => {
  const saved = { "review:me_1": report, "puzzles:me_1": samples.puzzles, own: [{ review, notes: {} }] };
  assert.deepEqual(readBackup(file(saved)), saved);
});

test("a wrong file is refused before anything is replaced", () => {
  const bad = [
    "not json", "[]", file({ "review:me_1": report }, { app: "other" }), file({ "review:me_1": report }, { version: 2 }),
    file({ "review:someone": report }), file({ "review:me_1": { ...report, reviews: [] } }), file({ "review:me_1": { ...report, reviews: [{}] } }),
    file({ "../x": report }), file({ own: [{}] }), file({ "puzzles:me_1": [{ id: "a" }] }),
    file({ own: [{ review: { ...review, game: { ...review.game, url: "javascript:alert(1)" } }, notes: {} }] }),
  ];
  for (const text of bad) assert.throws(() => readBackup(text), /Nothing was changed/, text.slice(0, 80));
  assert.throws(() => readBackup(file({})), /empty/);
});
