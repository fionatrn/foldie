"use client";

import Link from "next/link";
import { useState, ViewTransition } from "react";
import { FoldedSvg } from "@/components/net/FoldedSvg";
import { FoldViewer } from "@/components/net/FoldViewer";
import { NetSvg } from "@/components/net/NetSvg";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import { apply, foldTransforms, type NetTemplate } from "@/lib/net";
import { LINE } from "@/lib/line";
import { onHandOff } from "@/lib/pageTransitions";
import { EXAMPLE_DESIGNS, TEMPLATES } from "@/lib/templates";

/* eslint-disable @next/next/no-img-element -- static SVG icon */

const panel = "rounded-[16px] bg-white shadow-[0_18px_40px_-24px_rgba(58,56,54,0.35)]";

/** Card headings: Sunshiney, a step up from the Figma 28 px. */
const title = "font-display text-[36px] leading-[42px]";

/** Running text: one size for the blurb, facts, tile names and the fold slider labels. */
const text = "text-[20px] leading-[26px]";

/** A panel whose body scrolls on large screens: the bar stays clear of the rounded corners, thin and light. */
const scrollPanel = `${panel} lg:flex lg:flex-col lg:overflow-hidden lg:py-3 lg:pr-1`;
const scrollBody = [
  "lg:min-h-0 lg:flex-1 lg:overflow-y-auto",
  "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent",
  "[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-ink-soft/20",
  "[@supports_not_selector(::-webkit-scrollbar)]:[scrollbar-width:thin]",
  "[@supports_not_selector(::-webkit-scrollbar)]:[scrollbar-color:rgba(110,107,103,0.2)_transparent]",
].join(" ");

/** Tile grounds from the Figma frame, one per template. */
const TILE_BG: Record<string, string> = {
  cube: "#E7EDF3",
  "gift-box": "#FBE9EC",
  "little-house": "#F8EFCB",
  pyramid: "#E7EDF3",
  "tent-card": "#F8F4EF",
};

