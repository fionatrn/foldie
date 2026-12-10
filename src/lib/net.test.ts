import { describe, expect, it } from "vitest";
import { tabPolygon, tabSides, type Vec2 } from "./net";

describe("tabSides", () => {
  it("outlines a glue tab without its base, so the fold line there is drawn only once", () => {
    const face = { id: "f", name: "Page", points: [[0, 0], [10, 0], [10, 10], [0, 10]] as Vec2[] };
    const tab = tabPolygon(face, [0, 0], [10, 0]);
    const sides = tabSides(tab);

    expect(sides).toHaveLength(tab.length);
    expect(sides[0]).toEqual([10, 0]);
    expect(sides.at(-1)).toEqual([0, 0]);
  });
});
