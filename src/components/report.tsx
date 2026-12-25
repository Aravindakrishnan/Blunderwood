"use client";

import { Chess } from "chess.js";
import { ChevronDown } from "lucide-react";
import { useMemo, type CSSProperties } from "react";
import { cn } from "@/ui/cn";
import { Board, BoardPicture } from "./board";
import { Button, ButtonLink } from "./button";
import { Result, Told } from "./result";
import { Bars, LossLines, MistakeMap, Pace } from "./viz";
import { play } from "@/lib/chess/position";
import { HOW, change, headline, reportOf, rival, story, type Habit } from "@/lib/chess/report";
import { KINDS, type Mistake, type Review } from "@/lib/chess/types";
import type { AppState } from "@/lib/use-blunderwood";
import { to } from "@/lib/use-route";
import { setPref } from "@/lib/use-pref";
import { CoachSetup } from "./coach-setup";

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const times = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const H2 = "text-[1.750rem] leading-tight font-bold tracking-[-0.025em]";
const H3 = "text-[1.250rem] leading-snug font-bold tracking-[-0.015em]";

/** What you did in red, what was better in green, said in words under the board. */
function Shown({ review, m }: { review: Review; m: Mistake }) {
  return (
    <Board fen={m.fen} side={review.game.color} label={`Your game against ${review.game.opponent.name}, move ${moveOf(m)}. ${tale(m)}`}
      arrows={[{ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), tone: "bad" }, { from: m.bestUci.slice(0, 2), to: m.bestUci.slice(2, 4), tone: "good" }]} />
  );
}
/** The two things to know to read any board here. */
export function BoardHelp() {
  return (
    <p className="mt-2 max-w-[68ch] text-body-lg text-muted-foreground">
      <b className="font-bold text-bad">Red arrow:</b> what you played. <b className="font-bold text-good">Green arrow:</b> what was better. A name like c4 is a square: column c, row 4, as written on the edge of the board.
    </p>
  );
}
const moveOf = (m: Mistake) => Math.floor(m.ply / 2) + 1;
const tale = (m: Mistake) => { const t = story(m); return [t.you, t.then].filter(Boolean).join(" "); };

