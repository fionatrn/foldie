import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PrintSheet } from "@/components/PrintSheet";
import { normalizeDesign, type Design, type StickerElement } from "@/lib/design";
import { getTemplate } from "@/lib/templates";
import { inkLines } from "./FaceArt";
import { FoldedSvg } from "./FoldedSvg";

const cube = getTemplate("cube")!;
const leaf: StickerElement = { id: "l", kind: "sticker", sticker: "leaf", x: 0, y: 0, w: 32, h: 32, rotate: 0 };
const page = (el: StickerElement): Design => ({ front: { fill: "#FFFFFF", pattern: "none", elements: [el] } });
/** The leaf's stalk end, where its outline starts: bottom left as it is drawn. */
const startOf = (d: string) => d.match(/-?[\d.]+/g)!.slice(0, 2).map(Number);

describe("a mirrored sticker", () => {
  it("is mirrored in the lines laid over the folded shape", () => {
    const line = (el: StickerElement) => startOf(inkLines(page(el).front)[0].d);
    expect(line(leaf)).toEqual([-10, 11]);
    expect(line({ ...leaf, flipX: true })).toEqual([10, 11]);
    expect(line({ ...leaf, flipY: true })).toEqual([-10, -11]);

    const folded = (el: StickerElement) => render(<FoldedSvg net={cube} design={page(el)} idPrefix="f" />).container.querySelector('[data-side="front"] path[data-ink="leaf"]')!.getAttribute("d");
    expect(folded({ ...leaf, flipX: true })).not.toBe(folded(leaf));
  });

  it("is printed mirrored", () => {
    const printed = (el: StickerElement) => startOf(render(<PrintSheet net={cube} design={page(el)} />).container.querySelector('[data-sticker="leaf"] path')!.getAttribute("d")!);
    expect(printed({ ...leaf, flipX: true })).toEqual([10, 11]);
  });

  it("stays mirrored when the design is opened again, and so does a photo", () => {
    const design: Design = { front: { ...page({ ...leaf, flipX: true }).front, image: "data:x", photo: { x: 0, y: 0, scale: 1, rotate: 0, flipY: true } } };
    expect(normalizeDesign(JSON.parse(JSON.stringify(design)), cube.faces)).toEqual(design);
  });
});
