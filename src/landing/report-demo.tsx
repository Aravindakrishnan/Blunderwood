"use client";

import { Kings, LossLines } from "@/components/viz";
import { reportOf } from "@/lib/chess/report";
import { KINDS } from "@/lib/chess/types";
import { SAMPLES } from "@/lib/samples";
import s from "./landing.module.css";

const reviews = SAMPLES.games.map((g) => g.review);
const report = reportOf(reviews);

export function ReportDemo() {
  return (
    <div className={s.report}>
      <div className={s.sheet}><LossLines reviews={reviews} names={SAMPLES.games.map((g) => g.title)} /></div>
      <ol className={s.habits}>
        {report.habits.slice(0, 3).map((h) => (
          <li key={h.kind}>
            <Kings total={3} hit={h.decided} />
            <h3>{KINDS[h.kind].label}</h3>
            <p>{h.decided ? `Decided ${h.decided} of 3 games. ` : `Seen ${h.count} ${h.count === 1 ? "time" : "times"}. `}{KINDS[h.kind].tip}</p>
          </li>
        ))}
      </ol>
      <p className={s.small}>From the same three games. Yours shows up to 50, with your openings, your opponents and how fast you moved.</p>
    </div>
  );
}
