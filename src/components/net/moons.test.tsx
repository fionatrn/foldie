import { cleanup, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Design } from "@/lib/design";
import { finishedTemplate, type Finishing } from "@/lib/finish";
import { apply, foldTransforms, type NetTemplate, type Tab, type Vec2, type Vec3 } from "@/lib/net";
import type { CustomNet } from "@/lib/templates";
import { PrintSheet } from "../PrintSheet";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

/** A box, 50 mm each way, without side walls: front, base, back, lid, and a page 30 mm deep off the lid, down over the front. */
const box: CustomNet = {
  name: "Box",
  root: "base",
  points: { a: [0, 0], b: [50, 0], c: [0, 50], d: [50, 50], e: [0, 100], f: [50, 100], g: [0, 150], h: [50, 150], i: [0, 200], j: [50, 200], k: [0, 230], l: [50, 230] },
  pages: {
    front: { corners: ["a", "b", "d", "c"], fold: 90 },
    base: { corners: ["c", "d", "f", "e"], fold: 0 },
    back: { corners: ["e", "f", "h", "g"], fold: 90 },
    lid: { corners: ["g", "h", "j", "i"], fold: 90 },
    over: { corners: ["i", "j", "l", "k"], fold: 90 },
  },
};
const moon: Tab = { face: "over", edge: 2, kind: "moon" };
const made = (more: Partial<Finishing> = {}) => finishedTemplate(box, { tabs: [moon], sides: {}, ...more });

const points = (el: Element): Vec2[] => el.getAttribute("points")!.trim().split(/\s+/).map((p) => p.split(",").map(Number) as Vec2);
const ends = (el: Element): [Vec2, Vec2] => [
  [Number(el.getAttribute("x1")), Number(el.getAttribute("y1"))],
  [Number(el.getAttribute("x2")), Number(el.getAttribute("y2"))],
];
const folded = (net: NetTemplate, face: string, p: Vec2): Vec3 => apply(foldTransforms(net, 1).get(face)!, [p[0], p[1], 0]);

describe("a half-moon lock on the print sheet", () => {
  it("cuts the slit and the half-moon's curve solid, its straight side a fold", () => {
    const { container } = render(<PrintSheet net={made()} design={{}} />);
    const slit = container.querySelector(`[data-lock="over"]`)!;
    const curve = container.querySelector(`[data-moon="front"]`)!;
    for (const cut of [slit, curve]) {
      expect(cut).toHaveAttribute("stroke", "#3A3836");
      expect(cut).not.toHaveAttribute("stroke-dasharray");
    }
    const base = container.querySelector(`[data-moon-fold="front"]`)!;
    expect(base).toHaveAttribute("data-fold");
    expect(base).toHaveAttribute("stroke-dasharray");
  });

  it("cuts them where they meet once folded: the printed half-moon's straight side lies in the printed slit", () => {
    const net = made();
    const { container } = render(<PrintSheet net={net} design={{}} />);
    const [s0, s1] = points(container.querySelector(`[data-lock="over"]`)!).map((p) => folded(net, "over", p));
    const along = s1.map((v, i) => v - s0[i]) as Vec3;
    const len = Math.hypot(...along);
    for (const p of ends(container.querySelector(`[data-moon-fold="front"]`)!)) {
      const v = folded(net, "front", p).map((x, i) => x - s0[i]);
      const t = v.reduce((s, x, i) => s + (x * along[i]) / len, 0);
      // On the slit's line, between its ends.
      expect(Math.hypot(...v.map((x, i) => x - (along[i] / len) * t))).toBeCloseTo(0, 5);
      expect(t).toBeGreaterThan(0);
      expect(t).toBeLessThan(len);
    }
  });

  it("adds no flap: the page's edge is cut as before", () => {
    const { container } = render(<PrintSheet net={made()} design={{}} />);
    expect(container.querySelector("[data-flap]")).toBeNull();
    const edge = container.querySelector(`[data-edge="over:2"]`)!;
    expect(edge).not.toHaveAttribute("data-fold");
  });

  it("prints no fold for it when no creases are asked for, the cuts staying", () => {
    const { container } = render(<NetSvg net={made()} design={{}} idPrefix="t" print folds={false} />);
    expect(container.querySelector("[data-moon-fold]")).toBeNull();
    expect(container.querySelector("[data-moon]")).not.toBeNull();
  });
});

describe("a half-moon lock that lands on no page any more", () => {
  it("goes, slit and half-moon and the lock itself", () => {
    const net = finishedTemplate({ ...box, pages: { ...box.pages, over: { ...box.pages.over, fold: 40 } } }, { tabs: [moon, { face: "front", edge: 1 }], sides: {} });
    expect(net.tabs).toEqual([{ face: "front", edge: 1 }]);
    const { container } = render(<PrintSheet net={net} design={{}} />);
    expect(container.querySelector("[data-moon], [data-lock]")).toBeNull();
  });
});

describe("a half-moon lock on the folded shape", () => {
  /** The yaw the box's front (at y 50 on its base, the box beyond it) faces the viewer at. */
  const FRONT = 0;

  /** Seen from a little above, or below (`pitch`), turned by `yaw`, at `progress`. */
  const show = (net: NetTemplate, { progress = 1, design = {}, yaw = 0, pitch = 20 }: { progress?: number; design?: Design; yaw?: number; pitch?: number } = {}) => {
    const { container } = render(<FoldedSvg net={net} design={design} idPrefix="f" yaw={yaw} pitch={pitch} progress={progress} />);
    const side = (id: string) => container.querySelector<HTMLElement>(`[data-side="${id}"]`)!;
    return { side, layer: (id: string) => Number(side(id).style.zIndex) };
  };

  it("shows the page on top over the one beneath, and the half-moon popped up over both", () => {
    const order = (yaw: number) => {
      const { layer } = show(made(), { yaw });
      const seen = ["front", "over", "front~moon0"].sort((a, b) => layer(a) - layer(b));
      cleanup();
      return seen;
    };
    // However it is turned, as long as the front is seen from outside; from inside, the other way round.
    const outside = [-60, -30, 0, 30, 60].map((d) => order(FRONT + d));
    for (const seen of outside) expect(seen).toEqual(["front", "over", "front~moon0"]);
    expect(order(FRONT + 180).at(-1)).toBe("front");
  });

  it("draws the slit on the page on top", () => {
    const { side } = show(made());
    expect(side("over").querySelector(`[data-line="slit-0"]`)).not.toBeNull();
  });

  it("opens with the net: flat, the half-moon lies in its page, printed as its page is", () => {
    const { side } = show(made(), { progress: 0, pitch: -60, design: { front: { fill: "#F6C1CC", pattern: "none", elements: [] } } });
    expect(side("front~moon0").innerHTML).toContain("#F6C1CC");
  });

  it("shows none without the lock", () => {
    const { side } = show(finishedTemplate(box, { tabs: [], sides: {} }));
    expect(side("front~moon0")).toBeNull();
  });

  it("closes a card folded in half: its two halves lie on each other, no wall's gap between them", () => {
    const card: CustomNet = {
      name: "Card",
      root: "back",
      points: { a: [0, 0], b: [50, 0], c: [0, 50], d: [50, 50], e: [0, 90], f: [50, 90] },
      pages: { back: { corners: ["a", "b", "d", "c"], fold: 0 }, over: { corners: ["c", "d", "f", "e"], fold: 180 } },
    };
    const { side } = show(finishedTemplate(card, { tabs: [moon], sides: {} }));
    expect(side("back~moon0")).not.toBeNull();
    expect(side("back~over")).toBeNull();
  });
});
