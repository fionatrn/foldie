import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { nextPill, panel } from "@/components/appStyles";
import { DrawnArrow } from "@/components/DrawnArrow";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import fiona from "../../../public/about/fiona.webp";
import monet from "../../../public/home/monet.jpg";

/* eslint-disable @next/next/no-img-element -- static SVG accents */

export const metadata: Metadata = { title: "About" };

const PORTFOLIO = "https://fiona-tran.com";

/** Running text on this page: as large as the home page's, a little smaller on short laptop screens so it all fits. */
const body = "text-[18px] leading-[27px] sm:text-[26px] sm:leading-[38px] sm:max-lg:text-[22px] sm:max-lg:leading-[34px] xl:text-[28px] xl:leading-[40px] short:text-[24px] short:leading-[35px]";
/** The pills here, a size up from the app pages to match. */
const bigPill = "!py-3 !pl-7 !pr-6 !text-[24px] xl:!text-[26px] short:!py-2.5 short:!text-[22px] max-sm:!h-10 max-sm:!py-0 max-sm:!pl-4 max-sm:!pr-3.5 max-sm:!text-[18px] sm:max-lg:!px-[26px] sm:max-lg:!text-[22px] sm:max-lg:!leading-[28.6px]";
/** Cream lettering straight on the painting, lifted off it like the nav links. */
const onPainting = "text-[#FFFCFA] [text-shadow:0_1px_10px_rgba(31,28,28,0.55)]";
/** A light pill on the painting, no border: it turns dark grey under the pointer. */
const lightPill =
  "inline-flex items-center gap-2 rounded-full bg-[#FFFCFA] text-ink transition-[background-color,color,transform] hover:bg-ink hover:text-[#FFFCFA] active:translate-y-px";

// The Monet ground of the home page: foldie in a white card on the left, me on the right, a polaroid and a few words.
export default function About() {
  return (
    <>
    {/* As tall as the screen on a tablet too: the footer starts right below its edge */}
    <div className="relative isolate flex min-h-page flex-col overflow-hidden bg-[#9a9590] sm:max-lg:h-page">
      <Image src={monet} alt="" fill priority placeholder="blur" sizes="100vw" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-[rgba(46,44,42,0.28)]" aria-hidden />

      <SiteNav tone="cream" />

      <main className="grid w-full flex-1 items-center gap-14 px-6 pb-12 pt-6 sm:px-16 lg:px-(--side) sm:pb-[38px] sm:max-lg:min-h-0 sm:max-lg:content-start sm:max-lg:gap-[152px] sm:max-lg:px-10 sm:max-lg:pt-[43px] lg:grid-cols-2 lg:gap-20 lg:pb-(--edge) lg:pt-[calc(var(--edge)-16px)]">
        <section className={`${panel} flex flex-col p-8 text-ink sm:p-12 sm:max-lg:rounded-[16px] sm:max-lg:px-10 sm:max-lg:pb-[30px] sm:max-lg:pt-[26px] xl:p-14`}>
          <h1 className="font-display text-[34px] leading-[42px] sm:text-[72px] sm:leading-[80px] xl:text-[84px] xl:leading-[88px] short:text-[68px] short:leading-[72px] sm:max-lg:text-[64px] sm:max-lg:leading-[75px]">
            About foldie
          </h1>
          <p className={`mt-5 ${body}`}>
            foldie turns a sheet of paper into a small gift: a photo cube, a box for a ring, a little house for someone&apos;s
            new flat.
          </p>
          <p className={`mt-4 text-ink-soft sm:max-lg:mt-5 ${body}`}>Everything happens in your browser. Your photos never leave this device.</p>
          <div className="mt-8 sm:max-lg:mt-5">
            <Link href="/templates" className={`${nextPill} ${bigPill}`}>
              Get started
              <DrawnArrow />
            </Link>
          </div>
        </section>

        <section aria-labelledby="me" className="flex flex-col items-center text-center sm:max-lg:grid sm:max-lg:grid-flow-row-dense sm:max-lg:grid-cols-2 sm:max-lg:content-center sm:max-lg:items-start sm:max-lg:gap-x-12 sm:max-lg:text-left sm:max-lg:[&>*]:col-start-2">
          {/* A polaroid, pinned a little crooked; it straightens up when you point at it. */}
          <figure className="sheet relative w-full max-w-[300px] sm:max-lg:col-start-1! sm:max-lg:row-span-2 sm:max-lg:row-start-1 sm:max-lg:self-center sm:max-lg:ml-[10px] sm:max-lg:max-w-[330px]! sm:max-lg:p-4! sm:max-lg:pb-0! rotate-3 rounded-[6px] p-4 pb-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:rotate-0 sm:max-w-[380px] sm:p-5 sm:pb-0 lg:max-w-[min(400px,calc(100*var(--svh)-460px))]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2px] sm:max-lg:aspect-[298/284] lg:aspect-square">
              <Image
                src={fiona}
                alt="Portrait of Fiona Tran"
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 400px, 90vw"
                className="origin-bottom scale-[1.2] object-cover object-[50%_35%]"
              />
            </div>
            <figcaption id="me" className="py-3 font-display text-[26px] leading-[32px] text-ink sm:text-[52px] sm:leading-[60px] short:text-[44px] short:leading-[52px] sm:max-lg:pb-2 sm:max-lg:pt-[9px] sm:max-lg:text-center sm:max-lg:text-[33px] sm:max-lg:leading-[39px]">
              Hi, I&apos;m Fiona!
            </figcaption>
            <img alt="" src="/home/sparkle-l.svg" className="absolute -left-8 -top-7 size-16 -rotate-12" />
            <img alt="" src="/home/sparkle-s.svg" className="absolute -left-11 top-12 size-6" />
          </figure>

          <p className={`mt-9 max-w-[560px] ${body} ${onPainting} short:mt-7 sm:max-lg:mt-0 sm:max-lg:self-end`}>
            I study computer science in Braunschweig and build things from the database to the last detail. foldie is where
            code meets paper.
          </p>
          <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer" className={`mt-7 ${lightPill} ${bigPill} short:mt-5 sm:max-lg:mt-[22px] sm:max-lg:self-start sm:max-lg:justify-self-start`}>
            More about me
            <DrawnArrow />
          </a>
        </section>
      </main>
    </div>
    <SiteFooter />
    </>
  );
}
