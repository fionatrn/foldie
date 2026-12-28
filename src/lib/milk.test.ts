import { describe, expect, it } from "vitest";
import type { StickerElement, TextElement } from "./design";
import { textBox } from "./elements";
import { flapPolygons, isFlap, withFlaps } from "./flaps";
import { apply, classifyEdges, foldedSize, foldTransforms, tabOf, type Vec2, type Vec3 } from "./net";
import { DEFAULT_PAPER, fitsOn } from "./paper";
import { printSheets } from "./sheets";
import { STICKERS } from "./stickers";
import { exampleDesign, getTemplate, overlap } from "./templates";

const milk = getTemplate("milk-carton")!;
const whole = () => withFlaps(milk);
const world = (id: string): Vec3[] => {
  const net = whole();
  const m = foldTransforms(net, 1).get(id)!;
  return net.faces.find((f) => f.id === id)!.points.map((p) => apply(m, [p[0], p[1], 0]));
};
const near = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.05;
/** How high over the table: walls rise towards −z. */
const up = (id: string) => world(id).map((p) => -p[2]);
const all = (id: string, i: 0 | 1) => world(id).map((p) => p[i]);

const WALLS = ["left", "front", "right", "back"];
const ROOF = ["roof-front", "roof-back"];
const wallTop = () => Math.max(...up("front"));
const ridge = () => Math.max(...up("roof-front"));

