import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CUSTOM_NET_KEY } from "@/lib/design";
import { cubeCustomNet, emptyCustomNet, type CustomNet } from "@/lib/templates";
import { NetEditor } from "./NetEditor";

vi.mock("next/navigation", () => ({ usePathname: () => "/templates/new", useRouter: () => ({ push: vi.fn() }) }));

// jsdom has no ResizeObserver; the stage is measured with one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const start = (net: CustomNet) => localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(net));

/** A click on corner `point` of the picked page, on the stage. */
function pickCorner(point: string) {
  const stage = screen.getByLabelText(/, folded$/);
  const grip = stage.querySelector(`[data-corner="${point}"] circle`)!;
  fireEvent.pointerDown(grip, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
  fireEvent.pointerUp(grip, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
}

describe("building a template: rounding a corner", () => {
  beforeEach(() => localStorage.clear());

  it("offers Round corner beside Delete corner for a corner no other page meets", () => {
    const one = emptyCustomNet();
    start(one);
    render(<NetEditor />);
    pickCorner(one.pages[one.root].corners[0]);
    expect(screen.getByRole("button", { name: "Delete corner" })).toBeInTheDocument();
    const round = screen.getByRole("button", { name: "Round corner" });
    expect(round).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(round);
    expect(screen.getByRole("button", { name: "Round corner" })).toHaveAttribute("aria-pressed", "true");
    // Its radius shows beside the curve, in cm.
    expect(screen.getByText(/^r [\d.]+ cm$/)).toBeInTheDocument();
  });

  it("offers nothing to round where pages meet", () => {
    const cube = cubeCustomNet();
    start(cube);
    render(<NetEditor />);
    pickCorner(cube.pages[cube.root].corners[0]);
    expect(screen.getByRole("button", { name: "Delete corner" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Round corner" })).toBeNull();
  });
});
