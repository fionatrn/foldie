"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { StartOverDialog } from "@/app/design/StartOverDialog";
import { appGrid, appPage, foldViewer, nextPill, outlinePill, scrollBody, scrollPanel, text, title } from "@/components/appStyles";
import { DrawnArrow } from "@/components/DrawnArrow";
import { FoldedSvg } from "@/components/net/FoldedSvg";
import { FoldViewer } from "@/components/net/FoldViewer";
import { NetSvg } from "@/components/net/NetSvg";
import { Fact, SheetColumn, TILE_BG, TileName } from "@/components/Shelf";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import {
  deleteDesign,
  designsServerSnapshot,
  designsSnapshot,
  duplicateDesign,
  loadDesignPages,
  renameDesign,
  subscribeDesigns,
  templateName,
  type DesignInfo,
} from "@/lib/designs";
import { designFile, openDesignFile, type OpenFailure } from "@/lib/designFile";
import { savedServerSnapshot, savedSnapshot, subscribeSaved } from "@/lib/finish";
import { ICON_LINE, smallLine } from "@/lib/line";
import { netBounds } from "@/lib/net";
import { loadNet } from "@/lib/useDesign";

/* eslint-disable @next/next/no-img-element -- static SVG icon */

const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" });

/** A round icon button on the card, as on the tiles of the user's own templates. */
const round =
  "grid size-[42px] cursor-pointer place-items-center rounded-full text-ink transition-colors duration-150 hover:bg-[#E7EDF3] hover:text-dusk";

/** What to say where a design file can't be opened. */
const WHY: Record<OpenFailure, string> = {
  broken: "That file isn't a foldie design.",
  template: "That design is on a template this site doesn't know.",
  full: "There's no room left in this browser for that design.",
};

/** Saves design `id` as a file, as the browser downloads one. */
function download(id: string) {
  const file = designFile(id);
  if (!file) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([file.text], { type: "application/json" }));
  a.download = file.name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Designs: every design kept in this browser, the one picked described and folded on the right. */
