"use client";

import { useState, type CSSProperties } from "react";
import { barShell, Icon } from "@/app/design/TextBar";
import { TechniqueIcon, type TechniqueIconName } from "@/components/TechniqueIcon";
import type { ClosureKind } from "@/lib/boxes";
import type { BottomKind, TopKind } from "@/lib/cartons";
import { iconStroke } from "@/lib/line";

/** What closes an end, as the bar shows it: "open" is nothing at all, as once it is taken away. */
export type EndKind = ClosureKind | TopKind | BottomKind;
type Choice = { kind: EndKind; name: string; icon: TechniqueIconName };
/** What a top can be closed with: each shown as the box of that kind is in the add menu. */
export const TOPS: Choice[] = [
  { kind: "tuck", name: "Tuck flap", icon: "tuckFlapBox" },
  { kind: "tuck-notch", name: "Tuck flap notch", icon: "tuckFlapNotchBox" },
  { kind: "gable", name: "Gable with handle", icon: "gableBox" },
  { kind: "mailer", name: "Mailer lid", icon: "mailerBox" },
];
const SNAP: Choice = { kind: "snap", name: "Snap-lock", icon: "snapLockBottom" };
/** And a bottom, all of them pointing down. */
export const BOTTOMS: Choice[] = [
  SNAP,
  { kind: "tuck", name: "Tuck bottom", icon: "tuckDown" },
  { kind: "tuck-notch", name: "Tuck bottom notch", icon: "tuckNotchDown" },
];
/** An end of a box lying on its side can become either. */
export const SIDES: Choice[] = [SNAP, ...TOPS];

/** What an end can have without it being a choice there: a plain page, what some objects come with, and a snap-lock kept on a top. */
const AS_KEPT: Omit<Choice, "icon">[] = [
  SNAP,
  { kind: "plain", name: "Plain" },
  { kind: "tray", name: "Plain" },
  { kind: "bakery", name: "Bakery lid" },
];

const PALE = "#FBF0CF";
const BUBBLE = "#F3DF9C";
/** The icons' faces take the colour they sit on. */
const ground = (on: boolean) => ({ "--icon-ground": on ? BUBBLE : PALE }) as CSSProperties;
const bubble = "text-ink transition-colors hover:bg-[#F3DF9C] hover:[--icon-ground:#F3DF9C]!";

/** The yellow bar for a marked end of a box: what closes it, opening the closures there are, and turning it to the next wall. */
export function ClosureBar({
  closure,
  choices,
  turns = !!closure,
  onChoose,
  onTurn,
}: {
  closure: EndKind | null;
  choices: Choice[];
  turns?: boolean;
  onChoose: (kind: EndKind) => void;
  onTurn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const now = choices.find((c) => c.kind === closure) ?? AS_KEPT.find((c) => c.kind === closure);
  return (
    <div role="toolbar" aria-label="Closure" onMouseDown={(e) => e.preventDefault()} className={`${barShell} bg-[#FBF0CF]!`}>
      <div className="relative">
        <button
          type="button"
          aria-label={`Closure: ${now?.name ?? "none"}`}
          data-tip="Closure"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          style={ground(open)}
          className={`flex h-[34px] items-center gap-1.5 rounded-full px-2 max-sm:h-7 ${bubble} ${open ? "bg-[#F3DF9C]" : ""}`}
        >
          <Icon>
            {/* The same whatever closes the end, which its menu marks: the rim of a box, its flap up. */}
            <path d="M3.5 11.8 10.2 8.5 17 11.8 10.2 15.2ZM3.5 11.8v3.4M17 11.8v3.4M10.2 15.2v3.4M10.2 8.5v3M10.2 8.5 11.8 3.2 18.6 6.5 17 11.8" />
          </Icon>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth={iconStroke(14, 16)} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <div
            role="group"
            aria-label="Closures"
            className="absolute left-0 top-full z-20 mt-2 flex w-max origin-top-left gap-1 rounded-[18px] bg-[#FBF0CF] p-2 shadow-[0_18px_40px_-24px_rgba(58,56,54,0.35)] motion-safe:animate-[pop_160ms_ease-out]"
          >
            {choices.map(({ kind, name, icon }) => (
              <button
                key={kind}
                type="button"
                aria-label={name}
                data-tip={name}
                aria-pressed={closure === kind}
                onClick={() => {
                  setOpen(false);
                  if (closure !== kind) onChoose(kind);
                }}
                style={ground(closure === kind)}
                className={`grid size-[60px] place-items-center rounded-[14px] ${bubble} ${closure === kind ? "bg-[#F3DF9C]" : ""}`}
              >
                <TechniqueIcon name={icon} size={44} fit />
              </button>
            ))}
          </div>
        )}
      </div>
      {turns && (
        <>
          <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-[#D9B44A]/60 max-sm:mx-px max-sm:h-5" />
          <button type="button" aria-label="Turn closure" data-tip="Turn to the next side" onClick={onTurn} className={`grid size-[34px] shrink-0 place-items-center rounded-full max-sm:size-7 ${bubble}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={iconStroke(18, 24)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M20 12.5A8 8 0 1 1 12 4.5h3" />
              <path d="M12.5 2l2.5 2.5-2.5 2.5" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}
