import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { shapeOn, stickerOn, textOn, type Design, type FaceElement } from "@/lib/design";
import type { Face } from "@/lib/net";
import { getTemplate } from "@/lib/templates";
import { inkLinesOf } from "./FaceArt";
import { NetSvg } from "./NetSvg";

const cube = getTemplate("cube")!;
const at = { x: 0, y: 0, rotate: 0 };
const star = (w: number, h = w) => ({ ...at, id: "star", kind: "sticker", sticker: "star", w, h }) as const;
const heart = (w: number, h = w) => ({ ...at, id: "heart", kind: "shape", shape: "heart", w, h }) as const;
const tag = (w: number, h = w) => ({ ...at, id: "tag", kind: "label", label: "tag", text: "hi", w, h }) as const;
/** A stroke of the hand font, as measured on its letters: this share of the font size. */
const HAND_STROKE = 0.0566;

/** The width (mm) each thing on the page is stroked with. */
const drawn = (elements: FaceElement[]) => {
  const design: Design = { front: { fill: "#FFFFFF", pattern: "none", elements } };
  const { container, unmount } = render(<NetSvg net={cube} design={design} idPrefix="t" print />);
  const front = container.querySelector('[data-face="front"]')!;
  const widths = [...front.querySelectorAll("[data-sticker], [data-shape], [data-label]")].map((e) => Number(e.getAttribute("stroke-width")));
  unmount();
  return widths;
};

describe("a line's width, not set by hand", () => {
  it("is the same for a shape, a sticker and a text sticker as large", () => {
    for (const size of [5, 12, 20, 45]) {
      const [s, h, t] = drawn([star(size), heart(size), tag(size)]);
      expect(h).toBe(s);
      expect(t).toBe(s);
    }
  });

  it("matches the strokes of a text, each as it is first put on a page", () => {
    for (const side of [60, 90, 120]) {
      const face: Face = { id: "f", name: "F", points: [[0, 0], [side, 0], [side, side], [0, side]] };
      const stroke = textOn(face, "Hello").size * HAND_STROKE;
      const [s, c] = drawn([stickerOn(face, "star"), shapeOn(face, "circle")]);
      expect(s).toBeCloseTo(stroke, 1);
      expect(c).toBeCloseTo(stroke, 1);
    }
  });

  it("goes by the thing's own size, as a text's strokes do: finer small, wider large", () => {
    const [small, middle, large] = [5, 25, 50].map((w) => drawn([heart(w)])[0]);
    expect(small).toBeLessThan(middle);
    expect(large).toBeCloseTo(2 * middle);
  });

  it("gets only a little finer on small things: at half the size it keeps more than three quarters", () => {
    for (const w of [20, 12, 8]) {
      const [whole, half] = [w, w / 2].map((side) => drawn([star(side)])[0]);
      expect(half / whole).toBeGreaterThan(0.75);
      expect(half).toBeLessThan(whole);
    }
    // Still open enough to make out: a tenth of the smallest a sticker can be.
    expect(drawn([star(3)])[0]).toBeLessThanOrEqual(0.31);
  });

  it("does not change with what else is on the page", () => {
    const text = textOn(cube.faces[0], "Hello");
    expect(drawn([star(20), heart(20), { ...text, size: 30, bold: true }])).toEqual(drawn([star(20), heart(20)]));
  });

  it("gives way to a shape's own width once that is set, small or large", () => {
    expect(drawn([{ ...heart(5), line: 2 }, { ...heart(50), line: 0.3 }])).toEqual([2, 0.3]);
  });

  it("gives way to a sticker's or text sticker's own width too, flat and on the folded shape", () => {
    const icing = { ...at, id: "i", kind: "sticker", sticker: "icing", w: 80, h: 6 } as const;
    const own: FaceElement[] = [{ ...star(5), line: 2 }, { ...tag(50), line: 0.3 }, { ...icing, line: 1.4 }];
    expect(drawn(own)).toEqual([2, 0.3, 1.4]);
    // The folded view draws these lines apart from the page's picture.
    const folded = new Set(own.flatMap((el) => inkLinesOf(el, "#3A3836").map((l) => l.width)));
    expect([...folded]).toEqual([2, 0.3, 1.4]);
  });

  it("stays fine on a band that runs across a whole page", () => {
    const icing = { ...at, id: "i", kind: "sticker", sticker: "icing", w: 80, h: 6 } as const;
    expect(drawn([icing])).toEqual([0.7]);
  });
});
