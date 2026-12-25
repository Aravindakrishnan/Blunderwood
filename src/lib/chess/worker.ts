import { Engine } from "./engine";

/** The engine in a Web Worker, so the page stays smooth while it thinks. */
export function workerEngine(): Engine {
  const w = new Worker("/engine/stockfish-19-lite-single.js");
  return new Engine({
    send: (l) => w.postMessage(l),
    listen: (onLine, onError) => {
      w.onmessage = (e: MessageEvent<unknown>) => { if (typeof e.data === "string") onLine(e.data); };
      w.onerror = (e) => onError(`The chess engine couldn't start. ${e.message ?? ""}`.trim());
    },
    close: () => w.terminate(),
  });
}
/** A few at once, leaving most of the computer free. */
export function enginePool(): Engine[] {
  const n = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 3)));
  return Array.from({ length: n }, workerEngine);
}
