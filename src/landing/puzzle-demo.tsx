"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { Answer, Outcome, PuzzleBoard } from "@/components/puzzles";
import { SAMPLES } from "@/lib/samples";
import s from "./landing.module.css";

const title = (id: string) => SAMPLES.games.find((g) => g.review.game.id === id)?.title ?? "";
// Something quick first, the mate in four last.
const LIST = [...SAMPLES.puzzles].sort((a, b) => a.solution.length - b.solution.length);

export function PuzzleDemo() {
  const [at, setAt] = useState(0);
  const [solved, setSolved] = useState<Record<number, boolean>>({});
  const p = LIST[at];
  const next = () => setAt((n) => (n + 1) % LIST.length);
  return (
    <div className={s.puzzle}>
      <div className={s.intro}>
        <h2>Now play the move you missed</h2>
        <p>Every puzzle grows out of a game you lost, so you practise the positions you really get. The engine makes sure each one has a single right answer.</p>
        <ul className={s.facts}>
          <li>Ask for 5 or 200, as a mix or one kind: checkmates, free pieces, saving a bad position</li>
          <li>Missed ones come back after ten minutes, solved ones after a day or more</li>
          <li>Hints show the piece first, then the square</li>
        </ul>
        <div className={s.dots} role="group" aria-label="Choose a puzzle">
          {LIST.map((x, i) => <button key={x.id} type="button" aria-pressed={i === at} aria-label={`Puzzle ${i + 1}${solved[i] ? ", solved" : ""}`} data-done={solved[i] || undefined} onClick={() => setAt(i)}>{i + 1}</button>)}
        </div>
      </div>
      <div className={s.table}>
        <PuzzleBoard key={p.id} puzzle={p} onDone={() => setSolved((d) => ({ ...d, [at]: true }))} render={(q) => {
          const over = q.state === "solved" || q.state === "shown";
          return (
            <div className={s.panel}>
              <Outcome s={q} className="mt-0 basis-full" goal={p.mateIn ? (p.mateIn === 1 ? "Checkmate in one move" : `Checkmate in ${p.mateIn} moves`) : "Find the best move"} about={`You play ${p.color === "w" ? "White" : "Black"}. ${p.source === "new" ? "Made from" : "From"} ${title(p.from.gameId)}`} answer={<Answer p={p} />} />
              <div>{over ? <Button variant="gold" onClick={next}>Next puzzle</Button> : <><Button variant="field" disabled={q.state !== "play"} onClick={q.hint}>Hint</Button><Button variant="field" disabled={q.state !== "play"} onClick={q.show}>Answer</Button></>}</div>
            </div>
          );
        }} />
      </div>
    </div>
  );
}
