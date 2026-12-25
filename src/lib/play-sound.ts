"use client";

import type { PieceSymbol } from "chess.js";
import { moveBetween } from "./chess/position";
import { RATE, cueOf, render, type Cue, type Over } from "./chess/sound";

/** Plays the pieces. Off when "blunderwood-sound" says so; browsers keep it quiet until your first click or key. */
let context: AudioContext | null = null;
let last = 0;
const made = new Map<string, AudioBuffer>();

const on = () => { try { return localStorage.getItem("blunderwood-sound") !== "off"; } catch { return true; } };
function wake() {
  if (!on()) return;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
}
if (typeof window !== "undefined") for (const e of ["pointerdown", "pointerup", "keydown"]) window.addEventListener(e, wake, { capture: true, passive: true });

function start(cue: Cue, piece: PieceSymbol, over: Over, wait: number) {
  if (!on() || !context || context.state === "closed" || document.hidden) return;
  const key = `${cue}${piece}${over}`;
  let buffer = made.get(key);
  if (!buffer) {
    const data = render(cue, piece, over);
    buffer = context.createBuffer(1, data.length, RATE);
    buffer.copyToChannel(data, 0);
    made.set(key, buffer);
  }
  const source = context.createBufferSource(), volume = context.createGain();
  source.buffer = buffer;
  // No two taps are quite alike.
  source.playbackRate.value = cue === "right" || cue === "wrong" ? 1 : 0.97 + Math.random() * 0.06;
  volume.gain.value = 0.9;
  source.connect(volume).connect(context.destination);
  source.start(context.currentTime + wait);
}

/** The move that leads from one position to the next. A step back is a soft tap, and a jump makes no sound. */
export function soundMove(before: string, after: string, dropped: boolean) {
  if (Date.now() - last < 45) return;
  const m = moveBetween(before, after), back = m ? null : moveBetween(after, before);
  if (!m && !back) return;
  last = Date.now();
  // A sliding piece is heard as it lands; one you dropped, at once.
  const wait = dropped ? 0 : 0.12;
  if (m) { const { cue, over } = cueOf(m); start(cue, m.promotion ?? m.piece, over, wait); }
  else start("back", back!.piece, null, wait);
}
/** Lifting a piece. */
export const soundPick = (piece: PieceSymbol) => start("pick", piece, null, 0);
/** Putting it back where it was. */
export const soundPut = (piece: PieceSymbol) => start("back", piece, null, 0);
export const soundResult = (good: boolean) => start(good ? "right" : "wrong", "p", null, 0.3);
export function soundSample() { wake(); start("move", "n", null, 0); }
