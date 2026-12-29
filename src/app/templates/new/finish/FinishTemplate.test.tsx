import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CUSTOM_NET_KEY } from "@/lib/design";
import { loadSaved } from "@/lib/finish";
import { setClosure } from "@/lib/closures";
import { sleeve } from "@/lib/testNets";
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

/** jsdom does not place an SVG on the screen: here a px is a millimetre of the net. */
const placeOnScreen = () => {
  beforeEach(() => {
    vi.stubGlobal("DOMPoint", class {
      constructor(public x: number, public y: number) {}
      matrixTransform() {
        return this;
      }
    });
    (SVGElement.prototype as SVGGraphicsElement).getScreenCTM = () => ({ inverse: () => null }) as unknown as DOMMatrix;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (SVGElement.prototype as Partial<SVGGraphicsElement>).getScreenCTM;
  });
};

describe("a key pressed with a part of the net focused on the finish screen", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  });

  it("draws no focus frame around any part, on the net's scale it would be huge", async () => {
    const user = userEvent.setup();
    const { container } = render(<FinishTemplate />);
    await user.click(page(2));
    await user.click(screen.getByRole("button", { name: "Add window" }));
    await user.click(page(3));
    await user.click(screen.getByRole("button", { name: "Add line" }));
    const parts = [...container.querySelectorAll<SVGElement>('svg [tabindex="0"]')];
    // Pages, edges, the window and the line.
    for (const name of [/^Page 2$/, /^Page \d, edge/, /^Window on page/, /^Slit on page/])
      expect(parts.some((x) => name.test(x.getAttribute("aria-label") ?? ""))).toBe(true);
    // Set on the part itself: the site's :focus-visible frame wins over a class.
    for (const x of parts) expect(x.style.outline, x.getAttribute("aria-label")!).toBe("none");
  });
});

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

  it("shows foldie's own cursors on the window's handles: the turning arrow, and sizing arrows ending in the system's", async () => {
    await withHeart();
    const cursor = (name: string) => (screen.getByRole("button", { name }) as unknown as SVGElement).style.cursor;
    expect(cursor("Turn window")).toMatch(/^url\(.*\) 9 9, alias$/);
    expect(cursor("Width of window")).toMatch(/^url\(.*\) 9 9, ew-resize$/);
    expect(cursor("Height of window")).toMatch(/^url\(.*\) 9 9, ns-resize$/);
    expect(cursor("Resize window")).toMatch(/^url\(.*\) 9 9, nwse-resize$/);
  });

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

  describe("turned with the handle above it", () => {
    placeOnScreen();

    /** Pulls the turn handle to where it points `deg` clockwise from straight up; how far the window's frame is turned then. */
    const turnTo = (deg: number, keys = {}) => {
      const handle = screen.getByRole("button", { name: "Turn window" });
      const placed = () => handle.parentElement!.getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
      const [x, y] = placed();
      const t = (deg * Math.PI) / 180;
      fireEvent.pointerDown(handle, { button: 0, clientX: x, clientY: y - 20 });
      fireEvent.pointerMove(window, { clientX: x + Math.sin(t) * 20, clientY: y - Math.cos(t) * 20, ...keys });
      fireEvent.pointerUp(window);
      return placed()[2];
    };

    it("settles on the steps of 45° nearby, and turns in whole degrees between them", async () => {
      await withHeart();
      expect(turnTo(42)).toBe(45);
      expect(turnTo(93)).toBe(90);
      expect(turnTo(30.4)).toBe(30);
      expect(turnTo(-3)).toBe(0);
    });

    it.each(["ctrlKey", "metaKey", "altKey"])("settles nowhere with %s held", async (key) => {
      await withHeart();
      expect(turnTo(42, { [key]: true })).toBe(42);
      expect(turnTo(3, { [key]: true })).toBe(3);
    });
  });

  describe("dragged", () => {
    placeOnScreen();

    /** Drags the heart, from the middle of page 2 at (125, 125), by (dx, dy) mm; where its middle is then. */
    const dragBy = (dx: number, dy: number, keys = {}) => {
      fireEvent.pointerDown(windows()[0], { button: 0, clientX: 125, clientY: 125 });
      fireEvent.pointerMove(window, { clientX: 125 + dx, clientY: 125 + dy, ...keys });
      fireEvent.pointerUp(window);
      return screen.getByRole("button", { name: "Turn window" }).parentElement!.getAttribute("transform")!.match(/-?[\d.]+/g)!.slice(0, 2).map(Number);
    };

    it("settles on the middle of its page, across and down each on its own", async () => {
      await withHeart();
      expect(dragBy(6, 1)).toEqual([131, 125]);
      expect(dragBy(-5, -5)).toEqual([125, 120]);
    });

    it.each(["ctrlKey", "metaKey", "altKey"])("settles nowhere with %s held", async (key) => {
      await withHeart();
      expect(dragBy(6, 1, { [key]: true })).toEqual([131, 126]);
    });
  });

  it("saves the windows with the template", async () => {
    const user = await withHeart();
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    const [saved] = loadSaved();
    expect(saved.windows).toHaveLength(1);
    expect(saved.windows[0]).toMatchObject({ face: "c2_2", shape: "heart" });
  });
});

