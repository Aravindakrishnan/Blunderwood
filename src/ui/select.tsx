"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import {
  Children, Fragment, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent, type ReactElement, type ReactNode,
} from "react";
import { cn } from "./cn";

/**
 * The app's dropdown. Takes <option> and <optgroup> children and an onChange that reads e.target.value,
 * like a native select, so pages use it the same way, but the menu is drawn with the design system.
 *
 * Keyboard: Enter, Space or the arrows open it; arrows, Home and End move; Enter picks; Esc closes;
 * typing jumps to a matching option. Lists longer than 10 get a search box.
 * The menu is a popover in the browser's top layer, so it shows above modals and is never clipped.
 */

type Option = { value: string; label: ReactNode; text: string; disabled: boolean; group?: string };

type SelectProps = {
  id?: string;
  value?: string | number;
  onChange?: (e: { target: { value: string } }) => void;
  disabled?: boolean;
  className?: string;
  title?: string;
  "aria-label"?: string;
  children?: ReactNode;
  /** field: a bordered form control. ghost: borderless, for toolbars like the message box. */
  variant?: "field" | "ghost";
  /** Show values in the mono font (model names, numbers). */
  mono?: boolean;
};

const SEARCH_FROM = 10;
const GAP = 6;
const EDGE = 8;

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function readOptions(children: ReactNode): Option[] {
  const out: Option[] = [];
  const walk = (nodes: ReactNode, group?: string) =>
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return;
      const el = child as ReactElement<{ children?: ReactNode; label?: string; value?: string | number; disabled?: boolean }>;
      if (el.type === "optgroup") walk(el.props.children, el.props.label);
      else if (el.type === Fragment) walk(el.props.children, group);
      else if (el.type === "option") {
        const text = textOf(el.props.children);
        out.push({ value: String(el.props.value ?? text), label: el.props.children, text, disabled: Boolean(el.props.disabled), group });
      }
    });
  walk(children);
  return out;
}

