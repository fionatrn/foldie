"use client";

import { saveFile, templateFile } from "@/lib/designFile";
import { OpenFileTile } from "@/components/OpenFileTile";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FoldedSvg } from "@/components/net/FoldedSvg";
import { FoldViewer } from "@/components/net/FoldViewer";
import { NetSvg } from "@/components/net/NetSvg";
import { appGrid, appPage, foldViewer, nextPill, scrollBody, scrollPanel, text, title } from "@/components/appStyles";
import { DrawnArrow } from "@/components/DrawnArrow";
import { Fact, SheetColumn, TILE_BG, TileName } from "@/components/Shelf";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import { ICON_LINE, smallLine } from "@/lib/line";
import { netBounds, type NetTemplate } from "@/lib/net";
import type { Design } from "@/lib/design";
import { deleteDesignsOn, designsOn, getDesignInfo, designsServerSnapshot, designsSnapshot, loadDesignPages, subscribeDesigns } from "@/lib/designs";
import { changeTemplate, deleteSaved, editSaved, renameSaved, savedId, savedServerSnapshot, savedSnapshot, savedToTemplate, startNewNet, subscribeSaved } from "@/lib/finish";
import { StartOverDialog } from "@/app/design/StartOverDialog";
import { EXAMPLE_DESIGNS, TEMPLATES } from "@/lib/templates";

/* eslint-disable @next/next/no-img-element -- static SVG icon */

type Shelf = "ours" | "mine";
/** "All designs": a white pill with no border that turns ink on hover. */
const designsPill =
  "inline-flex items-center rounded-full bg-white px-5 py-2 text-[20px] text-ink max-sm:h-10 max-sm:px-4 max-sm:py-0 max-sm:text-[18px] shadow-[0_18px_40px_-24px_rgba(58,56,54,0.35)] transition-[background-color,color,transform] hover:bg-ink hover:text-white active:translate-y-px";

const SHELVES: { id: Shelf; label: string }[] = [
  { id: "ours", label: "Templates" },
  { id: "mine", label: "Your templates" },
];

/** The template named in the address after #, as Save leaves it: the one just saved. */
const hashSnapshot = () => decodeURIComponent(window.location.hash.slice(1));
const subscribeHash = (on: () => void) => {
  window.addEventListener("hashchange", on);
  return () => window.removeEventListener("hashchange", on);
};

