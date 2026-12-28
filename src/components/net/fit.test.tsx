import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TEMPLATES } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";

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
