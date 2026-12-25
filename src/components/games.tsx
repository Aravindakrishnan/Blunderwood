"use client";

import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Clock, ExternalLink, Loader2, Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Chess } from "chess.js";
import { Button } from "./button";
import { cn } from "@/ui/cn";
import { type Explained } from "@/lib/api";
import { lineChance, type Engine } from "@/lib/chess/engine";
import { play, say, sayLine } from "@/lib/chess/position";
import { formatWords } from "@/lib/chess/pgn";
import { change, endedFor, rival, standing } from "@/lib/chess/report";
import { KINDS, type Mistake, type Review } from "@/lib/chess/types";
import { workerEngine } from "@/lib/chess/worker";
import { soundResult } from "@/lib/play-sound";
import type { AppState } from "@/lib/use-blunderwood";
import { replace, to, type Route } from "@/lib/use-route";
import { Board, type Arrow } from "./board";
import { BoardHelp, GameList } from "./report";
import { Result, Told, bring } from "./result";

export function Games({ g, model, route }: { g: AppState; model: string; route: Route }) {
  const r = route.game === null ? null : g.saved!.reviews[route.game];
  if (!r) {
    return (
      <section>
        <h1 className="text-[clamp(2rem,4vw,2.750rem)] leading-[1.08] tracking-[-0.03em] font-bold">Your lost games</h1>
        <p className="mt-2 text-body-lg text-muted-foreground">The moment each game was lost. The red part of each bar is the chance of winning that one move threw away.</p>
        <div className="mt-6"><GameList g={g} /></div>
      </section>
    );
  }
  return <Game key={r.game.id} r={r} tab="games" index={route.game!} ply={Math.min(route.ply ?? 0, r.moves.length)} model={model}
    noteOf={(m) => g.saved!.notes[`${r.game.id}:${m.ply}`]} onExplain={(m) => g.explain(model, r, m)} />;
}

const siteOf = (url: string) => { const h = new URL(url).hostname.replace(/^www\./, ""); return h === "chess.com" ? "Open on chess.com" : h === "lichess.org" ? "Open on Lichess" : "Open the game"; };

