// What the user paints onto each face of a net.

import { wrap } from "./camera";
import { notePhotoShape } from "./photoShape";
import { artFrame, type Face } from "./net";
import { isLabel, LABELS, type LabelId } from "./labels";
import { isShape, LINE_GRAB, shapeOf, type ShapeId } from "./shapes";
import { acrossPage, isSticker, stickerLine, type StickerId } from "./stickers";

/** A colour to pick; `mine` where the user mixed and saved it, so they can change or delete it. */
export type Swatch = { id: string; name: string; hex: string; dark: boolean; mine?: boolean };

/** Curated colours: one ground, one ink, quiet blues, one small accent. */
export const PALETTE: Swatch[] = [
  { id: "paper", name: "Paper", hex: "#FFFFFF", dark: false },
  { id: "mist", name: "Mist", hex: "#CFD9E4", dark: false },
  { id: "dusk", name: "Dusk", hex: "#6A83A3", dark: true },
  { id: "graphite", name: "Graphite", hex: "#3A3836", dark: true },
  { id: "blush", name: "Blush", hex: "#F4B6C4", dark: false },
  { id: "butter", name: "Butter", hex: "#EFD58A", dark: false },
];

/**
 * Fonts a text can be set in. `glyph` is the font's average glyph width in
 * ems, so the box around a text fits it without a layout pass.
 * `drop` is how far (ems) the font's "Aa" sits above the middle of its line:
 * the font list moves it down by that much, so every font looks centred.
 */
export const FONTS = [
  { id: "serif", name: "Serif", family: "var(--font-playfair), serif", glyph: 0.52, drop: -0.064 },
  { id: "modern", name: "Modern", family: "var(--font-montserrat), sans-serif", glyph: 0.58, drop: -0.015 },
  { id: "round", name: "Round", family: "var(--font-nunito), sans-serif", glyph: 0.55, drop: 0.023 },
  { id: "mono", name: "Mono", family: "var(--font-space-mono), monospace", glyph: 0.62, drop: -0.036 },
  { id: "typewriter", name: "Typed", family: "var(--font-typewriter), monospace", glyph: 0.6, drop: 0.141 },
  { id: "hand", name: "Hand", family: "var(--font-swanky), cursive", glyph: 0.5, drop: 0.051 },
  { id: "sunny", name: "Sunny", family: "var(--font-sunshiney), cursive", glyph: 0.5, drop: 0.011 },
  { id: "script", name: "Script", family: "var(--font-pacifico), cursive", glyph: 0.62, drop: -0.003 },
  { id: "elegant", name: "Elegant", family: "var(--font-pinyon), cursive", glyph: 0.45, drop: 0.096 },
  { id: "ballet", name: "Ballet", family: "var(--font-ballet), cursive", glyph: 0.47, drop: 0.164 },
] as const;
export type FontId = (typeof FONTS)[number]["id"];
export const DEFAULT_FONT: FontId = "hand";

/** The font a text is set in; unknown or missing ids read as the default. */
export const fontOf = (el: { font?: string }) => FONTS.find((f) => f.id === el.font) ?? FONTS.find((f) => f.id === DEFAULT_FONT)!;

export const PATTERNS = ["none", "dots", "stars", "stripes", "checks", "ribbon", "ribbon-cross", "leaves", "hearts", "awning", "lattice", "fawn", "zebra", "tiger", "arcs", "leopard", "little-stars", "bands", "piped", "fade"] as const;
/** How wide (mm) each of an awning's stripes is: a shop box's awning has one scallop to a stripe. */
export const AWNING_STRIPE = 8;

export type PatternId = (typeof PATTERNS)[number];
/** The patterns offered: a single ribbon no longer is, but is still drawn on the designs that carry one. */
export type OfferedPattern = Exclude<PatternId, "ribbon">;
export const OFFERED_PATTERNS = PATTERNS.filter((p): p is OfferedPattern => p !== "ribbon");

