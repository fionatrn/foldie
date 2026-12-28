"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { text } from "@/components/appStyles";
import { NAME_MAX } from "@/lib/templates";

// What the shelves of tiles share, templates and designs alike.

/** Tile grounds from the Figma frame, one per template. */
export const TILE_BG: Record<string, string> = {
  cube: "#E7EDF3",
  "gift-box": "#FBE9EC",
  "little-house": "#F8EFCB",
  pyramid: "#E7EDF3",
  "tent-card": "#F8F4EF",
};

export function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 whitespace-nowrap border-t-[length:var(--line)] border-dashed border-ink-soft/40 py-2.5">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** A tile's name; the user's own can be renamed in place with a double-click. */
export function TileName({ label, name, onPick, onRename }: { label: string; name: string; onPick: () => void; onRename?: (to: string) => void }) {
  const [editing, setEditing] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) field.current?.select();
  }, [editing]);
  const done = (keep: boolean) => {
    if (keep && field.current) onRename?.(field.current.value);
    setEditing(false);
  };
  const box = `mt-2.5 block w-full text-center break-words ${text}`;
  if (editing) {
    return (
      <input
        ref={field}
        aria-label={label}
        defaultValue={name}
        maxLength={NAME_MAX}
        onBlur={() => done(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") done(true);
          if (e.key === "Escape") done(false);
        }}
        style={{ outline: "none" }}
        className={`${box} rounded-[8px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-transparent px-1`}
      />
    );
  }
  return (
    <span aria-hidden className={`${box} mt-[13px]! leading-[20px]! max-sm:leading-[18px]! ${onRename ? "cursor-text" : "cursor-pointer"}`} onClick={onPick} onDoubleClick={onRename && (() => setEditing(true))}>
      {name}
    </span>
  );
}

const PHONE = "(max-width: 639.98px)";
/** How far a drag must go before it is a drag and not a tap, and how much past the peek line it takes to swap in the full card. */
const SLOP = 6;
const REVEAL = 64;

/**
 * The column beside a shelf: the picked one's card and the way on under it.
 * On a phone it is a sheet along the bottom of the screen: a handle, a short line about the picked one
 * (`peek`) and the buttons. Drag the handle or the line to pull the card up as far as you like, or down
 * to close it; a tap on the handle opens it all the way or back to the peek. A tap anywhere else closes
 * it; a tap on a tile brings it back.
 */
export function SheetColumn({ label, peek, actions, children }: { label: string; peek: ReactNode; actions: ReactNode; children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(true);
  /** Sheet height in px while pulled up; null at its own peek height */
  const [height, setHeight] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [peekHeight, setPeekHeight] = useState(0);
  const drag = useRef<{ y: number; from: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);

  const maxHeight = () => window.innerHeight * 0.88;
  const expanded = height !== null && height > peekHeight + REVEAL;

  // A tap outside the sheet closes it; one on a tile brings it back at its peek.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!window.matchMedia(PHONE).matches) return;
      const t = e.target as Element | null;
      if (!t || sheet.current?.contains(t) || t.closest("[role=dialog]")) return;
      if (t.closest("[data-sheet-opener]")) {
        setShown(true);
        setHeight(null);
      } else setShown(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  /** Animate to a height; to the peek, by animating to its measured height and then letting go */
  const settle = (to: number | "peek") => {
    if (to === "peek") {
      setHeight(peekHeight);
      window.setTimeout(() => setHeight((h) => (h === peekHeight ? null : h)), 320);
    } else setHeight(to);
  };

  const toggle = () => {
    if (expanded) return settle("peek");
    const now = sheet.current?.offsetHeight ?? 0;
    if (height === null) setPeekHeight(now);
    setHeight(now);
    requestAnimationFrame(() => requestAnimationFrame(() => setHeight(maxHeight())));
  };

  // The grip starts a drag; the sheet itself holds the pointer, so the drag goes on when the peek line gives way to the card.
  const grip = {
    onPointerDown: (e: ReactPointerEvent) => {
      if (!sheet.current) return;
      const now = sheet.current.offsetHeight;
      if (height === null) setPeekHeight(now);
      drag.current = { y: e.clientY, from: now, moved: false };
    },
    // A drag ends in a click too; only a tap toggles.
    onClickCapture: (e: MouseEvent) => {
      if (!justDragged.current) return;
      justDragged.current = false;
      e.stopPropagation();
    },
  };
  const follow = {
    onPointerMove: (e: ReactPointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dy = d.y - e.clientY;
      if (!d.moved && Math.abs(dy) < SLOP) return;
      // Only a real drag holds the pointer, so a tap still lands on the handle as a click.
      if (!d.moved) {
        setDragging(true);
        sheet.current?.setPointerCapture(e.pointerId);
      }
      d.moved = true;
      setHeight(Math.max(peekHeight * 0.4, Math.min(maxHeight(), d.from + dy)));
    },
    onPointerUp: () => {
      const d = drag.current;
      drag.current = null;
      setDragging(false);
      if (!d?.moved) return;
      justDragged.current = true;
      window.setTimeout(() => (justDragged.current = false), 0);
      const h = sheet.current?.offsetHeight ?? 0;
      if (h < peekHeight - 40) {
        setShown(false);
        setHeight(null);
      } else if (h < peekHeight + REVEAL) settle("peek");
    },
    onPointerCancel: () => {
      drag.current = null;
      setDragging(false);
    },
  };

  return (
    <div
      ref={sheet}
      {...follow}
      style={height !== null ? ({ "--sheet-h": `${height}px` } as CSSProperties) : undefined}
      className={`flex flex-col justify-between gap-5 lg:min-h-0 lg:gap-(--edge) max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:gap-3 max-sm:rounded-t-[22px] max-sm:bg-white max-sm:px-5 max-sm:pt-1.5 max-sm:pb-[max(16px,env(safe-area-inset-bottom))] max-sm:shadow-[0_-18px_40px_-20px_rgba(58,56,54,0.4)] ${height !== null ? "max-sm:h-(--sheet-h)" : ""} ${dragging ? "" : "max-sm:transition-[height,translate] max-sm:duration-300 max-sm:ease-out"} ${shown ? "" : "max-sm:pointer-events-none max-sm:translate-y-[calc(100%+24px)]"}`}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={expanded ? `Hide ${label}` : `Show ${label}`}
        onClick={toggle}
        {...grip}
        className="mx-auto grid h-7 w-20 shrink-0 cursor-grab touch-none place-items-center active:cursor-grabbing sm:hidden"
      >
        <span aria-hidden className="h-[5px] w-11 rounded-full bg-ink-soft/30" />
      </button>
      {!expanded && (
        <button type="button" onClick={toggle} {...grip} className="flex min-w-0 shrink-0 touch-none cursor-pointer items-center gap-3 text-left sm:hidden">
          {peek}
        </button>
      )}
      <div className={`flex min-h-0 flex-col lg:flex-1 ${expanded ? "max-sm:flex-1 max-sm:overflow-y-auto max-sm:[scrollbar-width:none]" : "max-sm:hidden"}`}>{children}</div>
      {!expanded && height !== null && <div aria-hidden className="flex-1 sm:hidden" />}
      {actions}
    </div>
  );
}
