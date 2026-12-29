"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DrawnArrow } from "@/components/DrawnArrow";
import { appGrid, appPage, backPill, nextPill, outlinePill, panel, scrollBody, scrollPanel, text } from "@/components/appStyles";
import { ButtonLink } from "@/components/Button";
import { FoldViewer } from "@/components/net/FoldViewer";
import { HowToFold } from "./HowToFold";
import { PrintSheet, sheetInfo } from "@/components/PrintSheet";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { loadPrint, storePrint } from "@/lib/designs";
import { foldedSize } from "@/lib/net";
import { cm, DEFAULT_PAPER, fitScale, PAPERS, paperOf, smallestPaper, type Paper } from "@/lib/paper";
import { inView, stood } from "@/lib/pieces";
import { svgFile } from "@/lib/svgFile";
import { useDesign } from "@/lib/useDesign";

const HOW = [
  ["Print", "At 100 % scale, on thick paper (160–250 g/m²). Turn off “fit to page”."],
  ["Cut", "Along the solid lines, glue tabs included."],
  ["Fold", "Every dashed line. Score it first with a blunt knife for crisp edges."],
  ["Glue", "Tabs go inside. Close the last page gently, then hold for a minute."],
];

/** The smallest the shape prints at, as a share of the template's own size. */
const MIN_SCALE = 0.3;
/** The size slider's step: a scale within one step of a mark (the paper's largest, the original) is that mark. */
const STEP = 0.01;
const near = (a: number, b: number) => Math.abs(a - b) < STEP / 2;
const AXES = ["Width", "Depth", "Height"] as const;