export function Select({
  id, value, onChange, disabled = false, className = "", title, "aria-label": ariaLabel, children,
  variant = "field", mono = false,
}: SelectProps) {
  const auto = useId();
  const listId = `${id ?? auto}-list`;
  const options = useMemo(() => readOptions(children), [children]);
  const current = options.find((o) => o.value === String(value ?? "")) ?? options[0];

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const searchable = options.length > SEARCH_FROM;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.text.toLowerCase().includes(q)) : options;
  }, [options, query]);
  const optionId = (i: number) => `${listId}-${i}`;

  function step(from: number, by: 1 | -1): number {
    for (let i = from + by; i >= 0 && i < shown.length; i += by) if (!shown[i].disabled) return i;
    return from;
  }

  function show() {
    if (disabled) return;
    const at = options.findIndex((o) => o === current);
    setQuery("");
    setActive(at < 0 ? step(-1, 1) : at);
    setOpen(true);
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) button.current?.focus();
  }

  function pick(o: Option | undefined) {
    if (!o || o.disabled) return;
    if (o.value !== current?.value) onChange?.({ target: { value: o.value } });
    close();
  }

  // Typing a few letters jumps to the first option that starts with them, as in a native select.
  function jump(key: string) {
    const now = Date.now();
    typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + key.toLowerCase(), at: now };
    const match = shown.findIndex((o) => !o.disabled && o.text.toLowerCase().startsWith(typed.current.text));
    if (match >= 0) setActive(match);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        show();
        if (!searchable) jump(e.key);
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((a) => step(a, 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((a) => step(a, -1));
        break;
      case "Home":
        e.preventDefault();
        setActive(step(-1, 1));
        break;
      case "End":
        e.preventDefault();
        setActive(step(shown.length, -1));
        break;
      case "Enter":
        e.preventDefault();
        pick(shown[active]);
        break;
      case " ":
        if (!searchable) {
          e.preventDefault();
          pick(shown[active]);
        }
        break;
      case "Escape":
        e.preventDefault(); // keep a surrounding modal open
        e.stopPropagation();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        if (!searchable && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) jump(e.key);
    }
  }

  // Place the menu under the button (above it when there's more room there), inside the window.
  useLayoutEffect(() => {
    const el = menu.current;
    const anchor = button.current;
    if (!open || !el || !anchor) return;
    if (!el.matches(":popover-open")) el.showPopover();
    const r = anchor.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - GAP - EDGE;
    const above = r.top - GAP - EDGE;
    const up = below < Math.min(el.scrollHeight, 240) && above > below;
    el.style.minWidth = `${Math.max(r.width, variant === "ghost" ? 200 : 0)}px`;
    el.style.maxHeight = `${Math.min(320, up ? above : below)}px`;
    el.style.top = up ? "auto" : `${r.bottom + GAP}px`;
    el.style.bottom = up ? `${window.innerHeight - r.top + GAP}px` : "auto";
    const width = el.offsetWidth;
    const left = variant === "ghost" ? r.right - width : r.left;
    el.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`;
  }, [open, variant, shown.length]);

  // Close on a click outside, or when the page scrolls or resizes under the menu.
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    const moved = (e: Event) => {
      if (!(e.target instanceof Node && menu.current?.contains(e.target))) setOpen(false);
    };
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("scroll", moved, true);
    window.addEventListener("resize", moved);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("scroll", moved, true);
      window.removeEventListener("resize", moved);
    };
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
  });

  const hasHeight = /(^|\s)(sm:|md:)?h-/.test(className);
  const hasWidth = /(^|\s)(sm:|md:)?w-/.test(className);
  const trigger =
    variant === "ghost"
      ? cn("h-8 gap-1.5 rounded-full px-3 text-caption text-muted-foreground hover:bg-muted hover:text-foreground", open && "bg-muted text-foreground")
      : cn(
          "gap-2 rounded-md border bg-card pr-2.5 pl-3 text-body text-foreground hover:border-border-strong",
          !hasHeight && "h-9",
          !hasWidth && "w-full",
          open ? "border-border-strong" : "border-border",
        );

  return (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !searchable && shown[active] ? optionId(active) : undefined}
        aria-label={ariaLabel}
        title={title}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
        onKeyDown={onKeyDown}
        className={cn(
          "flex min-w-0 items-center justify-between text-left outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50",
          mono && "font-mono",
          trigger,
          className,
        )}
      >
        <span className="truncate">{current ? current.label : ""}</span>
        <ChevronDown
          aria-hidden
          className={cn("shrink-0 text-muted-foreground transition-transform duration-150", variant === "ghost" ? "h-3.5 w-3.5" : "h-4 w-4", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          ref={menu}
          popover="manual"
          className="fixed inset-auto m-0 flex max-w-[min(24rem,calc(100vw-16px))] flex-col overflow-hidden rounded-md border border-border bg-card p-0 text-foreground shadow-float"
        >
          {searchable && (
            <div className="flex shrink-0 items-center gap-2 border-b border-border px-3">
              <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                placeholder="Search"
                aria-label="Search the options"
                aria-controls={listId}
                aria-activedescendant={shown[active] ? optionId(active) : undefined}
                className="h-9 w-full bg-transparent text-small outline-none placeholder:text-subtle-foreground"
              />
            </div>
          )}
          <ul id={listId} role="listbox" aria-label={ariaLabel} className="min-h-0 flex-1 overflow-y-auto p-1">
            {shown.length === 0 && <li className="px-2.5 py-2 text-small text-muted-foreground">No matches</li>}
            {shown.map((o, i) => {
              const heading = o.group && o.group !== shown[i - 1]?.group ? o.group : null;
              const selected = o.value === current?.value;
              return (
                <Fragment key={`${o.group ?? ""}:${o.value}`}>
                  {heading && (
                    <li role="presentation" className={cn("px-2.5 pb-1 font-mono text-eyebrow uppercase text-muted-foreground", i === 0 ? "pt-1.5" : "mt-1 border-t border-border pt-2.5")}>
                      {heading}
                    </li>
                  )}
                  <li
                    id={optionId(i)}
                    role="option"
                    aria-selected={selected}
                    aria-disabled={o.disabled || undefined}
                    onPointerMove={() => !o.disabled && active !== i && setActive(i)}
                    onClick={() => pick(o)}
                    className={cn(
                      "flex items-center justify-between gap-4 rounded-sm px-2.5 py-1.5 text-body",
                      mono && "font-mono text-small",
                      o.disabled ? "cursor-not-allowed text-subtle-foreground" : "cursor-pointer",
                      i === active && !o.disabled && "bg-muted",
                      selected && "font-medium",
                    )}
                  >
                    <span className="truncate">{o.label}</span>
                    <Check aria-hidden className={cn("h-3.5 w-3.5 shrink-0", selected ? "text-foreground" : "invisible")} />
                  </li>
                </Fragment>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
