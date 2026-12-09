import { describe, expect, it } from "vitest";
import type { TextElement } from "./design";
import { resizeText, rotateText, textBox } from "./elements";

const hello: TextElement = { id: "a", kind: "text", text: "hello", x: 10, y: 5, size: 8, rotate: 0 };

describe("resizeText", () => {
  it("grows the font with the box: pulling a corner twice as far from the middle doubles the size", () => {
    expect(resizeText(hello, [20, 15], [30, 25]).size).toBe(16);
  });

  it("never shrinks the text below 2 mm, even when the corner is dragged onto the middle", () => {
    expect(resizeText(hello, [20, 15], [10, 5]).size).toBe(2);
  });
});

describe("rotateText", () => {
  // The turn handle sits straight above the text, so pointing up means no turn.
  it("follows the pointer around the middle of the text", () => {
    expect(rotateText(hello, [10, -20]).rotate).toBe(0);
    expect(rotateText(hello, [30, 5]).rotate).toBe(90);
    expect(rotateText(hello, [-10, 5]).rotate).toBe(-90);
    expect(rotateText(hello, [20, -5]).rotate).toBe(45);
  });

  it("snaps to straight when the pointer is within a few degrees of it", () => {
    // 3° right of straight up
    expect(rotateText(hello, [10 + Math.sin(Math.PI / 60) * 20, 5 - Math.cos(Math.PI / 60) * 20]).rotate).toBe(0);
  });

  it("turns in whole degrees", () => {
    // 30.4° right of straight up
    const a = (30.4 * Math.PI) / 180;
    expect(rotateText(hello, [10 + Math.sin(a) * 20, 5 - Math.cos(a) * 20]).rotate).toBe(30);
  });
});

describe("textBox", () => {
  it("is as tall as one line and wider for longer words", () => {
    const short = textBox({ ...hello, text: "hi" });
    const long = textBox({ ...hello, text: "hello there" });
    expect(short.h).toBeCloseTo(8 * 1.2);
    expect(long.w).toBeGreaterThan(short.w);
  });

  it("measures the longest line and stacks the lines", () => {
    const one = textBox({ ...hello, text: "hello" });
    const two = textBox({ ...hello, text: "hi\nhello" });
    expect(two.w).toBeCloseTo(one.w);
    expect(two.h).toBeCloseTo(8 * 1.2 * 2);
  });

  it("grows with the font", () => {
    const big = textBox({ ...hello, size: 16 });
    const small = textBox(hello);
    expect(big.w).toBeCloseTo(small.w * 2);
    expect(big.h).toBeCloseTo(small.h * 2);
  });

  it("keeps a typing space when the text is empty", () => {
    expect(textBox({ ...hello, text: "" }).w).toBeGreaterThan(0);
  });
});