export function ReportView({ g, model, onAgain }: { g: AppState; model: string; onAgain: () => void }) {
  const s = g.saved!;
  const r = useMemo(() => reportOf(s.reviews), [s.reviews]);
  const ends = s.reviews.map((x) => x.game.endedAt);
  const example = (h: Habit) => { const e = h.examples[0]; return { at: e.review, review: s.reviews[e.review], m: s.reviews[e.review].mistakes[e.mistake] }; };
  const top = r.habits[0], eg = top && example(top);
  const next = r.habits.slice(1, 4), rest = r.habits.slice(4);
  const open = (review: number, ply: number) => { location.hash = to("games", review, ply); };
  const practise = (h?: Habit) => () => { if (h) setPref("practise", KINDS[h.kind].theme); };
  const often = (h: Habit) => (h.decided ? `This cost you ${h.decided} of these ${times(r.losses, "game")}` : `Happened ${times(h.count, "time")}, but never lost a game by itself`);
  const phase = (Object.entries(r.phases) as [string, number][]).sort((a, b) => b[1] - a[1])[0];
  const paced = s.reviews.flatMap((x) => x.mistakes).filter((m) => m.spent !== null).length >= 3;
  const fav = r.openings[0];

  const noticed: [string, string][] = [];
  if (r.thrown) noticed.push([`You were clearly winning ${r.thrown} of these ${times(r.losses, "game")}`, "When you're ahead, slow down. Before each move, check what they could take or attack."]);
  if (r.timed && r.rushed / r.timed >= 0.25) noticed.push(["You play too fast", `${r.rushed} of your ${times(r.timed, "mistake")} took only a few seconds, with plenty of time left. Pause before you take anything.`]);
  if (r.timed && r.lowTime / r.timed >= 0.2) noticed.push(["You run short of time", `${r.lowTime} of your ${times(r.timed, "mistake")} came with the clock nearly out. Spend less time early on.`]);
  if (r.mistakes >= 3 && phase[1] / r.mistakes >= 0.5) noticed.push([`Most mistakes come ${{ opening: "in the first 10 moves", middlegame: "in the middle of the game", endgame: "when few pieces are left" }[phase[0]]}`, `${phase[1]} of ${r.mistakes}. That's the part to be most careful in.`]);
  if (fav?.count > 1) noticed.push(["One way of starting gives you trouble", `You lost ${fav.count} games that began the same way as ${fav.color === "w" ? "White" : "Black"}. It is called the ${fav.name}, so you can look it up.`]);

  return (
    <>
      <section className="bg-field text-field-text">
        <div className="mx-auto max-w-[1200px] px-5 pt-6 pb-12 sm:pt-8 lg:pb-16">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-field-muted">
            <span><b className="font-bold text-field-text">{s.player}</b>, last {s.reviews.length === 1 ? "lost game" : `${s.reviews.length} lost games`}, {day(Math.min(...ends))} to {day(Math.max(...ends))}</span>
            <button type="button" onClick={onAgain} className="min-h-11 font-semibold text-field-text underline decoration-field-muted underline-offset-4 hover:decoration-current">Change or refresh</button>
          </p>
          <div className="mt-6 grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,430px)] lg:gap-16">
            <div>
              {top && <p className="text-[1.125rem] font-bold text-gold">Your biggest problem</p>}
              <h1 className="mt-2 text-[clamp(2.250rem,4.800vw,3.750rem)] leading-[1.06] font-bold tracking-[-0.035em] text-balance">{headline(r)}</h1>
              {top ? (
                <>
                  <p className="mt-5 max-w-[46ch] text-[1.188rem] leading-relaxed"><b className="font-bold">{often(top)}.</b> <span className="text-field-muted">{KINDS[top.kind].what}</span></p>
                  <div className="mt-6 max-w-[30rem] rounded-lg bg-field-soft px-5 py-4">
                    <h2 className="font-bold text-gold">Try this in your next game</h2>
                    <p className="mt-1 text-[1.125rem] leading-relaxed">{KINDS[top.kind].tip}</p>
                  </div>
                  <div className="mt-7 flex flex-wrap gap-2.5">
                    <ButtonLink variant="gold" size="lg" href={to("puzzles")} onClick={practise(top)}>Practise with puzzles</ButtonLink>
                    <ButtonLink variant="field" size="lg" href={to("games", eg.at, eg.m.ply)}>See it in my game</ButtonLink>
                  </div>
                </>
              ) : <p className="mt-5 max-w-[46ch] text-[1.188rem] leading-relaxed text-field-muted">The engine found no big mistakes. The games ended another way: {r.how.map((h) => `${(HOW[h.how] ?? "lost").toLowerCase()} (${h.count})`).join(", ")}.</p>}
            </div>
            {eg && (
              <figure className="mx-auto w-full max-w-[430px]">
                <p className="mb-3 font-bold">An example, against {eg.review.game.opponent.name}</p>
                <Shown review={eg.review} m={eg.m} />
                <figcaption className="mt-5 leading-relaxed">
                  <Told m={eg.m} />
                  <p className="mt-3 pl-9 text-field-muted">{change(eg.m.winBefore, eg.m.winAfter)}</p>
                </figcaption>
              </figure>
            )}
          </div>
        </div>
      </section>
      <div className="checks" style={{ "--check-a": "var(--field)", "--check-b": "var(--background)" } as CSSProperties} />

      <div className="mx-auto max-w-[1200px] space-y-16 px-5 py-12 sm:space-y-20 sm:py-16">
        {next.length > 0 && (
          <section aria-labelledby="next">
            <h2 id="next" className={H2}>Then work on {next.length === 1 ? "this" : "these"}</h2>
            <BoardHelp />
            {/* From md up every card shares the same seven rows, so titles, crosses, ticks and buttons line up. */}
            <ol className="mt-7 grid gap-x-10 gap-y-14 md:-mb-14 md:grid-cols-2 md:gap-y-0 lg:grid-cols-3">
              {next.map((h) => {
                const e = example(h);
                return (
                  <li key={h.kind} className="grid content-start gap-5 sm:max-md:grid-cols-[220px_minmax(0,1fr)] md:row-span-7 md:grid-rows-subgrid md:gap-0 md:pb-14">
                    <a href={to("games", e.at, e.m.ply)} className="block max-w-[360px]"><Shown review={e.review} m={e.m} /></a>
                    <div className="flex flex-col items-start md:contents">
                      <h3 className={cn(H3, "md:mt-5")}>{KINDS[h.kind].habit}</h3>
                      <p className="mt-1 font-semibold text-bad">{often(h)}</p>
                      <Told m={e.m} className="mt-4 text-body-lg md:contents md:*:mt-4 md:*:text-body-lg" />
                      <p className="mt-4 text-body-lg"><b className="font-bold">Try this:</b> {KINDS[h.kind].tip}</p>
                      <ButtonLink size="md" variant="secondary" className="mt-4 md:mt-5 md:justify-self-start" href={to("puzzles")} onClick={practise(h)} aria-label={`Practise: ${KINDS[h.kind].habit}`}>Practise this</ButtonLink>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        <div className="grid gap-14 lg:grid-cols-2 lg:gap-16">
          {noticed.length > 0 && (
            <section aria-labelledby="noticed">
              <h2 id="noticed" className={H2}>What else stands out</h2>
              <ul className="mt-4 divide-y divide-border">
                {noticed.map(([what, more]) => <li key={what} className="py-5"><h3 className={H3}>{what}</h3><p className="mt-1.5 max-w-[52ch] text-body-lg text-muted-foreground">{more}</p></li>)}
              </ul>
            </section>
          )}
          <Coach g={g} model={model} />
        </div>

        <section aria-labelledby="opponents">
          <h2 id="opponents" className={H2}>The games you lost</h2>
          <p className="mt-2 text-body-lg text-muted-foreground">The moment each game was lost. The red part of each bar is the chance of winning that one move threw away.</p>
          <GameList g={g} most={5} />
          {g.saved!.reviews.length > 5 && <ButtonLink href={to("games")} variant="secondary" className="mt-6">See all {g.saved!.reviews.length} games</ButtonLink>}
        </section>

        {r.mistakes > 0 && (
          <details className="group border-y border-border">
            <summary className="flex min-h-20 cursor-pointer list-none items-center justify-between gap-6 py-4 [&::-webkit-details-marker]:hidden">
              <span><span className={H3}>More details</span><span className="mt-0.5 block text-muted-foreground">Charts of how each game went, where mistakes happen and how fast you moved</span></span>
              <ChevronDown className="h-6 w-6 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <div className="space-y-16 pt-6 pb-14">
              <section aria-labelledby="lines">
                <h3 id="lines" className={H3}>How each game went</h3>
                <p className="mt-1.5 mb-6 max-w-[62ch] text-body-lg text-muted-foreground">High means you were winning, low means you were losing. A red dot is the move that lost the game. Pick a line to open that game.</p>
                <LossLines reviews={s.reviews} onPick={open} />
              </section>
              <div className="grid gap-14 lg:grid-cols-[minmax(0,1.500fr)_minmax(0,1fr)] lg:gap-16">
                <section aria-labelledby="map">
                  <h3 id="map" className={H3}>Where on the board</h3>
                  <p className="mt-1.5 mb-6 text-body-lg text-muted-foreground">Each number counts the mistakes you made by moving to that square. Pick one to see them.</p>
                  <MistakeMap reviews={s.reviews} onOpen={open} />
                </section>
                <div className="space-y-12">
                  {paced && <section aria-labelledby="pace"><h3 id="pace" className={`mb-5 ${H3}`}>How long you thought before a mistake</h3><Pace reviews={s.reviews} /></section>}
                  <section aria-labelledby="when"><h3 id="when" className={`mb-5 ${H3}`}>When mistakes happen</h3><Bars rows={(Object.entries(r.phases) as [string, number][]).map(([label, n]) => ({ label: { opening: "Start", middlegame: "Middle", endgame: "End" }[label] ?? label, n, strong: n === phase[1] }))} /></section>
                </div>
              </div>
              {rest.length > 0 && (
                <section aria-labelledby="rest">
                  <h3 id="rest" className={H3}>Smaller problems</h3>
                  <ul className="mt-3 grid gap-x-12 md:grid-cols-2">
                    {rest.map((h) => { const e = example(h); return (
                      <li key={h.kind} className="border-t border-border py-4">
                        <p className="font-bold">{KINDS[h.kind].habit}</p>
                        <p className="mt-1 text-muted-foreground">{often(h)}. {KINDS[h.kind].tip}</p>
                        <a href={to("games", e.at, e.m.ply)} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">See an example</a>
                      </li>
                    ); })}
                  </ul>
                </section>
              )}
            </div>
          </details>
        )}
      </div>
    </>
  );
}

/** The position after the last move. */
function endOf(r: Review): string {
  const c = new Chess(r.startFen);
  r.moves.forEach((m) => play(c, m.uci));
  return c.fen();
}

/** How much one move cost: what was left of your chances, and what it threw away. */
function Drop({ before, after, move }: { before: number; after: number; move: number }) {
  return (
    <span className="mt-4 block w-full max-w-[420px]">
      <span className="flex h-3 overflow-hidden rounded-[3px] bg-muted" aria-hidden>
        <span className="bg-foreground" style={{ width: `${Math.max(1, after)}%` }} />
        <span className="ml-0.5 bg-bad" style={{ width: `${Math.max(1, before - after)}%` }} />
      </span>
      <span className="mt-1.5 block text-muted-foreground">{change(before, after)} It was move {move}.</span>
    </span>
  );
}

/** Every lost game as a picture and a short story: what you did, what it led to, what was better. */
export function GameList({ g, most }: { g: AppState; most?: number }) {
  const all = g.saved!.reviews;
  const reviews = useMemo(() => all.slice(0, most), [all, most]);
  const ends = useMemo(() => reviews.map((x) => (x.turning === null ? endOf(x) : "")), [reviews]);
  return (
    <ul className="mt-6 divide-y divide-border border-y border-border">
      {reviews.map((x, i) => {
        const t = x.turning === null ? null : x.mistakes[x.turning];
        const late = x.game.how === "timeout";
        return (
          <li key={x.game.id}>
            <a href={to("games", i, t?.ply)} className="group grid gap-x-9 gap-y-5 py-9 sm:grid-cols-[232px_minmax(0,1fr)]">
              <BoardPicture fen={t ? t.fen : ends[i]} side={x.game.color} bad={t?.uci} good={t?.bestUci} className="w-full max-w-[232px]" />
              <span className="flex min-w-0 flex-col items-start">
                <span className="text-muted-foreground">Against <b className="font-bold text-foreground">{x.game.opponent.name}</b>, {rival(x.game.opponent.rating - x.game.me.rating)}. {day(x.game.endedAt)}</span>
                <span className="mt-1.5 text-[1.500rem] leading-snug font-bold tracking-[-0.02em]">{t ? KINDS[t.kind].label : late ? "Ran out of time" : x.mistakes.length ? "Lost little by little" : "No big mistake"}</span>
                {t ? <Told m={t} className="mt-3.5 max-w-[62ch] text-body-lg" /> : (
                  <span className="mt-2 max-w-[58ch] text-body-lg">{late ? "No single move lost this game. Your clock did." : x.mistakes.length ? "No single move lost this game. Small mistakes added up." : x.game.how === "resigned" ? "You gave up, but the engine found no big mistake. It may have been worth playing on." : "The engine found no big mistake of yours in this game."}</span>
                )}
                {t && <Drop before={t.winBefore} after={t.winAfter} move={moveOf(t)} />}
                <span className="mt-4 inline-flex min-h-11 items-center bg-muted px-5 font-bold transition-colors [clip-path:var(--pixel-s)] group-hover:bg-gold group-hover:text-[#161616]">{t ? "Replay this moment" : "Look at the game"}</span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function Coach({ g, model }: { g: AppState; model: string }) {
  const c = g.saved!.coach;
  return (
    <section aria-labelledby="coach" className="self-start rounded-lg bg-muted p-6 sm:p-7">
      <h2 id="coach" className="text-[1.500rem] leading-tight font-bold tracking-[-0.025em]">Your coach</h2>
      {g.coaching ? <Result tone="busy" follow={false} className="mt-4 bg-background" title="The coach is reading your report">{model || "The coach"} usually needs less than a minute.</Result>
        : c ? (
          <div key={JSON.stringify(c.plan)} className="pop mt-4 space-y-5">
            {c.summary && <p className="text-body-lg">{c.summary}</p>}
            {c.plan.length > 0 && (
              <div>
                <h3 className="font-semibold">Do this week</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 marker:text-muted-foreground">{c.plan.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            )}
            {c.habits.length > 0 && (
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden"><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" /> Advice for each problem</summary>
                <div className="mt-2 space-y-4">
            {c.habits.map((h) => (
              <div key={h.kind}>
                <h3 className="font-semibold">{KINDS[h.kind].habit}</h3>
                {h.what && <p className="mt-1 text-muted-foreground">{h.what}</p>}
                <p className="mt-1">{h.fix}</p>
              </div>
            ))}
                </div>
              </details>
            )}
            <p className="text-small text-muted-foreground">Written by {c.model} from what the engine found.</p>
          </div>
        ) : <div className="mt-3">{model ? <p className="text-muted-foreground">{model} writes the advice, on this computer.</p> : <CoachSetup g={g} />}</div>}
      {g.coachError && !g.coaching && <Result tone="bad" className="mt-4" title="The coach didn't answer">{g.coachError}</Result>}
      {!g.coaching && (g.modelsError ? <Button variant="secondary" className="mt-4" onClick={() => void g.loadModels()}>Try again</Button>
        : model && <Button variant="secondary" className="mt-4" onClick={() => void g.askCoach(model)}>{c ? `Ask ${model} again` : "Ask the coach"}</Button>)}
    </section>
  );
}
