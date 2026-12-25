"use client";

import { Check, Lightbulb, Loader2, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/ui/cn";
import { story } from "@/lib/chess/report";
import type { Mistake } from "@/lib/chess/types";

export type Tone = "good" | "bad" | "tip" | "busy" | "note";
const LOOK: Record<Tone, string> = {
  good: "bg-[#1d7a48] text-white", bad: "bg-[#c2362d] text-white", tip: "bg-gold text-[#161616]",
  busy: "bg-muted text-foreground", note: "bg-card text-foreground shadow-[inset_0_0_0_2px_var(--gold)]",
};
const ICON = { good: Check, bad: X, tip: Lightbulb, busy: Loader2, note: null };

/** Scrolls just enough that `el` can be seen under the header. */
export function bring(el: HTMLElement | null) {
  if (!el) return;
  const b = el.getBoundingClientRect(), top = (document.querySelector("header")?.offsetHeight ?? 64) + 18, gap = b.top < top ? b.top - top : Math.min(b.top - top, Math.max(0, b.bottom - innerHeight + 20));
  if (Math.abs(gap) > 1) scrollBy({ top: gap, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/** What came of something you just did: big, in one colour, and always brought into view. */
export function Result({ tone, title, children, actions, follow = true, className }: { tone: Tone; title: string; children?: ReactNode; actions?: ReactNode; follow?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null), Icon = ICON[tone];
  useEffect(() => { if (follow) bring(box.current); }, [follow, tone, title]);
  return (
    <div ref={box} role={tone === "bad" ? "alert" : "status"} className={cn("pop flex gap-4 rounded-md p-4 sm:p-5", LOOK[tone], className)}>
      {Icon && <Icon aria-hidden strokeWidth={tone === "busy" ? 2 : 3} className={cn("mt-0.5 h-7 w-7 shrink-0", tone === "busy" && "animate-spin")} />}
      <div className="min-w-0 flex-1">
        <p className="text-[1.313rem] leading-snug font-bold tracking-[-0.015em]">{title}</p>
        {children && <div className="mt-1 text-body-lg leading-relaxed">{children}</div>}
        {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** One mistake in two lines: what you did and what it led to, then what was better. */
export function Told({ m, className }: { m: Mistake; className?: string }) {
  const t = story(m);
  return (
    <span className={cn("grid gap-2.5", className)}>
      {([["bad", X, "You played", `${t.you} ${t.then}`], ["good", Check, "Better", t.better]] as const).map(([tone, Icon, what, text]) => text && (
        <span key={tone} className="grid grid-cols-[24px_minmax(0,1fr)] gap-3">
          <span aria-hidden className={cn("mt-0.5 flex h-6 w-6 items-center justify-center rounded-[5px] text-white", tone === "bad" ? "bg-[#c2362d]" : "bg-[#1d7a48]")}><Icon className="h-4 w-4" strokeWidth={3.5} /></span>
          <span><span className="sr-only">{what}: </span>{tone === "good" ? <><b className="font-bold">Better:</b> {text[0].toLowerCase()}{text.slice(1)}</> : text}</span>
        </span>
      ))}
    </span>
  );
}
