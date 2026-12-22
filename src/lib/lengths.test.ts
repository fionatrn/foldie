import { describe, expect, it } from "vitest";
import { edgeLength, lengthText, readLength, sameLength, setEdgeLength, snapLengths } from "./lengths";
import { type Vec2 } from "./net";
import { addPiece, netPieces, placed } from "./pieces";
import { addPageOn, cubeCustomNet, customToTemplate, emptyCustomNet, removePages, type CustomNet } from "./templates";

/** The net, where setting the length worked. */
const set = (net: CustomNet, page: string, edge: number, mm: number) => {
  const next = setEdgeLength(net, page, edge, mm);
  if (typeof next === "string") throw new Error(next);
  return next;
};
/** All a page's edge lengths, in mm. */
const lengths = (net: CustomNet, page: string) => net.pages[page].corners.map((_, i) => Math.round(edgeLength(net, page, i) * 100) / 100);
/** One page of its own, its corners in mm. */
const card = (...points: Vec2[]): CustomNet => ({
  name: "Card",
  root: "a",
  points: Object.fromEntries(points.map((p, i) => [`k${i}`, p])),
  pages: { a: { corners: points.map((_, i) => `k${i}`), fold: 90 } },
});

describe("an edge's length", () => {
  it("is read in mm, also of a slanted edge", () => {
    expect(edgeLength(emptyCustomNet(), "c2_2", 0)).toBe(50);
    expect(edgeLength(card([0, 0], [30, 40], [0, 40]), "a", 0)).toBe(50);
  });

  it("set, moves one corner along the edge: the side across from it stays as it is", () => {
    const one = emptyCustomNet();
    const [a, b, c, d] = one.pages[one.root].corners;
    for (const mm of [90, 25]) {
      const next = set(one, one.root, 0, mm);
      expect(next.points).toEqual({ [a]: [100, 100], [b]: [100 + mm, 100], [c]: [150, 150], [d]: [100, 150] });
    }
  });

  it("set on a slanted edge moves only the corner at its end", () => {
    const next = set(card([0, 0], [30, 40], [0, 40]), "a", 0, 100);
    expect(next.points.k1[0]).toBeCloseTo(60);
    expect(next.points.k1[1]).toBeCloseTo(80);
    expect(next.points.k0).toEqual([0, 0]);
    expect(next.points.k2).toEqual([0, 40]);
  });

  it("moves the free end of a page hanging on another, never the fold", () => {
    const cube = emptyCustomNet();
    const { net, id } = addPageOn(cube, cube.root, 1)!;
    // Both edges running out from the fold, whichever way round they go.
    for (const edge of [1, 3]) {
      const next = set(net, id, edge, 80);
      expect(edgeLength(next, id, edge)).toBeCloseTo(80);
      expect(edgeLength(next, id, 4 - edge)).toBe(50);
      expect(lengths(next, cube.root)).toEqual([50, 50, 50, 50]);
    }
  });

  it("moves the corner asked for, the other end staying", () => {
    const one = emptyCustomNet();
    const [a, b, c, d] = one.pages[one.root].corners;
    const by = (corner: string) => (setEdgeLength(one, one.root, 0, 80, corner) as CustomNet).points;
    expect(by(a)).toEqual({ [a]: [70, 100], [b]: [150, 100], [c]: [150, 150], [d]: [100, 150] });
    expect(by(b)).toEqual({ [a]: [100, 100], [b]: [180, 100], [c]: [150, 150], [d]: [100, 150] });
  });

  it("set on an open box, leaves every page but those at that corner as it was", () => {
    const open = removePages(cubeCustomNet(), ["c2_1"]);
    // The top edge of the box's front, once the lid is off.
    const next = set(open, "c2_2", 0, 80);
    expect(edgeLength(next, "c2_2", 0)).toBeCloseTo(80);
    for (const page of ["c2_3", "c2_4"]) expect(lengths(next, page)).toEqual([50, 50, 50, 50]);
  });

  it("can't be nothing", () => {
    const one = emptyCustomNet();
    for (const mm of [0, -20, NaN]) expect(setEdgeLength(one, one.root, 0, mm)).toBe("That is too short");
  });

  it("can't be so long that the page lies over another on the flat net", () => {
    // Page b hangs below and reaches up beside page a.
    const a = card([0, 0], [50, 0], [50, 50], [0, 50]);
    const net: CustomNet = {
      ...a,
      points: { ...a.points, m0: [60, 40], m1: [80, 40], m2: [80, 80], m3: [0, 80] },
      pages: { ...a.pages, b: { corners: ["k3", "k2", "m0", "m1", "m2", "m3"], fold: 90 } },
    };
    expect(setEdgeLength(net, "a", 0, 120)).toBe("It would lie over another page on the flat net");
  });

  it("keeps a loose piece beside it apart on the flat net, without moving it on the table", () => {
    const one = emptyCustomNet();
    const { net, id } = addPiece(one);
    const at = (n: CustomNet) => {
      const m = placed(customToTemplate(n)).get(id)!;
      const [x, y] = n.points[n.pages[id].corners[0]];
      return [m[0] * x + m[1] * y + m[3], m[4] * x + m[5] * y + m[7]];
    };
    // 70 mm wide, the page would end right where the piece begins.
    for (const mm of [70, 95]) {
      const next = set(net, one.root, 0, mm);
      expect(netPieces(customToTemplate(next))).toHaveLength(2);
      expect(edgeLength(next, one.root, 0)).toBeCloseTo(mm);
      expect(lengths(next, id)).toEqual([50, 50, 50, 50]);
      expect(at(next)[0]).toBeCloseTo(at(net)[0]);
      expect(at(next)[1]).toBeCloseTo(at(net)[1]);
    }
  });
});

