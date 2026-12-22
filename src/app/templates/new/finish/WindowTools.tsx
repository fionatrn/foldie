"use client";

import { useState } from "react";
import { deleteHover, panel } from "@/components/appStyles";
import { CURSORS, resizeCursor } from "@/components/cursors";
import { iconStroke, LINE } from "@/lib/line";
import { WINDOW_SHAPES, windowPath, type Window, type WindowShape } from "@/lib/windows";

const DUSK = "#6A83A3";
const INK = "#3A3836";

export const SHAPE_NAME: Record<WindowShape, string> = { heart: "Heart", circle: "Circle", rounded: "Rounded square", arch: "Arch", star: "Star", grip: "Handle" };

/** A window shape on its own, drawn as a line icon `size` px across. */
export function ShapeIcon({ shape, size = 22 }: { shape: WindowShape; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden>
      <path
        d={windowPath({ id: "", face: "", shape, x: 11, y: 11, w: 15, h: 15, rotate: 0 })}
        stroke="currentColor"
        strokeWidth={iconStroke(size, 22)}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Add window: a dark page with a heart-shaped hole in it. */
export function AddWindowIcon() {
  const heart = windowPath({ id: "", face: "", shape: "heart", x: 12, y: 12.6, w: 10.5, h: 10.5, rotate: 0 });
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      <path fillRule="evenodd" fill="currentColor" d={`M7 3H17A4 4 0 0 1 21 7V17A4 4 0 0 1 17 21H7A4 4 0 0 1 3 17V7A4 4 0 0 1 7 3Z${heart}`} />
    </svg>
  );
}

const round = "grid size-[42px] shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-[#E7EDF3] hover:text-dusk sm:max-lg:size-[38px] max-sm:size-9";

/** The bar over a picked window: its shape, opening the shapes to its right, and the bin. */
export function WindowBar({ win, onShape, onDelete }: { win: Window; onShape: (shape: WindowShape) => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      role="toolbar"
      aria-label="Window"
      onPointerDown={(e) => e.stopPropagation()}
      className={`${panel} pointer-events-auto flex min-h-[46px] w-max items-center gap-0.5 rounded-[23px] px-3 motion-safe:animate-[pop_160ms_ease-out]`}
    >
      <div className="relative">
        <button
          type="button"
          aria-label={`Shape: ${SHAPE_NAME[win.shape]}`}
          data-tip="Shape"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`flex h-[42px] items-center gap-1.5 rounded-full px-4 transition-colors sm:max-lg:h-[38px] max-sm:h-9 max-sm:px-3 ${
            open ? "bg-[#E7EDF3] text-dusk" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
          }`}
        >
          <ShapeIcon shape={win.shape} size={24} />
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth={iconStroke(14, 16)} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <div role="group" aria-label="Shapes" className={`${panel} absolute left-0 top-full z-20 mt-2 flex w-max gap-2 p-3.5 motion-safe:animate-[pop_160ms_ease-out] origin-top-left`}>
            {WINDOW_SHAPES.map((s) => (
              <button
                key={s}
                type="button"
                aria-label={SHAPE_NAME[s]}
                data-tip={SHAPE_NAME[s]}
                aria-pressed={win.shape === s}
                onClick={() => {
                  onShape(s);
                  setOpen(false);
                }}
                className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-ink-soft/30 bg-white text-ink outline-offset-2 transition-transform hover:scale-110 ${
                  win.shape === s ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
                }`}
              >
                <ShapeIcon shape={s} size={20} />
              </button>
            ))}
          </div>
        )}
      </div>
      <span aria-hidden className="mx-1 h-6 w-[1.5px] bg-[#E2DED9]" />
      <button type="button" aria-label="Delete window" data-tip="Delete window" onClick={onDelete} className={`${round} ${deleteHover}`}>
        <svg width="27" height="27" viewBox="0 0 22 22" fill="none" aria-hidden>
          <path d="M4.5 6.5h13M9 6.5V4.5h4v2M6.5 6.5l.8 11h7.4l.8-11" stroke="currentColor" strokeWidth={iconStroke(27, 22)} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

export type WindowDrag = "move" | "turn" | "resize" | "width" | "height";

/** Radius (px) of the handles on screen, as the design page's. */
const HANDLE_PX = 11;

/** The cursor on a window's handle: the turning arrow, or the sizing arrow turned with the window. */
function handleCursor(mode: WindowDrag, rotate: number): string {
  if (mode === "turn") return CURSORS.turn;
  return resizeCursor(rotate + (mode === "width" ? 0 : mode === "height" ? 90 : 45));
}

/**
 * A picked window's frame, as a picked sticker's on the design page: dashed box, turn handle on a stem above,
 * size at the corner, width and height on the sides. `px` is screen pixels per mm, so the handles keep their size.
 */
export function WindowHandles({ win, px, onDrag }: { win: Window; px: number; onDrag: (e: React.PointerEvent, mode: WindowDrag) => void }) {
  const r = HANDLE_PX / px;
  const [w, h] = [win.w / 2, win.h / 2];
  const handle = (label: string, mode: WindowDrag, cx: number, cy: number, scale: number, icon: React.ReactNode) => (
    <g
      role="button"
      aria-label={label}
      data-tip={mode === "turn" ? `${label} · Ctrl for no snap` : label}
      transform={`translate(${cx} ${cy}) scale(${(r * scale) / HANDLE_PX})`}
      style={{ cursor: handleCursor(mode, win.rotate) }}
      onPointerDown={(e) => onDrag(e, mode)}
    >
      <circle r={HANDLE_PX} fill="#FFFFFF" stroke={DUSK} strokeWidth={LINE} vectorEffect="non-scaling-stroke" />
      <g fill="none" stroke={DUSK} strokeWidth={LINE * 0.9} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke">
        {icon}
      </g>
    </g>
  );
  return (
    <g transform={`translate(${win.x} ${win.y}) rotate(${win.rotate})`}>
      <rect x={-w} y={-h} width={win.w} height={win.h} fill="none" stroke={DUSK} strokeDasharray="4 3" strokeWidth={LINE} vectorEffect="non-scaling-stroke" className="pointer-events-none" />
      <line y1={-h} y2={-h - r * 2} stroke={DUSK} strokeWidth={LINE} vectorEffect="non-scaling-stroke" />
      {handle("Turn window", "turn", 0, -h - r * 3, 1, (
        <g transform="rotate(-135)">
          <path d="M0 -4.5A4.5 4.5 0 1 1 -4.5 0" />
          <path d="M-6.8 0.6L-4.5 -1.8L-2.2 0.6" />
        </g>
      ))}
      {handle("Resize window", "resize", w, h, 1, (
        <>
          <path d="M-3.8 -3.8L3.8 3.8" />
          <path d="M-3.8 0V-3.8H0M3.8 0V3.8H0" />
        </>
      ))}
      {handle("Width of window", "width", w, 0, 0.8, <path d="M-4.5 0H4.5M-2.3 -2.2L-4.5 0L-2.3 2.2M2.3 -2.2L4.5 0L2.3 2.2" />)}
      {handle("Height of window", "height", 0, h, 0.8, <path d="M0 -4.5V4.5M-2.2 -2.3L0 -4.5L2.2 -2.3M-2.2 2.3L0 4.5L2.2 2.3" />)}
    </g>
  );
}

export { INK as WINDOW_INK };
