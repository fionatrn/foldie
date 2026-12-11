import { LINE } from "@/lib/line";

/** Figma "Icon / Arrow drawn": the hand-drawn arrow on the next-step pills; `back` points it the way back. */
export function DrawnArrow({ back = false }: { back?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden className={back ? "-scale-x-100" : undefined}>
      <path
        d="M3.33 10.58C7.5 10 12.5 10.83 17.08 10.33M12.5 5.83C14.08 7.42 15.67 9 17.17 10.33C15.67 11.75 14.17 13.17 12.67 14.92"
        stroke="currentColor"
        strokeWidth={LINE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
