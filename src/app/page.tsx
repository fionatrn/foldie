import Image from "next/image";
import { ViewTransition } from "react";
import { PrimaryButton, TemplateAndCube } from "@/components/home/HomeArt";
import { FitBox } from "@/components/home/FitBox";
import { Stage } from "@/components/home/Stage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { TO_HOME, TO_TEMPLATES } from "@/lib/pageTransitions";
import monet from "../../public/home/monet.jpg";

/* eslint-disable @next/next/no-img-element -- static SVG accents */

// Start A · Monet-Nebel (Figma 03 Startseite): artboard 1440 × 900.
export default function Home() {
  return (
    <>
    <ViewTransition
      exit={{ [TO_TEMPLATES]: "photo-out", default: "none" }}
      enter={{ [TO_HOME]: "photo-in", default: "none" }}
      default="none"
    >
    <div className="relative isolate flex h-svh flex-col overflow-hidden bg-[#9a9590]">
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

      {/* Phones and tablets: same pieces, stacked and centred; the art takes what height is left, so the page ends at the screen's bottom edge. */}
      <main className="flex min-h-0 flex-1 flex-col items-center px-6 pb-6 pt-6 text-center sm:pb-10 sm:pt-16 lg:hidden">
        <h1>
          <span className="sr-only">Print, fold, gift!</span>
          <img alt="" src="/home/headline.svg" width={327} height={66} className="block h-auto w-full max-w-[327px] sm:max-w-[552px]" />
        </h1>
        <PrimaryButton href="/templates" transitionTypes={[TO_TEMPLATES]} className="mt-8 sm:mt-12">
          Get started
        </PrimaryButton>
        {/* The flat template, then the cube folded from it, as large as the room left allows */}
        <FitBox width={612} height={912} className="mt-8 min-h-0 w-full flex-1 sm:mt-12">
          <div aria-hidden className="absolute overflow-hidden" style={{ left: 0, top: 0, width: 612, height: 522 }}>
            <div className="absolute" style={{ left: -63, top: -195 }}>
              <TemplateAndCube labels={false} cube={false} />
            </div>
          </div>
          <div className="absolute" style={{ left: 66, top: 432, width: 480, height: 480 }}>
            <div className="absolute" style={{ left: -467, top: -464 }}>
              <TemplateAndCube labels={false} dieline={false} />
            </div>
          </div>
        </FitBox>
      </main>
    </div>
    </ViewTransition>
    <SiteFooter />
    </>
  );
}
