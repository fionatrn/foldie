import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Design, FaceElement, TextElement } from "@/lib/design";
import { getTemplate } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

const cube = getTemplate("cube")!;
const at = { x: 0, y: 0, rotate: 0 };
const star = { ...at, id: "star", kind: "sticker", sticker: "star", w: 20, h: 20 } as const;
const heart = { ...at, id: "heart", kind: "shape", shape: "heart", w: 20, h: 20 } as const;
const tag = { ...at, id: "tag", kind: "label", label: "tag", text: "hi", w: 30, h: 20 } as const;
/** In the hand font a line is 0.0566 of the size: 0.566 mm. */
const title: TextElement = { ...at, id: "title", kind: "text", text: "Hello", size: 10 };

const page = (elements: FaceElement[]): Design => ({ front: { fill: "#FFFFFF", pattern: "none", elements } });
/** The width (mm) each thing on the flat page is stroked with. */
const flat = (elements: FaceElement[]) => {
  const { container, unmount } = render(<NetSvg net={cube} design={page(elements)} idPrefix="t" print />);
  const front = container.querySelector('[data-face="front"]')!;
  const widths = [...front.querySelectorAll("[data-sticker], [data-shape], [data-label]")].map((e) => Number(e.getAttribute("stroke-width")));
  unmount();
  return widths;
};

describe("the lines on a page, none set by hand", () => {
  it("are one width without a text: shape, sticker and text sticker alike", () => {
    expect(flat([star, heart, tag])).toEqual([0.7, 0.7, 0.7]);
  });

  it("are as wide as the strokes of the page's text", () => {
    for (const w of flat([star, heart, tag, title])) expect(w).toBeCloseTo(0.566);
    for (const w of flat([star, heart, tag, { ...title, size: 16 }])) expect(w).toBeCloseTo(0.9056);
    // A bold text has wider strokes, and so has another font.
    for (const w of flat([star, heart, tag, { ...title, bold: true }])) expect(w).toBeCloseTo(0.9);
    for (const w of flat([star, heart, tag, { ...title, font: "serif" }])) expect(w).toBeCloseTo(0.85);
  });

  it("go by the largest text: a caption under the title changes none, nor does a text still empty", () => {
    const small: TextElement = { ...title, id: "small", size: 4 };
    for (const w of flat([star, small, heart, title, { ...title, id: "empty", text: " ", size: 30 }])) expect(w).toBeCloseTo(0.566);
  });

  it("stay clear lines beside a small text", () => {
    expect(flat([star, heart, tag, { ...title, size: 2 }])).toEqual([0.5, 0.5, 0.5]);
  });

  it("get finer on a small shape as they do on a small sticker, so its drawing stays open", () => {
    const [s, h] = flat([{ ...star, w: 6, h: 6 }, { ...heart, w: 6, h: 6 }]);
    expect(h).toBe(s);
    expect(h).toBeCloseTo(0.356, 3);
  });

  it("leave a shape's width alone once it is set by hand", () => {
    expect(flat([{ ...heart, line: 2 }, title])).toEqual([2]);
  });

  it("match on the folded shape too", () => {
    const { container } = render(<FoldedSvg net={cube} design={page([star, { ...heart, shape: "star" }, tag, title])} idPrefix="f" />);
    const widths = [...container.querySelectorAll('[data-side="front"] :is([data-ink], [data-shape])')].map((e) => Number(e.getAttribute("stroke-width")));
    expect(widths.length).toBeGreaterThanOrEqual(3);
    for (const w of widths) expect(w / widths[0]).toBeCloseTo(1, 1);
    const bare = render(<FoldedSvg net={cube} design={page([star])} idPrefix="g" />).container.querySelector('[data-side="front"] [data-ink]')!;
    expect(widths[0] / Number(bare.getAttribute("stroke-width"))).toBeCloseTo(0.566 / 0.7);
  });
});
