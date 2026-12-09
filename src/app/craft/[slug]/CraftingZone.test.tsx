import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CraftingZone } from "./CraftingZone";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/craft/cube" }));

beforeEach(() => {
  localStorage.clear();
  router.push.mockClear();
});

const surface = () => screen.getByRole("application", { name: "Net, zoomable" });
const tools = () => screen.getByRole("complementary", { name: "Page tools" });
const heading = () => within(tools()).getByRole("heading", { level: 1 });
const page = (name: string) => within(surface()).getByRole("button", { name });

/** The view's matrix(a b c d e f) on the net, or on the selected page's frame. */
function matrixOf(selector: string) {
  return surface().querySelector(selector)!.getAttribute("transform")!.match(/-?[\d.e+-]+/g)!.map(Number);
}
const zoom = () => Math.hypot(...matrixOf(":scope > g").slice(0, 2));
const turn = () => Math.round((Math.atan2(matrixOf(":scope > g")[1], matrixOf(":scope > g")[0]) * 180) / Math.PI);
/** The veil over a page: shown when another page is being worked on. */
const veiled = (name: string) => page(name).querySelector('polygon[fill="#F8F4EF"]')!.getAttribute("opacity") !== "0";

/** Screen point (px) of a point (mm) in the selected page's upright frame. */
function onScreen([x, y]: [number, number]): [number, number] {
  const [a, b, c, d, e, f] = matrixOf("[data-page-frame]");
  return [a * x + c * y + e, b * x + d * y + f];
}

/** Press on `target` at `from`, move to `to` and let go, in the page's frame (mm). */
function drag(target: Element, from: [number, number], to: [number, number]) {
  const [x0, y0] = onScreen(from);
  const [x1, y1] = onScreen(to);
  fireEvent.pointerDown(target, { clientX: x0, clientY: y0, pointerId: 1, button: 0 });
  fireEvent.pointerMove(surface(), { clientX: x1, clientY: y1, pointerId: 1 });
  fireEvent.pointerUp(surface(), { clientX: x1, clientY: y1, pointerId: 1 });
}

/** The drawn text on the net (not the box around it). */
const drawnText = (text: string) => within(surface()).getByText(text, { selector: "tspan" }).closest("text")!;

