import { iconStroke } from "@/lib/line";

/** A little cube in three faces, drawn by hand like the rubber and the disk beside it. Folds the piece up again. */
export function CubeIcon({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={iconStroke(size, 32)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {/* The outline: top, both sides */}
      <path d="M16 4.6C19.4 6.4 22.9 8.1 26.3 9.9C26.4 14.1 26.2 18.2 26.3 22.4C22.9 24.2 19.5 25.8 16 27.5C12.6 25.8 9.2 24.1 5.7 22.4C5.8 18.2 5.6 14.1 5.7 9.9C9.1 8.1 12.6 6.4 16 4.6Z" />
      {/* The near edge, where the two sides meet the top */}
      <path d="M5.9 10.1C9.3 11.8 12.6 13.5 16 15.2C19.4 13.5 22.8 11.8 26.1 10.1" />
      <path d="M16 15.2C16.1 19.2 15.9 23.3 16 27.3" />
    </svg>
  );
}
