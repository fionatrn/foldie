"use client";

import { useEffect, useRef } from "react";
import { text, title } from "@/components/appStyles";
import { iconStroke } from "@/lib/line";

const pill = "inline-flex items-center justify-center rounded-full px-5 py-2 text-[20px] leading-[26px] transition-[background-color,transform] active:translate-y-px";
/** Keeping the design: a lighter pink on the pink card, with no edge. */
const keepPill = `${pill} bg-white/55 text-ink hover:bg-white/80`;
/** Starting over: dark grey like the writing. */
const startOverPill = `${pill} bg-ink text-white hover:bg-ink-soft`;

/**
 * Asks before every page goes back to blank, in a blush-pink card drawn like the warnings:
 * the heading in the display face and a cross to close it. Keeping the design is the
 * easy way out: it has the focus, and Escape or a press beside the card picks it.
 */
export function StartOverDialog({
  onKeep,
  onStartOver,
  text: said = "Every page turns blank again.",
  keepLabel = "Keep my design",
  heading = "Start over?",
  goLabel = "Start over",
}: {
  onKeep: () => void;
  onStartOver: () => void;
  /** What starting over does. */
  text?: string;
  keepLabel?: string;
  /** The question, and the button that goes ahead: other things than starting over ask the same way. */
  heading?: string;
  goLabel?: string;
}) {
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
      // Tab stays among the dialog's buttons while it is open.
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
        className={`w-full max-w-[440px] rounded-[16px] bg-blush p-5 text-ink shadow-[0_18px_40px_-24px_rgba(58,56,54,0.35)] ${text} motion-safe:animate-[pop_160ms_ease-out]`}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="start-over-title" className={title}>
            {heading}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onKeep}
            className="-mr-1 -mt-1 grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/60 active:scale-95"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={iconStroke(20, 20)} strokeLinecap="round" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
        <p id="start-over-text" className="mt-3">
          {said}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button ref={keep} type="button" className={keepPill} onClick={onKeep}>
            {keepLabel}
          </button>
          <button type="button" className={startOverPill} onClick={onStartOver}>
            {goLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
