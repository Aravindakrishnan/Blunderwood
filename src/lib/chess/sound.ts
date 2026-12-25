import type { Move, PieceSymbol } from "chess.js";

/**
 * The sound of wooden pieces, worked out here instead of recorded. Each landing is a "thock", like a key on a good wooden
 * keyboard: a crisp click, a short deep knock with no ringing, and the tiny second contact as it settles. Heavier pieces
 * are deeper. Everything else (check, checkmate, right, wrong) is tapped on wood blocks too. No files, nothing downloaded.
 */
export type Cue = "pick" | "move" | "capture" | "castle" | "promote" | "back" | "right" | "wrong";
export type Over = "check" | "mate" | null;
export const RATE = 44_100;

/** How deep a piece knocks, in Hz, and how hard it lands. */
const WOOD: Record<PieceSymbol, [number, number]> = { p: [590, 0.82], n: [525, 0.9], b: [500, 0.9], r: [440, 0.97], q: [405, 1], k: [375, 1] };

export function cueOf(m: Pick<Move, "san" | "piece" | "captured" | "promotion">): { cue: Cue; over: Over } {
  const cue = m.san.startsWith("O-O") ? "castle" : m.promotion ? "promote" : m.captured ? "capture" : "move";
  return { cue, over: m.san.endsWith("#") ? "mate" : m.san.endsWith("+") ? "check" : null };
}

export function render(cue: Cue, piece: PieceSymbol = "p", over: Over = null, rate = RATE): Float32Array<ArrayBuffer> {
  const long = over === "mate" ? 0.62 : over || cue === "promote" ? 0.42 : cue === "right" || cue === "wrong" ? 0.34 : cue === "castle" ? 0.26 : 0.16;
  const out = new Float32Array(Math.round(long * rate));
  let seed = 9137;
  const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
  /** A tone that dies at once; `bend` starts it a little high, the way struck wood does. */
  const ring = (at: number, hz: number, fade: number, gain: number, bend = 0) => {
    let turn = 0;
    for (let i = Math.round(at * rate); i < out.length; i++) {
      const t = i / rate - at, v = Math.exp(-t / fade);
      if (v < 0.0004) break;
      turn += (hz * (1 + bend * Math.exp(-t / 0.004))) / rate;
      out[i] += Math.sin(2 * Math.PI * turn) * v * gain * Math.min(1, t / 0.0004);
    }
  };
  /** The click on top: a burst of noise with the low part taken out, over in a few thousandths of a second. */
  const click = (at: number, gain: number, fade = 0.0011) => {
    let low = 0;
    for (let i = Math.round(at * rate), n = 0; n < rate * 0.012 && i < out.length; i++, n++) {
      const x = noise();
      low += (x - low) * 0.22;
      out[i] += (x - low) * Math.exp(-n / rate / fade) * gain;
    }
    ring(at, 2850, 0.0028, gain * 0.5);
  };
  /** A piece landing on the board. */
  const thock = (at: number, p: PieceSymbol, gain: number) => {
    const [hz, weight] = WOOD[p], g = gain * weight;
    click(at, 0.62 * g);
    ring(at, hz, 0.015, 0.66 * g, 0.18);
    ring(at, hz * 1.62, 0.01, 0.36 * g, 0.1);
    ring(at, hz * 2.83, 0.0055, 0.32 * g);
    ring(at, hz * 0.42, 0.02, 0.4 * g);
    click(at + 0.0105, 0.12 * g);
    ring(at + 0.0105, hz * 1.3, 0.007, 0.15 * g);
  };
  /** A tuned wood block, for what isn't a piece. */
  const block = (at: number, hz: number, gain: number) => { click(at, gain * 0.35); ring(at, hz, 0.03, gain, 0.04); ring(at, hz * 2.71, 0.01, gain * 0.35); };

  let end = 0.075;
  if (cue === "pick") { click(0, 0.24, 0.0009); ring(0, WOOD[piece][0] * 1.7, 0.0065, 0.2); }
  else if (cue === "move") thock(0, piece, 0.74);
  else if (cue === "back") thock(0, piece, 0.4);
  else if (cue === "capture") { click(0, 0.5); ring(0, 720, 0.008, 0.4, 0.1); thock(0.042, piece, 1.05); end = 0.12; }
  else if (cue === "castle") { thock(0, "k", 0.74); thock(0.115, "r", 0.8); end = 0.2; }
  else if (cue === "promote") { thock(0, "p", 0.74); [587, 740, 988].forEach((hz, i) => block(0.08 + i * 0.07, hz, 0.42)); end = 0.3; }
  else if (cue === "right") { block(0, 660, 0.45); block(0.09, 990, 0.5); }
  else { block(0, 262, 0.55); block(0.11, 196, 0.6); }
  if (over === "check") { block(end, 1047, 0.4); block(end + 0.065, 1047, 0.34); }
  if (over === "mate") [523, 659, 784, 1047].forEach((hz, i) => block(end + i * 0.085, hz, 0.46));

  // Never harsher than the speaker can take, and never a click at the end.
  const tail = Math.round(rate * 0.012);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]) * Math.min(1, (out.length - 1 - i) / tail);
  return out;
}
