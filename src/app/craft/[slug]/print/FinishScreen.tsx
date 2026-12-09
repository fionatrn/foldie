"use client";

import { Button, ButtonLink } from "@/components/Button";
import { FoldViewer } from "@/components/net/FoldViewer";
import { PrintSheet, sheetInfo } from "@/components/PrintSheet";
import { StudioBar } from "@/components/StudioBar";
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

  return (
    <>
      <StudioBar step={2} stepHrefs={["/templates", `/craft/${slug}`]} />
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-8 px-6 pb-16 sm:px-10 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="sheet rounded-[6px] p-6">
          <FoldViewer net={net} design={design} idPrefix="finish-3d" spin className="mx-auto max-w-[520px]" />
        </section>

        <section>
          <h1 className="font-display text-5xl leading-tight">Ready to fold!</h1>
          <p className="mt-2 text-ink-soft">
            {net.name} · sheet {info.w} × {info.h} mm ·{" "}
            {info.fits ? `fits A4 ${info.landscape ? "landscape" : "portrait"}` : "larger than A4, it will be scaled down"}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => window.print()} className="px-7 py-2.5">
              Print or save as PDF
            </Button>
            <Button onClick={downloadSvg}>Download SVG</Button>
          </div>

          <ol className="mt-10 space-y-5">
            {HOW.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-dusk text-dusk">
                  {i + 1}
                </span>
                <div>
                  <p className="text-xl">{title}</p>
                  <p className="text-[16px] text-ink-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-dashed border-ink/20 pt-5 text-[16px]">
            <ButtonLink href={`/craft/${slug}`} variant="ghost" className="px-0">
              ← Keep crafting
            </ButtonLink>
            <ButtonLink href="/templates" variant="ghost" className="px-0">
              Fold something else
            </ButtonLink>
          </div>
        </section>
      </main>
      <PrintSheet net={net} design={design} id="print-sheet" />
    </>
  );
}
