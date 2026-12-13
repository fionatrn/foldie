import { describe, expect, it } from "vitest";
import { flapPolygon, SHOULDER, withFlaps } from "./flaps";
import { foldTransforms, netBounds, tabPolygon, type Face, type NetTemplate, type Vec2 } from "./net";

/** A 50 mm square page from (100, 100); its top edge (edge 0) runs left to right at y 100, so a flap there sits above it. */
const page: Face = { id: "p", name: "P", points: [[100, 100], [150, 100], [150, 150], [100, 150]] };
const [a, b]: Vec2[] = [page.points[0], page.points[1]];
const above = (pts: Vec2[]) => pts.every((p) => p[1] <= 100 + 1e-9);
const height = (pts: Vec2[]) => 100 - Math.min(...pts.map((p) => p[1]));
const widthAt = (pts: Vec2[], y: number) => {
  const xs = pts.filter((p) => Math.abs(p[1] - y) < 1e-6).map((p) => p[0]);
  return Math.max(...xs) - Math.min(...xs);
};

describe("flapPolygon", () => {
  it("is the glue tab it always was for a glue flap", () => {
    expect(flapPolygon(page, { face: "p", edge: 0 }, a, b)).toEqual(tabPolygon(page, a, b));
  });

  it("makes a tuck flap: a tongue as wide as the edge, outside the page, its outer corners rounded", () => {
    const tuck = flapPolygon(page, { face: "p", edge: 0, kind: "tuck" }, a, b);
    expect(above(tuck)).toBe(true);
    expect(height(tuck)).toBeCloseTo(15);
    expect(tuck.slice(0, 2)).toEqual([a, b]);
    // Rounded: nowhere as wide at its tip as at its base.
    expect(widthAt(tuck, 85)).toBeLessThan(40);
  });

  it("makes a dust flap as on a carton: deep, square to the edge on one side, slanting in on the other, its tip rounded", () => {
    const dust = flapPolygon(page, { face: "p", edge: 0, kind: "dust" }, a, b);
    expect(above(dust)).toBe(true);
    // Most of the way across the page it closes.
    expect(height(dust)).toBeCloseTo(35);
    // Square to the edge at its end b: straight up from (150, 100) for most of its depth.
    expect(Math.min(...dust.filter((p) => Math.abs(p[0] - 150) < 1e-6).map((p) => p[1]))).toBeLessThan(100 - 35 * 0.8);
    // Slanting in from its end a: the tip is narrower than the fold, but not much more than half.
    const tip = Math.min(...dust.map((p) => p[1]));
    expect(widthAt(dust, tip)).toBeLessThan(40);
    expect(widthAt(dust, tip)).toBeGreaterThan(20);
  });

  it("mirrors a dust flap when asked: square at its end a, slanting in from b", () => {
    const dust = flapPolygon(page, { face: "p", edge: 0, kind: "dust", mirror: true }, a, b);
    expect(dust.slice(0, 2)).toEqual([a, b]);
    expect(Math.min(...dust.filter((p) => Math.abs(p[0] - 100) < 1e-6).map((p) => p[1]))).toBeLessThan(100 - 35 * 0.8);
  });

  it("gives a tuck flap shoulders: just off its fold it steps in a little each side, so it catches once tucked", () => {
    const tuck = flapPolygon(page, { face: "p", edge: 0, kind: "tuck" }, a, b);
    const at = (x: number) => tuck.some((p) => Math.abs(p[0] - x) < 1e-6 && Math.abs(p[1] - (100 - SHOULDER)) < 1e-6);
    expect(at(150)).toBe(true);
    expect(at(100)).toBe(true);
    expect(at(150 - SHOULDER)).toBe(true);
    expect(at(100 + SHOULDER)).toBe(true);
  });

  it("is as deep as asked, past the page's own size if need be: a flap that folds over", () => {
    expect(height(flapPolygon(page, { face: "p", edge: 0, kind: "tuck", depth: 70 }, a, b))).toBeCloseTo(70);
  });
});

/** An open tray: a base with four walls, the back wall with a lid, the lid's front edge (edge 2) free. */
const tray = (): NetTemplate => ({
  slug: "t",
  name: "t",
  blurb: "",
  root: "base",
  tabs: [{ face: "lid", edge: 0, kind: "tuck" }, { face: "glued", edge: 0 }],
  faces: [
    { id: "base", name: "Base", points: [[0, 0], [50, 0], [50, 50], [0, 50]] },
    { id: "back", name: "Back", points: [[0, -30], [50, -30], [50, 0], [0, 0]] },
    { id: "lid", name: "Lid", points: [[0, -80], [50, -80], [50, -30], [0, -30]] },
    { id: "glued", name: "Front", points: [[0, 50], [50, 50], [50, 80], [0, 80]] },
  ],
});

describe("flap shapes", () => {
  /** The flap's width at `y`, between its sides, read off its outline by walking its edges. */
  const across = (pts: Vec2[], y: number) => {
    const xs: number[] = [];
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) xs.push(p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]));
    });
    return [Math.min(...xs), Math.max(...xs)];
  };
  const span = (pts: Vec2[], y: number) => across(pts, y)[1] - across(pts, y)[0];

  it("makes a square dust flap: as wide as its edge all the way out, as an ear on a tray's side wall", () => {
    const ear = flapPolygon(page, { face: "p", edge: 0, kind: "dust", shape: "square", depth: 20 }, a, b);
    expect(above(ear)).toBe(true);
    expect(height(ear)).toBeCloseTo(20);
    expect(span(ear, 90)).toBeCloseTo(50);
  });

  it("makes a tapered flap: both sides slanting in alike to a narrower, rounded tip", () => {
    for (const kind of ["dust", "tuck"] as const) {
      const flap = flapPolygon(page, { face: "p", edge: 0, kind, shape: "taper", depth: 20 }, a, b);
      expect(above(flap), kind).toBe(true);
      expect(height(flap), kind).toBeCloseTo(20);
      expect(span(flap, 90), kind).toBeLessThan(50);
      expect(span(flap, 90), kind).toBeGreaterThan(span(flap, 82));
      // Alike on both sides: its middle stays over the edge's middle.
      const [l, r] = across(flap, 85);
      expect((l + r) / 2, kind).toBeCloseTo(125);
    }
  });
});

describe("withFlaps", () => {
  it("adds each tuck and dust flap as a page of its own, hanging off its edge, so it folds with the rest; glue tabs stay tabs", () => {
    const net = withFlaps(tray());
    expect(net.faces.map((f) => f.id)).toEqual(["base", "back", "lid", "glued", "lid~0"]);
    expect(net.tabs).toEqual([{ face: "glued", edge: 0 }]);
    // Folded, the tongue turns down off the lid's free edge into the box: below the lid's plane.
    const t = foldTransforms(net, 1);
    const lid = t.get("lid")!;
    const tongue = t.get("lid~0")!;
    // The lid lies flat over the box; the tongue stands across it.
    expect(Math.abs(lid[10])).toBeCloseTo(1);
    expect(Math.abs(tongue[10])).toBeLessThan(0.1);
  });

  it("leaves room for the flaps around the flat net", () => {
    expect(netBounds(tray()).minY).toBeLessThan(-80 - 10);
  });
});
