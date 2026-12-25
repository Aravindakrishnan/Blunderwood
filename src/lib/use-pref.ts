"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * A choice remembered in this browser (your name, the model, how many games), kept as text under "blunderwood-<key>".
 * Read after hydration, so the server and browser agree on first paint. Same in every open tab.
 */
export function usePref<T extends string>(key: string, fallback: T, allowed?: readonly T[]): [T, (v: T) => void] {
  const storageKey = `blunderwood-${key}`;
  const event = `blunderwood:${key}`;
  const subscribe = useCallback((notify: () => void) => {
    const onStorage = (e: StorageEvent) => { if (e.key === storageKey) notify(); };
    window.addEventListener(event, notify);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener(event, notify); window.removeEventListener("storage", onStorage); };
  }, [storageKey, event]);
  const read = useCallback(() => {
    const v = localStorage.getItem(storageKey) as T | null;
    return v === null || (allowed && !allowed.includes(v)) ? fallback : v;
  }, [storageKey, fallback, allowed]);
  const value = useSyncExternalStore(subscribe, read, () => fallback);
  const set = useCallback((next: T) => {
    localStorage.setItem(storageKey, next);
    window.dispatchEvent(new Event(event));
  }, [storageKey, event]);
  return [value, set];
}

/** Sets a remembered choice from outside a component (opening a review sets several at once). */
export function setPref(key: string, value: string) {
  localStorage.setItem(`blunderwood-${key}`, value);
  window.dispatchEvent(new Event(`blunderwood:${key}`));
}