export function DesignShelf() {
  const designs = useSyncExternalStore(subscribeDesigns, designsSnapshot, designsServerSnapshot);
  // A template renamed or taken away shows here too.
  const saved = useSyncExternalStore(subscribeSaved, savedSnapshot, savedServerSnapshot);
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null);
  const [turned, setTurned] = useState(false);
  const [deleting, setDeleting] = useState<DesignInfo | null>(null);
  /** Why the design file last chosen could not be opened. */
  const [failed, setFailed] = useState<OpenFailure | null>(null);
  const openFile = async (file: File | undefined) => {
    if (!file) return;
    const opened = openDesignFile(await file.text());
    setFailed(opened.ok ? null : opened.why);
    if (opened.ok) setPicked(opened.id);
  };

  /** Each design with the net it is drawn on and its pages; one whose template is gone is left out. */
  const shelf = useMemo(() => {
    void saved;
    return designs.flatMap((d) => {
      const net = loadNet(d.template);
      return net ? [{ info: d, net, pages: loadDesignPages(d.id, net.faces) ?? {} }] : [];
    });
  }, [designs, saved]);
  const selected = shelf.find((s) => s.info.id === picked) ?? shelf[0] ?? null;

  const tile = ({ info, net, pages }: (typeof shelf)[number]) => {
    const on = info.id === selected?.info.id;
    const b = netBounds(net);
    const line = smallLine(Math.max(b.w, b.h));
    return (
      <li key={info.id} className="relative">
        <button
          type="button"
          aria-pressed={on}
          data-sheet-opener=""
          aria-label={info.name}
          onClick={() => setPicked(info.id)}
          onDoubleClick={() => router.push(`/design/${info.id}`)}
          className="group block w-full cursor-pointer text-center"
        >
          <span
            aria-hidden
            className={`relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] [container-type:inline-size] transition-colors duration-200 ease-out group-hover:border-dusk ${
              on ? "border-dusk" : "border-transparent"
            }`}
            style={{ backgroundColor: TILE_BG[info.template] ?? "#E7EDF3" }}
          >
            <FoldedSvg
              net={net}
              design={pages}
              idPrefix={`design-3d-${info.id}`}
              line={line}
              className="absolute inset-[11.09%] h-[77.82%] w-[77.82%] transition-opacity duration-300 group-hover:opacity-0 group-focus-visible:opacity-0"
            />
            <NetSvg
              net={net}
              design={pages}
              idPrefix={`design-net-${info.id}`}
              line={line}
              className="absolute inset-[8%] h-[84%] w-[84%] opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          </span>
        </button>
        <TileName label="Design name" name={info.name} onPick={() => setPicked(info.id)} onRename={(to) => renameDesign(info.id, to)} />
      </li>
    );
  };

  return (
    <div className={appPage}>
      {/* The steps as on the design page: the designs are where step two is. */}
      <SiteHeader tone="fold-blue">
        <Steps current={1} hrefs={["/templates", undefined, selected ? `/design/${selected.info.id}/print` : undefined]} />
      </SiteHeader>

      <main className={`${appGrid} lg:grid-cols-[minmax(0,1fr)_max(340px,25%)]! max-sm:pb-[190px]`}>
        <section aria-labelledby="designs-title" className={scrollPanel}>
          <h1 id="designs-title" className={`${title} px-5 pt-4 sm:px-6 lg:pt-1`}>
            Your designs
          </h1>
          <div className={`px-5 pb-8 pt-6 sm:px-6 sm:pt-8 lg:pb-5 lg:pr-5 ${scrollBody}`}>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-y-11 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
              <li>
                <Link href="/templates" className="group block text-center">
                  <span className="relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-[#FFFCFA] transition-colors duration-200 ease-out group-hover:border-dusk">
                    <span className="absolute inset-0 grid place-items-center">
                      <img alt="" src="/templates/blank-net.svg" width={47} height={47} className="h-auto w-[40%]" />
                    </span>
                  </span>
                  <span className={`mt-2.5 block ${text}`}>New design</span>
                </Link>
              </li>
              <li>
                <label className="group block cursor-pointer text-center">
                  <input
                    type="file"
                    accept=".json,application/json"
                    aria-label="Open a design file"
                    className="sr-only"
                    onChange={(e) => {
                      void openFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <span className="relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-[#FFFCFA] transition-colors duration-200 ease-out group-hover:border-dusk group-has-focus-visible:border-dusk">
                    <span className="absolute inset-0 grid place-items-center text-ink-soft transition-colors group-hover:text-dusk">
                      {/* A sheet with an arrow coming up out of it. */}
                      <svg width={47} height={47} viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round" className="h-auto w-[34%]">
                        <path d="M6.5 9.5H5a1 1 0 0 0-1 1V18a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5a1 1 0 0 0-1-1h-1.5 M11 14V3.5 M7.5 7L11 3.5 14.5 7" vectorEffect="non-scaling-stroke" />
                      </svg>
                    </span>
                  </span>
                  <span className={`mt-2.5 block ${text}`}>Open file</span>
                  {failed && (
                    <span role="alert" className="mt-1 block text-[15px] leading-[20px] text-[#C9557A]">
                      {WHY[failed]}
                    </span>
                  )}
                </label>
              </li>
              {shelf.map(tile)}
            </ul>
          </div>
        </section>

        {selected && (
          <SheetColumn
            label={selected.info.name}
            peek={
              <>
                <span aria-hidden className="relative size-12 shrink-0 overflow-hidden rounded-[9px] [container-type:inline-size]" style={{ backgroundColor: TILE_BG[selected.info.template] ?? "#E7EDF3" }}>
                  <FoldedSvg net={selected.net} design={selected.pages} idPrefix={`peek-${selected.info.id}`} line={smallLine(Math.max(netBounds(selected.net).w, netBounds(selected.net).h))} className="absolute inset-[11%] h-[78%] w-[78%]" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-[22px] leading-[28px]">{selected.info.name}</span>
                  <span className="block truncate text-[15px] leading-[20px] text-ink-soft">
                    {templateName(selected.info.template) ?? selected.net.name} · {day.format(selected.info.updated)}
                  </span>
                </span>
              </>
            }
            actions={
              <div className="flex items-center justify-end gap-3">
                <Link href={`/design/${selected.info.id}/print`} className={outlinePill}>
                  Export
                </Link>
                <Link href={`/design/${selected.info.id}`} className={nextPill}>
                  Keep designing
                  <DrawnArrow />
                </Link>
              </div>
            }
          >
            <aside aria-label="Selected design" className={`${scrollPanel} lg:flex-1 max-sm:rounded-none max-sm:shadow-none`}>
              <div className={`px-5 pb-6 pt-4 ${text} max-sm:px-0 max-sm:pt-0 lg:pt-1 ${scrollBody} sm:max-lg:grid sm:max-lg:grid-flow-row-dense sm:max-lg:grid-cols-2 sm:max-lg:content-start sm:max-lg:gap-x-8 sm:max-lg:[&>*]:col-start-2`}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className={`${title} min-w-0 break-words`}>{selected.info.name}</h2>
                  <div className="-mr-1 mt-0.5 flex shrink-0 items-center">
                    <button
                      type="button"
                      aria-label={`Download ${selected.info.name}`}
                      data-tip="Download as a file"
                      onClick={() => download(selected.info.id)}
                      className={round}
                    >
                      <svg width={24} height={24} viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 3.5V14 M7.5 10.5L11 14l3.5-3.5 M4 15.5V18a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5" vectorEffect="non-scaling-stroke" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      aria-label={`Copy ${selected.info.name}`}
                      data-tip="Copy"
                      onClick={() => {
                        const copy = duplicateDesign(selected.info.id);
                        if (copy) setPicked(copy);
                      }}
                      className={round}
                    >
                      <svg width={24} height={24} viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M8 8h10v10H8z M14 8V4H4v10h4" vectorEffect="non-scaling-stroke" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${selected.info.name}`}
                      data-tip="Delete"
                      aria-haspopup="dialog"
                      onClick={() => setDeleting(selected.info)}
                      className={round}
                    >
                      <svg width={24} height={24} viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 6.5h14 M9 6.5V4.5h4v2 M6 6.5l1 11.5h8l1-11.5 M9.5 10v5 M12.5 10v5" vectorEffect="non-scaling-stroke" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div
                  className="relative sm:max-lg:col-start-1! sm:max-lg:row-span-3 sm:max-lg:row-start-1"
                  onPointerDownCapture={(e) => {
                    if ((e.target as Element).closest('[role="img"]')) setTurned(true);
                  }}
                >
                  <FoldViewer
                    key={selected.info.id}
                    net={selected.net}
                    design={selected.pages}
                    idPrefix={`picked-${selected.info.id}`}
                    label={`${selected.info.name}, folded`}
                    className={`${foldViewer} max-w-[420px]! lg:[&>div:first-child]:max-w-[clamp(120px,calc(100svh-560px),420px)]!`}
                  />
                  {!turned && <TurnHint />}
                </div>
                <dl className="mt-5 border-b-[length:var(--line)] border-dashed border-ink-soft/40">
                  <Fact label="Template" value={templateName(selected.info.template) ?? selected.net.name} />
                  <Fact label="Changed" value={day.format(selected.info.updated)} />
                </dl>
              </div>
            </aside>
          </SheetColumn>
        )}
      </main>

      {deleting && (
        <StartOverDialog
          heading={`Delete ${deleting.name}?`}
          text="It can't be brought back."
          keepLabel="Keep it"
          goLabel="Delete"
          onKeep={() => setDeleting(null)}
          onStartOver={() => {
            deleteDesign(deleting.id);
            setPicked(null);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}
