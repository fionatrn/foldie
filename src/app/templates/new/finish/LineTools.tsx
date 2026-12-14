"use client";

import { useState } from "react";
import { deleteHover, panel } from "@/components/appStyles";
import { CURSORS } from "@/components/cursors";
import { iconStroke, LINE } from "@/lib/line";
import { LINE_KINDS, LINE_STYLE, type InnerLine, type LineKind } from "@/lib/lines";

const DUSK = "#6A83A3";

export const KIND_NAME: Record<LineKind, string> = { slit: "Slit", perforation: "Perforation", "half-cut": "Half cut", crease: "Crease" };

/** A kind of line on its own, drawn across a line icon `size` px wide in its own style. */
export function LineKindIcon({ kind, size = 22 }: { kind: LineKind; size?: number }) {
  const style = LINE_STYLE[kind];
  const dash = kind === "perforation" ? "0.1 3.4" : kind === "half-cut" ? "6 2.6 0.1 2.6" : kind === "crease" ? "3.4 2.6" : undefined;
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden>
      <path
        d="M3.5 11h15"
        stroke={style.like === "fold" ? DUSK : "currentColor"}
        strokeWidth={iconStroke(size, 22) * (kind === "perforation" ? 1.6 : 1)}
        strokeDasharray={dash}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Add line: a page with a line across it. */
export function AddLineIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M7 3H17A4 4 0 0 1 21 7V17A4 4 0 0 1 17 21H7A4 4 0 0 1 3 17V7A4 4 0 0 1 7 3Z" fill="currentColor" />
      <path d="M7.5 12h9" stroke="#F8F4EF" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

const round = "grid size-[42px] shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-[#E7EDF3] hover:text-dusk sm:max-lg:size-[38px] max-sm:size-9";

/** The bar over a picked line: its kind, opening the kinds to its right, and the bin. */
export function LineBar({ line, onKind, onDelete }: { line: InnerLine; onKind: (kind: LineKind) => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      role="toolbar"
      aria-label="Line"
      onPointerDown={(e) => e.stopPropagation()}
      className={`${panel} pointer-events-auto flex min-h-[46px] w-max items-center gap-0.5 rounded-[23px] px-3 motion-safe:animate-[pop_160ms_ease-out]`}
    >
      <div className="relative">
        <button
          type="button"
          aria-label={`Kind: ${KIND_NAME[line.kind]}`}
          data-tip="Kind of line"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`flex h-[42px] items-center gap-1.5 rounded-full px-4 transition-colors sm:max-lg:h-[38px] max-sm:h-9 max-sm:px-3 ${
            open ? "bg-[#E7EDF3] text-dusk" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
          }`}
        >
          <LineKindIcon kind={line.kind} size={24} />
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth={iconStroke(14, 16)} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <div role="group" aria-label="Line kinds" className={`${panel} absolute left-0 top-full z-20 mt-2 flex w-max gap-2 p-3.5 motion-safe:animate-[pop_160ms_ease-out] origin-top-left`}>
            {LINE_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                aria-label={KIND_NAME[k]}
                data-tip={KIND_NAME[k]}
                aria-pressed={line.kind === k}
                onClick={() => {
                  onKind(k);
                  setOpen(false);
                }}
                className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-ink-soft/30 bg-white text-ink outline-offset-2 transition-transform hover:scale-110 ${
                  line.kind === k ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
                }`}
              >
                <LineKindIcon kind={k} size={20} />
              </button>
            ))}
          </div>
        )}
      </div>
      <span aria-hidden className="mx-1 h-6 w-[1.5px] bg-[#E2DED9]" />
      <button type="button" aria-label="Delete line" data-tip="Delete line" onClick={onDelete} className={`${round} ${deleteHover}`}>
        <svg width="27" height="27" viewBox="0 0 22 22" fill="none" aria-hidden>
          <path d="M4.5 6.5h13M9 6.5V4.5h4v2M6.5 6.5l.8 11h7.4l.8-11" stroke="currentColor" strokeWidth={iconStroke(27, 22)} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

export type LineDrag = "move" | "a" | "b";

/** Radius (px) of the handles on screen, as a window's. */
const HANDLE_PX = 9;

/** A picked line's two ends, each a handle to drag. `px` is screen pixels per mm, so the handles keep their size. */
export function LineHandles({ line, px, onDrag }: { line: InnerLine; px: number; onDrag: (e: React.PointerEvent, mode: LineDrag) => void }) {
  const r = HANDLE_PX / px;
  return (
    <g>
      {(["a", "b"] as const).map((end) => (
        <circle
          key={end}
          role="button"
          aria-label={end === "a" ? "Start of line" : "End of line"}
          cx={line[end][0]}
          cy={line[end][1]}
          r={r}
          fill="#FFFFFF"
          stroke={DUSK}
          strokeWidth={LINE}
          vectorEffect="non-scaling-stroke"
          style={{ cursor: CURSORS.grab }}
          onPointerDown={(e) => onDrag(e, end)}
        />
      ))}
    </g>
  );
}
