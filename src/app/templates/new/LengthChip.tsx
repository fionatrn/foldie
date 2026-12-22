"use client";

import { useRef, useState } from "react";
import type { Vec2 } from "@/lib/net";
import { lengthText, readLength } from "@/lib/lengths";

/** The room (px) the chip is centred in, and how far its middle stands off its edge. */
const [W, H] = [120, 40];
const OFF = 30;

/**
 * An edge's length in cm beside it, `at` its middle on the drawing and on the side `out` points to. With `onSet` a click
 * types another: Enter (or going elsewhere) keeps it, Escape lets it go. `unit`: drawing units per px; `off`: how far (px)
 * its middle stands off.
 */
export function LengthChip({ at, out, unit, mm, off = OFF, label = "Length", onSet, onTyping }: { at: Vec2; out: Vec2; unit: number; mm: number; off?: number; label?: string; onSet?: (mm: number) => void; onTyping?: (typing: boolean) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  /** Escape pressed: what was typed is let go as the field is left. */
  const dropped = useRef(false);
  const shown = typed ?? lengthText(mm);
  const chip = "flex h-[34px] w-fit items-center gap-[0.6ch] rounded-full bg-white px-3 text-[16px] leading-none text-ink shadow-[0_8px_20px_-6px_rgba(58,56,54,0.28)]";
  return (
    <g transform={`translate(${at[0] + out[0] * off * unit} ${at[1] + out[1] * off * unit}) scale(${unit})`}>
      <foreignObject x={-W / 2} y={-H / 2} width={W} height={H} className="pointer-events-none overflow-visible">
        <div className="flex h-full items-center justify-center" style={{ fontFamily: "var(--font-swanky)" }}>
          {onSet ? (
            <label data-field data-tip="Type a length" className={`${chip} pointer-events-auto cursor-text transition-colors hover:bg-[#E7EDF3] focus-within:bg-white focus-within:ring-2 focus-within:ring-dusk`}>
              <input
                aria-label={`${label} in cm`}
                inputMode="decimal"
                maxLength={6}
                value={shown}
                onFocus={(e) => {
                  dropped.current = false;
                  setTyped(lengthText(mm));
                  onTyping?.(true);
                  e.currentTarget.select();
                }}
                onChange={(e) => setTyped(e.target.value.replace(/[^\d.,]/g, ""))}
                onBlur={() => {
                  const next = typed === null || dropped.current || typed === lengthText(mm) ? null : readLength(typed);
                  setTyped(null);
                  onTyping?.(false);
                  if (next !== null) onSet(next);
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== "Escape") return;
                  // Not the editor's Escape as well, which would let the edge go.
                  e.stopPropagation();
                  dropped.current = e.key === "Escape";
                  e.currentTarget.blur();
                }}
                style={{ outline: "none" }}
                className="field-sizing-content min-w-[1ch] bg-transparent text-right"
              />
              cm
            </label>
          ) : (
            <span className={chip}>{lengthText(mm)} cm</span>
          )}
        </div>
      </foreignObject>
    </g>
  );
}
