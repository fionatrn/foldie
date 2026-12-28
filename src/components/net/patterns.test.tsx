import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AWNING_STRIPE, PATTERNS, type PatternId } from "@/lib/design";
import type { Face } from "@/lib/net";
import { FaceArt } from "./FaceArt";

const face: Face = {
  id: "p",
  name: "P",
  points: [
    [0, 0],
    [60, 0],
    [60, 40],
    [0, 40],
  ],
};

/** The shapes a pattern draws over a 60 × 40 page. */
function shapes(pattern: PatternId) {
  const { container } = render(
    <svg>
      <FaceArt face={face} design={{ fill: "#F4B6C4", pattern, elements: [] }} clipId="c" />
    </svg>,
  );
  // Inside the page's upright frame, with no elements, all there is is the pattern.
  return container.querySelectorAll("g g g *").length;
}

describe("the new patterns", () => {
  it("are offered: little leaves, an awning's stripes and little hearts", () => {
    for (const p of ["leaves", "awning", "hearts"]) expect(PATTERNS as readonly string[]).toContain(p);
  });

  it("each cover the page with shapes of their own", () => {
    expect(shapes("none")).toBe(0);
    for (const p of ["leaves", "awning", "hearts"] as PatternId[]) expect(shapes(p), p).toBeGreaterThan(5);
  });

  it("draw an awning as stripes running straight down the page", () => {
    const { container } = render(
      <svg>
        <FaceArt face={face} design={{ fill: "#FFFFFF", pattern: "awning", elements: [] }} clipId="c" />
      </svg>,
    );
    // Each stripe's box, from its path's corners.
    const rects = [...container.querySelectorAll("[data-pattern]")].map((p) => {
      const n = p.getAttribute("d")!.match(/-?\d*\.?\d+/g)!.map(Number);
      const [xs, ys] = [n.filter((_, i) => i % 2 === 0), n.filter((_, i) => i % 2)];
      return { x: Math.min(...xs), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
    });
    expect(rects.length).toBeGreaterThan(2);
    for (const r of rects) {
      expect(r.height).toBeGreaterThanOrEqual(40);
      expect(r.width).toBe(AWNING_STRIPE);
    }
    // One stripe right in the page's middle, so a hem of scallops one stripe wide each lines up with them.
    expect(rects.some((r) => Math.abs(r.x + AWNING_STRIPE / 2) < 1e-6)).toBe(true);
  });

  it("draw a lattice of icing as one path, so where its lines cross they are no stronger", () => {
    expect(PATTERNS as readonly string[]).toContain("lattice");
    expect(shapes("lattice" as PatternId)).toBe(1);
  });
});
