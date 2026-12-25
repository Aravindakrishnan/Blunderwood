import type { Puzzle, Review } from "./chess/types";
import data from "./samples.json";

/** Three famous lost games as Blunderwood reviewed them, and puzzles from them. Made by `pnpm samples`. */
export const SAMPLES = data as unknown as { games: { title: string; place: string; review: Review }[]; puzzles: Puzzle[] };
