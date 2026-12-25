/**
 * Makes the landing page's demo: Blunderwood's own review of three famous lost games, and puzzles from them.
 * `pnpm samples` writes src/lib/samples.json. Nothing in it is written by hand but the games' names.
 */
import { writeFileSync } from "node:fs";
import { Chess } from "chess.js";
import { makePuzzles } from "../src/lib/chess/puzzles.ts";
import { reviewGame } from "../src/lib/chess/review.ts";
import type { LostGame } from "../src/lib/chess/types.ts";
import { nodeEngine } from "../tests/node-engine.ts";

const GAMES = [
  { id: "opera", title: "The Opera Game", place: "Paris, 1858", me: "Duke of Brunswick", them: "Paul Morphy", opening: "Philidor Defense",
    moves: "1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#" },
  { id: "immortal", title: "The Immortal Game", place: "London, 1851", me: "Lionel Kieseritzky", them: "Adolf Anderssen", opening: "Kings Gambit",
    moves: "1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#" },
  { id: "evergreen", title: "The Evergreen Game", place: "Berlin, 1852", me: "Jean Dufresne", them: "Adolf Anderssen", opening: "Evans Gambit",
    moves: "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7#" },
];

const engines = [nodeEngine(), nodeEngine(), nodeEngine()];
const reviews = await Promise.all(GAMES.map(async (g, i) => {
  const c = new Chess();
  c.loadPgn(g.moves);
  if (!c.isCheckmate()) throw new Error(`${g.title} doesn't end in checkmate`);
  const lost: LostGame = {
    id: g.id, url: "", pgn: g.moves, color: "b", me: { name: g.me, rating: 0 }, opponent: { name: g.them, rating: 0 },
    how: "checkmated", timeClass: "", timeControl: "-", endedAt: 0, opening: g.opening,
  };
  return { title: g.title, place: g.place, review: await reviewGame(lost, engines[i]) };
}));
const puzzles = await makePuzzles({ reviews: reviews.map((r) => r.review), engines, wanted: 8, theme: "all", known: [] });
engines.forEach((e) => e.close());
puzzles.forEach((p, i) => { p.id = `s${i}`; p.createdAt = 0; });
writeFileSync(new URL("../src/lib/samples.json", import.meta.url), JSON.stringify({ games: reviews, puzzles }));
for (const r of reviews) console.log(r.title, "turning", r.review.turning, r.review.mistakes.map((m) => `${Math.floor(m.ply / 2) + 1}...${m.san} (${m.bestSan}) ${m.winBefore}-${m.winAfter} ${m.kind}`));
for (const p of puzzles) console.log(p.source, p.level, p.mateIn, p.themes.join(), p.from.gameId, p.solution.join(" "), p.fen);
