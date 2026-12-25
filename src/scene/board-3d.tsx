"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Board } from "@/components/board";
import type { Review } from "@/lib/chess/types";
import { Chess } from "chess.js";
import { play, say } from "@/lib/chess/position";
import type { Step, Told } from "./board-scene";
import s from "./board-3d.module.css";

/** The end of a real lost game on a block board, with Blunderwood's own findings as signs. */
export function Board3D({ review, from, who }: { review: Review; from: number; who: string }) {
  const { start, steps } = useMemo(() => {
    const c = new Chess(review.startFen);
    review.moves.slice(0, from).forEach((m) => play(c, m.uci));
    const last = review.moves.length - 1;
    const steps: Step[] = review.moves.slice(from).map((m, i) => {
      const ply = from + i, at = review.mistakes.findIndex((x) => x.ply === ply), x = review.mistakes[at];
      if (ply === last) return { uci: m.uci, tone: "mate", sign: "Checkmate" };
      if (!x) return { uci: m.uci };
      return { uci: m.uci, tone: "bad", sign: at === review.turning ? "This move lost the game" : `Mistake. Better: ${say(x.fen, x.bestUci).replace(/ on .*$|, check$/, "")}` };
    });
    return { start: c.fen(), steps };
  }, [review, from]);
  const canvas = useRef<HTMLCanvasElement>(null), sign = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const scene = useRef<{ run: (on: boolean) => void; lean: (x: number) => void; close: () => void } | null>(null);
  const [told, setTold] = useState<Told>({ step: 0, sign: null, tone: null });
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [still, setStill] = useState(false);
  const wants = useRef({ seen: true, paused: false });

  useEffect(() => {
    let gone = false;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    void import("./board-scene").then(({ boardScene }) => {
      if (gone || !canvas.current || !sign.current) return;
      try {
        scene.current = boardScene(canvas.current, sign.current, start, steps, setTold, calm);
        setStill(calm);
        scene.current.run(wants.current.seen && !wants.current.paused);
      } catch { setFailed(true); }
    }).catch(() => setFailed(true));
    // Out of sight, it rests.
    const eye = new IntersectionObserver(([e]) => { wants.current.seen = e.isIntersecting; scene.current?.run(e.isIntersecting && !wants.current.paused); });
    if (stage.current) eye.observe(stage.current);
    return () => { gone = true; eye.disconnect(); scene.current?.close(); scene.current = null; };
  }, [start, steps]);

  const chance = Math.round(review.chances[from + told.step] ?? 50);
  if (failed) return <div className={s.flat}><Board fen={start} side="b" label={`The end of a game ${who} lost`} /></div>;
  return (
    <div ref={stage} className={s.stage} onPointerMove={(e) => { if (e.pointerType === "mouse") { const b = e.currentTarget.getBoundingClientRect(); scene.current?.lean(((e.clientX - b.left) / b.width) * 2 - 1); } }} onPointerLeave={() => scene.current?.lean(0)}>
      <canvas ref={canvas} className={s.canvas} role="img" aria-label={`A board made of blocks replays the end of a game ${who} lost, and marks the moves that lost it.`} />
      <div ref={sign} className={`${s.sign} ${told.tone ? s.bad : ""}`} aria-hidden>{told.sign}</div>
      <div className={s.meter} aria-hidden>
        <span>{who}&apos;s chances</span><b>{chance}%</b>
        <i><u style={{ transform: `scaleX(${Math.max(0.01, chance / 100)})`, background: chance < 30 ? "var(--bad)" : undefined }} /></i>
      </div>
      {!still && (
        <button type="button" className={s.pause} aria-label={paused ? "Play the moving board" : "Pause the moving board"} onClick={() => { const p = !paused; setPaused(p); wants.current.paused = p; scene.current?.run(!p && wants.current.seen); }}>
          {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
        </button>
      )}
    </div>
  );
}
