// Nets the tests share.

import type { CustomNet } from "./templates";

/** A sleeve: four walls in a row, 80, 50, 80 and 50 mm wide and 60 mm high, both ends open, the last wall glued to the first. */
export const sleeve = (widths = [80, 50, 80, 50], fold = 90): CustomNet => {
  const xs = widths.reduce((s, w) => [...s, s.at(-1)! + w], [0]);
  return {
    name: "Sleeve",
    root: "w0",
    points: Object.fromEntries(xs.flatMap((x, i) => [[`t${i}`, [x, 0]], [`b${i}`, [x, 60]]])),
    pages: Object.fromEntries(widths.map((_, i) => [`w${i}`, { corners: [`t${i}`, `t${i + 1}`, `b${i + 1}`, `b${i}`], fold }])),
  };
};
