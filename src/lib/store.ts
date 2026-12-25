import type { Own, Saved } from "./api";
import type { Puzzle } from "./chess/types";

/**
 * What Blunderwood keeps, in this browser's own storage (IndexedDB). Nothing is sent anywhere.
 * Keys: "review:<player>", "puzzles:<player>" and "own" (games you brought yourself).
 */
const DB = "blunderwood", BOX = "saved";
type Kept = Record<string, unknown>;

let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((yes, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(BOX);
    r.onsuccess = () => {
      r.result.onversionchange = () => { r.result.close(); opening = null; };
      yes(r.result);
    };
    r.onerror = () => no(new Error("this browser doesn't allow saving here. A private window can be the reason."));
  }).catch((e: unknown) => { opening = null; throw e; });
  return opening;
}

/** One piece of work on the box, done when it's really written. */
async function box<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise((yes, no) => {
    const t = db.transaction(BOX, mode);
    const r = work(t.objectStore(BOX));
    t.oncomplete = () => yes(r ? r.result : undefined);
    t.onabort = () => no(new Error(t.error?.name === "QuotaExceededError" ? "there's no room left in this browser's storage." : "this browser's storage had a problem."));
  });
}

const reviewKey = (player: string) => `review:${player.toLowerCase()}`;
const puzzlesKey = (player: string) => `puzzles:${player.toLowerCase()}`;

export const store = {
  /** Players with a saved report, newest first. */
  async players(): Promise<string[]> {
    const all = (await box("readonly", (s) => s.getAll(IDBKeyRange.bound("review:", "review:\uffff")))) as Saved[] | undefined;
    return (all ?? []).sort((a, b) => b.at - a.at).map((r) => r.player.toLowerCase());
  },
  async load(player: string): Promise<{ review: Saved | null; puzzles: Puzzle[] | null }> {
    const [review, puzzles] = await Promise.all([box("readonly", (s) => s.get(reviewKey(player))), box("readonly", (s) => s.get(puzzlesKey(player)))]);
    return { review: (review as Saved | undefined) ?? null, puzzles: (puzzles as Puzzle[] | undefined) ?? null };
  },
  save: (player: string, what: "review" | "puzzles", body: Saved | Puzzle[]) =>
    box("readwrite", (s) => s.put(body, what === "review" ? reviewKey(player) : puzzlesKey(player))),
  own: async (): Promise<Own[]> => ((await box("readonly", (s) => s.get("own"))) as Own[] | undefined) ?? [],
  saveOwn: (list: Own[]) => box("readwrite", (s) => s.put(list, "own")),
  clear: () => box("readwrite", (s) => { s.clear(); }),

  /** Everything, as the text of a backup file. */
  async backup(): Promise<string> {
    const saved: Kept = {};
    const [keys, values] = await Promise.all([box("readonly", (s) => s.getAllKeys()), box("readonly", (s) => s.getAll())]);
    keys?.forEach((k, i) => { saved[String(k)] = values?.[i]; });
    return JSON.stringify({ app: "blunderwood", version: 1, saved });
  },
  /** Puts a backup back. What it holds replaces the same things here; the rest stays. */
  async restore(text: string): Promise<void> {
    const saved = readBackup(text);
    await box("readwrite", (s) => { for (const [k, v] of Object.entries(saved)) s.put(v, k); });
  },
};

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
/** Links in a file someone gave you only ever lead to a website. */
const isLink = (x: unknown) => x === "" || (typeof x === "string" && /^https?:\/\/[^\s]+$/i.test(x) && URL.canParse(x));
const isReview = (r: unknown) => isObject(r) && isObject(r.game) && typeof r.game.id === "string" && isLink(r.game.url)
  && isObject(r.game.me) && isObject(r.game.opponent) && typeof r.startFen === "string"
  && Array.isArray(r.moves) && Array.isArray(r.chances) && Array.isArray(r.mistakes);
const isPuzzle = (p: unknown) => isObject(p) && typeof p.id === "string" && typeof p.fen === "string" && Array.isArray(p.solution)
  && Array.isArray(p.themes) && isObject(p.from) && isLink(p.from.url);

/** Reads a backup file and checks its shape, so a wrong or broken file never replaces good games. */
export function readBackup(text: string): Kept {
  const wrong = new Error("That isn't a Blunderwood backup, or it's damaged. Nothing was changed.");
  let file: unknown;
  try { file = JSON.parse(text); } catch { throw wrong; }
  if (!isObject(file) || file.app !== "blunderwood" || file.version !== 1 || !isObject(file.saved)) throw wrong;
  const out: Kept = {};
  for (const [k, v] of Object.entries(file.saved)) {
    const player = /^(review|puzzles):([a-z0-9_-]{2,30})$/.exec(k);
    const good = k === "own" ? Array.isArray(v) && v.every((o) => isObject(o) && isReview(o.review) && isObject(o.notes))
      : player?.[1] === "puzzles" ? Array.isArray(v) && v.every(isPuzzle)
        : player?.[1] === "review" ? isObject(v) && typeof v.player === "string" && v.player.toLowerCase() === player[2] && typeof v.at === "number"
          && isObject(v.scanned) && isObject(v.notes) && Array.isArray(v.reviews) && v.reviews.length > 0 && v.reviews.every(isReview)
          : false;
    if (!good) throw wrong;
    out[k] = v;
  }
  if (!Object.keys(out).length) throw new Error("That backup is empty.");
  return out;
}
