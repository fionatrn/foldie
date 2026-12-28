import { describe, expect, it } from "vitest";
import { flapPolygons, isFlap, withFlaps } from "./flaps";
import { apply, classifyEdges, foldedSize, foldTransforms, tabOf, type Vec2, type Vec3 } from "./net";
import { DEFAULT_PAPER, fitsOn } from "./paper";
import { inView, netPieces } from "./pieces";
import { printSheets } from "./sheets";
import { exampleDesign, getTemplate, overlap } from "./templates";

const atm = getTemplate("atm")!;
const world = (net: typeof atm, id: string): Vec3[] => {
  const m = foldTransforms(net, 1).get(id)!;
  return net.faces.find((f) => f.id === id)!.points.map((p) => apply(m, [p[0], p[1], 0]));
};
const corners = (id: string) => world(atm, id);
/** Height over the table, and how far back from the front, of a folded corner: walls rise towards −z, the back lies behind the front. */
const front = () => corners("front")[0][1];
const behind = () => Math.sign(corners("back")[0][1] - front());
const side = (p: Vec3): [deep: number, up: number] => [(p[1] - front()) * behind(), -p[2]];
const span = (id: string) => {
  const at = corners(id).map(side);
  const of = (i: 0 | 1) => [Math.min(...at.map((p) => p[i])), Math.max(...at.map((p) => p[i]))];
  return { deep: of(0), up: of(1) };
};