describe("lines on the finish screen", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  });

  /** The cube open, with a line added to page 2 and picked. */
  const withLine = async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(page(2));
    await user.click(screen.getByRole("button", { name: "Add line" }));
    return user;
  };
  const lines = () => screen.queryAllByRole("button", { name: /^(Slit|Perforation|Half cut) on page/ });

  it("a page clicked offers Add line, which draws a slit across that page and picks it", async () => {
    await withLine();
    const line = screen.getByRole("button", { name: "Slit on page 2" });
    expect(line).toHaveAttribute("aria-pressed", "true");
    expect(line).toHaveAttribute("data-kind", "slit");
    expect(screen.getByRole("toolbar", { name: "Line" })).toBeInTheDocument();
  });

  it("changes the line's kind from the kinds its bar opens", async () => {
    const user = await withLine();
    await user.click(screen.getByRole("button", { name: "Kind: Slit" }));
    const kinds = screen.getByRole("group", { name: "Line kinds" });
    expect(within(kinds).getByRole("button", { name: "Slit" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(kinds).getByRole("button", { name: "Perforation" }));
    expect(lines()[0]).toHaveAttribute("data-kind", "perforation");
    expect(lines()[0]).toHaveAccessibleName("Perforation on page 2");
    expect(screen.queryByRole("group", { name: "Line kinds" })).toBeNull();
  });

  it("takes the line away with the bin, or with the Delete key", async () => {
    const user = await withLine();
    await user.click(screen.getByRole("button", { name: "Delete line" }));
    expect(lines()).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Add line" }));
    await user.keyboard("{Delete}");
    expect(lines()).toHaveLength(0);
  });

  it("moves the line with the arrow keys, no further than the page's margin", async () => {
    const user = await withLine();
    await user.keyboard("{Shift>}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{/Shift}");
    // The page ends at x 150; the line keeps 2 mm clear of it, and keeps its length.
    expect(Number(lines()[0].getAttribute("x2"))).toBeCloseTo(148, 1);
    expect(Number(lines()[0].getAttribute("x1"))).toBeCloseTo(123, 1);
  });

  describe("dragged", () => {
    placeOnScreen();

    /** Pulls `what`, from (x, y) by (dx, dy) mm; the ends of the slit then. It starts level across page 2, from (112.5, 125) to (137.5, 125). */
    const pull = (what: Element, [x, y]: [number, number], dx: number, dy: number, keys = {}) => {
      fireEvent.pointerDown(what, { button: 0, clientX: x, clientY: y });
      fireEvent.pointerMove(window, { clientX: x + dx, clientY: y + dy, ...keys });
      fireEvent.pointerUp(window);
      return ["Start of line", "End of line"].map((name) => {
        const end = screen.getByRole("button", { name });
        return [Number(end.getAttribute("cx")), Number(end.getAttribute("cy"))];
      });
    };
    const end = () => screen.getByRole("button", { name: "End of line" });

    it("runs in a step of 45° when an end is pulled near one", async () => {
      await withLine();
      expect(pull(end(), [137.5, 125], 5, 1)).toEqual([[112.5, 125], [142.5, 125]]);
      expect(pull(end(), [142.5, 125], 0, 10)).toEqual([[112.5, 125], [142.5, 135]]);
    });

    it("moved, settles its middle on the middle of its page", async () => {
      await withLine();
      expect(pull(lines()[0], [125, 125], 1, 10)).toEqual([[112.5, 135], [137.5, 135]]);
    });

    it.each(["ctrlKey", "metaKey", "altKey"])("settles nowhere with %s held", async (key) => {
      await withLine();
      expect(pull(end(), [137.5, 125], 5, 1, { [key]: true })).toEqual([[112.5, 125], [142.5, 126]]);
      expect(pull(lines()[0], [125, 125], -2.5, 0.5, { [key]: true })).toEqual([[110, 125.5], [140, 126.5]]);
    });
  });

  it("saves the lines with the template", async () => {
    const user = await withLine();
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    const [saved] = loadSaved();
    expect(saved.lines).toHaveLength(1);
    expect(saved.lines[0]).toMatchObject({ face: "c2_2", kind: "slit" });
  });
});