export function FinishScreen({ id }: { id: string }) {
  const router = useRouter();
  const { net, design, template, save } = useDesign({ id });
  const slug = template ?? id;
  /**
   * The paper and how large the shape prints on it (a share of the template's own size), kept
   * with the design. A design not set up yet prints as large as it goes on A4, or at its true size where that matters.
   */
  const [print, setPrint] = useState<{ paper: Paper; scale: number | null; noCreases?: boolean }>(() => {
    const k = loadPrint(id);
    return k ? { paper: paperOf(k.paper), scale: k.scale, noCreases: k.noCreases } : { paper: DEFAULT_PAPER, scale: null };
  });
  const { paper, scale, noCreases } = print;
  /** A measure being typed, before it is a number we can use: which one, and the text. */
  const [draft, setDraft] = useState<{ axis: number; text: string } | null>(null);
  if (!net) {
    return (
      <main className="grid flex-1 place-items-center p-10 text-center">
        <ButtonLink href="/designs" variant="primary">
          Your designs
        </ButtonLink>
      </main>
    );
  }
  const fit = fitScale(net, paper);
  const largest = Math.max(fit, MIN_SCALE);
  /** Past the biggest paper there is, it would only be scaled down again. */
  const ceiling = Math.max(...PAPERS.map((p) => fitScale(net, p)), MIN_SCALE);
  const clamp = (v: number) => Math.min(Math.max(v, MIN_SCALE), ceiling);
  const shown = clamp(scale ?? (net.trueSize ? 1 : largest));
  const update = (next: { paper: Paper; scale: number; noCreases?: boolean }) => {
    setPrint(next);
    storePrint(id, { paper: next.paper.id, scale: next.scale, ...(next.noCreases && { noCreases: true }) });
  };
  const setScale = (next: number) => update({ paper, scale: next, noCreases });
  /** Another paper: the shape keeps its size, or (`largest`) grows or shrinks to the largest on it. */
  const setPaper = (next: Paper, toLargest = false) =>
    update({ paper: next, scale: toLargest ? Math.max(fitScale(net, next), MIN_SCALE) : shown, noCreases });
  const info = sheetInfo(net, shown, paper);
  const standing = inView(net, 1);
  const upright = stood(standing, 1);
  const size = foldedSize(standing, shown, upright);
  const base = foldedSize(standing, 1, upright);
  /** The paper it would fit on, where it is too big for the one chosen. */
  const bigger = info.fits ? null : smallestPaper(net, shown, paper);
  /** A measure typed in cm: the whole shape grows or shrinks to match. */
  const typeMeasure = (axis: number, text: string, done = false) => {
    const mm = Number(text.replace(",", ".")) * 10;
    const next = mm > 0 && base[axis] > 0 ? mm / base[axis] : NaN;
    if (done) {
      setDraft(null);
      if (Number.isFinite(next)) setScale(clamp(next));
      return;
    }
    setDraft({ axis, text });
    if (Number.isFinite(next) && next >= MIN_SCALE && next <= ceiling) setScale(next);
  };

  /** The sheet as an SVG file; a net printed on several sheets, a file for each. */
  const downloadSvg = async () => {
    const pages = [...document.querySelectorAll("#print-sheet svg[data-sheet]")];
    const svgs = pages.length ? pages : [document.querySelector("#print-sheet svg")].filter((x) => x !== null);
    const files = await Promise.all(svgs.map(svgFile));
    files.forEach((file, i) => {
      const blob = new Blob([file], { type: "image/svg+xml" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = svgs.length > 1 ? `foldie-${slug}-${i + 1}.svg` : `foldie-${slug}.svg`;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  };


  /** Print, cut, fold, glue. */
  const steps = (
    <ol className="space-y-5">
      {HOW.map(([step, how]) => [step, step === "Cut" && net.slots?.length ? `${how} The long dashes inside pages too.` : how]).map(([step, how], i) => (
        <li key={step} className="flex gap-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-full border-[length:var(--line)] border-dusk text-[16px] leading-none text-dusk">
            {i + 1}
          </span>
          <div>
            <p>{step}</p>
            <p className="text-[18px] leading-[24px] text-ink-soft">{how}</p>
          </div>
        </li>
      ))}
    </ol>
  );

  return (
    <div className={appPage}>
      <SiteHeader tone="fold-blue">
        <Steps current={2} hrefs={["/templates", `/design/${id}`]} />
      </SiteHeader>

      <main className={`${appGrid} lg:grid-cols-[minmax(0,1fr)_max(340px,25%)]! max-sm:px-5 max-sm:pb-[96px]`}>
        {/* Same frame as the net card on the design page: the shape sits in the middle, the slider on the
            card's bottom line, where the caption sits there. */}
        <div className="flex flex-col gap-5 max-lg:contents lg:min-h-0 lg:gap-(--edge)">
        <section aria-label={`${net.name}, folded`} className={`${panel} flex flex-1 flex-col px-5 pb-5 pt-4 sm:px-6 lg:min-h-0`}>
          <FoldViewer
            net={net}
            design={design}
            idPrefix="finish-3d"
            measure={shown}
            className="flex w-full flex-1 flex-col [&>div:first-child]:mx-auto [&>div:first-child]:my-auto [&>div:first-child]:max-w-[520px] max-sm:[&>div:first-child]:max-w-[250px] sm:max-lg:[&>div:first-child]:max-w-[380px] lg:[&>div:first-child]:max-w-[clamp(160px,calc(100*var(--svh)-320px),520px)] [&_label]:mx-auto [&_label]:mt-6 [&_label]:w-full [&_label]:max-w-[440px] [&_label]:text-[20px] [&_label]:leading-[26px] [&_label]:text-ink [&_label_span]:w-auto"
          />
        </section>
          {/* The way back to the design, bottom left, as on the design page. */}
          {/* On a phone it floats at the bottom of the screen, a round arrow beside the print button, the page fading to paper behind them. */}
          <div className="flex justify-start max-lg:order-last max-sm:fixed max-sm:bottom-4 max-sm:left-5 max-sm:z-30">
            <Link href={`/design/${id}`} aria-label="Keep designing" className={backPill}>
              <DrawnArrow back />
              <span aria-hidden className="max-sm:hidden">Keep designing</span>
            </Link>
          </div>
          <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[120px] bg-linear-to-b from-[#F8F4EF]/0 via-[#F8F4EF] via-50% to-[#F8F4EF] sm:hidden" />
        </div>

        <section aria-labelledby="finish-title" className={scrollPanel}>
          <div className={`flex flex-col p-5 ${text} lg:min-h-full lg:pb-5 lg:pr-4 lg:pt-2 ${scrollBody} sm:max-lg:grid sm:max-lg:grid-cols-2 sm:max-lg:content-start sm:max-lg:items-start sm:max-lg:gap-x-8 sm:max-lg:p-7`}>
            <div className="flex items-center justify-between gap-3">
              <h1 id="finish-title" className="font-display text-[44px] leading-[52px]">
                Ready to fold!
              </h1>
              <HowToFold>{steps}</HowToFold>
            </div>
            <p className="mt-2">{net.name}</p>

            <label className="mt-6 flex items-center justify-between gap-4">
              <span>
                Paper
                {info.sheets > 1 && <span className="ml-2 text-ink-soft">· {info.sheets} sheets</span>}
              </span>
              <select
                value={paper.id}
                onChange={(e) => {
                  // A new paper: the shape as large as it goes on it.
                  setPaper(paperOf(e.target.value), true);
                }}
                className={`${outlinePill} cursor-pointer appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%233A3836%22%20stroke-width=%222%22%20stroke-linecap=%22round%22%3E%3Cpath%20d=%22M6%209l6%206%206-6%22/%3E%3C/svg%3E')]! bg-[length:18px]! bg-[right_14px_center]! bg-no-repeat! pr-10!`}
              >
                {PAPERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <fieldset className="mt-6">
              <legend className="mb-2">Size</legend>
              <div className="grid grid-cols-3 gap-2">
                {AXES.map((name, i) => (
                  <label key={name} className="flex flex-col gap-1 text-[16px] leading-[20px] text-ink-soft">
                    {name}
                    <span className="flex items-center gap-1.5 rounded-[10px] border-[length:var(--line)] border-ink-soft/45 px-2.5 py-1 text-[20px] leading-[26px] text-ink transition-colors focus-within:border-dusk">
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`${name} in cm`}
                        value={draft?.axis === i ? draft.text : cm(size[i])}
                        onChange={(e) => typeMeasure(i, e.target.value)}
                        onBlur={(e) => typeMeasure(i, e.target.value, true)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") typeMeasure(i, e.currentTarget.value, true);
                          if (e.key === "Escape") setDraft(null);
                        }}
                        className="w-full min-w-0 bg-transparent tabular-nums outline-none"
                      />
                      <span className="text-ink-soft">cm</span>
                    </span>
                  </label>
                ))}
              </div>
              <input
                type="range"
                aria-label="Size"
                min={MIN_SCALE}
                max={largest}
                step={STEP}
                value={Math.min(shown, largest)}
                onChange={(e) => {
                  // The slider stops on whole steps, short of the largest: its far end is the largest.
                  const v = Number(e.target.value);
                  setScale(v > largest - STEP ? largest : v);
                }}
                className="foldie-range mt-4 w-full"
              />
            </fieldset>
            <div className="mt-3 flex flex-wrap gap-2">
              {fit >= 1 && (
                <button type="button" aria-pressed={near(shown, 1)} onClick={() => setScale(1)} className={`${outlinePill} ${near(shown, 1) ? "border-dusk! bg-[#CFD9E4]!" : ""}`}>
                  Original
                </button>
              )}
              <button type="button" aria-pressed={near(shown, largest)} onClick={() => setScale(largest)} className={`${outlinePill} ${near(shown, largest) ? "border-dusk! bg-[#CFD9E4]!" : ""}`}>
                Largest on {paper.name}
              </button>
              {bigger && (
                <button type="button" onClick={() => setPaper(bigger)} className={`${outlinePill} border-dusk! text-dusk!`}>
                  Use {bigger.name}
                </button>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between gap-4">
              Folds
              <button
                type="button"
                aria-pressed={!!noCreases}
                onClick={() => update({ paper, scale: shown, noCreases: !noCreases })}
                className={`${outlinePill} ${noCreases ? "border-dusk! bg-[#CFD9E4]!" : ""}`}
              >
                No creases
              </button>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:max-lg:col-start-2 sm:max-lg:border-l-[length:var(--line)] sm:max-lg:border-dashed sm:max-lg:border-ink-soft/40 sm:max-lg:pl-8 sm:max-lg:row-span-5 sm:max-lg:row-start-1 sm:max-lg:self-stretch sm:max-lg:mt-0">
              <button type="button" onClick={() => window.print()} className={`${nextPill} justify-center py-2.5 max-sm:fixed max-sm:bottom-4 max-sm:left-[72px] max-sm:right-5 max-sm:z-30 max-sm:h-10 max-sm:shadow-[0_10px_24px_-8px_rgba(58,56,54,0.32)]`}>
                Print or save as PDF
              </button>
              <button type="button" onClick={downloadSvg} className={`${outlinePill} py-2.5`}>
                Download SVG
              </button>
              <button
                type="button"
                onClick={() => {
                  if (save()) router.push("/designs");
                }}
                className={`${outlinePill} py-2.5`}
              >
                Save &amp; print later
              </button>
            </div>

            {/* On a wide screen the steps stay in view; on phones and tablets the "?" beside the heading opens them. */}
            <div className="mt-8 max-lg:hidden">{steps}</div>

            {/* On a phone the menu and "Save & print later" lead there already. */}
            <div className="mt-auto flex flex-wrap justify-end gap-x-6 max-sm:hidden gap-y-2 border-t-[length:var(--line)] border-dashed border-ink-soft/40 pt-4 sm:max-lg:col-span-2 sm:max-lg:mt-8 lg:mt-8">
              <Link href="/designs" className="transition-colors hover:text-dusk">
                Your designs
              </Link>
              <Link href="/templates" className="transition-colors hover:text-dusk">
                Fold something else
              </Link>
            </div>
          </div>
        </section>
      </main>
      <PrintSheet net={net} design={design} id="print-sheet" scale={shown} paper={paper} noCreases={noCreases} />
    </div>
  );
}
