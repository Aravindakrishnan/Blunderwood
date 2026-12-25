import type { ReactNode } from "react";
import { cn } from "./cn";

export type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const tones: Record<Tone, { box: string; dot: string }> = {
  neutral: { box: "bg-muted text-muted-foreground", dot: "bg-subtle-foreground" },
  success: { box: "bg-success-soft text-success", dot: "bg-success" },
  warning: { box: "bg-warning-soft text-warning", dot: "bg-warning" },
  danger: { box: "bg-danger-soft text-danger", dot: "bg-danger" },
  info: { box: "bg-info-soft text-info", dot: "bg-info" },
};

/** Status label. Always pair the colour with words; never colour alone. */
export function Badge({
  tone = "neutral",
  dot = true,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-caption font-medium",
        tones[tone].box,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", tones[tone].dot)} />}
      {children}
    </span>
  );
}
