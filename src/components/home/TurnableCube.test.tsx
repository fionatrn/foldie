import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/** A fresh copy of the module each time: the intro plays once per page load, and every test is a new page load. */
async function load() {
  vi.resetModules();
  return (await import("./TurnableCube")).TurnableCube;
}

/** The cube's pose as it is drawn: the turn about the vertical axis (yaw) and the tilt towards you (pitch). */
function pose() {
  const cube = screen.getByRole("img", { name: /folded cube/i });
  const t = (cube.firstElementChild as HTMLElement).style.transform;
  const num = (re: RegExp) => Number(re.exec(t)?.[1]);
  return { yaw: num(/rotateY\((-?[\d.]+)deg\)/), pitch: num(/rotateX\((-?[\d.]+)deg\)/) };
}

const hints = () => screen.queryAllByRole("img", { name: "Drag to turn" }).length;

function motionAllowed() {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the cube on the start page", () => {
  it("rests turned a little past the corner, so the logo page faces you most", async () => {
    // Reduced motion (the test default): no intro, just the resting pose.
    const TurnableCube = await load();
    render(<TurnableCube style={{}} hint />);
    const { yaw, pitch } = pose();
    // At -45° the logo and sparkle pages show equally; towards 0° the logo page takes over, but the sparkle page stays in view.
    expect(yaw).toBeGreaterThan(-40);
    expect(yaw).toBeLessThan(-20);
    expect(pitch).toBeLessThan(-20);
  });


  it("turns smoothly into that pose when the page opens, and keeps hinting that you can turn it", async () => {
    const Still = await load();
    render(<Still style={{}} hint />);
    const rest = pose();
    cleanup();

    motionAllowed();
    const TurnableCube = await load();
    render(<TurnableCube style={{}} hint />);

    // It opens turned well away from its resting pose...
    const start = pose();
    expect(rest.yaw - start.yaw).toBeGreaterThan(60);
    // ...is past half way after half the time (it eases out, slowing as it settles)...
    act(() => vi.advanceTimersByTime(500));
    expect(pose().yaw - start.yaw).toBeGreaterThan((rest.yaw - start.yaw) / 2);
    expect(pose().yaw).toBeLessThan(rest.yaw);
    // ...and lands exactly on the resting pose after about a second.
    act(() => vi.advanceTimersByTime(1500));
    expect(pose().yaw).toBeCloseTo(rest.yaw, 5);
    expect(pose().pitch).toBeCloseTo(rest.pitch, 5);
    // The intro is not you turning it: the hint stays.
    expect(hints()).toBe(1);
  });

  it("hands over at once when you grab the cube mid-turn", async () => {
    motionAllowed();
    const TurnableCube = await load();
    render(<TurnableCube style={{}} hint />);
    act(() => vi.advanceTimersByTime(300));
    const cube = screen.getByRole("img", { name: /folded cube/i });
    fireEvent.keyDown(cube, { key: "ArrowRight" });
    const yours = pose();
    act(() => vi.advanceTimersByTime(1500));
    expect(pose()).toEqual(yours);
  });

  it("rests straight away when you come back to the start page without reloading", async () => {
    motionAllowed();
    const TurnableCube = await load();
    render(<TurnableCube style={{}} hint />);
    act(() => vi.advanceTimersByTime(1500));
    const rest = pose();
    cleanup();
    render(<TurnableCube style={{}} hint />);
    expect(pose()).toEqual(rest);
  });
});