/**
 * The colours a pattern brings along: the page's, taken on as the pattern is picked, and its own, each with a name for its
 * button. A colour left `null` follows the page's. A pattern not listed is drawn in one ink that suits any page.
 */
const PATTERN_COLOURS: Partial<Record<PatternId, { page: string; name?: string; inks: [name: string, hex: string | null][] }>> = {
  fawn: { page: "#A8845A", inks: [["Spots", "#F6ECDD"], ["Back", null]] },
  zebra: { page: "#F4B6C4", inks: [["Stripes", "#93374D"]] },
  tiger: { page: "#E3A661", inks: [["Fur", "#FAF0DF"], ["Stripes", "#141110"]] },
  arcs: { page: "#7C8A58", inks: [["Lines", "#DCE3BC"]] },
  leopard: { page: "#E6C9A5", inks: [["Centres", "#B27F5B"], ["Spots", "#3B2021"]] },
  "little-stars": { page: "#503A36", inks: [["Stars", "#EFD58A"]] },
  bands: { page: "#FAF1D4", inks: [["Band 1", "#F4B6C4"], ["Band 2", "#A67C69"], ["Band 3", "#BDC48C"]] },
  piped: { page: "#843444", inks: [["Stripes", "#93B4CF"], ["Edges", "#FBF4EE"]] },
  fade: { page: "#FBF3F0", name: "Top", inks: [["Bottom", "#DC5583"]] },
};
/**
 * Older patterns that got colours of their own later: written on the page as they are picked, so a page that has had one
 * from before keeps the ink it was drawn in.
 */
const LATER_COLOURS: Partial<Record<PatternId, { fill: string; inks: string[] }>> = {
  hearts: { fill: "#F4B6C4", inks: ["#93374D"] },
  checks: { fill: "#7C8A58", inks: ["#DCE3BC"] },
  leaves: { fill: "#7C8A58", inks: ["#DCE3BC"] },
  dots: { fill: "#F4B6C4", inks: ["#503A36"] },
  "ribbon-cross": { fill: "#93B4CF", inks: ["#843444"] },
  lattice: { fill: "#6A83A3", inks: ["#FAF1D4"] },
  awning: { fill: "#503A36", inks: ["#7C8A58"] },
  stars: { fill: "#EFD58A", inks: ["#FFFFFF"] },
  stripes: { fill: "#843444", inks: ["#93B4CF", "#FBF4EE"] },
};
/** How strong the ink of some of them was on those pages; they are drawn in full now. */
const FAINT: Partial<Record<PatternId, number>> = { checks: 0.35, awning: 0.9, stripes: 0.8 };
/** The colours last picked for each pattern in a design: its page's, and its own as in `FaceDesign.inks`. */
export type PatternPicks = Partial<Record<PatternId, Pick<FaceDesign, "fill" | "inks">>>;
/**
 * What picking a pattern puts on a page: the pattern in the colours last picked for it, or else the ones it comes with,
 * on the page's own colour if it brings none.
 */
export function freshPattern(pattern: PatternId, fill: string, picks: PatternPicks = {}): Pick<FaceDesign, "fill" | "pattern" | "inks"> {
  const own = picks[pattern] ?? LATER_COLOURS[pattern] ?? { fill: PATTERN_COLOURS[pattern]?.page ?? fill };
  return { pattern, fill: own.fill, inks: own.inks };
}
/** Stored picks, anything broken left out. */
export function normalizePicks(raw: unknown): PatternPicks {
  const out: PatternPicks = {};
  if (!raw || typeof raw !== "object") return out;
  for (const id of PATTERNS) {
    const v = (raw as Record<string, Partial<FaceDesign> | null | undefined>)[id];
    if (id !== "none" && v && typeof v.fill === "string" && isHex(v.fill)) out[id] = { fill: v.fill, ...readInks(v.inks) };
  }
  return out;
}
/** Stored inks, with `null` for any that is no colour; nothing where there are none. */
const readInks = (raw: unknown) => (Array.isArray(raw) ? { inks: raw.map((c) => (typeof c === "string" && isHex(c) ? c : null)) } : {});