/** Outer size of the folded shape in mm (net units are mm), e.g. "50 × 50 × 50 mm". */
function foldedSize(net: NetTemplate) {
  const transforms = foldTransforms(net, 1);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const f of net.faces)
    for (const [x, y] of f.points) {
      const p = apply(transforms.get(f.id)!, [x, y, 0]);
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], p[i]);
        hi[i] = Math.max(hi[i], p[i]);
      }
    }
  return `${hi.map((h, i) => Math.round(h - lo[i])).join(" × ")} mm`;
}

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 whitespace-nowrap border-t-[length:var(--line)] border-dashed border-ink-soft/40 py-2.5">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** 05 Templates: info on the left, the six choices in the middle, the selected one folded on the right. */
export function TemplatePicker() {
  const [slug, setSlug] = useState(TEMPLATES[0].slug);
  const [turned, setTurned] = useState(false);
  const selected = TEMPLATES.find((t) => t.slug === slug)!;

  return (
    <div className="relative flex min-h-svh flex-1 flex-col bg-[#F8F4EF] text-ink lg:h-svh lg:max-h-svh lg:flex-none lg:overflow-hidden">
      <SiteHeader tone="fold-blue">
        <Steps current={0} />
      </SiteHeader>

      <main className="grid w-full flex-1 gap-5 px-6 pb-6 pt-2 sm:px-16 sm:pt-[22px] lg:min-h-0 lg:grid-cols-[300px_minmax(0,1fr)_340px] lg:grid-rows-[minmax(0,1fr)]">
        <aside aria-label="Selected template" className={scrollPanel}>
          <div className={`p-5 ${text} lg:pb-5 lg:pr-4 lg:pt-2 ${scrollBody}`}>
            <h2 className={title}>{selected.name}</h2>
            <p className="mt-3">{selected.blurb}</p>
            <dl className="mt-6 border-b-[length:var(--line)] border-dashed border-ink-soft/40">
              <Fact label="Pages" value={selected.faces.length} />
              <Fact label="Size" value={foldedSize(selected)} />
              <Fact label="Glue tabs" value={selected.tabs.length} />
            </dl>
          </div>
        </aside>

        <section aria-labelledby="templates-title" className={scrollPanel}>
          <div className={`px-5 pb-8 pt-4 sm:px-6 lg:pb-5 lg:pr-5 lg:pt-1 ${scrollBody}`}>
            <h1 id="templates-title" className={title}>
              Pick a template to fold
            </h1>
            <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:mt-8 sm:grid-cols-3 sm:gap-y-11">
              <li>
                <Link href="/templates/new" className="group block text-center">
                  <span className="relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-[#FFFCFA] transition-[transform,border-color] duration-200 ease-out group-hover:-translate-y-0.5 group-hover:border-dusk">
                    <span className="absolute inset-0 grid place-items-center">
                      <img alt="" src="/templates/blank-net.svg" width={47} height={47} className="h-auto w-[40%]" />
                    </span>
                  </span>
                  <span className={`mt-2.5 block ${text}`}>Create your own</span>
                </Link>
              </li>
              {TEMPLATES.map((t) => {
                const on = t.slug === slug;
                const folded = (
                  <FoldedSvg
                    net={t}
                    design={EXAMPLE_DESIGNS[t.slug]}
                    idPrefix={`tile-3d-${t.slug}`}
                    className="absolute inset-[11.09%] h-[77.82%] w-[77.82%] transition-opacity duration-300 group-hover:opacity-0 group-focus-visible:opacity-0"
                  />
                );
                return (
                  <li key={t.slug}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setSlug(t.slug)}
                      className="group block w-full cursor-pointer text-center"
                    >
                      <span
                        aria-hidden
                        className={`relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] transition-[transform,border-color] duration-200 ease-out group-hover:-translate-y-0.5 ${
                          on ? "border-dusk" : "border-transparent"
                        }`}
                        style={{ backgroundColor: TILE_BG[t.slug] }}
                      >
                        {t.slug === "cube" ? (
                          // The home page cube lands here
                          <ViewTransition name="fold-cube" share={onHandOff("cube-morph")} default="none">
                            {folded}
                          </ViewTransition>
                        ) : (
                          folded
                        )}
                        <NetSvg
                          net={t}
                          design={EXAMPLE_DESIGNS[t.slug]}
                          idPrefix={`tile-net-${t.slug}`}
                          className="absolute inset-[8%] h-[84%] w-[84%] opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
                        />
                      </span>
                      <span className={`mt-2.5 block ${text}`}>{t.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <div className="flex flex-col justify-between gap-5 lg:min-h-0">
          <section aria-labelledby="folded-title" className={`${panel} px-5 pb-6 pt-4`}>
            <h2 id="folded-title" className={title}>
              Folded
            </h2>
            <div
              className="relative"
              onPointerDownCapture={(e) => {
                if ((e.target as Element).closest('[role="img"]')) setTurned(true);
              }}
            >
              <FoldViewer
                key={selected.slug}
                net={selected}
                design={EXAMPLE_DESIGNS[selected.slug]}
                idPrefix={`folded-${selected.slug}`}
                label={`${selected.name}, folded`}
                className="mx-auto mt-2 max-w-[300px] lg:[&>div:first-child]:mx-auto lg:[&>div:first-child]:max-w-[clamp(120px,calc(100svh-480px),300px)] [&_label]:mt-4 [&_label]:text-[20px] [&_label]:leading-[26px] [&_label]:text-ink [&_label_span]:w-auto"
              />
              {!turned && <TurnHint />}
            </div>
          </section>
          <div className="flex justify-end">
            <Link
              href={`/craft/${selected.slug}`}
              className="inline-flex items-center gap-2 rounded-full bg-dusk py-2 pl-5 pr-[18px] text-[20px] text-white transition-[background-color,transform] hover:bg-ink active:translate-y-px"
            >
              Craft it
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
                <path
                  d="M3.33 10.58C7.5 10 12.5 10.83 17.08 10.33M12.5 5.83C14.08 7.42 15.67 9 17.17 10.33C15.67 11.75 14.17 13.17 12.67 14.92"
                  stroke="currentColor"
                  strokeWidth={LINE}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
