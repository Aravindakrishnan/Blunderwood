/**
 * The themes: light, dark and coffee, chosen with a class on <html> and remembered as "blunderwood-theme".
 */

export const THEMES = ["light", "dark", "coffee"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_LABEL: Record<Theme, string> = { light: "Light", dark: "Dark", coffee: "Coffee" };

const KEY = "blunderwood-theme";

/** Runs in <head> before the page paints, so there's no flash of the wrong theme. No saved choice: dark. */
export const themeScript = `try{var t=localStorage.getItem("${KEY}"),d=document.documentElement;if(t==="coffee")d.classList.add("coffee");else if(t!=="light")d.classList.add("dark")}catch(e){}`;

export function currentTheme(): Theme {
  const c = document.documentElement.classList;
  return c.contains("coffee") ? "coffee" : c.contains("dark") ? "dark" : "light";
}

export function setTheme(theme: Theme) {
  const c = document.documentElement.classList;
  c.toggle("dark", theme === "dark");
  c.toggle("coffee", theme === "coffee");
  localStorage.setItem(KEY, theme);
}

/** The next theme in the cycle: light, dark, coffee, light. */
export function nextTheme(theme: Theme = currentTheme()): Theme {
  return THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
}