describe("crafting zone: picking and zooming", () => {
  it("fades every page but the selected one, and names it once, in the tools", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    expect(heading()).toHaveTextContent("Lid");
    expect(veiled("Lid")).toBe(false);
    expect(veiled("Front")).toBe(true);
    expect(screen.getAllByText("Lid", { selector: "h1, h2" })).toHaveLength(1);

    await user.click(page("Front"));
    expect(heading()).toHaveTextContent("Front");
    expect(veiled("Front")).toBe(false);
    expect(veiled("Lid")).toBe(true);
  });

  it("picks nothing when the paper around the net is clicked", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);

    await user.click(surface());

    expect(heading()).toHaveTextContent("No page selected");
    for (const name of ["Lid", "Front", "Back"]) expect(veiled(name)).toBe(false);
    expect(within(tools()).queryByRole("group", { name: "Colours" })).not.toBeInTheDocument();
  });

  it("zooms with the mouse wheel and a trackpad pinch, and moves with two fingers on a trackpad", () => {
    render(<CraftingZone slug="cube" />);
    const start = zoom();

    fireEvent.wheel(surface(), { deltaY: -100, clientX: 300, clientY: 300 });
    expect(zoom()).toBeGreaterThan(start);

    const wheeled = zoom();
    fireEvent.wheel(surface(), { deltaY: 20, ctrlKey: true, clientX: 300, clientY: 300 });
    expect(zoom()).toBeLessThan(wheeled);

    const pinched = zoom();
    const [, , , , e, f] = matrixOf(":scope > g");
    fireEvent.wheel(surface(), { deltaX: 6, deltaY: 4, clientX: 300, clientY: 300 });
    expect(zoom()).toBeCloseTo(pinched);
    expect(matrixOf(":scope > g").slice(4)).toEqual([e - 6, f - 4]);
  });

  it("zooms with two fingers on a touch screen", () => {
    render(<CraftingZone slug="cube" />);
    const start = zoom();
    const touch = (type: "pointerDown" | "pointerMove", id: number, x: number) =>
      fireEvent[type](surface(), { pointerId: id, pointerType: "touch", clientX: x, clientY: 300, button: 0 });

    touch("pointerDown", 1, 260);
    touch("pointerDown", 2, 340);
    touch("pointerMove", 1, 220);
    touch("pointerMove", 2, 380);

    expect(zoom()).toBeCloseTo(start * 2);
    expect(heading()).toHaveTextContent("Lid");
  });

  it("has + and − buttons, and Whole net to see everything again", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    const start = zoom();

    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(zoom()).toBeCloseTo(start * 1.4);
    await user.click(screen.getByRole("button", { name: "Zoom out" }));
    await user.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(zoom()).toBeCloseTo(start / 1.4);
    await user.click(screen.getByRole("button", { name: "Whole net" }));
    expect(zoom()).toBeCloseTo(start);
  });

  it("zooms to a page on a double-click, turning it the right way up", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    const start = zoom();

    await user.dblClick(page("Back"));

    expect(heading()).toHaveTextContent("Back");
    expect(zoom()).toBeGreaterThan(start * 2);
    expect(Math.abs(turn())).toBe(180);
  });

  it("zooms in to a page clicked while zoomed out, putting it in the middle", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    const start = zoom();
    await user.click(screen.getByRole("button", { name: "Zoom out" }));

    await user.click(page("Back"));

    expect(heading()).toHaveTextContent("Back");
    expect(zoom()).toBeGreaterThan(start * 2);
    expect(Math.abs(turn())).toBe(180);
  });

  it("keeps the picked page the right way up when zooming out again", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.dblClick(page("Back"));

    fireEvent.wheel(surface(), { deltaY: 300, clientX: 300, clientY: 300 });

    expect(Math.abs(turn())).toBe(180);
  });

  it("turns the net a quarter at a time with the turn dial", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    const dial = screen.getByRole("button", { name: "Turn" });

    await user.click(dial);
    expect(turn()).toBe(90);
    await user.click(dial);
    expect(Math.abs(turn())).toBe(180);
  });

  it("turns the net freely when the dial is dragged, settling on a straight turn nearby", () => {
    render(<CraftingZone slug="cube" />);
    const dial = screen.getByRole("button", { name: "Turn" });
    const press = (type: "pointerDown" | "pointerMove", x: number) =>
      fireEvent[type](dial, { pointerId: 7, clientX: x, clientY: 0, button: 0 });

    press("pointerDown", 100);
    press("pointerMove", 150); // 30°
    expect(turn()).toBe(30);
    press("pointerMove", 245); // 87°: close enough to settle on 90°
    expect(turn()).toBe(90);
    fireEvent.click(dial);
    expect(turn()).toBe(90);
  });

  it("turns the net with two fingers on a touch screen", () => {
    render(<CraftingZone slug="cube" />);
    const touch = (type: "pointerDown" | "pointerMove", id: number, x: number, y: number) =>
      fireEvent[type](surface(), { pointerId: id, pointerType: "touch", clientX: x, clientY: y, button: 0 });

    touch("pointerDown", 1, 260, 300);
    touch("pointerDown", 2, 340, 300);
    touch("pointerMove", 2, 300, 340); // the line between the fingers turns 45°... and the first finger stays
    expect(turn()).toBe(45);
  });

  it("glides on to a neighbouring page clicked while zoomed in", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.dblClick(page("Back"));

    await user.click(page("Base"));

    expect(heading()).toHaveTextContent("Base");
    expect(turn()).toBe(0);
  });
});

