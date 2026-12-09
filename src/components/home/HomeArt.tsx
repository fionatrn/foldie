/* eslint-disable @next/next/no-img-element -- static SVGs drawn in Figma */
import Link from "next/link";

/** Figma "Knopf / Primär": cream pill with a graphite arrow disc. Hover lifts, press dims. */
export function PrimaryButton({ href, children, className = "" }: { href: string; children: string; className?: string }) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-[18px] rounded-full bg-[#FFFCFA] py-2 pl-[30px] pr-2 text-[23px] text-ink transition-[background-color,box-shadow] duration-200 hover:bg-white hover:shadow-[0_6px_18px_rgba(46,44,42,0.22)] active:bg-[#EFEAE4] active:shadow-none ${className}`}
    >
      {children}
      <span className="grid size-11 place-items-center overflow-clip rounded-full bg-ink">
        <img
          alt=""
          src="/home/arrow-button.svg"
          className="size-6 transition-transform duration-200 group-hover:translate-x-1 group-active:translate-x-0"
        />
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
      <div className="absolute" style={{ left: 64, top: 196, width: 610, height: 520 }}>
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

      {/* The folded cube: three faces in isometric projection */}
      <div
        className="absolute drop-shadow-[14px_22px_15px_rgba(30,28,27,0.3)]"
        style={{ left: 582, top: 560, width: 249.415, height: 288 }}
      >
        <div className="absolute flex items-center justify-center" style={{ left: 0, top: 72, width: 124.708, height: 216 }}>
          <div className="flex-none rotate-30 skew-x-30 scale-y-87">
            <div className="relative size-36 overflow-clip whitespace-nowrap border-[1.4px] border-ink bg-[#F8F4EF]">
              <LogoFace />
            </div>
          </div>
        </div>
        <div className="absolute flex items-center justify-center" style={{ left: 124.71, top: 72, width: 124.708, height: 216 }}>
          <div className="flex-none -rotate-30 -skew-x-30 scale-y-87">
            <div className="relative size-36 overflow-clip border-[1.4px] border-ink bg-[#F8F4EF]">
              <SparkleFace shift={0.7} />
              <div className="absolute -left-[0.7px] -top-[0.7px] size-36 bg-[rgba(46,44,42,0.09)]" />
            </div>
          </div>
        </div>
        <div className="absolute flex items-center justify-center" style={{ left: 0, top: 0, width: 249.415, height: 144 }}>
          <div className="flex-none -rotate-30 skew-x-30 scale-y-87">
            <div className="relative size-36 overflow-clip border-[1.4px] border-ink bg-[#F8F4EF]">
              <div className="absolute -left-[0.7px] -top-[0.7px] size-36 bg-[rgba(255,255,255,0.55)]" />
            </div>
          </div>
        </div>
      </div>

      {labels && (
        <>
          <img alt="" src="/home/arrow-drawn.svg" className="absolute" style={{ left: 839.42, top: 664, width: 150, height: 80 }} />
          <OvalLabel oval="/home/oval-folded.svg" text="folded" style={{ left: 919.42, top: 608 }} w={200} h={70} textLeft={9} textTop={18} />
        </>
      )}
    </>
  );
}
