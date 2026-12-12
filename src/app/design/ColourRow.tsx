"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import type { Swatch } from "@/lib/design";
import { iconStroke } from "@/lib/line";
import { ColourPicker } from "./ColourPicker";
import { SwatchButton } from "./SwatchButton";

function Plus() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth={iconStroke(16, 16)} strokeLinecap="round" />
    </svg>
  );
}

/**
 * A row of colours to pick from, led by a "+" that mixes a new one. A colour mixed here is
 * saved with the others, so it shows wherever colours are picked, and is picked here at once.
 */
export function ColourRow({
  label,
  swatches,
  value,
  onPick,
  onMix,
  nameOf = (s) => s.name,
  lead,
}: {
  label: string;
  swatches: Swatch[];
  /** The colour in use, if any. */
  value?: string;
  onPick: (hex: string) => void;
  /** Keeps a newly mixed colour with the saved ones. */
  onMix: (hex: string) => void;
  nameOf?: (s: Swatch) => string;
  /** A first choice after the "+" that is not a colour of its own. */
  lead?: ReactNode;
}) {
  const [mixing, setMixing] = useState(false);
  const mixButton = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setMixing(false);
    mixButton.current?.focus();
  }, []);

  return (
    <div className="relative">
      <div role="group" aria-label={label} className="flex flex-wrap gap-3 max-sm:-mx-4 max-sm:flex-nowrap max-sm:gap-2 max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1 max-sm:[scrollbar-width:none] max-sm:[&>button]:size-[30px] max-sm:[&>button]:shrink-0">
        <button
          ref={mixButton}
          type="button"
          aria-label="Mix your own colour"
          data-tip="Mix your own colour"
          aria-haspopup="dialog"
          aria-expanded={mixing}
          onClick={() => setMixing((m) => !m)}
          className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-dashed text-ink-soft transition-[scale,border-color,color] hover:scale-110 ${
            mixing ? "border-dusk text-dusk" : "border-ink-soft/45"
          }`}
        >
          <Plus />
        </button>
        {lead}
        {swatches.map((s) => (
          <SwatchButton key={s.id} swatch={s} name={nameOf(s)} on={value?.toLowerCase() === s.hex.toLowerCase()} onPick={() => onPick(s.hex)} />
        ))}
      </div>
      {mixing && (
        <ColourPicker
          start={value ?? ""}
          trigger={mixButton}
          onSave={(hex) => {
            onMix(hex);
            onPick(hex);
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
