import { LINE } from "@/lib/line";

/**
 * Hand-drawn turn arrow over a folded preview: it fades in and pulses to say
 * "drag me". Hide it once the shape has been turned. Position and colour come
 * from `className` (it draws in currentColor).
 */
export function TurnHint({ className = "right-1 top-3 text-dusk" }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="Drag to turn"
      viewBox="0 0 64 28"
      width="64"
      height="28"
      fill="none"
      className={`pointer-events-none absolute rotate-[26deg] starting:opacity-0 transition-opacity duration-700 motion-safe:animate-pulse ${className}`}
    >
      <path
        d="M7 19C17 7.5 45 6 57 18.5M7 19L5.5 11.5M7 19L14.5 18.5M57 18.5L58.8 11M57 18.5L49.6 18.4"
        stroke="currentColor"
        strokeWidth={LINE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
