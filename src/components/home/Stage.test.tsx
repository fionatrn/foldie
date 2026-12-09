import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Stage } from "./Stage";

const original = { w: window.innerWidth, h: window.innerHeight };
function resizeWindow(w: number, h: number) {
  Object.assign(window, { innerWidth: w, innerHeight: h });
  window.dispatchEvent(new Event("resize"));
}
afterEach(() => Object.assign(window, { innerWidth: original.w, innerHeight: original.h }));

const artboard = () => screen.getByText("art").parentElement!;

describe("Stage (the 1440 × 900 Figma artboard)", () => {
  it("shrinks the artboard until it fits a narrow window", () => {
    resizeWindow(720, 900);
    render(<Stage width={1440} height={900}><span>art</span></Stage>);
    expect(artboard().style.transform).toContain("scale(0.5)");
  });

  it("is limited by the height in a wide, short window", () => {
    resizeWindow(2880, 450);
    render(<Stage width={1440} height={900}><span>art</span></Stage>);
    expect(artboard().style.transform).toContain("scale(0.5)");
  });

  it("rescales when the window is resized", () => {
    resizeWindow(1440, 900);
    render(<Stage width={1440} height={900}><span>art</span></Stage>);
    expect(artboard().style.transform).toContain("scale(1)");
    act(() => resizeWindow(2160, 1350));
    expect(artboard().style.transform).toContain("scale(1.5)");
  });
});
