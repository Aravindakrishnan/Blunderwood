"use client";

import { Check, Pause, Play, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { clipsOf, openingClip, tally, type Clip } from "@/lib/chess/clips";
import { movesOf } from "@/lib/chess/review";
import { KINDS, type Review } from "@/lib/chess/types";
import type { Working } from "@/lib/use-blunderwood";
import { cn } from "@/ui/cn";
import { Board } from "./board";
import { Button } from "./button";

type Games = Extract<Working, { step: "engine" }>["games"];
const CALM = "(prefers-reduced-motion: reduce)";
const useCalm = () => useSyncExternalStore((f) => { const m = matchMedia(CALM); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => matchMedia(CALM).matches, () => false);

/** The wait: your own games replay from the moment the engine is done with each, and your habits add up beside them. */
export function Progress({ working, onStop }: { working: NonNullable<Working>; onStop: () => void }) {
  const games: Games = working.step === "engine" ? working.games : [];
  const first = working.step === "engine" ? working.first : undefined;
  const reviews = games.flatMap((x) => (x.review ? [x.review] : []));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the list is new on every step; only one more finished game changes what's in it
  const known = useMemo(() => reviews, [reviews.length]);
  const intro = useMemo(() => { const m = first ? movesOf(first.pgn) : []; return openingClip(first, m[0]?.before, m.map((x) => x.from + x.to + (x.promotion ?? ""))); }, [first]);
  const [playing, setPlaying] = useState("");
  const all = games.length ? games.reduce((n, x) => n + x.part, 0) / games.length : 0;
  const one = games.length === 1;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)]">
      <div className="contents lg:block">
        <div>
          <h1 className="text-title font-bold max-sm:text-[1.5625rem]">{working.step === "games" ? "Getting your games from chess.com" : one ? "Going through your game" : "Going through your games"}</h1>
          <div className="mt-1 flex min-h-11 sm:mt-3 items-center justify-between gap-4">
            <p className="text-body-lg text-muted-foreground" aria-live="polite">{one ? "This takes a few seconds." : games.length ? `${games.filter((x) => x.part >= 1).length} of ${games.length} finished` : "Newest first."}</p>
            <Button variant="secondary" onClick={onStop}><Square className="h-3 w-3" fill="currentColor" /> Stop</Button>
          </div>
          <div role="progressbar" aria-label="Review" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(all * 100)} className="mt-3 sm:mt-4">
            {games.length > 1 ? <Tiles games={games} playing={playing} /> : <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full origin-left rounded-full bg-gold transition-transform duration-300" style={{ transform: `scaleX(${Math.max(0.02, all)})` }} /></div>}
          </div>
        </div>
        <div className="order-last lg:mt-10">
          {one ? <Steps part={games[0].part} /> : games.length > 0 && <Habits reviews={known} />}
        </div>
      </div>
      <Replay reviews={known} intro={intro} onClip={setPlaying} />
    </div>
  );
}

/** One block for each game. It fills while the engine reads the game, and gets a tick when it's done. */
function Tiles({ games, playing }: { games: Games; playing: string }) {
  return (
    <div className="grid max-w-[454px] grid-cols-10 gap-1.5" aria-hidden>
      {games.map((x, i) => (
        <span key={i} title={`Against ${x.name}`} className="relative grid aspect-square place-items-center overflow-hidden bg-muted [clip-path:var(--pixel-s)]">
          <span className="absolute inset-0 origin-bottom bg-gold transition-transform duration-300 ease-out" style={{ transform: `scaleY(${x.part})` }} />
          {x.part >= 1 && <Check className="pop relative h-4 w-4 text-[#161616]" strokeWidth={3.5} />}
          <span className={cn("absolute inset-x-0 bottom-0 h-1 bg-[#161616] transition-opacity duration-300", x.review && x.review.game.id === playing ? "opacity-100" : "opacity-0")} />
        </span>
      ))}
    </div>
  );
}