/**
 * Something placed on a face. Positions live in the face's upright art frame
 * (see `artFrame`): millimetres from the face's middle, x to the right, y down,
 * as the face reads once folded. So the flat net, the zoomed page, the 3D
 * preview and the print all agree without converting anything.
 */
export type TextElement = {
  id: string;
  kind: "text";
  text: string;
  /** Centre of the text block, mm from the face's middle. */
  x: number;
  y: number;
  /** Font size in mm. Resizing the box scales this, nothing else. */
  size: number;
  /** Degrees, clockwise, on top of the face's own upright turn. */
  rotate: number;
  /** Fixed ink colour; left out, it picks one that reads on the face. */
  color?: string;
  /** One of `FONTS`; left out, the hand-drawn default. */
  font?: FontId;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** How the lines sit in the box; left out, centred. The box stays centred on (x, y). */
  align?: TextAlign;
};

export const TEXT_ALIGNS = ["left", "center", "right"] as const;
export type TextAlign = (typeof TEXT_ALIGNS)[number];

/** The look a text is set in, apart from its words, place, size and turn: what new text takes over from the last one. */
export type TextLook = Pick<TextElement, "font" | "color" | "bold" | "italic" | "underline" | "align">;

/** Seen in a mirror: left and right swapped, top and bottom swapped, or both; left out, neither. Swapped before it is turned. */
export type Mirrored = { flipX?: true; flipY?: true };

/** On a page with a photo: lying under it; left out, over it. */
export type Layered = { under?: true };

/** A sticker: one of `STICKERS`, drawn in a box `w` × `h` mm, centred on (x, y). */
export type StickerElement = {
  id: string;
  kind: "sticker";
  sticker: StickerId;
  x: number;
  y: number;
  /** Width and height of its box, in mm: stretched either way, its lines keep their width. */
  w: number;
  h: number;
  /** Degrees, clockwise, on top of the face's own upright turn. */
  rotate: number;
  /** Fixed ink colour; left out, it picks one that reads on the face. */
  color?: string;
  /** Width of its lines in mm; left out, it goes by the sticker's size. */
  line?: number;
} & Mirrored;

/**
 * A text sticker: one of `LABELS`, w × h mm, centred on (x, y), with words inside. The words are
 * set to fit: as large as the label's inside allows, centred, smaller the more there are. They may
 * be left out, leaving the label empty.
 */
export type LabelElement = {
  id: string;
  kind: "label";
  label: LabelId;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: number;
  /** Ink for the outline and the words; left out, one that reads on the face. */
  color?: string;
  /** Width of the outline in mm; left out, it goes by the label's size, as a sticker's line does. */
  line?: number;
  /** One of `FONTS`; left out, the hand-drawn default. */
  font?: FontId;
};

/**
 * A shape: one of `SHAPES`, drawn for a box `w` × `h` mm, centred on (x, y). Filled, outlined or
 * both; never neither. Its outline keeps its width however the shape is sized or stretched.
 */
export type ShapeElement = {
  id: string;
  kind: "shape";
  shape: ShapeId;
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: number;
  /** Ink for the outline; left out, one that reads on the face. */
  color?: string;
  /** Filled inside; left out, not. */
  filled?: boolean;
  /** Colour inside, when filled; left out, the ink that reads on the face. */
  fill?: string;
  /** `false` leaves the outline off, for a filled shape; left out, it is drawn. */
  outline?: false;
  /** Width of the outline in mm; left out, it goes by the shape's size, as a sticker's line does. */
  line?: number;
  /** How round its corners are, in mm, where it has corners; left out, sharp. */
  radius?: number;
};

/** How a shape is drawn, apart from its kind, place, size and turn: what the bar over the stage sets. */
export type ShapeLook = Pick<ShapeElement, "color" | "filled" | "fill" | "outline" | "line" | "radius">;

/** What the bar over the stage sets on the picked element: a text's look, or a shape's. */
export type ElementStyle = TextLook & Partial<ShapeLook>;

