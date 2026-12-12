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
            {i < STEPS.length - 1 && (
              <svg width="48" height="8" viewBox="0 0 48 8" preserveAspectRatio="xMinYMid slice" aria-hidden className="w-6 text-ink-soft/60 sm:w-12">
                <path d="M1 4 Q6.75 1 12.5 4 T24 4 T35.5 4 T47 4" fill="none" stroke="currentColor" strokeWidth={LINE} strokeDasharray="3 3" strokeLinecap="round" />
              </svg>
            )}
          </li>
        );
      })}
    </ol>
  );
}
