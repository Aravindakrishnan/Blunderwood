"use client";

import Link from "next/link";
import { Loader2, Square } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "./button";
import { cn } from "@/ui/cn";
import { Field, Input, Select } from "@/ui/field";
import { Volume2, VolumeX } from "lucide-react";
import { soundSample } from "@/lib/play-sound";
import { ThemeToggle } from "@/ui/theme-toggle";
import { useBlunderwood, type AppState, type Working } from "@/lib/use-blunderwood";
import { usePref } from "@/lib/use-pref";
import { to, useRoute, type Route } from "@/lib/use-route";
import { GO } from "@/landing/name-form";
import { AddGame } from "./add-game";
import { CoachSetup } from "./coach-setup";
import { YourData } from "./your-data";
import { Board } from "./board";
import { Games } from "./games";
import { Outcome, PuzzleBoard, Puzzles } from "./puzzles";
import { Piece } from "./pieces";
import { ReportView } from "./report";
import { Result } from "./result";

export const CLASS_LABEL: Record<string, string> = { all: "Any speed", bullet: "Bullet", blitz: "Blitz", rapid: "Rapid", daily: "Daily" };

export function App() {
  const g = useBlunderwood();
  const route = useRoute();
  const [savedModel, setModel] = usePref<string>("model", "");
  const model = g.models?.includes(savedModel) ? savedModel : g.models?.[0] ?? "";
  const [setup, setSetup] = useState(false);
  const showing = g.saved && !setup && !g.working;
  const { ready, review, models } = g;

  // Another screen or another game starts at its top; stepping through one game stays put.
  useEffect(() => { window.scrollTo(0, 0); }, [route.tab, route.game]);

  // A name typed on the front page: start at once, as soon as it's known which models there are.
  useEffect(() => {
    if (!ready || !models || !sessionStorage.getItem(GO)) return;
    sessionStorage.removeItem(GO);
    const name = localStorage.getItem("blunderwood-player") ?? "", n = Math.round(Number(localStorage.getItem("blunderwood-losses") ?? 10));
    void (async () => { if (await review(name, n >= 1 && n <= 50 ? n : 10, localStorage.getItem("blunderwood-class") ?? "all", model)) location.hash = to("report"); })();
  }, [ready, models, review, model]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 bg-field text-field-text">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-1 px-5 py-2.5">
          <Link href="/" className="flex h-11 items-center gap-2.5 text-[1.250rem] font-bold tracking-[-0.02em]" title="Blunderwood's front page">
            <span className="flex h-8 w-8 items-center justify-center bg-gold [clip-path:var(--pixel-s)]"><Piece type="n" color="b" className="h-7 w-7" /></span>
            Blunderwood
          </Link>
          {g.ready && <Tabs route={route} due={g.puzzles.length} full={!!showing} />}
          <div className="ml-auto flex items-center gap-1">
            <ModelPicker models={g.models} model={model} onPick={setModel} />
            <span className="[&_button]:h-11 [&_button]:w-11 [&_button]:text-field-muted [&_button:hover]:bg-field-soft [&_button:hover]:text-field-text flex"><SoundToggle /><ThemeToggle /></span>
          </div>
        </div>
      </header>

      <main className="w-full flex-1">
        {g.error && (
          <div className="mx-auto max-w-[1200px] px-5 pt-6">
            <Result tone="bad" title="That didn't work" actions={<button type="button" className="min-h-11 font-bold underline underline-offset-4" onClick={() => g.setError("")}>Close</button>}>{g.error}</Result>
          </div>
        )}
        {/* Kept while the engine works, so what you pasted is still there if you stop it. */}
        {route.tab === "add" && g.ready && <div hidden={!!g.working} className="mx-auto max-w-[1200px] px-5 py-8 sm:py-12"><AddGame g={g} model={model} route={route} /></div>}
        {route.tab === "add" && g.ready && !g.working ? null : showing && route.tab === "report" ? <ReportView g={g} model={model} onAgain={() => setSetup(true)} /> : !(showing && route.tab === "puzzles") && (
          <div className="mx-auto max-w-[1200px] px-5 py-8 sm:py-12">
            {!g.ready ? <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Opening your games</p>
              : g.working ? <Progress working={g.working} onStop={g.stopReview} />
                : showing ? <Games g={g} model={model} route={route} />
                  : <Start g={g} model={model} onDone={() => { setSetup(false); location.hash = to("report"); }} onBack={g.saved ? () => setSetup(false) : undefined} />}
          </div>
        )}
        {/* Kept when hidden, so a half-solved puzzle is still there when you come back. */}
        {showing && <div hidden={route.tab !== "puzzles"} className="mx-auto max-w-[1200px] px-5 py-8 sm:py-12"><Puzzles key={g.saved!.player} g={g} active={route.tab === "puzzles"} /></div>}
      </main>
      {g.ready && !g.working && <YourData g={g} />}
    </div>
  );
}