/**
 * One more photo on a page that has one already: `image` stretched to its box, w × h mm, centred on (x, y); with a `crop`,
 * the box holds that part of the picture alone. A page's first photo is its `image`, with a place of its own (`PhotoPlace`).
 */
export type PhotoElement = {
  id: string;
  kind: "photo";
  image: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: number;
  crop?: Crop;
} & Mirrored;

export type FaceElement = (TextElement | StickerElement | LabelElement | ShapeElement | PhotoElement) & Layered;

/** Elements with words in them, to write in: texts and text stickers. */
export const hasWords = (el: FaceElement): el is TextElement | LabelElement => el.kind === "text" || el.kind === "label";

/**
 * Where a page's photo sits, in the face's upright frame: its middle (mm from
 * the face's middle), its size as a share of the face's own box, and its turn
 * in degrees, clockwise; `sideways`, that box has its width and height swapped.
 * Pulled wider or taller alone, `wide` and `tall` say how many times;
 * the picture is stretched with its box. With neither, from before photos had their own shape, it is
 * cut to the box instead.
 * `crop` is the part of the picture that shows, filling the box; left out, all of it.
 * Left out, the photo covers the face.
 */
export type PhotoPlace = { x: number; y: number; scale: number; rotate: number; sideways?: true; wide?: number; tall?: number; crop?: Crop } & Mirrored;

/** A part of a picture, as shares of its width and height from its top left, before it is mirrored. */
export type Crop = { x: number; y: number; w: number; h: number };

export const PHOTO_COVER: PhotoPlace = { x: 0, y: 0, scale: 1, rotate: 0 };

/** The id the photo goes by when it is the picked thing on a page. */
export const PHOTO_ID = "photo";

export type FaceDesign = {
  fill: string;
  pattern: PatternId;
  /** Colours picked for the pattern, in its own order (see `patternColours`); `null` or left out, the one it comes with. */
  inks?: (string | null)[];
  /** Degrees the pattern is laid, clockwise, from the page's own way up; left out, it runs with it. */
  patternTurn?: number;
  image?: string;
  /** Where the photo sits; left out, it covers the face. */
  photo?: PhotoPlace;
  /** Drawn in order: later ones sit on top. The photo lies between those marked `under` and the rest (see `layersAround`). */
  elements: FaceElement[];
};

export type Design = Record<string, FaceDesign>;

export const BLANK_FACE: FaceDesign = { fill: "#FFFFFF", pattern: "none", elements: [] };

/** Every face empty and plain paper (the Paper swatch's white), as the design is after starting over. */
export function blankDesign(faces: { id: string }[]): Design {
  return Object.fromEntries(faces.map((f) => [f.id, { ...BLANK_FACE, elements: [] }]));
}

export function newElementId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** `el` laid the right way up for a page shown turned `turn` degrees clockwise. */
export const laidTo = <T extends FaceElement>(el: T, turn: number): T => (turn ? { ...el, rotate: wrap(-turn) } : el);

/** A text block placed where a face's single line of text used to sit, sized to fit the face. */
export function textOn(face: Face, text: string, id = newElementId(), font?: FontId): TextElement {
  const { w, h, rot } = artFrame(face);
  const triangle = face.points.length === 3;
  return {
    id,
    kind: "text",
    text,
    x: 0,
    y: triangle && rot === 0 ? h * 0.12 : 0,
    size: Math.max(4, Math.min(w, h) * (triangle ? 0.13 : 0.17)),
    rotate: 0,
    ...(font && font !== DEFAULT_FONT ? { font } : {}),
  };
}

/**
 * A sticker in the middle of a face, a third of its shorter side across; nudged down on an upright triangle, as text is.
 * One drawn to run across a page is as wide as the face. All as the page shows turned `turn` degrees clockwise.
 */
