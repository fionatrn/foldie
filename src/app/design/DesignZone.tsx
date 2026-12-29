"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type DragEvent } from "react";
import { deleteHover, appPage, backPill, nextPill, outlinePill, panel, scrollBody, text, title } from "@/components/appStyles";
import { ButtonLink } from "@/components/Button";
import { DrawnArrow } from "@/components/DrawnArrow";
import { CubeIcon } from "@/components/CubeIcon";
import { EraserIcon } from "@/components/EraserIcon";
import { SaveIcon } from "@/components/SaveIcon";
import { FaceArt, LabelArt, ShapeArt, StickerArt } from "@/components/net/FaceArt";
import { PrintSheet } from "@/components/PrintSheet";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { Warning } from "@/components/Warning";
import {
  BLANK_FACE,
  blankDesign,
  hasWords,
  loadColours,
  MAX_COLOURS,
  PALETTE,
  freshPattern,
  patternColours,
  OFFERED_PATTERNS,
  type OfferedPattern,
  PHOTO_ID,
  readImage,
  labelOn,
  laidTo,
  saveColours,
  shapeOn,
  stickerOn,
  swatchFor,
  textOn,
  type FaceDesign,
  type FaceElement,
  type PatternId,
  type PhotoPlace,
  type ElementStyle,
  type TextLook,
} from "@/lib/design";
import { coveringPhoto, labelText, layerIds, mirrored, newPhotoPlace, nextPhoto, photoElement, photoOnto, photosOn, restackPage, takesFirstPhoto, uncutPhoto, withCopy, withoutImage, withoutPhoto } from "@/lib/elements";
import { photoShape, readPhotoShape } from "@/lib/photoShape";
import { editSaved, savedId } from "@/lib/finish";
import { roomAround, sameRoom, type Room } from "@/lib/room";
import { artFrame, type Face } from "@/lib/net";
import { nudgeOf } from "@/lib/nudge";
import { iconStroke } from "@/lib/line";
import { LABELS, type LabelId } from "@/lib/labels";
import { SHAPES, type ShapeId } from "@/lib/shapes";
import { acrossPage, STICKERS, type StickerId } from "@/lib/stickers";
import { useDesign, type DesignAt } from "@/lib/useDesign";
import { defaultName } from "@/lib/designs";
import { NAME_MAX } from "@/lib/templates";
import { ColourRow } from "./ColourRow";
import { FoldStage } from "./FoldStage";
import { PickName } from "./PickName";
import { PicturePaste } from "./PicturePaste";
import { StartOverDialog } from "./StartOverDialog";
import { TextBar } from "./TextBar";
import { useDoubleClick } from "./useDoubleClick";
import { Workspace, type WorkspaceHandle } from "./Workspace";
import { cssBox } from "@/lib/zoom";

const PATTERN_LABEL: Record<OfferedPattern, string> = {
  none: "Plain",
  dots: "Polka dot",
  stars: "Sparkles",
  stripes: "Stripes",
  checks: "Checks",
  "ribbon-cross": "Cross",
  leaves: "Leaves",
  hearts: "Hearts",
  awning: "Awning",
  lattice: "Lattice",
  fawn: "Fawn",
  zebra: "Zebra",
  tiger: "Tiger",
  arcs: "Arcs",
  leopard: "Leopard",
  "little-stars": "Stars",
  bands: "Bands",
  piped: "Piped",
  fade: "Fade",
};
const SAMPLE_FACE: Face = { id: "sample", name: "", points: [[0, 0], [40, 0], [40, 40], [0, 40]] };
/** What the stage keeps free at its edges (px) with no card over it; the top keeps space for the text bar. */
const EDGE: Room = { left: 24, top: 70, right: 24, bottom: 24 };
/** Space (px) between a card and the page fitted beside it. */
const CARD_GAP = 28;
/** Saved colours kept at most; the oldest go first. */

/**
 * The tools in the rail, in order. More join here as the designing grows. Drawn by hand like the
 * blank net of "Create your own": soft corners, a little wobble, round ends; on a 32 grid,
 * shown RAIL_ICON px across.
 */
/** How large the rail's icons show, in px; their line stays ICON_LINE at this size. */
const RAIL_ICON = 32;
const TOOLS = [
  {
    id: "background",
    name: "Background",
    icon: (
      <>
        <path d="M7.4 5.5C11.8 5.3 16.5 5.8 24.5 5.4C25.8 5.4 26.5 6 26.5 7.3C26.3 12.2 26.7 17.6 26.4 24.6C26.4 25.9 25.8 26.5 24.5 26.5C19.4 26.3 14.2 26.7 7.5 26.5C6.2 26.5 5.5 25.9 5.6 24.6C5.8 18.9 5.3 13.4 5.5 7.4C5.5 6.1 6.1 5.5 7.4 5.5Z" />
        <path d="M11 11.1L11.1 11.2M20.9 11L21 11.1M16 16L16.1 16.1M11.1 20.9L11.2 21M21 21L21.1 21.1" strokeWidth={iconStroke(RAIL_ICON, 32) * 1.45} />
      </>
    ),
  },
  {
    id: "photo",
    name: "Photo",
    icon: (
      <>
        <path d="M7.4 5.5C11.8 5.3 16.5 5.8 24.5 5.4C25.8 5.4 26.5 6 26.5 7.3C26.3 12.2 26.7 17.6 26.4 24.6C26.4 25.9 25.8 26.5 24.5 26.5C19.4 26.3 14.2 26.7 7.5 26.5C6.2 26.5 5.5 25.9 5.6 24.6C5.8 18.9 5.3 13.4 5.5 7.4C5.5 6.1 6.1 5.5 7.4 5.5Z" />
        <path d="M13.7 11.9C13.8 10.7 12.8 9.9 11.8 10C10.7 10.1 10 11 10.1 12C10.2 13 11.1 13.7 12.1 13.6C13 13.5 13.7 12.8 13.7 11.9Z" />
        <path d="M5.8 21.9C9 19.3 11.2 17.4 13.7 17.7C15.8 18 16.8 20 18.6 19.9C20.7 19.7 22.2 16.1 24.2 16.2C25.2 16.3 25.9 17 26.4 17.7" />
      </>
    ),
  },
  {
    id: "text",
    name: "Text",
    icon: (
      <>
        <path d="M7.5 10.9C7.6 9.9 7.4 8.9 7.6 7.9C12.9 7.6 19 8.1 24.6 7.7C24.8 8.8 24.6 9.8 24.7 10.8" />
        <path d="M16.1 8C15.9 13.9 16.3 19.8 16.1 25.3M12.4 25.6C14.9 25.4 17.4 25.7 19.9 25.5" />
      </>
    ),
  },
  {
    id: "shapes",
    name: "Shapes",
    icon: (
      <>
        {/* A square with a circle over its corner */}
        <path d="M6.8 13.6C9.6 13.5 12.6 13.8 16.9 13.5C17.8 13.5 18.3 13.9 18.3 14.8C18.2 17.8 18.4 21 18.2 25.1C18.2 26 17.8 26.4 16.9 26.4C13.7 26.3 10.4 26.5 6.9 26.4C6 26.4 5.6 26 5.6 25.1C5.8 21.7 5.5 18.4 5.6 14.9C5.6 14 6 13.6 6.8 13.6Z" />
        <path d="M18.3 18.5C22.6 18.4 26.4 15.6 26.4 11.6C26.5 7.6 23.4 5.5 19.9 5.5C16.2 5.6 13.4 8.3 13.5 12.1C13.5 12.6 13.5 13.1 13.6 13.5" />
      </>
    ),
  },
  {
    id: "stickers",
    name: "Stickers",
    icon: (
      <>
        {/* A sticker peeling at one corner */}
        <path d="M18.6 26.4C14.9 26.5 11.2 26.3 7.5 26.5C6.2 26.5 5.5 25.9 5.6 24.6C5.8 18.9 5.3 13.4 5.5 7.4C5.5 6.1 6.1 5.5 7.4 5.5C11.8 5.3 16.5 5.8 24.5 5.4C25.8 5.4 26.5 6 26.5 7.3C26.4 11.1 26.5 14.8 26.4 18.6" />
        <path d="M18.6 26.4C18.8 23.8 18.5 21.4 18.7 18.8C21.3 18.6 23.8 18.8 26.4 18.6C23.9 21.2 21.3 23.8 18.6 26.4Z" />
      </>
    ),
  },
  {
    id: "labels",
    name: "Text stickers",
    icon: (
      <>
        {/* A scalloped label, like the ones in the card, with two lines of words in it */}
        <path d="M5.8 8.4Q8.3 5.6 10.9 8.4Q13.4 5.6 16.0 8.4Q18.6 5.6 21.1 8.4Q23.6 5.6 26.2 8.4Q29.0 10.9 26.2 13.5Q29.0 16.0 26.2 18.5Q29.0 21.1 26.2 23.6Q23.6 26.4 21.1 23.6Q18.6 26.4 16.0 23.6Q13.4 26.4 10.9 23.6Q8.4 26.4 5.8 23.6Q3.0 21.1 5.8 18.5Q3.0 16.0 5.8 13.5Q3.0 10.9 5.8 8.4Z" />
        <path d="M10.6 13.9C14.2 13.7 17.8 14 21.4 13.8M12.4 18.1C14.8 17.9 17.2 18.2 19.6 18" />
      </>
    ),
  },
] as const;
type ToolId = (typeof TOOLS)[number]["id"];
/** The tool whose card works on each kind of element. */
const TOOL_OF: Record<FaceElement["kind"], ToolId> = { text: "text", sticker: "stickers", label: "labels", shape: "shapes", photo: "photo" };

