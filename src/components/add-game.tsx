"use client";

import { FileUp, Trash2 } from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { cn } from "@/ui/cn";
import { Field, Select, Textarea } from "@/ui/field";
import { FORMATS, PgnError, formatWords, nameOf, readGame, splitGames, toGame, type Read } from "@/lib/chess/pgn";
import { endedFor, keyMistake } from "@/lib/chess/report";
import { KINDS, type Color } from "@/lib/chess/types";
import type { AppState } from "@/lib/use-blunderwood";
import { usePref } from "@/lib/use-pref";
import { to, type Route } from "@/lib/use-route";
import { Board, BoardPicture } from "./board";
import { Button } from "./button";
import { Game } from "./games";
import { Result } from "./result";

const H1 = "text-[clamp(2rem,4vw,2.750rem)] leading-[1.08] tracking-[-0.03em] font-bold";
const EXAMPLE = `[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Date "1851.06.21"]
[Result "1-0"]
[Opening "King's Gambit"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5
8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8
15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6
21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`;

/** Games you bring yourself: paste one, say which side was yours, and get the same review as a lost game. */
export function AddGame({ g, model, route }: { g: AppState; model: string; route: Route }) {
  const o = route.game === null ? null : g.own[route.game];
  if (!o) return <AddForm g={g} />;
  const r = o.review;
  return (
    <Game key={r.game.id} r={r} tab="add" index={route.game!} ply={Math.min(route.ply ?? 0, r.moves.length)} model={model}
      noteOf={(m) => o.notes[m.ply]} onExplain={(m) => g.explainOwn(model, r, m)}>
      <div className="flex flex-wrap gap-2 border-t border-border pt-6">
        {g.saved && <Button variant="secondary" disabled={!!g.making} onClick={() => { void g.make(5, "all", [r]); location.hash = to("puzzles"); }}>Make 5 puzzles from this game</Button>}
        <Remove onRemove={() => { g.dropOwn(r.game.id); location.hash = to("add"); }} />
      </div>
    </Game>
  );
}

function Remove({ onRemove }: { onRemove: () => void }) {
  const [sure, setSure] = useState(false);
  return <Button variant="ghost" onClick={() => (sure ? onRemove() : setSure(true))} onBlur={() => setSure(false)}><Trash2 className="h-4 w-4" /> {sure ? "Press again to remove it" : "Remove this game"}</Button>;
}

type Looked = { games: { read: Read | null; error: string; title: string }[] } | null;
function look(text: string): Looked {
  if (!text.trim()) return null;
  return { games: splitGames(text).slice(0, 200).map((t, i) => {
    try {
      const read = readGame(t);
      const when = (read.tags.UTCDate ?? read.tags.Date ?? "").replace(/\?/g, "").replace(/\.+$/, "");
      return { read, error: "", title: `${nameOf(read, "w") || "White"} against ${nameOf(read, "b") || "Black"}${when ? `, ${when.replace(/\./g, "-")}` : ""}` };
    } catch (e) {
      return { read: null, error: e instanceof PgnError ? e.message : "This game can't be read.", title: `Game ${i + 1}, can't be read` };
    }
  }) };
}

