import { describe, expect, it } from "vitest";
import { snapEnd, snapMiddle } from "./snap";

describe("snapEnd", () => {
  it("settles a line's end where the line runs in a step of 45° nearby, as far out as it is pulled", () => {
    expect(snapEnd([10, 10], [30, 11])).toEqual([30, 10]);
    expect(snapEnd([10, 10], [9.5, -20])).toEqual([10, -20]);
    // 20 across and 21 down: on the diagonal, 20.5 each way.
    const [x, y] = snapEnd([0, 0], [20, 21]);
    expect(x).toBeCloseTo(20.5);
    expect(y).toBeCloseTo(20.5);
  });

  it("leaves an end between the steps, or free, where it is", () => {
    expect(snapEnd([0, 0], [20, 10])).toEqual([20, 10]);
    expect(snapEnd([10, 10], [30, 11], true)).toEqual([30, 11]);
  });
});

describe("snapMiddle", () => {
  it("settles on the page's middle across and down, each on its own", () => {
    expect(snapMiddle([51, 80], [50, 50], 2)).toEqual([50, 80]);
    expect(snapMiddle([20, 48.5], [50, 50], 2)).toEqual([20, 50]);
    expect(snapMiddle([49, 51], [50, 50], 2)).toEqual([50, 50]);
  });

  it("leaves what is farther off, or free, where it is", () => {
    expect(snapMiddle([53, 47], [50, 50], 2)).toEqual([53, 47]);
    expect(snapMiddle([51, 51], [50, 50], 2, true)).toEqual([51, 51]);
  });
});
