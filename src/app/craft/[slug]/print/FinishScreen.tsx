"use client";

import Link from "next/link";
import { appGrid, appPage, nextPill, outlinePill, panel, scrollBody, scrollPanel, text } from "@/components/appStyles";
import { ButtonLink } from "@/components/Button";
import { FoldViewer } from "@/components/net/FoldViewer";
import { PrintSheet, sheetInfo } from "@/components/PrintSheet";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { useProject } from "@/lib/useProject";

const HOW = [
  ["Print", "At 100 % scale, on thick paper (160–250 g/m²). Turn off “fit to page”."],
  ["Cut", "Along the solid lines, glue tabs included."],
  ["Fold", "Every dashed line. Score it first with a blunt knife for crisp edges."],
  ["Glue", "Tabs go inside. Close the last page gently, then hold for a minute."],
];

export function FinishScreen({ slug }: { slug: string }) {
  const { net, design } = useProject(slug);
  if (!net) {
    return (
      <main className="grid flex-1 place-items-center p-10 text-center">
        <ButtonLink href="/templates" variant="primary">
          Choose a template
        </ButtonLink>
      </main>
    );
  }
  const info = sheetInfo(net);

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
        <Steps current={2} hrefs={["/templates", `/craft/${slug}`]} />
      </SiteHeader>

      <main className={`${appGrid} lg:grid-cols-[minmax(0,1fr)_340px]!`}>
        {/* Same frame as the net card on the craft page: the shape sits in the middle, the slider on the
            card's bottom line, where the caption sits there. */}
        <section aria-label={`${net.name}, folded`} className={`${panel} flex flex-col px-5 pb-5 pt-4 sm:px-6 lg:min-h-0`}>
          <FoldViewer
            net={net}
            design={design}
            idPrefix="finish-3d"
            spin
            className="flex w-full flex-1 flex-col [&>div:first-child]:mx-auto [&>div:first-child]:my-auto [&>div:first-child]:max-w-[520px] lg:[&>div:first-child]:max-w-[clamp(160px,calc(100svh-320px),520px)] [&_label]:mx-auto [&_label]:mt-6 [&_label]:w-full [&_label]:max-w-[440px] [&_label]:text-[20px] [&_label]:leading-[26px] [&_label]:text-ink [&_label_span]:w-auto"
          />
        </section>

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

            <div className="mt-6 flex flex-col gap-3">
              <button type="button" onClick={() => window.print()} className={`${nextPill} justify-center py-2.5`}>
                Print or save as PDF
              </button>
              <button type="button" onClick={downloadSvg} className={`${outlinePill} py-2.5`}>
                Download SVG
              </button>
            </div>

            <ol className="mt-8 space-y-5">
              {HOW.map(([step, how], i) => (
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

            <div className="mt-auto flex flex-wrap justify-between gap-x-6 gap-y-2 border-t-[length:var(--line)] border-dashed border-ink-soft/40 pt-4 lg:mt-8">
              <Link href={`/craft/${slug}`} className="transition-colors hover:text-dusk">
                ← Keep crafting
              </Link>
              <Link href="/templates" className="transition-colors hover:text-dusk">
                Fold something else
              </Link>
            </div>
          </div>
        </section>
      </main>
      <PrintSheet net={net} design={design} id="print-sheet" />
    </div>
  );
}
