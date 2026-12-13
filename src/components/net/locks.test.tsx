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
  it("cut the slot their tab goes through, solid, as a slit", () => {
    const { container } = render(<NetSvg net={net} design={{}} idPrefix="t" print />);
    const slot = container.querySelector(`[data-lock="base"]`)!;
    expect(slot).toHaveAttribute("stroke", "#3A3836");
    expect(slot).not.toHaveAttribute("stroke-dasharray");
  });

  it("fold only along the tab: the rest of its edge is cut", () => {
    const { container } = render(<NetSvg net={net} design={{}} idPrefix="t" print />);
    const edge = container.querySelectorAll(`[data-edge="inner:2"]`);
    const solid = [...edge].filter((e) => !e.hasAttribute("stroke-dasharray"));
    const dashed = [...edge].filter((e) => e.hasAttribute("stroke-dasharray"));
    expect(solid).toHaveLength(2);
    expect(dashed).toHaveLength(1);
    // The fold: the tab's base, the middle two fifths of the 50 mm edge.
    expect(Math.abs(Number(dashed[0].getAttribute("x1")) - Number(dashed[0].getAttribute("x2")))).toBeCloseTo(20);
  });
});

describe("double walls and lock tabs on the folded shape", () => {
  it("show the lock tab going on from its page, and the wall folded back as a side of its own", () => {
    const { container } = render(<FoldedSvg net={net} design={{}} idPrefix="f" />);
    expect(container.querySelector(`[data-side="inner~2"]`)).not.toBeNull();
    expect(container.querySelector(`[data-side="inner"]`)).not.toBeNull();
  });
});
