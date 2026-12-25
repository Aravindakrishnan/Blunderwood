/**
 * Stockfish over UCI, its text protocol. The same class runs in the browser (a Web Worker) and in tests (a Node
 * process): only the transport differs. One search at a time per engine; more asked meanwhile wait their turn.
 */

export type Transport = {
  send: (line: string) => void;
  /** Called once, before anything is sent. */
  listen: (onLine: (line: string) => void, onError: (message: string) => void) => void;
  close: () => void;
};

/** One line the engine considered. Scores are from the side to move. */
export type Line = { cp: number; mate: number | null; pv: string[]; depth: number };

export type Search = { fen: string; nodes: number; multipv?: number };

type Job = Search & { resolve: (lines: Line[]) => void; reject: (e: Error) => void };

const MATE_CP = 10_000;

export class Engine {
  private queue: Job[] = [];
  private job: Job | null = null;
  private lines = new Map<number, Line>();
  private closed = false;
  private multipv = 1;
  private transport: Transport;

  constructor(transport: Transport) {
    this.transport = transport;
    transport.listen((l) => this.read(l), (m) => this.fail(m));
    transport.send("uci");
    transport.send("setoption name Hash value 32");
  }

  search(s: Search): Promise<Line[]> {
    if (this.closed) return Promise.reject(new Error("The engine was stopped."));
    return new Promise((resolve, reject) => {
      this.queue.push({ ...s, resolve, reject });
      this.next();
    });
  }

  close() {
    if (this.closed) return;
    this.fail("The engine was stopped.");
    this.transport.close();
  }

  private fail(message: string) {
    this.closed = true;
    const waiting = this.job ? [this.job, ...this.queue] : this.queue;
    this.job = null;
    this.queue = [];
    for (const j of waiting) j.reject(new Error(message));
  }

  private next() {
    if (this.job || !this.queue.length) return;
    const job = (this.job = this.queue.shift()!);
    this.lines.clear();
    const multipv = job.multipv ?? 1;
    if (multipv !== this.multipv) {
      this.transport.send(`setoption name MultiPV value ${multipv}`);
      this.multipv = multipv;
    }
    this.transport.send(`position fen ${job.fen}`);
    this.transport.send(`go nodes ${job.nodes}`);
  }

  private read(raw: string) {
    const line = raw.trim();
    if (!this.job) return;
    if (line.startsWith("info ") && line.includes(" score ")) {
      const info = parseInfo(line);
      if (info) {
        // A bound ("at least", "at most") only counts when there's nothing firmer yet.
        if (!info.bound || !this.lines.has(info.index)) this.lines.set(info.index, info.line);
      }
    } else if (line.startsWith("bestmove")) {
      const job = this.job;
      this.job = null;
      const best = line.split(/\s+/)[1];
      const lines = [...this.lines.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l);
      if (lines[0] && !lines[0].pv.length && best && best !== "(none)") lines[0].pv = [best];
      job.resolve(lines);
      this.next();
    }
  }
}

export function parseInfo(line: string): { index: number; bound: boolean; line: Line } | null {
  const score = /\bscore (cp|mate) (-?\d+)/.exec(line);
  if (!score) return null;
  const n = Number(score[2]);
  const mate = score[1] === "mate" ? n : null;
  const cp = mate === null ? n : mate > 0 ? MATE_CP - mate : -MATE_CP - mate;
  return {
    index: Number(/\bmultipv (\d+)/.exec(line)?.[1] ?? 1),
    bound: /\b(lower|upper)bound\b/.test(line),
    line: { cp, mate, depth: Number(/\bdepth (\d+)/.exec(line)?.[1] ?? 0), pv: / pv (.+)$/.exec(line)?.[1].trim().split(/\s+/) ?? [] },
  };
}

/** The chance of winning, 0 to 100, for a score in centipawns (the curve Lichess fitted to real games). */
export function winChance(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
}
/** The same for a line, where a forced mate is certain. */
export function lineChance(l: Line): number {
  return l.mate === null ? winChance(l.cp) : l.mate > 0 ? 100 : 0;
}