describe("crafting zone: text on a page", () => {
  it("adds a text box in the middle of the page and zooms in to it", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    const start = zoom();

    await user.click(within(tools()).getByRole("button", { name: "Add text" }));
    const box = within(surface()).getByRole("button", { name: "Text: your text" });
    expect(box).toHaveAttribute("aria-pressed", "true");
    expect(box).toHaveAttribute("transform", "translate(0 0) rotate(0)");
    expect(zoom()).toBeGreaterThan(start);
  });

  it("edits the text on a double-click, and shows it on the page when done", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));

    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    const field = screen.getByRole("textbox", { name: "Edit text" });
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, "for you{Escape}");

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(within(surface()).getByRole("button", { name: "Text: for you" })).toBeInTheDocument();
    expect(within(surface()).getByText("for you", { selector: "tspan" })).toBeInTheDocument();
  });

  it("still edits on a double-click when the browser hands it to the surface that captured the pointer", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));

    // Real browsers send clicks to the element holding pointer capture: the surface's SVG.
    const box = within(surface()).getByRole("button", { name: "Text: your text" });
    fireEvent.pointerDown(box, { clientX: 0, clientY: 0, pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.doubleClick(surface());

    expect(screen.getByRole("textbox", { name: "Edit text" })).toBeInTheDocument();
  });

  it("removes a text box that is left empty", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));

    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    await user.clear(screen.getByRole("textbox", { name: "Edit text" }));
    await user.keyboard("{Escape}");

    expect(within(surface()).queryByRole("button", { name: /^Text:/ })).not.toBeInTheDocument();
  });

  it("grows the font with the box when a corner is pulled outwards", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));
    expect(drawnText("your text")).toHaveAttribute("font-size", "8.5");

    // "your text" at 8.5 mm: its box is 38.25 × 10.2 mm, so the corner sits at (19.125, 5.1).
    drag(within(surface()).getByRole("button", { name: "Resize text" }), [19.125, 5.1], [38.25, 10.2]);

    expect(Number(drawnText("your text").getAttribute("font-size"))).toBeCloseTo(17);
  });

  it("turns the text with the handle above it", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));

    // Pull the handle round to the right of the text's middle: a quarter turn.
    drag(within(surface()).getByRole("button", { name: "Turn text" }), [0, -10], [30, 0]);

    expect(drawnText("your text")).toHaveAttribute("transform", "translate(0 0) rotate(90)");
  });

  it("moves the text when the box is dragged", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));

    drag(within(surface()).getByRole("button", { name: "Text: your text" }), [2, 1], [8, -3]);

    const [x, y] = drawnText("your text").getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
    expect(x).toBeCloseTo(6);
    expect(y).toBeCloseTo(-4);
  });
});

describe("crafting zone: keeping the work", () => {
  it("brings text back with its words, size, turn and place after a reload", async () => {
    const user = userEvent.setup();
    const first = render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));
    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    await user.clear(screen.getByRole("textbox", { name: "Edit text" }));
    await user.type(screen.getByRole("textbox", { name: "Edit text" }), "hi there{Escape}");
    // "hi there" at 8.5 mm: box 34 × 10.2 mm, corner at (17, 5.1).
    drag(within(surface()).getByRole("button", { name: "Resize text" }), [17, 5.1], [25.5, 7.65]);
    drag(within(surface()).getByRole("button", { name: "Turn text" }), [0, -10], [-20, 0]);
    drag(within(surface()).getByRole("button", { name: "Text: hi there" }), [0, 0], [3, 4]);
    first.unmount();

    render(<CraftingZone slug="cube" />);
    await user.click(page("Lid"));
    const text = drawnText("hi there");
    expect(Number(text.getAttribute("font-size"))).toBeCloseTo(12.75);
    const [x, y, r] = text.getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
    expect([x, y, r].map((n) => Math.round(n * 100) / 100)).toEqual([3, 4, -90]);
  });

  it("keeps a design saved before pages could hold several texts", async () => {
    const user = userEvent.setup();
    localStorage.setItem("foldie:design:cube", JSON.stringify({ front: { fill: "#FFFFFF", pattern: "none", text: "old note" } }));
    render(<CraftingZone slug="cube" />);

    await user.click(page("Front"));
    expect(within(surface()).getByRole("button", { name: "Text: old note" })).toBeInTheDocument();
  });
});

