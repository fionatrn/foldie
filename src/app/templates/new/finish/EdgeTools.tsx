"use client";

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
