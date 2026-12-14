import Image from "next/image";
import { ViewTransition } from "react";
import { OvalLabel, PrimaryButton, TemplateAndCube } from "@/components/home/HomeArt";
import { TurnableCube } from "@/components/home/TurnableCube";
import { Stage } from "@/components/home/Stage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { TO_HOME, TO_TEMPLATES } from "@/lib/pageTransitions";
import monet from "../../public/home/monet.jpg";

/* eslint-disable @next/next/no-img-element -- static SVG accents */

type Small = {
  headline: { src: string; left: number; top: number; width: number; height: number };
  button: { cx: number; top: number };
  stars: { src: string; left: number; top: number; size: number }[];
  /** Where the desktop dieline lands, and how much smaller */
  net: { left: number; top: number; scale: number };
  /** Centre of the folded cube, and its size against the desktop one */
  cube: { cx: number; cy: number; scale: number };
  template: { left: number; top: number; scale: number };
  folded: { left: number; top: number; scale: number };
  arrow: { src: string; left: number; top: number; width: number; height: number; rotate?: number };
};

// Positions as drawn in Figma, artboard px.
const PHONE: Small = {
  headline: { src: "/home/headline-two-lines.svg", left: 68.9, top: 132.4, width: 252.2, height: 139 },
  button: { cx: 195.5, top: 302 },
  stars: [{ src: "/home/star-outline-l.svg", left: 320.5, top: 348, size: 22 }],
  net: { left: 19 - 64 * 0.5246, top: 398 - 196 * 0.5246, scale: 0.5246 },
  cube: { cx: 286.35, cy: 717.5, scale: 0.58 },
  template: { left: 10, top: 400, scale: 0.75 },
  folded: { left: 70, top: 760, scale: 0.8 },
  arrow: { src: "/home/arrow-drawn-phone.svg", left: 135.1, top: 703, width: 82, height: 66 },
};
const TABLET: Small = {
  headline: { src: "/home/headline.svg", left: 145.1, top: 156.6, width: 529.9, height: 106.6 },
  button: { cx: 410, top: 278 },
  stars: [
    { src: "/home/star-outline-l.svg", left: 543.5, top: 348, size: 22 },
    { src: "/home/star-outline-s.svg", left: 571.5, top: 374, size: 14 },
  ],
  net: { left: 53.1 - 64 * 0.98, top: 420 - 196 * 0.98, scale: 0.98 },
  cube: { cx: 582.45, cy: 957.8, scale: 0.95 },
  template: { left: 40, top: 430, scale: 1 },
  folded: { left: 200, top: 1038, scale: 0.885 },
  arrow: { src: "/home/arrow-drawn-tablet.svg", left: 352, top: 975, width: 84, height: 45 },
};

function SmallHome({ headline, button, stars, net, cube, template, folded, arrow }: Small) {
  return (
    <>
      <div aria-hidden className="absolute origin-top-left" style={{ left: net.left, top: net.top, transform: `scale(${net.scale})` }}>
        <TemplateAndCube labels={false} cube={false} />
      </div>
      <div className="absolute origin-top-left" style={{ left: template.left, top: template.top, transform: `scale(${template.scale})` }}>
        <OvalLabel oval="/home/oval-template.svg" text="your template" style={{ left: 0, top: 0 }} w={220} h={74} textLeft={9} textTop={22} />
      </div>
      <div className="absolute" style={{ left: cube.cx, top: cube.cy, transform: `scale(${cube.scale})` }}>
        <TurnableCube style={{ left: 0, top: 0 }} hint hintStyle={{ left: 83, top: -164 }} />
      </div>
      <img alt="" src={arrow.src} className="absolute" style={{ left: arrow.left, top: arrow.top, width: arrow.width, height: arrow.height }} />
      <div className="absolute origin-top-left" style={{ left: folded.left, top: folded.top, transform: `scale(${folded.scale})` }}>
        <OvalLabel oval="/home/oval-folded.svg" text="folded" style={{ left: 0, top: 0 }} w={200} h={70} textLeft={9} textTop={18} />
      </div>
      <h1 className="absolute" style={{ left: headline.left, top: headline.top }}>
        <span className="sr-only">Print, fold, gift!</span>
        <img alt="" src={headline.src} className="block max-w-none" style={{ width: headline.width, height: headline.height }} />
      </h1>
      {/* On a phone the button keeps its real size, like every other button: the artboard shrinks on short screens, so undo that. */}
      <div className="pointer-events-auto absolute -translate-x-1/2 origin-top max-sm:[scale:calc(1/var(--stage,1))]" style={{ left: button.cx, top: button.top }}>
        <PrimaryButton href="/templates" transitionTypes={[TO_TEMPLATES]}>Get started</PrimaryButton>
      </div>
      {stars.map((s) => (
        <img key={s.src} alt="" src={s.src} className="absolute" style={{ left: s.left, top: s.top, width: s.size, height: s.size }} />
      ))}
    </>
  );
}

// Start A · Monet-Nebel (Figma 03 Startseite): artboard 1440 × 900.
export default function Home() {
  return (
    <>
    <ViewTransition
      exit={{ [TO_TEMPLATES]: "photo-out", default: "none" }}
      enter={{ [TO_HOME]: "photo-in", default: "none" }}
      default="none"
    >
    {/* On a phone as tall as the largest viewport: on an iPhone the browser bars float over the bottom of the page,
        and a shorter hero showed the footer behind them. An iPad keeps its bars, so there it is as tall as the screen
        it shows. The compositions fit the smallest one, at the top, and keep their size while scrolling. */}
    <div className="relative isolate flex h-page flex-col overflow-hidden bg-[#9a9590] max-sm:h-lvh">
      <Image src={monet} alt="" fill priority placeholder="blur" sizes="100vw" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-[rgba(46,44,42,0.28)]" aria-hidden />

      <SiteNav tone="cream" />

      {/* Desktop: the composition exactly as drawn */}
      <main className="pointer-events-none absolute inset-0 hidden lg:block">
        <Stage width={1440} height={900}>
          <TemplateAndCube />
          {/* Lettering exported from Figma (31:12): Figma draws Sunshiney's swash glyphs, the web font doesn't */}
          <h1 className="absolute" style={{ left: 799.91, top: 315.88 }}>
            <span className="sr-only">Print, fold, gift!</span>
            <img alt="" src="/home/headline.svg" width={552} height={111} className="block max-w-none" />
          </h1>
          <div className="pointer-events-auto absolute" style={{ right: 64, top: 482 }}>
            <PrimaryButton href="/templates" transitionTypes={[TO_TEMPLATES]}>Get started</PrimaryButton>
          </div>
          <img alt="" src="/home/star-outline-l.svg" className="absolute size-[22px]" style={{ left: 1210, top: 566 }} />
          <img alt="" src="/home/star-outline-s.svg" className="absolute size-[14px]" style={{ left: 1240, top: 594 }} />
        </Stage>
      </main>

      {/* Phone and tablet: their own compositions (Figma "Phone / 01 Home", "iPad / 01 Home"), scaled to fit the screen like the desktop one */}
      <main className="pointer-events-none absolute inset-x-0 top-0 h-page sm:hidden">
        <Stage width={390} height={844}>
          <SmallHome {...PHONE} />
        </Stage>
      </main>
      <main className="pointer-events-none absolute inset-x-0 top-0 h-page hidden sm:block lg:hidden">
        <Stage width={820} height={1180}>
          <SmallHome {...TABLET} />
        </Stage>
      </main>
    </div>
    </ViewTransition>
    <SiteFooter />
    </>
  );
}
