import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Engine, type Transport } from "../src/lib/chess/engine.ts";

const FILE = fileURLToPath(new URL("../public/engine/stockfish-19-lite-single.js", import.meta.url));

/** The page's own engine file, run by Node instead of a Web Worker. */
export function nodeEngine(): Engine {
  const child = spawn(process.execPath, [FILE], { stdio: ["pipe", "pipe", "ignore"] });
  const transport: Transport = {
    send: (l) => child.stdin.write(`${l}\n`),
    listen: (onLine, onError) => {
      let rest = "";
      child.stdout.on("data", (d) => {
        const lines = (rest + String(d)).split("\n");
        rest = lines.pop() ?? "";
        lines.forEach(onLine);
      });
      child.on("error", (e) => onError(e.message));
    },
    close: () => child.kill(),
  };
  return new Engine(transport);
}
