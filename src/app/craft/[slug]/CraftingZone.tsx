"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { FaceArt } from "@/components/net/FaceArt";
import { FoldViewer } from "@/components/net/FoldViewer";
import { NetSvg } from "@/components/net/NetSvg";
import { PrintSheet } from "@/components/PrintSheet";
import { StudioBar } from "@/components/StudioBar";
import { BLANK_FACE, PALETTE, PATTERNS, readImage, type FaceDesign, type PatternId } from "@/lib/design";
import type { Face } from "@/lib/net";
import { exampleDesign } from "@/lib/templates";
import { useProject } from "@/lib/useProject";

const PATTERN_LABEL: Record<PatternId, string> = {
  none: "Plain",
  dots: "Dots",
  stars: "Stars",
  stripes: "Stripes",
  checks: "Checks",
  ribbon: "Ribbon",
  "ribbon-cross": "Bow",
};
const SAMPLE_FACE: Face = { id: "sample", name: "", points: [[0, 0], [40, 0], [40, 40], [0, 40]] };

export function CraftingZone({ slug }: { slug: string }) {
  const router = useRouter();
  const { net, design, setDesign, save, storageOk } = useProject(slug);
  const [selected, setSelected] = useState<string | null>(net?.faces[0]?.id ?? null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  if (!net) {
    return (
      <main className="grid flex-1 place-items-center p-10 text-center">
        <div>
          <p className="font-display text-4xl">No custom template yet</p>
          <p className="mt-3 text-ink-soft">Draw your own net first, then come back to decorate it.</p>
          <ButtonLink href="/templates/new" variant="primary" className="mt-6">
            Create your own template
          </ButtonLink>
        </div>
      </main>
    );
  }

  const face = net.faces.find((f) => f.id === selected) ?? null;
  const current: FaceDesign = (selected && design[selected]) || BLANK_FACE;

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };
  const update = (patch: Partial<FaceDesign>) => {
    if (!selected) return;
    setDesign({ ...design, [selected]: { ...current, ...patch } });
  };
  const applyToAll = () => {
    const next = { ...design };
    for (const f of net.faces) next[f.id] = { ...(next[f.id] ?? BLANK_FACE), fill: current.fill, pattern: current.pattern };
    setDesign(next);
    flash("Colour and pattern copied to every page");
  };
  const onFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      update({ image: await readImage(file) });
    } catch {
      flash("That image couldn't be read");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <StudioBar
        step={1}
        stepHrefs={["/templates", undefined, `/craft/${slug}/print`]}
        onStep={(i) => i === 2 && save()}
        actions={
          <>
            <Button variant="ghost" onClick={() => flash(save() ? "Saved in this browser" : "Couldn't save: try smaller photos")}>
              Save
            </Button>
            <Button onClick={() => window.print()}>Print</Button>
            <Button
              variant="primary"
              onClick={() => {
                save();
                router.push(`/craft/${slug}/print`);
              }}
            >
              Finish <span aria-hidden>→</span>
            </Button>
          </>
        }
      />

      <main className="grid flex-1 gap-5 px-4 pb-8 sm:px-10 lg:grid-cols-[300px_minmax(0,1fr)_340px]">
        {/* Tools for the selected page */}
        <aside className="sheet order-2 rounded-[6px] p-5 lg:order-1">
          <p className="text-[15px] text-ink-soft">Decorating</p>
          <h1 className="font-display text-3xl leading-tight">{face ? face.name : "Pick a page"}</h1>

          <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Pages">
            {net.faces.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={f.id === selected}
                onClick={() => setSelected(f.id)}
                className={`rounded-full border px-2.5 py-0.5 text-[14px] transition-colors ${
                  f.id === selected ? "border-dusk bg-mist" : "border-ink/15 text-ink-soft hover:border-dusk"
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>

          {face && (
            <div className="mt-6 space-y-6">
              <fieldset>
                <legend className="mb-2 text-[15px] text-ink-soft">Colour</legend>
                <div className="flex flex-wrap gap-2">
                  {PALETTE.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      title={s.name}
                      aria-label={s.name}
                      aria-pressed={current.fill === s.hex}
                      onClick={() => update({ fill: s.hex })}
                      className={`h-9 w-9 rounded-full border transition-transform hover:scale-110 ${
                        current.fill === s.hex ? "ring-2 ring-dusk ring-offset-2" : ""
                      } ${s.id === "paper" ? "border-ink/30" : "border-ink/10"}`}
                      style={{ background: s.hex }}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-[15px] text-ink-soft">Pattern</legend>
                <div className="grid grid-cols-4 gap-2">
                  {PATTERNS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={current.pattern === p}
                      onClick={() => update({ pattern: p })}
                      className={`flex flex-col items-center gap-1 rounded-[4px] p-1 text-[12px] ${
                        current.pattern === p ? "bg-mist-soft text-ink" : "text-ink-soft hover:text-dusk"
                      }`}
                    >
                      <svg viewBox="0 0 40 40" className="h-10 w-10 rounded-[3px] border border-ink/15">
                        <FaceArt face={SAMPLE_FACE} design={{ fill: current.fill, pattern: p }} clipId={`pat-${p}`} />
                      </svg>
                      {PATTERN_LABEL[p]}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div>
                <p className="mb-2 text-[15px] text-ink-soft">Photo</p>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    onFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => fileInput.current?.click()} disabled={busy}>
                    {busy ? "Loading…" : current.image ? "Replace photo" : "Add photo"}
                  </Button>
                  {current.image && (
                    <Button variant="ghost" onClick={() => update({ image: undefined })}>
                      Remove
                    </Button>
                  )}
                </div>
                <p className="mt-2 text-[13px] text-ink-soft">Turned automatically so it stands upright once folded.</p>
              </div>

              <label className="block">
                <span className="mb-2 block text-[15px] text-ink-soft">Text</span>
                <textarea
                  value={current.text ?? ""}
                  onChange={(e) => update({ text: e.target.value || undefined })}
                  rows={2}
                  placeholder="a little message"
                  className="w-full resize-none rounded-[4px] border border-ink/20 bg-paper px-3 py-2 text-[17px] outline-none focus:border-dusk"
                />
              </label>

              <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-dashed border-ink/20 pt-4 text-[15px]">
                <button type="button" onClick={applyToAll} className="text-ink-soft hover:text-dusk">
                  Use on every page
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDesign(exampleDesign(slug));
                    flash("Back to the example design");
                  }}
                  className="text-ink-soft hover:text-dusk"
                >
                  Reset design
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Flat net: the main working surface */}
        <section className="sheet order-1 flex min-h-[420px] flex-col rounded-[6px] p-5 lg:order-2" aria-label="Flat net">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-2xl">{net.name}</p>
            <p className="flex items-center gap-4 text-[14px] text-ink-soft">
              <span className="flex items-center gap-1.5">
                <svg width="22" height="4" aria-hidden><line x1="1" y1="2" x2="21" y2="2" stroke="#3A3836" strokeWidth="1.5" /></svg>
                cut
              </span>
              <span className="flex items-center gap-1.5">
                <svg width="22" height="4" aria-hidden><line x1="1" y1="2" x2="21" y2="2" stroke="#6A83A3" strokeWidth="1.5" strokeDasharray="4 3" /></svg>
                fold
              </span>
            </p>
          </div>
          <div className="grid flex-1 place-items-center py-4">
            <NetSvg
              net={net}
              design={design}
              idPrefix="craft-net"
              selected={selected}
              onSelect={setSelected}
              className="max-h-[68vh] w-full"
            />
          </div>
          <p className="text-center text-[14px] text-ink-soft">Click a page of the net to decorate it.</p>
        </section>

        {/* Folded preview */}
        <aside className="sheet order-3 self-start rounded-[6px] p-5">
          <p className="font-display text-2xl">Folded</p>
          <p className="text-[14px] text-ink-soft">Drag to turn it around.</p>
          <FoldViewer
            net={net}
            design={design}
            idPrefix="craft-3d"
            selected={selected}
            onSelect={setSelected}
            className="mt-2"
          />
          {slug === "custom" && (
            <Link href="/templates/new" className="mt-4 inline-block text-[15px] text-ink-soft hover:text-dusk">
              ← Change the net
            </Link>
          )}
        </aside>
      </main>

      {(toast || !storageOk) && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-full bg-ink px-5 py-2 text-[15px] text-paper shadow-lg"
        >
          {toast ?? "Photos are too big to keep in this browser. They'll be lost on reload."}
        </div>
      )}

      <PrintSheet net={net} design={design} />
    </>
  );
}
