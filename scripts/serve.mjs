/** Serves the built site (out/) on this computer: pnpm build, then pnpm start [port]. For trying it, not for hosting. */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

const ROOT = path.join(import.meta.dirname, "../out");
const PORT = Number(process.argv[2] ?? 2180);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
const isFile = (f) => stat(f).then((s) => s.isFile(), () => false);

createServer(async (req, res) => {
  let name;
  try { name = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400).end(); return; }
  const at = path.join(ROOT, name);
  const inside = at === ROOT || at.startsWith(ROOT + path.sep);
  let file = null;
  if (inside) for (const f of [at, `${at}.html`, path.join(at, "index.html")]) if (await isFile(f)) { file = f; break; }
  const found = !!file;
  file ??= path.join(ROOT, "404.html");
  if (!(await isFile(file))) { res.writeHead(404).end("Nothing here. Run pnpm build first."); return; }
  res.writeHead(found ? 200 : 404, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
}).listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}`));
