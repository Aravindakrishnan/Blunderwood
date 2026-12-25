"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { isLocalPage, SUGGESTED } from "@/lib/ollama";
import type { AppState } from "@/lib/use-blunderwood";
import { Button } from "./button";

/** How to get a coach, shown while there is none. Everything else works without it. */
export function CoachSetup({ g }: { g: AppState }) {
  const [busy, setBusy] = useState(false);
  const allow = isLocalPage() ? null : location.origin;
  return (
    <div>
      <p className="font-semibold">Want a coach to explain your mistakes?</p>
      <p className="mt-1 text-muted-foreground">It uses Ollama, a free app that runs AI models on your own computer. Your report and puzzles work without it.</p>
      {g.modelsError && <p role="alert" className="mt-3 font-medium">{g.modelsError}</p>}
      <div className="mt-3">
        <Button variant="secondary" disabled={busy} onClick={() => { setBusy(true); void g.loadModels().finally(() => setBusy(false)); }}>{busy ? "Looking for Ollama" : g.modelsError ? "Try again" : "Connect the coach"}</Button>
      </div>
      <details className="mt-2">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center font-semibold underline underline-offset-4">How to set it up</summary>
        <ol className="mt-1 list-decimal space-y-3 pl-5">
          <li>Install <a href="https://ollama.com/download" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">Ollama</a> and open it.</li>
          <li>Get a model. In a terminal, run: <Command text={`ollama pull ${SUGGESTED}`} /></li>
          {allow && <li>Let this website use it. On a Mac, run this, then quit Ollama and open it again: <Command text={`launchctl setenv OLLAMA_ORIGINS "${allow}"`} />
            On Windows and Linux, set <code className="font-mono">OLLAMA_ORIGINS</code> to <code className="font-mono break-all">{allow}</code>.</li>}
          <li>Press the button above.{allow && " If your browser asks to reach apps on your device, allow it. Safari may not allow this at all: use Chrome or Edge."}</li>
        </ol>
      </details>
    </div>
  );
}

function Command({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="mt-1.5 mb-1.5 flex items-center gap-2 rounded-md bg-muted pl-3">
      <code className="min-w-0 flex-1 overflow-x-auto py-2 font-mono text-small whitespace-nowrap">{text}</code>
      <button type="button" aria-label={copied ? "Copied" : "Copy the command"} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md"
        onClick={() => void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }, () => {})}>
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </button>
    </span>
  );
}
