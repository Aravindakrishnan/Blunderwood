"use client";

import { Lightbulb, Loader2, Square, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Chess } from "chess.js";
import { Button } from "./button";
import { cn } from "@/ui/cn";
import { Field, Input, Select } from "@/ui/field";
import { play, sayLine, toSan } from "@/lib/chess/position";
import { THEMES, type Color, type Puzzle, type Theme } from "@/lib/chess/types";
import type { AppState } from "@/lib/use-blunderwood";
import { soundResult } from "@/lib/play-sound";
import { usePref } from "@/lib/use-pref";
import { Board } from "./board";
import { Result } from "./result";

type State = "play" | "wrong" | "reply" | "solved" | "shown";
/** What to tell you while it's still your turn. */
type Note = "wrong" | "right" | "piece" | "square" | null;
export type Solving = { state: State; clean: boolean; note: Note; hint: () => void; show: () => void };

/** One puzzle on a board: checks your moves, answers for the other side, and gives hints. */
export function PuzzleBoard({ puzzle, onDone, render }: { puzzle: Pick<Puzzle, "fen" | "color" | "solution">; onDone?: (clean: boolean) => void; render: (s: Solving) => ReactNode }) {
  const { fen: start, color, solution } = puzzle;
  const [fen, setFen] = useState(start);
  const [step, setStep] = useState(0);
  const [state, setState] = useState<State>("play");
  const [clean, setClean] = useState(true);
  const [hints, setHints] = useState(0);
  const [note, setNote] = useState<Note>(null);
  const [last, setLast] = useState<[string, string] | null>(null);
  const [timers] = useState(() => new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => () => timers.forEach(clearTimeout), [timers]);
  const later = (ms: number, f: () => void) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };
  const put = (from: string, uci: string) => { const c = new Chess(from); play(c, uci); setFen(c.fen()); setLast([uci.slice(0, 2), uci.slice(2, 4)]); return c; };

  function move(uci: string) {
    if (state !== "play") return;
    const c = put(fen, uci);
    // Any checkmate is a right answer.
    if (uci !== solution[step] && !c.isCheckmate()) {
      const before = last;
      setState("wrong");
      setNote("wrong");
      soundResult(false);
      setClean(false);
      later(750, () => { setFen(fen); setLast(before); setState("play"); });
      return;
    }
    setHints(0);
    const reply = solution[step + 1];
    if (!reply || c.isCheckmate()) { setState("solved"); soundResult(true); onDone?.(clean); return; }
    setState("reply");
    setNote("right");
    later(480, () => { put(c.fen(), reply); setStep(step + 2); setState("play"); });
  }
  function show() {
    if (state !== "play") return;
    setState("shown");
    onDone?.(false);
    let at = fen;
    solution.slice(step).forEach((u, i) => later(350 + i * 800, () => { at = put(at, u).fen(); }));
  }
  return (
    <div>
      <div className={cn("framed", state === "wrong" && "nope")} data-tone={state === "solved" || state === "reply" ? "good" : state === "wrong" || (state === "play" && note === "wrong") ? "bad" : state === "shown" || (state === "play" && hints) ? "tip" : undefined}>
        <Board fen={fen} side={color} last={last} onMove={state === "play" ? move : undefined}
          hint={state === "play" && hints ? solution[step].slice(hints > 1 ? 2 : 0, hints > 1 ? 4 : 2) : null} label={`Puzzle, ${color === "w" ? "White" : "Black"} to move`} />
      </div>
      {render({ state, clean, note, hint: () => { const n = Math.min(2, hints + 1); setHints(n); setNote(n > 1 ? "square" : "piece"); setClean(false); }, show })}
    </div>
  );
}

const cap = (s: string) => s && s[0].toUpperCase() + s.slice(1);
/** The answer as steps anyone can follow. */
export function Answer({ p }: { p: Pick<Puzzle, "fen" | "solution"> }) {
  const steps = sayLine(p.fen, toSan(p.fen, p.solution, 9));
  if (steps.length === 1) return <b className="font-semibold">{cap(steps[0])}.</b>;
  return <ol className="space-y-0.5">{steps.map((x, i) => <li key={i}><b className="font-semibold">{i % 2 ? "They play:" : "You play:"}</b> {x}</li>)}</ol>;
}

/** What just happened on a puzzle board, in one clear panel under it. */
export function Outcome({ s, goal, about, answer, className }: { s: Solving; goal: string; about: ReactNode; answer: ReactNode; className?: string }) {
  const panel = s.state === "solved" ? <Result key="solved" tone="good" title={s.clean ? "Correct, on your first try" : "Correct, you solved it"}>{answer}</Result>
    : s.state === "shown" ? <Result key="shown" tone="tip" title="Here is the answer">{answer}</Result>
      : s.note === "wrong" ? <Result key="wrong" tone="bad" title="Not that move">Your piece is back. Try another move, or take a hint.</Result>
        : s.note === "right" ? <Result key="right" tone="good" title="Right move">Your opponent answers. Now find your next move.</Result>
          : s.note ? <Result key={s.note} tone="tip" title="Hint">{s.note === "piece" ? "Move the piece on the yellow square." : "Move it to the yellow square."}</Result> : null;
  return (
    <div className={cn("mt-5 min-h-24", className)} aria-live="polite">
      {panel ?? <><p className="text-[1.313rem] leading-snug font-bold tracking-[-0.015em]">{goal}</p><p className="mt-1 text-body-lg opacity-80">{about}</p></>}
    </div>
  );
}

