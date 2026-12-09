"use client";

import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { FoldedSvg } from "@/components/net/FoldedSvg";
import { FoldViewer } from "@/components/net/FoldViewer";
import { Steps } from "@/components/Steps";
import { apply, foldTransforms, type NetTemplate } from "@/lib/net";
import { EXAMPLE_DESIGNS, TEMPLATES } from "@/lib/templates";

/* eslint-disable @next/next/no-img-element -- static SVG icon */

const panel = "rounded-[16px] bg-white shadow-[0_18px_40px_-24px_rgba(58,56,54,0.35)]";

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
    <p className="flex justify-between gap-4 whitespace-nowrap">
      <span>{label}</span>
      <span>{value}</span>
    </p>
  );
}

/** 05 Templates: info on the left, the six choices in the middle, the selected one folded on the right. */
export function TemplatePicker() {
  const [slug, setSlug] = useState(TEMPLATES[0].slug);
  const selected = TEMPLATES.find((t) => t.slug === slug)!;

  return (
    <div className="relative flex min-h-svh flex-1 flex-col bg-[#F8F4EF] text-ink-soft">
      <header className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-8 gap-y-4 px-6 pt-6 sm:px-16 sm:pt-[38px]">
        <Link href="/" aria-label="foldie home" className="shrink-0">
          <Logo tone="fold-blue" />
        </Link>
        <Steps current={0} />
      </header>

      <main className="mx-auto grid w-full max-w-[1440px] flex-1 gap-5 px-6 pb-6 pt-[38px] sm:px-16 lg:grid-cols-[300px_minmax(0,632px)_340px] lg:justify-between">
        <aside aria-label="Selected template" className={`${panel} p-5 lg:pb-8`}>
          <div className="flex flex-col gap-4 text-[16px]">
            <h1 className="font-display text-[28px] leading-[32px]">Pick something to fold</h1>
            <p className="leading-[22px]">Five shapes to start from. Click one to see it folded, then craft it.</p>
            <hr className="border-0 border-t border-dashed border-ink-soft/25" />
            <p>Selected</p>
            <h2 className="font-display text-[26px] leading-[34px]">{selected.name}</h2>
            <p className="leading-[22px]">{selected.blurb}</p>
            <Fact label="Pages" value={selected.faces.length} />
            <Fact label="Size" value={foldedSize(selected)} />
            <Fact label="Glue tabs" value={selected.tabs.length} />
          </div>
        </aside>

        <section aria-labelledby="templates-title" className={`${panel} px-5 pb-8 pt-4 sm:px-6`}>
          <h2 id="templates-title" className="font-display text-[28px] leading-[32px]">
            Templates
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:mt-[52px] sm:grid-cols-3 sm:gap-y-11">
            <li>
              <Link href="/templates/new" className="group block text-center">
                <span className="relative block aspect-square overflow-hidden rounded-[12px] bg-[#FFFCFA] transition-transform duration-200 ease-out group-hover:-translate-y-0.5">
                  <span className="absolute inset-[4.84%] rounded-[6px] border-[1.5px] border-dashed border-ink-soft/25 transition-colors group-hover:border-dusk" />
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
                    <img alt="" src="/templates/blank-net.svg" width={47} height={47} />
                    <span className="text-[13px]">blank net</span>
                  </span>
                </span>
                <span className="mt-2.5 block text-[18px]">Create your own</span>
              </Link>
            </li>
            {TEMPLATES.map((t) => {
              const on = t.slug === slug;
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
                      className={`relative block aspect-square overflow-hidden rounded-[12px] border-2 transition-[transform,border-color] duration-200 ease-out group-hover:-translate-y-0.5 ${
                        on ? "border-dusk" : "border-transparent"
                      }`}
                      style={{ backgroundColor: TILE_BG[t.slug] }}
                    >
                      <FoldedSvg
                        net={t}
                        design={EXAMPLE_DESIGNS[t.slug]}
                        idPrefix={`tile-3d-${t.slug}`}
                        className="absolute inset-[11.09%] h-[77.82%] w-[77.82%]"
                      />
                    </span>
                    <span className="mt-2.5 block text-[18px]">{t.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="flex flex-col justify-between gap-5">
          <section aria-labelledby="folded-title" className={`${panel} px-5 pb-6 pt-4`}>
            <h2 id="folded-title" className="font-display text-[28px] leading-[32px]">
              Folded
            </h2>
            <p className="mt-0.5 text-[14px] leading-[21px]">The selected template, folded. Drag to turn.</p>
            <FoldViewer
              key={selected.slug}
              net={selected}
              design={EXAMPLE_DESIGNS[selected.slug]}
              idPrefix={`folded-${selected.slug}`}
              label={`${selected.name}, folded`}
              className="mx-auto mt-2 max-w-[300px] [&_label]:mt-4 [&_label]:text-[14px]"
            />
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
                  strokeWidth="1.9"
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
