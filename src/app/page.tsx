import Image from "next/image";
import { ViewTransition } from "react";
import { PrimaryButton, TemplateAndCube } from "@/components/home/HomeArt";
import { Stage } from "@/components/home/Stage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { TO_HOME, TO_TEMPLATES } from "@/lib/pageTransitions";
import monet from "../../public/home/monet.jpg";

/* eslint-disable @next/next/no-img-element -- static SVG accents */

// Start A · Monet-Nebel (Figma 03 Startseite): artboard 1440 × 900.
export default function Home() {
  return (
    <ViewTransition
      exit={{ [TO_TEMPLATES]: "photo-out", default: "none" }}
      enter={{ [TO_HOME]: "photo-in", default: "none" }}
      default="none"
    >
    <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-[#9a9590]">
      <Image src={monet} alt="" fill priority placeholder="blur" sizes="100vw" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-[rgba(46,44,42,0.28)]" aria-hidden />

      <SiteNav tone="cream" />

      {/* Desktop and tablet: the composition exactly as drawn */}
      <main className="pointer-events-none absolute inset-0 hidden md:block">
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

      {/* Phones: same pieces, stacked */}
      <main className="flex flex-1 flex-col items-center px-6 pb-10 pt-10 text-center md:hidden">
        <h1>
          <span className="sr-only">Print, fold, gift!</span>
          <img alt="" src="/home/headline.svg" width={327} height={66} className="block h-auto w-full max-w-[327px]" />
        </h1>
        <PrimaryButton href="/templates" transitionTypes={[TO_TEMPLATES]} className="mt-8">
          Get started
        </PrimaryButton>
        <div className="relative mt-10 h-[300px] w-[300px]">
          <div className="absolute left-0 top-0 origin-top-left scale-[0.62]" style={{ width: 480, height: 480 }}>
            <div className="absolute" style={{ left: -467, top: -464 }}>
              <TemplateAndCube labels={false} dieline={false} />
            </div>
          </div>
        </div>
      </main>

      <SiteFooter tone="cream" />
    </div>
    </ViewTransition>
  );
}
