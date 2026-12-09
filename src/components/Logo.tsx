/* eslint-disable @next/next/no-img-element -- static SVG exported from Figma */

export type LogoTone = "cream" | "graphite" | "fold-blue";

// Figma "Logo / foldie" (components 50:8, 50:15 and 92:208), exported as SVG with the
// lettering outlined and the hand-drawn texture filter: 300.68 × 146.88.
const RATIO = 300.68 / 146.88;
const H = 52.877;

/** The hand-drawn tag with dog-ear around "foldie"; the i is dotted with a tiny star. */
export function Logo({ tone = "graphite", height = H }: { tone?: LogoTone; height?: number }) {
  return (
    <img
      src={`/logo/logo-${tone}.svg`}
      alt="foldie"
      width={Math.round(height * RATIO * 100) / 100}
      height={height}
      className="block max-w-none"
    />
  );
}