describe("edge shapes on the finish screen", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  });

  // The bottom edge of page 4: cut, with no glue tab on it (its tab is on page 1, the page it meets).
  const bottom = () => screen.getByRole("button", { name: "Page 4, edge 3" });
  /** Picks the shape named from the picked edge's shape menu. */
  const shape = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.click(within(screen.getByRole("toolbar", { name: "Edge" })).getByRole("button", { name: /^Edge shape:/ }));
    await user.click(within(screen.getByRole("group", { name: "Edge shapes" })).getByRole("button", { name }));
  };

  it("a cut edge clicked is picked on its own, not its page", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(bottom());
    expect(bottom()).toHaveAttribute("aria-pressed", "true");
    expect(page(4)).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("toolbar", { name: "Edge" })).toBeInTheDocument();
  });

  it("opens the shapes from the edge's bar, straight to start with; a thumb notch picked is cut into it", async () => {
    const user = userEvent.setup();
    const { container } = render(<FinishTemplate />);
    await user.click(bottom());
    const bar = screen.getByRole("toolbar", { name: "Edge" });
    await user.click(within(bar).getByRole("button", { name: "Edge shape: Straight" }));
    const shapes = screen.getByRole("group", { name: "Edge shapes" });
    expect(within(shapes).getByRole("button", { name: "Straight" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(shapes).getByRole("button", { name: "Thumb notch" }));
    expect(container.querySelector(`[data-edge="c2_4:2"]`)).toHaveAttribute("data-profile", "thumb");
    expect(within(bar).getByRole("button", { name: "Edge shape: Thumb notch" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Edge shapes" })).toBeNull();
  });

  it("shows a flap's bar for an edge with a glue tab, not its shapes: the tab's fold is not cut", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(screen.getByRole("button", { name: "Page 1, edge 1" }));
    expect(screen.getByRole("toolbar", { name: "Flap" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Edge shape:/ })).toBeNull();
  });

  it("lets go of the edge when a page is clicked", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(bottom());
    await user.click(page(2));
    expect(bottom()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("toolbar", { name: "Edge" })).toBeNull();
  });

  it("saves the edge shapes with the template", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(bottom());
    await shape(user, "Wave");
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    expect(loadSaved()[0].profiles).toEqual([{ face: "c2_4", edge: 2, profile: "wave" }]);
  });
});