/** What was copied: a text or sticker kept whole (font, size, turn, colour), or a page's photo with its place and the size of that page. */
type Clip = { kind: "element"; el: FaceElement } | { kind: "photo"; image: string; photo?: PhotoPlace; from: { w: number; h: number } };

/** What is picked on `onPage`, as it would be copied. */
function clipOf(onPage: FaceDesign, face: Face | null | undefined, active: string | null): Clip | null {
  if (active === PHOTO_ID) return face && onPage.image ? { kind: "photo", image: onPage.image, photo: onPage.photo, from: artFrame(face) } : null;
  const el = onPage.elements.find((e) => e.id === active);
  return el ? { kind: "element", el } : null;
}

/** The words a copy puts on the system clipboard: a text's own, none for a sticker or photo. */
const clipText = (clip: Clip) => (clip.kind === "element" && hasWords(clip.el) ? clip.el.text : "");

/**
 * The words marked in the field of the text being written, as a text of their own in the look of the one they
 * are in: a text sticker's words come without the sticker. Null with nothing marked.
 */
function markedClip(field: Element | null, onPage: FaceDesign, active: string | null): Clip | null {
  const el = onPage.elements.find((e) => e.id === active);
  if (!(field instanceof HTMLTextAreaElement) || !el || !hasWords(el)) return null;
  const text = field.value.slice(field.selectionStart, field.selectionEnd).trim();
  return text ? { kind: "element", el: { ...(el.kind === "label" ? labelText(el) : el), text } } : null;
}

/** `onPage` with the picked text, sticker or photo taken off. */
function without(onPage: FaceDesign, active: string): FaceDesign {
  return active === PHOTO_ID ? withoutPhoto(onPage) : { ...onPage, elements: onPage.elements.filter((e) => e.id !== active) };
}

/** Where the photo on `onPage` is. */
const placeOf = (onPage: FaceDesign, face: Face) => onPage.photo ?? coveringPhoto(artFrame(face), photoShape(onPage.image));

/**
 * `onPage` with the photo `image` on it, all of it to see and the right way up on a page last `turn`ed so, and its id, to pick:
 * beside the photos there, or where a template's stand-in was.
 */
function withPhoto(onPage: FaceDesign, face: Face, image: string, turn: number): [FaceDesign, string] {
  if (!takesFirstPhoto(onPage)) return withCopy(onPage, face, nextPhoto(image, artFrame(face), turn, photoShape(image)));
  const before = onPage.image && onPage.photo ? { place: onPage.photo, shape: photoShape(onPage.image) } : undefined;
  return [{ ...onPage, image, photo: newPhotoPlace(artFrame(face), turn, photoShape(image), before) }, PHOTO_ID];
}

/** `onPage` with `clip` pasted on, and the id of what was pasted, to pick. */
function withPasted(onPage: FaceDesign, face: Face, clip: Clip): [FaceDesign, string] {
  if (clip.kind === "element") return withCopy(onPage, face, clip.el);
  const size = artFrame(face);
  const shape = photoShape(clip.image);
  const photo = clip.photo && photoOnto(clip.photo, clip.from, size, shape);
  if (takesFirstPhoto(onPage)) return [{ ...onPage, image: clip.image, photo }, PHOTO_ID];
  return withCopy(onPage, face, photoElement(clip.image, photo ? uncutPhoto(photo, size, shape) : coveringPhoto(size, shape), size));
}

/** `el` in a new look, as far as its kind takes one. */
function styled(el: FaceElement, patch: ElementStyle): FaceElement {
  const only = <K extends keyof ElementStyle>(...keys: K[]) => Object.fromEntries(keys.filter((k) => k in patch).map((k) => [k, patch[k]]));
  if (el.kind === "photo") return el;
  if (el.kind === "text") return { ...el, ...patch };
  if (el.kind === "label") return { ...el, ...only("color", "line", "font") };
  if (el.kind === "shape") return { ...el, ...only("color", "filled", "fill", "outline", "line", "radius") };
  return { ...el, ...only("color", "line") };
}

/** A field has the keys: the shortcuts here leave them to it. */
function isTyping() {
  const a = document.activeElement;
  return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || (a instanceof HTMLElement && a.isContentEditable);
}

function Plus() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth={iconStroke(16, 16)} strokeLinecap="round" />
    </svg>
  );
}

/** Two pages stacked: one look, put on every page. Drawn like Plus, so the two pills match. */
function Pages() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="2" y="5" width="9" height="9" rx="2" stroke="currentColor" strokeWidth={iconStroke(16, 16)} />
      <path d="M5 2h7a2 2 0 0 1 2 2v7" stroke="currentColor" strokeWidth={iconStroke(16, 16)} strokeLinecap="round" />
    </svg>
  );
}

