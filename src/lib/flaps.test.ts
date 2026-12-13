import { describe, expect, it } from "vitest";
import { flapDepth, flapPolygon, withFlaps } from "./flaps";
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

  it("makes a dust flap: outside the page, narrower at its tip than at its fold", () => {
    const dust = flapPolygon(page, { face: "p", edge: 0, kind: "dust" }, a, b);
    expect(above(dust)).toBe(true);
    expect(height(dust)).toBeCloseTo(flapDepth({ face: "p", edge: 0, kind: "dust" }, 50));
    const tip = Math.min(...dust.map((p) => p[1]));
    expect(widthAt(dust, tip)).toBeLessThan(25);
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
