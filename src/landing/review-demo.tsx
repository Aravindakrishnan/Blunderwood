"use client";

import { useMemo, useState } from "react";
import { Chess } from "chess.js";
import { cn } from "@/ui/cn";
import { Board } from "@/components/board";
import { Graph } from "@/components/games";
import { standing } from "@/lib/chess/report";
import { play, say } from "@/lib/chess/position";
import { KINDS } from "@/lib/chess/types";
import { SAMPLES } from "@/lib/samples";
import s from "./landing.module.css";

const first = (i: number) => { const r = SAMPLES.games[i].review; return r.mistakes[r.turning ?? 0].ply; };

export function ReviewDemo() {
  const [game, setGame] = useState(1);
  const [ply, setPly] = useState(() => first(1));
  const { review: r, title, place } = SAMPLES.games[game];
  const fens = useMemo(() => { const c = new Chess(r.startFen); return [r.startFen, ...r.moves.map((m) => { play(c, m.uci); return c.fen(); })]; }, [r]);
  const m = r.mistakes.find((x) => x.ply === ply), last = r.moves[ply - 1];
  return (
    <div className={s.review}>
      <div className={s.picker} role="group" aria-label="Choose a game">
        {SAMPLES.games.map((g, i) => (
          <button key={g.title} type="button" aria-pressed={i === game} onClick={() => { setGame(i); setPly(first(i)); }}><b>{g.title}</b><span>{g.place}</span></button>
        ))}
      </div>
      <div className={s.play}>
        <Board silent fen={fens[ply]} side="b" last={!m && last ? [last.uci.slice(0, 2), last.uci.slice(2, 4)] : null} label={`${title}, ${place}, after ${ply} moves`}
          arrows={m ? [{ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), tone: "bad" }, { from: m.bestUci.slice(0, 2), to: m.bestUci.slice(2, 4), tone: "good" }] : []} />
        <Graph r={r} ply={ply} onPick={setPly} whose={`${r.game.me.name}'s winning chances`} />
      </div>
      <div className={s.said}>
        <div className={s.verdict} aria-live="polite">
          {m ? (
            <>
              <h3>{KINDS[m.kind].label}</h3>
              <p>{r.game.me.name} played <b className="text-bad">{say(m.fen, m.uci)}</b>. Better was <b className="text-good">{say(m.fen, m.bestUci)}</b>. That took {r.game.me.name} from {standing(m.winBefore)} to {standing(m.winAfter) === standing(m.winBefore) ? "even worse" : standing(m.winAfter)}.</p>
            </>
          ) : <><h3>{last ? `After move ${Math.floor((ply - 1) / 2) + 1}` : "The start"}</h3><p>{r.game.opponent.name} had White, {r.game.me.name} had Black. Red arrow: what was played. Green arrow: what was better. Click the graph to move through the game, or pick a mistake.</p></>}
        </div>
        <ul className={s.mistakes}>
          {r.mistakes.map((x, i) => (
            <li key={x.ply}><button type="button" aria-pressed={x.ply === ply} onClick={() => setPly(x.ply)}>
              <b>Move {Math.floor(x.ply / 2) + 1}</b><span>{KINDS[x.kind].label}</span>{r.turning === i && <i className={cn("text-bad")}>Lost the game</i>}
            </button></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