export function DesignZone({ at }: { at: DesignAt }) {
  const router = useRouter();
  const { id, template, net, design, photos, addPhotos, picks, turnOf, keepTurn, setDesign, undo, redo, save, name, setName, settleName, storageOk } = useDesign(at);
  /** Just saved: the save button shows a tick for a moment. */
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<number | null>(null);
  /** Keeps the design, a new one too, and stays. */
  const saveHere = () => {
    if (!save()) return; // storage full: the note below says so
    if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
    setSaved(true);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1600);
  };
  /** Keeps the design, a new one too, and goes on to print it. */
  const toPrint = () => {
    const to = save() ?? id;
    if (to) router.push(`/design/${to}/print`);
  };
  // Nothing picked to begin with: the tools rest and "Select a page" says what they wait for.
  const [selected, setSelected] = useState<string | null>(null);
  const workspace = useRef<WorkspaceHandle>(null);
  /** The stage and the cards set over it, measured so the picked page fits into the room they leave. */
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const [toolCard, setToolCard] = useState<HTMLElement | null>(null);
  const [viewBar, setViewBar] = useState<HTMLElement | null>(null);
  const [exportCard, setExportCard] = useState<HTMLElement | null>(null);
  const [nameField, setNameField] = useState<HTMLElement | null>(null);
  const [room, setRoom] = useState<Room>(EDGE);
  useLayoutEffect(() => {
    if (!stage) return;
    const cards = [toolCard, viewBar, exportCard, nameField].filter((x): x is HTMLElement => !!x);
    const measure = () => {
      const next = roomAround(cssBox(stage), cards.map(cssBox), EDGE, CARD_GAP);
      setRoom((prev) => (sameRoom(prev, next) ? prev : next));
    };
    measure();
    // The cards move with the window as well as change size.
    window.addEventListener("resize", measure);
    if (typeof ResizeObserver === "undefined") return () => window.removeEventListener("resize", measure);
    const ro = new ResizeObserver(measure);
    [stage, ...cards].forEach((el) => ro.observe(el));
    return () => {
      window.removeEventListener("resize", measure);
      ro.disconnect();
    };
  }, [stage, toolCard, viewBar, exportCard, nameField]);
  /** The element picked on the close-up page, if any. */
  const [active, setPicked] = useState<string | null>(null);
  /** The picked photo is being cropped. */
  const [cropping, setCropping] = useState(false);
  /** Picking anything, or nothing, ends the cropping. */
  const setActive = useCallback((id: string | null) => {
    setPicked(id);
    setCropping(false);
  }, []);
  const [noticeClosed, setNoticeClosed] = useState(false);
  /** A short note along the bottom. */
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  /** Asking whether to start over; focus goes back to the button that asked. */
  const [confirming, setConfirming] = useState(false);
  const startOverButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  /** Colours the user mixed, kept in this browser. */
  const [colours, setColours] = useState<string[]>(() => loadColours());
  /** The design as it is now, for photos that come in after a while: what changed meanwhile stays. */
  const now = useRef({ design, setDesign, addPhotos });
  useLayoutEffect(() => {
    now.current = { design, setDesign, addPhotos };
  });
  /** A photo card being dragged from the tool card, to drop on a page. */
  const draggedPhoto = useRef<string | null>(null);
  /** Files are being dragged over the tool card, to drop among the photos. */
  const [dropping, setDropping] = useState(false);
  /** Counts the taps on "Fold up": each turns the folded shape back to the whole of it. */
  const [overview, setOverview] = useState(0);
  // Below desktop the page is exactly one screen tall, yet a phone scrolls it up to make room for the keyboard
  // and leaves it there once the keyboard is gone. When typing ends, it goes back to the top.
  useEffect(() => {
    const small = window.matchMedia("(max-width: 1023.98px)");
    let later = 0;
    const settle = () => {
      window.clearTimeout(later);
      later = window.setTimeout(() => {
        const typing = document.activeElement?.matches("input:not([type=range]), textarea, [contenteditable]");
        if (small.matches && !typing && window.scrollY !== 0) window.scrollTo(0, 0);
      }, 120);
    };
    document.addEventListener("focusout", settle);
    window.visualViewport?.addEventListener("resize", settle);
    return () => {
      window.clearTimeout(later);
      document.removeEventListener("focusout", settle);
      window.visualViewport?.removeEventListener("resize", settle);
    };
  }, []);
  // A file let go anywhere else stays out: the browser would leave the page to open it.
  useEffect(() => {
    const hold = (e: globalThis.DragEvent) => {
      if (e.defaultPrevented || !e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", hold);
    window.addEventListener("drop", hold);
    return () => {
      window.removeEventListener("dragover", hold);
      window.removeEventListener("drop", hold);
    };
  }, []);
  /** Keeps a newly mixed colour first among the saved ones, for every colour row. */
  const saveColour = useCallback((hex: string) => {
    setColours((cs) => {
      const next = [hex, ...cs.filter((c) => c !== hex)].slice(0, MAX_COLOURS);
      saveColours(next);
      return next;
    });
  }, []);
  /** Changes a saved colour where it is in the list, or (`hex` null) deletes it. */
  const editColour = useCallback((old: string, hex: string | null) => {
    setColours((cs) => {
      const next = (hex ? cs.map((c) => (c === old ? hex : c)) : cs.filter((c) => c !== old)).filter((c, i, all) => all.indexOf(c) === i);
      saveColours(next);
      return next;
    });
  }, []);
  /** Which of the background's colours the swatches change: 0 the page's own, then its pattern's. */
  const [partPicked, setPart] = useState(0);
  /** A colour being mixed for the background or the picked thing: shown in the design, not part of it until it is saved. */
  const [tried, setTried] = useState<{ ground: string } | { style: ElementStyle } | null>(null);
  /** The look new text starts in: the font, ink, weight and alignment picked last. */
  const [look, setLook] = useState<TextLook>({});
  /** The text, sticker or photo last copied or cut here. */
  const [clip, setClip] = useState<Clip | null>(null);
  /** The tool whose card is open. */
  const [tool, setTool] = useState<ToolId>("background");
  /** How far the shape is folded: 0 is the flat net you work on, 1 the finished shape. */
  const [progress, setProgress] = useState(1);
  const foldGlide = useRef<number | null>(null);
  /** Where the visible view puts its zoom and turn buttons. */
  const [controls, setControls] = useState<HTMLDivElement | null>(null);
  const { guard, settle, pressedOn } = useDoubleClick();
  const flat = progress === 0;

  const foldTo = (to: number) => {
    // The photo is cropped on the flat net alone.
    if (to > 0) setCropping(false);
    if (foldGlide.current !== null) cancelAnimationFrame(foldGlide.current);
    foldGlide.current = null;
    const from = progress;
    const still = typeof requestAnimationFrame === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (still || from === to) return setProgress(to);
    // The glide starts on its first frame.
    let t0: number | null = null;
    const step = (now: number) => {
      t0 ??= now;
      const t = Math.min(1, (now - t0) / 600);
      const k = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      setProgress(t >= 1 ? to : from + (to - from) * k);
      foldGlide.current = t >= 1 ? null : requestAnimationFrame(step);
    };
    foldGlide.current = requestAnimationFrame(step);
  };

  // The shapes of the photos on the pages, for their frames and for putting them on another page.
  useEffect(() => {
    for (const p of Object.values(design)) photosOn(p).forEach(readPhotoShape);
  }, [design]);

  // Ctrl/⌘ + C, X and V copy, cut and paste the picked text, sticker or photo, onto this page or another one.
  // Text copied from elsewhere pastes as a new text. While typing, the keys do what they always do; words copied
  // out of a text being written paste onto a page in that text's look.
  useEffect(() => {
    if (!net) return;
    const pageId = selected;
    const face = net.faces.find((f) => f.id === pageId);
    const onPage = (pageId && design[pageId]) || BLANK_FACE;
    const picked = clipOf(onPage, face, active);
    const onCopy = (e: ClipboardEvent) => {
      // The field copies or cuts its marked words itself; only their look is kept here.
      const marked = markedClip(document.activeElement, onPage, active);
      if (marked) return setClip(marked);
      if (!picked || !pageId || !active || isTyping() || window.getSelection()?.toString()) return;
      e.preventDefault();
      e.clipboardData?.setData("text/plain", clipText(picked));
      setClip(picked);
      if (e.type !== "cut") return;
      setDesign({ ...design, [pageId]: without(onPage, active) });
      setActive(null);
    };
    const onPaste = (e: ClipboardEvent) => {
      // Pictures copied elsewhere are taken already, by PicturePaste.
      if (e.defaultPrevented || !face || isTyping()) return;
      const text = (e.clipboardData?.getData("text/plain") ?? "").replace(/\r\n?/g, "\n").trim();
      const mine = clip && (!text || text === clipText(clip).trim()) ? clip : null;
      const from: Clip | null = mine ?? (text ? { kind: "element", el: { ...laidTo(textOn(face, text.slice(0, 200)), turnOf(face.id)), ...look } } : null);
      if (!from) return;
      e.preventDefault();
      const [next, id] = withPasted(onPage, face, from);
      setDesign({ ...design, [face.id]: next });
      setActive(id);
    };
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onPaste);
    };
  }, [net, design, selected, active, look, clip, turnOf, setActive, setDesign]);

  // Ctrl/⌘ + Z undoes the last change, and again the one before; Ctrl/⌘ + Shift + Z or Ctrl + Y brings it back.
  // While a field is being written in, the keys undo the writing there instead.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || isTyping()) return;
      const key = e.key.toLowerCase();
      const back = key === "z" && !e.shiftKey;
      if (!back && !(key === "z" || (key === "y" && !e.shiftKey))) return;
      e.preventDefault();
      const now = back ? undo() : redo();
      if (!now) return;
      // The picked text or photo may not be on the page any more.
      const onPage = selected ? now[selected] : null;
      if (active && !(active === PHOTO_ID ? onPage?.image : onPage?.elements.some((x) => x.id === active))) setActive(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, selected, active, setActive]);

  // With a text picked: Ctrl/⌘ + B, I and U set it bold, italic or underlined, also while writing it.
  // Delete or Backspace bins it and Escape lets it go, unless it is being written.
  useEffect(() => {
    const pageId = selected;
    const onPage = (pageId && design[pageId]) || BLANK_FACE;
    const picked = onPage.elements.find((e) => e.id === active);
    // The photo picked: Delete or Backspace takes it off the page, Escape lets it go.
    if (pageId && active === PHOTO_ID && onPage.image) {
      const onPhotoKey = (e: KeyboardEvent) => {
        if (isTyping()) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === "Escape") {
          if (cropping) setCropping(false);
          else setActive(null);
        } else if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          setDesign({ ...design, [pageId]: withoutPhoto(onPage) });
          setActive(null);
        }
      };
      window.addEventListener("keydown", onPhotoKey);
      return () => window.removeEventListener("keydown", onPhotoKey);
    }
    if (!pageId || !picked) return;
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (picked.kind === "text" && (e.ctrlKey || e.metaKey) && !e.altKey && (key === "b" || key === "i" || key === "u")) {
        e.preventDefault();
        const flag = key === "b" ? "bold" : key === "i" ? "italic" : "underline";
        const patch = { [flag]: !picked[flag] };
        setLook((l) => ({ ...l, ...patch }));
        setDesign({ ...design, [pageId]: { ...onPage, elements: onPage.elements.map((x) => (x === picked ? { ...x, ...patch } : x)) } });
        return;
      }
      if (isTyping() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") {
        if (cropping) setCropping(false);
        else setActive(null);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        setDesign({ ...design, [pageId]: { ...onPage, elements: onPage.elements.filter((x) => x !== picked) } });
        setActive(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [design, selected, active, cropping, setActive, setDesign]);

  // The arrow keys move the picked text, sticker, shape or photo; Shift takes bigger steps. A key held down is one step to undo.
  const nudges = useRef(0);
  useEffect(() => {
    const onPage = selected ? design[selected] : undefined;
    const face = net?.faces.find((f) => f.id === selected);
    if (!face || !selected || !active || !onPage || confirming) return;
    const onKey = (e: KeyboardEvent) => {
      let by = nudgeOf(e);
      if (!by || isTyping() || e.ctrlKey || e.metaKey || e.altKey) return;
      // On a net turned on screen, the way the arrow points there.
      for (let t = flat ? (workspace.current?.pageQuarter() ?? 0) : 0; t > 0; t--) by = [by[1], -by[0]];
      const [dx, dy] = by;
      const move = <T extends { x: number; y: number }>(at: T): T => ({ ...at, x: at.x + dx, y: at.y + dy });
      e.preventDefault();
      if (!e.repeat) nudges.current++;
      const next =
        active === PHOTO_ID
          ? { ...onPage, photo: move(placeOf(onPage, face)) }
          : { ...onPage, elements: onPage.elements.map((x) => (x.id === active ? move(x) : x)) };
      setDesign({ ...design, [selected]: next }, `nudge:${nudges.current}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [net, design, selected, active, confirming, flat, setDesign]);

  if (!net) {
    return (
      <main className="grid flex-1 place-items-center p-10 text-center">
        <div>
          <p className="font-display text-4xl">This design is gone</p>
          <ButtonLink href="/designs" variant="primary" className="mt-6">
            Your designs
          </ButtonLink>
        </div>
      </main>
    );
  }

  const face = net.faces.find((f) => f.id === selected) ?? null;
  const current: FaceDesign = (selected && design[selected]) || BLANK_FACE;
  /** The picked text, sticker or photo beside the page's own, if any. */
  const activeEl = current.elements.find((e) => e.id === active) ?? null;
  const photoPicked = activeEl?.kind === "photo" || (active === PHOTO_ID && !!current.image);

  /** Shows `msg` for a moment. */
  const flash = (msg: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };
  const update = (patch: Partial<FaceDesign>, group?: string) => {
    if (!selected) return;
    setDesign({ ...design, [selected]: { ...current, ...patch } }, group);
  };
  const inUse = patternColours(current);
  const part = partPicked < inUse.length ? partPicked : 0;
  /** The background with `hex` as the colour the swatches change. */
  const withPart = (hex: string): Partial<FaceDesign> =>
    part === 0 ? { fill: hex } : { inks: inUse.slice(1).map((_, i) => (i === part - 1 ? hex : (current.inks?.[i] ?? null))) };
  /** Changes the colour picked, on this page and for the next one its pattern is put on. */
  const colourPart = (hex: string) => {
    if (!selected) return;
    const next = { ...current, ...withPart(hex) };
    const { pattern, fill, inks } = next;
    setDesign({ ...design, [selected]: next }, undefined, pattern === "none" ? picks : { ...picks, [pattern]: { fill, inks } });
  };
  /** The picked page with the colour being mixed on it. */
  const tryOn = (page: FaceDesign): FaceDesign => {
    if (!tried) return page;
    if ("ground" in tried) return { ...page, ...withPart(tried.ground) };
    return { ...page, elements: page.elements.map((e) => (e.id === active ? styled(e, tried.style) : e)) };
  };
  const shownPage = tryOn(current);
  const shownInUse = patternColours(shownPage);
  /**
   * A pattern brings its page colour too, and runs the right way up as the page is turned now. The one already on the page,
   * picked again, keeps its colours and is only laid anew to that.
   */
  const pickPattern = (pattern: PatternId) => {
    const turn = selected && pattern !== "none" ? turnOf(selected) : 0;
    const patternTurn = turn ? -turn : undefined;
    if (pattern === current.pattern) {
      if (patternTurn !== current.patternTurn) update({ patternTurn });
      return;
    }
    setPart(0);
    update({ ...freshPattern(pattern, current.fill, picks), patternTurn });
  };
  const pickPage = (id: string | null) => {
    setSelected(id);
    setPart(0);
    setActive(null);
    // Closing the "Select a page" bar holds until the next time no page is picked.
    setNoticeClosed(false);
  };
  /** Lays the net flat with page `id` close up. */
  const openFlat = (id: string) => {
    foldTo(0);
    workspace.current?.zoomToPage(id);
  };
  /** A page clicked on the net or the shape, or null to let the picked one go. */
  const clickPage = (id: string | null) => {
    // On the net, a double-click on the page already picked still fits it into the view again.
    // On the folded shape, it opens the shape flat with that page close up.
    if (id && !flat) settle(() => openFlat(id));
    else if (id && id !== selected) settle();
    // With a page picked, the first click on another only lets it go: the second goes over to the one clicked.
    const other = !id && selected ? pageAt(pressedOn()) : null;
    if (other && other !== selected) settle(() => pickPage(other));
    pickPage(id);
  };
  /** Picks a text, sticker or the photo on `onPage` by hand, opening its tool's card. */
  const pickElement = (id: string | null, onPage: FaceDesign = current) => {
    setActive(id);
    const kind = id === PHOTO_ID ? "photo" : onPage.elements.find((e) => e.id === id)?.kind;
    if (kind) setTool(kind === "photo" ? "photo" : TOOL_OF[kind]);
  };
  /** A text, sticker or photo clicked on the folded shape: the net lays flat, the page close up, with it picked to move, write in or change. */
  const pickOnShape = (faceId: string, elementId: string) => {
    settle();
    pickPage(faceId);
    pickElement(elementId, design[faceId] ?? BLANK_FACE);
    foldTo(0);
    workspace.current?.zoomToPage(faceId);
  };
  /** New text sits in the middle of the page, picked, with the net laid flat and the page close up. */
  const addText = () => {
    if (!face) return;
    const el = { ...laidTo(textOn(face, "your text"), turnOf(face.id)), ...look };
    update({ elements: [...current.elements, el] });
    setActive(el.id);
    foldTo(0);
    workspace.current?.zoomToPage(face.id);
  };
  /** A photo put on the page sits picked, with the net laid flat and the page close up, ready to move, size and turn. */
  const showPhoto = (id: string) => {
    if (!face) return;
    setActive(id);
    foldTo(0);
    workspace.current?.zoomToPage(face.id);
  };
  /** A sticker put on the page sits in its middle, picked, with the net laid flat and the page close up. */
  const addSticker = (sticker: StickerId) => {
    if (!face) return;
    const el = stickerOn(face, sticker, undefined, turnOf(face.id));
    update({ elements: [...current.elements, el] });
    setActive(el.id);
    foldTo(0);
    workspace.current?.zoomToPage(face.id);
  };
  /** A shape put on the page sits in its middle, picked, with the net laid flat and the page close up. */
  const addShape = (shape: ShapeId) => {
    if (!face) return;
    const el = laidTo(shapeOn(face, shape), turnOf(face.id));
    update({ elements: [...current.elements, el] });
    setActive(el.id);
    foldTo(0);
    workspace.current?.zoomToPage(face.id);
  };
  /** A text sticker put on the page sits in its middle, picked, ready to be written in, with the page close up. */
  const addLabel = (label: LabelId) => {
    if (!face) return;
    const el = { ...laidTo(labelOn(face, label), turnOf(face.id)), ...(look.font && { font: look.font }) };
    update({ elements: [...current.elements, el] });
    setActive(el.id);
    foldTo(0);
    workspace.current?.zoomToPage(face.id);
  };
  /**
   * Sets the picked text in a new look (font, ink, weight, alignment), and new text after it.
   * A picked sticker takes the ink and the line's width, a text sticker the font too, a shape its fill, outline, their
   * colours and the outline's width; none of them changes the look of new text.
   */
  const styleElement = (patch: ElementStyle, group?: string) => {
    if (!activeEl) return;
    if (activeEl.kind === "text") setLook((l) => ({ ...l, ...(patch as TextLook) }));
    update({ elements: current.elements.map((e) => (e.id === activeEl.id ? styled(e, patch) : e)) }, group && `${group}:${activeEl.id}`);
  };
  /** A copy of the picked text, sticker or photo beside it, picked in its place. */
  const duplicateElement = () => {
    const c = clipOf(current, face, active);
    if (!c || !face) return;
    const [next, id] = withPasted(current, face, c);
    update(next);
    setActive(id);
  };
  /** Where the picked thing is among the page's things, bottom up. */
  const stack = layerIds(current);
  const layerAt = active ? stack.indexOf(active) : -1;
  const moveLayer = (by: 1 | -1) => face && active && update(restackPage(current, artFrame(face), active, by));
  /** Puts the frame to crop the photo on it, with the net laid flat and the page close up, or takes it off. */
  const cropPicked = () => {
    if (cropping) return setCropping(false);
    if (active) showPhoto(active);
    setCropping(true);
  };
  /** The picked sticker or photo as a mirror shows it. */
  const mirrorPicked = (along: "x" | "y") => {
    if (activeEl?.kind === "sticker" || activeEl?.kind === "photo") update({ elements: current.elements.map((e) => (e === activeEl ? mirrored(activeEl, along) : e)) });
    else if (photoPicked && face) update({ photo: mirrored(placeOf(current, face), along) });
  };
  /** Keeps the picked text, sticker or photo to paste, here or on another page, and puts a text's words on the system clipboard too. */
  const copyPicked = () => {
    const c = clipOf(current, face, active);
    if (!c) return;
    setClip(c);
    navigator.clipboard?.writeText(clipText(c)).catch(() => {});
  };
  /** What was copied, onto this page, picked, with the net laid flat and the page close up. */
  const pasteClip = () => {
    if (!face || !clip) return;
    const [next, id] = withPasted(current, face, clip);
    setDesign({ ...design, [face.id]: next });
    pickElement(id, next);
    foldTo(0);
    workspace.current?.zoomToPage(face.id);
  };
  const deletePicked = () => {
    if (!active || !(activeEl || photoPicked)) return;
    update(without(current, active));
    setActive(null);
  };
  const closeConfirm = () => {
    setConfirming(false);
    startOverButton.current?.focus();
  };
  /** Every page blank, plain white paper, once the dialog has been answered with yes. */
  const startOver = () => {
    setDesign(blankDesign(net.faces));
    setActive(null);
    closeConfirm();
  };
  const applyToAll = () => {
    const next = { ...design };
    for (const f of net.faces) next[f.id] = { ...(next[f.id] ?? BLANK_FACE), fill: current.fill, pattern: current.pattern, inks: current.inks, patternTurn: current.patternTurn };
    setDesign(next);
    flash("Background copied to every page");
  };
  /** The images among `files`, read and kept first among the photos to pick, in the order given. */
  const readPhotos = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) {
      if (files.length) flash("That image couldn't be read");
      return [];
    }
    setBusy(true);
    try {
      // One after another: a phone's photos all opened at once can fill its memory.
      const read: string[] = [];
      for (const f of images) {
        const image = await readImage(f).catch(() => null);
        if (image) read.push(image);
      }
      const failed = images.length - read.length;
      if (failed) flash(failed > 1 ? `${failed} images couldn't be read` : images.length > 1 ? "1 image couldn't be read" : "That image couldn't be read");
      now.current.addPhotos(read);
      return read;
    } finally {
      setBusy(false);
    }
  };
  /** `image` on page `faceId`, picked, with the net laid flat and the page close up. */
  const putPhoto = (faceId: string, image: string) => {
    const { design, setDesign } = now.current;
    const at = net.faces.find((f) => f.id === faceId);
    if (!at) return;
    const [next, id] = withPhoto(design[faceId] ?? BLANK_FACE, at, image, turnOf(faceId));
    setDesign({ ...design, [faceId]: next });
    setSelected(faceId);
    setNoticeClosed(false);
    setActive(id);
    setTool("photo");
    foldTo(0);
    workspace.current?.zoomToPage(faceId);
  };
  /** Photos chosen from the device: the first goes on the picked page, all join the photos to pick. */
  const onFiles = async (files: File[]) => {
    if (!files.length || !face) return;
    const [image] = await readPhotos(files);
    if (image) putPhoto(face.id, image);
  };
  /** Pictures pasted: the first goes on page `faceId`, all join the photos to pick; with no page they only join them. */
  const pastePhotos = async (files: File[], faceId: string | null) => {
    const [image] = await readPhotos(files);
    if (!image) return;
    if (faceId) putPhoto(faceId, image);
    else setTool("photo");
  };
  /** The page `target` is on: a page of the flat net, the close-up page's frame, or a side of the folded shape. */
  const pageAt = (target: EventTarget | null) => {
    const el = target as Element | null;
    if (!el?.closest) return null;
    if (selected && el.closest("[data-page-frame]")) return selected;
    return el.closest("[data-face]")?.getAttribute("data-face") ?? el.closest("[data-side]")?.getAttribute("data-side") ?? null;
  };
  /** Files, or a photo card, dragged over a page: they can be let go there. */
  const canDrop = (e: DragEvent) => !!draggedPhoto.current || e.dataTransfer.types.includes("Files");
  /** Photos dropped on a page: the first goes on it, all join the photos to pick. */
  const dropOnStage = async (e: DragEvent) => {
    if (!canDrop(e)) return;
    e.preventDefault();
    const at = pageAt(e.target);
    const image = draggedPhoto.current ?? (await readPhotos([...e.dataTransfer.files]))[0];
    draggedPhoto.current = null;
    if (at && image) putPhoto(at, image);
  };
  /** Photos dropped on the tool card join the photos to pick, first among them. */
  const dropOnTools = async (e: DragEvent) => {
    setDropping(false);
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    setTool("photo");
    await readPhotos([...e.dataTransfer.files]);
  };

  const swatches = [
    ...colours.filter((c) => !PALETTE.some((p) => p.hex === c)).map((c) => ({ ...swatchFor(c), mine: true })),
    ...PALETTE,
  ];
  const onCurrent = photosOn(current);

  const useEverywhere = (
    <button type="button" onClick={applyToAll} className={outlinePill}>
      <Pages />
      Use on every page
    </button>
  );
  const floating = `${panel} pointer-events-auto`;
  // With no page picked, everything in the tool card rests, faded, until a page is clicked.
  const resting = face ? "" : "pointer-events-none opacity-35";

  return (
    <div className={`${appPage} max-lg:h-page max-lg:max-h-page max-lg:overflow-hidden`}>
      <SiteHeader tone="fold-blue">
        <Steps
          current={1}
          hrefs={["/templates", undefined, `/design/${id ?? "new"}/print`]}
          onStep={(i, e) => {
            if (i !== 2) return;
            e.preventDefault();
            toPrint();
          }}
        />
      </SiteHeader>

      <main className="relative flex min-h-0 w-full flex-1 flex-col gap-3 px-5 pb-5 pt-1 sm:gap-4 sm:px-10 sm:pb-[38px] lg:block lg:p-0">
        {/* The stage: the piece stands free on the paper; only the tools around it are cards. */}
        <section
          ref={setStage}
          aria-label={net.name}
          onDragOver={(e) => {
            if (!canDrop(e)) return;
            e.preventDefault();
            // Only a page takes a photo: the paper around it shows it can't be let go there.
            e.dataTransfer.dropEffect = pageAt(e.target) ? "copy" : "none";
          }}
          onDrop={dropOnStage}
          className="relative min-h-[180px] flex-1 max-lg:order-1 max-sm:min-h-[120px] lg:absolute lg:inset-0 lg:min-h-0">
          {/* The flat net to work on, and the shape folding up from it: one shows at a time. */}
          <div className="contents" {...guard}>
            <Workspace
              ref={workspace}
              net={net}
              design={design}
              tryOn={tryOn}
              selected={selected}
              onSelect={clickPage}
              turnOf={turnOf}
              onTurn={keepTurn}
              onChange={(next, group) => selected && setDesign({ ...design, [selected]: next }, group)}
              active={active}
              onActive={pickElement}
              cropping={cropping}
              onCropped={() => setCropping(false)}
              room={room}
              controls={flat ? controls : null}
              className={`absolute inset-0 transition-opacity duration-300 ${flat ? "" : "pointer-events-none invisible opacity-0"}`}
            />
            <FoldStage
              net={net}
              design={selected && tried ? { ...design, [selected]: shownPage } : design}
              progress={progress}
              selected={selected}
              onSelect={clickPage}
              turnOf={turnOf}
              onPickElement={pickOnShape}
              controls={flat ? null : controls}
              overview={overview}
              className={`absolute inset-0 transition-opacity duration-300 lg:bottom-[calc(2*var(--edge)+48px)] lg:left-[calc(var(--side)+448px)] lg:right-[calc(var(--side)+24px)] lg:top-[calc(var(--edge)+40px)] ${
                flat ? "pointer-events-none invisible opacity-0" : ""
              }`}
            />
          </div>

          {/* Over the piece: the bar for the picked text.
              Centred over the same stretch as the fold bar along the bottom, so the two line up. */}
          <div
            // Any other button of the bar ends the cropping, before it does its own work. Crop does so itself: in a browser this is
            // drawn before its own click comes, which would then start the cropping anew.
            onClickCapture={(e) => !(e.target as Element).closest('[aria-label="Crop"]') && setCropping(false)}
            className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center-safe gap-2 px-2 text-center lg:left-[calc(var(--side)+448px)] lg:right-[calc(var(--side)+280px)] lg:top-[calc(var(--edge)+62px)]"
          >
            {(activeEl || photoPicked || (face && clip)) && (
              <TextBar
                el={activeEl?.kind === "photo" ? null : activeEl}
                photo={photoPicked}
                swatches={swatches}
                onMix={saveColour}
                onEdit={editColour}
                onStyle={styleElement}
                onTry={(style) => setTried(style && { style })}
                tried={tried && "style" in tried ? tried.style : undefined}
                onCopy={activeEl || photoPicked ? copyPicked : undefined}
                onPaste={clip ? pasteClip : undefined}
                onDuplicate={activeEl || photoPicked ? duplicateElement : undefined}
                onDelete={activeEl || photoPicked ? deletePicked : undefined}
                onCrop={photoPicked ? cropPicked : undefined}
                cropping={cropping}
                onMirror={activeEl?.kind === "sticker" || photoPicked ? mirrorPicked : undefined}
                layer={
                  layerAt >= 0 && stack.length > 1
                    ? {
                        forward: layerAt < stack.length - 1 ? () => moveLayer(1) : undefined,
                        backward: layerAt > 0 ? () => moveLayer(-1) : undefined,
                      }
                    : undefined
                }
              />
            )}
          </div>

          {/* With no page picked, the tools rest faded; this says what they wait for, across from the tool card to the right edge.
              Not on a phone: there the faded card under the shape says enough. */}
          <Warning
            open={!face && !noticeClosed}
            icon={<path d="M5 4.5l14 7-6 2-2 6z" />}
            onClose={() => setNoticeClosed(true)}
            className="pointer-events-auto absolute inset-x-2 top-0 max-sm:hidden sm:max-lg:inset-x-0 lg:left-[calc(var(--side)+448px)] lg:right-(--side) lg:top-[calc(var(--edge)+62px)]"
          >
            Select a page
          </Warning>
        </section>

        {/* The design's name, above the work as in the template editor: a dashed line to write on and a pencil beside it. */}
        <label
          ref={setNameField}
          className="group pointer-events-auto relative z-10 flex max-w-full cursor-text items-center gap-2 self-start rounded-[12px] px-2 py-1 transition-colors lg:hover:bg-white/70 lg:focus-within:bg-white max-lg:order-0 max-lg:-ml-2 max-sm:min-h-[80px] sm:max-lg:min-h-[86px] max-lg:max-w-[calc(100%-56px)] max-lg:items-start lg:absolute lg:left-[calc(var(--side)+440px)] lg:top-[calc(var(--edge)-16px)] lg:max-w-[calc(100*var(--vw)-440px-2*var(--side))]"
        >
          <input
            aria-label="Name"
            value={name}
            placeholder={template ? defaultName(template) : undefined}
            maxLength={NAME_MAX}
            spellCheck={false}
            // Focus shows in the field itself (white ground, dusk line, dusk pencil), not in the app's dashed ring around it.
            style={{ outline: "none" }}
            onChange={(e) => setName(e.target.value)}
            onBlur={settleName}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="field-sizing-content min-w-[4ch] max-w-full border-b-[length:var(--line)] border-dashed border-ink-soft/45 bg-transparent pb-1 font-display text-[36px] leading-[50px] outline-none transition-colors group-hover:border-dusk focus:border-dusk max-lg:border-transparent max-lg:pb-0 max-xl:text-[30px] max-xl:leading-[40px] max-sm:text-[26px] max-sm:leading-[34px] max-sm:pb-1.5! max-sm:-mb-1.5"
          />
          <span aria-hidden className="text-ink-soft transition-colors group-hover:text-dusk group-focus-within:text-dusk max-lg:hidden">
            <svg width={24} height={24} viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={iconStroke(24, 22)} strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 4.5l3 3L8 17l-4 1 1-4z M12.5 6.5l3 3" />
            </svg>
          </span>
        </label>

        {/* Tools for the selected page, in one card on the left: the rail of tools, a dashed line, the picked tool. */}
        <aside
          ref={setToolCard}
          aria-label="Page tools"
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes("Files")) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            setDropping(true);
          }}
          onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDropping(false)}
          onDrop={dropOnTools}
          className={`${floating} ${dropping ? "outline-dashed outline-[length:var(--line)] -outline-offset-8 outline-dusk" : ""} relative flex shrink-0 flex-row overflow-hidden max-lg:order-2 max-sm:-mx-2 max-sm:h-[240px] max-sm:rounded-[20px] sm:max-lg:max-h-[min(300px,calc(32*var(--svh)))] lg:absolute lg:bottom-[calc(2*var(--edge)+46px)] lg:left-(--side) lg:top-[calc(var(--edge)-16px)] lg:w-[420px]`}
        >
            <nav
              aria-label="Tools"
              className={`flex shrink-0 flex-col gap-0.5 overflow-y-auto p-2 [scrollbar-width:none] max-sm:justify-evenly max-sm:gap-0 max-sm:px-2.5 max-sm:py-2 ${resting}`}
            >
              {TOOLS.map((t) => {
                const on = tool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-label={t.name}
                    data-tip={t.name}
                    data-tip-side="right"
                    aria-pressed={on}
                    disabled={!face}
                    onClick={() => setTool(t.id)}
                    className={`grid size-11 shrink-0 place-items-center rounded-[12px] transition-colors max-sm:size-9 max-sm:rounded-[10px] max-sm:[&>svg]:size-[26px] ${
                      on ? "bg-dusk text-white" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
                    }`}
                  >
                    <svg width={RAIL_ICON} height={RAIL_ICON} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={iconStroke(RAIL_ICON, 32)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      {t.icon}
                    </svg>
                  </button>
                );
              })}
            </nav>
            {/* The dashed line the app draws its other divisions with: across on small screens, down the card on large ones. */}
            <span
              aria-hidden
              className="my-4 shrink-0 border-l-[length:var(--line)] border-dashed border-ink-soft/40"
            />

            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden py-3 pr-1">
              <div className={`px-5 pb-2 pt-1 ${text} ${scrollBody} max-sm:px-4 max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto max-lg:[scrollbar-width:thin]`}>
                <h1 className={`${title} ${resting} max-sm:text-[22px]! max-sm:leading-[28px]! sm:max-lg:text-[28px] sm:max-lg:leading-[34px]`}>{TOOLS.find((t) => t.id === tool)!.name}</h1>

                <fieldset disabled={!face} className={`mt-4 min-w-0 max-sm:mt-2 ${resting}`}>
                {/* The page's ground: its colour, and a pattern over it. A patterned page has a button for each colour in it: the one
                    pressed is the one the swatches change. */}
                {tool === "background" && (
                  <div className="space-y-5 max-sm:space-y-2.5">
                    <div className="space-y-4 max-sm:space-y-2">
                      {inUse.length > 1 && (
                        <div role="group" aria-label="Colours in use" className="flex flex-wrap gap-x-1 gap-y-1.5 max-sm:-mx-4 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-4 max-sm:[scrollbar-width:none]">
                          {inUse.map((c, i) => (
                            <button
                              key={c.name}
                              type="button"
                              aria-pressed={i === part}
                              onClick={() => setPart(i)}
                              className={`flex shrink-0 items-center gap-2 rounded-full border-[length:var(--line)] py-1 pl-1.5 pr-3 transition-colors max-sm:py-0 max-sm:leading-[26px] ${
                                i === part ? "border-dusk text-dusk" : "border-transparent hover:text-dusk"
                              }`}
                            >
                              <span aria-hidden className="size-5 rounded-full border-[length:var(--line)] border-ink-soft/30" style={{ background: shownInUse[i].hex }} />
                              {c.name}
                            </button>
                          ))}
                        </div>
                      )}
                      <ColourRow label="Colours" swatches={swatches} value={inUse[part].hex} onPick={colourPart} onTry={(hex) => setTried(hex ? { ground: hex } : null)} onMix={saveColour} onEdit={editColour} />
                    </div>
                    <span aria-hidden className="block border-t-[length:var(--line)] border-dashed border-ink-soft/40" />
                      <div role="group" aria-label="Patterns" className="grid grid-cols-4 items-start gap-3 max-sm:-mx-4 max-sm:flex max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-1 max-sm:[scrollbar-width:none] max-sm:gap-2 max-sm:[&>button]:w-[52px] max-sm:[&>button]:shrink-0 max-sm:[&_svg]:rounded-[9px] sm:max-lg:grid-cols-7">
                        {OFFERED_PATTERNS.map((p) => (
                          <button
                            key={p}
                            type="button"
                            aria-pressed={current.pattern === p}
                            onClick={() => pickPattern(p)}
                            className="group block min-w-0 text-center"
                          >
                            <svg
                              viewBox="0 0 40 40"
                              className={`block aspect-square w-full overflow-hidden rounded-[12px] border-[length:var(--line)] transition-[scale,border-color] group-hover:scale-110 ${
                                current.pattern === p ? "border-dusk" : p === "none" ? "border-ink-soft/30" : "border-transparent"
                              }`}
                            >
                              <FaceArt face={SAMPLE_FACE} design={p === current.pattern ? { ...BLANK_FACE, fill: shownPage.fill, pattern: p, inks: shownPage.inks } : { ...BLANK_FACE, ...freshPattern(p, BLANK_FACE.fill, picks) }} clipId={`pat-${p}`} />
                            </svg>
                            <PickName>{PATTERN_LABEL[p]}</PickName>
                          </button>
                        ))}
                      </div>
                    {useEverywhere}
                  </div>
                )}

                {tool === "photo" && (
                  <div>
                      <input
                        ref={fileInput}
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        tabIndex={-1}
                        aria-hidden
                        onChange={(e) => {
                          onFiles([...(e.target.files ?? [])]);
                          e.target.value = "";
                        }}
                      />
                      <div role="group" aria-label="Photos" className="grid grid-cols-4 gap-3">
                        <button
                          type="button"
                          onClick={() => fileInput.current?.click()}
                          disabled={busy}
                          className="grid aspect-square w-full place-items-center content-center gap-1 rounded-[12px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-[#FFFCFA] text-[16px] leading-[20px] text-ink-soft transition-transform hover:scale-110 disabled:opacity-50"
                        >
                          <Plus />
                          {busy ? "Loading…" : "Add photo"}
                        </button>
                        {photos.map((src, i) => {
                          const on = onCurrent.includes(src);
                          return (
                            <button
                              key={src}
                              type="button"
                              aria-label={`Photo ${i + 1}`}
                              aria-pressed={on}
                              data-tip={on ? "Take it off this page" : "Put it on this page"}
                              draggable
                              onDragStart={(e) => {
                                draggedPhoto.current = src;
                                e.dataTransfer.effectAllowed = "copy";
                              }}
                              onDragEnd={() => (draggedPhoto.current = null)}
                              onClick={() => {
                                if (!face) return;
                                if (on) {
                                  update(withoutImage(current, src));
                                  return setActive(null);
                                }
                                const [next, id] = withPhoto(current, face, src, turnOf(face.id));
                                update(next);
                                showPhoto(id);
                              }}
                              className={`aspect-square w-full overflow-hidden rounded-[12px] border-[length:var(--line)] transition-[scale,border-color] hover:scale-110 ${
                                on ? "border-dusk" : "border-transparent"
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL or a small file of the site */}
                              <img alt="" src={src} className="size-full object-cover" />
                            </button>
                          );
                        })}
                      </div>
                  </div>
                )}

                {/* Text starts with a new text; how it looks is set in the bar over the stage once it is picked. */}
                {tool === "text" && (
                  <button type="button" className={outlinePill} onClick={addText}>
                    <Plus />
                    Add text
                  </button>
                )}

                {/* Shapes go on the page one click each, outlined in the ink that suits it; the bar over the stage fills them. */}
                {tool === "shapes" && (
                  <div role="group" aria-label="Shapes" className="grid grid-cols-4 items-start gap-3">
                    {SHAPES.map((s) => (
                      <button key={s.id} type="button" onClick={() => addShape(s.id)} className="group block min-w-0 text-center">
                        <svg
                          viewBox="-20 -20 40 40"
                          aria-hidden
                          className="block aspect-square w-full rounded-[12px] bg-[#FFFCFA] transition-[scale] group-hover:scale-110"
                        >
                          <ShapeArt el={{ shape: s.id, x: 0, y: 0, w: 24 / Math.max(1, s.aspect), h: (24 / Math.max(1, s.aspect)) * s.aspect, rotate: 0, line: 1.6 }} color="#3A3836" />
                        </svg>
                        <PickName>{s.name}</PickName>
                      </button>
                    ))}
                  </div>
                )}

                {/* Stickers go on the page one click each, in the ink that suits it; the bar over the stage sets another. */}
                {tool === "stickers" && (
                  <div role="group" aria-label="Stickers" className="grid grid-cols-4 items-start gap-3">
                    {STICKERS.map((s) => (
                      <button key={s.id} type="button" onClick={() => addSticker(s.id)} className="group block min-w-0 text-center">
                        <svg
                          viewBox="-20 -20 40 40"
                          aria-hidden
                          className="block aspect-square w-full rounded-[12px] bg-[#FFFCFA] transition-[scale] group-hover:scale-110"
                        >
                          <StickerArt el={{ sticker: s.id, x: 0, y: 0, w: 28, h: 28 * (acrossPage(s.id) ?? 1), rotate: 0 }} color="#3A3836" />
                        </svg>
                        <PickName>{s.name}</PickName>
                      </button>
                    ))}
                  </div>
                )}

                {/* Labels to write in: one click puts it on the page, a double-click there writes in it. */}
                {tool === "labels" && (
                  <div role="group" aria-label="Text stickers" className="grid grid-cols-3 items-start gap-3">
                    {LABELS.map((l) => {
                      const w = 34;
                      const h = Math.min(30, w * Math.max(l.aspect, 0.5));
                      return (
                        <button key={l.id} type="button" onClick={() => addLabel(l.id)} className="group block min-w-0 text-center">
                          <svg
                            viewBox="-20 -20 40 40"
                            aria-hidden
                            className="block aspect-square w-full rounded-[12px] bg-[#FFFCFA] transition-[scale] group-hover:scale-110"
                          >
                            <LabelArt el={{ id: l.id, kind: "label", label: l.id, text: "", x: 0, y: 0, w, h, rotate: 0 }} color="#3A3836" />
                          </svg>
                          <PickName>{l.name}</PickName>
                        </button>
                      );
                    })}
                  </div>
                )}
                </fieldset>
              </div>
            </div>
        </aside>

        {/* Along the bottom, between the cards: flat to folded, and the view's zoom and turn. Always one row: on a small
            laptop it takes the room between the way back and the icons, and the slider gets shorter. */}
        {/* Not on a phone: there a tap on the shape opens its page flat, and the bar only took room from the stage. */}
        <div className="pointer-events-none relative z-10 flex justify-center max-lg:order-1 max-sm:hidden lg:absolute lg:bottom-(--edge) lg:left-[calc(var(--side)+172px)] lg:right-[calc(var(--side)+224px)] xl:left-[calc(var(--side)+448px)] xl:right-[calc(var(--side)+280px)]">
            <div ref={setViewBar} className={`${floating} flex min-h-[46px] max-w-full flex-wrap items-center justify-center gap-2 rounded-full lg:flex-nowrap px-3 py-0 max-sm:min-h-[38px] max-sm:flex-nowrap max-sm:gap-1 max-sm:px-2 max-sm:py-0`}>
              <div className={`flex min-w-0 items-center gap-3 px-1 ${text} max-sm:gap-2 max-sm:text-[17px]`}>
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
                    // Folding up lets the picked text go: it can only be worked on flat.
                    if (Number(e.target.value) > 0) setActive(null);
                    setProgress(Number(e.target.value));
                  }}
                  className="foldie-range w-[clamp(96px,calc(16*var(--vw)),220px)] min-w-16 shrink"
                  aria-label="Fold progress"
                />
                <button
                  type="button"
                  onClick={() => {
                    setActive(null);
                    foldTo(1);
                  }}
                  className={`transition-colors hover:text-dusk ${progress === 1 ? "text-dusk" : "text-ink-soft"}`}>
                  folded
                </button>
              </div>
              <span aria-hidden className="h-6 w-px shrink-0 bg-ink-soft/25" />
              <div ref={setControls} role="toolbar" aria-label="View" className="flex shrink-0 items-center gap-0.5 max-sm:[&>[aria-label^=Zoom]]:hidden" />
            </div>
        </div>

        {/* The way back, bottom left, as in the editor: to a template of one's own in the editor, else to the templates. */}
        <div className="flex justify-start max-lg:absolute max-lg:bottom-5 max-lg:left-5 max-lg:z-10 sm:max-lg:bottom-[38px] sm:max-lg:left-10 lg:absolute lg:bottom-(--edge) lg:left-(--side)">
          <div className="pointer-events-auto">
            {template && savedId(template) ? (
              <Link href="/templates/new" onClick={() => editSaved(template)} aria-label="Change the net" className={backPill}>
                <DrawnArrow back />
                <span aria-hidden className="max-sm:hidden">Change the net</span>
              </Link>
            ) : (
              <Link href="/templates" aria-label="Templates" className={backPill}>
                <DrawnArrow back />
                <span aria-hidden className="max-sm:hidden">Templates</span>
              </Link>
            )}
          </div>
        </div>

        {/* The whole design, bottom right, as in the editor: start over and save, quietly, and the way on.
            Every change is kept as it is made; Save keeps a new design untouched so far too, and says so. */}
        {/* The row spans the width on a phone, over the way back: only its own buttons take a tap. */}
        <div className="pointer-events-none z-10 flex justify-end max-lg:order-3 lg:absolute lg:bottom-(--edge) lg:right-(--side)">
          <div ref={setExportCard} className="pointer-events-auto flex items-center gap-2 max-lg:min-h-[46px] max-sm:min-h-10">
            {/* On smaller screens start over and save stand in a column top right, beside the name. */}
            {/* Its first icon level with the name beside it */}
            <div className="flex items-center gap-2 max-lg:absolute max-lg:right-3 max-lg:top-0 max-sm:top-2 sm:max-lg:top-3 max-lg:z-10 max-lg:flex-col max-lg:gap-1 sm:max-lg:right-8 max-sm:right-2 max-sm:gap-0 max-sm:[&>button]:size-10 max-sm:[&_svg]:size-6">
            <button
              ref={startOverButton}
              type="button"
              aria-label="Start over"
              data-tip="Start over"
              aria-haspopup="dialog"
              onClick={() => setConfirming(true)}
              className={`grid size-[42px] place-items-center rounded-full text-ink transition-colors hover:bg-[#E7EDF3] hover:text-dusk ${deleteHover}`}
            >
              <EraserIcon />
            </button>
            <button
              type="button"
              aria-label={saved ? "Saved" : "Save"}
              data-tip={saved ? "Saved" : "Save"}
              onClick={saveHere}
              className={`grid size-[42px] place-items-center rounded-full transition-colors hover:bg-[#E7EDF3] hover:text-dusk ${saved ? "text-dusk" : "text-ink"}`}
            >
              <SaveIcon done={saved} />
            </button>
            {/* A phone has no fold bar: this folds the piece up again, to see it whole. */}
            <button
              type="button"
              aria-label="Fold up"
              data-tip="Fold up"
              onClick={() => {
                setActive(null);
                foldTo(1);
                setOverview((n) => n + 1);
              }}
              className={`grid size-[42px] place-items-center rounded-full transition-colors hover:bg-[#E7EDF3] hover:text-dusk sm:hidden ${progress === 1 ? "text-dusk" : "text-ink"}`}
            >
              <CubeIcon />
            </button>
            </div>
            <button
              type="button"
              className={`${nextPill} ml-2 whitespace-nowrap max-sm:h-10 max-sm:shadow-[0_10px_24px_-8px_rgba(58,56,54,0.32)]`}
              onClick={toPrint}
            >
              Print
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

      {!confirming && <PicturePaste pageId={face?.id ?? null} onPictures={pastePhotos} onFail={() => flash("That image couldn't be read")} />}
      {confirming && <StartOverDialog onKeep={closeConfirm} onStartOver={startOver} />}

      <PrintSheet net={net} design={design} />
    </div>
  );
}
