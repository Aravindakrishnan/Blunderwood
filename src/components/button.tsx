import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";
import { cn } from "@/ui/cn";

type Look = "primary" | "secondary" | "ghost" | "gold" | "field";
type Size = "sm" | "md" | "lg" | "icon";
const looks: Record<Look, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
  secondary: "bg-[color-mix(in_srgb,var(--border-strong)_42%,var(--card))] text-foreground hover:bg-[color-mix(in_srgb,var(--border-strong)_62%,var(--card))]",
  ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
  gold: "bg-gold text-[#161616] hover:bg-[#ffdf94]",
  field: "bg-field-soft text-field-text hover:bg-[color-mix(in_srgb,var(--field-soft)_85%,#fff)]",
};
const sizes: Record<Size, string> = {
  sm: "min-h-9 px-3.5 text-small [clip-path:var(--pixel-s)] focus-visible:-outline-offset-6",
  md: "min-h-11 px-5 text-body [clip-path:var(--pixel-s)] focus-visible:-outline-offset-6",
  lg: "min-h-13 px-6 text-body-lg [clip-path:var(--pixel-m)] focus-visible:-outline-offset-8",
  icon: "h-11 w-11 [clip-path:var(--pixel-s)] focus-visible:-outline-offset-6",
};
const shape = (look: Look, size: Size, more?: string) => cn("inline-flex shrink-0 items-center justify-center gap-2 font-bold whitespace-nowrap transition-[background-color,color,opacity,scale] duration-150 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-current", sizes[size], looks[look], more);

/** Blunderwood's button: corners cut like pixels. */
export function Button({ variant = "primary", size = "md", className, type = "button", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Look; size?: Size }) {
  return <button type={type} className={shape(variant, size, className)} {...rest} />;
}
export function ButtonLink({ variant = "primary", size = "md", className, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Look; size?: Size }) {
  return <a className={shape(variant, size, className)} {...rest} />;
}
