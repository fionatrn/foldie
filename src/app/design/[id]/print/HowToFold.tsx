"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { panel } from "@/components/appStyles";
import { iconStroke } from "@/lib/line";

/** The close runs this long; the card is gone after it, even if the animation never reports its end. */
const CLOSE_MS = 200;

/**
 * Phone and tablet: a round "?" beside the heading that opens the folding steps in a card,
 * grown out of the button's corner. ✕, a tap outside or Escape shrinks it back.
 */
export function HowToFold({ children }: { children: ReactNode }) {
  const button = useRef<HTMLButtonElement>(null);
  /** Where the card sits in the window, and the button's top right corner in it, where it grows from. */
  const [at, setAt] = useState<{ top: number; left: number; width: number; from: number; fromY: number } | null>(null);
  const card = useRef<HTMLElement>(null);
  const [closing, setClosing] = useState(false);

  const open = () => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const room = document.documentElement.clientWidth;
    const width = Math.min(420, room - 40);
    // Its right edge on the button's, unless that would push it off the left of the screen.
    const left = Math.max(20, Math.min(r.right - width, room - 20 - width));
    setAt({ top: r.top, left, width, from: r.right - left, fromY: 0 });
  };
  // Where it would run off the bottom of the screen, it moves up, still growing from the button.
  useLayoutEffect(() => {
    const el = card.current;
    if (!at || !el) return;
    const top = Math.max(20, Math.min(at.top, window.innerHeight - 20 - el.offsetHeight));
    if (top !== at.top) setAt({ ...at, top, fromY: at.top - top + at.fromY });
  }, [at]);
  const close = () => {
    if (!at || closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setAt(null);
    setClosing(true);
    window.setTimeout(() => (setAt(null), setClosing(false), button.current?.focus()), CLOSE_MS);
  };

  useEffect(() => {
    if (!at) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label="How to fold"
        data-tip="How to fold"
        aria-haspopup="dialog"
        aria-expanded={!!at}
        onClick={open}
        className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink-soft/45 transition-colors hover:text-dusk max-sm:size-10 lg:hidden"
      >
        {/* A large drawn question mark, grey like the outline of the light buttons */}
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={iconStroke(34, 24)} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="max-sm:size-8">
          <path d="M6.6 7.4C6.8 4.4 9.2 2.6 12.1 2.6C15.2 2.6 17.5 4.6 17.4 7.3C17.3 9.8 15.5 11 13.8 12.1C12.6 12.9 12 13.7 12 15.6" />
          <path d="M12 20.6v.2" />
        </svg>
      </button>
      {at && (
        <>
          <div aria-hidden className="fixed inset-0 z-40" onPointerDown={close} />
          <section
            ref={card}
            role="dialog"
            aria-labelledby="how-to-fold-title"
            style={{ top: at.top, left: at.left, width: at.width, transformOrigin: `${at.from}px ${at.fromY}px`, maxHeight: "calc(100svh - 40px)" }}
            className={`${panel} fixed z-50 overflow-y-auto px-5 pb-6 pt-3 sm:px-7 sm:pt-5 ${
              closing ? "pointer-events-none motion-safe:animate-[how-out_200ms_ease-in_both]" : "motion-safe:animate-[how-in_300ms_var(--hand-off-ease)_both]"
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="how-to-fold-title" className="font-display text-[30px] leading-[40px] sm:text-[36px] sm:leading-[46px]">
                How to fold
              </h2>
              <button type="button" aria-label="Close" onClick={close} className="-mr-2 grid size-10 cursor-pointer place-items-center rounded-full transition-colors hover:bg-[#E7EDF3] hover:text-dusk">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={iconStroke(20, 20)} strokeLinecap="round" aria-hidden>
                  <path d="M5 5l10 10M15 5L5 15" />
                </svg>
              </button>
            </div>
            {children}
          </section>
        </>
      )}
    </>
  );
}
