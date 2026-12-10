"use client";

import { useRef, type ReactNode } from "react";
import { LINE } from "@/lib/line";

/** Movement (px) before a press on the turn dial becomes a drag rather than a click. */
const SLOP = 4;

const round = "grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-[#E7EDF3] hover:text-dusk";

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
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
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
  /** The dial dragged `dx` pixels sideways since it was pressed. */
  onDial: (dx: number) => void;
}) {
  const dial = useRef<{ x: number; dragged: boolean } | null>(null);
  return (
    <>
      <ControlButton label="Zoom out" disabled={!canZoomOut} onClick={() => onZoom(1 / 1.4)}>
        <path d="M4 9h10" />
      </ControlButton>
      <output aria-label="Zoom" className="w-[52px] text-center text-[16px] leading-none tabular-nums text-ink-soft">
        {Math.round(percent)}%
      </output>
      <ControlButton label="Zoom in" onClick={() => onZoom(1.4)}>
        <path d="M4 9h10M9 4v10" />
      </ControlButton>
      <ControlButton label={fitLabel} onClick={onFit}>
        <path d="M3 7V3h4M11 3h4v4M15 11v4h-4M7 15H3v-4" />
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
          onDial(dx);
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
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {/* A circling arrow, clockwise: turn */}
          <path d="M14.5 9A5.5 5.5 0 1 1 9 3.5h2.5" />
          <path d="M9.5 1.5l2 2-2 2" />
        </svg>
      </button>
    </>
  );
}