const ROW = 60;
/** Your habits so far. A row slides past another when it overtakes it. */
function Habits({ reviews }: { reviews: Review[] }) {
  const rows = tally(reviews), most = rows[0]?.n ?? 1, shown = rows.slice(0, 5);
  return (
    <section>
      <h2 className="text-subheading font-bold">Found so far</h2>
      {rows.length === 0 ? <p className="mt-2 text-body text-muted-foreground">{reviews.length ? "No big mistakes yet." : "Your most common mistakes add up here, game by game."}</p> : (
        <ul className="relative mt-3 transition-[height] duration-300" style={{ height: shown.length * ROW }}>
          {/* In a fixed order, so a row keeps its place in the page and only its position moves. */}
          {[...shown].sort((a, b) => a.kind.localeCompare(b.kind)).map((x) => (
            <li key={x.kind} className="absolute inset-x-0 top-0 transition-transform duration-500 ease-out" style={{ height: ROW, transform: `translateY(${shown.indexOf(x) * ROW}px)` }}>
              <div className="rise">
                <p className="flex items-baseline justify-between gap-4 text-body"><span className="truncate font-medium">{KINDS[x.kind].label}</span><b key={x.n} className="pop shrink-0 font-bold tabular-nums">{x.n}</b></p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full origin-left rounded-full bg-gold transition-transform duration-500 ease-out" style={{ transform: `scaleX(${x.n / most})` }} /></div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** For a single game: the two things the engine does with it. */
function Steps({ part }: { part: number }) {
  const deep = part >= 0.9;
  return (
    <ol className="space-y-4">
      {([["Reading every move", true, deep], ["Looking closer at your mistakes", deep, false]] as const).map(([label, on, done]) => (
        <li key={label} className={cn("flex items-center gap-3 text-body-lg transition-opacity duration-300", !on && "opacity-50")}>
          <span className={cn("grid h-7 w-7 shrink-0 place-items-center transition-colors duration-300 [clip-path:var(--pixel-s)]", done ? "bg-gold" : "bg-muted")}>{done ? <Check className="pop h-4 w-4 text-[#161616]" strokeWidth={3.5} /> : on && <span className="h-2 w-2 bg-gold motion-safe:animate-pulse" />}</span>
          <span className={cn(on && "font-medium")}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

/** Plays your games on a flat board, one mistake after another. A clip always plays to its end before the next. */
function Replay({ reviews, intro, onClip }: { reviews: Review[]; intro: Clip; onClip: (game: string) => void }) {
  const clips = useMemo(() => clipsOf(reviews), [reviews]);
  const calm = useCalm();
  const [paused, setPaused] = useState(false);
  const [at, setAt] = useState<{ clip: Clip; frame: number; seen: string[] }>({ clip: intro, frame: 0, seen: [] });
  // The opening gives way as soon as there's something to show.
  if (at.clip.id.endsWith(":open") && (clips.length > 0 || at.clip !== intro)) setAt({ clip: clips[0] ?? intro, frame: 0, seen: [] });
  const { clip } = at, bad = clip.frames.findIndex((f) => f.tone === "bad");
  // Without motion: only the mistake itself, with both arrows.
  const n = calm ? Math.max(0, bad) : Math.min(at.frame, clip.frames.length - 1), f = clip.frames[n];

  // Read when a clip ends, so a game that finishes meanwhile doesn't restart the wait.
  const ready = useRef({ clips, intro });
  useEffect(() => { ready.current = { clips, intro }; });
  useEffect(() => { onClip(clip.game); }, [clip.game, onClip]);
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setAt((a) => {
      if (!calm && a.frame < a.clip.frames.length - 1) return { ...a, frame: a.frame + 1 };
      const { clips, intro } = ready.current, seen = [...a.seen, a.clip.id], next = clips.find((c) => !seen.includes(c.id));
      return next ? { clip: next, frame: 0, seen } : { clip: clips[0] ?? intro, frame: 0, seen: [] };
    }), calm ? 6000 : f.hold);
    return () => clearTimeout(t);
  }, [at, f, calm, paused]);

  const arrows = calm && bad >= 0 ? clip.frames.flatMap((x) => (x.arrow ? [x] : [])) : f.arrow ? [f] : [];
  const chance = f.chance === null ? null : Math.round(f.chance);
  return (
    <div className="mx-auto w-full max-w-[500px]">
      <div className="flex min-h-14 items-start justify-between gap-4">
        <div key={clip.id} className="rise min-w-0"><p className="truncate text-subheading font-bold">{clip.title}</p><p className="truncate text-body text-muted-foreground">{clip.note}</p></div>
        {!calm && clip.title && (
          <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Play the replay" : "Pause the replay"} className="grid h-11 w-11 shrink-0 place-items-center text-muted-foreground transition-colors [clip-path:var(--pixel-s)] hover:bg-muted hover:text-foreground focus-visible:-outline-offset-4">
            {paused ? <Play className="h-4 w-4" fill="currentColor" /> : <Pause className="h-4 w-4" fill="currentColor" />}
          </button>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <div className="relative w-3 shrink-0 overflow-hidden rounded-full bg-muted" aria-hidden>
          <span className={cn("absolute inset-0 origin-bottom transition-[transform,background-color] duration-700 ease-out", (chance ?? 50) < 30 ? "bg-[var(--bad)]" : "bg-[var(--good)]")} style={{ transform: `scaleY(${chance === null ? 0 : Math.max(0.02, chance / 100)})` }} />
        </div>
        <Board silent className="flex-1" fen={f.fen} side={clip.side} last={f.tone ? null : f.last} label="Your games, replayed: the move that went wrong, then the better one"
          arrows={arrows.map((x) => ({ from: x.arrow!.slice(0, 2), to: x.arrow!.slice(2, 4), tone: x.tone! }))} />
      </div>
      <div className="mt-3 ml-5 flex min-h-12 items-center justify-between gap-4" aria-hidden>
        {f.says ? <p key={f.says} className={cn("pop px-3 py-2 text-body leading-tight font-bold sm:px-4 text-white [clip-path:var(--pixel-s)]", f.tone === "good" ? "bg-[#17803f]" : "bg-[#c8372e]")}>{f.says}</p> : <span />}
        {chance !== null && <p className="shrink-0 text-small text-muted-foreground sm:text-body"><span className="max-sm:hidden">Your chances</span><span className="sm:hidden">Chances</span> <b className="inline-block w-[2.8em] text-right font-bold text-foreground tabular-nums">{chance}%</b></p>}
      </div>
    </div>
  );
}
