import { describe, expect, it } from "vitest";
import { apply, foldTransforms, foldedSize, type Vec2, type Vec3 } from "./net";
import { DEFAULT_PAPER, fitsOn } from "./paper";
import { netPieces } from "./pieces";
import { printSheets } from "./sheets";
import { exampleDesign, getTemplate } from "./templates";

const booth = getTemplate("photo-booth")!;
const folded = foldTransforms(booth, 1);
/** Where corner p of page `face` lies once folded. */
const world = (face: string, p: Vec2): Vec3 => apply(folded.get(face)!, [p[0], p[1], 0]);
const corners = (face: string) => booth.faces.find((f) => f.id === face)!.points.map((p) => world(face, p));
/** The highest (z) any corner of the page reaches; the body's walls rise towards −z from its base. */
const top = (face: string) => Math.max(...corners(face).map((p) => -p[2]));

describe("photo booth", () => {
  it("is a built-in template, in pieces as the booth in the picture: the booth, its sign and every part glued on", () => {
    expect(booth.name).toBe("Photo booth");
    expect(netPieces(booth).map((p) => p.name)).toEqual([
      "Booth",
      "Sign",
      "Sign panel",
      "Band",
      "Curtain",
      "Lower panel",
      "Instructions",
      "Sample strip 1",
      "Sample strip 2",
      "Sample strip 3",
      "Mirror",
      "Photo strip",
      "Latch",
    ]);
  });

  it("wraps the grey band round the top of the front and both sides, just outside them", () => {
    for (const [band, wall] of [["band-left", "left"], ["band-right", "right"], ["band", "front"]]) {
      const n = (face: string) => {
        const m = folded.get(face)!;
        return [m[2], m[6], m[10]];
      };
      const [a, b] = [n(band), n(wall)];
      expect(Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2])).toBeCloseTo(1, 5);
    }
    // At the top of the booth.
    expect(Math.abs(top("band") - top("front"))).toBeLessThan(1);
  });

  it("curls the photo strip down as it comes out of the slot", () => {
    const slope = (face: string) => {
      const m = folded.get(face)!;
      // How steeply the segment runs down: its own down (+y) direction's fall in z.
      return Math.abs(m[9]);
    };
    expect(slope("strip-3")).toBeGreaterThan(slope("strip"));
  });

  it("stands the sign on the booth's roof, above it", () => {
    const roof = top("lid");
    for (const face of netPieces(booth)[1].faces) expect(Math.min(...corners(face).map((p) => -p[2]))).toBeGreaterThanOrEqual(roof - 0.01);
    expect(top("sign-front")).toBeGreaterThan(roof + 10);
  });

  it("hangs the curtain flat on the front, and leans the strip out of the slot on it", () => {
    const front = corners("front");
    const frontY = front[0][1];
    // The front stands in one plane (y), the curtain a hair in front of it.
    for (const p of corners("curtain")) expect(Math.abs(p[1] - frontY)).toBeLessThan(0.7);
    const slot = booth.lines!.find((l) => l.face === "front" && l.kind === "slit")!;
    const mid: Vec2 = [(slot.a[0] + slot.b[0]) / 2, (slot.a[1] + slot.b[1]) / 2];
    const strip = corners("strip");
    // Its top edge in the slot; its foot well out in front of the booth.
    expect(Math.min(...strip.map((p) => Math.hypot(p[0] - world("front", mid)[0], p[1] - world("front", mid)[1], p[2] - world("front", mid)[2])))).toBeLessThan(15);
    // Out is away from the middle of the base.
    const base = corners("base");
    const outward = Math.sign(frontY - base.reduce((sum, p) => sum + p[1], 0) / base.length);
    expect(Math.max(...strip.map((p) => (p[1] - frontY) * outward))).toBeGreaterThan(15);
  });

  it("folds to a little booth about 9 × 5 × 10 cm, sign included", () => {
    const [w, d, h] = foldedSize(booth);
    expect(w).toBeGreaterThan(80);
    expect(w).toBeLessThan(110);
    expect(d).toBeGreaterThan(40);
    expect(h).toBeGreaterThan(90);
  });

  it("prints at its own size on A4, on two sheets at most", () => {
    expect(fitsOn(booth, 1, DEFAULT_PAPER)).toBe(true);
    expect(printSheets(booth, 1, DEFAULT_PAPER).length).toBeLessThanOrEqual(2);
  });

  it("comes with a design as in the picture: the sign, the green curtain, sample strips, the striped mirror, the steps", () => {
    const design = exampleDesign("photo-booth");
    const words = (face: string) => design[face].elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    const stickers = (face: string) => design[face].elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker] : []));
    expect(words("sign-panel").join(" ")).toMatch(/photo booth/i);
    expect(stickers("curtain").filter((s) => s === "drape").length).toBeGreaterThan(1);
    expect(stickers("sample-1")).toContain("photo-squares");
    expect(stickers("mirror")).toContain("shine");
    expect(stickers("instructions")).toContain("steps");
    expect(words("front").join(" ")).toMatch(/pick up photos/i);
  });
});
