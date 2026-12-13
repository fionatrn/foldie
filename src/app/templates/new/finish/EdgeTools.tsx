"use client";

import { useState } from "react";
import { panel } from "@/components/appStyles";
import { iconStroke } from "@/lib/line";
import { EDGE_PROFILES, type EdgeProfile } from "@/lib/edges";

export const PROFILE_NAME: Record<EdgeProfile, string> = {
  straight: "Straight",
  rounded: "Rounded corners",
  notch: "Notch",
  thumb: "Thumb notch",
  wave: "Wave",
};

/** Each profile on the top edge of a small page, drawn larger than life so it reads at icon size. */
const ICONS: Record<EdgeProfile, string> = {
  straight: "M4 7H18V17H4Z",
  rounded: "M4 17V10.5Q4 7 7.5 7H14.5Q18 7 18 10.5V17Z",
  notch: "M4 7H7.5L9 9.5H13L14.5 7H18V17H4Z",
  thumb: "M4 7H8A3 3 0 0 0 14 7H18V17H4Z",
  wave: "M4 7Q5.75 10 7.5 7Q9.25 10 11 7Q12.75 10 14.5 7Q16.25 10 18 7V17H4Z",
};

export function ProfileIcon({ profile, size = 22 }: { profile: EdgeProfile; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden>
      <path d={ICONS[profile]} stroke="currentColor" strokeWidth={iconStroke(size, 22)} strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The bar over a picked edge: the shapes it can be cut in. `cut` is false where the edge carries a glue tab or flap,
 * which folds there: no shape can be cut into a fold.
 */
export function EdgeBar({ profile, cut, onProfile, children }: { profile: EdgeProfile; cut: boolean; onProfile: (p: EdgeProfile) => void; children?: React.ReactNode }) {
  return (
    <div
      role="toolbar"
      aria-label="Edge"
      onPointerDown={(e) => e.stopPropagation()}
      className={`${panel} pointer-events-auto flex min-h-[46px] w-max items-center gap-1.5 rounded-[23px] px-3 py-1.5 motion-safe:animate-[pop_160ms_ease-out]`}
    >
      {children}
      {EDGE_PROFILES.map((p) => (
        <button
          key={p}
          type="button"
          aria-label={PROFILE_NAME[p]}
          data-tip={PROFILE_NAME[p]}
          aria-pressed={cut && profile === p}
          disabled={!cut}
          onClick={() => onProfile(p)}
          className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-ink-soft/30 bg-white text-ink outline-offset-2 transition-transform hover:scale-110 disabled:pointer-events-none disabled:opacity-35 ${
            cut && profile === p ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
          }`}
        >
          <ProfileIcon profile={p} size={22} />
        </button>
      ))}
    </div>
  );
}

/** The flaps an outer edge can carry, "none" for a bare cut edge. */
export const FLAP_CHOICES = ["none", "glue", "tuck", "dust", "lock"] as const;
export type FlapChoice = (typeof FLAP_CHOICES)[number];

export const FLAP_NAME: Record<FlapChoice, string> = { none: "No flap", glue: "Glue tab", tuck: "Tuck flap", dust: "Dust flap", lock: "Lock tab" };

/** Each flap standing off the top of a small page. */
const FLAP_ICONS: Record<FlapChoice, string> = {
  none: "M4 10H18V18H4Z",
  glue: "M4 10H18V18H4ZM6 10L7.5 6H14.5L16 10",
  tuck: "M4 10H18V18H4ZM4.5 10V6.5Q4.5 3.5 8 3.5H14Q17.5 3.5 17.5 6.5V10",
  dust: "M4 10H18V18H4ZM4 10L5.5 5.5Q5.8 4.5 6.8 4.5H10L12.5 10",
  lock: "M4 10H18V18H4ZM8.5 10V6.5H13.5V10",
};

export function FlapIcon({ flap, size = 22 }: { flap: FlapChoice; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden>
      <path d={FLAP_ICONS[flap]} stroke="currentColor" strokeWidth={iconStroke(size, 22)} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** The flap choices in a picked edge's bar, and the flap's depth where it has one. */
export function FlapChoices({
  flap,
  depth,
  onFlap,
  onDepth,
  onMirror,
}: {
  flap: FlapChoice;
  depth: number;
  onFlap: (f: FlapChoice) => void;
  onDepth: (mm: number) => void;
  /** Turns a dust flap's slant to its other side. */
  onMirror: () => void;
}) {
  return (
    <>
      {FLAP_CHOICES.map((f) => (
        <button
          key={f}
          type="button"
          aria-label={FLAP_NAME[f]}
          data-tip={FLAP_NAME[f]}
          aria-pressed={flap === f}
          onClick={() => onFlap(f)}
          className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-ink-soft/30 bg-white text-ink outline-offset-2 transition-transform hover:scale-110 ${
            flap === f ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
          }`}
        >
          <FlapIcon flap={f} />
        </button>
      ))}
      {flap !== "none" && <DepthInput depth={depth} onDepth={onDepth} />}
      {flap === "dust" && (
        <button
          type="button"
          aria-label="Mirror flap"
          data-tip="Mirror flap"
          onClick={onMirror}
          className="grid size-[34px] place-items-center rounded-full text-ink transition-colors hover:bg-[#E7EDF3] hover:text-dusk"
        >
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
            <path d="M11 3.5v15M8.5 6.5 4 16h4.5zM13.5 6.5 18 16h-4.5z" stroke="currentColor" strokeWidth={iconStroke(22, 22)} strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </button>
      )}
      <span aria-hidden className="mx-1 h-6 w-[1.5px] bg-[#E2DED9]" />
    </>
  );
}

/** The flap's depth in mm, typed: what is typed stays while it is not yet a depth, as while the field is cleared. */
function DepthInput({ depth, onDepth }: { depth: number; onDepth: (mm: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="ml-1 flex items-center gap-1 rounded-full border-[length:var(--line)] border-ink-soft/30 bg-white px-2.5 text-[16px] text-ink-soft focus-within:border-dusk">
      <input
        type="number"
        aria-label="Flap depth in mm"
        data-tip="Depth"
        min={2}
        max={300}
        value={draft ?? Math.round(depth * 10) / 10}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(v) && v >= 2) onDepth(Math.min(v, 300));
        }}
        onBlur={() => setDraft(null)}
        className="w-12 bg-transparent py-1 text-right tabular-nums text-ink outline-none"
      />
      mm
    </label>
  );
}
