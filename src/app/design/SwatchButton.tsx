import type { Swatch } from "@/lib/design";

/** A round colour button, ringed when it is the one in use. */
export function SwatchButton({ swatch, on, onPick, name = swatch.name }: { swatch: Swatch; on: boolean; onPick: () => void; name?: string }) {
  return (
    <button
      type="button"
      data-tip={name}
      aria-label={name}
      aria-pressed={on}
      onClick={onPick}
      className={`size-[34px] rounded-full border-[length:var(--line)] outline-offset-2 transition-transform hover:scale-110 ${
        on ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
      } ${swatch.id === "paper" ? "border-ink-soft/30" : "border-transparent"}`}
      style={{ background: swatch.hex }}
    />
  );
}

/** Ink that picks itself to read on the page: half white, half graphite. */
export const AUTO_INK = "bg-[linear-gradient(135deg,#FFFFFF_50%,#3A3836_50%)]";
