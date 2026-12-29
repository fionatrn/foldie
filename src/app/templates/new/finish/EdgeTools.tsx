"use client";

import { useState } from "react";
import { deleteHover, panel } from "@/components/appStyles";
import { MIRROR_ICON } from "@/components/mirrorIcon";
import { TechniqueIcon } from "@/components/TechniqueIcon";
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
 * The bar over a picked edge: its shape, opening the shapes it can be cut in to its right. `cut` is false where the edge
 * carries a glue tab, which folds there: no shape can be cut into a fold.
 */
export function EdgeBar({ profile, cut, onProfile, children }: { profile: EdgeProfile; cut: boolean; onProfile: (p: EdgeProfile) => void; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      role="toolbar"
      aria-label="Edge"
      onPointerDown={(e) => e.stopPropagation()}
      className={`${panel} pointer-events-auto flex min-h-[46px] w-max items-center gap-0.5 rounded-[23px] px-3 motion-safe:animate-[pop_160ms_ease-out]`}
    >
      <div className="relative">
        <button
          type="button"
          aria-label={`Edge shape: ${PROFILE_NAME[profile]}`}
          data-tip="Edge shape"
          aria-haspopup="true"
          aria-expanded={open}
          disabled={!cut}
          onClick={() => setOpen((o) => !o)}
          className={`flex h-[42px] items-center gap-1.5 rounded-full px-4 transition-colors disabled:pointer-events-none disabled:opacity-35 sm:max-lg:h-[38px] max-sm:h-9 max-sm:px-3 ${
            open ? "bg-[#E7EDF3] text-dusk" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
          }`}
        >
          <ProfileIcon profile={profile} size={24} />
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth={iconStroke(14, 16)} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <div role="group" aria-label="Edge shapes" className={`${panel} absolute left-0 top-full z-20 mt-2 flex w-max gap-2 p-3.5 motion-safe:animate-[pop_160ms_ease-out] origin-top-left`}>
            {EDGE_PROFILES.map((p) => (
              <button
                key={p}
                type="button"
                aria-label={PROFILE_NAME[p]}
                data-tip={PROFILE_NAME[p]}
                aria-pressed={profile === p}
                onClick={() => {
                  onProfile(p);
                  setOpen(false);
                }}
                className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-ink-soft/30 bg-white text-ink outline-offset-2 transition-transform hover:scale-110 ${
                  profile === p ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
                }`}
              >
                <ProfileIcon profile={p} size={22} />
              </button>
            ))}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

/** What an outer edge can carry, the half-moon lock only where its page lies on another. */
export const FLAP_KINDS = ["glue", "tuck", "dust", "lock", "wall", "moon"] as const;
export type FlapChoice = (typeof FLAP_KINDS)[number];

export const FLAP_NAME: Record<FlapChoice, string> = { glue: "Glue tab", tuck: "Tuck flap", dust: "Dust flap", lock: "Lock tab", wall: "Double wall", moon: "Half-moon lock" };

/** Each flap standing off the top of a small page. */
const FLAP_ICONS: Record<Exclude<FlapChoice, "moon">, string> = {
  glue: "M4 10H18V18H4ZM6 10L7.5 6H14.5L16 10",
  tuck: "M4 10H18V18H4ZM4.5 10V6.5Q4.5 3.5 8 3.5H14Q17.5 3.5 17.5 6.5V10",
  dust: "M4 10H18V18H4ZM4 10L5.5 5.5Q5.8 4.5 6.8 4.5H10L12.5 10",
  lock: "M4 10H18V18H4ZM8.5 10V6.5H13.5V10",
  wall: "M4 10H18V18H4ZM5 10V3.5H17V10",
};

export function FlapIcon({ flap, size = 22 }: { flap: FlapChoice; size?: number }) {
  if (flap === "moon") return <TechniqueIcon name="halfMoonLock" size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden>
      <path d={FLAP_ICONS[flap]} stroke="currentColor" strokeWidth={iconStroke(size, 22)} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const round = "grid size-[42px] shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-[#E7EDF3] hover:text-dusk sm:max-lg:size-[38px] max-sm:size-9";

/** Add flap, in a picked edge's bar: a page with a flap and a plus. */
export function AddFlapButton({ onAdd }: { onAdd: () => void }) {
  return (
    <>
      <span aria-hidden className="mx-1 h-6 w-[1.5px] bg-[#E2DED9]" />
      <button type="button" aria-label="Add flap" data-tip="Add flap" onClick={onAdd} className={round}>
        <svg width="27" height="27" viewBox="0 0 22 22" fill="none" aria-hidden>
          <path d="M4 11H14V18H4ZM5.5 11L6.8 7.5H11.2L12.5 11M17 4.5v6M14 7.5h6" stroke="currentColor" strokeWidth={iconStroke(27, 22)} strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      </button>
    </>
  );
}

/** The bar over a picked edge's flap: its kind, opening the kinds to its right; its depth; a dust flap's mirror; the bin. */
export function FlapBar({
  flap,
  depth,
  onFlap,
  onDepth,
  onMirror,
  lock,
  onLock,
  moon,
  onDelete,
}: {
  flap: FlapChoice;
  depth: number;
  onFlap: (f: FlapChoice) => void;
  onDepth: (mm: number) => void;
  /** Turns a dust flap's slant to its other side. */
  onMirror: () => void;
  /** Whether a double wall has lock tabs on its far edge; turned on and off. */
  lock?: boolean;
  onLock?: () => void;
  /** Whether a half-moon lock can go here: the edge lies on another page once folded. */
  moon?: boolean;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      role="toolbar"
      aria-label="Flap"
      onPointerDown={(e) => e.stopPropagation()}
      className={`${panel} pointer-events-auto flex min-h-[46px] w-max items-center gap-0.5 rounded-[23px] px-3 motion-safe:animate-[pop_160ms_ease-out]`}
    >
      <div className="relative">
        <button
          type="button"
          aria-label={`Flap: ${FLAP_NAME[flap]}`}
          data-tip="Kind of flap"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`flex h-[42px] items-center gap-1.5 rounded-full px-4 transition-colors sm:max-lg:h-[38px] max-sm:h-9 max-sm:px-3 ${
            open ? "bg-[#E7EDF3] text-dusk" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
          }`}
        >
          <FlapIcon flap={flap} size={24} />
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth={iconStroke(14, 16)} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <div role="group" aria-label="Flap kinds" className={`${panel} absolute left-0 top-full z-20 mt-2 flex w-max gap-2 p-3.5 motion-safe:animate-[pop_160ms_ease-out] origin-top-left`}>
            {FLAP_KINDS.filter((f) => f !== "moon" || moon).map((f) => (
              <button
                key={f}
                type="button"
                aria-label={FLAP_NAME[f]}
                data-tip={FLAP_NAME[f]}
                aria-pressed={flap === f}
                onClick={() => {
                  onFlap(f);
                  setOpen(false);
                }}
                className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-ink-soft/30 bg-white text-ink outline-offset-2 transition-transform hover:scale-110 ${
                  flap === f ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
                }`}
              >
                <FlapIcon flap={f} />
              </button>
            ))}
          </div>
        )}
      </div>
      {flap !== "moon" && <DepthInput depth={depth} onDepth={onDepth} />}
      {flap === "dust" && (
        <button type="button" aria-label="Mirror flap" data-tip="Mirror flap" onClick={onMirror} className={round}>
          <svg width="27" height="27" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={iconStroke(27, 22)} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
            {MIRROR_ICON}
          </svg>
        </button>
      )}
      {flap === "wall" && (
        <button
          type="button"
          aria-label="Lock tabs"
          data-tip="Lock tabs"
          aria-pressed={!!lock}
          onClick={onLock}
          className={`${round} ${lock ? "bg-[#E7EDF3] text-dusk" : ""}`}
        >
          <svg width="24" height="24" viewBox="0 0 22 22" fill="none" aria-hidden>
            <path d="M4 4H18V12H4ZM6.5 12 7.5 15.5H10.5L11.5 12M12.5 12 13.5 15.5H16.5L17.5 12M3 18.5H19" stroke="currentColor" strokeWidth={iconStroke(24, 22)} strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </button>
      )}
      <span aria-hidden className="mx-1 h-6 w-[1.5px] bg-[#E2DED9]" />
      <button type="button" aria-label="Delete flap" data-tip="Delete flap" onClick={onDelete} className={`${round} ${deleteHover}`}>
        <svg width="27" height="27" viewBox="0 0 22 22" fill="none" aria-hidden>
          <path d="M4.5 6.5h13M9 6.5V4.5h4v2M6.5 6.5l.8 11h7.4l.8-11" stroke="currentColor" strokeWidth={iconStroke(27, 22)} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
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
