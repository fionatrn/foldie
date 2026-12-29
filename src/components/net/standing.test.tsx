import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { holdStill, turnAbout } from "@/lib/pieces";
import { cubeCustomNet, customToTemplate, type CustomNet } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";

/** The middle of each side on the picture (x right, y down), by page. */
function middles(net: CustomNet, progress = 1) {
  const { container, unmount } = render(<FoldedSvg net={customToTemplate(net)} design={{}} idPrefix="t" progress={progress} />);
  const out = Object.fromEntries(
    Object.keys(net.pages).map((id) => {
      const n = container.querySelector(`[data-side="${id}"] > svg polygon`)!.getAttribute("points")!.split(" ").map((p) => p.split(",").map(Number));
      return [id, [0, 1].map((i) => n.reduce((s, p) => s + p[i], 0) / n.length)];
    }),
  );
  unmount();
  return out;
}

const expectSame = (a: ReturnType<typeof middles>, b: ReturnType<typeof middles>) => {
  for (const [id, p] of Object.entries(a)) p.forEach((v, i) => expect(b[id][i]).toBeCloseTo(v, 3));
};

// The cube folds round c2_3, its bottom; c2_1 is its top.
describe("a folded shape's picture", () => {
  it("stands as in the editor once its bottom was folded against a wall, which it folds round from then on", () => {
    const cube = cubeCustomNet();
    const held = holdStill(cube, "c2_3", "c2_2");
    expect(held.root).not.toBe(cube.root);
    expectSame(middles(cube), middles(held));
  });

  it("stands on the side it was turned onto in the editor", () => {
    const cube = cubeCustomNet();
    expect(middles(cube).c2_3[1]).toBeGreaterThan(middles(cube).c2_1[1]);
    const over = [0, 1].reduce((n) => turnAbout(n, "c2_3", 0, 90), cube);
    const now = middles(over);
    expect(now.c2_3[1]).toBeLessThan(now.c2_1[1]);
  });

  it("lies flat as ever when unfolded", () => {
    const cube = cubeCustomNet();
    expectSame(middles(cube, 0), middles(turnAbout(cube, "c2_3", 0, 90), 0));
  });
});
