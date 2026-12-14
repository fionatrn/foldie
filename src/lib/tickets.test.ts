import { describe, expect, it } from "vitest";
import { apply, foldTransforms, type Vec2, type Vec3 } from "./net";
import { DEFAULT_PAPER, fitsOn } from "./paper";
import { netPieces } from "./pieces";
import { printSheets } from "./sheets";
import { exampleDesign, getTemplate } from "./templates";

const dispenser = getTemplate("ticket-dispenser")!;
const folded = foldTransforms(dispenser, 1);
const world = (face: string, p: Vec2): Vec3 => apply(folded.get(face)!, [p[0], p[1], 0]);
const faceOf = (id: string) => dispenser.faces.find((f) => f.id === id)!;
const corners = (face: string) => faceOf(face).points.map((p) => world(face, p));
const normal = (face: string) => {
  const m = folded.get(face)!;
  return [m[2], m[6], m[10]];
};

describe("ticket dispenser", () => {
  it("is a built-in template: the dispenser, and strips of tickets to tear off", () => {
    expect(dispenser.name).toBe("Ticket dispenser");
    expect(netPieces(dispenser).map((p) => p.name)).toEqual(["Dispenser", "Tickets 1", "Tickets 2", "Tickets 3", "Tickets 4"]);
  });

  it("is shaped like a ticket machine: a front going straight up, then a panel leaning back to a flat top", () => {
    // Walls rise towards −z from the base.
    const up = (face: string) => -normal(face)[2];
    expect(Math.abs(up("front"))).toBeLessThan(1e-6);
    // The panel faces up as well as out: it leans back.
    expect(up("panel")).toBeGreaterThan(0.2);
    expect(up("panel")).toBeLessThan(0.9);
    expect(up("top")).toBeCloseTo(1, 5);
    // It closes: the top lies level with the panel's upper edge, the back comes down to the floor.
    const height = (face: string) => Math.max(...corners(face).map((p) => -p[2]));
    expect(height("panel")).toBeCloseTo(height("top"), 5);
    expect(Math.min(...corners("back").map((p) => -p[2]))).toBeCloseTo(0, 5);
    expect(height("front")).toBeLessThan(height("top") - 20);
  });

  it("perforates each strip between its tickets, and notches its edges there", () => {
    const perforations = dispenser.lines!.filter((l) => l.face === "tickets-1" && l.kind === "perforation");
    expect(perforations).toHaveLength(3);
    // A notch dips into the strip at each perforation, on both long edges.
    const strip = faceOf("tickets-1").points;
    const [left, right] = [Math.min(...strip.map((p) => p[0])), Math.max(...strip.map((p) => p[0]))];
    for (const l of perforations) {
      const at = strip.filter((p) => Math.abs(p[1] - l.a[1]) < 0.01).map((p) => p[0]);
      expect(Math.min(...at)).toBeGreaterThan(left);
      expect(Math.max(...at)).toBeLessThan(right);
    }
  });

  it("has a slot in its front to pull them from; the strips lie on the table in front of it, printed side up", () => {
    expect(dispenser.lines!.some((l) => l.face === "front" && l.kind === "slit")).toBe(true);
    const base = corners("base");
    const frontY = corners("front")[0][1];
    const middle = base.reduce((s, p) => s + p[1], 0) / base.length;
    for (const id of ["tickets-1", "tickets-2", "tickets-3", "tickets-4"]) {
      // The base faces down; a strip on the table faces up.
      expect(normal(id).map((v) => Math.round(v * 1000) / 1000 + 0)).toEqual(normal("base").map((v) => -Math.round(v * 1000) / 1000 + 0));
      for (const p of corners(id)) {
        expect(Math.abs(p[2])).toBeLessThan(1);
        expect((p[1] - frontY) * Math.sign(frontY - middle)).toBeGreaterThan(0);
      }
    }
  });

  it("prints at its own size on A4, on two sheets at most", () => {
    expect(fitsOn(dispenser, 1, DEFAULT_PAPER)).toBe(true);
    expect(printSheets(dispenser, 1, DEFAULT_PAPER).length).toBeLessThanOrEqual(2);
  });

  it("prints its look straight onto its pages: the banner, the screen, the lights, card slot and keypad", () => {
    const design = exampleDesign("ticket-dispenser");
    const words = (face: string) => design[face].elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    const stickers = (face: string) => design[face].elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker] : []));
    expect(words("panel").join(" ")).toMatch(/love tickets/i);
    expect(words("panel").join(" ")).toMatch(/pull for\ntickets/i);
    const shapes = (face: string) => design[face].elements.flatMap((e) => (e.kind === "shape" ? [e.shape] : []));
    // Pictures are stickers; the banner, its hearts and the screen are plain shapes.
    expect([...stickers("panel")].sort()).toEqual(["card-slot", "keypad", "lights"]);
    expect([...shapes("panel")].sort()).toEqual(["heart", "heart", "square", "square"]);
    expect(shapes("left")).toEqual(["heart", "heart", "heart"]);
  });

  it("numbers its tickets, each to admit one", () => {
    const design = exampleDesign("ticket-dispenser");
    const words = (face: string) => design[face].elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    const tickets = ["tickets-1", "tickets-2", "tickets-3", "tickets-4"].flatMap(words).join(" ");
    for (const n of ["01", "08", "16"]) expect(tickets).toContain(n);
    expect(tickets).toMatch(/admit\none/i);
  });
});
