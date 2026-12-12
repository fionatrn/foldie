"use client";

import { useState, type ReactNode } from "react";
import { iconStroke } from "@/lib/line";

const still = () =>
  typeof window === "undefined" || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A butter-yellow bar that says what is missing: an icon in a white circle, a few words in the
 * display face, and a cross to close it. It unrolls downwards when `open` turns true and rolls back up when it
 * turns false (at once with reduced motion). Where it sits comes from `className`.
 */
export function Warning({
  open,
  icon,
  children,
  onClose,
  className = "",
}: {
  open: boolean;
  /** Drawn on a 24 grid in currentColor. */
  icon: ReactNode;
  children: ReactNode;
  onClose: () => void;
  className?: string;
}) {
  const [shown, setShown] = useState(open);
  const [leaving, setLeaving] = useState(false);
  if (open && (!shown || leaving)) {
    setShown(true);
    setLeaving(false);
  } else if (!open && shown && !leaving) {
    if (still()) setShown(false);
    else setLeaving(true);
  }
  if (!shown) return null;

  return (
    <div
      role="status"
      onAnimationEnd={(e) => {
        if (leaving && e.target === e.currentTarget) {
          setShown(false);
          setLeaving(false);
        }
      }}
      className={`flex items-center gap-4 rounded-[16px] bg-butter py-2.5 pl-3 pr-2.5 text-ink max-sm:gap-2.5 max-sm:rounded-[12px] max-sm:py-1 max-sm:pl-1.5 max-sm:pr-1 ${
        leaving
          ? "pointer-events-none motion-safe:animate-[warning-out_220ms_ease-in_both]"
          : "motion-safe:animate-[warning-in_480ms_var(--hand-off-ease)_both]"
      } ${className}`}
    >
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-white/70 max-sm:size-8">
        <svg width="24" height="24" className="max-sm:size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={iconStroke(24, 24)} strokeLinecap="round" strokeLinejoin="round">
          {icon}
        </svg>
      </span>
      <p className="flex-1 font-display text-[30px] leading-[36px] max-sm:text-[22px] max-sm:leading-[28px]">{children}</p>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/60 active:scale-95 max-sm:size-8"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={iconStroke(20, 20)} strokeLinecap="round" aria-hidden>
          <path d="M5 5l10 10M15 5L5 15" />
        </svg>
      </button>
    </div>
  );
}
