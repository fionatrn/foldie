import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CraftingZone } from "./CraftingZone";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/craft/cube" }));

const flatNet = () => screen.getByRole("region", { name: "Flat net" });
const closeUp = (page: string) => screen.getByRole("region", { name: `${page}, close up` });

beforeEach(() => {
  localStorage.clear();
  router.push.mockClear();
});

describe("crafting zone: close-up page", () => {
  it("zooms into a page clicked on the flat net, and goes back to the whole net", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);

    await user.click(within(flatNet()).getByRole("button", { name: "Front" }));
    expect(closeUp("Front")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Flat net" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Whole net" }));
    expect(flatNet()).toBeInTheDocument();
  });

  it("turns a page that sits upside down on the net the right way up", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);

    await user.click(within(flatNet()).getByRole("button", { name: "Back" }));
    const turned = closeUp("Back").querySelector("svg > g");
    expect(turned?.getAttribute("transform")).toMatch(/^rotate\(-180\)/);
  });

  it("keeps the neighbouring pages in view, and moves to one when it is clicked", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);

    await user.click(within(flatNet()).getByRole("button", { name: "Front" }));
    await user.click(within(closeUp("Front")).getByRole("button", { name: "Lid" }));
    expect(closeUp("Lid")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Lid");
  });
});

const tools = () => screen.getByRole("complementary", { name: "Page tools" });

/** Lay the close-up's SVG over the screen so one pixel is one millimetre of the page's frame. */
function pinToFrame(region: HTMLElement) {
  const svg = region.querySelector("svg")!;
  const [x, y, w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  svg.getBoundingClientRect = () => ({ left: x, top: y, width: w, height: h, x, y, right: x + w, bottom: y + h, toJSON: () => ({}) });
  return svg;
}

/** Press on `target` at `from`, move to `to` and let go, in the page's frame (mm). */
function drag(target: Element, svg: Element, from: [number, number], to: [number, number]) {
  fireEvent.pointerDown(target, { clientX: from[0], clientY: from[1], pointerId: 1, button: 0 });
  fireEvent.pointerMove(svg, { clientX: to[0], clientY: to[1], pointerId: 1 });
  fireEvent.pointerUp(svg, { clientX: to[0], clientY: to[1], pointerId: 1 });
}

/** The drawn text on the close-up page (not the box around it). */
const drawnText = (page: string, text: string) =>
  within(closeUp(page)).getByText(text, { selector: "tspan" }).closest("text")!;

describe("crafting zone: text on a page", () => {
  it("adds a text box in the middle of the page and zooms in to it", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);

    await user.click(within(tools()).getByRole("button", { name: "Add text" }));
    const box = within(closeUp("Lid")).getByRole("button", { name: "Text: your text" });
    expect(box).toHaveAttribute("aria-pressed", "true");
    expect(box).toHaveAttribute("transform", "translate(0 0) rotate(0)");
  });

  it("edits the text on a double-click, and shows it on the page when done", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));

    await user.dblClick(within(closeUp("Lid")).getByRole("button", { name: "Text: your text" }));
    const field = within(closeUp("Lid")).getByRole("textbox", { name: "Edit text" });
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, "for you{Escape}");

    expect(within(closeUp("Lid")).queryByRole("textbox")).not.toBeInTheDocument();
    expect(within(closeUp("Lid")).getByRole("button", { name: "Text: for you" })).toBeInTheDocument();
    expect(within(closeUp("Lid")).getByText("for you", { selector: "tspan" })).toBeInTheDocument();
  });

  it("still edits on a double-click when the browser hands it to the page that captured the pointer", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));
    const svg = pinToFrame(closeUp("Lid"));

    // Real browsers send clicks to the element holding pointer capture: the close-up's SVG.
    const box = within(closeUp("Lid")).getByRole("button", { name: "Text: your text" });
    fireEvent.pointerDown(box, { clientX: 0, clientY: 0, pointerId: 1, button: 0 });
    fireEvent.pointerUp(svg, { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.doubleClick(svg);

    expect(within(closeUp("Lid")).getByRole("textbox", { name: "Edit text" })).toBeInTheDocument();
  });

  it("removes a text box that is left empty", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));

    await user.dblClick(within(closeUp("Lid")).getByRole("button", { name: "Text: your text" }));
    await user.clear(within(closeUp("Lid")).getByRole("textbox", { name: "Edit text" }));
    await user.keyboard("{Escape}");

    expect(within(closeUp("Lid")).queryByRole("button", { name: /^Text:/ })).not.toBeInTheDocument();
  });

  it("grows the font with the box when a corner is pulled outwards", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));
    const svg = pinToFrame(closeUp("Lid"));
    expect(drawnText("Lid", "your text")).toHaveAttribute("font-size", "8.5");

    // "your text" at 8.5 mm: its box is 38.25 × 10.2 mm, so the corner sits at (19.125, 5.1).
    drag(within(closeUp("Lid")).getByRole("button", { name: "Resize text" }), svg, [19.125, 5.1], [38.25, 10.2]);

    expect(drawnText("Lid", "your text")).toHaveAttribute("font-size", "17");
  });

  it("turns the text with the handle above it", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));
    const svg = pinToFrame(closeUp("Lid"));

    // Pull the handle round to the right of the text's middle: a quarter turn.
    drag(within(closeUp("Lid")).getByRole("button", { name: "Turn text" }), svg, [0, -10], [30, 0]);

    expect(drawnText("Lid", "your text")).toHaveAttribute("transform", "translate(0 0) rotate(90)");
  });

  it("moves the text when the box is dragged", async () => {
    const user = userEvent.setup();
    render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));
    const svg = pinToFrame(closeUp("Lid"));

    drag(within(closeUp("Lid")).getByRole("button", { name: "Text: your text" }), svg, [2, 1], [8, -3]);

    expect(drawnText("Lid", "your text")).toHaveAttribute("transform", "translate(6 -4) rotate(0)");
  });
});

