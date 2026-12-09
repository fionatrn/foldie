/* eslint-disable @next/next/no-img-element -- small static SVGs drawn in Figma */

export type LogoTone = "cream" | "graphite";

// Figma "Logo / foldie": built at 108.245 × 52.877 px and always scaled as a whole.
const W = 108.245;
const H = 52.877;

/** The hand-drawn tag with dog-ear around "foldie"; the i is dotted with a tiny star. */
export function Logo({ tone = "graphite", height = H }: { tone?: LogoTone; height?: number }) {
  const scale = height / H;
  const ink = tone === "cream" ? "#FFFCFA" : "#3A3836";
  return (
    <span className="relative block" style={{ width: W * scale, height }} role="img" aria-label="foldie">
      <span
        className="absolute left-0 top-0 origin-top-left"
        style={{ width: W, height: H, transform: `scale(${scale})` }}
        aria-hidden
      >
        <span className="absolute overflow-clip" style={{ inset: 0 }}>
          <span className="absolute" style={{ inset: "3.4% 1.65% 3.35% 1.62%" }}>
            <span className="absolute" style={{ inset: "-2.72% -1.28%" }}>
              <img alt="" src={`/logo/tag-${tone}.svg`} className="block size-full max-w-none" />
            </span>
          </span>
        </span>
        <span
          className="absolute whitespace-nowrap font-display leading-normal"
          style={{ left: 15.64, top: -4.12, fontSize: 43.2, color: ink }}
        >
          foldıe
        </span>
        <span
          className="absolute flex items-center justify-center"
          style={{ left: 65.64, top: 13.68, width: 12.24, height: 11.61 }}
        >
          <span className="relative block rotate-10" style={{ width: 10.682, height: 9.905 }}>
            <img alt="" src={`/logo/star-${tone}.svg`} className="absolute inset-0 block size-full max-w-none" />
          </span>
        </span>
      </span>
    </span>
  );
}