export function stickerOn(face: Face, sticker: StickerId, id = newElementId(), turn = 0): StickerElement {
  const { w, h, rot } = artFrame(face);
  const triangle = face.points.length === 3;
  const size = Math.max(6, Math.min(w, h) * (triangle ? 0.28 : 0.34));
  const across = acrossPage(sticker);
  const wide = Math.round(turn / 90) % 2 ? h : w;
  const [sw, sh] = across ? [wide, wide * across] : [size, size];
  return laidTo({ id, kind: "sticker", sticker, x: 0, y: triangle && rot === 0 ? h * 0.12 : 0, w: sw, h: sh, rotate: 0 }, turn);
}

/** A text sticker in the middle of a face, a little over half its shorter side across. */
export function labelOn(face: Face, label: LabelId, text = "your text", id = newElementId()): LabelElement {
  const { w, h, rot } = artFrame(face);
  const triangle = face.points.length === 3;
  const across = Math.max(12, Math.min(w, h) * (triangle ? 0.5 : 0.62));
  const aspect = LABELS.find((l) => l.id === label)?.aspect ?? 0.5;
  return { id, kind: "label", label, text, x: 0, y: triangle && rot === 0 ? h * 0.12 : 0, w: across, h: across * aspect, rotate: 0 };
}

/** A shape in the middle of a face, outlined, a third of its shorter side across; nudged down on an upright triangle, as text is. */
export function shapeOn(face: Face, shape: ShapeId, id = newElementId()): ShapeElement {
  const { w, h, rot } = artFrame(face);
  const triangle = face.points.length === 3;
  const across = Math.max(6, Math.min(w, h) * (triangle ? 0.28 : 0.34));
  const { aspect, open } = shapeOf(shape);
  const at = { id, kind: "shape", shape, x: 0, y: triangle && rot === 0 ? h * 0.12 : 0, w: across, rotate: 0 } as const;
  // A line is as bold as the outline of a square put on beside it, and stays so however long it is pulled.
  return open ? { ...at, h: LINE_GRAB, line: stickerLine(across, across) } : { ...at, h: across * aspect };
}

/** How wide a text sticker's outline is drawn, in mm: as set, else as a sticker's as large. */
export const labelLine = (el: Pick<LabelElement, "w" | "h" | "line">) => el.line ?? stickerLine(el.w, el.h);

/** How wide a shape's outline is drawn, in mm: as set, else as a sticker's as large; none when it is left off. */
export const shapeLine = (el: Pick<ShapeElement, "w" | "h" | "outline" | "line">) => (el.outline === false ? 0 : (el.line ?? stickerLine(el.w, el.h)));

/**
 * Bring a stored design up to the current shape. Designs saved before
 * elements existed carry a plain `text` string per face; it becomes one text
 * element. Unknown or broken entries fall back to a blank face.
 */
export function normalizeDesign(raw: unknown, faces: Face[]): Design {
  const out: Design = {};
  if (!raw || typeof raw !== "object") return out;
  const byId = new Map(faces.map((f) => [f.id, f]));
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const v = value as Partial<FaceDesign> & { text?: unknown };
    const elements = Array.isArray(v.elements) ? v.elements.filter(isElement).map((e) => (e.kind === "photo" ? cropRead(e) : e)) : [];
    const face = byId.get(id);
    if (typeof v.text === "string" && v.text.trim() && face && !Array.isArray(v.elements))
      elements.push(textOn(face, v.text, `${id}-text`));
    out[id] = {
      fill: typeof v.fill === "string" ? renamedFill(v.fill) : BLANK_FACE.fill,
      pattern: PATTERNS.includes(v.pattern as PatternId) ? (v.pattern as PatternId) : "none",
      ...readInks(v.inks),
      ...(Number.isFinite(v.patternTurn) ? { patternTurn: v.patternTurn } : {}),
      ...(typeof v.image === "string" ? { image: v.image } : {}),
      ...(isPlace(v.photo) ? { photo: cropRead(v.photo) } : {}),
      elements,
    };
  }
  return out;
}

/** Blush was a paler pink before; designs saved with it get today's Blush. */
const renamedFill = (hex: string) => (hex.toUpperCase() === "#F2C4CE" ? "#F4B6C4" : hex);