describe("ATM", () => {
  it("goes straight up, leans back, then bends once more and goes straight up to a flat top", () => {
    expect(span("front").deep[1]).toBeCloseTo(0, 5);
    // The panel leans back from the front's top edge.
    expect(span("panel").up[0]).toBeCloseTo(span("front").up[1], 5);
    expect(span("panel").deep[1]).toBeGreaterThan(10);
    // The sign stands on the panel, upright again.
    expect(span("sign").up[0]).toBeCloseTo(span("panel").up[1], 5);
    expect(span("sign").deep[0]).toBeCloseTo(span("panel").deep[1], 5);
    expect(span("sign").deep[1]).toBeCloseTo(span("sign").deep[0], 5);
    expect(span("sign").up[1] - span("sign").up[0]).toBeGreaterThan(15);
    // The top goes level from the sign to the back.
    expect(span("top").up[0]).toBeCloseTo(span("sign").up[1], 5);
    expect(span("top").up[1]).toBeCloseTo(span("sign").up[1], 5);
    expect(span("top").deep[1]).toBeCloseTo(span("back").deep[1], 5);
  });

  it("has sides and a back as high as the sign, the sides cut to the front's bends", () => {
    for (const id of ["left", "right", "back"]) {
      expect(span(id).up[0], id).toBeCloseTo(0, 5);
      expect(span(id).up[1], id).toBeCloseTo(span("sign").up[1], 5);
    }
    // Every corner of the front's run is a corner of each side.
    const bends = ["front", "panel", "sign", "top"].flatMap((id) => corners(id).map(side));
    for (const id of ["left", "right"])
      for (const [deep, up] of bends) expect(corners(id).map(side).some(([d, u]) => Math.hypot(d - deep, u - up) < 0.01), id).toBe(true);
  });

  it("closes as the ticket dispenser does: a snap-lock below, a tuck flap on top, one glued seam", () => {
    const parts = atm.tabs.filter((t) => t.kind === "snap").map((t) => [t.face, t.part]);
    expect(parts.sort()).toEqual([["back", "notch"], ["front", "tongue"], ["left", "side"], ["right", "side"]]);
    expect(atm.tabs.filter((t) => t.kind === "tuck").map((t) => t.face)).toEqual(["top"]);
    expect(atm.tabs.filter((t) => !t.kind)).toHaveLength(1);
    // Each side has a flap under the top, the sign and the panel.
    for (const id of ["left", "right"]) expect(atm.tabs.filter((t) => t.face === id && t.kind === "dust")).toHaveLength(3);
  });

  it("folds shut, every flap inside it", () => {
    const net = withFlaps(atm);
    const [x0, x1] = [Math.min(...corners("front").map((p) => p[0])), Math.max(...corners("front").map((p) => p[0]))];
    const [lowTop, bend, head, back] = [span("front").up[1], span("sign").deep[0], span("sign").up[1], span("back").deep[1]];
    const kneeToSign = span("sign").up[0] - lowTop;
    const flaps = net.faces.filter((f) => isFlap(f.id));
    expect(flaps.length).toBeGreaterThanOrEqual(11);
    for (const f of flaps)
      for (const p of world(net, f.id)) {
        const [deep, up] = side(p);
        expect(p[0], f.id).toBeGreaterThan(x0 - 0.5);
        expect(p[0], f.id).toBeLessThan(x1 + 0.5);
        expect(deep, f.id).toBeGreaterThan(-0.5);
        expect(deep, f.id).toBeLessThan(back + 0.5);
        expect(up, f.id).toBeGreaterThan(-0.5);
        expect(up, f.id).toBeLessThan((deep < bend - 0.5 ? lowTop + (deep * kneeToSign) / bend : head) + 1);
      }
  });

  it("lays every page and flap out on the flat net without one over another", () => {
    const faces = new Map(atm.faces.map((f) => [f.id, f]));
    const pieces: [string, Vec2[]][] = [
      ...atm.faces.map((f): [string, Vec2[]] => [f.id, f.points]),
      ...classifyEdges(atm)
        .filter((e) => e.kind === "tab")
        .flatMap((e) => flapPolygons(faces.get(e.face)!, tabOf(atm, e), e.a, e.b).map((p): [string, Vec2[]] => [`${e.face}~${e.edge}`, p])),
    ];
    pieces.forEach(([a, p], i) => pieces.slice(i + 1).forEach(([b, q]) => expect(overlap(p, q), `${a} ${b}`).toBe(false)));
  });

  it("pays out two notes from its slot, bending down on to the table; its one strip has four", () => {
    expect(netPieces(atm).map((p) => p.name)).toEqual(["ATM", "Notes"]);
    const shown = inView(atm, 1);
    const out = shown.faces.filter((f) => f.page);
    expect(out.map((f) => f.page!.id)).toEqual(["notes", "notes"]);
    expect(shown.faces.some((f) => f.id === "notes")).toBe(false);
    const slot = atm.lines!.find((l) => l.face === "front" && l.kind === "slit")!;
    const wide = Math.abs(slot.b[0] - slot.a[0]);
    const pts = out.flatMap((f) => world(shown, f.id));
    expect(Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]))).toBeLessThan(wide);
    expect(Math.min(...pts.map((p) => side(p)[1]))).toBeCloseTo(0, 0);
    expect(Math.max(...pts.map((p) => side(p)[0]))).toBeLessThan(0.1);
    // Notes tear off along perforations.
    expect(atm.lines!.filter((l) => l.face === "notes" && l.kind === "perforation")).toHaveLength(3);
  });

  it("prints at its own size on A4, on one sheet, and is taller than it is wide", () => {
    expect(fitsOn(atm, 1, DEFAULT_PAPER)).toBe(true);
    expect(printSheets(atm, 1, DEFAULT_PAPER).length).toBe(1);
    const [w, , h] = foldedSize(inView(atm, 1));
    expect(h).toBeGreaterThan(w * 1.4);
  });

  it("wears its look: ATM on the sign, the screen between buttons over card slot and keypad, coins and its own play money", () => {
    const design = exampleDesign("atm");
    const words = (face: string) => design[face].elements.flatMap((e) => (e.kind === "text" ? [e.text] : [])).join(" ");
    const stickers = (face: string) => design[face].elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker] : []));
    expect(words("sign")).toBe("ATM");
    expect(words("panel")).toMatch(/take your\ncash/i);
    expect([...stickers("panel")].sort()).toEqual(["buttons", "buttons", "card-slot", "keypad"]);
    // Coins, not the dispenser's hearts: on the sign, a side and each note.
    expect(stickers("sign")).toEqual(["coin", "coin"]);
    expect(stickers("left")).toEqual(["coin", "coin", "coin"]);
    expect(stickers("notes")).toEqual(["coin", "coin", "coin", "coin"]);
    expect(Object.values(design).flatMap((f) => f.elements).some((e) => e.kind === "shape" && e.shape === "heart")).toBe(false);
  });
});
