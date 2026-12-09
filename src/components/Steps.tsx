import Link from "next/link";
import { LINE } from "@/lib/line";

const STEPS = ["Templates", "Craft", "Save & export"];

/** Figma "Steps" (67:165): where the user is in the flow, Templates → Craft → Save & export. */
export function Steps({ current, hrefs = [] }: { current: number; hrefs?: (string | undefined)[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[18px] text-ink" aria-label="Progress">
      {STEPS.map((label, i) => {
        const state = i < current ? "done" : i === current ? "now" : "todo";
        const inner = (
          <>
            <span
              className={`grid size-7 place-items-center rounded-full border-[length:var(--line)] text-[15px] leading-none ${
                state === "now"
                  ? "border-dusk bg-mist"
                  : state === "done"
                    ? "border-dusk text-dusk"
                    : "border-dashed border-ink-soft"
              }`}
            >
              {i + 1}
            </span>
            <span>{label}</span>
          </>
        );
        const href = hrefs[i];
        return (
          <li key={label} className="flex items-center gap-3" aria-current={state === "now" ? "step" : undefined}>
            {href && state === "done" ? (
              <Link href={href} className="flex items-center gap-2 hover:text-dusk">
                {inner}
              </Link>
            ) : (
              <span className="flex items-center gap-2">{inner}</span>
            )}
            {i < STEPS.length - 1 && (
              <svg width="48" height="8" viewBox="0 0 48 8" aria-hidden className="text-ink-soft/60">
                <path d="M1 4 Q6.75 1 12.5 4 T24 4 T35.5 4 T47 4" fill="none" stroke="currentColor" strokeWidth={LINE} strokeDasharray="3 3" strokeLinecap="round" />
              </svg>
            )}
          </li>
        );
      })}
    </ol>
  );
}