describe("a dragged corner settling on lengths", () => {
  const free = { lines: [], lengths: [], reach: 3 };

  it("settles on the nearest whole or half cm of its edge", () => {
    expect(snapLengths({ ...free, at: [63.8, 0], ends: [[0, 0]] })!.at).toEqual([65, 0]);
    expect(snapLengths({ ...free, at: [58.9, 0], ends: [[0, 0]] })!.at).toEqual([60, 0]);
  });

  it("settles on another edge's length where that is nearer", () => {
    expect(snapLengths({ ...free, lengths: [63], at: [63.8, 0], ends: [[0, 0]] })!.at).toEqual([63, 0]);
  });

  it("settles both its edges at once", () => {
    const { at } = snapLengths({ ...free, at: [30.6, 39.3], ends: [[0, 0], [60, 0]] })!;
    for (const end of [0, 60]) expect((Math.hypot(at[0] - end, at[1]) / 5) % 1).toBeCloseTo(0, 6);
  });

  it("keeps to the line it runs along, a length along that", () => {
    const line = { a: [0, 0] as Vec2, b: [50, 0] as Vec2 };
    const s = snapLengths({ ...free, lines: [line], at: [88.8, 1.2], ends: [[0, 0], [50, 50]] })!;
    expect(s.at[0]).toBeCloseTo(90);
    expect(s.at[1]).toBeCloseTo(0);
    expect(s.line).toBe(line);
  });

  it("runs along another page's edge no farther than it goes", () => {
    const line = { a: [0, 0] as Vec2, b: [88, 0] as Vec2, kind: "edge" };
    expect(snapLengths({ ...free, lines: [line], at: [88.8, 1.2], ends: [[0, 0]] })?.line).toBeUndefined();
  });

  it("leaves the corner alone where no length is within reach", () => {
    expect(snapLengths({ ...free, reach: 1, at: [62.4, 0], ends: [[0, 0]] })).toBeNull();
  });
});

describe("edges as long as a dragged corner's", () => {
  it("are found together with it, each once", () => {
    const { net } = addPageOn(card([0, 0], [80, 0], [80, 50], [0, 50]), "a", 1)!;
    // 80 mm: the page's two long edges. The corner's other edge, the fold, is 50, as are the square's four.
    const long = sameLength(net, "k0").filter((e) => Math.round(e.length) === 80);
    expect(long).toHaveLength(2);
    const short = sameLength(net, "k0").filter((e) => Math.round(e.length) === 50);
    expect(short).toHaveLength(5);
  });

  it("are none while its edges are like no other", () => {
    expect(sameLength(card([0, 0], [30, 40], [0, 45]), "k1")).toEqual([]);
  });
});

describe("a length in words", () => {
  it("is written in cm with a comma, no more places than it needs", () => {
    expect([90, 35, 43.27, 50.0004].map(lengthText)).toEqual(["9", "3,5", "4,33", "5"]);
  });

  it("is read in cm with a comma or a point, or not at all", () => {
    expect(["9", "3,5", "3.5", " 12 "].map(readLength)).toEqual([90, 35, 35, 120]);
    expect(["", ",", "abc", "1,2,3"].map(readLength)).toEqual([null, null, null, null]);
  });
});
