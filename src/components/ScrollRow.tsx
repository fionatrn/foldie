"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LINE } from "@/lib/line";

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d={dir === "left" ? "M10 3.5 5.5 8l4.5 4.5" : "M6 3.5 10.5 8 6 12.5"}
        stroke="currentColor"
        strokeWidth={LINE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const arrow =
  "grid size-7 place-items-center rounded-full shadow-[0_2px_8px_-2px_rgba(58,56,54,0.3)] border-[length:var(--line)] border-ink-soft/30 bg-white text-ink transition-[border-color,color,opacity] hover:border-dusk hover:text-dusk disabled:pointer-events-none disabled:opacity-0";

/**
 * One row of choices that takes a single line of the tools panel: it scrolls
 * sideways (wheel, trackpad, touch) and has arrow buttons for the next lot.
 */
export function ScrollRow({
  label,
  children,
  role = "group",
  className = "",
}: {
  label: string;
  children: ReactNode;
  /** "tablist" when the row holds tabs. */
  role?: string;
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () =>
      setEdge({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    for (const child of Array.from(el.children)) ro?.observe(child);
    return () => {
      el.removeEventListener("scroll", measure);
      ro?.disconnect();
    };
  }, [children]);

  const page = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(80, el.clientWidth * 0.8), behavior: "smooth" });
  };

  return (
    <div className={`relative min-w-0 ${className}`}>
      <div
        ref={track}
        role={role}
        aria-label={label}
        className="flex snap-x snap-mandatory scroll-px-1 gap-2.5 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 [&>*]:snap-start"
      >
        {children}
      </div>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-linear-to-r from-white to-transparent transition-opacity ${edge.start ? "opacity-0" : ""}`}
      />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-white to-transparent transition-opacity ${edge.end ? "opacity-0" : ""}`}
      />
      <button
        type="button"
        aria-label={`Earlier ${label.toLowerCase()}`}
        className={`${arrow} absolute -left-1 top-1/2 -translate-y-1/2`}
        disabled={edge.start}
        onClick={() => page(-1)}
      >
        <Chevron dir="left" />
      </button>
      <button
        type="button"
        aria-label={`More ${label.toLowerCase()}`}
        className={`${arrow} absolute -right-1 top-1/2 -translate-y-1/2`}
        disabled={edge.end}
        onClick={() => page(1)}
      >
        <Chevron dir="right" />
      </button>
    </div>
  );
}
