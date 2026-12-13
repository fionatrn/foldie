import { describe, expect, it } from "vitest";
import { keepOn, LINE_MARGIN, moveOn, newLine, onPage } from "./lines";
import type { Face } from "./net";

/** The cube's middle page: 50 mm square, from (100, 100). */
const page: Face = { id: "c2_2", name: "Page 2", points: [[100, 100], [150, 100], [150, 150], [100, 150]] };

describe("newLine", () => {
  it("is a slit across the middle of its page, level as the page's art is, half as long as the page is wide", () => {
    const line = newLine(page, "l1");
    expect(line).toMatchObject({ id: "l1", face: "c2_2", kind: "slit" });
    expect(line.a[1]).toBeCloseTo(125);
    expect(line.b[1]).toBeCloseTo(125);
    expect(line.a[0]).toBeCloseTo(112.5);
    expect(line.b[0]).toBeCloseTo(137.5);
  });

  it("runs upright on the page's art when the page is turned a quarter", () => {
    const line = newLine({ ...page, upright: 90 }, "l1");
    expect(line.a[0]).toBeCloseTo(125);
    expect(line.b[0]).toBeCloseTo(125);
    expect(Math.abs(line.b[1] - line.a[1])).toBeCloseTo(25);
  });

  it("is never longer than the page leaves room for, on a narrow triangle", () => {
    const tri: Face = { id: "t", name: "T", points: [[0, 0], [40, 0], [20, 10]] };
    const line = newLine(tri, "l1");
    for (const p of [line.a, line.b]) expect(onPage(p, tri)).toBe(true);
  });
});

describe("keepOn", () => {
  it("stops an end dragged past the page's edge LINE_MARGIN inside it", () => {
    const line = keepOn({ ...newLine(page, "l1"), b: [170, 125] }, page);
    expect(line.b[0]).toBeCloseTo(150 - LINE_MARGIN);
    expect(line.b[1]).toBeCloseTo(125);
    expect(line.a[0]).toBeCloseTo(112.5);
  });
});

describe("moveOn", () => {
  it("moves the whole line, keeping its length, until an end reaches the page's margin", () => {
    const line = moveOn(newLine(page, "l1"), 20, 0, page);
    expect(line.b[0]).toBeCloseTo(150 - LINE_MARGIN);
    expect(line.a[0]).toBeCloseTo(150 - LINE_MARGIN - 25);
  });
});