function isPlace(p: unknown): p is PhotoPlace {
  if (!p || typeof p !== "object") return false;
  const q = p as Partial<PhotoPlace>;
  const { wide = 1, tall = 1 } = q;
  return [q.x, q.y, q.scale, q.rotate, wide, tall].every((n) => typeof n === "number" && Number.isFinite(n)) && q.scale! > 0 && wide > 0 && tall > 0;
}

/** A stored photo or its place, without its crop where that is no part of a picture. */
function cropRead<T extends { crop?: Crop }>(place: T): T {
  if (place.crop === undefined || isCrop(place.crop)) return place;
  const rest = { ...place };
  delete rest.crop;
  return rest;
}

function isCrop(c: unknown): c is Crop {
  if (!c || typeof c !== "object") return false;
  const { x, y, w, h } = c as Crop;
  // Sums of shares may come out a hair over the whole.
  const over = 1 + 1e-6;
  return [x, y, w, h].every((n) => typeof n === "number" && Number.isFinite(n)) && x >= -1e-6 && y >= -1e-6 && w > 0 && h > 0 && x + w <= over && y + h <= over;
}

function isElement(e: unknown): e is FaceElement {
  if (!e || typeof e !== "object") return false;
  const t = e as Partial<TextElement> & Partial<StickerElement>;
  const num = (...ns: unknown[]) => ns.every((n) => typeof n === "number" && Number.isFinite(n));
  if (typeof t.id !== "string" || !num(t.x, t.y, t.rotate)) return false;
  if (t.kind === "text") return typeof t.text === "string" && num(t.size);
  const boxed = num(t.w, t.h) && t.w! > 0 && t.h! > 0;
  const { line } = e as { line?: unknown };
  if (line !== undefined && !(num(line) && (line as number) > 0)) return false;
  if (t.kind === "label") return boxed && isLabel((e as Partial<LabelElement>).label) && typeof t.text === "string";
  if (t.kind === "photo") return boxed && typeof (e as Partial<PhotoElement>).image === "string";
  if (t.kind === "shape") {
    const sh = e as Partial<ShapeElement>;
    return boxed && isShape(sh.shape) && (sh.radius === undefined || (num(sh.radius) && sh.radius >= 0));
  }
  return t.kind === "sticker" && isSticker(t.sticker) && boxed;
}

/** A palette colour as it is, or any other `#rrggbb` read as dark or light by its luminance. */
export function swatchFor(hex: string): Swatch {
  const known = PALETTE.find((s) => s.hex.toLowerCase() === hex.toLowerCase());
  if (known) return known;
  if (!isHex(hex)) return PALETTE[0];
  return { id: hex.toLowerCase(), name: hex.toUpperCase(), hex: hex.toUpperCase(), dark: luminance(hex) < 0.36 };
}

export const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);

/** Relative luminance (WCAG) of a `#rrggbb` colour, 0 black to 1 white. */
export function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * The marker that highlights text written in `ink`: blush, unless the ink is too close to it to
 * read on it; then a deeper pink under pale ink (blush, butter, paper…) and a paler one under darker ink.
 */
export function markFor(ink: string) {
  const BLUSH = "#F4B6C4";
  if (!isHex(ink) || contrast(ink, BLUSH) >= 2) return BLUSH;
  return luminance(ink) >= luminance(BLUSH) * 0.8 ? "#C9557A" : "#FCE4EA";
}