describe("flaps on the finish screen", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  });

  /** The cube open with the bottom edge of page 4 picked: cut, with no glue tab on it. */
  const bottomPicked = async () => {
    const user = userEvent.setup();
    const view = render(<FinishTemplate />);
    await user.click(screen.getByRole("button", { name: "Page 4, edge 3" }));
    return { user, ...view };
  };
  const flapBar = () => screen.getByRole("toolbar", { name: "Flap" });
  /** The bottom edge of page 4 with a flap of kind `name` on it, picked. */
  const withFlap = async (name: string) => {
    const view = await bottomPicked();
    await view.user.click(within(screen.getByRole("toolbar", { name: "Edge" })).getByRole("button", { name: "Add flap" }));
    if (name !== "Glue tab") {
      await view.user.click(within(flapBar()).getByRole("button", { name: /^Flap:/ }));
      await view.user.click(within(screen.getByRole("group", { name: "Flap kinds" })).getByRole("button", { name }));
    }
    return view;
  };

  it("adds a flap from a picked edge's bar: a glue tab to start with, the flap's bar showing right after", async () => {
    const { container } = await withFlap("Glue tab");
    expect(container.querySelector(`[data-flap="c2_4:2"]`)).toHaveAttribute("data-kind", "glue");
    expect(within(flapBar()).getByRole("button", { name: "Flap: Glue tab" })).toBeInTheDocument();
    expect(screen.queryByRole("toolbar", { name: "Edge" })).toBeNull();
  });

  it("adds a flap from the + on a hovered edge too, the flap's bar showing right after", async () => {
    const user = userEvent.setup();
    const { container } = render(<FinishTemplate />);
    await user.hover(screen.getByRole("button", { name: "Page 4, edge 3" }));
    await user.pointer({ keys: "[MouseLeft>]", target: container.querySelector(`[data-tip="Add flap"]`)! });
    expect(container.querySelector(`[data-flap="c2_4:2"]`)).toHaveAttribute("data-kind", "glue");
    expect(within(flapBar()).getByRole("button", { name: "Flap: Glue tab" })).toBeInTheDocument();
  });

  it("changes the flap's kind from the menu its bar opens", async () => {
    const { user, container } = await withFlap("Glue tab");
    await user.click(within(flapBar()).getByRole("button", { name: "Flap: Glue tab" }));
    const kinds = screen.getByRole("group", { name: "Flap kinds" });
    expect(within(kinds).getByRole("button", { name: "Glue tab" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(kinds).getByRole("button", { name: "Tuck flap" }));
    expect(container.querySelector(`[data-flap="c2_4:2"]`)).toHaveAttribute("data-kind", "tuck");
    expect(within(flapBar()).getByRole("button", { name: "Flap: Tuck flap" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Flap kinds" })).toBeNull();
  });

  it("takes the flap away with the bin in its bar, the edge's own bar back", async () => {
    const { user, container } = await withFlap("Tuck flap");
    await user.click(within(flapBar()).getByRole("button", { name: "Delete flap" }));
    expect(container.querySelector(`[data-flap="c2_4:2"]`)).toBeNull();
    expect(screen.getByRole("toolbar", { name: "Edge" })).toBeInTheDocument();
  });

  it("picks a tab clicked and shows its bar, the tab still there", async () => {
    const user = userEvent.setup();
    const { container } = render(<FinishTemplate />);
    const tab = () => container.querySelector(`[data-flap="c2_1:0"]`)!;
    await user.hover(tab());
    // Nothing that deletes lies under the pointer.
    expect(container.querySelector(`[data-tip="Delete flap"]`)).toBeNull();
    await user.click(tab());
    expect(tab()).toHaveAttribute("data-kind", "glue");
    expect(screen.getByRole("button", { name: "Page 1, edge 1" })).toHaveAttribute("aria-pressed", "true");
    expect(within(flapBar()).getByRole("button", { name: "Flap: Glue tab" })).toBeInTheDocument();
  });

  it("takes the tab picked away with the Delete key, back with one undo", async () => {
    const user = userEvent.setup();
    const { container } = render(<FinishTemplate />);
    const tab = () => container.querySelector(`[data-flap="c2_1:0"]`);
    await user.click(tab()!);
    await user.keyboard("{Delete}");
    expect(tab()).toBeNull();
    expect(screen.getByRole("toolbar", { name: "Edge" })).toBeInTheDocument();
    // Pressed again, there is no tab to take away, and none comes back.
    await user.keyboard("{Delete}");
    expect(tab()).toBeNull();
    await user.keyboard("{Control>}z{/Control}");
    expect(tab()).not.toBeNull();
  });

  it("mirrors a dust flap, so it slants the other way", async () => {
    const { user } = await withFlap("Dust flap");
    await user.click(within(flapBar()).getByRole("button", { name: "Mirror flap" }));
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    expect(loadSaved()[0].tabs).toContainEqual({ face: "c2_4", edge: 2, kind: "dust", mirror: true });
  });

  it("offers no mirror on other flaps", async () => {
    await withFlap("Tuck flap");
    expect(within(flapBar()).queryByRole("button", { name: "Mirror flap" })).toBeNull();
  });

  it("sets a flap's depth, deeper than the page if need be", async () => {
    const { user } = await withFlap("Dust flap");
    const depth = within(flapBar()).getByRole("spinbutton", { name: "Flap depth in mm" });
    expect(depth).toHaveValue(35);
    await user.clear(depth);
    await user.type(depth, "60");
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    expect(loadSaved()[0].tabs).toContainEqual({ face: "c2_4", edge: 2, kind: "dust", depth: 60 });
  });
});

describe("lock tabs on the finish screen", () => {
  /** A base with a front wall and an inner wall folded back down it (page 3): its free edge is its edge 3. */
  const tray = {
    name: "Tray",
    root: "base",
    points: { a: [0, 0], b: [50, 0], c: [50, 50], d: [0, 50], e: [50, 80], f: [0, 80], g: [50, 110], h: [0, 110] },
    pages: {
      base: { corners: ["a", "b", "c", "d"], fold: 0 },
      front: { corners: ["d", "c", "e", "f"], fold: 90 },
      inner: { corners: ["f", "e", "g", "h"], fold: 180 },
    },
  };
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(tray));
  });

  it("puts a lock tab on a picked edge, and cuts its slot where it comes to rest", async () => {
    const user = userEvent.setup();
    const { container } = render(<FinishTemplate />);
    expect(container.querySelector("[data-lock]")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Page 3, edge 3" }));
    await user.click(within(screen.getByRole("toolbar", { name: "Edge" })).getByRole("button", { name: "Add flap" }));
    await user.click(screen.getByRole("button", { name: "Flap: Glue tab" }));
    await user.click(within(screen.getByRole("group", { name: "Flap kinds" })).getByRole("button", { name: "Lock tab" }));
    expect(container.querySelector(`[data-flap="inner:2"]`)).toHaveAttribute("data-kind", "lock");
    expect(screen.getByRole("button", { name: "Flap: Lock tab" })).toBeInTheDocument();
    expect(container.querySelector(`[data-lock="base"]`)).not.toBeNull();
  });
});

describe("double walls on the finish screen", () => {
  /** A base and a front wall standing on it, 30 high (page 2): its free top edge is its edge 3. */
  const box = {
    name: "Tray",
    root: "base",
    points: { a: [0, 0], b: [50, 0], c: [50, 50], d: [0, 50], e: [50, 80], f: [0, 80] },
    pages: { base: { corners: ["a", "b", "c", "d"], fold: 0 }, front: { corners: ["d", "c", "e", "f"], fold: 90 } },
  };
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(box));
  });
  const withWall = async () => {
    const user = userEvent.setup();
    const view = render(<FinishTemplate />);
    await user.click(screen.getByRole("button", { name: "Page 2, edge 3" }));
    await user.click(within(screen.getByRole("toolbar", { name: "Edge" })).getByRole("button", { name: "Add flap" }));
    await user.click(screen.getByRole("button", { name: "Flap: Glue tab" }));
    await user.click(within(screen.getByRole("group", { name: "Flap kinds" })).getByRole("button", { name: "Double wall" }));
    return { user, ...view };
  };

  it("puts a double wall on a picked edge, as high as its page", async () => {
    const { container } = await withWall();
    expect(container.querySelector(`[data-flap="front:2"]`)).toHaveAttribute("data-kind", "wall");
    expect(within(screen.getByRole("toolbar", { name: "Flap" })).getByRole("spinbutton", { name: "Flap depth in mm" })).toHaveValue(30);
  });

  it("gives it lock tabs, their slots cut in the base, and saves them", async () => {
    const { user, container } = await withWall();
    expect(container.querySelector("[data-lock]")).toBeNull();
    const locks = within(screen.getByRole("toolbar", { name: "Flap" })).getByRole("button", { name: "Lock tabs" });
    expect(locks).toHaveAttribute("aria-pressed", "false");
    await user.click(locks);
    expect(locks).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelectorAll(`[data-lock="base"]`)).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    expect(loadSaved()[0].tabs).toContainEqual({ face: "front", edge: 2, kind: "wall", lock: true });
  });
});

