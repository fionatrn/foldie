import { describe, expect, it } from "vitest";
import type { StickerElement, TextElement } from "./design";
import { elementBox, pasteElement, resizeElement, rotateText, stretchElement, textBox } from "./elements";
import type { Face } from "./net";

const hello: TextElement = { id: "a", kind: "text", text: "hello", x: 10, y: 5, size: 8, rotate: 0 };
const heart: StickerElement = { id: "h", kind: "sticker", sticker: "heart", x: 0, y: 0, w: 12, h: 12, rotate: 0 };

describe("resizeElement", () => {
  it("grows the font with the box: pulling a corner twice as far from the middle doubles the size", () => {
    expect(resizeElement(hello, [20, 15], [30, 25]).size).toBe(16);
  });

  it("never shrinks the text below 2 mm, even when the corner is dragged onto the middle", () => {
    expect(resizeElement(hello, [20, 15], [10, 5]).size).toBe(2);
  });
});

describe("stickers", () => {
  it("sit in their own box", () => {
    expect(elementBox(heart)).toEqual({ w: 12, h: 12 });
    expect(elementBox(hello)).toEqual(textBox(hello));
  });

  it("grow with the corner pulled out, keeping their shape, and never shrink below 3 mm", () => {
    const wide = { ...heart, w: 24 };
    expect(resizeElement(wide, [12, 6], [24, 12])).toMatchObject({ w: 48, h: 24 });
    expect(resizeElement(wide, [12, 6], [0, 0])).toMatchObject({ w: 6, h: 3 });
  });

  it("stretch wider or taller alone from a side, about their middle", () => {
    expect(stretchElement(heart, "w", [15, 4])).toMatchObject({ w: 30, h: 12 });
    expect(stretchElement(heart, "h", [3, -10])).toMatchObject({ w: 12, h: 20 });
    expect(stretchElement(heart, "w", [0.5, 0]).w).toBe(3);
  });

  it("stretch along their own turn", () => {
    // Turned a quarter: its width now runs down the page.
    expect(stretchElement({ ...heart, rotate: 90 }, "w", [0, 15]).w).toBeCloseTo(30);
    expect(stretchElement({ ...heart, rotate: 90 }, "h", [15, 0]).h).toBeCloseTo(30);
  });

  it("paste beside themselves, a little down and right", () => {
    const square: Face = { id: "sq", name: "", points: [[0, 0], [60, 0], [60, 60], [0, 60]] };
    const copy = pasteElement(heart, square, [heart], "c");
    expect(copy).toMatchObject({ id: "c", kind: "sticker", sticker: "heart" });
    expect(copy.x).toBeGreaterThan(0);
    expect(copy.y).toBeGreaterThan(0);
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

describe("pasteElement", () => {
  const square: Face = { id: "sq", name: "", points: [[0, 0], [60, 0], [60, 60], [0, 60]] };

  it("keeps the copy where the original was on a page with nothing there", () => {
    expect(pasteElement(hello, square, [], "b")).toEqual({ ...hello, id: "b" });
  });

  it("nudges the copy down and right past texts on the same spot", () => {
    const once = pasteElement(hello, square, [hello], "b");
    expect(once.x).toBeCloseTo(16.4);
    expect(once.y).toBeCloseTo(11.4);
    const twice = pasteElement(hello, square, [hello, once], "c");
    expect(twice.x).toBeCloseTo(22.8);
    expect(twice.y).toBeCloseTo(17.8);
  });

  it("keeps the copy inside a smaller page", () => {
    const far = { ...hello, x: 90, y: -90 };
    const p = pasteElement(far, square, [], "b");
    expect([p.x, p.y]).toEqual([30, -30]);
  });
});

describe("textBox", () => {
  it("is wider in a wide font", () => {
    expect(textBox({ ...hello, font: "typewriter" }).w).toBeGreaterThan(textBox(hello).w);
  });
});
