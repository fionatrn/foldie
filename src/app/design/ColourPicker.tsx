"use client";

import { useEffect, useEffectEvent, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { deleteHover, outlinePill, panel, text } from "@/components/appStyles";
import { isHex } from "@/lib/design";
import { colourAt, nativeDropper } from "@/lib/eyedropper";
import { PIPETTE_CURSOR, PIPETTE_PATHS } from "@/components/cursors";
import { iconStroke } from "@/lib/line";

type Hsv = { h: number; s: number; v: number };

function hsvToHex({ h, s, v }: Hsv) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return `#${[f(5), f(3), f(1)].map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function hexToHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

/** How wide the mixer is, in px. */
export const PICKER_W = 248;

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * The popup under the "+" swatch: mix a colour on a saturation/brightness
 * field and a hue strip (or type its hex), then save it to the colour row. Opened on a saved colour
 * (with `onDelete`), it changes that colour, or deletes it.
 */
export function ColourPicker({
  start,
  onSave,
  onTry,
  onClose,
  onDelete,
  trigger,
  at,
}: {
  start: string;
  /** The button that opens the popup: pressing it is not a press outside. */
  trigger: RefObject<HTMLElement | null>;
  onSave: (hex: string) => void;
  /** The colour as it is being mixed, to show where it would go; null once the popup is gone, saved or not. */
  onTry: (hex: string | null) => void;
  onClose: () => void;
  /** Deletes the saved colour being changed. */
  onDelete?: () => void;
  /** Where it opens in its row (px from the row's top left); left out, under the whole row. */
  at?: { top: number; left: number } | null;
}) {
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(isHex(start) ? start : "#6A83A3"));
  const hex = hsvToHex(hsv);
  const [typed, setTyped] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);

  // What is being mixed shows in the design at once; opening the popup alone changes nothing there.
  const [startHex] = useState(hex);
  const touched = useRef(false);
  const tryOut = useEffectEvent(onTry);
  useEffect(() => {
    if (!touched.current && hex === startHex) return;
    touched.current = true;
    tryOut(hex);
  }, [hex, startHex]);
  useEffect(() => () => tryOut(null), []);

  // Close on Escape or a press outside; the trigger takes focus back (see DesignZone).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!root.current?.contains(t) && !trigger.current?.contains(t)) onClose();
    };
    document.addEventListener("keydown", onKey);
    // On the way down: a press on a text or sticker goes no further than the page.
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [onClose, trigger]);

  const takeHex = (v: string) => {
    setHsv(hexToHsv(v));
    setTyped(null);
  };

  // The pipette: the browser's own where there is one (any pixel on screen), else ours (a fill on the page).
  const [picking, setPicking] = useState(false);
  const pipette = async () => {
    const native = nativeDropper();
    if (!native) return setPicking((p) => !p);
    setPicking(true);
    try {
      const { sRGBHex } = await native.open();
      if (isHex(sRGBHex)) takeHex(sRGBHex.toUpperCase());
    } catch {
      // Escape in the browser's own pipette: nothing picked.
    }
    setPicking(false);
  };

  useEffect(() => {
    if (!picking || nativeDropper()) return;
    const swallow = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const onDown = (e: PointerEvent) => {
      if (root.current?.contains(e.target as Node)) return;
      swallow(e);
      // The rest of this press is the pipette's too: the page under it is not picked or moved.
      const rest = ["mousedown", "pointerup", "mouseup", "click"] as const;
      // Let go of them once the press is over (added first: the swallowed pointerup stops later listeners).
      window.addEventListener(
        "pointerup",
        () => setTimeout(() => rest.forEach((t) => window.removeEventListener(t, swallow, { capture: true }))),
        { capture: true, once: true },
      );
      rest.forEach((t) => window.addEventListener(t, swallow, { capture: true }));
      const hex = colourAt(e.clientX, e.clientY, e.target as Element);
      if (hex) takeHex(hex);
      setPicking(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      swallow(e);
      setPicking(false);
    };
    const cursor = document.createElement("style");
    // Everything drawn answers the pipette, art that lets presses through to the page under it too.
    cursor.textContent = `*, *::before, *::after { cursor: ${PIPETTE_CURSOR} !important; pointer-events: auto !important; }`;
    document.head.append(cursor);
    window.addEventListener("pointerdown", onDown, { capture: true });
    window.addEventListener("keydown", onKey, { capture: true });
    return () => {
      cursor.remove();
      window.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("keydown", onKey, { capture: true });
    };
  }, [picking]);

  const pickAt = (e: ReactPointerEvent) => {
    const r = field.current!.getBoundingClientRect();
    setHsv((c) => ({ ...c, s: clamp((e.clientX - r.left) / r.width), v: 1 - clamp((e.clientY - r.top) / r.height) }));
    setTyped(null);
  };

  return (
    <div
      ref={root}
      role="dialog"
      aria-label={onDelete ? "Change a colour" : "Mix a colour"}
      style={at ? { top: at.top, left: at.left, width: PICKER_W } : { width: PICKER_W }}
      className={`${panel} absolute left-0 top-full z-20 mt-2 p-3.5 pt-11 ${text} motion-safe:animate-[pop_160ms_ease-out] origin-top-left`}
    >
      <button
        type="button"
        aria-label="Close"
        data-tip="Close"
        onClick={onClose}
        className="absolute right-3.5 top-2.5 grid size-7 place-items-center rounded-full text-ink-soft transition-colors hover:bg-[#E7EDF3] hover:text-dusk"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={iconStroke(16, 16)} strokeLinecap="round" aria-hidden>
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
      <div
        ref={field}
        aria-hidden
        className="relative h-[132px] cursor-crosshair touch-none overflow-hidden rounded-[10px]"
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))`,
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pickAt(e);
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && pickAt(e)}
      >
        <span
          className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.3)]"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }}
        />
      </div>

      <input
        type="range"
        min={0}
        max={359}
        value={Math.round(hsv.h)}
        aria-label="Hue"
        onChange={(e) => {
          setHsv((c) => ({ ...c, h: Number(e.target.value), s: c.s || 0.6, v: c.v || 0.8 }));
          setTyped(null);
        }}
        className="mt-3 block h-3 w-full cursor-pointer appearance-none rounded-full [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-transparent [&::-moz-range-thumb]:shadow-[0_0_0_1px_rgba(0,0,0,0.3)] [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_rgba(0,0,0,0.3)]"
        style={{
          background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
        }}
      />

      <div className="mt-3 flex items-center gap-2.5">
        <span aria-hidden className="size-[34px] shrink-0 rounded-full border-[length:var(--line)] border-ink-soft/30" style={{ background: hex }} />
        <input
          aria-label="Hex code"
          value={typed ?? hex}
          spellCheck={false}
          maxLength={8}
          onChange={(e) => {
            const v = `#${e.target.value.replace(/^#+/, "").trim()}`;
            setTyped(v);
            if (isHex(v)) setHsv(hexToHsv(v));
          }}
          onBlur={() => setTyped(null)}
          className="min-w-0 flex-1 rounded-[8px] border-[length:var(--line)] border-ink-soft/30 px-2.5 py-1 font-mono text-[16px] uppercase outline-none focus:border-dusk"
        />
        <button
          type="button"
          aria-label="Pick a colour"
          data-tip="Pick a colour"
          aria-pressed={picking}
          onClick={pipette}
          className={`grid size-[34px] shrink-0 place-items-center rounded-full transition-colors hover:bg-[#E7EDF3] hover:text-dusk ${picking ? "bg-[#E7EDF3] text-dusk" : "text-ink-soft"}`}
        >
          <PipetteIcon />
        </button>
      </div>

      <div className="mt-3.5 flex items-center justify-end gap-3">
        {onDelete && (
          <button
            type="button"
            aria-label="Delete colour"
            data-tip="Delete colour"
            onClick={onDelete}
            className={`mr-auto grid size-[34px] shrink-0 place-items-center rounded-full text-ink-soft transition-colors ${deleteHover}`}
          >
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={iconStroke(22, 22)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4.5 6.5h13M9 6.5V4.5h4v2M6.5 6.5l.8 11h7.4l.8-11" />
            </svg>
          </button>
        )}
        <button type="button" onClick={() => onSave(hex)} className={`${outlinePill} whitespace-nowrap border-dusk text-dusk`}>
          Save colour
        </button>
      </div>
    </div>
  );
}

/** A pipette, tip at the bottom left, in the same line as the other icons. */
function PipetteIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={iconStroke(22, 22)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PIPETTE_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