function AddForm({ g }: { g: AppState }) {
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const [side, setSide] = useState<Color | null>(null);
  const [format, setFormat] = useState("");
  const [over, setOver] = useState(false);
  const [fileError, setFileError] = useState("");
  const [me] = usePref<string>("player", "");
  const file = useRef<HTMLInputElement>(null);
  const late = useDeferredValue(text);
  const looked = useMemo(() => look(late), [late]);
  const game = looked?.games[Math.min(at, looked.games.length - 1)] ?? null;
  const read = game?.read ?? null;
  const put = (t: string) => { setText(t); setAt(0); setSide(null); setFormat(""); setFileError(""); };
  async function take(f?: File | null) {
    if (!f) return;
    if (f.size > 3_000_000) { setFileError("That file is too big. Up to 3 MB works."); return; }
    put(await f.text());
  }

  // Yours is the side with your name; if neither has it, the side that lost.
  const names = read && { w: nameOf(read, "w"), b: nameOf(read, "b") };
  const guess: Color = names && me && names.b.toLowerCase() === me.toLowerCase() ? "b" : names && me && names.w.toLowerCase() === me.toLowerCase() ? "w" : read?.score === "1-0" ? "b" : "w";
  const color = side ?? guess;
  const written = read ? formatWords(read.tags.TimeControl ?? "") : "";
  const ready = read && toGame(read, color, format || undefined);

  async function submit() {
    const r = ready && (await g.reviewOwn(ready));
    if (r) location.hash = to("add", 0, keyMistake(r)?.ply ?? 0);
  }
  return (
    <div className="space-y-16">
      <section>
        <h1 className={H1}>Add a game</h1>
        <p className="mt-2 max-w-[62ch] text-body-lg text-muted-foreground">Paste any game, won or lost, from any site. The engine finds your mistakes, shows the better moves, and lets you try them.</p>
        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:gap-16">
          <div className="space-y-6">
            <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { if (!e.dataTransfer.files.length) { setOver(false); return; } e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}>
              <Field label="Your game (PGN)" htmlFor="pgn">
                <Textarea id="pgn" value={text} onChange={(e) => put(e.target.value)} spellCheck={false} autoComplete="off" rows={9} placeholder={"Paste your game here. For example:\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5"}
                  className={cn("min-h-56 text-body-lg", over && "outline-3 outline-gold")} />
              </Field>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button variant="secondary" onClick={() => file.current?.click()}><FileUp className="h-4 w-4" /> Open a PGN file</Button>
                <Button variant="ghost" onClick={() => put(text ? "" : EXAMPLE)}>{text ? "Clear" : "Try a famous game"}</Button>
                <input ref={file} type="file" accept=".pgn,.txt,application/x-chess-pgn,text/plain" className="hidden" aria-label="PGN file" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} />
              </div>
            </div>
            {!text && (
              <details className="group rounded-lg bg-muted px-5 py-2">
                <summary className="flex min-h-11 cursor-pointer items-center font-bold">Where do I find the PGN?</summary>
                <ul className="list-disc space-y-1.5 pb-4 pl-5 text-body-lg">
                  <li><b className="font-bold">Chess.com:</b> open the game, press Share, then PGN, and copy it.</li>
                  <li><b className="font-bold">Lichess:</b> open the game, choose Share and export, and copy or download the PGN.</li>
                  <li><b className="font-bold">On paper:</b> type the moves, such as 1. e4 e5 2. Nf3 Nc6.</li>
                </ul>
              </details>
            )}
            {(fileError || game?.error) && <Result key={fileError || game!.error} tone="bad" title="This game can't be read" follow={false}>{fileError || game!.error}</Result>}
            {looked && looked.games.length > 1 && (
              <Field label={`Which of the ${looked.games.length} games?`} htmlFor="which">
                <Select id="which" value={String(Math.min(at, looked.games.length - 1))} onChange={(e) => { setAt(Number(e.target.value)); setSide(null); setFormat(""); }} className="h-11">
                  {looked.games.map((x, i) => <option key={i} value={i}>{x.title}</option>)}
                </Select>
              </Field>
            )}
            {read && ready && (
              <div className="pop space-y-6">
                <fieldset>
                  <legend className="text-small font-medium">Which side were you?</legend>
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                    {(["w", "b"] as const).map((c) => (
                      <button key={c} type="button" aria-pressed={color === c} onClick={() => setSide(c)}
                        className={cn("flex min-h-14 items-center gap-3 px-5 text-left font-bold transition-colors [clip-path:var(--pixel-s)] focus-visible:-outline-offset-6", color === c ? "bg-gold text-[#161616]" : "bg-muted hover:bg-border")}>
                        <span aria-hidden className={cn("h-5 w-5 shrink-0 rounded-[4px] border-2 border-[#161616]", c === "w" ? "bg-white" : "bg-[#161616] outline-1 outline-white/50")} />
                        <span className="min-w-0"><span className="block truncate">{names![c] || (c === "w" ? "White" : "Black")}</span>{names![c] && <span className="block text-small font-medium opacity-75">{c === "w" ? "White" : "Black"}</span>}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <Field label="Game format" htmlFor="format" help="How much time you had. With the clock in the PGN, Blunderwood also sees where you rushed.">
                  <Select id="format" value={format} onChange={(e) => setFormat(e.target.value)} className="h-11">
                    <option value="">{written ? `From the PGN: ${written}` : "The PGN doesn't say"}</option>
                    {FORMATS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                  </Select>
                </Field>
                <Button size="lg" onClick={() => void submit()}>Analyse this game</Button>
              </div>
            )}
          </div>
          <div className="mx-auto w-full max-w-[400px]">
            <Board silent fen={read ? read.moves.at(-1)!.after : "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"} side={color} label="How the game ended" />
            <p className="mt-3 text-center text-muted-foreground" aria-live="polite">
              {read && ready ? `${Math.ceil(read.moves.length / 2)} moves. You played ${color === "w" ? "White" : "Black"}${endedFor(ready)}.` : "Your game's last position shows here."}
            </p>
          </div>
        </div>
      </section>
      {g.own.length > 0 && (
        <section aria-labelledby="own">
          <h2 id="own" className="text-[clamp(1.625rem,3vw,2.125rem)] leading-tight font-bold tracking-[-0.025em]">Your own games</h2>
          <ul className="mt-6 divide-y divide-border border-y border-border">
            {g.own.map(({ review: r }, i) => {
              const m = keyMistake(r);
              return (
                <li key={r.game.id}>
                  <a href={to("add", i, m?.ply)} className="group grid grid-cols-[96px_minmax(0,1fr)] items-center gap-5 py-5 sm:grid-cols-[120px_minmax(0,1fr)_auto]">
                    <BoardPicture fen={m?.fen ?? r.startFen} side={r.game.color} bad={m?.uci} good={m?.bestUci} />
                    <span className="min-w-0">
                      <span className="block truncate text-[1.250rem] font-bold tracking-[-0.015em]">Against {r.game.opponent.name}</span>
                      <span className="mt-0.5 block text-muted-foreground">You played {r.game.color === "w" ? "White" : "Black"}{endedFor(r.game)}.</span>
                      <span className="mt-1 block text-body-lg">{m ? `${r.mistakes.length === 1 ? "1 mistake" : `${r.mistakes.length} mistakes`}. The biggest: ${KINDS[m.kind].label.toLowerCase()}, on move ${Math.floor(m.ply / 2) + 1}.` : "No big mistake."}</span>
                    </span>
                    <span className="inline-flex min-h-11 items-center justify-center bg-muted px-5 font-bold transition-colors [clip-path:var(--pixel-s)] group-hover:bg-gold group-hover:text-[#161616] max-sm:col-span-2">Open</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
