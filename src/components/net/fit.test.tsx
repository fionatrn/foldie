import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FoldStage } from "@/app/design/FoldStage";
import { getTemplate, TEMPLATES } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";
import { FoldViewer } from "./FoldViewer";

/** The room left around the drawn outlines on each side, as a share of the picture. */
function margins(c: HTMLElement) {
  const outlines = [...c.querySelectorAll("[data-side] > svg")];
  const [x, y, w, h] = outlines[0].getAttribute("viewBox")!.split(" ").map(Number);
  const points = outlines.flatMap((s) =>
    [...s.querySelectorAll("polygon, path")].flatMap((el) => {
      const n = (el.getAttribute("points") ?? el.getAttribute("d"))!.match(/-?[\d.]+(?:e-?\d+)?/g)?.map(Number) ?? [];
      return n.flatMap((v, i) => (i % 2 ? [] : [[v, n[i + 1]]]));
    }),
  );
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return {
    left: (Math.min(...xs) - x) / w,
    right: (x + w - Math.max(...xs)) / w,
    top: (Math.min(...ys) - y) / h,
    bottom: (y + h - Math.max(...ys)) / h,
  };
}

describe("a folded shape fitted to its picture, as on a template card", () => {
  it.each(TEMPLATES.map((t) => [t.name, t] as const))("%s fills it one way and sits in the middle the other", (_, net) => {
    const m = margins(render(<FoldedSvg net={net} design={{}} idPrefix="t" fit />).container);
    expect(m.left).toBeCloseTo(m.right, 2);
    expect(m.top).toBeCloseTo(m.bottom, 2);
    expect(Math.min(m.left, m.top)).toBeCloseTo(0, 2);
  });
});

/** How big side `id` is drawn, by the outline it is drawn with; 0 where it faces away. */
function drawn(c: HTMLElement, id: string) {
  const outline = c.querySelector(`[data-side="${id}"] > svg polygon, [data-side="${id}"] > svg path`);
  const n = (outline?.getAttribute("points") ?? outline?.getAttribute("d") ?? "").match(/-?[\d.]+(?:e-?\d+)?/g)?.map(Number) ?? [];
  const pts = n.flatMap((v, i) => (i % 2 ? [] : [[v, n[i + 1]]]));
  return Math.abs(pts.reduce((sum, [x, y], i) => sum + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0)) / 2;
}

describe("the mystery box, first seen", () => {
  const net = getTemplate("mystery-box")!;
  it.each([
    ["on its card", <FoldedSvg key="a" net={net} design={{}} idPrefix="a" fit />],
    ["in the preview beside the cards", <FoldViewer key="b" net={net} design={{}} idPrefix="b" />],
    ["on the design page", <FoldStage key="c" net={net} design={{}} progress={1} selected={null} turnOf={() => 0} onSelect={() => {}} />],
  ])("shows its front well before the walls beside it %s", (_, view) => {
    const { container } = render(view);
    const front = drawn(container, "front");
    expect(front).toBeGreaterThan(0);
    expect(front).toBeGreaterThan(drawn(container, "left") * 1.2);
    // The wall on its other side is edge-on, not a sliver with squashed print on it.
    expect(drawn(container, "right")).toBeLessThan(front * 0.01);
  });
});