describe("crafting zone: layout from the Figma design", () => {
  it("keeps the top bar to logo and steps, with Save and Save & export below the folded preview", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);

    const banner = screen.getByRole("banner");
    for (const name of [/save/i, /print/i, /finish/i])
      expect(within(banner).queryByRole("button", { name })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Print" })).not.toBeInTheDocument();

    const folded = screen.getByRole("complementary", { name: "Folded" });
    expect(within(folded).getByRole("img", { name: "Drag to turn" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save & export" }));
    expect(router.push).toHaveBeenCalledWith("/craft/cube/print");
  });
});

describe("crafting zone: tool rows", () => {
  it("names only the page being decorated, with no page pills: pages are picked on the net", () => {
    render(<CraftingZone slug="cube" />);
    expect(within(tools()).getByRole("heading", { level: 1 })).toHaveTextContent("Lid");
    expect(within(tools()).queryByText("Decorating")).not.toBeInTheDocument();
    expect(within(tools()).queryByRole("tab")).not.toBeInTheDocument();
  });

  it("lays colours, patterns and photos out as one sideways row each, with arrows", () => {
    render(<CraftingZone slug="cube" />);
    for (const row of ["Colours", "Patterns", "Photos"]) {
      expect(within(tools()).getByRole("group", { name: row })).toBeInTheDocument();
      expect(within(tools()).getByRole("button", { name: `More ${row.toLowerCase()}` })).toBeInTheDocument();
      expect(within(tools()).getByRole("button", { name: `Earlier ${row.toLowerCase()}` })).toBeDisabled();
    }
  });

  it("mixes a colour in a popup, saves it next to the + field and paints the page with it", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    const colours = within(tools()).getByRole("group", { name: "Colours" });
    const mix = within(colours).getByRole("button", { name: "Mix your own colour" });
    expect(within(colours).getAllByRole("button")[0]).toBe(mix);

    await user.click(mix);
    const popup = screen.getByRole("dialog", { name: "Mix a colour" });
    const hex = within(popup).getByRole("textbox", { name: "Hex code" });
    await user.clear(hex);
    await user.type(hex, "#2E7D5B");
    await user.click(within(popup).getByRole("button", { name: "Save colour" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const saved = within(colours).getAllByRole("button")[1];
    expect(saved).toHaveAccessibleName("#2E7D5B");
    expect(saved).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(localStorage.getItem("foldie:colours")!)).toEqual(["#2E7D5B"]);
  });

  it("closes the colour popup on Escape without saving", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(localStorage.getItem("foldie:colours")).toBeNull();
  });

  it("starts the photo row with the Add photo card, then shows photos as cards to put on a page", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "foldie:design:cube",
      JSON.stringify({ front: { fill: "#FFFFFF", pattern: "none", image: "data:image/png;base64,AAAA", elements: [] } }),
    );
    render(<CraftingZone slug="cube" />);
    const photos = within(tools()).getByRole("group", { name: "Photos" });
    const cards = within(photos).getAllByRole("button");
    expect(cards[0]).toHaveAccessibleName("Add photo");
    expect(cards[1]).toHaveAccessibleName("Photo 1");
    expect(cards[1]).toHaveAttribute("aria-pressed", "false");

    await user.click(cards[1]);
    expect(cards[1]).toHaveAttribute("aria-pressed", "true");
    await user.click(cards[1]);
    expect(cards[1]).toHaveAttribute("aria-pressed", "false");
  });
});
