import { iconStroke } from "@/lib/line";

/**
 * A floppy disk: drawn by hand like the rubber beside it. Keeps the work.
 * `done` draws a tick in its place, for a moment after keeping.
 */
export function SaveIcon({ size = 30, done = false }: { size?: number; done?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={iconStroke(size, 32)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {done ? (
        <path d="M7.4 16.9C9.7 19.1 11.9 21.4 14.1 23.6C18 18.7 21.9 13.9 25.8 9" />
      ) : (
        <>
          {/* The disk, its top right corner cut off */}
          <path d="M7.6 6.1C12.4 6 17.2 6.2 22 6.1C23.4 7.4 24.7 8.8 26 10.1C25.9 15.3 26.1 20.5 26 25.6C26 26.3 25.5 26.8 24.8 26.8C19 26.9 13.1 26.7 7.3 26.8C6.6 26.8 6.1 26.3 6.1 25.6C6.2 19.4 6 13.3 6.1 7.2C6.1 6.5 6.6 6.1 7.6 6.1Z" />
          {/* The shutter along the top */}
          <path d="M11 6.2C11 7.8 11.1 9.4 11 10.8C11 11.4 11.4 11.8 12 11.8C14.3 11.9 16.6 11.7 18.9 11.8C19.5 11.8 19.9 11.4 19.9 10.8C20 9.3 19.8 7.7 19.9 6.2" />
          {/* The label along the bottom */}
          <path d="M11 26.7C11.1 23.8 10.9 20.9 11 18.1C11 17.5 11.4 17.1 12 17.1C14.7 17 17.3 17.2 20 17.1C20.6 17.1 21 17.5 21 18.1C21.1 20.9 20.9 23.8 21 26.7" />
        </>
      )}
    </svg>
  );
}
