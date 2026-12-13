import { describe, expect, it } from "vitest";
import { bounds, type Face, type Vec2 } from "./net";
import { fitsOn, newWindow, towards, WINDOW_MARGIN, windowOutline, type Window } from "./windows";

const win = (o: Partial<Window>): Window => ({ id: "w", face: "f", shape: "heart", x: 0, y: 0, w: 20, h: 20, rotate: 0, ...o });

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

describe("newWindow", () => {
  it("is a heart in the middle of its page, half as wide as the page, upright as the page's art", () => {
    const face: Face = { id: "side", name: "Side", points: rect(100, 0, 60, 40), upright: 90 };
    expect(newWindow(face, "w1")).toEqual({ id: "w1", face: "side", shape: "heart", x: 130, y: 20, w: 20, h: 20, rotate: 90 });
  });

  it("on a triangle, sits on its middle and small enough to fit", () => {
    const roof: Face = { id: "roof", name: "Roof", points: [[0, 60], [30, 0], [60, 60]] };
    const w = newWindow(roof, "w2");
    expect([w.x, w.y]).toEqual([30, 40]);
    expect(fitsOn(w, roof)).toBe(true);
    expect(w.w).toBeGreaterThan(10);
  });
});

describe("windowOutline", () => {
  it("fills its box exactly, a heart as much as a circle", () => {
    for (const shape of ["heart", "circle", "rounded", "arch", "star"] as const) {
      const b = bounds(windowOutline(win({ shape, x: 40, y: 10, w: 30, h: 20 })));
      expect([b.minX, b.maxX, b.minY, b.maxY].map((v) => Math.round(v * 100) / 100), shape).toEqual([25, 55, 0, 20]);
    }
  });

  it("turned a quarter, is as tall as it was wide", () => {
    const b = bounds(windowOutline(win({ shape: "rounded", w: 40, h: 10, rotate: 90 })));
    expect(b.w).toBeCloseTo(10, 6);
    expect(b.h).toBeCloseTo(40, 6);
  });

  it("is round for a circle: every point as far from the middle", () => {
    for (const [x, y] of windowOutline(win({ shape: "circle", x: 5, y: 5, w: 20, h: 20 }))) expect(Math.hypot(x - 5, y - 5)).toBeCloseTo(10, 1);
  });
});

describe("keeping a window inside its page", () => {
  const page: Face = { id: "f", name: "Page", points: rect(0, 0, 60, 40) };

  it("fits where it keeps the margin from every edge, not where it comes closer", () => {
    expect(fitsOn(win({ shape: "rounded", x: 30, y: 20, w: 20, h: 20 }), page)).toBe(true);
    expect(fitsOn(win({ shape: "rounded", x: 60 - WINDOW_MARGIN - 10, y: 20, w: 20, h: 20 }), page)).toBe(true);
    expect(fitsOn(win({ shape: "rounded", x: 60 - WINDOW_MARGIN - 9, y: 20, w: 20, h: 20 }), page)).toBe(false);
  });

  it("does not fit on a triangle where its corner pokes past the slanted side", () => {
    const tri: Face = { id: "t", name: "Roof", points: [[0, 40], [30, 0], [60, 40]] };
    expect(fitsOn(win({ shape: "rounded", x: 30, y: 28, w: 12, h: 12 }), tri)).toBe(true);
    expect(fitsOn(win({ shape: "rounded", x: 30, y: 12, w: 12, h: 12 }), tri)).toBe(false);
  });

  it("dragged past the edge, stops at the margin", () => {
    const from = win({ shape: "rounded", x: 30, y: 20, w: 20, h: 20 });
    const got = towards(from, { ...from, x: 80 }, page);
    expect(got.x).toBeCloseTo(60 - WINDOW_MARGIN - 10, 1);
    expect(got.y).toBe(20);
  });

  it("grown past the edge, stops growing at the margin", () => {
    const from = win({ shape: "rounded", x: 30, y: 20, w: 20, h: 20 });
    const got = towards(from, { ...from, h: 60 }, page);
    expect(got.h).toBeCloseTo(40 - WINDOW_MARGIN * 2, 1);
    expect(got.w).toBe(20);
  });

  it("moved where it fits, goes all the way", () => {
    const from = win({ shape: "circle", x: 30, y: 20, w: 10, h: 10 });
    expect(towards(from, { ...from, x: 20, rotate: 30 }, page)).toEqual({ ...from, x: 20, rotate: 30 });
  });
});
