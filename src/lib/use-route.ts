"use client";

import { useMemo, useSyncExternalStore } from "react";

/** Where you are, kept in the address (#games/2/31) so Back works: the tab, which game, which move. */
export type Route = { tab: "report" | "games" | "puzzles" | "add"; game: number | null; ply: number | null };

const subscribe = (f: () => void) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); };
const num = (s?: string) => (s && /^\d{1,4}$/.test(s) ? Number(s) : null);

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash, () => "");
  return useMemo(() => {
    const [tab, game, ply] = hash.slice(1).split("/");
    return { tab: tab === "games" || tab === "puzzles" || tab === "add" ? tab : "report", game: num(game), ply: num(ply) };
  }, [hash]);
}
export const to = (tab: Route["tab"], game?: number, ply?: number) => `#${[tab, game, ply].filter((x) => x !== undefined).join("/")}`;
/** Moves within a game replace the address instead of adding to Back. */
export function replace(hash: string) {
  history.replaceState(null, "", hash);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}
