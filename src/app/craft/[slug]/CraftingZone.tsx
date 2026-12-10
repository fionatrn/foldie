"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { appPage, nextPill, outlinePill, panel, scrollBody, text, title } from "@/components/appStyles";
import { ButtonLink } from "@/components/Button";
import { DrawnArrow } from "@/components/DrawnArrow";
import { FaceArt } from "@/components/net/FaceArt";
import { PrintSheet } from "@/components/PrintSheet";
import { ScrollRow } from "@/components/ScrollRow";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import {
  BLANK_FACE,
  DEFAULT_FONT,
  FONTS,
  fontOf,
  loadColours,
  PALETTE,
  PATTERNS,
  readImage,
  saveColours,
  swatchFor,
  textOn,
  type FaceDesign,
  type FontId,
  type PatternId,
  type Swatch,
  type TextElement,
} from "@/lib/design";
import { pasteText } from "@/lib/elements";
import type { Face } from "@/lib/net";
import { LINE } from "@/lib/line";
import { exampleDesign } from "@/lib/templates";
import { useProject } from "@/lib/useProject";
import { ColourPicker } from "./ColourPicker";
import { FoldStage } from "./FoldStage";
import { Workspace, type Room, type WorkspaceHandle } from "./Workspace";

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
/** What the cards cover of the stage on large screens (px): the tool card left, the bottom bar below, a margin right. */
const ROOM: Room = { left: 512, top: 70, right: 88, bottom: 104 };
/** Saved colours kept at most; the oldest go first. */
const MAX_COLOURS = 12;

/** The tools in the rail, in order. More join here as the crafting grows. */
const TOOLS = [
  {
    id: "colour",
    name: "Colour",
    icon: <path d="M11 3.5S5.5 9.6 5.5 13.2a5.5 5.5 0 0 0 11 0C16.5 9.6 11 3.5 11 3.5z" />,
  },
  {
    id: "pattern",
    name: "Pattern",
    icon: (
      <>
        <rect x="3.5" y="3.5" width="15" height="15" rx="3" />
        <circle cx="8" cy="8" r="0.9" fill="currentColor" />
        <circle cx="14" cy="8" r="0.9" fill="currentColor" />
        <circle cx="11" cy="11" r="0.9" fill="currentColor" />
        <circle cx="8" cy="14" r="0.9" fill="currentColor" />
        <circle cx="14" cy="14" r="0.9" fill="currentColor" />
      </>
    ),
  },
  {
    id: "photo",
    name: "Photo",
    icon: (
      <>
        <rect x="3" y="4.5" width="16" height="13" rx="2.5" />
        <circle cx="8" cy="9" r="1.6" />
        <path d="M3.5 16l4.5-4 3.5 3 2.5-2 4.5 3.8" />
      </>
    ),
  },
  { id: "text", name: "Text", icon: <path d="M5 6V4.5h12V6M11 4.5v13M8.5 17.5h5" /> },
] as const;
type ToolId = (typeof TOOLS)[number]["id"];

function Plus() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth={LINE} strokeLinecap="round" />
    </svg>
  );
}

/** A round colour button, ringed when it is the one in use. */
function SwatchButton({ swatch, on, onPick, name = swatch.name }: { swatch: Swatch; on: boolean; onPick: () => void; name?: string }) {
  return (
    <button
      type="button"
      title={name}
      aria-label={name}
      aria-pressed={on}
      onClick={onPick}
      className={`size-[34px] rounded-full border-[length:var(--line)] outline-offset-2 transition-transform hover:scale-110 ${
        on ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
      } ${swatch.id === "paper" ? "border-ink-soft/30" : "border-transparent"}`}
      style={{ background: swatch.hex }}
    />
  );
}

/** A section of a tool card, named by a small caption. */
function Section({ name, children }: { name: string; children: ReactNode }) {
  return (
    <fieldset className="relative min-w-0">
      <legend className="mb-2 text-[16px] leading-[20px] text-ink-soft">{name}</legend>
      {children}
    </fieldset>
  );
}