/** `ply` is how many moves have been played on the board, from 0. A mistake is shown just before it's made. */
export function Game({ r, tab, index, ply, model, noteOf, onExplain, children }: {
  r: Review; tab: "games" | "add"; index: number; ply: number; model: string;
  noteOf: (m: Mistake) => Explained | undefined; onExplain: (m: Mistake) => Promise<void>; children?: ReactNode;
}) {
  const fens = useMemo(() => {
    const c = new Chess(r.startFen);
    return [r.startFen, ...r.moves.map((m) => { play(c, m.uci); return c.fen(); })];
  }, [r]);
  const m = r.mistakes.find((x) => x.ply === ply) ?? null;
  // A line being shown on the board instead of the game: what punishes the move, or what the better one leads to.
  const [line, setLine] = useState<{ at: number; fens: string[]; step: number; sans: string[]; good: boolean } | null>(null);
  const showing = line?.at === ply ? line : null;
  const [trying, setTrying] = useState<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const words = useMemo(() => (showing && m ? sayLine(m.fen, showing.sans) : []), [showing, m]);
  const [playing, setPlaying] = useState(false);
  const end = r.moves.length;
  const go = (n: number) => { setPlaying(false); replace(to(tab, index, Math.max(0, Math.min(end, n)))); };
  const last = r.moves[ply - 1];

  useEffect(() => {
    if (!line || line.step >= line.fens.length - 1) return;
    const t = setTimeout(() => setLine((l) => (l === line ? { ...l, step: l.step + 1 } : l)), 900);
    return () => clearTimeout(t);
  }, [line]);
  // Plays the game by itself, a move a second, until its end or until you do something else.
  const rolling = playing && ply < end && !showing && trying === null;
  useEffect(() => {
    if (!rolling) return;
    const t = setTimeout(() => { if (ply + 1 >= end) setPlaying(false); replace(to(tab, index, ply + 1)); }, 950);
    return () => clearTimeout(t);
  }, [rolling, ply, end, tab, index]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input, textarea, [role=grid], [role=listbox], [role=combobox]")) return;
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (step) { e.preventDefault(); setPlaying(false); replace(to(tab, index, Math.max(0, Math.min(r.moves.length, ply + step)))); }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [tab, index, ply, r.moves.length]);

  function playLine(x: Mistake, good: boolean) {
    const c = new Chess(x.fen);
    const sans = good ? x.bestLine : [x.san, ...x.punishLine];
    const list = [x.fen];
    for (const s of sans) { c.move(s); list.push(c.fen()); }
    setTrying(null);
    setPlaying(false);
    bring(stage.current);
    setLine({ at: ply, fens: list, step: 0, sans, good });
  }
  const arrows: Arrow[] = m && !showing && trying !== ply ? [
    { from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), tone: "bad" }, { from: m.bestUci.slice(0, 2), to: m.bestUci.slice(2, 4), tone: "good" },
  ] : [];

  return (
    <div>
      <a href={to(tab)} className="inline-flex min-h-9 items-center gap-1 text-body font-medium text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" /> {tab === "add" ? "Your own games" : "All games"}</a>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-[clamp(2rem,4vw,2.750rem)] leading-[1.08] tracking-[-0.03em] font-bold break-words">Against {r.game.opponent.name}</h1>
        {r.game.url && <a href={r.game.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 text-body text-muted-foreground hover:text-foreground">{siteOf(r.game.url)} <ExternalLink className="h-3.5 w-3.5" /></a>}
      </div>
      <p className="mt-1 text-muted-foreground">{!!r.game.opponent.rating && !!r.game.me.rating && `They are ${rival(r.game.opponent.rating - r.game.me.rating)}. `}You played {r.game.color === "w" ? "White" : "Black"}{endedFor(r.game)}.{r.game.opening && ` The way this game started is called the ${r.game.opening}.`}{tab === "add" && formatWords(r.game.timeControl) && ` ${formatWords(r.game.timeControl)}.`}</p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:gap-12">
        <div ref={stage} className="mx-auto w-full max-w-[clamp(340px,calc(100dvh-400px),540px)]">
          {trying === ply && m
            ? <TryIt key={m.ply} m={m} r={r} onEnd={() => setTrying(null)} />
            : <div className="framed" data-tone={showing ? (showing.good ? "good" : "bad") : undefined}><Board fen={showing ? showing.fens[showing.step] : fens[ply]} side={r.game.color} arrows={arrows} last={showing || !last ? null : [last.uci.slice(0, 2), last.uci.slice(2, 4)]} label={`Position after ${ply} moves`} /></div>}
          {showing && m && (
            <Result follow={false} className="mt-5" tone={showing.good ? "good" : "bad"} title={showing.good ? "What you could have played" : "What went wrong"}
              actions={<button type="button" className="min-h-11 font-bold underline underline-offset-4" onClick={() => setLine(null)}>Back to the game</button>}>
              <ol className="space-y-0.5">
                {words.map((w, i) => <li key={i} className={cn("transition-opacity duration-200", i + 1 > showing.step && "opacity-75", i + 1 === showing.step && "font-bold")}>{i % 2 ? "They play" : "You play"} {w}</li>)}
              </ol>
            </Result>
          )}
          <Graph r={r} ply={ply} onPick={go} />
          <div className="mt-2 flex items-center justify-center gap-1">
            {([[ChevronFirst, "First position", 0], [ChevronLeft, "Move back", ply - 1], null, [ChevronRight, "Move forward", ply + 1], [ChevronLast, "Last position", r.moves.length]] as const).map((x) => { if (!x) return <Button key="play" variant="gold" className="mx-1 w-28 justify-center" onClick={() => { if (rolling) { setPlaying(false); return; } setLine(null); setTrying(null); if (ply >= end) replace(to(tab, index, 0)); setPlaying(true); }}>{rolling ? <><Pause className="h-4 w-4" fill="currentColor" /> Pause</> : <><Play className="h-4 w-4" fill="currentColor" /> Play</>}</Button>; const [Icon, label, n] = x; return (
              <Button key={label} variant="ghost" className="h-11 w-11 justify-center px-0 sm:w-14" aria-label={label} title={label} disabled={label.endsWith("back") || label.startsWith("First") ? ply === 0 : ply === r.moves.length} onClick={() => go(n)}><Icon className="h-5 w-5" /></Button>
            ); })}
          </div>
        </div>

        <div className="min-w-0 space-y-8">
          {m ? <MistakeCard m={m} model={model} note={noteOf(m)} onExplain={() => onExplain(m)} trying={trying === ply} onLine={(good) => playLine(m, good)} onTry={() => { setLine(null); setPlaying(false); setTrying(ply); bring(stage.current); }} />
            : <p className="text-body-lg text-muted-foreground">{r.mistakes.length ? "Pick a mistake below, press Play, or step through with the arrow keys." : "The engine found no big mistake of yours in this game."}</p>}
          {m && !showing && <BoardHelp />}
          {r.mistakes.length > 0 && (
            <section>
              <h2 className="text-subheading">Your mistakes</h2>
              <ul className="mt-2 space-y-1">
                {r.mistakes.map((x, i) => (
                  <li key={x.ply}>
                    <button type="button" onClick={() => go(x.ply)} aria-current={x.ply === ply || undefined}
                      className={cn("flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left hover:bg-muted", x.ply === ply && "bg-muted")}>
                      <span className="w-20 shrink-0 font-semibold tabular-nums">Move {Math.floor(x.ply / 2) + 1}</span>
                      <span className="min-w-0 flex-1 text-muted-foreground">{KINDS[x.kind].label}</span>
                      {r.turning === i && <span className="shrink-0 text-small font-bold text-bad">{r.game.result && r.game.result !== "lost" ? "Cost you most" : "Lost the game"}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Moves r={r} ply={ply} onPick={go} />
          {children}
        </div>
      </div>
    </div>
  );
}

const GRADE = {
  blunder: { label: "Big mistake", look: "bg-[#c8372e] text-white" },
  mistake: { label: "Mistake", look: "bg-gold text-[#161616]" },
  inaccuracy: { label: "Small mistake", look: "bg-muted text-foreground" },
} as const;
const seconds = (s: number) => { const n = Math.round(s); return `${n} ${n === 1 ? "second" : "seconds"}`; };

function MistakeCard({ m, model, note, onExplain, trying, onLine, onTry }: {
  m: Mistake; model: string; note?: Explained; onExplain: () => Promise<void>; trying: boolean;
  onLine: (good: boolean) => void; onTry: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  async function ask() {
    setAsking(true);
    setError("");
    try { await onExplain(); } catch (e) { setError(e instanceof Error ? e.message : "The coach didn't answer."); }
    setAsking(false);
  }
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className={cn("inline-flex h-8 items-center px-3.5 text-small font-bold [clip-path:var(--pixel-s)]", GRADE[m.grade].look)}>{GRADE[m.grade].label}</span>
        {(m.rushed || m.lowTime) && (
          <span className="inline-flex items-center gap-2 text-body text-muted-foreground">
            <Clock className="h-4 w-4 shrink-0" aria-hidden />
            {m.rushed ? `Played in ${m.spent! < 1 ? "under a second" : seconds(m.spent!)}` : `${seconds(m.clock!)} left on the clock`}
          </span>
        )}
      </div>
      <h2 className="text-[1.500rem] leading-tight tracking-[-0.02em] font-bold">{KINDS[m.kind].label}</h2>
      {trying ? <p className="text-body-lg">Your move. Find something better than what you played in the game.</p> : (
        <>
          <Told m={m} className="text-[1.125rem] leading-relaxed" />
          <p className="text-muted-foreground">{change(m.winBefore, m.winAfter)} The engine gives you a {m.winBefore}% chance of winning before this move, and {m.winAfter}% after it.</p>
          {note && !asking && (
            <Result tone="note" title="Your coach says">
              <div className="space-y-2">
                {note.why && <p>{note.why}</p>}
                {note.idea && <p>{note.idea}</p>}
                {note.remember && <p className="font-bold">{note.remember}</p>}
                <p className="text-small text-muted-foreground">{`Explained by ${note.model}. A small model can get chess wrong: the moves above are the engine's.`}</p>
              </div>
            </Result>
          )}
        </>
      )}
      {asking && <Result tone="busy" title="The coach is looking at this move">{model} usually needs a few seconds.</Result>}
      {error && <Result tone="bad" title="The coach didn't answer">{error}</Result>}
      <div className="flex flex-wrap gap-2">
        {!trying && <Button onClick={onTry}>Try it yourself</Button>}
        {!trying && <Button variant="secondary" onClick={() => onLine(false)}>Show what went wrong</Button>}
        {!trying && <Button variant="secondary" onClick={() => onLine(true)}>Show the better move</Button>}
        {!trying && model && <Button variant="secondary" disabled={asking} onClick={() => void ask()}>{asking ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> {model} is explaining</> : note ? "Explain again" : "Ask the coach why"}</Button>}
      </div>
    </section>
  );
}

/** The position before a mistake, yours to play again. The engine judges any move, so every good one counts. */
function TryIt({ m, r, onEnd }: { m: Mistake; r: Review; onEnd: () => void }) {
  const [fen, setFen] = useState(m.fen);
  const [state, setState] = useState<"play" | "thinking" | "good" | "bad" | "error">("play");
  const [said, setSaid] = useState("");
  const engine = useRef<Engine | null>(null);
  useEffect(() => () => { engine.current?.close(); }, []);
  async function move(uci: string) {
    const c = new Chess(m.fen);
    const mv = play(c, uci);
    if (!mv) return;
    setFen(c.fen());
    setState("thinking");
    try {
      engine.current ??= workerEngine();
      const chance = c.isCheckmate() ? 100 : c.isGameOver() ? 50 : 100 - lineChance((await engine.current.search({ fen: c.fen(), nodes: 300_000 }))[0]);
      const good = uci === m.bestUci || chance >= m.winBefore - 6;
      setState(good ? "good" : "bad");
      soundResult(good);
      setSaid(good ? (uci === m.bestUci ? "Yes, that is the best move." : `That works too. Best of all was ${say(m.fen, m.bestUci)}.`) : uci === m.uci ? "That is what you played in the game. Try another." : `Not this one: you would be ${standing(chance)}.`);
    } catch (e) {
      if (!engine.current) return;
      setState("error");
      setSaid(e instanceof Error ? e.message : "The engine stopped.");
    }
  }
  return (
    <div>
      <div className="framed" data-tone={state === "good" ? "good" : state === "bad" ? "bad" : undefined}><Board fen={fen} side={r.game.color} onMove={state === "play" ? move : undefined} label="Your move. Find something better" /></div>
      <div className="mt-5" aria-live="polite">
        {state === "play" ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[1.313rem] font-bold">Your turn. You play {r.game.color === "w" ? "White" : "Black"}</p><Button variant="secondary" onClick={onEnd}>Show the answer</Button></div>
          : state === "thinking" ? <Result key="t" tone="busy" title="Checking your move" />
            : <Result key={state} tone={state === "good" ? "good" : "bad"} title={state === "good" ? "Good move" : state === "bad" ? "Not that move" : "The engine stopped"}
              actions={<>{state !== "good" && <Button variant="gold" onClick={() => { setFen(m.fen); setState("play"); }}>Try again</Button>}<Button variant="field" onClick={onEnd}>{state === "good" ? "Done" : "Show the answer"}</Button></>}>{said}</Result>}
      </div>
    </div>
  );
}

/** Your winning chances through the game, with your mistakes marked. Click anywhere to go there. */
export function Graph({ r, ply, onPick, whose = "Your winning chances" }: { r: Review; ply: number; onPick: (n: number) => void; whose?: string }) {
  const [over, setOver] = useState<number | null>(null);
  const n = Math.max(1, r.chances.length - 1), W = 600, H = 96;
  const x = (i: number) => (i / n) * W, y = (c: number) => 4 + (1 - c / 100) * (H - 8);
  const path = r.chances.map((c, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(c).toFixed(1)}`).join("");
  const at = over ?? ply;
  const spot = (e: { clientX: number; currentTarget: Element }) => { const b = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(n, Math.round(((e.clientX - b.left) / b.width) * n))); };
  return (
    <figure className="mt-4">
      <figcaption className="flex justify-between text-small text-muted-foreground"><span>{whose}</span><span className="tabular-nums">{at ? `After move ${Math.floor((at - 1) / 2) + 1}: ` : "Start: "}{Math.round(r.chances[at])}%</span></figcaption>
      <div className="relative mt-1.5 h-24 cursor-pointer" onPointerMove={(e) => setOver(spot(e))} onPointerLeave={() => setOver(null)} onClick={(e) => onPick(spot(e))}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={`Winning chances from ${Math.round(r.chances[0])}% to ${Math.round(r.chances[n])}%, ${r.mistakes.length} mistakes marked`}>
          <rect width={W} height={H} fill="var(--muted)" rx="6" />
          <path d={`${path}L${W} ${H}L0 ${H}Z`} fill="var(--graph-you)" opacity="0.35" />
          <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--border-strong)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
          <path d={path} fill="none" stroke="var(--graph-you)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <line x1={x(at)} x2={x(at)} y1="0" y2={H} stroke="var(--foreground)" strokeWidth="1.500" vectorEffect="non-scaling-stroke" />
        </svg>
        {r.mistakes.map((m) => <span key={m.ply} aria-hidden className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-[var(--bad)]" style={{ left: `${(m.ply / n) * 100}%`, top: `${(y(r.chances[m.ply]) / H) * 100}%` }} />)}
      </div>
    </figure>
  );
}

function Moves({ r, ply, onPick }: { r: Review; ply: number; onPick: (n: number) => void }) {
  const bad = new Map(r.mistakes.map((m) => [m.ply, m.grade]));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = box.current, el = b?.querySelector<HTMLElement>("[aria-current]");
    if (b && el) b.scrollTo({ top: el.offsetTop - b.clientHeight / 2, behavior: "smooth" });
  }, [ply]);
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden"><ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" /> All moves, in chess notation</summary>
      <div ref={box} className="relative mt-2 max-h-64 overflow-y-auto rounded-md border border-border p-2" tabIndex={0} aria-label="All moves">
        <ol className="grid grid-cols-[2.500rem_minmax(0,1fr)_minmax(0,1fr)] gap-y-0.5 sm:grid-cols-[2.500rem_minmax(0,8rem)_minmax(0,8rem)]">
          {Array.from({ length: Math.ceil(r.moves.length / 2) }, (_, i) => (
            <li key={i} className="contents">
              <span className="self-center pl-1 text-small text-muted-foreground tabular-nums">{i + 1}.</span>
              {[i * 2, i * 2 + 1].map((p) => r.moves[p] ? (
                <button key={p} type="button" aria-current={ply === p + 1 || undefined} onClick={() => onPick(bad.has(p) ? p : p + 1)}
                  className={cn("min-h-8 rounded-sm px-2 text-left hover:bg-muted", ply === p + 1 && "bg-muted font-semibold", bad.has(p) && "font-semibold text-bad")}>
                  {r.moves[p].san}{bad.has(p) ? (bad.get(p) === "blunder" ? "??" : bad.get(p) === "mistake" ? "?" : "?!") : ""}
                </button>
              ) : <span key={p} />)}
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}
