import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Design, ShapeElement } from "@/lib/design";
import { getTemplate } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

const cube = getTemplate("cube")!;
const heart: ShapeElement = { id: "h", kind: "shape", shape: "heart", x: 0, y: 0, w: 20, h: 18, rotate: 0, filled: true, fill: "#F4B6C4", color: "#6A83A3", line: 1.2 };
const on = (el: ShapeElement): Design => ({ front: { fill: "#FFFFFF", pattern: "none", elements: [el] } });

describe("a shape on the print sheet", () => {
  it("is filled and outlined as set, its outline the width it was given in mm", () => {
    const { container } = render(<NetSvg net={cube} design={on(heart)} idPrefix="t" print />);
    const drawn = container.querySelector('[data-shape="heart"]')!;
    expect(drawn).toHaveAttribute("fill", "#F4B6C4");
    expect(drawn).toHaveAttribute("stroke", "#6A83A3");
    expect(drawn).toHaveAttribute("stroke-width", "1.2");
  });

  it("keeps that width however far it is stretched", () => {
    const { container } = render(<NetSvg net={cube} design={on({ ...heart, w: 60, h: 10 })} idPrefix="t" print />);
    expect(container.querySelector('[data-shape="heart"]')).toHaveAttribute("stroke-width", "1.2");
  });
});

describe("a shape on the folded shape", () => {
  /** The side's picture: the page's art laid on the side in one piece, as an image is. */
  const inPicture = (el: Element) => !!el.closest("svg[width]");

  it("is laid on the side in perspective, as the stickers' lines are, not in the side's picture", () => {
    const { container } = render(<FoldedSvg net={cube} design={on(heart)} idPrefix="f" />);
    const drawn = container.querySelectorAll('[data-side="front"] [data-shape="heart"]');
    expect(drawn).toHaveLength(1);
    expect(inPicture(drawn[0])).toBe(false);
    expect(drawn[0]).toHaveAttribute("fill", "#F4B6C4");
    expect(drawn[0]).toHaveAttribute("stroke", "#6A83A3");
    expect(Number(drawn[0].getAttribute("stroke-width"))).toBeGreaterThan(0);
  });

  it("draws its outline as wide against the side as on paper", () => {
    const width = (line: number) => {
      const { container, unmount } = render(<FoldedSvg net={cube} design={on({ ...heart, line })} idPrefix="f" />);
      const w = Number(container.querySelector('[data-side="front"] [data-shape="heart"]')!.getAttribute("stroke-width"));
      unmount();
      return w;
    };
    expect(width(2.4) / width(1.2)).toBeCloseTo(2);
  });

  it("keeps everything on the page in the order it lies: under a shape stays under it, over it stays over", () => {
    const under: ShapeElement = { ...heart, id: "u", shape: "circle", filled: false, color: "#3A3836" };
    const over: ShapeElement = { ...heart, id: "o", shape: "square", outline: false, fill: "#FFFFFF" };
    const design: Design = {
      front: {
        fill: "#F4B6C4",
        pattern: "none",
        elements: [
          { id: "t1", kind: "text", text: "below", x: 0, y: 0, size: 5, rotate: 0 },
          under,
          over,
          { id: "t2", kind: "text", text: "above", x: 0, y: 0, size: 5, rotate: 0 },
        ],
      },
    };
    const { container } = render(<FoldedSvg net={cube} design={design} idPrefix="f" />);
    const side = container.querySelector('[data-side="front"]')!;
    const order = [...side.querySelectorAll("[data-shape], text")].map((e) => e.getAttribute("data-shape") ?? e.textContent);
    expect(order).toEqual(["below", "circle", "square", "above"]);
  });

  it("is only filled when its outline is left off", () => {
    const { container } = render(<FoldedSvg net={cube} design={on({ ...heart, outline: false })} idPrefix="f" />);
    const side = container.querySelector('[data-side="front"]')!;
    expect(side.querySelector('[data-shape="heart"]')).toHaveAttribute("fill", "#F4B6C4");
    expect(side.querySelector('[data-shape="heart"]')).not.toHaveAttribute("stroke-width");
  });
});

describe("a line", () => {
  const line: ShapeElement = { id: "l", kind: "shape", shape: "line", x: 0, y: 0, w: 30, h: 4, rotate: 0, line: 1 };

  it("prints as one straight stroke, as long as it was pulled", () => {
    const { container } = render(<NetSvg net={cube} design={on(line)} idPrefix="t" print />);
    const drawn = container.querySelector('[data-shape="line"]')!;
    expect(drawn).toHaveAttribute("d", "M -15 0 L 15 0");
    expect(drawn).toHaveAttribute("stroke-width", "1");
  });

  it("shows on the folded shape too", () => {
    const { container } = render(<FoldedSvg net={cube} design={on(line)} idPrefix="f" />);
    const drawn = container.querySelector('[data-side="front"] [data-shape="line"]')!;
    expect(drawn.getAttribute("d")).not.toMatch(/NaN|Z/);
    expect(Number(drawn.getAttribute("stroke-width"))).toBeGreaterThan(0);
  });
});

describe("a shape while the shape folds", () => {
  /** How big a side's picture is drawn before it is laid onto the screen, px across, on a stage 600 px square. */
  const drawnAt = (progress: number) => {
    const { container, unmount } = render(<FoldedSvg net={cube} design={on(heart)} progress={progress} idPrefix="f" />);
    const width = container.querySelector(`[data-side="front"] svg[width]`)?.getAttribute("width") ?? `none at ${progress}`;
    unmount();
    return width;
  };

  it("keeps its outline one width all the way: the side's picture is drawn at one size, not afresh each step", () => {
    const stage = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 600, 600));
    try {
      const sizes = [1, 0.9, 0.7, 0.5].map(drawnAt);
      expect(sizes).toEqual(sizes.map(() => sizes[0]));
    } finally {
      stage.mockRestore();
    }
  });
});
