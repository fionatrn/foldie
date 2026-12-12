"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DrawnArrow } from "@/components/DrawnArrow";
import { appGrid, appPage, nextPill, outlinePill, panel, scrollBody, scrollPanel, text } from "@/components/appStyles";
import { ButtonLink } from "@/components/Button";
import { FoldViewer } from "@/components/net/FoldViewer";
import { fitA4Scale, PrintSheet, sheetInfo } from "@/components/PrintSheet";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { foldedSize } from "@/lib/net";
import { useDesign } from "@/lib/useDesign";

const HOW = [
  ["Print", "At 100 % scale, on thick paper (160–250 g/m²). Turn off “fit to page”."],
  ["Cut", "Along the solid lines, glue tabs included."],
  ["Fold", "Every dashed line. Score it first with a blunt knife for crisp edges."],
  ["Glue", "Tabs go inside. Close the last page gently, then hold for a minute."],
];

const scaleKey = (slug: string) => `foldie-scale-${slug}`;
/** The smallest the shape prints at, as a share of the template's own size. */
const MIN_SCALE = 0.3;

export function FinishScreen({ id }: { id: string }) {
  const router = useRouter();
  const { net, design, template, save } = useDesign({ id });
  const slug = template ?? id;
  /** How large the shape prints, as a share of the template's own size; kept per template in this browser. */
  const [scale, setScaleState] = useState(() => {
    const kept = Number(typeof localStorage === "undefined" ? NaN : localStorage.getItem(scaleKey(slug)));
    return kept > 0 ? kept : null;
  });
  if (!net) {
    return (
      <main className="grid flex-1 place-items-center p-10 text-center">
        <ButtonLink href="/designs" variant="primary">
          Your designs
        </ButtonLink>
      </main>
    );
  }
  const fit = fitA4Scale(net);
  const largest = Math.max(fit, MIN_SCALE);
  // The template's own size, or smaller where that would not fit on A4.
  const shown = Math.min(scale ?? Math.min(1, fit), largest);
  const setScale = (next: number) => {
    setScaleState(next);
    try {
      localStorage.setItem(scaleKey(slug), String(next));
    } catch {
      /* storage full: keep it for this visit */
    }
  };
  const info = sheetInfo(net, shown);
  const size = foldedSize(net, shown);

  const downloadSvg = () => {
    const svg = document.querySelector("#print-sheet svg");
    if (!svg) return;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `foldie-${slug}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const facts = [
    net.name,
    `sheet ${info.w} × ${info.h} mm`,
    info.fits ? `fits A4 ${info.landscape ? "landscape" : "portrait"}` : "larger than A4, it will be scaled down",
  ];

  return (
    <div className={appPage}>
      <SiteHeader tone="fold-blue">
        <Steps current={2} hrefs={["/templates", `/design/${id}`]} />
      </SiteHeader>

      <main className={`${appGrid} lg:grid-cols-[minmax(0,1fr)_340px]!`}>
        {/* Same frame as the net card on the design page: the shape sits in the middle, the slider on the
            card's bottom line, where the caption sits there. */}
        <div className="flex flex-col gap-5 lg:min-h-0">
        <section aria-label={`${net.name}, folded`} className={`${panel} flex flex-1 flex-col px-5 pb-5 pt-4 sm:px-6 lg:min-h-0`}>
          <FoldViewer
            net={net}
            design={design}
            idPrefix="finish-3d"
            spin
            className="flex w-full flex-1 flex-col [&>div:first-child]:mx-auto [&>div:first-child]:my-auto [&>div:first-child]:max-w-[520px] lg:[&>div:first-child]:max-w-[clamp(160px,calc(100svh-320px),520px)] [&_label]:mx-auto [&_label]:mt-6 [&_label]:w-full [&_label]:max-w-[440px] [&_label]:text-[20px] [&_label]:leading-[26px] [&_label]:text-ink [&_label_span]:w-auto"
          />
        </section>
          {/* The way back to the design, bottom left, as on the design page. */}
          <div className="flex justify-start">
            <Link href={`/design/${id}`} className={`${nextPill} whitespace-nowrap pl-[18px]! pr-5!`}>
              <DrawnArrow back />
              Keep designing
            </Link>
          </div>
        </div>

        <section aria-labelledby="finish-title" className={scrollPanel}>
          <div className={`flex flex-col p-5 ${text} lg:min-h-full lg:pb-5 lg:pr-4 lg:pt-2 ${scrollBody}`}>
            <h1 id="finish-title" className="font-display text-[44px] leading-[52px]">
              Ready to fold!
            </h1>
            <ul className="mt-2 space-y-1">
              {facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>

            <label className="mt-6 block">
              <span className="mb-2 flex justify-between gap-4">
                Size <span className="tabular-nums">{size.join(" × ")} mm</span>
              </span>
              <input
                type="range"
                min={MIN_SCALE}
                max={largest}
                step={0.01}
                value={shown}
                onChange={(e) => setScale(Number(e.target.value))}
                className="foldie-range w-full"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              {fit >= 1 && (
                <button type="button" aria-pressed={shown === 1} onClick={() => setScale(1)} className={`${outlinePill} ${shown === 1 ? "border-dusk! bg-[#CFD9E4]!" : ""}`}>
                  Original
                </button>
              )}
              <button type="button" aria-pressed={shown === largest} onClick={() => setScale(largest)} className={`${outlinePill} ${shown === largest ? "border-dusk! bg-[#CFD9E4]!" : ""}`}>
                Largest on A4
              </button>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <button type="button" onClick={() => window.print()} className={`${nextPill} justify-center py-2.5`}>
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

            <ol className="mt-8 space-y-5">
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

            <div className="mt-auto flex flex-wrap justify-end gap-x-6 gap-y-2 border-t-[length:var(--line)] border-dashed border-ink-soft/40 pt-4 lg:mt-8">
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
      <PrintSheet net={net} design={design} id="print-sheet" scale={shown} />
    </div>
  );
}
