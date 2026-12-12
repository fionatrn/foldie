import { describe, expect, it } from "vitest";
import type { NetTemplate, Vec2 } from "./net";
import { cm, fitScale, PAPERS, paperOf, placeOn, sheetSize, smallestPaper } from "./paper";

const rect = (w: number, h: number): Vec2[] => [[0, 0], [w, 0], [w, h], [0, h]];
/** One flat page, no tabs: the sheet is the page plus 6 mm each side. */
const flat = (w: number, h: number): Pick<NetTemplate, "faces" | "tabs"> => ({ faces: [{ id: "p", name: "Page", points: rect(w, h) }], tabs: [] });
const a = (id: string) => paperOf(id);

describe("paper sizes", () => {
  it("falls back to A4 for an unknown paper", () => {
    expect(paperOf("nope").name).toBe("A4");
    expect(paperOf("a5").name).toBe("A5");
  });

  it("measures the sheet with its margin, times the scale", () => {
    expect(sheetSize(flat(100, 50))).toEqual([112, 62]);
    expect(sheetSize(flat(100, 50), 0.5)).toEqual([56, 31]);
  });

  it("puts a sheet upright, turned or nowhere", () => {
    expect(placeOn([180, 260], a("a4"))).toBe("portrait");
    expect(placeOn([260, 180], a("a4"))).toBe("landscape");
    expect(placeOn([260, 260], a("a4"))).toBeNull();
    expect(placeOn([120, 60], a("a4"))).toBe("landscape");
  });

  it("scales a net to the largest that fits each paper, either way round", () => {
    const net = flat(388, 182); // sheet 400 × 194
    expect(fitScale(net, a("a4"))).toBeCloseTo(281 / 400);
    expect(fitScale(net, a("a3"))).toBeCloseTo(404 / 400);
    expect(placeOn(sheetSize(net, fitScale(net, a("a5"))), a("a5"))).not.toBeNull();
  });

  it("finds the smallest paper a net fits on", () => {
    expect(smallestPaper(flat(100, 150), 1)?.name).toBe("A5");
    expect(smallestPaper(flat(180, 250), 1)?.name).toBe("A4");
    expect(smallestPaper(flat(250, 380), 1)?.name).toBe("A3");
    expect(smallestPaper(flat(1000, 1000), 1)).toBeNull();
    expect(smallestPaper(flat(180, 250), 1, a("letter"))?.name).toBe("Letter");
    // Too big for any US paper: an A size it is.
    expect(smallestPaper(flat(250, 380), 1, a("letter"))?.name).toBe("A3");
  });

  it("lists every paper once", () => {
    expect(new Set(PAPERS.map((p) => p.id)).size).toBe(PAPERS.length);
  });

  it("writes millimetres as centimetres", () => {
    expect(cm(63)).toBe("6.3");
    expect(cm(60)).toBe("6");
    expect(cm(62.6)).toBe("6.3");
  });
});
