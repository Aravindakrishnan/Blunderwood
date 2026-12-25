/**
 * Takes the launch pictures from the running site: pnpm pictures [address] [playwright-core folder]
 * Product Hunt asks for 1270x760 gallery pictures and a square thumbnail. They go in launch/, out of git; the link preview goes in the app.
 * Needs Chrome, and playwright-core (not a dependency: pnpm dlx or a folder that has it).
 */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const [url = "http://localhost:3000", from] = process.argv.slice(2);
const { chromium } = from ? createRequire(from.replace(/\/?$/, "/"))("playwright-core") : await import("playwright-core");
const here = fileURLToPath(new URL("../launch/", import.meta.url));
mkdirSync(here, { recursive: true });
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=metal"] });
const open = async (width, height) => {
  const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })).newPage();
  await p.goto(url);
  return p;
};
await Promise.all([
  (async () => {
    const p = await open(1270, 760);
    await p.getByText("Mistake. Better: queen takes rook").waitFor({ timeout: 25000 });
    await p.waitForTimeout(900);
    await p.addStyleTag({ content: "button[aria-label*='moving board']{visibility:hidden}" });
    await p.screenshot({ path: `${here}1-front.png` });
  })(),
  (async () => {
    const p = await open(1270, 760);
    await p.addStyleTag({ content: "header{display:none!important}[data-landing] section{padding:44px 0!important}html{scroll-padding:0!important;scroll-behavior:auto!important}.shot{zoom:.86;min-height:884px;display:grid;align-items:center}.checks{display:none}" });
    const shot = async (find, name) => {
      const s = p.locator("section").filter({ hasText: find });
      await s.evaluate((e) => { e.classList.add("shot"); scrollTo(0, e.getBoundingClientRect().top + scrollY); });
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${here}${name}.png` });
    };
    await shot("See the exact move that lost it", "2-review");
    await shot("Now play the move you missed", "3-puzzles");
    await shot("Losses have a pattern", "4-report");
    await shot("A coach, if you want one", "5-coach");
  })(),
  (async () => {
    const p = await open(1200, 630);
    await p.getByText("Mistake. Better: queen takes rook").waitFor({ timeout: 25000 });
    await p.waitForTimeout(900);
    await p.addStyleTag({ content: "nav,header a:last-child,form,button[aria-label*='moving board']{display:none!important}[data-landing] section:first-child{height:566px!important}" });
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${here}../src/app/opengraph-image.jpg`, type: "jpeg", quality: 82, scale: "css" });
  })(),
  (async () => {
    const p = await open(240, 240);
    const icon = await (await p.request.get(`${url}/icon.svg`)).text();
    await p.setContent(`<style>body{margin:0;background:#131313}svg{width:240px;height:240px;display:block}</style>${icon}`);
    await p.screenshot({ path: `${here}thumbnail.png` });
  })(),
]);
await b.close();
