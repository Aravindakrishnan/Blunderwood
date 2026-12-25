import type { InputHTMLAttributes, ReactNode, Ref, TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

const control =
  "w-full rounded-md border border-border bg-card px-3 text-body text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-border-strong focus-visible:outline-2 focus-visible:outline-ring";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input className={cn(control, "h-9", className)} {...props} />;
}

export { Select } from "./select";

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  return <textarea className={cn(control, "py-2 leading-relaxed", className)} {...props} />;
}

/** Label, control and optional help text, stacked. */
export function Field({ label, help, htmlFor, children }: {
  label: string; help?: ReactNode; htmlFor: string; children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-small font-medium">{label}</label>
      {children}
      {help && <p className="text-caption font-normal text-muted-foreground">{help}</p>}
    </div>
  );
}
