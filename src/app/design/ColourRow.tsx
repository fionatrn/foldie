"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import type { Swatch } from "@/lib/design";
import { iconStroke } from "@/lib/line";
import { ColourPicker, PICKER_W } from "./ColourPicker";
import { SwatchButton } from "./SwatchButton";
import { cssBox } from "@/lib/zoom";

function Plus() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth={iconStroke(16, 16)} strokeLinecap="round" />
    </svg>
  );
}

function Pen() {
  return (
    <svg width="14" height="14" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={iconStroke(14, 22) * 1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="block">
      {/* Its outline's box centred on the badge's middle (11, 11). */}
      <path d="M14.75 4.25l3 3L8.25 16.75l-4 1 1-4z" />
    </svg>
  );
}

/**
 * A row of colours to pick from, led by a "+" that mixes a new one. A colour mixed here is
 * saved with the others, so it shows wherever colours are picked, and is picked here at once.
 * A saved colour, once picked, wears a pen: it opens the mixer on it, to change or delete it.
 */
export function ColourRow({
  label,
  swatches,
  value,
  onPick,
  onTry,
  onMix,
  onEdit,
  nameOf = (s) => s.name,
  lead,
}: {
  label: string;
  swatches: Swatch[];
  /** The colour in use, if any. */
  value?: string;
  onPick: (hex: string) => void;
  /** A colour being mixed, to show where it would be picked for; null puts the picked one back. */
  onTry: (hex: string | null) => void;
  /** Keeps a newly mixed colour with the saved ones. */
  onMix: (hex: string) => void;
  /** Changes a saved colour where it is, or (null) deletes it. */
  onEdit?: (old: string, hex: string | null) => void;
  nameOf?: (s: Swatch) => string;
  /** A first choice after the "+" that is not a colour of its own. */
  lead?: ReactNode;
}) {
  const [mixing, setMixing] = useState(false);
  /** The saved colour being changed. */
  const [editing, setEditing] = useState<string | null>(null);
  /** What the saved colour is being changed to, shown on its own swatch. */
  const [changed, setChanged] = useState<string | null>(null);
  const mixButton = useRef<HTMLButtonElement>(null);
  const penButton = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  /** Where the mixer opens: just under the colour it was opened from, kept inside the row. */
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const placeUnder = (el: Element | null) => {
    const box = root.current && cssBox(root.current);
    const r = el && cssBox(el);
    if (!box || !r || !box.width) return setAt(null);
    setAt({ top: r.bottom - box.top, left: Math.max(0, Math.min(r.left - box.left, box.width - PICKER_W)) });
  };
  const close = useCallback(() => {
    setMixing(false);
    mixButton.current?.focus();
  }, []);
  const stopEditing = useCallback(() => {
    setEditing(null);
    (penButton.current ?? mixButton.current)?.focus();
  }, []);

  return (
    <div ref={root} className="relative">
      <div role="group" aria-label={label} className="flex flex-wrap gap-3 max-sm:-mx-4 max-sm:flex-nowrap max-sm:gap-2 max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1 max-sm:[scrollbar-width:none] max-sm:[&>button]:size-[30px] max-sm:[&>button]:shrink-0 max-sm:[&>span]:shrink-0 max-sm:[&>span>button:first-child]:size-[30px]">
        <button
          ref={mixButton}
          type="button"
          aria-label="Mix your own colour"
          data-tip="Mix your own colour"
          aria-haspopup="dialog"
          aria-expanded={mixing}
          onClick={(e) => {
            placeUnder(e.currentTarget);
            setEditing(null);
            setMixing((m) => !m);
          }}
          className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-dashed text-ink-soft transition-[scale,border-color,color] hover:scale-110 ${
            mixing ? "border-dusk text-dusk" : "border-ink-soft/45"
          }`}
        >
          <Plus />
        </button>
        {lead}
        {swatches.map((s) => {
          const on = value?.toLowerCase() === s.hex.toLowerCase();
          const swatch = <SwatchButton key={s.id} swatch={editing === s.hex && changed ? { ...s, hex: changed } : s} name={nameOf(s)} on={on} onPick={() => onPick(s.hex)} />;
          if (!(s.mine && on && onEdit)) return swatch;
          return (
            <span key={s.id} className="relative">
              {swatch}
              <button
                ref={penButton}
                type="button"
                aria-label={`Change ${s.hex}`}
                data-tip="Change or delete"
                aria-haspopup="dialog"
                aria-expanded={editing === s.hex}
                onClick={(e) => {
                  placeUnder(e.currentTarget.parentElement);
                  setMixing(false);
                  setEditing((was) => (was ? null : s.hex));
                }}
                className="absolute -right-2 -top-2 grid size-[22px] place-items-center rounded-full border-[length:var(--line)] border-dusk bg-white text-dusk transition-transform hover:scale-110"
              >
                <Pen />
              </button>
            </span>
          );
        })}
      </div>
      {mixing && (
        <ColourPicker
          start={value ?? ""}
          trigger={mixButton}
          at={at}
          onTry={onTry}
          onSave={(hex) => {
            onMix(hex);
            onPick(hex);
            close();
          }}
          onClose={close}
        />
      )}
      {editing && onEdit && (
        <ColourPicker
          key={editing}
          start={editing}
          trigger={penButton}
          at={at}
          onTry={(hex) => {
            setChanged(hex);
            onTry(hex);
          }}
          onSave={(hex) => {
            onEdit(editing, hex);
            onPick(hex);
            stopEditing();
          }}
          onDelete={() => {
            onEdit(editing, null);
            stopEditing();
          }}
          onClose={stopEditing}
        />
      )}
    </div>
  );
}
