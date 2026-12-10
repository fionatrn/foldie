import { describe, expect, it } from "vitest";
import { LINE, LINE_MIN, smallLine } from "./line";

describe("smallLine", () => {
  it("shrinks with the card, between the finest line and the usual one", () => {
    expect(smallLine(150)).toBe(`clamp(${LINE_MIN}px, 0.950cqw, ${LINE}px)`);
  });

  it("draws a larger net finer still", () => {
    const share = (extent: number) => parseFloat(smallLine(extent).split(", ")[1]);
    expect(share(360)).toBeCloseTo(share(180) / 2);
  });
});
