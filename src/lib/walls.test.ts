import { describe, expect, it } from "vitest";
import { apply, foldTransforms, type NetTemplate } from "./net";
import { wallGap, withWallGaps } from "./walls";

/** A base, a front wall standing on it, and an inner wall folded back (180°) down the inside of the front. */
const tray = (back = 180): NetTemplate => ({
  slug: "t",
  name: "t",
  blurb: "",
  root: "base",
  tabs: [],
  faces: [
    { id: "base", name: "Base", points: [[0, 0], [50, 0], [50, 50], [0, 50]] },
    { id: "front", name: "Front", points: [[0, 50], [50, 50], [50, 80], [0, 80]] },
    { id: "inner", name: "Inner", points: [[0, 80], [50, 80], [50, 110], [0, 110]], fold: back },
  ],
});

describe("withWallGaps", () => {
  it("leaves a net with no page folded back as it is", () => {
    const net = tray(90);
    expect(withWallGaps(net)).toBe(net);
  });

  it("stands a page folded back a card's thickness off the one before it, a narrow rim between them, so the double wall shows", () => {
    const net = withWallGaps(tray());
    expect(net.faces.map((f) => f.id)).toEqual(["base", "front", "inner", "front~inner"]);
    const t = foldTransforms(net, 1);
    const y = (id: string) => net.faces.find((f) => f.id === id)!.points.map((p) => apply(t.get(id)!, [p[0], p[1], 0])[1]);
    // The front wall stands at y 50; the inner wall parallel to it, the gap inside the box.
    for (const v of y("front")) expect(v).toBeCloseTo(50);
    for (const v of y("inner")) expect(v).toBeCloseTo(50 - wallGap(50));
    // The rim across the top, from the one to the other.
    expect(Math.min(...y("front~inner"))).toBeCloseTo(50 - wallGap(50));
    expect(Math.max(...y("front~inner"))).toBeCloseTo(50);
  });
});

describe("wallGap", () => {
  it("is wide enough to see on a big box, at least a card's few layers on a small one", () => {
    expect(wallGap(20)).toBe(3);
    expect(wallGap(60)).toBeCloseTo(4.8);
    expect(wallGap(250)).toBe(8);
  });
});
