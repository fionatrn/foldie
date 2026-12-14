import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Design } from "@/lib/design";
import { getTemplate } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";

const cube = getTemplate("cube")!;
const design: Design = { front: { fill: "#F4B6C4", pattern: "none", elements: [] } };
/** The front's picture, the layer laid on in px by a perspective map. */
const picture = (root: ParentNode) => root.querySelector<SVGElement>('[data-side="front"] svg[width]')!;

afterEach(() => vi.restoreAllMocks());

describe("the folded shape's pictures and its outlines", () => {
  it("move together when the stage changes size: the picture is placed again before the browser paints", () => {
    let rect = new DOMRect(0, 0, 400, 400);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => rect);
    let resized: () => void = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          resized = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(<FoldedSvg net={cube} design={design} idPrefix="s" />);
    const before = picture(container).style.transform;

    // The browser calls the observer after layout and paints right after it: no later turn to catch up in.
    rect = new DOMRect(0, 0, 800, 800);
    resized();

    expect(picture(container).style.transform).not.toBe(before);
    vi.unstubAllGlobals();
  });

  it("shows no picture until the stage is measured, so a page drawn on the server never paints it in the wrong place", () => {
    const html = document.createElement("div");
    html.innerHTML = renderToString(<FoldedSvg net={cube} design={design} idPrefix="s" />);
    expect(picture(html).closest("[style*='visibility:hidden'], [style*='visibility: hidden']")).not.toBeNull();
  });
});
