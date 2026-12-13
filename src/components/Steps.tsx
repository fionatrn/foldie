import Link from "next/link";
import { LINE } from "@/lib/line";

const STEPS = ["Templates", "Design", "Print"];

/**
 * Figma "Steps" (67:165): where the user is in the flow, Templates → Design → Print.
 * A step with an href is a link when it is done or the very next one; `onStep` runs before that link navigates,
 * and may take the navigation over by preventing the click's default.
 */
export function Steps({
  current,
  hrefs = [],
  onStep,
}: {
  current: number;
  hrefs?: (string | undefined)[];
  onStep?: (index: number, e: React.MouseEvent) => void;
}) {
  return (
    <ol className="flex items-center gap-x-2 text-[18px] text-ink sm:flex-wrap sm:gap-x-3 sm:gap-y-1" aria-label="Progress">
      {STEPS.map((label, i) => {
        const state = i < current ? "done" : i === current ? "now" : "todo";
        const inner = (
          <>
            <span
              className={`grid size-7 place-items-center rounded-full border-[length:var(--line)] text-[15px] leading-none transition-colors group-hover:border-ink group-hover:text-ink ${
                state === "now"
                  ? "border-dusk bg-dusk text-[#F8F4EF]"
                  : state === "done"
                    ? "border-dusk text-dusk"
                    : "border-dashed border-ink-soft"
              }`}
            >
              {i + 1}
            </span>
            {/* On a phone only the step one is on says its name; the others are their numbers, named for screen readers. */}
            <span className={state === "now" ? "text-dusk" : "max-sm:sr-only"}>{label}</span>
          </>
        );
        const href = hrefs[i];
        return (
          <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={state === "now" ? "step" : undefined}>
            {href && (state === "done" || i === current + 1) ? (
              <Link href={href} onClick={onStep && ((e) => onStep(i, e))} className="group flex items-center gap-2">
                {inner}
              </Link>
            ) : (
              <span className="flex items-center gap-2">{inner}</span>
            )}
            {/* The dashes are counted out along the wave (pathLength), so it starts and ends on a whole dash. */}
            {i < STEPS.length - 1 && (
              <>
                <svg width="24" height="8" viewBox="0 0 24 8" aria-hidden className="text-ink-soft/60 sm:hidden">
                  <path d="M1 4 Q6.5 1 12 4 T23 4" pathLength={27} fill="none" stroke="currentColor" strokeWidth={LINE} strokeDasharray="3 3" strokeLinecap="round" />
                </svg>
                <svg width="48" height="8" viewBox="0 0 48 8" aria-hidden className="text-ink-soft/60 max-sm:hidden">
                  <path d="M1 4 Q6.75 1 12.5 4 T24 4 T35.5 4 T47 4" pathLength={51} fill="none" stroke="currentColor" strokeWidth={LINE} strokeDasharray="3 3" strokeLinecap="round" />
                </svg>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}
