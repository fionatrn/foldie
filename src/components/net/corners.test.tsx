import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PrintSheet } from "@/components/PrintSheet";
import { finishedTemplate } from "@/lib/finish";
import { emptyCustomNet, roundCorner, type CustomNet } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";

// One 50 mm page, its top left corner (at 100, 100 on the flat net) rounded 20 mm.
const one = emptyCustomNet();
const page = one.root;
const rounded = roundCorner(one, one.pages[page].corners[0], 20) as CustomNet;
const card = finishedTemplate(rounded, { tabs: [], sides: {} });

const pointsOf = (el: Element) =>
  el
    .getAttribute("points")!
    .trim()
    .split(/\s+/)
    .map((p) => p.split(",").map(Number) as [number, number]);

describe("rounded corners on the print sheet", () => {
  it("are cut along their curve: the two edges at the corner each cut half of it, solid", () => {
    const { container } = render(<PrintSheet net={card} design={{}} />);
    for (const edge of [`${page}:3`, `${page}:0`]) {
      const cut = container.querySelector(`[data-edge="${edge}"]`)!;
      expect(cut.tagName).toBe("polyline");
      expect(cut).not.toHaveAttribute("stroke-dasharray");
      const curve = pointsOf(cut).filter(([x, y]) => x < 120 && y < 120);
      expect(curve.length).toBeGreaterThan(2);
      for (const [x, y] of curve) expect(Math.hypot(x - 120, y - 120)).toBeCloseTo(20, 3);
    }
    // The edges away from the corner stay straight lines.
    expect(container.querySelector(`[data-edge="${page}:1"]`)!.tagName).toBe("line");
  });
});

describe("rounded corners on the folded shape", () => {
  it("draw the page's outline with the corner rounded", () => {
    const { container } = render(<FoldedSvg net={card} design={{}} idPrefix="f" />);
    expect(container.querySelector(`[data-side="${page}"] [data-outline]`)).not.toBeNull();
  });
});