export function CraftingZone({ slug }: { slug: string }) {
  const router = useRouter();
  const { net, design, setDesign, save, storageOk } = useProject(slug);
  const [selected, setSelected] = useState<string | null>(net?.faces[0]?.id ?? null);
  const workspace = useRef<WorkspaceHandle>(null);
  /** The element picked on the close-up page, if any. */
  const [active, setActive] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /** The folded shape has been turned once, so the drag hint can go. */
  const [turned, setTurned] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  /** Colours the user mixed, kept in this browser. */
  const [colours, setColours] = useState<string[]>(() => loadColours());
  const [mixing, setMixing] = useState(false);
  const mixButton = useRef<HTMLButtonElement>(null);
  /** Photos added this visit, newest first; ones already on pages join them below. */
  const [uploads, setUploads] = useState<string[]>([]);
  const closeMixer = useCallback(() => {
    setMixing(false);
    mixButton.current?.focus();
  }, []);
  /** The font and ink new text starts in: the ones picked last (no ink: one that reads on the page). */
  const [textFont, setTextFont] = useState<FontId>(DEFAULT_FONT);
  const [textInk, setTextInk] = useState<string | undefined>(undefined);
  /** The text last copied or cut here, kept whole (font, size, turn, colour). */
  const copied = useRef<TextElement | null>(null);
  /** The tool whose card is open. */
  const [tool, setTool] = useState<ToolId>("colour");
  /** How far the shape is folded: 0 is the flat net you work on, 1 the finished shape. */
  const [progress, setProgress] = useState(1);
  const foldGlide = useRef<number | null>(null);
  /** Where the visible view puts its zoom and turn buttons. */
  const [controls, setControls] = useState<HTMLDivElement | null>(null);
  const flat = progress === 0;

  const foldTo = (to: number) => {
    if (foldGlide.current !== null) cancelAnimationFrame(foldGlide.current);
    foldGlide.current = null;
    const from = progress;
    const still = typeof requestAnimationFrame === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (still || from === to) return setProgress(to);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 600);
      const k = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      setProgress(t >= 1 ? to : from + (to - from) * k);
      foldGlide.current = t >= 1 ? null : requestAnimationFrame(step);
    };
    foldGlide.current = requestAnimationFrame(step);
  };

  // Ctrl/⌘ + C, X and V copy, cut and paste the picked text, onto this page or another one.
  // Text copied from elsewhere pastes as a new text. While typing, the keys do what they always do.
  useEffect(() => {
    if (!net) return;
    const pageId = selected;
    const face = net.faces.find((f) => f.id === pageId);
    const onPage = (pageId && design[pageId]) || BLANK_FACE;
    const picked = onPage.elements.find((e) => e.id === active);
    const typing = () => {
      const a = document.activeElement;
      return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || (a instanceof HTMLElement && a.isContentEditable);
    };
    const onCopy = (e: ClipboardEvent) => {
      if (!picked || !pageId || typing() || window.getSelection()?.toString()) return;
      e.preventDefault();
      e.clipboardData?.setData("text/plain", picked.text);
      copied.current = picked;
      if (e.type !== "cut") return;
      setDesign({ ...design, [pageId]: { ...onPage, elements: onPage.elements.filter((x) => x !== picked) } });
      setActive(null);
    };
    const onPaste = (e: ClipboardEvent) => {
      if (!face || typing()) return;
      const text = (e.clipboardData?.getData("text/plain") ?? "").trim();
      const mine = copied.current && (!text || text === copied.current.text.trim()) ? copied.current : null;
      const from = mine ?? (text ? textOn(face, text.slice(0, 200), undefined, textFont) : null);
      if (!from) return;
      e.preventDefault();
      const el = pasteText(from, face, onPage.elements);
      setDesign({ ...design, [face.id]: { ...onPage, elements: [...onPage.elements, el] } });
      setActive(el.id);
    };
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onPaste);
    };
  }, [net, design, selected, active, textFont, setDesign]);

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
  const activeText = current.elements.find((e) => e.id === active) ?? null;
  const shownFont = activeText ? fontOf(activeText).id : textFont;
  const shownInk = activeText ? activeText.color : textInk;

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };
  const update = (patch: Partial<FaceDesign>) => {
    if (!selected) return;
    setDesign({ ...design, [selected]: { ...current, ...patch } });
  };
  const pickPage = (id: string | null) => {
    setSelected(id);
    setActive(null);
  };
  /** New text sits in the middle of the page, picked, with the net laid flat and the page close up. */
  const addText = () => {
    if (!face) return;
    const el = { ...textOn(face, "your text", undefined, textFont), ...(textInk ? { color: textInk } : {}) };
    update({ elements: [...current.elements, el] });
    setActive(el.id);
    foldTo(0);
    workspace.current?.zoomToPage(face.id);
  };
  /** Changes the picked text, if any. */
  const updateText = (patch: Partial<TextElement>) => {
    if (activeText) update({ elements: current.elements.map((e) => (e.id === activeText.id ? { ...e, ...patch } : e)) });
  };
  /** Sets the picked text in `font`, and new text after it. */
  const pickFont = (font: FontId) => {
    setTextFont(font);
    updateText({ font });
  };
  /** Inks the picked text in `hex` (none: one that reads on the page), and new text after it. */
  const pickInk = (hex: string | undefined) => {
    setTextInk(hex);
    updateText({ color: hex });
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
      const image = await readImage(file);
      setUploads((u) => [image, ...u.filter((x) => x !== image)]);
      update({ image });
    } catch {
      flash("That image couldn't be read");
    } finally {
      setBusy(false);
    }
  };

  const saveColour = (hex: string) => {
    const next = [hex, ...colours.filter((c) => c !== hex)].slice(0, MAX_COLOURS);
    setColours(next);
    saveColours(next);
    update({ fill: hex });
    closeMixer();
  };
  const swatches = [
    ...colours.filter((c) => !PALETTE.some((p) => p.hex === c)).map((c) => swatchFor(c)),
    ...PALETTE,
  ];
  const photos = [...new Set([...uploads, ...net.faces.map((f) => design[f.id]?.image).filter((x): x is string => !!x)])];

  const quietLink = "text-ink-soft transition-colors hover:text-dusk";
  const useEverywhere = (
    <button type="button" onClick={applyToAll} className={quietLink}>
      Use on every page
    </button>
  );
  const floating = `${panel} pointer-events-auto`;

  return (
    <div className={appPage}>
      <SiteHeader tone="fold-blue">
        <Steps current={1} hrefs={["/templates", undefined, `/craft/${slug}/print`]} onStep={(i) => i === 2 && save()} />
      </SiteHeader>

      <main className="relative flex w-full flex-1 flex-col gap-4 px-6 pb-6 pt-2 sm:px-16 sm:pb-[38px] lg:block lg:min-h-0 lg:p-0">
        {/* The stage: the piece stands free on the paper; only the tools around it are cards. */}
        <section aria-labelledby="net-title" className="relative h-[68svh] min-h-[460px] max-lg:order-1 lg:absolute lg:inset-0 lg:h-auto lg:min-h-0">
          {/* The flat net to work on, and the shape folding up from it: one shows at a time. */}
          <Workspace
            ref={workspace}
            net={net}
            design={design}
            selected={selected}
            onSelect={pickPage}
            onChange={(next) => selected && setDesign({ ...design, [selected]: next })}
            active={active}
            onActive={setActive}
            room={ROOM}
            controls={flat ? controls : null}
            className={`absolute inset-0 transition-opacity duration-300 ${flat ? "" : "pointer-events-none invisible opacity-0"}`}
          />
          <FoldStage
            net={net}
            design={design}
            progress={progress}
            selected={selected}
            onSelect={pickPage}
            onTurned={() => setTurned(true)}
            controls={flat ? null : controls}
            className={`absolute inset-0 transition-opacity duration-300 lg:bottom-[104px] lg:left-[512px] lg:right-[88px] lg:top-0 ${
              flat ? "pointer-events-none invisible opacity-0" : ""
            }`}
          />
          {!flat && !turned && <TurnHint className="right-[20%] top-[14%] text-dusk lg:right-[calc(88px+12%)]" />}

          {/* What this is, over the piece; the cut and fold lines when the net lies flat. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-1 text-center lg:left-[512px] lg:right-[88px]">
            <h2 id="net-title" className={title}>
              {net.name}
            </h2>
            {flat && (
              <p className={`flex items-center gap-5 text-ink-soft ${text}`}>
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
            )}
            {slug === "custom" && (
              <Link href="/templates/new" className={`pointer-events-auto ${text} ${quietLink}`}>
                ← Change the net
              </Link>
            )}
          </div>
        </section>

        {/* Tools for the selected page, in one card on the left: the rail of tools, a dashed line, the picked tool. */}
        <aside
          aria-label="Page tools"
          className={`${floating} flex flex-col overflow-hidden max-lg:order-2 lg:absolute lg:bottom-[38px] lg:left-16 lg:top-[22px] lg:w-[420px] lg:flex-row`}
        >
            <nav
              aria-label="Tools"
              className="flex shrink-0 gap-1 p-1.5 lg:flex-col"
            >
              {TOOLS.map((t) => {
                const on = !!face && tool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={on}
                    disabled={!face}
                    onClick={() => setTool(t.id)}
                    className={`flex w-[62px] flex-col items-center gap-1 rounded-[12px] py-2 text-[15px] leading-none transition-colors disabled:pointer-events-none disabled:opacity-35 ${
                      on ? "bg-dusk text-white" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
                    }`}
                  >
                    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      {t.icon}
                    </svg>
                    {t.name}
                  </button>
                );
              })}
            </nav>
            {/* The dashed line the app draws its other divisions with: across on small screens, down the card on large ones. */}
            <span
              aria-hidden
              className="mx-3 shrink-0 border-t-[length:var(--line)] border-dashed border-ink-soft/40 lg:mx-0 lg:my-4 lg:border-l-[length:var(--line)] lg:border-t-0"
            />

            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden py-3 pr-1">
              <div className={`px-5 pb-2 pt-1 ${text} ${scrollBody}`}>
                <h1 className={`${title} ${face ? "" : "text-ink-soft"}`}>{face ? face.name : "No page selected"}</h1>

                {face && tool === "colour" && (
                  <div className="mt-4 space-y-4">
                    <Section name="Colour">
                      <ScrollRow label="Colours">
                        <button
                          ref={mixButton}
                          type="button"
                          aria-label="Mix your own colour"
                          title="Mix your own colour"
                          aria-haspopup="dialog"
                          aria-expanded={mixing}
                          onClick={() => setMixing((m) => !m)}
                          className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-dashed text-ink-soft transition-[scale,border-color,color] hover:scale-110 ${
                            mixing ? "border-dusk text-dusk" : "border-ink-soft/45"
                          }`}
                        >
                          <Plus />
                        </button>
                        {swatches.map((s) => (
                          <SwatchButton key={s.id} swatch={s} on={current.fill.toLowerCase() === s.hex.toLowerCase()} onPick={() => update({ fill: s.hex })} />
                        ))}
                      </ScrollRow>
                      {mixing && <ColourPicker start={current.fill} trigger={mixButton} onSave={saveColour} onClose={closeMixer} />}
                    </Section>
                    {useEverywhere}
                  </div>
                )}

                {face && tool === "pattern" && (
                  <div className="mt-4 space-y-4">
                    <Section name="Pattern">
                      <ScrollRow label="Patterns" arrowTop="48px">
                        {PATTERNS.map((p) => (
                          <button
                            key={p}
                            type="button"
                            aria-pressed={current.pattern === p}
                            onClick={() => update({ pattern: p })}
                            className="group block w-[76px] text-center"
                          >
                            <svg
                              viewBox="0 0 40 40"
                              className={`block aspect-square w-full overflow-hidden rounded-[12px] border-[length:var(--line)] transition-[scale,border-color] group-hover:scale-110 ${
                                current.pattern === p ? "border-dusk" : "border-transparent"
                              }`}
                            >
                              <FaceArt face={SAMPLE_FACE} design={{ fill: current.fill, pattern: p, elements: [] }} clipId={`pat-${p}`} />
                            </svg>
                            <span className="mt-1.5 block">{PATTERN_LABEL[p]}</span>
                          </button>
                        ))}
                      </ScrollRow>
                    </Section>
                    {useEverywhere}
                  </div>
                )}

                {face && tool === "photo" && (
                  <div className="mt-4">
                    <Section name="Photo">
                      <input
                        ref={fileInput}
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        tabIndex={-1}
                        aria-hidden
                        onChange={(e) => {
                          onFile(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                      <ScrollRow label="Photos">
                        <button
                          type="button"
                          onClick={() => fileInput.current?.click()}
                          disabled={busy}
                          className="grid size-[76px] place-items-center content-center gap-1 rounded-[12px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-[#FFFCFA] text-[16px] leading-[20px] text-ink-soft transition-transform hover:scale-110 disabled:opacity-50"
                        >
                          <Plus />
                          {busy ? "Loading…" : "Add photo"}
                        </button>
                        {photos.map((src, i) => {
                          const on = current.image === src;
                          return (
                            <button
                              key={src}
                              type="button"
                              aria-label={`Photo ${i + 1}`}
                              aria-pressed={on}
                              title={on ? "Take it off this page" : "Put it on this page"}
                              onClick={() => update({ image: on ? undefined : src })}
                              className={`size-[76px] overflow-hidden rounded-[12px] border-[length:var(--line)] transition-[scale,border-color] hover:scale-110 ${
                                on ? "border-dusk" : "border-transparent"
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element -- a local data: URL */}
                              <img alt="" src={src} className="size-full object-cover" />
                            </button>
                          );
                        })}
                      </ScrollRow>
                    </Section>
                  </div>
                )}

                {face && tool === "text" && (
                  <div className="mt-4 space-y-5">
                    <button type="button" className={outlinePill} onClick={addText}>
                      <Plus />
                      Add text
                    </button>
                    <Section name="Font">
                      <ScrollRow label="Fonts" arrowTop="38px">
                        {FONTS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            aria-pressed={shownFont === f.id}
                            title={activeText ? `Set the picked text in ${f.name}` : `New text in ${f.name}`}
                            onClick={() => pickFont(f.id)}
                            className="group block w-[76px] text-center"
                          >
                            <span
                              aria-hidden
                              className={`grid h-[56px] place-items-center rounded-[12px] border-[length:var(--line)] bg-[#FFFCFA] text-[26px] leading-none transition-[scale,border-color] group-hover:scale-110 ${
                                shownFont === f.id ? "border-dusk" : "border-ink-soft/25"
                              }`}
                              style={{ fontFamily: f.family }}
                            >
                              Aa
                            </span>
                            <span className="mt-1.5 block">{f.name}</span>
                          </button>
                        ))}
                      </ScrollRow>
                    </Section>
                    <Section name="Ink">
                      <ScrollRow label="Text colours">
                        <button
                          type="button"
                          aria-label="Ink that suits the page"
                          title="Ink that suits the page"
                          aria-pressed={!shownInk}
                          onClick={() => pickInk(undefined)}
                          className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-ink-soft/30 bg-[linear-gradient(135deg,#FFFFFF_50%,#3A3836_50%)] outline-offset-2 transition-transform hover:scale-110 ${
                            !shownInk ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
                          }`}
                        />
                        {swatches.map((s) => (
                          <SwatchButton
                            key={s.id}
                            swatch={s}
                            name={`${s.name} ink`}
                            on={shownInk?.toLowerCase() === s.hex.toLowerCase()}
                            onPick={() => pickInk(s.hex)}
                          />
                        ))}
                      </ScrollRow>
                    </Section>
                  </div>
                )}

              </div>
              {face && (
                <div className={`mx-5 mt-auto border-t-[length:var(--line)] border-dashed border-ink-soft/40 pt-3 ${text}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setDesign(exampleDesign(slug));
                        flash("Back to the example design");
                      }}
                      className={quietLink}
                    >
                      Reset design
                    </button>
                </div>
              )}
            </div>
        </aside>

        {/* Along the bottom, between the cards: flat to folded, and the view's zoom and turn. */}
        <div className="pointer-events-none flex justify-center max-lg:order-1 lg:absolute lg:bottom-[38px] lg:left-[512px] lg:right-[344px]">
            <div className={`${floating} flex flex-wrap items-center justify-center gap-2 rounded-full px-3 py-1.5`}>
              <div className={`flex items-center gap-3 px-1 ${text}`}>
                <button type="button" onClick={() => foldTo(0)} className={`transition-colors hover:text-dusk ${flat ? "text-dusk" : "text-ink-soft"}`}>
                  flat
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={progress}
                  onChange={(e) => {
                    if (foldGlide.current !== null) cancelAnimationFrame(foldGlide.current);
                    foldGlide.current = null;
                    setProgress(Number(e.target.value));
                  }}
                  className="foldie-range w-[clamp(120px,16vw,220px)]"
                  aria-label="Fold progress"
                />
                <button type="button" onClick={() => foldTo(1)} className={`transition-colors hover:text-dusk ${progress === 1 ? "text-dusk" : "text-ink-soft"}`}>
                  folded
                </button>
              </div>
              <span aria-hidden className="h-6 w-px bg-ink-soft/25" />
              <div ref={setControls} role="toolbar" aria-label="View" className="flex items-center gap-0.5" />
            </div>
        </div>

        {/* The way on, bottom right. */}
        <div className={`flex items-center justify-end gap-5 max-lg:order-3 lg:absolute lg:bottom-[38px] lg:right-16 ${text}`}>
              <button
                type="button"
                className="text-ink-soft transition-colors hover:text-dusk"
                onClick={() => flash(save() ? "Saved in this browser" : "Couldn't save: try smaller photos")}
              >
                Save
              </button>
              <button
                type="button"
                className={`${nextPill} whitespace-nowrap`}
                onClick={() => {
                  save();
                  router.push(`/craft/${slug}/print`);
                }}
              >
                Save &amp; export
                <DrawnArrow />
              </button>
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