/** Sounds on or off, remembered. Turning them on lets you hear one. */
function SoundToggle() {
  const [sound, setSound] = usePref("sound", "on", ["on", "off"]);
  const label = sound === "on" ? "Turn sounds off" : "Turn sounds on";
  return (
    <button type="button" aria-label={label} title={label} className="inline-flex items-center justify-center rounded-md" onClick={() => { setSound(sound === "on" ? "off" : "on"); if (sound === "off") soundSample(); }}>
      {sound === "on" ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
    </button>
  );
}

function Tabs({ route, due, full }: { route: Route; due: number; full: boolean }) {
  // Before there's a report, only the two ways to begin.
  const tabs: [Route["tab"], string][] = full ? [["report", "Report"], ["games", "Games"], ["puzzles", due ? `Puzzles (${due})` : "Puzzles"], ["add", "Add game"]] : [["report", "Lost games"], ["add", "Add game"]];
  const on = full || route.tab === "add" ? route.tab : "report";
  return (
    <nav aria-label="Sections" className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
      {tabs.map(([id, label]) => (
        <a key={id} href={to(id)} aria-current={on === id ? "page" : undefined}
          className={cn("flex h-11 flex-1 items-center justify-center px-4 text-body font-bold whitespace-nowrap transition-colors [clip-path:var(--pixel-s)] focus-visible:-outline-offset-6 focus-visible:outline-current sm:flex-none max-sm:px-1.5 max-sm:text-small", on === id ? "bg-gold text-[#161616]" : "text-field-muted hover:bg-field-soft hover:text-field-text")}>{label}</a>
      ))}
    </nav>
  );
}

function ModelPicker({ models, model, onPick }: { models: string[] | null; model: string; onPick: (id: string) => void }) {
  if (!models?.length) return null;
  return (
    <div className="flex items-center gap-2.5"><span className="text-small font-semibold text-field-muted max-md:hidden" aria-hidden>Coach</span><div className="w-28 text-foreground sm:w-52">
      <Select value={model} onChange={(e) => onPick(e.target.value)} aria-label="Coach's model" title="Who explains your mistakes">
        {models.map((m) => <option key={m} value={m}>{m}</option>)}
      </Select>
    </div></div>
  );
}

const SAMPLE = { fen: "r1bq2kr/pppp2pp/2n5/2b1p2Q/2B5/8/PPP2PPP/R1B1K2R w KQ - 0 1", solution: ["h5f7"] };

function Start({ g, model, onDone, onBack }: { g: AppState; model: string; onDone: () => void; onBack?: () => void }) {
  const [saved, setSaved] = usePref<string>("player", "");
  const [typed, setTyped] = useState<string | null>(null);
  const [losses, setLosses] = usePref<string>("losses", "10");
  const [cls, setCls] = usePref("class", "all", ["all", "bullet", "blitz", "rapid", "daily"]);
  const name = typed ?? saved;
  const n = Math.round(Number(losses));
  const ok = /^[A-Za-z0-9_-]{2,30}$/.test(name.trim()) && n >= 1 && n <= 50;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ok) return;
    setSaved(name.trim());
    if (await g.review(name.trim(), n, cls, model)) onDone();
  }
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-16">
      <div className="min-w-0 max-w-xl">
        <h1 className="text-[clamp(2.250rem,5vw,3.500rem)] leading-[1.06] font-bold tracking-[-0.03em]">Learn from the games you lost</h1>
        <p className="mt-4 text-body-lg text-muted-foreground">Give your chess.com username. A chess engine goes through your last losses, finds the habits that cost you, and turns your own mistakes into puzzles.</p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <Field label="chess.com username" htmlFor="player">
            <Input id="player" placeholder="Type your username" value={name} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={30} className="h-11 text-body-lg" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Lost games to review" htmlFor="losses">
              <Input id="losses" type="number" placeholder="1 to 50" inputMode="numeric" min={1} max={50} value={losses} onChange={(e) => setLosses(e.target.value)} className="h-11" />
            </Field>
            <Field label="Game speed" htmlFor="class">
              <Select id="class" value={cls} onChange={(e) => setCls(e.target.value as typeof cls)} className="h-11">
                {Object.entries(CLASS_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </Select>
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={!ok} size="lg">Review my losses</Button>
            {onBack && <Button type="button" variant="ghost" size="lg" onClick={onBack}>Back to the report</Button>}
          </div>
          <p className="text-small text-muted-foreground">
            Up to 50 games; about 3 seconds each.{model && ` ${model} writes the advice, on this computer.`}
          </p>
          <p className="text-body">Have one game to look at? <a href={to("add")} className="font-semibold underline underline-offset-4">Add it as a PGN</a>, from any site.</p>
        </form>
        {!model && <div className="mt-8 border-t border-border pt-5"><CoachSetup g={g} /></div>}
        {g.players.length > 0 && (
          <div className="mt-8 border-t border-border pt-5">
            <p className="text-small font-medium">Reviewed before</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {g.players.slice(0, 8).map((p) => <Button key={p} variant="secondary" onClick={() => void g.open(p).then((yes) => { if (yes) { setSaved(p); onDone(); } }).catch((e: Error) => g.setError(e.message))}>{p}</Button>)}
            </div>
          </div>
        )}
      </div>
      <div className="mx-auto w-full max-w-[440px]">
        <PuzzleBoard puzzle={{ fen: SAMPLE.fen, color: "w", solution: SAMPLE.solution }} render={(s) => (
          <Outcome s={s} goal="Try one: checkmate in one move" about="You play White. Tap a piece, then where it should go." answer="Checkmate. Your own puzzles come from your own games." />
        )} />
      </div>
    </div>
  );
}

