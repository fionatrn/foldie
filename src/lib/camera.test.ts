import { describe, expect, it } from "vitest";
import { apply, blend, fitNet, fitPage, nextQuarter, panBy, snapTurn, viewMatrix, zoomAbout, type Camera } from "./camera";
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

  it("fits an upside-down page turned all the way upright", () => {
    const page = fitPage(face("back"), 600, 600);
    expect(Math.abs(page.r)).toBe(180);
    expect(page.s).toBeGreaterThan(fitNet(cube, 600, 600).s);
  });

  it("fits a page to the room the view has, wide or tall", () => {
    const square = fitPage(face("front"), 600, 600).s;
    expect(fitPage(face("front"), 1200, 600).s).toBeCloseTo(square);
    expect(fitPage(face("front"), 1200, 1200).s).toBeCloseTo(square * 2);
    expect(fitPage(face("front"), 300, 1200).s).toBeCloseTo(square / 2);
  });

  it("fits a page turned on its side by that side, the way it was turned", () => {
    const long = { id: "p", name: "P", points: [[0, 0], [100, 0], [100, 20], [0, 20]] as [number, number][] };
    const [flat, turned] = [fitPage(long, 600, 200), fitPage(long, 600, 200, 90)];
    expect(turned.r - flat.r).toBe(90);
    expect(flat.s).toBeCloseTo(600 / 100 / 1.6);
    expect(turned.s).toBeCloseTo(200 / 100 / 1.6);
  });

  it("settles a turn on 0, 90, 180 or 270 degrees when it comes close", () => {
    expect(snapTurn(5)).toBe(0);
    expect(snapTurn(-6)).toBe(0);
    expect(snapTurn(84)).toBe(90);
    expect(snapTurn(186)).toBe(180);
    expect(snapTurn(272)).toBe(-90);
    expect(snapTurn(40)).toBe(40);
    // Free, it stays where it is.
    expect(snapTurn(84, true)).toBe(84);
    expect(snapTurn(272, true)).toBe(-88);
  });

  it("turns a quarter on clockwise, straightening a crooked turn first", () => {
    expect(nextQuarter(0)).toBe(90);
    expect(nextQuarter(90)).toBe(180);
    expect(nextQuarter(180)).toBe(-90);
    expect(nextQuarter(-90)).toBe(0);
    expect(nextQuarter(37)).toBe(90);
    expect(nextQuarter(-170)).toBe(-90);
  });

  it("glides the short way round", () => {
    const mid = blend({ x: 0, y: 0, s: 1, r: 170 }, { x: 0, y: 0, s: 4, r: -170 }, 0.5);
    expect(mid.r).toBeCloseTo(180);
    expect(mid.s).toBeCloseTo(2);
  });
});
