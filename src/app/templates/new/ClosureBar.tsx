"use client";

import { useState, type CSSProperties } from "react";
import { barShell } from "@/app/design/TextBar";
import { TechniqueIcon, type TechniqueIconName } from "@/components/TechniqueIcon";
import type { ClosureKind } from "@/lib/boxes";
import { iconStroke } from "@/lib/line";

/** What an end can be closed with, as the bar offers it. */
const CLOSURES: { kind: ClosureKind; name: string; icon: TechniqueIconName }[] = [
  { kind: "snap", name: "Snap-lock", icon: "snapLockBottom" },
  { kind: "tuck", name: "Tuck flap", icon: "tuckBottom" },
];

const PALE = "#FBF0CF";
const BUBBLE = "#F3DF9C";
/** The icons' faces take the colour they sit on. */
const ground = (on: boolean) => ({ "--icon-ground": on ? BUBBLE : PALE }) as CSSProperties;
const bubble = "text-ink transition-colors hover:bg-[#F3DF9C] hover:[--icon-ground:#F3DF9C]!";

/** The yellow bar for a marked end of a box: what closes it, opening the closures there are, and turning it to the next wall. */
export function ClosureBar({ closure, onChoose, onTurn }: { closure: ClosureKind | null; onChoose: (kind: ClosureKind) => void; onTurn: () => void }) {
  const [open, setOpen] = useState(false);
  const now = CLOSURES.find((c) => c.kind === closure);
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
          className={`flex h-[34px] items-center gap-1.5 rounded-full px-3 max-sm:h-7 max-sm:px-2 ${bubble} ${open ? "bg-[#F3DF9C]" : ""}`}
        >
          {now ? (
            <TechniqueIcon name={now.icon} size={26} />
          ) : (
            // An end with nothing on it yet: the box, its rim open.
            <svg width="26" height="26" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={iconStroke(26, 22)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 9 11 5.5 18 9 11 12.5ZM4 9v6L11 18.5 18 15V9M11 12.5v6" />
            </svg>
          )}
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth={iconStroke(14, 16)} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <div
            role="group"
            aria-label="Closures"
            className="absolute left-0 top-full z-20 mt-2 flex w-max origin-top-left gap-2 rounded-[16px] bg-[#FBF0CF] p-3 shadow-[0_18px_40px_-24px_rgba(58,56,54,0.35)] motion-safe:animate-[pop_160ms_ease-out]"
          >
            {CLOSURES.map(({ kind, name, icon }) => (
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
                className={`grid size-[42px] place-items-center rounded-full ${bubble} ${closure === kind ? "bg-[#F3DF9C]" : ""}`}
              >
                <TechniqueIcon name={icon} size={30} />
              </button>
            ))}
          </div>
        )}
      </div>
      {closure && (
        <>
          <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-[#D9B44A]/60 max-sm:mx-px max-sm:h-5" />
          <button type="button" aria-label="Turn closure" data-tip="Turn to the next side" onClick={onTurn} className={`grid size-[34px] shrink-0 place-items-center rounded-full max-sm:size-7 ${bubble}`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={iconStroke(22, 24)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M20 12.5A8 8 0 1 1 12 4.5h3" />
              <path d="M12.5 2l2.5 2.5-2.5 2.5" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}