function Progress({ working, onStop }: { working: NonNullable<Working>; onStop: () => void }) {
  const games = working.step === "engine" ? working.games : [];
  const all = games.length ? games.reduce((n, x) => n + x.part, 0) / games.length : 0;
  const done = games.filter((x) => x.part >= 1).length;
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:gap-16">
      <div>
        <h1 className="text-title font-bold">{working.step === "games" ? "Getting your games from chess.com" : games.length === 1 ? "Going through your game" : "Going through your games"}</h1>
        <p className="mt-2 text-body-lg text-muted-foreground" aria-live="polite">{games.length === 1 ? "The engine looks at every position, then longer at your mistakes." : games.length ? `${done} of ${games.length} finished` : "Newest first, until there are enough losses."}</p>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Review" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(all * 100)}>
          <div className="h-full rounded-full bg-[var(--good)] transition-[width] duration-200" style={{ width: `${Math.max(2, all * 100)}%` }} />
        </div>
        {games.length > 0 && (
          <ul className="mt-6 grid gap-x-8 sm:grid-cols-2">
            {games.map((x, i) => (
              <li key={i} className="flex h-10 items-center justify-between gap-3 border-b border-border">
                <span className="truncate font-medium">{x.name}</span>
                <span className="shrink-0 text-small text-muted-foreground tabular-nums">{x.part >= 1 ? "Done" : x.part > 0 ? `${Math.round(x.part * 100)}%` : "Waiting"}</span>
              </li>
            ))}
          </ul>
        )}
        <Button variant="secondary" className="mt-6" onClick={onStop}><Square className="h-3 w-3" fill="currentColor" /> Stop</Button>
      </div>
      <div className="mx-auto w-full max-w-[400px]"><Board fen={working.step === "engine" ? working.fen : "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"} side="w" label="The position being looked at" silent /></div>
    </div>
  );
}
