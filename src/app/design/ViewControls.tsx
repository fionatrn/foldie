"use client";

import { useRef, type ReactNode } from "react";
import { iconStroke } from "@/lib/line";
import { freeHand } from "@/lib/snap";

/** Movement (px) before a press on the turn dial becomes a drag rather than a click. */
const SLOP = 4;

const round = "grid size-[34px] place-items-center rounded-full max-sm:size-7 max-sm:[&>svg]:size-[18px] text-ink transition-colors hover:bg-[#E7EDF3] hover:text-dusk";

export function ControlButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      data-tip={label}
      onClick={onClick}
      disabled={disabled}
      className={`${round} disabled:pointer-events-none disabled:opacity-35`}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={iconStroke(24, 24)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

/**
 * Zoom out, the zoom as a percentage, zoom in, see everything, and the turn
 * dial: a click turns a quarter, a sideways drag turns freely.
 */
export function ViewControls({
  percent,
  canZoomOut = true,
  onZoom,
  onFit,
  fitLabel,
  onQuarter,
  onDialStart,
  onDial,
}: {
  percent: number;
  canZoomOut?: boolean;
  /** Zoom by this factor about the middle. */
  onZoom: (factor: number) => void;
  onFit: () => void;
  fitLabel: string;
  onQuarter: () => void;
  onDialStart: () => void;
  /** The dial dragged `dx` pixels sideways since it was pressed; `free` with Ctrl/⌘ or Alt held: settling nowhere. */
  onDial: (dx: number, free: boolean) => void;
}) {
  const dial = useRef<{ x: number; dragged: boolean } | null>(null);
  return (
    <>
      <ControlButton label="Zoom out" disabled={!canZoomOut} onClick={() => onZoom(1 / 1.4)}>
        <path d="M4.5 12h15" />
      </ControlButton>
      <output aria-label="Zoom" className="relative -mx-1 w-[42px] text-center text-[16px] leading-none tabular-nums text-ink-soft">
        {Math.round(percent)}%
      </output>
      <ControlButton label="Zoom in" onClick={() => onZoom(1.4)}>
        <path d="M4.5 12h15M12 4.5v15" />
      </ControlButton>
      <ControlButton label={fitLabel} onClick={onFit}>
        <path d="M4 9.5V4h5.5M14.5 4H20v5.5M20 14.5V20h-5.5M9.5 20H4v-5.5" />
      </ControlButton>
      <button
        type="button"
        aria-label="Turn"
        data-tip="Turn a quarter · drag sideways to turn freely"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          dial.current = { x: e.clientX, dragged: false };
          onDialStart();
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = dial.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          if (!d.dragged && Math.abs(dx) < SLOP) return;
          d.dragged = true;
          onDial(dx, freeHand(e));
        }}
        onPointerCancel={() => (dial.current = null)}
        onClick={() => {
          // A drag on the dial ends in a click too: only a plain click (or Enter) turns a quarter.
          const dragged = dial.current?.dragged;
          dial.current = null;
          if (!dragged) onQuarter();
        }}
        className={`${round} cursor-ew-resize touch-none`}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={iconStroke(24, 24)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {/* A circling arrow, clockwise: turn */}
          <path d="M20 12.5A8 8 0 1 1 12 4.5h3" />
          <path d="M12.5 2l2.5 2.5-2.5 2.5" />
        </svg>
      </button>
    </>
  );
}
