import { lastLosses, type Fetched, type TimeClass } from "./chess/chesscom";
import type { Report } from "./chess/report";
import type { Mistake, Review } from "./chess/types";
import { coach, explain, type Coached, type Explained } from "./coach";
import { askJson, chatModels } from "./ollama";
import { store } from "./store";

export type { Coached, Explained } from "./coach";
export type Scanned = Fetched["scanned"];
export type Saved = {
  player: string;
  at: number;
  cls: string;
  scanned: Scanned;
  reviews: Review[];
  coach: Coached | null;
  /** The coach's words on single mistakes, by "<game>:<move>". */
  notes: Record<string, Explained>;
};

/** A game you brought yourself, with the coach's words on its mistakes, by move. */
export type Own = { review: Review; notes: Record<string, Explained> };

/** Everything from outside the page's own code: chess.com, this browser's storage, and your local model. */
export const api = {
  models: chatModels,
  games: (player: string, losses: number, cls: string, signal?: AbortSignal) => lastLosses(player, losses, cls as TimeClass, signal),
  ...store,
  coach: (model: string, player: string, reviews: Review[], report: Report) => coach(askJson, model, player, reviews, report),
  explain: (model: string, r: Review, m: Mistake) => explain(askJson, model, r, m),
};
