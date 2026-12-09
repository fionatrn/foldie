import { describe, expect, it } from "vitest";
import { apply, blend, fitNet, fitPage, panBy, turnAt, viewMatrix, zoomAbout, type Camera } from "./camera";
import { getTemplate } from "./templates";

const cube = getTemplate("cube")!;
const face = (id: string) => cube.faces.find((f) => f.id === id)!;

describe("camera", () => {
  it("keeps the net point under the pointer where it is while zooming and turning", () => {
    const cam: Camera = { x: 20, y: 30, s: 3, r: 0 };
    const at: [number, number] = [120, 410];
    const before = apply(viewMatrix(cam, 600, 500), [0, 0]);
    const under = [(at[0] - before[0]) / 3, (at[1] - before[1]) / 3] as [number, number];

    const next = zoomAbout(cam, 7, 40, at, 600, 500);

    const [x, y] = apply(viewMatrix(next, 600, 500), under);
    expect(x).toBeCloseTo(at[0]);
    expect(y).toBeCloseTo(at[1]);
  });

  it("slides by the screen distance, whatever the turn", () => {
    const cam: Camera = { x: 0, y: 0, s: 2, r: 90 };
    const p: [number, number] = [5, 5];
    const [x0, y0] = apply(viewMatrix(cam, 400, 400), p);
    const [x1, y1] = apply(viewMatrix(panBy(cam, [30, -10]), 400, 400), p);
    expect([x1 - x0, y1 - y0].map((n) => Math.round(n))).toEqual([30, -10]);
  });

  it("turns towards an upside-down page only as you zoom in on it", () => {
    const net = fitNet(cube, 600, 600).s;
    const page = fitPage(face("back"), 600, 600);
    expect(Math.abs(page.r)).toBe(180);
    expect(turnAt(net, face("back"), cube, 600, 600)).toBe(0);
    expect(Math.abs(turnAt(page.s, face("back"), cube, 600, 600))).toBe(180);
    expect(turnAt(page.s, null, cube, 600, 600)).toBe(0);
  });

  it("glides the short way round", () => {
    const mid = blend({ x: 0, y: 0, s: 1, r: 170 }, { x: 0, y: 0, s: 4, r: -170 }, 0.5);
    expect(mid.r).toBeCloseTo(180);
    expect(mid.s).toBeCloseTo(2);
  });
});
