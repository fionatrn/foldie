import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CUSTOM_NET_KEY } from "@/lib/design";
import { loadSaved } from "@/lib/finish";
import { cubeCustomNet } from "@/lib/templates";
import { FinishTemplate } from "./FinishTemplate";

const push = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/templates/new/finish", useRouter: () => ({ push }) }));

// jsdom has no ResizeObserver; the net is fitted to its stage with one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

/** The cube's pages, in order: 1 top, 2 middle, 3, 4 down the column, 5 left, 6 right. */
const page = (n: number) => screen.getByRole("button", { name: `Page ${n}` });

describe("windows on the finish screen", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  });

  it("a page clicked offers Add window, which cuts a heart in the middle of that page and picks it", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    expect(screen.queryByRole("button", { name: "Add window" })).toBeNull();
    await user.click(page(2));
    expect(page(2)).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Add window" }));
    const win = screen.getByRole("button", { name: "Window on page 2" });
    expect(win).toHaveAttribute("aria-pressed", "true");
    expect(win).toHaveAttribute("data-shape", "heart");
    expect(screen.getByRole("toolbar", { name: "Window" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add window" })).toBeNull();
  });

  /** The cube open, with a heart added to page 2 and picked. */
  const withHeart = async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(page(2));
    await user.click(screen.getByRole("button", { name: "Add window" }));
    return user;
  };
  const windows = () => screen.queryAllByRole("button", { name: /^Window on page/ });

  it("changes the window's shape from the shapes its bar opens to the right", async () => {
    const user = await withHeart();
    await user.click(screen.getByRole("button", { name: "Shape: Heart" }));
    const shapes = screen.getByRole("group", { name: "Shapes" });
    expect(within(shapes).getByRole("button", { name: "Heart" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(shapes).getByRole("button", { name: "Star" }));
    expect(windows()[0]).toHaveAttribute("data-shape", "star");
    expect(screen.getByRole("button", { name: "Shape: Star" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Shapes" })).toBeNull();
  });

  it("takes the window away with the bin, or with the Delete key", async () => {
    const user = await withHeart();
    await user.click(screen.getByRole("button", { name: "Delete window" }));
    expect(windows()).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Add window" }));
    await user.keyboard("{Delete}");
    expect(windows()).toHaveLength(0);
  });

  it("copies the window with Ctrl + C and V, the copy picked", async () => {
    const user = await withHeart();
    await user.keyboard("{Control>}c{/Control}{Control>}v{/Control}");
    expect(windows()).toHaveLength(2);
    expect(windows()[1]).toHaveAttribute("aria-pressed", "true");
    expect(windows()[0]).toHaveAttribute("aria-pressed", "false");
  });

  it("pastes the copy onto another page when that one is picked", async () => {
    const user = await withHeart();
    await user.keyboard("{Control>}c{/Control}");
    await user.click(page(3));
    await user.keyboard("{Control>}v{/Control}");
    expect(windows().map((w) => w.getAttribute("aria-label"))).toEqual(["Window on page 2", "Window on page 3"]);
  });

  it("moves the window with the arrow keys, no further than the page's margin", async () => {
    const user = await withHeart();
    const before = windows()[0].getAttribute("d");
    await user.keyboard("{Shift>}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{/Shift}");
    const after = windows()[0].getAttribute("d");
    expect(after).not.toBe(before);
    // The cube's page is 50 mm wide from x 100; the heart 25 mm, kept 3 mm from the right edge: its right edge stops at 147.
    const xs = after!.match(/-?\d+\.\d+/g)!.map(Number).filter((_, i) => i % 2 === 0);
    expect(Math.max(...xs)).toBeCloseTo(147, 1);
  });

  it("saves the windows with the template", async () => {
    const user = await withHeart();
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    const [saved] = loadSaved();
    expect(saved.windows).toHaveLength(1);
    expect(saved.windows[0]).toMatchObject({ face: "c2_2", shape: "heart" });
  });
});
