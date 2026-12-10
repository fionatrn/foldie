"use client";

import { useEffect, useRef } from "react";
import { nextPill, outlinePill, panel, text, title } from "@/components/appStyles";

/**
 * Asks before the whole design goes back to the example. Keeping it is the
 * easy way out: it has the focus, and Escape or a press beside the card picks it.
 */
export function StartOverDialog({ onKeep, onStartOver }: { onKeep: () => void; onStartOver: () => void }) {
  const keep = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  // The latest onKeep, so focus is set once, when the dialog opens, not on every render.
  const keepIt = useRef(onKeep);
  useEffect(() => {
    keepIt.current = onKeep;
  });

  useEffect(() => {
    keep.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        keepIt.current();
      }
      // Tab stays between the two buttons while the dialog is open.
      if (e.key === "Tab") {
        const buttons = [...(card.current?.querySelectorAll("button") ?? [])];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        buttons[(at + (e.shiftKey ? buttons.length - 1 : 1)) % buttons.length]?.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-ink/20 p-6" onPointerDown={(e) => e.target === e.currentTarget && onKeep()}>
      <div
        ref={card}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="start-over-title"
        aria-describedby="start-over-text"
        className={`${panel} w-full max-w-[420px] p-6 ${text} motion-safe:animate-[pop_160ms_ease-out]`}
      >
        <h2 id="start-over-title" className={title}>
          Start over?
        </h2>
        <p id="start-over-text" className="mt-2">
          Every page goes back to the example design.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button ref={keep} type="button" className={outlinePill} onClick={onKeep}>
            Keep my design
          </button>
          <button type="button" className={nextPill} onClick={onStartOver}>
            Start over
          </button>
        </div>
      </div>
    </div>
  );
}
