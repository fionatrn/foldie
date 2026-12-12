"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
    <span aria-hidden className={`${box} ${onRename ? "cursor-text" : "cursor-pointer"}`} onClick={onPick} onDoubleClick={onRename && (() => setEditing(true))}>
      {name}
    </span>
  );
}

/**
 * The column beside a shelf: the picked one's card and the way on under it.
 * On a phone it is a sheet pinned to the bottom of the screen: a handle, a short line about the picked one
 * (`peek`) and the buttons; the handle, or the line, pulls the whole card up over the shelf.
 */
export function SheetColumn({ label, peek, actions, children }: { label: string; peek: ReactNode; actions: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={`flex flex-col justify-between gap-5 lg:min-h-0 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:gap-3 max-sm:rounded-t-[22px] max-sm:bg-white max-sm:px-5 max-sm:pt-1.5 max-sm:pb-[max(16px,env(safe-area-inset-bottom))] max-sm:shadow-[0_-18px_40px_-20px_rgba(58,56,54,0.4)] ${open ? "max-sm:top-[12svh]" : ""}`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? `Hide ${label}` : `Show ${label}`}
        onClick={() => setOpen(!open)}
        className="mx-auto grid h-7 w-20 cursor-pointer place-items-center sm:hidden"
      >
        <span aria-hidden className="h-[5px] w-11 rounded-full bg-ink-soft/30" />
      </button>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 cursor-pointer items-center gap-3 text-left sm:hidden">
          {peek}
        </button>
      )}
      <div className={`flex min-h-0 flex-col lg:flex-1 ${open ? "max-sm:flex-1 max-sm:overflow-y-auto max-sm:[scrollbar-width:none]" : "max-sm:hidden"}`}>{children}</div>
      {actions}
    </div>
  );
}
