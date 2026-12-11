"use client";

import { useEffect, useRef, useState } from "react";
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
