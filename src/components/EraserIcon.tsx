import { iconStroke } from "@/lib/line";

/** A rubber, rubbing out down to the paper: drawn by hand like the tools in the rail. Starts a design or net over. */
export function EraserIcon({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={iconStroke(size, 32)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14.7 25.1C12.3 22.8 9.9 20.5 7.5 18.1C6.7 17.3 6.7 16.3 7.5 15.5C10.7 12.2 14 9 17.2 5.8C18 5 19 5 19.8 5.8C21.9 7.9 24.1 10 26.2 12.1C27 12.9 27 13.9 26.2 14.7C23 17.9 19.8 21.3 16.6 24.5C16 25.2 15.3 25.5 14.7 25.1Z" />
      <path d="M12.2 10.8C15.3 13.9 18.3 16.9 21.3 19.9" />
      <path d="M18.4 26.3C21.1 26.1 23.9 26.4 26.6 26.2" />
    </svg>
  );
}
