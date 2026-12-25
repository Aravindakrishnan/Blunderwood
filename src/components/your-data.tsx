"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { REPO } from "@/lib/site";
import type { AppState } from "@/lib/use-blunderwood";
import { Button } from "./button";
import { GitHubMark } from "./github-mark";

/** The foot of the app: where your games are kept, and how to take them along or delete them. */
export function YourData({ g }: { g: AppState }) {
  const [said, setSaid] = useState("");
  const [sure, setSure] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const some = g.players.length > 0 || g.own.length > 0;
  const run = (work: () => Promise<string>) => { setSaid(""); setSure(false); void work().then(setSaid, (e: Error) => setSaid(e.message)); };

  const download = async () => {
    const url = URL.createObjectURL(new Blob([await api.backup()], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "blunderwood-backup.json" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return "Backup saved to your downloads.";
  };
  return (
    <footer className="mt-10 border-t border-border">
      <div className="mx-auto max-w-[1200px] px-5 py-6">
        <details>
          <summary className="flex min-h-11 w-fit cursor-pointer items-center font-semibold underline underline-offset-4">Your saved games</summary>
          <p className="max-w-[65ch] text-muted-foreground">Your games, report and puzzles are kept only in this browser. If you clear its data, they&apos;re gone, so save a backup now and then.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!some} onClick={() => run(download)}>Save a backup</Button>
            <Button variant="secondary" onClick={() => file.current?.click()}>Open a backup</Button>
            {!sure ? <Button variant="ghost" disabled={!some} onClick={() => { setSaid(""); setSure(true); }}>Delete everything</Button> : <>
              <Button onClick={() => run(async () => { await g.forgetAll(); return "Everything is deleted."; })}>Yes, delete it all</Button>
              <Button variant="ghost" onClick={() => setSure(false)}>Keep it</Button>
            </>}
            <input ref={file} type="file" accept=".json,application/json" aria-label="Backup file" hidden onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) run(async () => { await g.restore(await f.text()); return "Your backup is back."; });
            }} />
          </div>
          <p role="status" className="mt-2 min-h-6 font-medium">{sure ? "This deletes every report and puzzle in this browser. It can't be undone." : said}</p>
        </details>
        <p className="mt-2 flex flex-wrap gap-x-5 text-muted-foreground">
          <Link href="/privacy" className="flex min-h-11 items-center underline underline-offset-4">Privacy</Link>
          <a href={REPO} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 underline underline-offset-4"><GitHubMark />GitHub</a>
        </p>
      </div>
    </footer>
  );
}
