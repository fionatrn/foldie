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
  it("is a built-in template, in four pieces: the booth, its sign, its curtain and a photo strip", () => {
    expect(booth.name).toBe("Photo booth");
    expect(netPieces(booth).map((p) => p.name)).toEqual(["Booth", "Sign", "Curtain", "Photo strip"]);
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
    for (const p of corners("curtain")) expect(Math.abs(p[1] - frontY)).toBeLessThan(0.5);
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

  it("comes with a design: a sign that says so, a green curtain and the booth's front decorated", () => {
    const design = exampleDesign("photo-booth");
    const sign = design["sign-front"].elements.find((e) => e.kind === "text");
    expect(sign && "text" in sign && sign.text).toMatch(/photo booth/i);
    expect(design.curtain.elements.filter((e) => e.kind === "sticker" && e.sticker === "drape").length).toBeGreaterThan(1);
    const front = design.front.elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker] : []));
    expect(front).toEqual(expect.arrayContaining(["notes", "photo-strip", "mirror"]));
  });
});
