"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { appGrid, appPage, foldViewer, nextPill, outlinePill, panel, scrollBody, scrollPanel, text, title } from "@/components/appStyles";
import { ButtonLink } from "@/components/Button";
import { DrawnArrow } from "@/components/DrawnArrow";
import { FaceArt } from "@/components/net/FaceArt";
import { FoldViewer } from "@/components/net/FoldViewer";
import { NetSvg } from "@/components/net/NetSvg";
import { PrintSheet } from "@/components/PrintSheet";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import { BLANK_FACE, PALETTE, PATTERNS, readImage, textOn, type FaceDesign, type PatternId } from "@/lib/design";
import type { Face } from "@/lib/net";
import { LINE } from "@/lib/line";
import { exampleDesign } from "@/lib/templates";
import { useProject } from "@/lib/useProject";
import { PageCloseUp } from "./PageCloseUp";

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
  const [zoomed, setZoomed] = useState(false);
  /** The element picked on the close-up page, if any. */
  const [active, setActive] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /** The folded preview has been turned once, so the drag hint can go. */
  const [turned, setTurned] = useState(false);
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
  const pickPage = (id: string) => {
    setSelected(id);
    setActive(null);
  };
  /** New text sits in the middle of the page, picked, with the page close up. */
  const addText = () => {
    if (!face) return;
    const el = textOn(face, "your text");
    update({ elements: [...current.elements, el] });
    setActive(el.id);
    setZoomed(true);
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

  const label = `${text} mb-2.5`;
  const hint = "mt-2.5 text-[18px] leading-[24px] text-ink-soft";

  return (
    <div className={appPage}>
      <SiteHeader tone="fold-blue">
        <Steps current={1} hrefs={["/templates", undefined, `/craft/${slug}/print`]} onStep={(i) => i === 2 && save()} />
      </SiteHeader>

      <main className={appGrid}>
        {/* Tools for the selected page */}
        <aside aria-label="Page tools" className={scrollPanel}>
          <div className={`p-5 ${text} lg:pb-5 lg:pr-4 lg:pt-2 ${scrollBody}`}>
            <p className="text-ink-soft">Decorating</p>
            <h1 className={title}>{face ? face.name : "Pick a page"}</h1>

            <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Pages">
              {net.faces.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={f.id === selected}
                  onClick={() => pickPage(f.id)}
                  className={`rounded-full border-[length:var(--line)] px-3 py-0.5 text-[18px] leading-[24px] transition-colors ${
                    f.id === selected ? "border-dusk bg-[#E7EDF3]" : "border-ink-soft/30 hover:border-dusk"
                  }`}
                >
                  {f.name}
                </button>
              ))}
            </div>

            {face && (
              <div className="mt-7 space-y-7">
                <fieldset>
                  <legend className={label}>Colour</legend>
                  <div className="flex flex-wrap gap-2">
                    {PALETTE.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        title={s.name}
                        aria-label={s.name}
                        aria-pressed={current.fill === s.hex}
                        onClick={() => update({ fill: s.hex })}
                        className={`size-[34px] rounded-full border-[length:var(--line)] outline-offset-2 transition-transform hover:scale-110 ${
                          current.fill === s.hex ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
                        } ${s.id === "paper" ? "border-ink-soft/30" : "border-transparent"}`}
                        style={{ background: s.hex }}
                      />
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className={label}>Pattern</legend>
                  <div className="grid grid-cols-3 gap-x-3 gap-y-4">
                    {PATTERNS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={current.pattern === p}
                        onClick={() => update({ pattern: p })}
                        className="group block text-center"
                      >
                        <svg
                          viewBox="0 0 40 40"
                          className={`block aspect-square w-full overflow-hidden rounded-[12px] border-[length:var(--line)] transition-[transform,border-color] duration-200 ease-out group-hover:-translate-y-0.5 ${
                            current.pattern === p ? "border-dusk" : "border-transparent"
                          }`}
                        >
                          <FaceArt face={SAMPLE_FACE} design={{ fill: current.fill, pattern: p, elements: [] }} clipId={`pat-${p}`} />
                        </svg>
                        <span className="mt-1.5 block">{PATTERN_LABEL[p]}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div>
                  <p className={label}>Photo</p>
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
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" className={outlinePill} onClick={() => fileInput.current?.click()} disabled={busy}>
                      {busy ? "Loading…" : current.image ? "Replace photo" : "Add photo"}
                    </button>
                    {current.image && (
                      <button type="button" className="text-ink-soft hover:text-dusk" onClick={() => update({ image: undefined })}>
                        Remove
                      </button>
                    )}
                  </div>
                  <p className={hint}>Turned automatically so it stands upright once folded.</p>
                </div>

                <div>
                  <p className={label}>Text</p>
                  <button type="button" className={outlinePill} onClick={addText}>
                    Add text
                  </button>
                  <p className={hint}>Double-click it on the page to write. Drag the corner to size it.</p>
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-1 border-t-[length:var(--line)] border-dashed border-ink-soft/40 pt-4">
                  <button type="button" onClick={applyToAll} className="hover:text-dusk">
                    Use on every page
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDesign(exampleDesign(slug));
                      flash("Back to the example design");
                    }}
                    className="hover:text-dusk"
                  >
                    Reset design
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* The working surface: the whole flat net, or one page close up. */}
        {zoomed && face ? (
          <PageCloseUp
            net={net}
            design={design}
            face={face}
            onSelect={pickPage}
            onChange={(next) => setDesign({ ...design, [face.id]: next })}
            active={active}
            onActive={setActive}
            onBack={() => {
              setZoomed(false);
              setActive(null);
            }}
          />
        ) : (
          <section aria-label="Flat net" className={`${panel} flex min-h-[420px] flex-col px-5 pb-5 pt-4 sm:px-6 lg:min-h-0`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className={title}>{net.name}</h2>
              <p className={`flex items-center gap-5 ${text}`}>
                <span className="flex items-center gap-2">
                  <svg width="24" height="4" aria-hidden>
                    <line x1="2" y1="2" x2="22" y2="2" stroke="#3A3836" strokeWidth={LINE} strokeLinecap="round" />
                  </svg>
                  cut
                </span>
                <span className="flex items-center gap-2">
                  <svg width="24" height="4" aria-hidden>
                    <line x1="2" y1="2" x2="22" y2="2" stroke="#6A83A3" strokeWidth={LINE} strokeDasharray="5 4" strokeLinecap="round" />
                  </svg>
                  fold
                </span>
              </p>
            </div>
            <div className="grid min-h-0 flex-1 place-items-center py-4">
              <NetSvg
                net={net}
                design={design}
                idPrefix="craft-net"
                selected={selected}
                onSelect={(id) => {
                  pickPage(id);
                  setZoomed(true);
                }}
                className="h-full max-h-[68vh] w-full"
              />
            </div>
            <p className={`text-center ${text}`}>Click a page of the net to decorate it.</p>
          </section>
        )}

        {/* Folded preview, and the way on to the last step underneath */}
        <div className="flex flex-col justify-between gap-5 lg:min-h-0">
          <aside aria-labelledby="folded-title" className={`${panel} px-5 pb-6 pt-4`}>
            <h2 id="folded-title" className={title}>
              Folded
            </h2>
            <div
              className="relative"
              onPointerDownCapture={(e) => {
                if ((e.target as Element).closest("svg")) setTurned(true);
              }}
            >
              <FoldViewer net={net} design={design} idPrefix="craft-3d" selected={selected} onSelect={pickPage} className={foldViewer} />
              {!turned && <TurnHint />}
            </div>
            {slug === "custom" && (
              <Link href="/templates/new" className={`mt-4 inline-block ${text} text-ink-soft hover:text-dusk`}>
                ← Change the net
              </Link>
            )}
          </aside>
          <div className={`flex items-center justify-end gap-5 ${text}`}>
            <button
              type="button"
              className="text-ink-soft transition-colors hover:text-dusk"
              onClick={() => flash(save() ? "Saved in this browser" : "Couldn't save: try smaller photos")}
            >
              Save
            </button>
            <button
              type="button"
              className={nextPill}
              onClick={() => {
                save();
                router.push(`/craft/${slug}/print`);
              }}
            >
              Save &amp; export
              <DrawnArrow />
            </button>
          </div>
        </div>
      </main>

      {(toast || !storageOk) && (
        <div
          role="status"
          className={`fixed bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-full bg-ink px-5 py-2 text-paper shadow-lg ${text}`}
        >
          {toast ?? "Photos are too big to keep in this browser. They'll be lost on reload."}
        </div>
      )}

      <PrintSheet net={net} design={design} />
    </div>
  );
}