describe("crafting zone: keeping the work", () => {
  it("brings text back with its words, size, turn and place after a reload", async () => {
    const user = userEvent.setup();
    const first = render(<CraftingZone slug="cube" />);
    await user.click(within(tools()).getByRole("button", { name: "Add text" }));
    await user.dblClick(within(closeUp("Lid")).getByRole("button", { name: "Text: your text" }));
    await user.clear(within(closeUp("Lid")).getByRole("textbox", { name: "Edit text" }));
    await user.type(within(closeUp("Lid")).getByRole("textbox", { name: "Edit text" }), "hi there{Escape}");
    // "hi there" at 8.5 mm: box 34 × 10.2 mm, corner at (17, 5.1).
    let svg = pinToFrame(closeUp("Lid"));
    drag(within(closeUp("Lid")).getByRole("button", { name: "Resize text" }), svg, [17, 5.1], [25.5, 7.65]);
    drag(within(closeUp("Lid")).getByRole("button", { name: "Turn text" }), svg, [0, -10], [-20, 0]);
    drag(within(closeUp("Lid")).getByRole("button", { name: "Text: hi there" }), svg, [0, 0], [3, 4]);
    first.unmount();

    render(<CraftingZone slug="cube" />);
    await user.click(within(flatNet()).getByRole("button", { name: "Lid" }));
    svg = pinToFrame(closeUp("Lid"));
    const text = drawnText("Lid", "hi there");
    expect(text).toHaveAttribute("font-size", "12.75");
    expect(text).toHaveAttribute("transform", "translate(3 4) rotate(-90)");
  });

  it("keeps a design saved before pages could hold several texts", async () => {
    const user = userEvent.setup();
    localStorage.setItem("foldie:design:cube", JSON.stringify({ front: { fill: "#FFFFFF", pattern: "none", text: "old note" } }));
    render(<CraftingZone slug="cube" />);

    await user.click(within(flatNet()).getByRole("button", { name: "Front" }));
    expect(within(closeUp("Front")).getByRole("button", { name: "Text: old note" })).toBeInTheDocument();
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
  it("lays pages, colours, patterns and photos out as one sideways row each, with arrows", () => {
    render(<CraftingZone slug="cube" />);
    expect(within(tools()).getByRole("tablist", { name: "Pages" })).toBeInTheDocument();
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
