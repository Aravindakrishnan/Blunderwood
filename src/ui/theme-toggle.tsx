"use client";

import { Coffee, Moon, Sun } from "lucide-react";
import { nextTheme, setTheme } from "./theme";

/** Cycles light, dark and coffee. The icon shows the theme you're in; CSS picks it, so it's right before hydration. */
export function ThemeToggle() {
  return (
    <button type="button" className="inline-flex items-center justify-center rounded-md" title="Theme: light, dark or coffee"
      aria-label="Switch theme (light, dark or coffee)"
      onClick={() => setTheme(nextTheme())}>
      <Sun className="h-4 w-4 dark:hidden coffee:hidden" />
      <Moon className="hidden h-4 w-4 dark:block" />
      <Coffee className="hidden h-4 w-4 coffee:block" />
    </button>
  );
}
