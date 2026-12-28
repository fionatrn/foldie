import { describe, expect, it } from "vitest";
import { flapPolygons, isFlap, withFlaps } from "./flaps";
import { apply, artFrame, classifyEdges, foldedSize, foldTransforms, tabOf, type Vec2, type Vec3 } from "./net";
import { DEFAULT_PAPER, fitsOn } from "./paper";
import { inView, netPieces } from "./pieces";
import { printSheets } from "./sheets";
import { exampleDesign, getTemplate, overlap } from "./templates";

const dispenser = getTemplate("ticket-dispenser")!;
const folded = foldTransforms(dispenser, 1);
const world = (face: string, p: Vec2): Vec3 => apply(folded.get(face)!, [p[0], p[1], 0]);
const faceOf = (id: string) => dispenser.faces.find((f) => f.id === id)!;
const corners = (face: string) => faceOf(face).points.map((p) => world(face, p));
const normal = (face: string) => {
  const m = folded.get(face)!;
  return [m[2], m[6], m[10]];
};

/** Every flap that folds into the box, as it lies once folded. */
const flapsIn = (): [string, Vec3[]][] => {
  const net = withFlaps(dispenser);
  const t = foldTransforms(net, 1);
  return net.faces.filter((f) => isFlap(f.id)).map((f) => [f.id, f.points.map((p) => apply(t.get(f.id)!, [p[0], p[1], 0]))]);
};
/** Whether flap `id` is one of the snap-lock's. */
const onFloor = (id: string) => dispenser.tabs.some((t) => t.kind === "snap" && id.startsWith(`${t.face}~${t.edge}`));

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

  it("closes below with a snap-lock: a flap on the foot of each wall, no page of its own", () => {
    expect(dispenser.faces.map((f) => f.id)).not.toContain("base");
    const parts = dispenser.tabs.filter((t) => t.kind === "snap").map((t) => [t.face, t.part]);
    // The recess and the tongue on the two long walls, across from each other; a hook on either side.
    expect(parts.sort()).toEqual([["back", "notch"], ["front", "tongue"], ["left", "side"], ["right", "side"]]);
    // Folded, all four lie on the floor.
    for (const [id, pts] of flapsIn()) if (/^(front|back|left|right)~/.test(id) && onFloor(id)) for (const p of pts) expect(Math.abs(p[2]), id).toBeLessThan(0.1);
    expect(flapsIn().filter(([id]) => onFloor(id)).map(([id]) => id.split("~")[0])).toEqual(expect.arrayContaining(["front", "back", "left", "right"]));
  });

  it("opens on top: the top tucks in behind the back, and it and the panel only lie on flaps of the sides", () => {
    const on = (face: string) => dispenser.tabs.filter((t) => t.face === face).map((t) => t.kind ?? "glue").sort();
    expect(on("top")).toEqual(["tuck"]);
    expect(on("panel")).toEqual([]);
    // Each side: a dust flap under the top, one under the panel; one glued seam closes the walls.
    expect(on("right")).toEqual(["dust", "dust", "snap"]);
    expect(on("left")).toEqual(["dust", "dust", "glue", "snap"]);
    // The tongue goes down along the back, inside it.
    const [, tongue] = flapsIn().find(([id]) => id.startsWith("top~"))!;
    const back = corners("back")[0][1];
    for (const p of tongue) expect(Math.abs(p[1] - back)).toBeLessThan(1);
    expect(Math.min(...tongue.map((p) => -p[2]))).toBeLessThan(85 - 15);
  });

  it("folds shut, every flap inside it", () => {
    const [front, back] = [corners("front")[0][1], corners("back")[0][1]];
    const [x0, x1] = [Math.min(...corners("front").map((p) => p[0])), Math.max(...corners("front").map((p) => p[0]))];
    expect(flapsIn().length).toBeGreaterThanOrEqual(9);
    for (const [id, pts] of flapsIn())
      for (const p of pts) {
        const [deep, up] = [Math.abs(p[1] - front), -p[2]];
        expect(p[0], id).toBeGreaterThan(x0 - 0.5);
        expect(p[0], id).toBeLessThan(x1 + 0.5);
        expect(Math.sign(back - front) * (p[1] - front), id).toBeGreaterThan(-0.5);
        expect(deep, id).toBeLessThan(50.5);
        expect(up, id).toBeGreaterThan(-0.5);
        // Under the top, and under the panel: 34 mm up at the front, 85 mm up 22 mm further back.
        expect(up, id).toBeLessThan(Math.min(85, 34 + (deep * 51) / 22) + 1);
      }
  });

  it("lays every page and flap out on the flat net without one over another", () => {
    const faces = new Map(dispenser.faces.map((f) => [f.id, f]));
    const pieces: [string, Vec2[]][] = [
      ...dispenser.faces.map((f): [string, Vec2[]] => [f.id, f.points]),
      ...classifyEdges(dispenser)
        .filter((e) => e.kind === "tab")
        .flatMap((e) => flapPolygons(faces.get(e.face)!, tabOf(dispenser, e), e.a, e.b).map((p): [string, Vec2[]] => [`${e.face}~${e.edge}`, p])),
    ];
    pieces.forEach(([a, p], i) => pieces.slice(i + 1).forEach(([b, q]) => expect(overlap(p, q), `${a} ${b}`).toBe(false)));
  });

  it("keeps the size and the pages its look is drawn on", () => {
    expect(foldedSize(inView(dispenser, 1))).toEqual([70, 50, 85]);
    const sizes = ["top", "panel", "front", "back", "left", "right"].map((id) => {
      const { w, h } = artFrame(faceOf(id));
      return [Math.round(w * 10) / 10, Math.round(h * 10) / 10];
    });
    expect(sizes).toEqual([[70, 28], [70, 55.5], [70, 34], [70, 85], [50, 85], [50, 85]]);
  });

  it("stands every page upright, the left side on your left as you face the front", () => {
    // Up is −z; you look at the front from its printed side.
    for (const id of ["front", "back", "left", "right"]) {
      const f = faceOf(id);
      const turn = ((f.upright ?? 0) * Math.PI) / 180;
      const m = folded.get(id)!;
      const [o, up] = [apply(m, [0, 0, 0]), apply(m, [Math.sin(turn), -Math.cos(turn), 0])];
      expect(up[2] - o[2], id).toBeCloseTo(-1);
    }
    const o = world("front", [0, 0]);
    const r = world("front", [1, 0]);
    const right = [r[0] - o[0], r[1] - o[1], r[2] - o[2]];
    const along = (face: string) => Math.max(...corners(face).map((p) => p[0] * right[0] + p[1] * right[1]));
    expect(along("left")).toBeLessThan(along("right") - 60);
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

  it("has a slot in its front with two tickets of the first strip hanging out of it; the other strips show on the flat net only", () => {
    const slot = dispenser.lines!.find((l) => l.face === "front" && l.kind === "slit")!;
    const strips = ["tickets-1", "tickets-2", "tickets-3", "tickets-4"];
    const ids = (net: typeof dispenser) => net.faces.map((f) => f.id);
    expect(ids(inView(dispenser, 0))).toEqual(expect.arrayContaining(strips));
    for (const progress of [0.5, 1]) {
      const shown = inView(dispenser, progress);
      expect(ids(shown)).toEqual(expect.arrayContaining(["front", "panel", "top", "back", "left", "right"]));
      const out = shown.faces.filter((f) => f.page);
      expect(out.map((f) => f.page!.id)).toEqual(["tickets-1", "tickets-1"]);
      expect(shown.faces).toHaveLength(8);
    }
    // Folded: out of the slot, no wider than it, bending down on to the table and not through it.
    const shown = inView(dispenser, 1);
    const t = foldTransforms(shown, 1);
    const [first, second] = shown.faces.filter((f) => f.page).map((f) => f.points.map((p) => apply(t.get(f.id)!, [p[0], p[1], 0])));
    const [a, b] = [world("front", slot.a), world("front", slot.b)];
    const outward = Math.sign(a[1] - corners("back")[0][1]);
    const off = (p: Vec3) => (p[1] - a[1]) * outward;
    expect(Math.min(...first.map(off))).toBeCloseTo(0, 0);
    for (const p of [...first, ...second]) {
      expect(off(p)).toBeGreaterThan(-0.1);
      expect(p[0]).toBeGreaterThan(Math.min(a[0], b[0]));
      expect(p[0]).toBeLessThan(Math.max(a[0], b[0]));
      expect(-p[2]).toBeGreaterThan(-0.1);
      expect(-p[2]).toBeLessThan(-a[2] + 1);
    }
    expect(Math.max(...second.map(off))).toBeGreaterThan(50);
    expect(Math.min(...second.map((p) => -p[2]))).toBeLessThan(1);
    const steep = (id: string) => Math.abs(t.get(id)![9]);
    const [one, two] = shown.faces.filter((f) => f.page).map((f) => f.id);
    expect(steep(two)).toBeGreaterThan(steep(one));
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
