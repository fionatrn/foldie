import { describe, expect, it } from "vitest";
import { halfMoonLock } from "./moons";
import type { Face, NetTemplate, Vec2 } from "./net";

/**
 * A 50 mm box in a strip: front, base, back, lid, and a front page `drop` mm deep hanging off the lid, that folds down
 * over the front. Its free edge (edge 2) is at y 200 + drop on the net; folded it lies `drop` mm below the front's top (y 0).
 */
const box = (drop = 30, more: Partial<NetTemplate> = {}, over: Partial<Face> = {}): NetTemplate => {
  const page = (id: string, y: number, h: number): Face => ({ id, name: id, points: [[0, y], [50, y], [50, y + h], [0, y + h]] });
  return {
    slug: "t",
    name: "t",
    blurb: "",
    root: "base",
    tabs: [],
    faces: [page("front", 0, 50), page("base", 50, 50), page("back", 100, 50), page("lid", 150, 50), { ...page("over", 200, drop), ...over }],
    ...more,
  };
};
const free = { face: "over", edge: 2 };
const xs = (...ps: Vec2[]) => ps.map((p) => p[0]).sort((a, b) => a - b);

describe("halfMoonLock", () => {
  it("cuts a straight slit just inside the free edge, in its middle, a little longer than the half-moon", () => {
    const { lid, slit } = halfMoonLock(box(), free)!;
    expect(lid).toBe("over");
    expect(slit.map((p) => p[1])).toEqual([223, 223]);
    expect(xs(...slit)).toEqual([14.5, 35.5]);
  });

  it("puts the half-moon's straight side where the slit lands on the page beneath, its curve towards the free edge", () => {
    const m = halfMoonLock(box(), free)!;
    expect(m.face).toBe("front");
    // 23 mm down the front: the page over it hangs 30 mm down, the slit 7 mm up from its edge.
    expect(m.a[1]).toBeCloseTo(23);
    expect(m.b[1]).toBeCloseTo(23);
    expect(xs(m.a, m.b)[0]).toBeCloseTo(15);
    expect(xs(m.a, m.b)[1]).toBeCloseTo(35);
    expect(m.curve[0]).toEqual(m.a);
    expect(m.curve.at(-1)).toEqual(m.b);
    // A quarter as deep as wide, still under the page over it (which ends at 30).
    expect(Math.max(...m.curve.map((p) => p[1]))).toBeCloseTo(28);
    expect(Math.min(...m.curve.map((p) => p[1]))).toBeCloseTo(23);
  });

  it("is none where the edge lies on no other page: folded off it, or no page there", () => {
    expect(halfMoonLock(box(30, {}, { fold: 60 }), free)).toBeNull();
    const net = box();
    expect(halfMoonLock({ ...net, faces: net.faces.filter((f) => f.id !== "front") }, free)).toBeNull();
    expect(halfMoonLock(box(), { face: "front", edge: 1 })).toBeNull();
  });

  it("is none on a fold, or where the page is too shallow for it", () => {
    expect(halfMoonLock(box(), { face: "over", edge: 0 })).toBeNull();
    expect(halfMoonLock(box(9), free)).toBeNull();
  });

  it("is none where the page beneath hangs over the bottom of the one below", () => {
    // 58 mm down a 50 mm front: the slit lands past the front's end.
    expect(halfMoonLock(box(58), free)).toBeNull();
  });

  it("needs paper there: none over a window in the page beneath or in the page itself", () => {
    const hole = (face: string, y: number) => ({ windows: [{ id: "w", face, shape: "circle" as const, x: 25, y, w: 12, h: 12, rotate: 0 }] });
    expect(halfMoonLock(box(30, hole("front", 25)), free)).toBeNull();
    expect(halfMoonLock(box(30, hole("over", 222)), free)).toBeNull();
    expect(halfMoonLock(box(30, hole("front", 40)), free)).not.toBeNull();
  });

  it("locks a card folded in half as well, back to back", () => {
    const card = box(0, {
      root: "back",
      faces: [
        { id: "back", name: "back", points: [[0, 0], [50, 0], [50, 50], [0, 50]] },
        { id: "over", name: "over", points: [[0, 50], [50, 50], [50, 90], [0, 90]], fold: 180 },
      ],
    });
    const m = halfMoonLock(card, free)!;
    expect(m.face).toBe("back");
    // The slit at 83 is 33 past the fold at 50: 33 before it on the back.
    expect(m.a[1]).toBeCloseTo(17);
    expect(Math.min(...m.curve.map((p) => p[1]))).toBeCloseTo(12);
  });
});
