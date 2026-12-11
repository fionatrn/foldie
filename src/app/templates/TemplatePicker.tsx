"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { FoldedSvg } from "@/components/net/FoldedSvg";
import { FoldViewer } from "@/components/net/FoldViewer";
import { NetSvg } from "@/components/net/NetSvg";
import { appGrid, appPage, foldViewer, nextPill, scrollBody, scrollPanel, panel, text, title } from "@/components/appStyles";
import { DrawnArrow } from "@/components/DrawnArrow";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import { smallLine } from "@/lib/line";
import { netBounds } from "@/lib/net";
import { loadDesign, type Design } from "@/lib/design";
import { savedServerSnapshot, savedSnapshot, savedToTemplate, subscribeSaved } from "@/lib/finish";
import { EXAMPLE_DESIGNS, TEMPLATES } from "@/lib/templates";

/* eslint-disable @next/next/no-img-element -- static SVG icon */

/** Tile grounds from the Figma frame, one per template. */
const TILE_BG: Record<string, string> = {
  cube: "#E7EDF3",
  "gift-box": "#FBE9EC",
  "little-house": "#F8EFCB",
  pyramid: "#E7EDF3",
  "tent-card": "#F8F4EF",
};

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 whitespace-nowrap border-t-[length:var(--line)] border-dashed border-ink-soft/40 py-2.5">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** The template named in the address after #, as Save leaves it: the one just saved. */
const hashSnapshot = () => decodeURIComponent(window.location.hash.slice(1));
const subscribeHash = (on: () => void) => {
  window.addEventListener("hashchange", on);
  return () => window.removeEventListener("hashchange", on);
};

/** 05 Templates: info on the left, the six choices in the middle, the selected one folded on the right. */
export function TemplatePicker() {
  const saved = useSyncExternalStore(subscribeSaved, savedSnapshot, savedServerSnapshot);
  const hash = useSyncExternalStore(subscribeHash, hashSnapshot, () => "");
  const mine = useMemo(() => saved.map(savedToTemplate), [saved]);
  const [picked, setSlug] = useState<string | null>(null);
  const [turned, setTurned] = useState(false);
  const router = useRouter();
  const all = [...TEMPLATES, ...mine];
  const slug = picked ?? (mine.some((t) => t.slug === hash) ? hash : TEMPLATES[0].slug);
  const selected = all.find((t) => t.slug === slug) ?? TEMPLATES[0];
  /** How a template looks: the built-in ones as examples, the user's own as they crafted them. */
  const designOf = (t: (typeof all)[number]): Design => EXAMPLE_DESIGNS[t.slug] ?? loadDesign(t.slug, t.faces) ?? {};
  const tile = (t: (typeof all)[number]) => {
    const on = t.slug === selected.slug;
    const b = netBounds(t);
    const line = smallLine(Math.max(b.w, b.h));
    return (
      <li key={t.slug}>
        <button
          type="button"
          aria-pressed={on}
          onClick={() => setSlug(t.slug)}
          onDoubleClick={() => router.push(`/craft/${t.slug}`)}
          className="group block w-full cursor-pointer text-center"
        >
          <span
            aria-hidden
            className={`relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] [container-type:inline-size] transition-colors duration-200 ease-out group-hover:border-dusk ${
              on ? "border-dusk" : "border-transparent"
            }`}
            style={{ backgroundColor: TILE_BG[t.slug] ?? "#E7EDF3" }}
          >
            <FoldedSvg
              net={t}
              design={designOf(t)}
              idPrefix={`tile-3d-${t.slug}`}
              line={line}
              className="absolute inset-[11.09%] h-[77.82%] w-[77.82%] transition-opacity duration-300 group-hover:opacity-0 group-focus-visible:opacity-0"
            />
            <NetSvg
              net={t}
              design={designOf(t)}
              idPrefix={`tile-net-${t.slug}`}
              line={line}
              className="absolute inset-[8%] h-[84%] w-[84%] opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          </span>
          <span className={`mt-2.5 block break-words ${text}`}>{t.name}</span>
        </button>
      </li>
    );
  };

  return (
    <div className={appPage}>
      <SiteHeader tone="fold-blue">
        <Steps current={0} hrefs={[undefined, `/craft/${selected.slug}`]} />
      </SiteHeader>

      <main className={appGrid}>
        <aside aria-label="Selected template" className={scrollPanel}>
          <div className={`p-5 ${text} lg:pb-5 lg:pr-4 lg:pt-2 ${scrollBody}`}>
            <h2 className={title}>{selected.name}</h2>
            <p className="mt-3">{selected.blurb}</p>
            <dl className="mt-6 border-b-[length:var(--line)] border-dashed border-ink-soft/40">
              <Fact label="Pages" value={selected.faces.length} />
              <Fact label="Glue tabs" value={selected.tabs.length} />
              {!!selected.slots?.length && <Fact label="Inner cuts" value={selected.slots.length} />}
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
                  <span className="relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-[#FFFCFA] transition-colors duration-200 ease-out group-hover:border-dusk">
                    <span className="absolute inset-0 grid place-items-center">
                      <img alt="" src="/templates/blank-net.svg" width={47} height={47} className="h-auto w-[40%]" />
                    </span>
                  </span>
                  <span className={`mt-2.5 block ${text}`}>Create your own</span>
                </Link>
              </li>
              {TEMPLATES.map(tile)}
            </ul>
            {mine.length > 0 && (
              <>
                <h2 id="mine-title" className={`${title} mt-10 sm:mt-12`}>
                  Your templates
                </h2>
                <ul aria-labelledby="mine-title" className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:mt-8 sm:grid-cols-3 sm:gap-y-11">
                  {mine.map(tile)}
                </ul>
              </>
            )}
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
                design={designOf(selected)}
                idPrefix={`folded-${selected.slug}`}
                label={`${selected.name}, folded`}
                className={foldViewer}
              />
              {!turned && <TurnHint />}
            </div>
          </section>
          <div className="flex justify-end">
            <Link href={`/craft/${selected.slug}`} className={nextPill}>
              Craft it
              <DrawnArrow />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
