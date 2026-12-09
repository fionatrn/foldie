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
  "grid size-7 -translate-y-1/2 place-items-center text-ink transition-[color,opacity] hover:text-dusk disabled:pointer-events-none disabled:opacity-0";

/** How far the row fades out at an edge that has more to scroll to. */
const FADE = "48px";

/**
 * One row of choices that takes a single line of the tools panel: it scrolls
 * sideways (wheel, trackpad, touch), fades out at an edge with more behind it,
 * and has arrows for the next lot.
 */
export function ScrollRow({
  label,
  children,
  role = "group",
  className = "",
  arrowTop = "50%",
}: {
  label: string;
  children: ReactNode;
  /** "tablist" when the row holds tabs. */
  role?: string;
  className?: string;
  /** Where the arrows' middle sits, from the top of the row: the middle of the items, not of any caption under them. */
  arrowTop?: string;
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
    <div className={`relative -my-1.5 min-w-0 ${className}`}>
      {/* Roomy padding so a hovered (scaled) choice and its selection ring are never clipped by the scroller. */}
      <div
        ref={track}
        role={role}
        aria-label={label}
        className="flex snap-x snap-mandatory scroll-px-2 gap-2.5 overflow-x-auto overscroll-x-contain px-2 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 [&>*]:snap-start"
        style={{
          maskImage: `linear-gradient(to right, ${edge.start ? "#000" : "transparent"} 0, #000 ${FADE}, #000 calc(100% - ${FADE}), ${edge.end ? "#000" : "transparent"} 100%)`,
        }}
      >
        {children}
      </div>
      <button
        type="button"
        aria-label={`Earlier ${label.toLowerCase()}`}
        className={`${arrow} absolute -left-1.5`}
        style={{ top: arrowTop }}
        disabled={edge.start}
        onClick={() => page(-1)}
      >
        <Chevron dir="left" />
      </button>
      <button
        type="button"
        aria-label={`More ${label.toLowerCase()}`}
        className={`${arrow} absolute -right-1.5`}
        style={{ top: arrowTop }}
        disabled={edge.end}
        onClick={() => page(1)}
      >
        <Chevron dir="right" />
      </button>
    </div>
  );
}
