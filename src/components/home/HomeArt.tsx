/* eslint-disable @next/next/no-img-element -- static SVGs drawn in Figma */
import Link from "next/link";

/** Figma "Knopf / Primär": cream pill with a graphite arrow disc. On hover the two swap colours. */
export function PrimaryButton({ href, children, className = "" }: { href: string; children: string; className?: string }) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-[18px] rounded-full bg-[#FFFCFA] py-2 pl-[30px] pr-2 text-[23px] text-ink transition-colors duration-200 hover:bg-ink hover:text-[#FFFCFA] ${className}`}
    >
      {children}
      <span className="grid size-11 place-items-center overflow-clip rounded-full bg-ink text-[#FFFCFA] transition-colors duration-200 group-hover:bg-[#FFFCFA] group-hover:text-ink">
        {/* Figma arrow-button.svg, stroked with currentColor so it can swap colour */}
        <svg viewBox="0 0 24 24" fill="none" className="size-6" aria-hidden>
          <path
            d="M4 12.3C9 11.6 15 12.6 20.5 12M15 6.6C16.9 8.5 18.8 10.4 20.6 12C18.8 13.7 17 15.4 15.2 17.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </Link>
  );
}

/** Hand-drawn oval label, as in the Figma start page. */
function OvalLabel({
  oval,
  text,
  style,
  textLeft,
  textTop,
  w,
  h,
}: {
  oval: string;
  text: string;
  style: React.CSSProperties;
  textLeft: number;
  textTop: number;
  w: number;
  h: number;
}) {
  return (
    <div className="absolute overflow-clip" style={{ ...style, width: w, height: h }}>
      <div className="absolute" style={{ inset: "7.63% 2.63% 8.13% 4.28%" }}>
        <div className="absolute" style={{ inset: "-1.7% -0.54%" }}>
          <img alt="" src={oval} className="block size-full max-w-none" />
        </div>
      </div>
      <p
        className="absolute whitespace-nowrap text-center text-[#FFFCFA]"
        style={{ left: textLeft, top: textTop, width: w * 0.97 - textLeft, fontSize: text.length > 10 ? 22 : 26 }}
      >
        {text}
      </p>
    </div>
  );
}

function LogoFace() {
  return (
    <>
      <p className="absolute w-full text-center font-display text-[36px] leading-normal text-ink" style={{ top: 38 }}>
        foldie
      </p>
      <p className="absolute w-full text-center text-[15px] leading-normal text-ink-soft" style={{ top: 86 }}>
        60 × 60 mm
      </p>
    </>
  );
}

function SparkleFace({ shift = 0 }: { shift?: number }) {
  return (
    <>
      <img alt="" src="/home/sparkle-l.svg" className="absolute size-16" style={{ left: 40 - shift, top: 40 - shift }} />
      <img alt="" src="/home/sparkle-s.svg" className="absolute size-5" style={{ left: 102 - shift, top: 26 - shift }} />
    </>
  );
}

/** Flat dieline and the cube folded from the very same faces. Positions in artboard px. */
export function TemplateAndCube({ labels = true, dieline = true }: { labels?: boolean; dieline?: boolean }) {
  return (
    <>
      {labels && (
        <OvalLabel oval="/home/oval-template.svg" text="your template" style={{ left: 43, top: 235 }} w={220} h={74} textLeft={9} textTop={22} />
      )}

      {dieline && (
        <>
      {/* 1 px of room on every side so the outer cut line isn't clipped */}
      <div className="absolute" style={{ left: 63, top: 195, width: 612, height: 522 }}>
        <img alt="" src="/home/dieline.svg" className="absolute inset-0 block size-full max-w-none" />
      </div>
      <div className="absolute size-36 overflow-clip" style={{ left: 98, top: 384 }}>
        <img alt="" src="/home/face-star-l.svg" className="absolute size-7" style={{ left: 50, top: 50 }} />
        <img alt="" src="/home/face-star-s.svg" className="absolute size-[18px]" style={{ left: 80, top: 78 }} />
      </div>
      <div className="absolute size-36 overflow-clip whitespace-nowrap" style={{ left: 386, top: 384 }}>
        <LogoFace />
      </div>
      <div className="absolute size-36 overflow-clip" style={{ left: 530, top: 384 }}>
        <SparkleFace />
      </div>

        </>
      )}

      {/* The folded cube, exported from Figma "Folded cube" (36:36) with its shadow */}
      <img
        alt=""
        src="/home/cube.svg"
        className="absolute block max-w-none"
        style={{ left: 564.79, top: 551.3, width: 312, height: 349 }}
      />

      {labels && (
        <>
          <img alt="" src="/home/arrow-drawn.svg" className="absolute" style={{ left: 839.42, top: 664, width: 150, height: 80 }} />
          <OvalLabel oval="/home/oval-folded.svg" text="folded" style={{ left: 919.42, top: 608 }} w={200} h={70} textLeft={9} textTop={18} />
        </>
      )}
    </>
  );
}
