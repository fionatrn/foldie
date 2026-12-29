import { describe, expect, it } from "vitest";
import { photoBox } from "./elements";
import { flapPolygons, isFlap, withFlaps } from "./flaps";
import { apply, artFrame, classifyEdges, foldTransforms, tabOf, type Vec2, type Vec3 } from "./net";
import { DEFAULT_PAPER, fitsOn } from "./paper";
import { netPieces } from "./pieces";
import { printSheets } from "./sheets";
import { exampleDesign, getTemplate, overlap } from "./templates";

const booth = getTemplate("photo-booth")!;
const folded = foldTransforms(booth, 1);
/** Where corner p of page `face` lies once folded. */
const world = (face: string, p: Vec2): Vec3 => apply(folded.get(face)!, [p[0], p[1], 0]);
const corners = (face: string) => booth.faces.find((f) => f.id === face)!.points.map((p) => world(face, p));
/** The highest (z) any corner of the page reaches; the body's walls rise towards −z from its base. */
const top = (face: string) => Math.max(...corners(face).map((p) => -p[2]));

describe("photo booth", () => {
  it("is a built-in template in three pieces: the booth with its sign, the curtain and the photo strip", () => {
    expect(booth.name).toBe("Photo booth");
    expect(netPieces(booth).map((p) => p.name)).toEqual(["Booth", "Curtain", "Photo strip"]);
  });

  it("grows the sign straight out of the booth: its front the front wall carried on up, with no bottom of its own", () => {
    const [main] = netPieces(booth);
    for (const id of ["sign-front", "sign-top", "sign-back", "sign-left", "sign-right"]) expect(main.faces).toContain(id);
    expect(booth.faces.some((f) => f.id === "sign-base")).toBe(false);
    // Flush with the front, standing above the roof.
    const n = (face: string) => {
      const m = folded.get(face)!;
      return [m[2], m[6], m[10]].map((v) => Math.round(v * 1000) / 1000 + 0);
    };
    expect(n("sign-front")).toEqual(n("front"));
    expect(top("sign-front")).toBeGreaterThan(top("lid") + 10);
    expect(Math.min(...corners("sign-back").map((p) => -p[2]))).toBeCloseTo(top("lid"), 5);
  });

  it("closes below with a snap-lock: a flap on the foot of each wall, no page of its own", () => {
    expect(booth.faces.map((f) => f.id)).not.toContain("base");
    const parts = booth.tabs.filter((t) => t.kind === "snap").map((t) => [t.face, t.part]);
    // The recess and the tongue on the two long walls, across from each other; a hook on either side.
    expect(parts.sort()).toEqual([["back", "notch"], ["front", "tongue"], ["left", "side"], ["right", "side"]]);
    // Folded, all four lie on the floor.
    const net = withFlaps(booth);
    const t = foldTransforms(net, 1);
    const floor = net.faces.filter((f) => isFlap(f.id) && booth.tabs.some((tab) => tab.kind === "snap" && f.id.startsWith(`${tab.face}~${tab.edge}`)));
    expect(new Set(floor.map((f) => f.id.split("~")[0]))).toEqual(new Set(["front", "back", "left", "right"]));
    for (const f of floor) for (const p of f.points) expect(Math.abs(apply(t.get(f.id)!, [p[0], p[1], 0])[2]), f.id).toBeLessThan(0.1);
  });

  it("stands on its foot, 70 × 38 mm and 64 tall under its sign, its walls closed all round and under the roof", () => {
    for (const id of ["front", "right", "back", "left"]) {
      expect(Math.min(...corners(id).map((p) => -p[2])), id).toBeCloseTo(0, 5);
      expect(top(id), id).toBeCloseTo(64, 5);
    }
    for (const p of corners("lid")) expect(-p[2]).toBeCloseTo(64, 5);
    const span = (i: 0 | 1) => {
      const all = ["front", "right", "back", "left"].flatMap(corners).map((p) => p[i]);
      return Math.max(...all) - Math.min(...all);
    };
    expect([span(0), span(1)].map((v) => Math.round(v * 100) / 100)).toEqual([70, 38]);
    // Every corner of the roof is one of the front's or the back's top corners.
    const under = [...corners("front"), ...corners("back")];
    for (const p of corners("lid")) expect(Math.min(...under.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))).toBeLessThan(0.01);
  });

  it("lies flat with no page or flap over another", () => {
    const faces = new Map(booth.faces.map((f) => [f.id, f]));
    const shapes: [string, Vec2[]][] = [
      ...booth.faces.map((f): [string, Vec2[]] => [f.id, f.points]),
      ...classifyEdges(booth)
        .filter((e) => e.kind === "tab")
        .flatMap((e) => flapPolygons(faces.get(e.face)!, tabOf(booth, e), e.a, e.b).map((p): [string, Vec2[]] => [`${e.face}~${e.edge}`, p])),
    ];
    const over = shapes.flatMap(([a, p], i) => shapes.slice(i + 1).flatMap(([b, q]) => (overlap(p, q) ? [`${a} over ${b}`] : [])));
    expect(over).toEqual([]);
  });

  it("curls the photo strip down as it comes out of the slot", () => {
    const slope = (face: string) => Math.abs(folded.get(face)![9]);
    expect(slope("strip-3")).toBeGreaterThan(slope("strip"));
  });

  it("hangs the curtain flat on the front, and leans the strip out of the slot on it", () => {
    const frontY = corners("front")[0][1];
    for (const p of corners("curtain")) expect(Math.abs(p[1] - frontY)).toBeLessThan(0.7);
    const slot = booth.lines!.find((l) => l.face === "front" && l.kind === "slit")!;
    const mid = world("front", [(slot.a[0] + slot.b[0]) / 2, (slot.a[1] + slot.b[1]) / 2]);
    const strip = ["strip", "strip-2", "strip-3"].flatMap(corners);
    expect(Math.min(...strip.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2])))).toBeLessThan(15);
    const outward = Math.sign(frontY - corners("back")[0][1]);
    expect(Math.max(...strip.map((p) => (p[1] - frontY) * outward))).toBeGreaterThan(15);
  });

  it("prints at its own size on A4, on two sheets at most", () => {
    expect(fitsOn(booth, 1, DEFAULT_PAPER)).toBe(true);
    expect(printSheets(booth, 1, DEFAULT_PAPER).length).toBeLessThanOrEqual(2);
  });

  it("prints the rest as design: the grey band, the sign's white panel, the instructions, sample strips and mirror", () => {
    const design = exampleDesign("photo-booth");
    const stickers = (face: string) => design[face].elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker] : []));
    const words = (face: string) => design[face].elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    const shapes = (face: string) => design[face].elements.flatMap((e) => (e.kind === "shape" ? [e.shape] : []));
    // Plain areas are shapes: a grey band along the top of the front and both sides.
    for (const face of ["front", "left", "right"]) expect(shapes(face)).toContain("square");
    expect(design["sign-front"].fill).toBe("#2F2E2C");
    expect(shapes("sign-front")).toEqual(["square"]);
    expect(words("sign-front").join(" ")).toMatch(/photo booth/i);
    // Each a sticker of its own, not shapes stacked on one another.
    expect(stickers("front").filter((s) => s === "sample-strip")).toHaveLength(3);
    expect(stickers("front")).toEqual(expect.arrayContaining(["instructions", "mirror-shine"]));
    // The band and the grey panel under the curtain.
    expect(shapes("front")).toEqual(["square", "square"]);
    expect(stickers("right")).toEqual(["latch"]);
    expect(words("front").join(" ")).toMatch(/pick up photos/i);
    expect(stickers("curtain").filter((s) => s === "drape").length).toBeGreaterThan(1);
  });

  it("puts a grey placeholder photo in each of the strip's three frames, all the same size, to swap for a photo of your own", () => {
    const design = exampleDesign("photo-booth");
    const frames = booth.faces.filter((f) => f.id.startsWith("strip"));
    expect(frames).toHaveLength(3);
    const heights = frames.map((f) => {
      const page = design[f.id];
      expect(page.image).toMatch(/^data:image\//);
      expect(page.photo!.scale).toBeLessThan(1);
      expect(page.elements).toEqual([]);
      return photoBox(page.photo!, artFrame(f)).h;
    });
    expect(new Set(heights).size).toBe(1);
  });
});
