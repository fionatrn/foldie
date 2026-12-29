import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PrintSheet } from "@/components/PrintSheet";
import type { Design } from "@/lib/design";
import { getTemplate } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";

const cube = getTemplate("cube")!;
// On a 50 mm side, the right half of a 60 × 30 picture, in a box of 30 × 30.
const design: Design = {
  front: { fill: "#FFFFFF", pattern: "none", elements: [], image: "data:x", photo: { x: 5, y: 0, scale: 1, rotate: 0, wide: 0.6, tall: 0.6, crop: { x: 0.5, y: 0, w: 0.5, h: 1 } } },
};

/** The window a cropped photo is seen through, and the picture behind it, each as x, y, width, height. */
function seen(container: HTMLElement, within = "") {
  const image = container.querySelector(`${within} image`)!;
  const box = (el: Element) => ["x", "y", "width", "height"].map((k) => Number(el.getAttribute(k)));
  return { window: box(image.parentElement!), picture: box(image), clips: image.parentElement!.getAttribute("overflow") };
}

describe("a cropped photo", () => {
  const right = { window: [-15, -15, 30, 30], picture: [-45, -15, 60, 30], clips: "hidden" };

  it("shows its part alone on the folded shape and in print", () => {
    expect(seen(render(<FoldedSvg net={cube} design={design} idPrefix="f" />).container, '[data-side="front"]')).toEqual(right);
    expect(seen(render(<PrintSheet net={cube} design={design} />).container)).toEqual(right);
  });
});
