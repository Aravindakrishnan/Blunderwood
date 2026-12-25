"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Own, type Saved } from "./api";
import type { Engine } from "./chess/engine";
import { graded, makePuzzles, type Making } from "./chess/puzzles";
import { reportOf } from "./chess/report";
import { reviewGame } from "./chess/review";
import type { LostGame, Mistake, Puzzle, Review, Theme } from "./chess/types";
import { enginePool, workerEngine } from "./chess/worker";
import { isLocalPage, SUGGESTED } from "./ollama";
import { setPref } from "./use-pref";

export type Working =
  | { step: "games" }
  | { step: "engine"; games: { name: string; part: number; review?: Review }[]; fen: string; first?: LostGame }
  | null;

const text = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** Everything Blunderwood knows and does: whose games, the review, the coach's words, and the puzzles. */
export function useBlunderwood() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  /** Games you brought yourself, newest first. They belong to nobody's report. */
  const [own, setOwn] = useState<Own[]>([]);
  const [players, setPlayers] = useState<string[]>([]);
  const [models, setModels] = useState<string[] | null>(null);
  const [modelsError, setModelsError] = useState("");
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState<Working>(null);
  const [error, setError] = useState("");
  const [coaching, setCoaching] = useState(false);
  const [coachError, setCoachError] = useState("");
  const [making, setMaking] = useState<Making | null>(null);
  const [made, setMade] = useState<{ found: number; wanted: number; stopped: boolean } | null>(null);
  const stopper = useRef<(() => void) | null>(null);
  const stopMaking = useRef<(() => void) | null>(null);
  // The newest state, for work that outlives a render.
  const now = useRef<{ saved: Saved | null; puzzles: Puzzle[] }>({ saved: null, puzzles: [] });
  const ownNow = useRef<Own[]>([]);
  // One save after another, so an older one never lands last.
  const line = useRef<Promise<unknown>>(Promise.resolve());

  const store = useCallback((player: string, what: "review" | "puzzles", body: Saved | Puzzle[]) => {
    line.current = line.current.then(() => api.save(player, what, body)).catch((e) => setError(`Couldn't save: ${text(e)}`));
  }, []);
  const keepReview = useCallback((s: Saved) => {
    now.current.saved = s;
    setSaved(s);
    store(s.player, "review", s);
  }, [store]);
  const keepPuzzles = useCallback((list: Puzzle[]) => {
    now.current.puzzles = list;
    setPuzzles(list);
    if (now.current.saved) store(now.current.saved.player, "puzzles", list);
  }, [store]);

  const keepOwn = useCallback((list: Own[]) => {
    ownNow.current = list;
    setOwn(list);
    line.current = line.current.then(() => api.saveOwn(list)).catch((e) => setError(`Couldn't save: ${text(e)}`));
  }, []);

  const loadModels = useCallback(async () => {
    setPref("coach", "on");
    try {
      const names = await api.models();
      setModels(names);
      setModelsError(names.length ? "" : `Ollama is running, but has no model that can chat. Get one with: ollama pull ${SUGGESTED}`);
    } catch (e) {
      setModels([]);
      setModelsError(text(e));
    }
  }, []);

  const open = useCallback(async (player: string) => {
    const r = await api.load(player);
    now.current = { saved: r.review, puzzles: r.puzzles ?? [] };
    setSaved(r.review);
    setPuzzles(r.puzzles ?? []);
    setError("");
    setCoachError("");
    setMade(null);
    return !!r.review;
  }, []);

  useEffect(() => {
    let gone = false;
    void (async () => {
      const [names, games] = await Promise.all([api.players().catch(() => [] as string[]), api.own().catch(() => [] as Own[])]);
      if (gone) return;
      ownNow.current = games;
      setOwn(games);
      setPlayers(names);
      const last = localStorage.getItem("blunderwood-player");
      const name = names.find((n) => n === last?.toLowerCase());
      if (name) await open(name).catch(() => false);
      if (!gone) setReady(true);
    })();
    // On a public site, reaching your computer makes the browser ask you: only after you've said you want a coach.
    void (async () => { if (isLocalPage() || localStorage.getItem("blunderwood-coach") === "on") await loadModels(); else setModels([]); })();
    return () => { gone = true; stopper.current?.(); stopMaking.current?.(); };
  }, [open, loadModels]);

  const askCoach = useCallback(async (model: string) => {
    const s = now.current.saved;
    if (!s?.reviews.length || !model) return;
    setCoaching(true);
    setCoachError("");
    try {
      const coach = await api.coach(model, s.player, s.reviews, reportOf(s.reviews));
      const cur = now.current.saved;
      // Someone else's games may be open by now.
      if (cur && cur.player === s.player && cur.at === s.at) keepReview({ ...cur, coach });
    } catch (e) {
      setCoachError(text(e));
    } finally {
      setCoaching(false);
    }
  }, [keepReview]);

  /** Gets the last lost games, has the engine go through them, then asks the coach. True when there's a report. */
  const review = useCallback(async (name: string, losses: number, cls: string, model: string): Promise<boolean> => {
    stopper.current?.();
    stopMaking.current?.();
    const abort = new AbortController();
    let engines: Engine[] = [];
    const stop = () => { abort.abort(); engines.forEach((e) => e.close()); };
    stopper.current = stop;
    setError("");
    setCoachError("");
    setWorking({ step: "games" });
    try {
      const got = await api.games(name, losses, cls, abort.signal);
      if (!got.losses.length) {
        const what = cls === "all" ? "" : `${cls} `;
        throw new Error(got.scanned.games ? `No lost ${what}games in the last ${got.scanned.months} months played. Nice.` : `${got.player} has no ${what}games to look at.`);
      }
      const before = await api.load(got.player);
      // A game reviewed before doesn't need the engine again.
      const had = new Map((before.review?.reviews ?? []).map((r) => [r.game.id, r]));
      const parts = got.losses.map((g) => ({ name: g.opponent.name, part: had.has(g.id) ? 1 : 0, review: had.get(g.id) }));
      const done: (Review | null)[] = got.losses.map((g) => had.get(g.id) ?? null);
      const todo = done.flatMap((r, i) => (r ? [] : [i]));
      let shown = 0;
      const first = got.losses[todo[0]];
      const show = (fen: string, force = false) => {
        if (!force && Date.now() - shown < 130) return;
        shown = Date.now();
        setWorking({ step: "engine", games: parts.map((p) => ({ ...p })), fen, first });
      };
      if (todo.length) {
        engines = enginePool().slice(0, Math.max(1, todo.length));
        show("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", true);
        await Promise.all(engines.map(async (engine) => {
          for (let i = todo.shift(); i !== undefined; i = todo.shift()) {
            const at = i;
            done[at] = await reviewGame(got.losses[at], engine, (n, all, fen) => { parts[at].part = (n / all) * 0.92; show(fen); });
            parts[at].part = 1;
            parts[at].review = done[at]!;
            show(done[at]!.startFen, true);
          }
        }));
      }
      if (abort.signal.aborted) return false;
      now.current.puzzles = before.puzzles ?? [];
      setPuzzles(now.current.puzzles);
      const same = before.review && before.review.reviews.length === done.length && done.every((r, i) => r!.game.id === before.review!.reviews[i].game.id);
      keepReview({ player: got.player, at: Date.now(), cls, scanned: got.scanned, reviews: done as Review[], coach: same ? before.review!.coach : null, notes: before.review?.notes ?? {} });
      setPref("player", got.player);
      setPlayers((p) => [got.player.toLowerCase(), ...p.filter((n) => n !== got.player.toLowerCase())]);
      setMade(null);
      if (model && !now.current.saved?.coach) void askCoach(model);
      return true;
    } catch (e) {
      if (!abort.signal.aborted) setError(text(e));
      return false;
    } finally {
      engines.forEach((e) => e.close());
      if (stopper.current === stop) { stopper.current = null; setWorking(null); }
    }
  }, [askCoach, keepReview]);

  /** Has the engine go through one game you brought. The review when it's done, which is then the first of `own`. */
  const reviewOwn = useCallback(async (game: LostGame): Promise<Review | null> => {
    const had = ownNow.current.find((o) => o.review.game.id === game.id && o.review.game.timeControl === game.timeControl);
    if (had) { keepOwn([had, ...ownNow.current.filter((o) => o !== had)]); return had.review; }
    stopper.current?.();
    let stopped = false;
    const engine = workerEngine();
    const stop = () => { stopped = true; engine.close(); };
    stopper.current = stop;
    setError("");
    const name = `${game.me.name} against ${game.opponent.name}`;
    let shown = 0;
    const show = (part: number, fen: string) => { shown = Date.now(); setWorking({ step: "engine", games: [{ name, part }], fen, first: game }); };
    show(0, "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    try {
      const review = await reviewGame(game, engine, (n, all, fen) => { if (Date.now() - shown > 130) show((n / all) * 0.92, fen); });
      if (stopped) return null;
      keepOwn([{ review, notes: {} }, ...ownNow.current.filter((o) => o.review.game.id !== game.id)].slice(0, 200));
      return review;
    } catch (e) {
      if (!stopped) setError(text(e));
      return null;
    } finally {
      engine.close();
      if (stopper.current === stop) { stopper.current = null; setWorking(null); }
    }
  }, [keepOwn]);
  const dropOwn = useCallback((id: string) => keepOwn(ownNow.current.filter((o) => o.review.game.id !== id)), [keepOwn]);
  const explainOwn = useCallback(async (model: string, r: Review, m: Mistake) => {
    const note = await api.explain(model, r, m);
    keepOwn(ownNow.current.map((o) => (o.review.game.id === r.game.id ? { ...o, notes: { ...o.notes, [m.ply]: note } } : o)));
  }, [keepOwn]);

  const explain = useCallback(async (model: string, r: Review, m: Mistake) => {
    const player = now.current.saved?.player;
    const note = await api.explain(model, r, m);
    const cur = now.current.saved;
    if (cur && cur.player === player) keepReview({ ...cur, notes: { ...cur.notes, [`${r.game.id}:${m.ply}`]: note } });
  }, [keepReview]);

  /** Makes puzzles until there are `wanted` new ones, you stop it, or nothing more of that kind turns up. `from`: only these games. */
  const make = useCallback(async (wanted: number, theme: Theme | "all", from?: Review[]) => {
    const s = now.current.saved;
    if (!s || stopMaking.current) return;
    const engines = enginePool();
    let stopped = false;
    stopMaking.current = () => { stopped = true; engines.forEach((e) => e.close()); };
    setMade(null);
    setError("");
    setMaking({ found: 0, wanted, tried: 0 });
    let found = 0, shown = 0;
    const mine = () => now.current.saved?.player === s.player;
    try {
      await makePuzzles({
        reviews: from ?? s.reviews, engines, wanted, theme, known: now.current.puzzles.map((p) => p.fen), stopped: () => stopped || !mine(),
        onFound: (p, m) => { found = m.found; setMaking(m); if (mine()) keepPuzzles([...now.current.puzzles, p]); },
        onTry: (_, m) => { if (Date.now() - shown > 200) { shown = Date.now(); setMaking(m); } },
      });
    } catch (e) {
      if (!stopped) setError(text(e));
    } finally {
      engines.forEach((e) => e.close());
      stopMaking.current = null;
      setMaking(null);
      setMade({ found, wanted, stopped });
    }
  }, [keepPuzzles]);

  const answer = useCallback((id: string, clean: boolean) => {
    keepPuzzles(now.current.puzzles.map((p) => (p.id === id ? graded(p, clean) : p)));
  }, [keepPuzzles]);
  const drop = useCallback((id: string) => keepPuzzles(now.current.puzzles.filter((p) => p.id !== id)), [keepPuzzles]);

  return {
    saved, puzzles, own, players, models, modelsError, ready, working, error, coaching, coachError, making, made,
    setError, loadModels, open, review, askCoach, explain, make, answer, drop, reviewOwn, dropOwn, explainOwn,
    stopReview: () => { stopper.current?.(); stopper.current = null; setWorking(null); },
    stopMaking: () => stopMaking.current?.(),
    /** Puts a backup back, then opens what it held. */
    restore: async (text: string) => {
      await line.current;
      await api.restore(text);
      const [names, games] = await Promise.all([api.players(), api.own()]);
      ownNow.current = games;
      setOwn(games);
      setPlayers(names);
      if (names[0]) await open(names[0]);
    },
    /** Deletes every game, report and puzzle kept in this browser. */
    forgetAll: async () => {
      stopper.current?.();
      stopMaking.current?.();
      await line.current;
      await api.clear();
      now.current = { saved: null, puzzles: [] };
      ownNow.current = [];
      setSaved(null); setPuzzles([]); setOwn([]); setPlayers([]); setMade(null);
      setPref("player", "");
    },
    close: () => { stopMaking.current?.(); now.current = { saved: null, puzzles: [] }; setSaved(null); setPuzzles([]); setMade(null); },
  };
}
export type AppState = ReturnType<typeof useBlunderwood>;
