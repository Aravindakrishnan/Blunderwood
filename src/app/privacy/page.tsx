import type { Metadata } from "next";
import Link from "next/link";
import { REPO } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy, Blunderwood", description: "What Blunderwood keeps, and where." };

const PARTS = [
  ["What is kept", "Your chess.com name, your games, reports, puzzles and settings. They stay in this browser, on this device. Blunderwood has no accounts, no database and no server of its own that could collect them."],
  ["What is sent to chess.com", "The player name you type. Your browser asks chess.com's public list of finished games directly, so chess.com sees that request, and your internet address, as it does when you visit their site."],
  ["What Product Hunt sees", "The front page shows a Product Hunt badge. The picture comes from their site, so they see your internet address when it loads. The app itself has no badge."],
  ["What the coach sees", "If you connect Ollama, the engine's findings go to the model on your own computer: moves, ratings and player names. Ollama can also offer models that run in the cloud; if you pick one of those, the findings leave your computer."],
  ["No tracking", "Blunderwood sets no cookies and has no analytics or ads. The company that hosts the site you're visiting may keep ordinary visit logs."],
  ["How to delete it", "In the app, open \"Your saved games\" at the bottom of the page and choose \"Delete everything\". Clearing this site's data in your browser does the same."],
];

export default function Page() {
  return (
    <main className="mx-auto max-w-[680px] px-5 py-12 text-body-lg sm:py-20">
      <Link href="/" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Blunderwood</Link>
      <h1 className="mt-4 text-title font-bold">Your games stay with you</h1>
      {PARTS.map(([h, p]) => <section key={h} className="mt-8"><h2 className="text-heading">{h}</h2><p className="mt-2 text-muted-foreground">{p}</p></section>)}
      <section className="mt-8"><h2 className="text-heading">Questions</h2><p className="mt-2 text-muted-foreground">Ask on <a href={`${REPO}/issues`} className="font-semibold text-foreground underline underline-offset-4">GitHub</a>. Issues there are public, so leave out anything private.</p></section>
    </main>
  );
}
