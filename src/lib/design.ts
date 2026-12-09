// What the user paints onto each face of a net.

export type Swatch = { id: string; name: string; hex: string; dark: boolean };

/** Curated colours: one ground, one ink, quiet blues, one small accent. */
export const PALETTE: Swatch[] = [
  { id: "paper", name: "Paper", hex: "#FFFFFF", dark: false },
  { id: "mist", name: "Mist", hex: "#CFD9E4", dark: false },
  { id: "dusk", name: "Dusk", hex: "#6A83A3", dark: true },
  { id: "graphite", name: "Graphite", hex: "#3A3836", dark: true },
  { id: "blush", name: "Blush", hex: "#EBD9D6", dark: false },
  { id: "butter", name: "Butter", hex: "#EFD58A", dark: false },
];

export const PATTERNS = ["none", "dots", "stars", "stripes", "checks", "ribbon", "ribbon-cross"] as const;
export type PatternId = (typeof PATTERNS)[number];

export type FaceDesign = {
  fill: string;
  pattern: PatternId;
  image?: string;
  text?: string;
};

export type Design = Record<string, FaceDesign>;

export const BLANK_FACE: FaceDesign = { fill: "#FFFFFF", pattern: "none" };

export function swatchFor(hex: string): Swatch {
  return PALETTE.find((s) => s.hex.toLowerCase() === hex.toLowerCase()) ?? PALETTE[0];
}

/** Colour for patterns and text drawn on top of a fill. */
export function inkOn(hex: string) {
  return swatchFor(hex).dark ? "#FFFFFF" : "#3A3836";
}
export function accentOn(hex: string) {
  return swatchFor(hex).dark ? "rgba(255,255,255,0.75)" : "#6A83A3";
}

// ---------------------------------------------------------------------------
// Local persistence

const designKey = (slug: string) => `foldie:design:${slug}`;
export const CUSTOM_NET_KEY = "foldie:custom-net";

export function loadDesign(slug: string): Design | null {
  try {
    const raw = localStorage.getItem(designKey(slug));
    return raw ? (JSON.parse(raw) as Design) : null;
  } catch {
    return null;
  }
}

export function saveDesign(slug: string, design: Design): boolean {
  try {
    localStorage.setItem(designKey(slug), JSON.stringify(design));
    return true;
  } catch {
    return false;
  }
}

export function clearDesign(slug: string) {
  localStorage.removeItem(designKey(slug));
}

/** Read an image file and shrink it so a handful fit into local storage. */
export async function readImage(file: File, maxSide = 1100): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