/** 05 Templates: the templates on two shelves, ours and the user's own; the selected one described and folded on the right. */
export function TemplatePicker() {
  const saved = useSyncExternalStore(subscribeSaved, savedSnapshot, savedServerSnapshot);
  const designs = useSyncExternalStore(subscribeDesigns, designsSnapshot, designsServerSnapshot);
  /** The user's own template waiting on the question whether it goes, designs and all. */
  const [deleting, setDeleting] = useState<NetTemplate | null>(null);
  const hash = useSyncExternalStore(subscribeHash, hashSnapshot, () => "");
  const mine = useMemo(() => saved.map(savedToTemplate), [saved]);
  const [picked, setSlug] = useState<string | null>(null);
  const [chosenShelf, setShelf] = useState<Shelf | null>(null);
  const [turned, setTurned] = useState(false);
  const router = useRouter();
  const all = [...TEMPLATES, ...mine];
  const justSaved = mine.some((t) => t.slug === hash) ? hash : null;
  const shelf = chosenShelf ?? (justSaved ? "mine" : "ours");
  const slug = picked ?? justSaved ?? TEMPLATES[0].slug;
  const selected = all.find((t) => t.slug === slug) ?? TEMPLATES[0];
  /** How a template looks: the built-in ones as examples, the user's own as their latest design on it. */
  const designOf = (t: NetTemplate): Design => {
    if (EXAMPLE_DESIGNS[t.slug]) return EXAMPLE_DESIGNS[t.slug];
    const latest = designsOn(t.slug, designs)[0];
    return (latest && loadDesignPages(latest.id, t.faces)) || {};
  };
  const onSelected = designsOn(selected.slug, designs);
  const remove = (t: NetTemplate) => {
    const id = savedId(t.slug);
    if (!id) return;
    deleteDesignsOn(t.slug);
    deleteSaved(id);
    setSlug(null);
    setDeleting(null);
    if (window.location.hash) window.history.replaceState(null, "", "/templates");
  };

  // The one just saved is in view on arrival, however far down the shelf it sits.
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (!justSaved || shown.current === justSaved) return;
    shown.current = justSaved;
    document.querySelector(`[data-slug="${CSS.escape(justSaved)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [justSaved]);

  const tile = (t: NetTemplate) => {
    const on = t.slug === selected.slug;
    const b = netBounds(t);
    const line = smallLine(Math.max(b.w, b.h));
    const id = savedId(t.slug);
    return (
      <li key={t.slug} data-slug={t.slug} className="group/tile relative">
        <button
          type="button"
          aria-pressed={on}
          data-sheet-opener=""
          aria-label={t.name}
          onClick={() => setSlug(t.slug)}
          onDoubleClick={() => router.push(`/design/new/${t.slug}`)}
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
              fit
              net={t}
              design={designOf(t)}
              idPrefix={`tile-3d-${t.slug}`}
              line={line}
              className="absolute inset-[14%] h-[72%] w-[72%] transition-opacity duration-300 group-hover:opacity-0 group-focus-visible:opacity-0"
            />
            <NetSvg
              net={t}
              design={designOf(t)}
              idPrefix={`tile-net-${t.slug}`}
              line={line}
              className="absolute inset-[8%] h-[84%] w-[84%] opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          </span>
        </button>
        {/* As the round buttons on a net being finished: into the editor, back with the user's own template or with a copy of one of ours. */}
        <Link
          href="/templates/new"
          aria-label={id ? `Edit ${t.name}` : `Change template: ${t.name}`}
          data-tip={id ? "Edit" : "Change template"}
          onClick={() => (id ? editSaved(t.slug) : changeTemplate(t.slug))}
          className={`absolute right-2 top-2 grid size-[42px] place-items-center rounded-full bg-dusk transition-[background-color,opacity] duration-150 hover:bg-ink focus-visible:opacity-100 group-hover/tile:opacity-100 ${on ? "opacity-100" : "opacity-0"}`}
        >
          <svg width={27} height={27} viewBox="0 0 22 22" aria-hidden fill="none" stroke="#F8F4EF" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.5 4.5l3 3L8 17l-4 1 1-4z M12.5 6.5l3 3" vectorEffect="non-scaling-stroke" />
          </svg>
        </Link>
        {id && (
          <button
            type="button"
            aria-label={`Delete ${t.name}`}
            data-tip="Delete"
            aria-haspopup="dialog"
            onClick={() => setDeleting(t)}
            className={`absolute right-2 top-[58px] grid size-[42px] cursor-pointer place-items-center rounded-full bg-[#FFFCFA] text-ink transition-[background-color,color,opacity] duration-150 hover:bg-blush focus-visible:opacity-100 group-hover/tile:opacity-100 ${on ? "opacity-100" : "opacity-0"}`}
          >
            <svg width={24} height={24} viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6.5h14 M9 6.5V4.5h4v2 M6 6.5l1 11.5h8l1-11.5 M9.5 10v5 M12.5 10v5" vectorEffect="non-scaling-stroke" />
            </svg>
          </button>
        )}
        <TileName label="Template name" name={t.name} onPick={() => setSlug(t.slug)} onRename={id ? (to) => renameSaved(id, to) : undefined} />
      </li>
    );
  };

  return (
    <div className={appPage}>
      <SiteHeader tone="fold-blue">
        <Steps current={0} hrefs={[undefined, `/design/new/${selected.slug}`]} />
      </SiteHeader>

      <main className={`${appGrid} lg:grid-cols-[minmax(0,1fr)_max(340px,25%)]! max-sm:pb-[190px]`}>
        <section aria-labelledby="templates-title" className={scrollPanel}>
          <h1 id="templates-title" className="sr-only">
            Pick a template to fold
          </h1>
          <div role="tablist" aria-label="Shelves" className="flex flex-wrap gap-x-5 px-5 pt-4 sm:gap-x-7 sm:px-6 lg:pt-1">
            {/* The shelf not shown is grey in a solid colour (ink-soft at 45 % on the white card): Safari on iOS paints
                a see-through colour twice where a letter's strokes overlap, and the T came out darker than the rest.
                The handwritten T reaches past the left edge of its box, so the box has room on both sides: Safari repaints
                only the box, and the stray part of the T kept its old colour when the shelf changed. */}
            {SHELVES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                id={`shelf-${s.id}`}
                aria-selected={shelf === s.id}
                aria-controls="shelf"
                onClick={() => setShelf(s.id)}
                className={`${title} -mx-2 cursor-pointer px-2 transition-colors duration-200 ${shelf === s.id ? "text-ink" : "text-[#BEBCBB] hover:text-dusk"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div id="shelf" role="tabpanel" aria-labelledby={`shelf-${shelf}`} className={`px-5 pb-8 pt-6 sm:px-6 sm:pt-8 lg:pb-5 lg:pr-5 ${scrollBody}`}>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-y-11 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
              {shelf === "mine" && (
                <li>
                  <Link href="/templates/new" onClick={startNewNet} className="group block text-center">
                    <span className="relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-[#FFFCFA] transition-colors duration-200 ease-out group-hover:border-dusk">
                      <span className="absolute inset-0 grid place-items-center">
                        <img alt="" src="/templates/blank-net.svg" width={47} height={47} className="h-auto w-[40%]" />
                      </span>
                    </span>
                    <span className={`mt-2.5 block ${text}`}>Create your own</span>
                  </Link>
                </li>
              )}
              {shelf === "mine" && (
                <li>
                  <OpenFileTile
                    onOpened={(id) => {
                      // The design's template picked, on its shelf: the design shows under it.
                      const on = getDesignInfo(id)?.template;
                      if (!on) return;
                      setSlug(on);
                      setShelf(savedId(on) ? "mine" : "ours");
                    }}
                  />
                </li>
              )}
              {(shelf === "mine" ? mine : TEMPLATES).map(tile)}
            </ul>
          </div>
        </section>

        <SheetColumn
          label={selected.name}
          peek={
            <>
              <span aria-hidden className="relative size-12 shrink-0 overflow-hidden rounded-[9px] [container-type:inline-size]" style={{ backgroundColor: TILE_BG[selected.slug] ?? "#E7EDF3" }}>
                <FoldedSvg fit net={selected} design={designOf(selected)} idPrefix={`peek-${selected.slug}`} line={smallLine(Math.max(netBounds(selected).w, netBounds(selected).h))} className="absolute inset-[14%] h-[72%] w-[72%]" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-display text-[22px] leading-[28px]">{selected.name}</span>
                <span className="block text-[15px] leading-[20px] text-ink-soft">
                  {selected.faces.length} pages · {selected.tabs.length} glue tabs
                </span>
              </span>
            </>
          }
          actions={
            <div className="flex items-center gap-3">
              {designs.length > 0 && (
                <Link href="/designs" className={designsPill}>
                  All designs
                </Link>
              )}
              <Link href={`/design/new/${selected.slug}`} className={`${nextPill} ml-auto`}>
                {onSelected.length ? "New design" : "Design it"}
                <DrawnArrow />
              </Link>
            </div>
          }
        >
          <aside aria-label="Selected template" className={`${scrollPanel} lg:flex-1 max-sm:rounded-none max-sm:shadow-none`}>
            <div className={`px-5 pb-6 pt-4 ${text} max-sm:px-0 max-sm:pt-0 lg:pt-1 ${scrollBody} sm:max-lg:grid sm:max-lg:grid-flow-row-dense sm:max-lg:grid-cols-2 sm:max-lg:content-start sm:max-lg:gap-x-8 sm:max-lg:[&>*]:col-start-2`}>
              <div className="flex items-start justify-between gap-3">
                <h2 className={`${title} min-w-0 break-words`}>{selected.name}</h2>
                <button
                  type="button"
                  aria-label={`Download ${selected.name}`}
                  data-tip="Download as a file"
                  onClick={() => saveFile(templateFile(selected.slug))}
                  className="-mr-1 mt-0.5 grid size-[42px] shrink-0 cursor-pointer place-items-center rounded-full text-ink transition-colors duration-150 hover:bg-[#E7EDF3] hover:text-dusk"
                >
                  <svg width={24} height={24} viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 3.5V14 M7.5 10.5L11 14l3.5-3.5 M4 15.5V18a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5" vectorEffect="non-scaling-stroke" />
                  </svg>
                </button>
              </div>
              <div
                className="relative sm:max-lg:col-start-1! sm:max-lg:row-span-5 sm:max-lg:row-start-1"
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
                  className={`${foldViewer} max-w-[420px]! lg:[&>div:first-child]:max-w-[clamp(120px,calc(100*var(--svh)-560px),420px)]!`}
                />
                {!turned && <TurnHint />}
              </div>
              {selected.blurb && <p className="mt-5">{selected.blurb}</p>}
              <dl className="mt-5 border-b-[length:var(--line)] border-dashed border-ink-soft/40">
                <Fact label="Pages" value={selected.faces.length} />
                <Fact label="Glue tabs" value={selected.tabs.filter((t) => (t.kind ?? "glue") === "glue").length} />
                {selected.tabs.some((t) => !["glue", "moon"].includes(t.kind ?? "glue")) && (
                  <Fact label="Flaps" value={selected.tabs.filter((t) => !["glue", "moon"].includes(t.kind ?? "glue")).length} />
                )}
                {!!selected.slots?.length && <Fact label="Inner cuts" value={selected.slots.length} />}
              </dl>
              {onSelected.length > 0 && (
                <section aria-labelledby="on-selected-title" className="mt-6">
                  <h3 id="on-selected-title">Your designs</h3>
                  <ul className="mt-3 grid grid-cols-3 gap-2.5">
                    {onSelected.map((d) => (
                      <li key={d.id}>
                        <Link
                          href={`/design/${d.id}`}
                          aria-label={d.name}
                          data-tip={d.name}
                          className="relative block aspect-square overflow-hidden rounded-[10px] border-[length:var(--line)] border-transparent [container-type:inline-size] transition-colors duration-200 hover:border-dusk"
                          style={{ backgroundColor: TILE_BG[selected.slug] ?? "#E7EDF3" }}
                        >
                          <FoldedSvg
                            fit
                            net={selected}
                            design={loadDesignPages(d.id, selected.faces) ?? {}}
                            idPrefix={`mine-${d.id}`}
                            line={smallLine(Math.max(netBounds(selected).w, netBounds(selected).h))}
                            className="absolute inset-[14%] h-[72%] w-[72%]"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </aside>
        </SheetColumn>
      </main>

      {deleting && (
        <StartOverDialog
          heading={`Delete ${deleting.name}?`}
          text={(() => {
            const n = designsOn(deleting.slug, designs).length;
            return n ? `Its ${n === 1 ? "design goes" : `${n} designs go`} with it.` : "It can't be brought back.";
          })()}
          keepLabel="Keep it"
          goLabel="Delete"
          onKeep={() => setDeleting(null)}
          onStartOver={() => remove(deleting)}
        />
      )}
    </div>
  );
}