describe("half-moon locks on the finish screen", () => {
  /** A box in a strip, with a page (5) off its lid (4) that folds down over its front (1): that page's free edge is its edge 3. */
  const box = {
    name: "Box",
    root: "base",
    points: { a: [0, 0], b: [50, 0], c: [0, 50], d: [50, 50], e: [0, 100], f: [50, 100], g: [0, 150], h: [50, 150], i: [0, 200], j: [50, 200], k: [0, 230], l: [50, 230] },
    pages: {
      front: { corners: ["a", "b", "d", "c"], fold: 90 },
      base: { corners: ["c", "d", "f", "e"], fold: 0 },
      back: { corners: ["e", "f", "h", "g"], fold: 90 },
      lid: { corners: ["g", "h", "j", "i"], fold: 90 },
      over: { corners: ["i", "j", "l", "k"], fold: 90 },
    },
  };
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(box));
  });
  const flapBar = () => screen.getByRole("toolbar", { name: "Flap" });
  /** The flap menu of edge `edge` of page `n`, open. */
  const menu = async (n: number, edge: number) => {
    const user = userEvent.setup();
    const view = render(<FinishTemplate />);
    await user.click(screen.getByRole("button", { name: `Page ${n}, edge ${edge}` }));
    await user.click(within(screen.getByRole("toolbar", { name: "Edge" })).getByRole("button", { name: "Add flap" }));
    await user.click(within(flapBar()).getByRole("button", { name: "Flap: Glue tab" }));
    return { user, ...view, kinds: within(screen.getByRole("group", { name: "Flap kinds" })) };
  };
  const locked = async () => {
    const view = await menu(5, 3);
    await view.user.click(view.kinds.getByRole("button", { name: "Half-moon lock" }));
    return view;
  };

  it("offers the lock on an edge that lies on another page once folded", async () => {
    const { kinds } = await menu(5, 3);
    expect(kinds.getByRole("button", { name: "Half-moon lock" })).toBeInTheDocument();
  });

  it("does not offer it on an edge that lies on none", async () => {
    const { kinds } = await menu(1, 2);
    expect(kinds.getByRole("button", { name: "Lock tab" })).toBeInTheDocument();
    expect(kinds.queryByRole("button", { name: "Half-moon lock" })).toBeNull();
  });

  it("cuts the slit in the page and the half-moon in the one beneath, no flap on the edge, and shows it folded", async () => {
    const { container } = await locked();
    expect(container.querySelector(`[data-lock="over"]`)).not.toBeNull();
    expect(container.querySelector(`[data-moon="front"]`)).not.toBeNull();
    expect(container.querySelector(`[data-flap="over:2"]`)).toBeNull();
    expect(container.querySelector(`[data-side="front~moon0"]`)).not.toBeNull();
    // Its bar stays, with its kind and the bin; a lock has no depth to set.
    expect(within(flapBar()).getByRole("button", { name: "Flap: Half-moon lock" })).toBeInTheDocument();
    expect(within(flapBar()).queryByRole("spinbutton")).toBeNull();
  });

  it("is saved with the template, and taken off with the bin", async () => {
    const { user, container } = await locked();
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    expect(loadSaved()[0].tabs).toContainEqual({ face: "over", edge: 2, kind: "moon" });
    await user.click(within(flapBar()).getByRole("button", { name: "Delete flap" }));
    expect(container.querySelector("[data-moon], [data-lock]")).toBeNull();
    expect(screen.getByRole("toolbar", { name: "Edge" })).toBeInTheDocument();
  });

  it("goes once there is no page beneath it: a window cut where the half-moon was", async () => {
    const { user, container } = await locked();
    await user.click(page(1));
    await user.click(screen.getByRole("button", { name: "Add window" }));
    expect(container.querySelector("[data-moon], [data-lock]")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    expect(loadSaved()[0].tabs.some((t) => t.kind === "moon")).toBe(false);
  });
});

