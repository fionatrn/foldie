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
