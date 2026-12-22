import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CUSTOM_NET_KEY } from "@/lib/design";
import { cubeCustomNet } from "@/lib/templates";
import { NetEditor } from "./NetEditor";

vi.mock("next/navigation", () => ({ usePathname: () => "/templates/new", useRouter: () => ({ push: vi.fn() }) }));

// jsdom has no ResizeObserver; the stage is measured with one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const percent = () => within(screen.getByRole("toolbar", { name: "View" })).getByRole("status", { name: "Zoom" }).textContent;
const touch = (type: "pointerDown" | "pointerMove" | "pointerUp", id: number, x: number) =>
  fireEvent[type](screen.getByLabelText(/, folded$/), { pointerId: id, pointerType: "touch", clientX: x, clientY: 300, button: 0 });

describe("building a template: zooming with two fingers", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  });

  it("zooms in as two fingers spread on a touch screen, and out as they close", () => {
    render(<NetEditor />);
    expect(percent()).toBe("100%");

    touch("pointerDown", 1, 260);
    touch("pointerDown", 2, 340);
    touch("pointerMove", 1, 220);
    touch("pointerMove", 2, 380);
    expect(percent()).toBe("200%");

    touch("pointerMove", 1, 280);
    touch("pointerMove", 2, 320);
    expect(percent()).toBe("50%");

    touch("pointerUp", 1, 280);
    touch("pointerUp", 2, 320);
    expect(percent()).toBe("50%");
  });

  it("turns nothing and picks nothing while pinching", () => {
    render(<NetEditor />);
    const before = screen.getByLabelText(/, folded$/).innerHTML;
    touch("pointerDown", 1, 300);
    touch("pointerDown", 2, 301);
    touch("pointerMove", 1, 300);
    touch("pointerMove", 2, 301);
    touch("pointerUp", 1, 300);
    touch("pointerUp", 2, 301);
    expect(screen.getByLabelText(/, folded$/).innerHTML).toBe(before);
  });
});

describe("building a template: the table", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  });

  const stage = () => screen.getByLabelText(/, folded$/);
  const tilt = (by: number) => {
    fireEvent.pointerDown(stage(), { pointerId: 1, clientX: 10, clientY: 300, button: 0 });
    fireEvent.pointerMove(stage(), { pointerId: 1, clientX: 10, clientY: 300 + by });
    fireEvent.pointerUp(stage(), { pointerId: 1, clientX: 10, clientY: 300 + by });
  };

  it("carries the shape's shadow, under the shape", () => {
    render(<NetEditor />);
    const shadow = stage().querySelector("[data-shadow]")!;
    expect(shadow.getAttribute("d")).toMatch(/^M/);
    expect(shadow.compareDocumentPosition(stage().querySelector("[data-page]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows neither top nor shadow from below", () => {
    render(<NetEditor />);
    tilt(-160);
    expect(stage().querySelector("[data-table]")).toBeNull();
    tilt(160);
    expect(stage().querySelector("[data-table]")).not.toBeNull();
  });
});
