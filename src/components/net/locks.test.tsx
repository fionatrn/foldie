import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { finishedTemplate } from "@/lib/finish";
import type { CustomNet } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

/** A base with a front wall and an inner wall folded back down it, a lock tab on the inner wall's free edge. */
const tray: CustomNet = {
  name: "Tray",
  root: "base",
  points: { a: [0, 0], b: [50, 0], c: [50, 50], d: [0, 50], e: [50, 80], f: [0, 80], g: [50, 110], h: [0, 110] },
  pages: {
    base: { corners: ["a", "b", "c", "d"], fold: 0 },
    front: { corners: ["d", "c", "e", "f"], fold: 90 },
    inner: { corners: ["f", "e", "g", "h"], fold: 180 },
  },
};
const net = finishedTemplate(tray, { tabs: [{ face: "inner", edge: 2, kind: "lock" }], sides: {} });

describe("lock tabs on the print sheet", () => {
  it("cut a narrow rectangle for each nub to go through, solid, in the cut's ink", () => {
    const { container } = render(<NetSvg net={net} design={{}} idPrefix="t" print />);
    const slots = container.querySelectorAll(`[data-lock="base"]`);
    expect(slots).toHaveLength(2);
    for (const slot of slots) {
      expect(slot.tagName).toBe("polygon");
      expect(slot.getAttribute("points")!.trim().split(" ")).toHaveLength(4);
      expect(slot).toHaveAttribute("stroke", "#3A3836");
      expect(slot).not.toHaveAttribute("stroke-dasharray");
    }
  });

  it("fold only along the nubs: the rest of their edge is cut", () => {
    const { container } = render(<NetSvg net={net} design={{}} idPrefix="t" print />);
    const edge = [...container.querySelectorAll(`[data-edge="inner:2"]`)];
    expect(edge.filter((e) => !e.hasAttribute("stroke-dasharray"))).toHaveLength(3);
    const folds = edge.filter((e) => e.hasAttribute("stroke-dasharray"));
    expect(folds).toHaveLength(2);
    // Each nub's base: 11 mm of the 50 mm edge.
    for (const f of folds) expect(Math.abs(Number(f.getAttribute("x1")) - Number(f.getAttribute("x2")))).toBeCloseTo(11);
  });

  it("print both nubs in their page's background", () => {
    const { container } = render(<NetSvg net={net} design={{ inner: { fill: "#F6C1CC", pattern: "none", elements: [] } }} idPrefix="t" print />);
    expect(container.querySelectorAll(`[data-flap="inner:2"] polygon[fill="#F6C1CC"]`)).toHaveLength(2);
  });

  it("draw both nubs, each cut round its sides", () => {
    const { container } = render(<NetSvg net={net} design={{}} idPrefix="t" print />);
    expect(container.querySelectorAll(`[data-flap="inner:2"] polyline`)).toHaveLength(2);
  });
});

describe("double walls and lock tabs on the folded shape", () => {
  it("show the lock tab going on from its page, and the wall folded back as a side of its own", () => {
    const { container } = render(<FoldedSvg net={net} design={{}} idPrefix="f" />);
    expect(container.querySelector(`[data-side="inner~2"]`)).not.toBeNull();
    expect(container.querySelector(`[data-side="inner~2~1"]`)).not.toBeNull();
    expect(container.querySelector(`[data-side="inner"]`)).not.toBeNull();
    // The double wall shows: a rim across its top, between the front and the wall folded back inside it.
    expect(container.querySelector(`[data-side="front~inner"]`)).not.toBeNull();
  });
});

describe("a double wall flap on the folded shape", () => {
  const box: CustomNet = {
    name: "Tray",
    root: "base",
    points: { a: [0, 0], b: [50, 0], c: [50, 50], d: [0, 50], e: [50, 80], f: [0, 80] },
    pages: { base: { corners: ["a", "b", "c", "d"], fold: 0 }, front: { corners: ["d", "c", "e", "f"], fold: 90 } },
  };
  const walled = finishedTemplate(box, { tabs: [{ face: "front", edge: 2, kind: "wall", lock: true }], sides: {} });

  it("shows the wall folded back inside its page, a rim across the top between them", () => {
    const { container } = render(<FoldedSvg net={walled} design={{}} idPrefix="f" />);
    expect(container.querySelector(`[data-side="front~2"]`)).not.toBeNull();
    expect(container.querySelector(`[data-side="front~front~2"]`)).not.toBeNull();
  });

  it("cuts its slots in the base on the print sheet, and draws it, nubs and all, as one flap", () => {
    const { container } = render(<NetSvg net={walled} design={{}} idPrefix="t" print />);
    expect(container.querySelectorAll(`[data-lock="base"]`)).toHaveLength(2);
    expect(container.querySelector(`[data-flap="front:2"]`)).toHaveAttribute("data-kind", "wall");
  });
});
