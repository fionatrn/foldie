import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CUSTOM_NET_KEY } from "@/lib/design";
import { cubeCustomNet } from "@/lib/templates";
import { NetEditor } from "./NetEditor";

vi.mock("next/navigation", () => ({ usePathname: () => "/templates/new", useRouter: () => ({ push: vi.fn() }) }));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

// jsdom draws nothing, so has no screen position for the drawing: points are taken as they come.
(SVGElement.prototype as unknown as { getScreenCTM: () => null }).getScreenCTM ??= () => null;

const folds = () => JSON.parse(localStorage.getItem(CUSTOM_NET_KEY)!).pages as Record<string, { fold: number }>;

describe("folding a page back", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  });

  it("folds the picked page all the way back onto the one before it, for a double wall", async () => {
    const user = userEvent.setup();
    render(<NetEditor />);
    await user.click(screen.getAllByRole("button", { name: "Page 1" })[0]);
    await user.click(screen.getByRole("button", { name: "Fold back" }));
    expect(folds().c2_1.fold).toBe(180);
    expect(screen.getByRole("button", { name: "Fold back" })).toBeDisabled();
  });
});
