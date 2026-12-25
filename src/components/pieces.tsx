import type { ReactNode } from "react";
import type { Color } from "@/lib/chess/types";

/** Blunderwood's own piece set, drawn on a 45 by 45 square: one silhouette each, and a line or two inside. */
const SHAPES: Record<string, { body: ReactNode; inside?: ReactNode }> = {
  p: {
    body: <path d="M22.500 9.500a5.600 5.600 0 0 1 3.900 9.600c2.900 1.400 4.600 3.700 4.600 6.400H28c.4 4.300 2 6.600 5.500 8.800v3.200h-22v-3.200c3.500-2.200 5.100-4.500 5.500-8.800h-3c0-2.700 1.700-5 4.600-6.400a5.600 5.600 0 0 1 3.900-9.600z" />,
  },
  r: {
    body: <path d="M11.500 9h5v3.500h3.500V9h5v3.500h3.500V9h5v8l-3.500 3v10l3 3v4.500h-21V33l3-3V20l-3.500-3z" />,
    inside: <path d="M15.500 20h14M15.500 30h14" />,
  },
  n: {
    body: <path d="M12.500 37.500h22c.5-12-.6-19.700-5.400-24.600-2.200-2.200-5-3.500-8-3.900l-2.600-3.600-1 4.900c-4 2.500-6.200 6.800-8.600 11.200-1 1.900.2 4.100 2.300 4.500l2.700.5 5.700-3.600c-.4 5.800-6.500 8-7.100 14.600z" />,
    inside: <><path d="M26 15.500c3.500 4 4.600 9.500 4.500 17.500" /><circle cx="18.600" cy="16.300" r="1.100" className="dot" /></>,
  },
  b: {
    body: <path d="M22.500 6a2.700 2.700 0 0 1 1.900 4.600c4.800 3.200 7.600 7.400 7.600 11.900 0 3-1.300 5.300-3.700 7l1 3h4.200v5h-22v-5h4.200l1-3c-2.400-1.700-3.700-4-3.700-7 0-4.500 2.800-8.700 7.600-11.900A2.700 2.700 0 0 1 22.500 6z" />,
    inside: <path d="M22.500 16.500v7M19 20h7M17 29.500h11" />,
  },
  q: {
    body: <path d="M22.500 6.300a2.500 2.500 0 0 1 1.300 4.600l3.700 9.100 5.200-7.200a2.500 2.500 0 1 1 3 .9L32.500 30l1 3v4.500h-22V33l1-3L9.300 13.700a2.500 2.500 0 1 1 3-.9l5.200 7.200 3.700-9.100a2.500 2.500 0 0 1 1.300-4.600z" />,
    inside: <path d="M12.500 30c6.500-1.600 13.500-1.600 20 0" />,
  },
  k: {
    body: <path d="M21 5h3v2.800h2.800v3H24v3.400c1.500.8 2.500 2 3 3.400 5.300-2.300 10.500.4 10.500 5.600 0 3.600-2.400 6-5 7.800v6.500h-20V31c-2.600-1.800-5-4.200-5-7.800 0-5.200 5.200-7.900 10.500-5.600.5-1.400 1.500-2.600 3-3.400v-3.400h-2.800v-3H21z" />,
    inside: <path d="M22.500 27.500v-6M12.500 31c6.500-1.600 13.500-1.600 20 0" />,
  },
};

export function Piece({ type, color, className }: { type: string; color: Color; className?: string }) {
  const s = SHAPES[type];
  const white = color === "w";
  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden focusable="false">
      <g fill={white ? "#fffdf8" : "#2b2a28"} stroke={white ? "#2b2a28" : "#141312"} strokeWidth="1.500" strokeLinejoin="round" strokeLinecap="round">
        {s.body}
        {s.inside && <g fill="none" stroke={white ? "#2b2a28" : "#e9e5da"} strokeWidth="1.400" className="[&_.dot]:fill-current" color={white ? "#2b2a28" : "#e9e5da"}>{s.inside}</g>}
      </g>
    </svg>
  );
}
