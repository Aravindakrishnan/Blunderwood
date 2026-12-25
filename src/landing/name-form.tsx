"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/button";
import { setPref } from "@/lib/use-pref";
import s from "./landing.module.css";

export const GO = "blunderwood-go";
/** Your name, straight into the app. It stays in this browser: never in the address. */
export function NameForm({ id }: { id: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [wrong, setWrong] = useState(false);
  return (
    <form className={s.name} onSubmit={(e) => {
      e.preventDefault();
      const n = name.trim();
      if (!/^[A-Za-z0-9_-]{2,30}$/.test(n)) { setWrong(true); document.getElementById(id)?.focus(); return; }
      setPref("player", n);
      sessionStorage.setItem(GO, "1");
      router.push("/app");
    }}>
      <label htmlFor={id}>Your chess.com name</label>
      <div>
        <input id={id} placeholder="Type your username" value={name} onChange={(e) => { setName(e.target.value); setWrong(false); }} maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={wrong || undefined} aria-describedby={wrong ? `${id}-wrong` : undefined} />
        <Button type="submit" size="lg">Find my mistakes</Button>
      </div>
      {wrong && <p id={`${id}-wrong`} role="alert">Type the name from your chess.com profile: letters, numbers, - and _.</p>}
    </form>
  );
}
