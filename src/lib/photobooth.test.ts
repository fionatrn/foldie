import { describe, expect, it } from "vitest";
import { apply, foldTransforms, type Vec2, type Vec3 } from "./net";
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
  it("is a built-in template in four pieces: the booth with its sign, the cabin set into it, the curtain and the photo strip", () => {
    expect(booth.name).toBe("Photo booth");
    expect(netPieces(booth).map((p) => p.name)).toEqual(["Booth", "Cabin", "Curtain", "Photo strip"]);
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

  it("has a cabin: an opening in the front down to the floor, walls inside, a seat at the back and room above it", () => {
    const n = (face: string) => {
      const m = folded.get(face)!;
      return [m[2], m[6], m[10]].map((v) => Math.round(v * 1000) / 1000 + 0);
    };
    const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
    const front = n("front");
    const frontY = corners("front")[0][1];
    /** How far behind the front a point lies. */
    const behind = (p: Vec3) => (frontY - p[1]) * Math.sign(front[1]);
    // The front is cut away for the opening, down to the floor: its outline steps in and up.
    expect(booth.faces.find((f) => f.id === "front")!.points.length).toBe(8);
    // The cabin's back stands parallel to the front, well inside the booth.
    expect(n("cabin-back")).toEqual(front);
    for (const p of corners("cabin-back")) expect(behind(p)).toBeGreaterThan(15);
    // Its walls and ceiling reach from its back to the front.
    for (const id of ["cabin-left", "cabin-right", "cabin-top"]) {
      expect(Math.abs(dot(n(id), front))).toBeLessThan(1e-6);
      expect(Math.min(...corners(id).map(behind))).toBeLessThan(0.5);
    }
    // The seat: a level top, its front standing on the floor, as high as the grey block was.
    expect(Math.abs(n("seat-top")[2])).toBeCloseTo(1, 5);
    expect(n("seat-front")).toEqual(front);
    expect(Math.min(...corners("seat-front").map((p) => -p[2]))).toBeCloseTo(0, 3);
    const seat = top("seat-top");
    expect(seat).toBeGreaterThan(10);
    // Room above it: the cabin's ceiling is well above the seat.
    expect(top("cabin-top") - seat).toBeGreaterThan(30);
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
    const base = corners("base");
    const outward = Math.sign(frontY - base.reduce((sum, p) => sum + p[1], 0) / base.length);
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
    // A grey band along the top of the front and both sides.
    for (const face of ["front", "left", "right"]) expect(stickers(face)).toContain("panel");
    // The seat is the grey block.
    expect(design["seat-front"].fill).toBe(design["seat-top"].fill);
    expect(design["sign-front"].fill).toBe("#2F2E2C");
    expect(stickers("sign-front")).toContain("panel");
    expect(words("sign-front").join(" ")).toMatch(/photo booth/i);
    expect(stickers("front")).toEqual(expect.arrayContaining(["steps", "photo-squares", "oval-fill", "shine"]));
    expect(words("front").join(" ")).toMatch(/pick up photos/i);
    expect(stickers("curtain").filter((s) => s === "drape").length).toBeGreaterThan(1);
  });
});