/** Colour for patterns and text drawn on top of a fill. */
export function inkOn(hex: string) {
  return swatchFor(hex).dark ? "#FFFFFF" : "#3A3836";
}
export function accentOn(hex: string) {
  return swatchFor(hex).dark ? "rgba(255,255,255,0.75)" : "#6A83A3";
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (rgb: number[]) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
/** The colour `by` of the way (0 to 1) from one `#rrggbb` to another; the other where either is not written so. */
export function mixed(from: string, to: string, by: number) {
  if (!isHex(from) || !isHex(to)) return to;
  const b = channels(to);
  return hexOf(channels(from).map((v, i) => v + (b[i] - v) * by));
}
/** A page's colour in a much deeper tone of itself. */
const deepOf = (hex: string) => (isHex(hex) ? hexOf(channels(hex).map((v) => v + 0.7 * (255 * (v / 255) ** 2.25 - v))) : hex);

/** A colour in use on a page: `css` as it is drawn, `hex` as it looks. */
export type PatternColour = { name: string; hex: string; css: string };
/** The colours in use in a page's background: the page's own first, then its pattern's. */
export function patternColours({ fill, pattern, inks }: Pick<FaceDesign, "fill" | "pattern" | "inks">): PatternColour[] {
  const own = PATTERN_COLOURS[pattern];
  const base = { name: own?.name ?? "Page", hex: fill, css: fill };
  if (pattern === "none") return [base];
  if (!own) {
    // Only the stripes come in more than one ink.
    const picked = inks?.filter((c) => c !== null) ?? [];
    if (picked.length) return [base, ...picked.map((c, i) => ({ name: picked.length > 1 ? `Stripe ${i + 1}` : "Pattern", hex: c, css: c }))];
    const hex = swatchFor(fill).dark ? mixed(fill, "#FFFFFF", 0.75) : accentOn(fill);
    const faint = mixed(fill, hex, FAINT[pattern] ?? 1);
    return [base, { name: "Pattern", hex: faint, css: pattern in FAINT ? faint : accentOn(fill) }];
  }
  return [base, ...own.inks.map(([name, hex], i) => { const c = inks?.[i] ?? hex ?? deepOf(fill); return { name, hex: c, css: c }; })];
}

// ---------------------------------------------------------------------------
// Local persistence

export const CUSTOM_NET_KEY = "foldie:custom-net";
const COLOURS_KEY = "foldie:colours";

/** How many mixed colours are kept: saving one more lets the oldest go. */
export const MAX_COLOURS = 20;

/** Colours the user mixed and saved, newest first. */
export function loadColours(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(COLOURS_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((c): c is string => typeof c === "string" && isHex(c)) : [];
  } catch {
    return [];
  }
}

export function saveColours(colours: string[]) {
  try {
    localStorage.setItem(COLOURS_KEY, JSON.stringify(colours));
  } catch {
    // Not kept past this visit; the colours still work now.
  }
}

/** How long a see-through picture's data: URL may get, so one of them doesn't take up what many photos could. */
const SEE_THROUGH_MAX = 900_000;

/** Whether a photo read by `readImage` lets the page show through: only those are kept in a type that can. */
export const isSeeThrough = (image: string) => /^data:image\/(webp|png)/.test(image);

/** Whether a photo is a template's grey stand-in, there to be swapped for one of the user's own: a drawing, which no photo read is. */
export const isStandIn = (image: string) => image.startsWith("data:image/svg+xml");

/** Read an image file and shrink it to what print needs: 1100 px across a playing card is over 300 dpi. What is see-through in it stays so. */
export async function readImage(file: File, maxSide = 1100): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const draw = (side: number) => {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    draw(maxSide);
    // A JPEG is the smallest, but paints everything see-through black.
    if (!hasSeeThrough(ctx.getImageData(0, 0, canvas.width, canvas.height).data)) {
      const photo = canvas.toDataURL("image/jpeg", 0.85);
      notePhotoShape(photo, canvas.width / canvas.height);
      return photo;
    }
    // Safari can't write WebP and gives a PNG instead, which may be many times as large.
    let read = canvas.toDataURL("image/webp", 0.85);
    for (let side = Math.max(canvas.width, canvas.height) * 0.8; read.length > SEE_THROUGH_MAX && side > 200; side *= 0.8) {
      draw(side);
      read = canvas.toDataURL("image/webp", 0.85);
    }
    notePhotoShape(read, canvas.width / canvas.height);
    return read;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function hasSeeThrough(rgba: Uint8ClampedArray) {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 250) return true;
  return false;
}