describe("the milk carton", () => {
  it("stands on a square foot, its four walls much taller than they are wide", () => {
    const [w, d] = foldedSize({ ...milk, faces: milk.faces.filter((f) => WALLS.includes(f.id)) });
    expect(w).toBe(d);
    expect(wallTop()).toBeGreaterThan(w * 1.7);
    for (const id of WALLS) {
      expect(Math.min(...up(id)), id).toBeCloseTo(0, 5);
      expect(Math.max(...up(id)), id).toBeCloseTo(wallTop(), 5);
    }
  });

  it("leans its two roofs in to one ridge over the middle, a fin standing straight up on each", () => {
    const middle = (Math.min(...all("left", 1)) + Math.max(...all("left", 1))) / 2;
    for (const id of ROOF) {
      expect(Math.min(...up(id)), id).toBeCloseTo(wallTop(), 5);
      expect(Math.max(...up(id)), id).toBeCloseTo(ridge(), 5);
      const top = world(id).filter((p) => -p[2] > ridge() - 0.01);
      for (const p of top) expect(p[1], id).toBeCloseTo(middle, 5);
    }
    for (const id of ["fin-front", "fin-back"]) {
      for (const y of all(id, 1)) expect(y, id).toBeCloseTo(middle, 5);
      expect(Math.min(...up(id)), id).toBeCloseTo(ridge(), 5);
      expect(Math.max(...up(id)), id).toBeGreaterThan(ridge() + 8);
    }
  });

  it("tucks each side in between the roofs: a triangle leaning in to the ridge, its two corners flat under the roofs", () => {
    for (const side of ["left", "right"]) {
      const tip = world(`gable-${side}`).filter((p) => -p[2] > wallTop() + 1);
      expect(tip, side).toHaveLength(1);
      expect(-tip[0][2], side).toBeCloseTo(ridge(), 5);
      for (const roof of ["front", "back"]) {
        const corner = world(`gable-${side}-${roof}`);
        // It shares the roof's slanting edge and reaches along the ridge to the triangle's tip.
        const [a, b] = [corner, world(`roof-${roof}`)];
        expect(a.filter((p) => b.some((q) => near(p, q))), `${side} ${roof}`).toHaveLength(2);
        expect(a.some((p) => near(p, tip[0])), `${side} ${roof}`).toBe(true);
      }
    }
  });

  it("closes below with a snap-lock, and is glued down its corner, up the gable and along the fins", () => {
    const parts = milk.tabs.filter((t) => t.kind === "snap").map((t) => [t.face, t.part]);
    expect(parts.sort()).toEqual([["back", "notch"], ["front", "tongue"], ["left", "side"], ["right", "side"]]);
    expect(milk.tabs.filter((t) => !t.kind).map((t) => t.face).sort()).toEqual(["gable-left-back", "left"]);
    expect(milk.tabs).toHaveLength(6);
  });

  it("folds shut, every flap inside it", () => {
    const [xs, ys] = [all("front", 0), all("left", 1)];
    const flaps = whole().faces.filter((f) => isFlap(f.id));
    expect(flaps.length).toBe(5); // The four, the tongue bending in the middle.
    for (const f of flaps)
      for (const [x, y, z] of world(f.id)) {
        expect(x, f.id).toBeGreaterThan(Math.min(...xs) - 0.5);
        expect(x, f.id).toBeLessThan(Math.max(...xs) + 0.5);
        expect(y, f.id).toBeGreaterThan(Math.min(...ys) - 0.5);
        expect(y, f.id).toBeLessThan(Math.max(...ys) + 0.5);
        expect(-z, f.id).toBeGreaterThan(-0.5);
        expect(-z, f.id).toBeLessThan(ridge() + 0.5);
      }
  });

  it("lays every page and flap out on the flat net without one over another", () => {
    const faces = new Map(milk.faces.map((f) => [f.id, f]));
    const pieces: [string, Vec2[]][] = [
      ...milk.faces.map((f): [string, Vec2[]] => [f.id, f.points]),
      ...classifyEdges(milk)
        .filter((e) => e.kind === "tab")
        .flatMap((e) => flapPolygons(faces.get(e.face)!, tabOf(milk, e), e.a, e.b).map((p): [string, Vec2[]] => [`${e.face}~${e.edge}`, p])),
    ];
    pieces.forEach(([a, p], i) => pieces.slice(i + 1).forEach(([b, q]) => expect(overlap(p, q), `${a} ${b}`).toBe(false)));
  });

  it("prints at its own size on one A4 sheet", () => {
    expect(fitsOn(milk, 1, DEFAULT_PAPER)).toBe(true);
    expect(printSheets(milk, 1, DEFAULT_PAPER)).toHaveLength(1);
  });

  it("wears its look: one wave coming down from the gable round all four walls, its name in front, what is in it on a side", () => {
    const design = exampleDesign("milk-carton");
    const waves = WALLS.map((id) => design[id].elements.flatMap((e) => (e.kind === "sticker" && e.sticker === "milk-wave" ? [[e.x, e.y, e.w, e.h, e.flipY]] : [])));
    for (const w of waves) expect(w).toEqual(waves[0]);
    expect(waves[0]).toHaveLength(1);
    // From fold to fold, upside down, on from the gable's edge.
    const [x, y, w, h, over] = waves[0][0] as [number, number, number, number, boolean];
    expect([x, w, over]).toEqual([0, 50, true]);
    expect(y - h / 2).toBeCloseTo(-46, 5);
    const words = (id: string) => design[id].elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    expect(words("front")).toEqual(expect.arrayContaining(["choco", "milk"]));
    expect(words("left")).toEqual(expect.arrayContaining(["Energy", "Protein"]));
  });

  it("is printed in cocoa, oat and cream alone, the lighter ones where the gable's slanting folds must show", () => {
    const design = exampleDesign("milk-carton");
    const fills = new Set(Object.values(design).map((f) => f.fill));
    expect(fills.size).toBe(3);
    for (const [id, f] of Object.entries(design)) if (/^(roof|gable)/.test(id)) expect(f.fill, id).toBe(design["roof-front"].fill);
    expect(design["fin-front"].fill).not.toBe(design["roof-front"].fill);
  });

  it("writes what is in it on the three big drops: upright, each line by itself in the middle of its round end, well inside its edge", () => {
    const { elements } = exampleDesign("milk-carton").right!;
    const splash = elements!.find((e): e is StickerElement => e.kind === "sticker" && e.sticker === "splash")!;
    // Each drop's outline on the wall, as many short straight pieces.
    const drops = STICKERS.find((s) => s.id === "splash")!.paths[0].split("Z").filter(Boolean).map((d) => {
      const n = d.match(/-?\d*\.?\d+/g)!.map(Number);
      const p = Array.from({ length: n.length / 2 }, (_, i): Vec2 => [splash.x + (n[2 * i] / 32 - 0.5) * splash.w, splash.y + (n[2 * i + 1] / 32 - 0.5) * splash.h]);
      return [0, 1, 2, 3].flatMap((k) =>
        Array.from({ length: 40 }, (_, j): Vec2 => {
          const [t, u] = [j / 40, 1 - j / 40];
          const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
          return [0, 1].map((x) => w.reduce((sum, v, i) => sum + v * p[3 * k + i][x], 0)) as Vec2;
        }),
      );
    });
    const inside = ([x, y]: Vec2, poly: Vec2[]) =>
      poly.reduce((hit, [ax, ay], i) => {
        const [bx, by] = poly[(i + 1) % poly.length];
        return ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax) ? !hit : hit;
      }, false);
    [["milk", "94%"], ["cocoa", "2%"], ["sugar", "4%"]].forEach((words, i) => {
      const drop = drops[i + 1];
      for (const word of words) {
        const el = elements!.find((e): e is TextElement => e.kind === "text" && e.text === word && e.y < 0)!;
        expect(el.rotate, word).toBe(0);
        // The letters themselves: a line's box is higher than they are.
        const [w, h] = [textBox(el).w / 2 + 0.3, (el.size * 0.75) / 2 + 0.3];
        for (const [x, y] of [[-w, -h], [w, -h], [w, h], [-w, h]]) expect(inside([el.x + x, el.y + y], drop), `${word} at ${x}, ${y}`).toBe(true);
        // In the middle of the drop's round end, from side to side: that is its outline's middle two curves.
        const end = drop.slice(40, 121).map(([x]) => x);
        expect(Math.abs(el.x - (Math.min(...end) + Math.max(...end)) / 2), word).toBeLessThan(1.5);
      }
    });
  });
});