describe("a snap-lock bottom on the finish screen", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(setClosure(sleeve(), { page: "w0", edge: 2 }, "snap")));
  });

  it("shows its four flaps, which stay together: none can be picked or taken off on its own", async () => {
    const user = userEvent.setup();
    const { container } = render(<FinishTemplate />);
    const flaps = container.querySelectorAll('[data-flap][data-kind="snap"]');
    expect(flaps).toHaveLength(4);
    expect(container.querySelector('[data-edge="w0:2"]')).not.toHaveAttribute("role");
    await user.click(flaps[0]);
    await user.click(container.querySelector('[data-edge="w0:2"]')!);
    expect(screen.queryByRole("toolbar", { name: /Flap|Edge/ })).toBeNull();
    expect(container.querySelectorAll('[data-flap][data-kind="snap"]')).toHaveLength(4);
    await user.click(screen.getByRole("button", { name: "Save & design later" }));
    expect(loadSaved()[0].tabs.filter((t) => t.kind === "snap")).toHaveLength(4);
  });
});

describe("undo on the finish screen", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  });

  const windows = () => screen.queryAllByRole("button", { name: /^Window on page/ });
  const undo = "{Control>}z{/Control}";

  it("undoes the last change with Ctrl + Z, and the ones before with more", async () => {
    const user = userEvent.setup();
    const { container } = render(<FinishTemplate />);
    const flap = () => container.querySelector(`[data-flap="c2_4:2"]`);
    await user.click(screen.getByRole("button", { name: "Page 4, edge 3" }));
    await user.click(screen.getByRole("button", { name: "Add flap" }));
    await user.click(page(2));
    await user.click(screen.getByRole("button", { name: "Add window" }));
    await user.keyboard(undo);
    expect(windows()).toHaveLength(0);
    expect(flap()).not.toBeNull();
    await user.keyboard(undo);
    expect(flap()).toBeNull();
    // Nothing left to undo: the keys do nothing.
    await user.keyboard(undo);
    expect(page(6)).toBeInTheDocument();
  });

  it("brings an undone change back with Ctrl + Shift + Z or Ctrl + Y, until something else is changed", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(page(2));
    await user.click(screen.getByRole("button", { name: "Add window" }));
    await user.keyboard(undo);
    await user.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    expect(windows()).toHaveLength(1);
    await user.keyboard(undo);
    await user.keyboard("{Control>}y{/Control}");
    expect(windows()).toHaveLength(1);
    await user.keyboard(undo);
    await user.click(screen.getByRole("button", { name: "Add line" }));
    await user.keyboard("{Control>}y{/Control}");
    expect(windows()).toHaveLength(0);
  });

  it("undoes a drag in one go, and the next drag on its own", async () => {
    // The net's mm are the screen's pixels here.
    const proto = SVGElement.prototype as unknown as { getScreenCTM?: unknown };
    vi.stubGlobal("DOMPoint", class { constructor(public x: number, public y: number) {} matrixTransform() { return this; } });
    proto.getScreenCTM = () => ({ inverse: () => null });
    try {
      const user = userEvent.setup();
      render(<FinishTemplate />);
      await user.click(page(2));
      await user.click(screen.getByRole("button", { name: "Add window" }));
      const shape = () => windows()[0].getAttribute("d");
      const drag = (dx: number) => {
        fireEvent.pointerDown(windows()[0], { clientX: 0, clientY: 0 });
        fireEvent.pointerMove(window, { clientX: dx / 2, clientY: 0 });
        fireEvent.pointerMove(window, { clientX: dx, clientY: 0 });
        fireEvent.pointerUp(window);
      };
      const start = shape();
      drag(6);
      const between = shape();
      expect(between).not.toBe(start);
      drag(-10);
      expect(shape()).not.toBe(between);
      await user.keyboard(undo);
      expect(shape()).toBe(between);
      await user.keyboard(undo);
      expect(shape()).toBe(start);
      expect(windows()).toHaveLength(1);
    } finally {
      delete proto.getScreenCTM;
      vi.unstubAllGlobals();
    }
  });

  it("moves the picked window half a mm with an arrow key, 5 mm with Shift", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(page(2));
    await user.click(screen.getByRole("button", { name: "Add window" }));
    const x = () => Number(windows()[0].getAttribute("d")!.match(/-?[\d.]+/)![0]);
    const start = x();
    await user.keyboard("{ArrowRight}");
    expect(x() - start).toBeCloseTo(0.5);
    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(x() - start).toBeCloseTo(-4.5);
  });

  it("undoes a held arrow key in one go", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(page(2));
    await user.click(screen.getByRole("button", { name: "Add window" }));
    const start = windows()[0].getAttribute("d");
    await user.keyboard("{ArrowRight>4/}");
    expect(windows()[0].getAttribute("d")).not.toBe(start);
    await user.keyboard(undo);
    expect(windows()[0].getAttribute("d")).toBe(start);
  });

  it("undoes a typed flap depth in one go", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(screen.getByRole("button", { name: "Page 4, edge 3" }));
    await user.click(screen.getByRole("button", { name: "Add flap" }));
    const depth = () => screen.getByRole("spinbutton", { name: "Flap depth in mm" });
    const before = (depth() as HTMLInputElement).value;
    await user.clear(depth());
    await user.type(depth(), "25");
    await user.click(screen.getByRole("button", { name: "Page 4, edge 3" }));
    expect(depth()).toHaveValue(25);
    await user.keyboard(undo);
    expect(depth()).toHaveValue(Number(before));
  });

  it("skips what changed nothing: a window pushed on against the page's margin", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(page(2));
    await user.click(screen.getByRole("button", { name: "Add window" }));
    const start = windows()[0].getAttribute("d");
    await user.keyboard("{Shift>}{ArrowRight>9/}{/Shift}");
    await user.keyboard("{Shift>}{ArrowRight}{ArrowRight}{/Shift}");
    await user.keyboard(undo);
    expect(windows()[0].getAttribute("d")).toBe(start);
  });

  it("lets go of a window that undoing took away", async () => {
    const user = userEvent.setup();
    render(<FinishTemplate />);
    await user.click(page(2));
    await user.click(screen.getByRole("button", { name: "Add window" }));
    await user.keyboard(undo);
    await user.keyboard("{Control>}y{/Control}");
    expect(windows()[0]).toHaveAttribute("aria-pressed", "false");
  });
});