const name = (c: Color) => (c === "w" ? "White" : "Black");
const LEVEL = { 1: "Easy", 2: "Medium", 3: "Hard" } as const;

/** What to do next: missed ones that are due, then new ones, then solved ones whose day has come. */
function queue(list: Puzzle[], theme: Theme | "all", now: number): Puzzle[] {
  const rank = (p: Puzzle) => (p.tries && !p.streak ? 0 : p.tries ? 2 : 1);
  return list.filter((p) => (theme === "all" || p.themes.includes(theme)) && (!p.tries || p.due <= now)).sort((a, b) => rank(a) - rank(b) || a.createdAt - b.createdAt);
}

export function Puzzles({ g, active }: { g: AppState; active: boolean }) {
  const [theme, setTheme] = usePref<Theme | "all">("practise", "all", ["all", ...(Object.keys(THEMES) as Theme[])]);
  const [count, setCount] = usePref<string>("count", "10");
  const [picked, setPicked] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const n = Math.round(Number(count));
  const todo = queue(g.puzzles, theme, now);
  const current = g.puzzles.find((p) => p.id === picked) ?? todo[0] ?? null;
  const shown = g.puzzles.filter((p) => theme === "all" || p.themes.includes(theme));
  const solvedOnce = g.puzzles.filter((p) => p.solved > 0).length;
  const done = g.puzzles.filter((p) => p.tries > 0).length;

  const next = useCallback((after?: string) => {
    const t = Date.now();
    setNow(t);
    const list = queue(g.puzzles, theme, t);
    // The one after this, so skipping goes on through the list.
    const i = list.findIndex((p) => p.id === after);
    setPicked((list[i + 1] ?? list.find((p) => p.id !== after))?.id ?? null);
    setRun((x) => x + 1);
  }, [g.puzzles, theme]);
  const pick = (id: string) => { setPicked(id); setRun((x) => x + 1); };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:gap-12">
      <div className="mx-auto w-full max-w-[540px]">
        {current ? (
          <PuzzleBoard key={`${current.id}-${run}`} puzzle={current} onDone={(clean) => { setPicked(current.id); g.answer(current.id, clean); }} render={(s) => (
            <Panel p={current} s={s} active={active} more={todo.some((p) => p.id !== current.id)} onNext={() => next(current.id)} onAgain={() => pick(current.id)} onDrop={() => { g.drop(current.id); next(current.id); }} />
          )} />
        ) : (
          <div className="flex aspect-square w-full flex-col items-center justify-center rounded-md bg-muted p-8 text-center">
            {g.making ? <><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /><p className="mt-3 text-subheading">Making your first puzzle</p></> : (
              <>
                <p className="text-subheading">{shown.length ? "All done for now" : "No puzzles here yet"}</p>
                <p className="mt-1 max-w-[34ch] text-muted-foreground">{shown.length ? "Solved ones come back in a day or more. Make some new ones, or pick any from the list." : "Choose how many you want and make them from your own games."}</p>
              </>
            )}
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-8">
        <section>
          <h1 className="text-[clamp(2rem,4vw,2.750rem)] leading-[1.08] tracking-[-0.03em] font-bold">Puzzles from your games</h1>
          <p className="mt-2 max-w-[56ch] text-body-lg text-muted-foreground">Find the best move in positions from your own games. Each puzzle has one right answer.</p>
        </section>
        <form className="rounded-lg bg-muted p-6" onSubmit={(e) => { e.preventDefault(); if (n >= 1 && n <= 200) void g.make(n, theme); }}>
          <div className="grid grid-cols-[6.500rem_minmax(0,1fr)] gap-4">
            <Field label="How many" htmlFor="count"><Input id="count" type="number" placeholder="1 to 200" inputMode="numeric" min={1} max={200} value={count} onChange={(e) => setCount(e.target.value)} disabled={!!g.making} /></Field>
            <Field label="What to practise" htmlFor="theme">
              <Select id="theme" value={theme} onChange={(e) => { setTheme(e.target.value as Theme | "all"); setPicked(null); setRun((x) => x + 1); }} disabled={!!g.making}>
                <option value="all">A mix</option>
                {Object.entries(THEMES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </Select>
            </Field>
          </div>
          {g.making ? (
            <div className="mt-4" aria-live="polite">
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium tabular-nums">{g.making.found} of {g.making.wanted} made</p>
                <Button type="button" variant="secondary" onClick={g.stopMaking}><Square className="h-3 w-3" fill="currentColor" /> Stop</Button>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-card" aria-hidden><div className="h-full rounded-full bg-[var(--gold)] transition-[width] duration-300" style={{ width: `${(g.making.found / g.making.wanted) * 100}%` }} /></div>
              <p className="mt-2 text-small text-muted-foreground tabular-nums">{g.making.tried} positions looked at. You can start solving now.</p>
            </div>
          ) : <Button type="submit" className="mt-4" disabled={!(n >= 1 && n <= 200)}>Make {n >= 1 && n <= 200 ? n : ""} puzzle{n === 1 ? "" : "s"}</Button>}
          {g.made && !g.making && (
            <Result key={`${g.made.found}-${g.puzzles.length}`} className="mt-4" tone={g.made.found >= g.made.wanted ? "good" : "tip"} title={g.made.found ? `${g.made.found} new ${g.made.found === 1 ? "puzzle is" : "puzzles are"} ready` : "No new puzzles this time"}>
              {g.made.found >= g.made.wanted ? "They are in the list, and the board shows the next one to solve." : g.made.stopped ? "You stopped it. What was made is in the list." : theme === "all" ? "That was all it could find. Try again, or review more games." : "This kind is rare in your games. Try again, or make a mix."}
            </Result>
          )}
        </form>
        {shown.length > 0 && (
          <section>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-subheading">{theme === "all" ? "All puzzles" : THEMES[theme]}</h2>
              <p className="text-small text-muted-foreground tabular-nums">{done ? `${solvedOnce} of ${done} tried solved without help` : `${todo.length} to solve`}</p>
            </div>
            <ul className="mt-3 max-h-72 divide-y divide-border overflow-y-auto border-y border-border">
              {[...shown].reverse().map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => pick(p.id)} aria-current={p.id === current?.id || undefined} className={cn("flex min-h-12 w-full items-center gap-3 px-2 py-2 text-left hover:bg-muted", p.id === current?.id && "bg-muted")}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.mateIn ? checkmateIn(p.mateIn) : THEMES[p.themes[0]] ?? "Find the best move"}</span>
                      <span className="block truncate text-small text-muted-foreground">{sourceShort(p)}</span>
                    </span>
                    <span className="shrink-0 text-small text-muted-foreground">{LEVEL[p.level]}</span>
                    <span className={cn("w-14 shrink-0 text-right text-small font-medium", !p.tries ? "text-muted-foreground" : p.streak ? "text-good" : "text-bad")}>{!p.tries ? "New" : p.streak ? "Solved" : "Missed"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

const checkmateIn = (n: number) => (n === 1 ? "Checkmate in one move" : `Checkmate in ${n} moves`);
const sourceShort = (p: Puzzle) => (p.source === "mine" ? `You missed it against ${p.from.opponent}` : p.source === "theirs" ? `${p.from.opponent} had this against you` : `New, from your game with ${p.from.opponent}`);

function Panel({ p, s, active, more, onNext, onAgain, onDrop }: { p: Puzzle; s: Solving; active: boolean; more: boolean; onNext: () => void; onAgain: () => void; onDrop: () => void }) {
  const over = s.state === "solved" || s.state === "shown";
  const goal = p.mateIn ? checkmateIn(p.mateIn) : p.themes.includes("defence") && !p.themes.includes("material") ? "Find the only move that saves you" : "Find the best move";
  const played = p.from.played ? sayLine(p.fen, [p.from.played])[0] : "";
  useEffect(() => {
    if (!over || !active || !more) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Enter" && !(e.target as HTMLElement).closest("a, button, input, [role=combobox]")) onNext(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [over, active, more, onNext]);
  return (
    <div>
      <Outcome s={s} goal={goal} about={`You play ${name(p.color)}. ${sourceShort(p)}. ${LEVEL[p.level]}.`} answer={<Answer p={p} />} />
      {over && <p className="mt-3 text-muted-foreground">{played ? `In the game you played ${played}. ` : ""}{p.from.url && <a className="font-medium text-foreground underline underline-offset-4" href={p.from.url} target="_blank" rel="noopener noreferrer">Open the game</a>}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {over ? (
          <>
            {more && <Button onClick={onNext}>Next puzzle</Button>}
            <Button variant="secondary" onClick={onAgain}>Do it again</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={s.hint} disabled={s.state !== "play"}><Lightbulb className="h-4 w-4" /> Hint</Button>
            <Button variant="secondary" onClick={s.show} disabled={s.state !== "play"}>Show the answer</Button>
            {more && <Button variant="ghost" onClick={onNext}>Skip</Button>}
          </>
        )}
        <Button size="icon" className="touch-hit ml-auto" variant="ghost" onClick={onDrop} aria-label="Remove this puzzle" title="Remove this puzzle"><Trash2 className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
