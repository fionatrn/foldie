import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Design } from "@/lib/design";
import type { DesignAt } from "@/lib/useDesign";
import { loadDesigns, storeDesign } from "@/lib/designs";
import { DesignZone } from "./DesignZone";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/design/new/cube" }));
const readByName = async (file: File) => `data:image/png;base64,${file.name}`;
const reading = vi.hoisted(() => ({ read: null as unknown as (file: File) => Promise<string> }));
import { notePhotoShape } from "@/lib/photoShape";
// Images are read as they are named, with no canvas to shrink them in.
vi.mock("@/lib/design", async (original) => ({
  ...(await original<typeof import("@/lib/design")>()),
  readImage: (file: File) => reading.read(file),
}));

/** A new design on the cube, as Design it opens it. */
const NEW_CUBE: DesignAt = { template: "cube" };
/** A design on the cube kept already with these pages, opened by its id. */
function kept(pages: unknown): DesignAt {
  storeDesign("kept", "cube", pages as Design);
  return { id: "kept" };
}

beforeEach(() => {
  localStorage.clear();
  router.push.mockClear();
  reading.read = readByName;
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
/** A side of the folded shape, where a click picks it. */
const shapeSide = (id: string) => document.querySelector(`[data-side="${id}"] g.cursor-pointer`)!;
/** What the folded shape is drawn in, moved about as a whole. */
const shapeStage = () => document.querySelector<HTMLElement>('[data-side="front"]')!.parentElement!.parentElement!.parentElement!;
const veiled = (name: string) => page(name).querySelector('polygon[fill="#F8F4EF"]')!.getAttribute("opacity") !== "0";

/** Screen point (px) of a point (mm) in the selected page's upright frame. */
function onScreen([x, y]: [number, number]): [number, number] {
  const [a, b, c, d, e, f] = matrixOf("[data-page-frame]");
  return [a * x + c * y + e, b * x + d * y + f];
}

/** Press on `target` at `from`, move to `to` and let go, in the page's frame (mm). */
function drag(target: Element, from: [number, number], to: [number, number], keys = {}) {
  const [x0, y0] = onScreen(from);
  const [x1, y1] = onScreen(to);
  fireEvent.pointerDown(target, { clientX: x0, clientY: y0, pointerId: 1, button: 0 });
  fireEvent.pointerMove(surface(), { clientX: x1, clientY: y1, pointerId: 1, ...keys });
  fireEvent.pointerUp(surface(), { clientX: x1, clientY: y1, pointerId: 1 });
}

/** The design page, opened on the cube with its Lid picked to work on. */
function renderOnLid(at: DesignAt = NEW_CUBE) {
  const r = render(<DesignZone at={at} />);
  fireEvent.click(page("Lid"));
  return r;
}

/** With a page picked, the first click on another lets it go and the second picks the other. */
async function pickAnother(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(page(name));
  await user.click(page(name));
}

/** A click away from the last one: without a place, all clicks land on one spot, and two in a row are a double-click. */
const clickElsewhere = (user: ReturnType<typeof userEvent.setup>, target: Element) =>
  user.pointer({ keys: "[MouseLeft]", target, coords: { clientX: 400, clientY: 400 } });

/** The drawn text on the net (not the box around it). */
const drawnText = (text: string) => within(surface()).getByText(text, { selector: "tspan" }).closest("text")!;

const foldSlider = () => screen.getByRole("slider", { name: "Fold progress" });
/** Slide all the way to flat: the net to work on comes up, with its zoom and turn buttons. */
const flatten = () => fireEvent.change(foldSlider(), { target: { value: "0" } });
type User = ReturnType<typeof userEvent.setup>;
/** Open a tool's card from the rail, unless it is open already. */
async function openTool(user: User, name: string) {
  const button = within(tools()).getByRole("button", { name });
  if (button.getAttribute("aria-pressed") !== "true") await user.click(button);
}
async function addText(user: User) {
  await openTool(user, "Text");
  await user.click(within(tools()).getByRole("button", { name: "Add text" }));
}
/** The bar over the stage for the picked text. */
const textBar = () => screen.getByRole("toolbar", { name: "Text" });
/** Open one of the text bar's lists (Font, Text colour) and hand it back. */
async function openList(user: User, button: string, list: string) {
  await user.click(within(textBar()).getByRole("button", { name: button }));
  return within(textBar()).getByRole("group", { name: list });
}

describe("design page: a key pressed with a page picked and nothing on it", () => {
  it("draws no focus frame around the page, on the net's scale it would be huge", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={NEW_CUBE} />);
    await user.click(page("Lid"));
    await user.keyboard("{Delete}");
    expect(page("Lid")).toHaveFocus();
    expect(page("Lid")).toHaveAttribute("aria-pressed", "true");
    // Set on the page itself: the site's :focus-visible frame wins over a class.
    expect(page("Lid").style.outline).toBe("none");
  });
});

describe("design page: a double-click on a page", () => {
  /** A press and click on `target` at one place on screen (px). */
  const clickAt = (target: Element, x = 300, y = 300) => {
    fireEvent.pointerDown(target, { clientX: x, clientY: y, pointerId: 1, button: 0 });
    fireEvent.pointerUp(target, { clientX: x, clientY: y, pointerId: 1 });
    fireEvent.click(target, { clientX: x, clientY: y });
  };
  const hello = { kind: "text", id: "t1", text: "hello", x: 0, y: 0, size: 8, rotate: 0, font: "hand", color: "#3A3836" };
  const withText = () => kept({ back: { fill: "#FFFFFF", pattern: "none", image: null, elements: [hello] } });
  const label = () => within(surface()).getByRole("button", { name: "Text: hello" });

  it("leaves a text alone that comes under the second click", () => {
    render(<DesignZone at={withText()} />);
    flatten();
    clickAt(page("Back"));
    clickAt(label());
    fireEvent.doubleClick(label());

    expect(veiled("Front")).toBe(true);
    expect(label()).toHaveAttribute("aria-pressed", "false");
    expect(Math.abs(turn())).toBe(180);
  });

  it("keeps the page when the net has moved another one under the second click", () => {
    render(<DesignZone at={NEW_CUBE} />);
    flatten();
    clickAt(page("Back"));
    clickAt(page("Front"));

    expect(veiled("Back")).toBe(false);
    expect(veiled("Front")).toBe(true);
  });

  it("goes over to the page first clicked when another was picked", () => {
    renderOnLid();
    flatten();
    clickAt(page("Back"));
    clickAt(page("Front"));

    expect(veiled("Back")).toBe(false);
    expect(veiled("Front")).toBe(true);
  });

  it("keeps the side of the folded shape first clicked", () => {
    render(<DesignZone at={NEW_CUBE} />);
    clickAt(shapeSide("front"));
    clickAt(shapeSide("lid"));

    expect(veiled("Front")).toBe(false);
    expect(veiled("Lid")).toBe(true);
  });

  it("opens the folded shape flat, with the side double-clicked close up", () => {
    render(<DesignZone at={NEW_CUBE} />);
    const whole = zoom();
    clickAt(shapeSide("front"));
    expect(foldSlider()).toHaveValue("1");
    clickAt(shapeSide("lid"));

    expect(foldSlider()).toHaveValue("0");
    expect(veiled("Front")).toBe(false);
    expect(veiled("Lid")).toBe(true);
    expect(zoom()).toBeGreaterThan(whole * 2);
  });

  it("opens it flat from the side already picked too", () => {
    renderOnLid();
    clickAt(shapeSide("lid"));
    clickAt(shapeSide("lid"));

    expect(foldSlider()).toHaveValue("0");
    expect(veiled("Lid")).toBe(false);
  });

  it("picks a text clicked elsewhere on the page right after", () => {
    render(<DesignZone at={withText()} />);
    flatten();
    clickAt(page("Back"));
    clickAt(label(), 360, 300);
    expect(label()).toHaveAttribute("aria-pressed", "true");
  });

  it("turns the page all the way when a text on it is clicked while it still turns", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    try {
      render(<DesignZone at={withText()} />);
      flatten();
      await waitFor(() => expect(foldSlider()).toHaveValue("0"));
      clickAt(page("Back"));
      await waitFor(() => expect(turn()).not.toBe(0));
      clickAt(label(), 360, 300);

      expect(label()).toHaveAttribute("aria-pressed", "true");
      await waitFor(() => expect(Math.abs(turn())).toBe(180));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("picks a text in the same place once the double-click is over", async () => {
    render(<DesignZone at={withText()} />);
    flatten();
    clickAt(page("Back"));
    await new Promise((r) => setTimeout(r, 550));
    clickAt(label());
    expect(label()).toHaveAttribute("aria-pressed", "true");
  });
});

describe("design page: picking and zooming", () => {
  it("leads back to the templates from one of ours", () => {
    render(<DesignZone at={NEW_CUBE} />);
    expect(screen.getByRole("link", { name: "Templates" })).toHaveAttribute("href", "/templates");
    expect(screen.queryByRole("link", { name: "Change the net" })).toBeNull();
  });

  it("starts with no page picked, the tools resting and Select a page saying what they wait for", () => {
    render(<DesignZone at={NEW_CUBE} />);
    expect(screen.getByText("Select a page")).toBeInTheDocument();
    expect(within(tools()).getByRole("button", { name: "Photo" })).toBeDisabled();
    for (const name of ["Lid", "Front", "Back"]) expect(veiled(name)).toBe(false);
  });

  it("fades every page but the selected one", async () => {
    const user = userEvent.setup();
    renderOnLid();
    flatten();
    expect(veiled("Lid")).toBe(false);
    expect(veiled("Front")).toBe(true);

    await pickAnother(user, "Front");
    expect(veiled("Front")).toBe(false);
    expect(veiled("Lid")).toBe(true);
  });

  it("picks nothing when the paper around the net is clicked", async () => {
    const user = userEvent.setup();
    renderOnLid();
    flatten();

    await user.click(surface());

    for (const name of ["Lid", "Front", "Back"]) expect(veiled(name)).toBe(false);
    expect(heading()).toHaveTextContent("Background");
    expect(within(tools()).getByRole("group", { name: "Colours" }).closest("fieldset")).toBeDisabled();
  });

  it("zooms with the mouse wheel and a trackpad pinch, and moves with two fingers on a trackpad", () => {
    render(<DesignZone at={NEW_CUBE} />);
    flatten();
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
    const [e1, f1] = matrixOf(":scope > g").slice(4);
    expect(e1).toBeCloseTo(e - 6);
    expect(f1).toBeCloseTo(f - 4);
  });

  it("zooms with two fingers on a touch screen", () => {
    renderOnLid();
    flatten();
    const start = zoom();
    const touch = (type: "pointerDown" | "pointerMove", id: number, x: number) =>
      fireEvent[type](surface(), { pointerId: id, pointerType: "touch", clientX: x, clientY: 300, button: 0 });

    touch("pointerDown", 1, 260);
    touch("pointerDown", 2, 340);
    touch("pointerMove", 1, 220);
    touch("pointerMove", 2, 380);

    expect(zoom()).toBeCloseTo(start * 2);
    expect(veiled("Lid")).toBe(false);
  });

  it("has + and − buttons, and Whole net to see everything again", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={NEW_CUBE} />);
    flatten();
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
    render(<DesignZone at={NEW_CUBE} />);
    flatten();
    const start = zoom();

    await user.dblClick(page("Back"));

    expect(veiled("Back")).toBe(false);
    expect(zoom()).toBeGreaterThan(start * 2);
    expect(Math.abs(turn())).toBe(180);
  });

  it("zooms in to a page clicked while zoomed out, putting it in the middle", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={NEW_CUBE} />);
    flatten();
    const start = zoom();
    await user.click(screen.getByRole("button", { name: "Zoom out" }));

    await pickAnother(user, "Back");

    expect(veiled("Back")).toBe(false);
    expect(zoom()).toBeGreaterThan(start * 2);
    expect(Math.abs(turn())).toBe(180);
  });

  it("keeps the picked page the right way up when zooming out again", async () => {
    const user = userEvent.setup();
    renderOnLid();
    flatten();
    await user.dblClick(page("Back"));

    fireEvent.wheel(surface(), { deltaY: 300, clientX: 300, clientY: 300 });

    expect(Math.abs(turn())).toBe(180);
  });

  it("turns the net a quarter at a time with the turn dial", async () => {
    const user = userEvent.setup();
    renderOnLid();
    flatten();
    const dial = screen.getByRole("button", { name: "Turn" });

    await user.click(dial);
    expect(turn()).toBe(90);
    await user.click(dial);
    expect(Math.abs(turn())).toBe(180);
  });

  it("turns the net freely when the dial is dragged, settling on a straight turn nearby", () => {
    renderOnLid();
    flatten();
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

  it("turns the net past a straight turn without settling with Ctrl, ⌘ or Alt held", () => {
    renderOnLid();
    flatten();
    const dial = screen.getByRole("button", { name: "Turn" });
    fireEvent.pointerDown(dial, { pointerId: 7, clientX: 100, clientY: 0, button: 0 });
    for (const key of ["ctrlKey", "metaKey", "altKey"]) {
      fireEvent.pointerMove(dial, { pointerId: 7, clientX: 245, clientY: 0, [key]: true }); // 87°
      expect(turn()).toBe(87);
      fireEvent.pointerMove(dial, { pointerId: 7, clientX: 245, clientY: 0 });
      expect(turn()).toBe(90);
    }
  });

  it("turns the net with two fingers on a touch screen", () => {
    renderOnLid();
    flatten();
    const touch = (type: "pointerDown" | "pointerMove", id: number, x: number, y: number) =>
      fireEvent[type](surface(), { pointerId: id, pointerType: "touch", clientX: x, clientY: y, button: 0 });

    touch("pointerDown", 1, 260, 300);
    touch("pointerDown", 2, 340, 300);
    touch("pointerMove", 2, 300, 340); // the line between the fingers turns 45°... and the first finger stays
    expect(turn()).toBe(45);
  });

  it("lets the page go when a veiled page beside it is clicked, and glides back out to the net", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={NEW_CUBE} />);
    flatten();
    const start = zoom();
    await pickAnother(user, "Back");

    await clickElsewhere(user, page("Base"));

    expect(screen.getByText("Select a page")).toBeInTheDocument();
    expect(veiled("Back")).toBe(false);
    expect(veiled("Base")).toBe(false);
    expect(zoom()).toBeCloseTo(start);
    expect(turn()).toBe(0);
  });
});

describe("design page: the way round a page was last turned", () => {
  const dial = () => screen.getByRole("button", { name: "Turn" });
  let away = 0;
  /** Lets the picked page go, by the paper around the net: each time in another place, or two of them are a double-click. */
  const letGo = () => {
    const at = { clientX: 60 + 50 * (away++ % 8), clientY: 60, pointerId: 1, button: 0 };
    fireEvent.pointerDown(surface(), at);
    fireEvent.pointerUp(surface(), at);
    fireEvent.click(surface(), at);
  };
  const pattern = (name: string) => fireEvent.click(within(within(tools()).getByRole("group", { name: "Patterns" })).getByRole("button", { name }));
  /** Which way the awning's stripes run on a page as it reads, not as it is turned on screen. */
  const stripes = (id: string) => {
    const n = surface().querySelector(`[data-face="${id}"] [data-pattern]`)!.getAttribute("d")!.match(/-?\d*\.?\d+/g)!.map(Number);
    const across = (k: number) => { const v = n.filter((_, i) => i % 2 === k); return Math.max(...v) - Math.min(...v); };
    return across(0) < across(1) ? "down" : "across";
  };

  it("is how it shows when it is picked again, each page its own", () => {
    renderOnLid();
    flatten();
    fireEvent.click(dial());
    expect(turn()).toBe(90);
    letGo();
    expect(turn()).toBe(0);
    fireEvent.click(page("Front"));
    expect(turn()).toBe(0);
    letGo();
    fireEvent.click(page("Lid"));
    expect(turn()).toBe(90);
  });

  it("counts from the page's own right way up, and is forgotten once it is turned back", () => {
    render(<DesignZone at={NEW_CUBE} />);
    flatten();
    fireEvent.click(page("Back"));
    expect(Math.abs(turn())).toBe(180);
    fireEvent.click(dial());
    expect(turn()).toBe(-90);
    letGo();
    fireEvent.click(page("Back"));
    expect(turn()).toBe(-90);
    for (let i = 0; i < 3; i++) fireEvent.click(dial());
    letGo();
    fireEvent.click(page("Back"));
    expect(Math.abs(turn())).toBe(180);
  });

  it("is not changed by turning the net with no page picked", () => {
    render(<DesignZone at={NEW_CUBE} />);
    flatten();
    fireEvent.click(dial());
    fireEvent.click(page("Front"));
    expect(turn()).toBe(0);
  });

  it("holds for the page on the folded shape too", () => {
    renderOnLid();
    const before = shapeSide("lid").closest("[data-side]")!.outerHTML;
    flatten();
    fireEvent.click(dial());
    letGo();
    fireEvent.change(foldSlider(), { target: { value: "1" } });
    fireEvent.click(shapeSide("lid"));
    expect(shapeSide("lid").closest("[data-side]")!.outerHTML).not.toBe(before);
  });

  it("is kept with the design, and turning alone keeps no new design", () => {
    const first = renderOnLid();
    flatten();
    fireEvent.click(dial());
    expect(loadDesigns()).toEqual([]);
    pattern("Zebra");
    first.unmount();
    renderOnLid({ id: loadDesigns()[0].id });
    flatten();
    expect(turn()).toBe(90);
  });

  it("is the way a pattern is laid as it is picked, until it is picked again", () => {
    renderOnLid();
    flatten();
    pattern("Awning");
    expect(stripes("lid")).toBe("down");
    fireEvent.click(dial());
    // Turning the page takes its pattern along.
    expect(stripes("lid")).toBe("down");
    pattern("Awning");
    expect(stripes("lid")).toBe("across");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(stripes("lid")).toBe("down");
  });

  it("is how new texts, stickers, shapes and text stickers go on it, and words pasted from elsewhere", async () => {
    const user = userEvent.setup();
    renderOnLid();
    flatten();
    fireEvent.click(dial());
    await addText(user);
    await openTool(user, "Stickers");
    await user.click(within(within(tools()).getByRole("group", { name: "Stickers" })).getAllByRole("button")[0]);
    await openTool(user, "Shapes");
    await user.click(within(within(tools()).getByRole("group", { name: "Shapes" })).getAllByRole("button")[0]);
    await openTool(user, "Text stickers");
    await user.click(within(within(tools()).getByRole("group", { name: "Text stickers" })).getAllByRole("button")[0]);
    fireEvent.paste(document, { clipboardData: { getData: () => "from elsewhere" } });

    const { id } = loadDesigns()[0];
    const on = JSON.parse(localStorage.getItem(`foldie:my-design:${id}`)!).lid.elements.slice(-5);
    expect(on.map((e: { kind: string; rotate: number }) => [e.kind, e.rotate])).toEqual([["text", -90], ["sticker", -90], ["shape", -90], ["label", -90], ["text", -90]]);
  });

  it("leaves a pattern its colours when it is laid anew, and goes to every page with it", () => {
    renderOnLid();
    flatten();
    pattern("Awning");
    fireEvent.click(within(within(tools()).getByRole("group", { name: "Colours" })).getByRole("button", { name: "Mist" }));
    fireEvent.click(dial());
    pattern("Awning");
    expect(surface().querySelector('[data-face="lid"] [data-ground]')).toHaveAttribute("fill", "#CFD9E4");
    fireEvent.click(within(tools()).getByRole("button", { name: "Use on every page" }));
    expect(stripes("front")).toBe("across");
  });
});

describe("design page: text on a page", () => {
  it("adds a text box in the middle of the page and zooms in to it", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={NEW_CUBE} />);
    const start = zoom();
    fireEvent.click(page("Lid"));

    await addText(user);
    const box = within(surface()).getByRole("button", { name: "Text: your text" });
    expect(box).toHaveAttribute("aria-pressed", "true");
    expect(box).toHaveAttribute("transform", "translate(0 0) rotate(0)");
    expect(zoom()).toBeGreaterThan(start);
  });

  it("opens the card of whatever is clicked on the page: Text for a text, Stickers for a sticker", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await openTool(user, "Stickers");
    await user.click(within(within(tools()).getByRole("group", { name: "Stickers" })).getAllByRole("button")[0]);
    await openTool(user, "Photo");
    expect(heading()).toHaveTextContent("Photo");

    fireEvent.pointerDown(within(surface()).getByRole("button", { name: "Text: your text" }), { pointerId: 1, button: 0 });
    expect(heading()).toHaveTextContent("Text");
    expect(textBar()).toBeInTheDocument();

    fireEvent.pointerDown(within(surface()).getByRole("button", { name: /^Sticker: / }), { pointerId: 1, button: 0 });
    expect(heading()).toHaveTextContent("Stickers");
  });

  it("edits the text on a double-click, and shows it on the page when done", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    const field = screen.getByRole("textbox", { name: "Edit text" });
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, "for you{Escape}", { skipClick: true });

    expect(screen.queryByRole("textbox", { name: "Edit text" })).not.toBeInTheDocument();
    expect(within(surface()).getByRole("button", { name: "Text: for you" })).toBeInTheDocument();
    expect(within(surface()).getByText("for you", { selector: "tspan" })).toBeInTheDocument();
  });

  it("still edits on a double-click when the browser hands it to the surface that captured the pointer", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    // Real browsers send clicks to the element holding pointer capture: the surface's SVG.
    const box = within(surface()).getByRole("button", { name: "Text: your text" });
    fireEvent.pointerDown(box, { clientX: 0, clientY: 0, pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.doubleClick(surface());

    expect(screen.getByRole("textbox", { name: "Edit text" })).toBeInTheDocument();
  });

  describe("a click out of the text being written", () => {
    const text = () => within(surface()).getByRole("button", { name: "Text: for you" });
    const field = () => screen.queryByRole("textbox", { name: "Edit text" });
    /** Writes "for you" in a new text on `at`'s lid and leaves the field open. */
    async function write(user: User, at?: DesignAt) {
      renderOnLid(at);
      await addText(user);
      await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
      await user.clear(field()!);
      await user.type(field()!, "for you", { skipClick: true });
    }
    const donePicked = () => {
      expect(field()).not.toBeInTheDocument();
      expect(text()).toHaveAttribute("aria-pressed", "true");
      expect(within(surface()).getByRole("button", { name: "Resize text" })).toBeInTheDocument();
    };

    it.each([
      ["its page", () => page("Lid")],
      ["another page", () => page("Front")],
      ["the paper around the net", () => surface()],
    ])("on %s ends the writing and keeps the text picked; the next click lets it go", async (_, target) => {
      const user = userEvent.setup();
      await write(user);
      await clickElsewhere(user, target());
      donePicked();

      await user.pointer({ keys: "[MouseLeft]", target: target(), coords: { clientX: 200, clientY: 200 } });
      expect(within(surface()).queryByRole("button", { name: "Resize text" })).not.toBeInTheDocument();
    });

    it("on the photo behind it keeps the text picked, not the photo", async () => {
      const user = userEvent.setup();
      await write(user, kept({ lid: { fill: "#FFFFFF", image: "data:image/png;base64,a", elements: [] } }));
      await clickElsewhere(user, within(surface()).getByRole("button", { name: "Photo" }));
      donePicked();
    });

    it("on the field's margin, past the dashed frame, counts as out; inside the frame it goes on writing", async () => {
      const user = userEvent.setup();
      await write(user);
      const frame = text().querySelector("rect")!;
      const [width, height] = [Number(frame.getAttribute("width")), Number(frame.getAttribute("height"))];
      const press = ([x, y]: [number, number]) => {
        const [clientX, clientY] = onScreen([x, y]);
        fireEvent.pointerDown(field()!, { clientX, clientY, pointerId: 1, button: 0 });
      };
      press([width / 2 - 1, height / 2 - 1]);
      expect(field()).toBeInTheDocument();
      press([width / 2 + 4, 0]);
      donePicked();
      // A tap in the field and one out of it soon after reach the net as a double-click, which must not open it again.
      fireEvent.doubleClick(page("Lid"));
      donePicked();
    });
  });

  it("removes a text box that is left empty", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    await user.clear(screen.getByRole("textbox", { name: "Edit text" }));
    await user.keyboard("{Escape}");

    expect(within(surface()).queryByRole("button", { name: /^Text:/ })).not.toBeInTheDocument();
  });

  it("grows the font with the box when a corner is pulled outwards", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    expect(drawnText("your text")).toHaveAttribute("font-size", "8.5");

    // "your text" at 8.5 mm: its box is 38.25 × 10.2 mm, so the corner sits at (19.125, 5.1),
    // the opposite one at (-19.125, -5.1). Pulled twice as far from that one, which stays put.
    drag(within(surface()).getByRole("button", { name: "Resize text" }), [19.125, 5.1], [57.375, 15.3]);

    expect(Number(drawnText("your text").getAttribute("font-size"))).toBeCloseTo(17);
    const [x, y] = drawnText("your text").getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
    expect(x).toBeCloseTo(19.125);
    expect(y).toBeCloseTo(5.1);
  });

  it("settles a turned text on a step of 45° nearby, but not with Ctrl, ⌘ or Alt held", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    const at = (deg: number): [number, number] => [Math.sin((deg * Math.PI) / 180) * 30, -Math.cos((deg * Math.PI) / 180) * 30];
    const pull = (keys = {}) => drag(within(surface()).getByRole("button", { name: "Turn text" }), [0, -10], at(43), keys);

    pull();
    expect(drawnText("your text")).toHaveAttribute("transform", "translate(0 0) rotate(45)");
    for (const key of ["ctrlKey", "metaKey", "altKey"]) {
      pull({ [key]: true });
      expect(drawnText("your text")).toHaveAttribute("transform", "translate(0 0) rotate(43)");
    }
  });

  it("turns the text with the handle above it", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    // Pull the handle round to the right of the text's middle: a quarter turn.
    drag(within(surface()).getByRole("button", { name: "Turn text" }), [0, -10], [30, 0]);

    expect(drawnText("your text")).toHaveAttribute("transform", "translate(0 0) rotate(90)");
  });

  it("moves the text when the box is dragged", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    drag(within(surface()).getByRole("button", { name: "Text: your text" }), [2, 1], [8, -3]);

    const [x, y] = drawnText("your text").getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
    expect(x).toBeCloseTo(6);
    expect(y).toBeCloseTo(-4);
  });

  it("settles a dragged text on the middle of its page, but not with Ctrl, ⌘ or Alt held", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    const at = () => drawnText("your text").getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
    const box = () => within(surface()).getByRole("button", { name: "Text: your text" });

    drag(box(), [0, 0], [6, 0.3]);
    expect(at()[0]).toBeCloseTo(6);
    expect(at()[1]).toBe(0);
    for (const key of ["ctrlKey", "metaKey", "altKey"]) {
      drag(box(), [6, 0], [6, 0.3], { [key]: true });
      expect(at()[1]).toBeCloseTo(0.3);
      drag(box(), [6, 0.3], [6, 0.4]);
      expect(at()[1]).toBe(0);
    }
  });
});

describe("design page: stickers", () => {
  async function addSticker(user: User, name: string) {
    await openTool(user, "Stickers");
    await user.click(within(within(tools()).getByRole("group", { name: "Stickers" })).getByRole("button", { name }));
  }
  const stickers = () => within(surface()).queryAllByRole("button", { name: /^Sticker:/ });

  it("has a Stickers tool in the rail, with stickers to pick from", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await openTool(user, "Stickers");
    expect(heading()).toHaveTextContent("Stickers");
    const names = within(within(tools()).getByRole("group", { name: "Stickers" })).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(expect.arrayContaining(["Star", "Heart", "Bow", "Flower"]));
  });

  it("names every sticker in words short enough for its tile", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await openTool(user, "Stickers");
    const names = within(within(tools()).getByRole("group", { name: "Stickers" })).getAllByRole("button").map((b) => b.textContent!);
    expect(names.filter((n) => n.split(" ").some((word) => word.length > 8))).toEqual([]);
  });

  it("puts a sticker in the middle of the page, picked, with the net flat and the page close up", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={NEW_CUBE} />);
    const start = zoom();
    fireEvent.click(page("Lid"));
    await addSticker(user, "Heart");

    const box = within(surface()).getByRole("button", { name: "Sticker: Heart" });
    expect(box).toHaveAttribute("aria-pressed", "true");
    expect(box).toHaveAttribute("transform", "translate(0 0) rotate(0)");
    await vi.waitFor(() => expect(foldSlider()).toHaveValue("0"));
    expect(zoom()).toBeGreaterThan(start);
    expect(screen.getByRole("toolbar", { name: "Sticker" })).toBeInTheDocument();
  });

  it("moves, sizes and turns a sticker like text", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addSticker(user, "Star");
    const box = () => within(surface()).getByRole("button", { name: "Sticker: Star" });
    const size = () => Number(box().querySelector("rect")!.getAttribute("width"));
    const before = size();

    // Its top-left corner stays put: the middle moves to where the old corner was.
    drag(within(surface()).getByRole("button", { name: "Resize sticker" }), [before / 2, before / 2], [before * 1.5, before * 1.5]);
    expect(size()).toBeCloseTo(before * 2);
    const at = () => box().getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
    expect(at()[0]).toBeCloseTo(before / 2);
    expect(at()[1]).toBeCloseTo(before / 2);

    drag(within(surface()).getByRole("button", { name: "Turn sticker" }), [before / 2, -before], [before / 2 + 30, before / 2]);
    expect(at()[2]).toBe(90);

    drag(box(), [1, 1], [6, -2]);
    expect(at()[0]).toBeCloseTo(before / 2 + 5);
    expect(at()[1]).toBeCloseTo(before / 2 - 3);
  });

  it("turns the width, height and resize cursors with the sticker", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addSticker(user, "Star");
    const cursor = (name: string) => (within(surface()).getByRole("button", { name }) as unknown as SVGElement).style.cursor;
    // Each cursor ends in the system arrow closest to its own, for browsers that can't draw the turned one.
    expect(cursor("Width of sticker")).toMatch(/ew-resize$/);
    expect(cursor("Height of sticker")).toMatch(/ns-resize$/);
    expect(cursor("Resize sticker")).toMatch(/nwse-resize$/);

    const side = Number(within(surface()).getByRole("button", { name: "Sticker: Star" }).querySelector("rect")!.getAttribute("width"));
    drag(within(surface()).getByRole("button", { name: "Turn sticker" }), [0, -side], [30, 0]);
    expect(cursor("Width of sticker")).toMatch(/ns-resize$/);
    expect(cursor("Height of sticker")).toMatch(/ew-resize$/);
    expect(cursor("Resize sticker")).toMatch(/nesw-resize$/);
    // The arrow drawn is turned all the way, not only to the nearest system one.
    expect(decodeURIComponent(cursor("Width of sticker"))).toMatch(/rotate\(90 /);

    // Dragging keeps the turned cursor over the whole view.
    const [x, y] = onScreen([side / 2, 0]);
    fireEvent.pointerDown(within(surface()).getByRole("button", { name: "Height of sticker" }), { clientX: x, clientY: y, pointerId: 1, button: 0 });
    expect(surface().style.cursor).toMatch(/ew-resize$/);
    fireEvent.pointerUp(surface(), { clientX: x, clientY: y, pointerId: 1 });
  });

  it("shows foldie's own four-way arrow over the whole view while a sticker is moved", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addSticker(user, "Star");
    const sticker = within(surface()).getByRole("button", { name: "Sticker: Star" });
    const [x, y] = onScreen([0, 0]);
    fireEvent.pointerDown(sticker, { clientX: x, clientY: y, pointerId: 1, button: 0 });
    expect(surface().style.cursor).toMatch(/^url\(.*\) 9 9, move$/);
    fireEvent.pointerUp(surface(), { clientX: x, clientY: y, pointerId: 1 });
  });

  it("sizes a sticker from any corner or side, the opposite one staying put, with no more handles shown", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addSticker(user, "Star");
    const sticker = () => within(surface()).getByRole("button", { name: "Sticker: Star" });
    const rect = () => sticker().querySelector("rect")!;
    const grip = (g: string) => surface().querySelector(`[data-grip="${g}"]`)!;
    const side = Number(rect().getAttribute("width"));
    // Still the turn, resize, width and height handles alone.
    expect(within(surface()).getAllByRole("button", { name: /of sticker$|^(Turn|Resize) sticker$/ })).toHaveLength(4);
    expect((grip("-1 -1") as SVGElement).style.cursor).toMatch(/nwse-resize$/);
    expect((grip("1 -1") as SVGElement).style.cursor).toMatch(/nesw-resize$/);
    expect((grip("-1 0") as SVGElement).style.cursor).toMatch(/ew-resize$/);
    expect((grip("0 -1") as SVGElement).style.cursor).toMatch(/ns-resize$/);

    // The top-left corner pulled out: twice the size, the bottom-right corner where it was.
    drag(grip("-1 -1"), [-side / 2, -side / 2], [-side * 1.5, -side * 1.5]);
    expect(Number(rect().getAttribute("width"))).toBeCloseTo(side * 2);
    const at = () => sticker().getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
    expect(at()[0]).toBeCloseTo(-side / 2);
    expect(at()[1]).toBeCloseTo(-side / 2);

    // The left side pulled out by one more side: the right side stays at side / 2.
    drag(grip("-1 0"), [-side * 1.5, -side / 2], [-side * 2.5, -side / 2]);
    expect(Number(rect().getAttribute("width"))).toBeCloseTo(side * 3);
    expect(at()[0] + (side * 3) / 2).toBeCloseTo(side / 2);
  });

  it("makes a sticker wider or taller alone from its sides, without stretching its line", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addSticker(user, "Heart");
    const box = () => within(surface()).getByRole("button", { name: "Sticker: Heart" }).querySelector("rect")!;
    const side = Number(box().getAttribute("width"));
    const line = () => surface().querySelector('[data-face] g[stroke-linejoin="round"][stroke-width]');
    const width = line()?.getAttribute("stroke-width");
    // As a text first put there: a fine line, a little finer on a small page.
    expect(Number(width)).toBeCloseTo(0.536);

    // Its left side stays put.
    drag(within(surface()).getByRole("button", { name: "Width of sticker" }), [side / 2, 0], [side * 1.5, 0]);
    expect(Number(box().getAttribute("width"))).toBeCloseTo(side * 2);
    expect(Number(box().getAttribute("height"))).toBeCloseTo(side);
    // Its shorter side is as it was, and so is its line: stretching moves the points, not the pen.
    expect(line()?.getAttribute("stroke-width")).toBe(width);

    drag(within(surface()).getByRole("button", { name: "Height of sticker" }), [0, side / 2], [0, side * 2.5]);
    expect(Number(box().getAttribute("height"))).toBeCloseTo(side * 3);
  });

  it("inks a sticker, copies it and bins it from the bar, with no text tools there", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addSticker(user, "Moon");
    const bar = () => screen.getByRole("toolbar", { name: "Sticker" });
    expect(within(bar()).queryByRole("button", { name: "Font" })).not.toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: "Bold" })).not.toBeInTheDocument();

    await user.click(within(bar()).getByRole("button", { name: "Sticker colour" }));
    await user.click(within(within(bar()).getByRole("group", { name: "Sticker colours" })).getByRole("button", { name: "Blush ink" }));
    expect(surface().querySelector('g[stroke="#F4B6C4"]')).not.toBeNull();

    await user.click(within(bar()).getByRole("button", { name: "Duplicate" }));
    expect(stickers()).toHaveLength(2);
    await user.click(within(bar()).getByRole("button", { name: "Delete" }));
    expect(stickers()).toHaveLength(1);
  });

  it("sets a sticker's line width from the bar, and keeps it as the sticker is sized and after a reload", async () => {
    const user = userEvent.setup();
    const { unmount } = renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", elements: [{ id: "s", kind: "sticker", sticker: "leaf", x: 0, y: 0, w: 20, h: 20, rotate: 0 }] } }));
    fireEvent.pointerDown(stickers()[0], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
    const drawn = () => surface().querySelector('[data-face] [data-sticker="leaf"]')!;
    const stickerBar = () => within(screen.getByRole("toolbar", { name: "Sticker" }));
    await user.click(stickerBar().getByRole("button", { name: "Line width" }));
    const slider = stickerBar().getByRole("slider", { name: "Line width" });
    // It starts at the width the sticker came with.
    expect(slider).toHaveValue("0.57");
    fireEvent.change(slider, { target: { value: "1.5" } });
    expect(drawn()).toHaveAttribute("stroke-width", "1.5");
    expect(stickerBar().getByRole("spinbutton", { name: "Line width in mm" })).toHaveValue(1.5);

    drag(within(surface()).getByRole("button", { name: "Resize sticker" }), [10, 10], [20, 20]);
    expect(drawn()).toHaveAttribute("stroke-width", "1.5");

    unmount();
    renderOnLid({ id: loadDesigns()[0].id });
    expect(drawn()).toHaveAttribute("stroke-width", "1.5");
  });

  it("offers no line width for a sticker without lines", () => {
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", elements: [{ id: "s", kind: "sticker", sticker: "keypad", x: 0, y: 0, w: 20, h: 20, rotate: 0 }] } }));
    fireEvent.pointerDown(stickers()[0], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
    const stickerBar = within(screen.getByRole("toolbar", { name: "Sticker" }));
    expect(stickerBar.getByRole("button", { name: "Sticker colour" })).toBeInTheDocument();
    expect(stickerBar.queryByRole("button", { name: "Line width" })).not.toBeInTheDocument();
  });

  it("mirrors a sticker left to right and top to bottom from the bar, and back", async () => {
    const user = userEvent.setup();
    // A leaf leaning one way: the first point of its first line says which way round it is.
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", elements: [{ id: "s", kind: "sticker", sticker: "leaf", x: 5, y: 3, w: 32, h: 32, rotate: 30 }] } }));
    fireEvent.pointerDown(stickers()[0], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
    const drawn = () => surface().querySelector('[data-face] [data-sticker="leaf"]')!;
    const start = () => drawn().querySelector("path")!.getAttribute("d")!.match(/-?[\d.]+/g)!.slice(0, 2).map(Number);
    const press = (name: string) => user.click(within(screen.getByRole("toolbar", { name: "Sticker" })).getByRole("button", { name }));
    const [x, y] = start();

    // Seen in a mirror, its lean turns the other way too; it stays where it is.
    await press("Mirror horizontally");
    expect(start()).toEqual([-x, y]);
    expect(drawn()).toHaveAttribute("transform", "translate(5 3) rotate(-30)");
    await press("Mirror vertically");
    expect(start()).toEqual([-x, -y]);
    expect(drawn()).toHaveAttribute("transform", "translate(5 3) rotate(30)");

    await press("Mirror horizontally");
    await press("Mirror vertically");
    expect(start()).toEqual([x, y]);
    expect(drawn()).toHaveAttribute("transform", "translate(5 3) rotate(30)");
  });

  it("takes a picked sticker off with the Delete key, and leaves it on a double-click", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addSticker(user, "Bow");
    await user.dblClick(within(surface()).getByRole("button", { name: "Sticker: Bow" }));
    expect(screen.queryByRole("textbox", { name: "Edit text" })).not.toBeInTheDocument();
    await user.keyboard("{Delete}");
    expect(stickers()).toHaveLength(0);
  });

  it("keeps stickers after a reload", async () => {
    const user = userEvent.setup();
    const { unmount } = renderOnLid();
    await addSticker(user, "Cloud");
    unmount();
    renderOnLid({ id: loadDesigns()[0].id });
    expect(within(surface()).getByRole("button", { name: "Sticker: Cloud" })).toBeInTheDocument();
  });
});

describe("design page: shapes", () => {
  async function addShape(user: User, name: string) {
    await openTool(user, "Shapes");
    await user.click(within(within(tools()).getByRole("group", { name: "Shapes" })).getByRole("button", { name }));
  }
  const shape = (name: string) => within(surface()).getByRole("button", { name: `Shape: ${name}` });
  const shapeBar = () => screen.getByRole("toolbar", { name: "Shape" });

  it("brings the picked thing a layer forward or sends it a layer back, no further than the top or the bottom", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addShape(user, "Circle");
    await addShape(user, "Heart");
    const order = () => [...surface().querySelectorAll("[data-face] path[data-shape]")].map((p) => p.getAttribute("data-shape"));
    const button = (name: string) => within(shapeBar()).getByRole("button", { name });
    expect(order()).toEqual(["circle", "heart"]);
    // The heart, picked, is on top already.
    expect(button("Bring forward")).toBeDisabled();
    await user.click(button("Send backward"));
    expect(order()).toEqual(["heart", "circle"]);
    expect(button("Send backward")).toBeDisabled();
    await user.click(button("Bring forward"));
    expect(order()).toEqual(["circle", "heart"]);
  });

  it("sits under Text in the rail, with shapes to pick from", async () => {
    const user = userEvent.setup();
    renderOnLid();
    const rail = within(within(tools()).getByRole("navigation", { name: "Tools" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(rail.indexOf("Shapes")).toBe(rail.indexOf("Text") + 1);
    await openTool(user, "Shapes");
    expect(heading()).toHaveTextContent("Shapes");
    const names = within(within(tools()).getByRole("group", { name: "Shapes" })).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["Square", "Circle", "Triangle", "Diamond", "Hexagon", "Star", "Heart", "Line"]);
  });

  it("puts a shape in the middle of the page, picked, outlined as finely as a sticker, with the page close up", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={NEW_CUBE} />);
    const start = zoom();
    fireEvent.click(page("Lid"));
    await addShape(user, "Circle");

    expect(shape("Circle")).toHaveAttribute("aria-pressed", "true");
    expect(shape("Circle")).toHaveAttribute("transform", "translate(0 0) rotate(0)");
    await vi.waitFor(() => expect(foldSlider()).toHaveValue("0"));
    expect(zoom()).toBeGreaterThan(start);
    expect(shapeBar()).toBeInTheDocument();
    const drawn = surface().querySelector("[data-face] path[data-shape]")!;
    expect(drawn).toHaveAttribute("fill", "none");
    expect(Number(drawn.getAttribute("stroke-width"))).toBeCloseTo(0.52, 1);
  });

  it("fills a shape, outlines it or both from the bar, each in a colour of its own, never neither", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addShape(user, "Heart");
    const drawn = () => surface().querySelector("[data-face] path[data-shape]")!;
    const button = (name: string) => within(shapeBar()).queryByRole("button", { name });
    expect(button("Font")).not.toBeInTheDocument();
    expect(button("Filled")).toHaveAttribute("aria-pressed", "false");
    expect(button("Outline")).toHaveAttribute("aria-pressed", "true");
    expect(button("Fill colour")).not.toBeInTheDocument();

    await user.click(button("Filled")!);
    expect(drawn().getAttribute("fill")).not.toBe("none");
    await user.click(button("Fill colour")!);
    await user.click(within(within(shapeBar()).getByRole("group", { name: "Fill colours" })).getByRole("button", { name: "Blush fill" }));
    expect(drawn()).toHaveAttribute("fill", "#F4B6C4");

    await user.click(button("Outline colour")!);
    await user.click(within(within(shapeBar()).getByRole("group", { name: "Outline colours" })).getByRole("button", { name: "Dusk ink" }));
    expect(drawn()).toHaveAttribute("stroke", "#6A83A3");

    await user.click(button("Outline")!);
    expect(drawn()).not.toHaveAttribute("stroke-width");
    expect(button("Outline colour")).not.toBeInTheDocument();
    expect(button("Outline width")).not.toBeInTheDocument();
    // The fill is all that is left of it: it can't be taken off too.
    expect(button("Filled")).toBeDisabled();

    await user.click(button("Outline")!);
    expect(drawn()).toHaveAttribute("stroke", "#6A83A3");
    expect(Number(drawn().getAttribute("stroke-width"))).toBeCloseTo(0.52, 1);
  });

  it("shows fill as a paint bucket and the outline as a brush stroke, each struck through while off", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addShape(user, "Heart");
    const icon = (name: string) => within(shapeBar()).getByRole("button", { name }).querySelector("svg")!;
    expect(icon("Filled").querySelector("[data-icon='bucket']")).not.toBeNull();
    expect(icon("Outline").querySelector("[data-icon='stroke']")).not.toBeNull();
    expect(icon("Filled").querySelector("[data-icon='off']")).not.toBeNull();
    expect(icon("Outline").querySelector("[data-icon='off']")).toBeNull();
    await user.click(within(shapeBar()).getByRole("button", { name: "Filled" }));
    await user.click(within(shapeBar()).getByRole("button", { name: "Outline" }));
    expect(icon("Filled").querySelector("[data-icon='off']")).toBeNull();
    expect(icon("Outline").querySelector("[data-icon='off']")).not.toBeNull();
    // The paint in the bucket is the icon's own ink, whatever the fill's colour.
    await user.click(within(shapeBar()).getByRole("button", { name: "Fill colour" }));
    await user.click(within(within(shapeBar()).getByRole("group", { name: "Fill colours" })).getByRole("button", { name: "Blush fill" }));
    expect(icon("Filled").querySelector("[data-icon='paint']")).toHaveAttribute("fill", "currentColor");
  });

  it("sets the outline's width from the bar, and keeps it as the shape is sized and stretched", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addShape(user, "Square");
    const drawn = () => surface().querySelector("[data-face] path[data-shape]")!;
    const box = () => shape("Square").querySelector("rect")!;
    await user.click(within(shapeBar()).getByRole("button", { name: "Outline width" }));
    const field = within(shapeBar()).getByRole("spinbutton", { name: "Outline width in mm" });
    const slider = within(shapeBar()).getByRole("slider", { name: "Outline width" });
    expect(field).toHaveValue(0.54);
    expect(slider).toHaveValue("0.54");
    await user.clear(field);
    await user.type(field, "2.5");
    expect(drawn()).toHaveAttribute("stroke-width", "2.5");
    expect(slider).toHaveValue("2.5");
    fireEvent.change(slider, { target: { value: "0.1" } });
    expect(drawn()).toHaveAttribute("stroke-width", "0.1");
    expect(field).toHaveValue(0.1);
    // Past the ends it stops at them: 5 mm at most.
    await user.clear(field);
    await user.type(field, "9");
    expect(drawn()).toHaveAttribute("stroke-width", "5");
    fireEvent.change(slider, { target: { value: "2" } });
    expect(drawn()).toHaveAttribute("stroke-width", "2");

    const side = Number(box().getAttribute("width"));
    drag(within(surface()).getByRole("button", { name: "Resize shape" }), [side / 2, side / 2], [side * 1.5, side * 1.5]);
    expect(Number(box().getAttribute("width"))).toBeCloseTo(side * 2);
    drag(within(surface()).getByRole("button", { name: "Width of shape" }), [side * 1.5, side / 2], [side * 3.5, side / 2]);
    expect(Number(box().getAttribute("width"))).toBeCloseTo(side * 4);
    expect(Number(box().getAttribute("height"))).toBeCloseTo(side * 2);
    expect(drawn()).toHaveAttribute("stroke-width", "2");
  });

  it("rounds the corners of a shape that has corners, by a radius in mm written or slid", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addShape(user, "Square");
    const d = () => surface().querySelector("[data-face] path[data-shape]")!.getAttribute("d")!;
    expect(d()).not.toMatch(/C/);
    await user.click(within(shapeBar()).getByRole("button", { name: "Corners" }));
    const field = within(shapeBar()).getByRole("spinbutton", { name: "Corner radius in mm" });
    expect(field).toHaveValue(0);
    await user.clear(field);
    await user.type(field, "3");
    expect(d()).toMatch(/C/);
    expect(within(shapeBar()).getByRole("slider", { name: "Corner radius" })).toHaveValue("3");

    await addShape(user, "Circle");
    expect(within(shapeBar()).queryByRole("button", { name: "Corners" })).not.toBeInTheDocument();
  });

  it("keeps shapes after a reload, filled and outlined as they were set", async () => {
    const user = userEvent.setup();
    const { unmount } = renderOnLid();
    await addShape(user, "Star");
    await user.click(within(shapeBar()).getByRole("button", { name: "Filled" }));
    await user.click(within(shapeBar()).getByRole("button", { name: "Outline width" }));
    fireEvent.change(within(shapeBar()).getByRole("slider", { name: "Outline width" }), { target: { value: "1.2" } });
    unmount();
    renderOnLid({ id: loadDesigns()[0].id });
    expect(shape("Star")).toBeInTheDocument();
    const drawn = surface().querySelector("[data-face] path[data-shape]")!;
    expect(drawn.getAttribute("fill")).not.toBe("none");
    expect(drawn).toHaveAttribute("stroke-width", "1.2");
  });

  it("puts a line on the page to pull longer or shorter at either end, the other end staying put", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addShape(user, "Line");
    const drawn = () => surface().querySelector("[data-face] path[data-shape='line']")!;
    const box = () => shape("Line").querySelector("rect")!;
    const handle = (name: string) => within(surface()).getByRole("button", { name });
    const length = Number(box().getAttribute("width"));
    const width = drawn().getAttribute("stroke-width");

    drag(handle("Right end of line"), [length / 2, 0], [length / 2 + 10, 0]);
    expect(Number(box().getAttribute("width"))).toBeCloseTo(length + 10);
    expect(shape("Line")).toHaveAttribute("transform", "translate(5 0) rotate(0)");
    drag(handle("Left end of line"), [-length / 2, 0], [-length / 2 - 6, 0]);
    expect(Number(box().getAttribute("width"))).toBeCloseTo(length + 16);
    expect(shape("Line")).toHaveAttribute("transform", "translate(2 0) rotate(0)");
    // Longer, not bolder.
    expect(drawn()).toHaveAttribute("stroke-width", width);

    expect(handle("Turn line")).toBeInTheDocument();
    expect(within(surface()).queryByRole("button", { name: /^(Resize|Height|Width)/ })).not.toBeInTheDocument();
  });

  it("offers a line no filling: only its colour and its width", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addShape(user, "Line");
    const drawn = () => surface().querySelector("[data-face] path[data-shape='line']")!;
    const button = (name: string) => within(shapeBar()).queryByRole("button", { name });
    for (const name of ["Filled", "Fill colour", "Outline", "Corners"]) expect(button(name)).not.toBeInTheDocument();
    await user.click(button("Line colour")!);
    await user.click(within(within(shapeBar()).getByRole("group", { name: "Line colours" })).getByRole("button", { name: "Dusk ink" }));
    expect(drawn()).toHaveAttribute("stroke", "#6A83A3");
    await user.click(button("Line width")!);
    fireEvent.change(within(shapeBar()).getByRole("slider", { name: "Line width" }), { target: { value: "2" } });
    expect(drawn()).toHaveAttribute("stroke-width", "2");
    expect(drawn()).toHaveAttribute("fill", "none");
  });

  it("drops a stored shape it doesn't know, keeping the rest of the page", () => {
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", elements: [
      { id: "a", kind: "shape", shape: "blob", x: 0, y: 0, w: 10, h: 10, rotate: 0 },
      { id: "b", kind: "shape", shape: "diamond", x: 0, y: 0, w: 10, h: 12, rotate: 0 },
    ] } }));
    expect(within(surface()).getAllByRole("button", { name: /^Shape:/ }).map((b) => b.getAttribute("aria-label"))).toEqual(["Shape: Diamond"]);
  });
});

describe("design page: text stickers", () => {
  async function addLabel(user: User, name: string) {
    await openTool(user, "Text stickers");
    await user.click(within(within(tools()).getByRole("group", { name: "Text stickers" })).getByRole("button", { name }));
  }
  const label = () => within(surface()).getByRole("button", { name: /^Text sticker:/ });

  it("sits under Stickers in the rail, with labels to pick from", async () => {
    const user = userEvent.setup();
    renderOnLid();
    const rail = within(within(tools()).getByRole("navigation", { name: "Tools" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(rail.indexOf("Text stickers")).toBe(rail.indexOf("Stickers") + 1);
    await openTool(user, "Text stickers");
    expect(heading()).toHaveTextContent("Text stickers");
    const names = within(within(tools()).getByRole("group", { name: "Text stickers" })).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["Tag", "Scallop", "Oval", "Banner", "Bubble", "Ticket"]);
  });

  it("puts a label with words on the page, picked, and writes new words in it on a double-click", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addLabel(user, "Tag");
    expect(label()).toHaveAccessibleName("Text sticker: Tag, your text");
    expect(label()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("toolbar", { name: "Text sticker" })).toBeInTheDocument();

    await user.dblClick(label());
    const field = screen.getByRole("textbox", { name: "Edit text" });
    await user.clear(field);
    await user.type(field, "for you{Escape}", { skipClick: true });
    expect(label()).toHaveAccessibleName("Text sticker: Tag, for you");
  });

  it("sets the width of a label's outline from the bar", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addLabel(user, "Tag");
    const labelBar = within(screen.getByRole("toolbar", { name: "Text sticker" }));
    await user.click(labelBar.getByRole("button", { name: "Line width" }));
    fireEvent.change(labelBar.getByRole("slider", { name: "Line width" }), { target: { value: "1.5" } });
    expect(surface().querySelector("[data-face] [data-label]")).toHaveAttribute("stroke-width", "1.5");
  });

  it("keeps a label left empty, outline and all", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addLabel(user, "Oval");
    await user.dblClick(label());
    await user.clear(screen.getByRole("textbox", { name: "Edit text" }));
    await user.keyboard("{Escape}");
    expect(label()).toHaveAccessibleName("Text sticker: Oval");
  });

  it("sets more words smaller to fit, breaking them into lines", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addLabel(user, "Scallop");
    const lidText = () => [...surface().querySelectorAll("text")].find((t) => t.textContent?.includes("your") || t.textContent?.includes("happy"))!;
    const before = Number(lidText().getAttribute("font-size"));
    await user.dblClick(label());
    const field = screen.getByRole("textbox", { name: "Edit text" });
    await user.clear(field);
    await user.type(field, "happy birthday my dearest friend{Escape}", { skipClick: true });
    expect(Number(lidText().getAttribute("font-size"))).toBeLessThan(before);
    expect(lidText().querySelectorAll("tspan").length).toBeGreaterThan(1);
  });

  it("sets the font and ink from the bar, with no bold or alignment there", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addLabel(user, "Banner");
    const bar = () => screen.getByRole("toolbar", { name: "Text sticker" });
    expect(within(bar()).queryByRole("button", { name: "Bold" })).not.toBeInTheDocument();
    await user.click(within(bar()).getByRole("button", { name: "Font" }));
    await user.click(within(within(bar()).getByRole("group", { name: "Fonts" })).getByRole("button", { name: /Typed/ }));
    expect(within(bar()).getByRole("button", { name: "Font" })).toHaveTextContent("Typed");
    await user.click(within(bar()).getByRole("button", { name: "Text sticker colour" }));
    await user.click(within(within(bar()).getByRole("group", { name: "Text sticker colours" })).getByRole("button", { name: "Blush ink" }));
    expect(surface().querySelector('path[stroke="#F4B6C4"]')).not.toBeNull();
  });
});

describe("design page: fonts and the clipboard", () => {
  const texts = () => within(surface()).getAllByRole("button", { name: /^Text:/ });
  /** The keys the browser sends Ctrl + C, X or V as: a copy, cut or paste event with a clipboard. */
  const clipboard = (kind: "copy" | "cut" | "paste", data = new Map<string, string>()) => {
    const clipboardData = { setData: (t: string, v: string) => data.set(t, v), getData: (t: string) => data.get(t) ?? "" };
    fireEvent[kind](document.activeElement ?? document.body, { clipboardData });
    return data;
  };

  it("sets the picked text in the font chosen, and starts new text in it too", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    let fonts = await openList(user, "Font", "Fonts");
    expect(within(fonts).getByRole("button", { name: "Hand" })).toHaveAttribute("aria-pressed", "true");

    await user.click(within(fonts).getByRole("button", { name: "Typed" }));
    expect(drawnText("your text").getAttribute("style")).toContain("--font-typewriter");
    fonts = await openList(user, "Font", "Fonts");
    expect(within(fonts).getByRole("button", { name: "Typed" })).toHaveAttribute("aria-pressed", "true");

    await addText(user);
    const drawn = within(surface()).getAllByText("your text", { selector: "tspan" });
    expect(drawn).toHaveLength(2);
    for (const t of drawn) expect(t.closest("text")!.getAttribute("style")).toContain("--font-typewriter");
  });

  it.each([
    ["Modern", "--font-montserrat"],
    ["Serif", "--font-playfair"],
    ["Mono", "--font-space-mono"],
    ["Script", "--font-pacifico"],
    ["Elegant", "--font-pinyon"],
    ["Ballet", "--font-ballet"],
  ])("sets a text in %s", async (name, family) => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(within(await openList(user, "Font", "Fonts")).getByRole("button", { name }));
    expect(within(textBar()).getByRole("button", { name: "Font" })).toHaveTextContent(name);
    expect(drawnText("your text").getAttribute("style")).toContain(family);
  });

  it("sets a font whose letters sit high in their line lower, so its Aa and its name are centred", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    const ballet = within(await openList(user, "Font", "Fonts")).getByRole("button", { name: "Ballet" });
    expect(within(ballet).getByText("Aa")).toHaveStyle({ transform: "translateY(0.164em)" });
    await user.click(ballet);
    expect(within(textBar()).getByText("Ballet", { selector: "[aria-label=Font] *" })).toHaveStyle({ transform: "translateY(0.164em)" });
  });

  it("lists the plain fonts first, then the hand-drawn ones, with new text still in Hand", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    expect(drawnText("your text").getAttribute("style")).toContain("--font-swanky");
    const fonts = await openList(user, "Font", "Fonts");
    const names = within(fonts).getAllByRole("button").map((b) => b.textContent!.replace("Aa", ""));
    expect(names).toEqual(["Serif", "Modern", "Round", "Mono", "Typed", "Hand", "Sunny", "Script", "Elegant", "Ballet"]);
  });

  it("copies the picked text and pastes it beside itself, with its font, and picks the copy", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(within(await openList(user, "Font", "Fonts")).getByRole("button", { name: "Script" }));

    const clip = clipboard("copy");
    expect(clip.get("text/plain")).toBe("your text");
    clipboard("paste", clip);

    const [first, second] = texts();
    expect(first).toHaveAttribute("aria-pressed", "false");
    expect(second).toHaveAttribute("aria-pressed", "true");
    expect(second.getAttribute("transform")).not.toBe(first.getAttribute("transform"));
    const drawn = within(surface()).getAllByText("your text", { selector: "tspan" });
    for (const t of drawn) expect(t.closest("text")!.getAttribute("style")).toContain("--font-pacifico");
  });

  it("pastes the copied text onto another page", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    const clip = clipboard("copy");

    await pickAnother(user, "Front");
    clipboard("paste", clip);

    expect(veiled("Front")).toBe(false);
    expect(within(surface()).getByRole("button", { name: "Text: your text" })).toHaveAttribute("aria-pressed", "true");
    expect(within(surface()).getAllByText("your text", { selector: "tspan" })).toHaveLength(2);
  });

  it("cuts the picked text with Ctrl + X", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    expect(clipboard("cut").get("text/plain")).toBe("your text");

    expect(within(surface()).queryByRole("button", { name: /^Text:/ })).not.toBeInTheDocument();
  });

  it("pastes words copied elsewhere as a new text on the page", () => {
    renderOnLid();

    clipboard("paste", new Map([["text/plain", "happy birthday"]]));

    expect(within(surface()).getByRole("button", { name: "Text: happy birthday" })).toHaveAttribute("aria-pressed", "true");
  });

  /** Writes `words` in the picked text and marks `part` of them. */
  const markPart = async (user: ReturnType<typeof userEvent.setup>, words: string, part: string) => {
    await user.dblClick(within(surface()).getByRole("button", { name: /^Text:/ }));
    const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Edit text" });
    fireEvent.change(field, { target: { value: words } });
    field.setSelectionRange(words.indexOf(part), words.indexOf(part) + part.length);
    return field;
  };

  it.each(["copy", "cut"] as const)("pastes a part of a text taken with %s while writing as a new text in the same look", async (kind) => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(within(await openList(user, "Font", "Fonts")).getByRole("button", { name: "Script" }));
    drag(within(surface()).getByRole("button", { name: "Turn text" }), [0, -10], [10, 0]);
    const field = await markPart(user, "happy birthday", "birthday");

    clipboard(kind);
    await user.keyboard("{Escape}");
    expect(field).not.toBeInTheDocument();
    // New text would start in this look by now, not in the copied one's.
    await user.click(within(await openList(user, "Font", "Fonts")).getByRole("button", { name: "Serif" }));
    clipboard("paste", new Map([["text/plain", "birthday"]]));

    const pasted = drawnText("birthday");
    expect(pasted.getAttribute("style")).toContain("--font-pacifico");
    const turnIn = (t: Element) => t.getAttribute("transform")!.match(/rotate\(([^)]+)\)/)![1];
    expect(turnIn(pasted)).toBe(turnIn(drawnText("happy birthday")));
  });

  it("keeps the look of copied lines when the clipboard hands them back with Windows line ends", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(within(await openList(user, "Font", "Fonts")).getByRole("button", { name: "Script" }));
    await markPart(user, "for moon\nand sun\nand all", "moon\nand sun");
    clipboard("copy");
    await user.keyboard("{Escape}");
    await user.click(within(await openList(user, "Font", "Fonts")).getByRole("button", { name: "Serif" }));

    clipboard("paste", new Map([["text/plain", "moon\r\nand sun"]]));

    expect(drawnText("moon").getAttribute("style")).toContain("--font-pacifico");
  });

  it("pastes a part of a text sticker's words as a plain text in its font", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await openTool(user, "Text stickers");
    await user.click(within(within(tools()).getByRole("group", { name: "Text stickers" })).getByRole("button", { name: "Tag" }));
    await user.click(within(screen.getByRole("toolbar", { name: "Text sticker" })).getByRole("button", { name: "Font" }));
    await user.click(within(screen.getByRole("group", { name: "Fonts" })).getByRole("button", { name: "Script" }));
    await user.dblClick(within(surface()).getByRole("button", { name: /^Text sticker:/ }));
    screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Edit text" }).setSelectionRange(0, 4);
    clipboard("copy");
    await user.keyboard("{Escape}");

    clipboard("paste", new Map([["text/plain", "your"]]));

    expect(within(surface()).getByRole("button", { name: "Text: your" })).toHaveAttribute("aria-pressed", "true");
    expect(drawnText("your").getAttribute("style")).toContain("--font-pacifico");
    expect(within(surface()).getAllByRole("button", { name: /^Text sticker:/ })).toHaveLength(1);
  });

  it("leaves copy and paste to the field while the text is being written", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));

    await user.keyboard("{End}");
    await user.paste(" and more");

    expect(screen.getByRole("textbox", { name: "Edit text" })).toHaveValue("your text and more");
    expect(texts()).toHaveLength(1);
  });
});

describe("design page: keeping the work", () => {
  it("brings text back with its words, size, turn and place after a reload", async () => {
    const user = userEvent.setup();
    const first = renderOnLid();
    await addText(user);
    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    await user.clear(screen.getByRole("textbox", { name: "Edit text" }));
    await user.type(screen.getByRole("textbox", { name: "Edit text" }), "hi there{Escape}", { skipClick: true });
    // "hi there" at 8.5 mm: box 34 × 10.2 mm, corner at (17, 5.1), held at (-17, -5.1): its middle goes to (8.5, 2.55).
    drag(within(surface()).getByRole("button", { name: "Resize text" }), [17, 5.1], [34, 10.2]);
    drag(within(surface()).getByRole("button", { name: "Turn text" }), [8.5, -10], [-11.5, 2.55]);
    drag(within(surface()).getByRole("button", { name: "Text: hi there" }), [0, 0], [3, 4]);
    first.unmount();

    render(<DesignZone at={{ id: loadDesigns()[0].id }} />);
    fireEvent.click(page("Lid"));
    const text = drawnText("hi there");
    expect(Number(text.getAttribute("font-size"))).toBeCloseTo(12.75);
    const [x, y, r] = text.getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
    expect([x, y, r].map((n) => Math.round(n * 100) / 100)).toEqual([11.5, 6.55, -90]);
  });

  it("saves a new design untouched so far, and ticks the button for a moment", async () => {
    const user = userEvent.setup();
    renderOnLid();
    expect(loadDesigns()).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(loadDesigns()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Saved" })).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("keeps a design saved before pages could hold several texts", async () => {
    const user = userEvent.setup();
    renderOnLid(kept({ front: { fill: "#FFFFFF", pattern: "none", text: "old note" } }));

    await pickAnother(user, "Front");
    expect(within(surface()).getByRole("button", { name: "Text: old note" })).toBeInTheDocument();
  });
});

describe("design page: designs of their own", () => {
  it("keeps a new design only from its first change, at an address of its own", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/design/new/cube");
    renderOnLid();
    expect(loadDesigns()).toEqual([]);

    await addText(user);
    await addText(user);
    const [made] = loadDesigns();
    expect(loadDesigns()).toHaveLength(1);
    expect(made).toMatchObject({ name: "My Cube Design", template: "cube" });
    expect(window.location.pathname).toBe(`/design/${made.id}`);
  });

  it("is called My Cube Design and renamed in place, the name kept as written", async () => {
    const user = userEvent.setup();
    renderOnLid();
    const field = screen.getByRole("textbox", { name: "Name" });
    expect(field).toHaveValue("My Cube Design");

    await user.clear(field);
    await user.type(field, "For Mia");
    expect(loadDesigns().map((d) => d.name)).toEqual(["For Mia"]);

    await user.clear(field);
    await user.tab();
    expect(field).toHaveValue("My Cube Design");
    expect(loadDesigns().map((d) => d.name)).toEqual(["My Cube Design"]);
  });

  it("starts another design on the same template beside the first, leaving it as it was", async () => {
    const user = userEvent.setup();
    const first = renderOnLid(kept({ front: { fill: "#FFFFFF", pattern: "none", text: "mine" } }));
    first.unmount();

    renderOnLid();
    await addText(user);
    expect(loadDesigns().map((d) => d.name).sort()).toEqual(["My Cube Design", "My Cube Design"]);
    expect(localStorage.getItem("foldie:my-design:kept")).toContain("mine");
  });
});

describe("design page: layout", () => {
  it("keeps the top bar to logo and steps, with Print on the stage", async () => {
    const user = userEvent.setup();
    renderOnLid();

    const banner = screen.getByRole("banner");
    for (const name of [/save/i, /print/i, /finish/i])
      expect(within(banner).queryByRole("button", { name })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Print" }));
    expect(router.push).toHaveBeenCalledWith(`/design/${loadDesigns()[0].id}/print`);
  });

  it("opens on the folded shape, with the zoom and turn buttons for it, and no drag hint over it", () => {
    renderOnLid();
    expect(foldSlider()).toHaveValue("1");
    expect(screen.queryByRole("img", { name: "Drag to turn" })).not.toBeInTheDocument();
    const view = screen.getByRole("toolbar", { name: "View" });
    expect(within(view).getByRole("button", { name: "Whole shape" })).toBeInTheDocument();
    expect(within(view).queryByRole("button", { name: "Whole net" })).not.toBeInTheDocument();
  });

  it("zooms the folded shape with + and −, and back to the whole shape", async () => {
    const user = userEvent.setup();
    renderOnLid();
    const view = screen.getByRole("toolbar", { name: "View" });
    const percent = () => within(view).getByRole("status", { name: "Zoom" }).textContent;
    expect(percent()).toBe("100%");
    await user.click(within(view).getByRole("button", { name: "Zoom in" }));
    expect(percent()).toBe("140%");
    await user.click(within(view).getByRole("button", { name: "Whole shape" }));
    await vi.waitFor(() => expect(percent()).toBe("100%"));
  });

  it("lays the net flat at the flat end of the slider, with the net's own buttons", () => {
    renderOnLid();
    flatten();
    expect(within(screen.getByRole("toolbar", { name: "View" })).getByRole("button", { name: "Whole net" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Drag to turn" })).not.toBeInTheDocument();
  });

  it("picks a side clicked on the shape, leaving it folded as far as it was", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={NEW_CUBE} />);
    fireEvent.change(foldSlider(), { target: { value: "0.5" } });
    const side = shapeSide("front");
    await user.click(side);
    flatten();
    expect(veiled("Front")).toBe(false);
    fireEvent.change(foldSlider(), { target: { value: "0.5" } });
    expect(foldSlider()).toHaveValue("0.5");
  });

  it("lets the page go when the paper beside the folded shape is clicked", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={NEW_CUBE} />);
    await user.click(shapeSide("front"));
    expect(screen.queryByText("Select a page")).not.toBeInTheDocument();

    await clickElsewhere(user, shapeStage());

    expect(screen.getByText("Select a page")).toBeInTheDocument();
  });

  it("moves the folded shape up, down and sideways: two fingers on a trackpad, or a drag with Shift held", () => {
    render(<DesignZone at={NEW_CUBE} />);
    const shape = shapeStage();
    const moved = () => shape.style.transform;
    expect(moved()).toBe("translate(0px, 0px)");

    fireEvent.wheel(shape, { deltaX: 30, deltaY: 10 });
    expect(moved()).toBe("translate(-30px, -10px)");

    fireEvent.pointerDown(shape, { pointerId: 3, clientX: 100, clientY: 100, button: 0, shiftKey: true });
    fireEvent.pointerMove(shape, { pointerId: 3, clientX: 140, clientY: 160 });
    fireEvent.pointerUp(shape, { pointerId: 3, clientX: 140, clientY: 160 });
    expect(moved()).toBe("translate(10px, 50px)");
  });

  it("lays the net flat to place new text on the page", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await vi.waitFor(() => expect(foldSlider()).toHaveValue("0"));
    expect(within(surface()).getByRole("button", { name: "Text: your text" })).toBeInTheDocument();
  });
});

describe("design page: tool rows", () => {
  it("names the tool open, not the page: pages are picked on the net", () => {
    renderOnLid();
    expect(heading()).toHaveTextContent("Background");
    expect(within(tools()).queryByText("Lid")).not.toBeInTheDocument();
    expect(within(tools()).queryByRole("tab")).not.toBeInTheDocument();
  });

  it("shows the tools in the rail as icons, named by their hover tips", () => {
    renderOnLid();
    const rail = within(tools()).getByRole("navigation", { name: "Tools" });
    for (const name of ["Background", "Photo", "Text", "Stickers", "Text stickers"]) {
      const button = within(rail).getByRole("button", { name });
      expect(button).toHaveAttribute("data-tip", name);
      expect(button).toHaveTextContent("");
    }
  });

  it("picks a tool from the rail and shows its card, one at a time", async () => {
    const user = userEvent.setup();
    renderOnLid();
    expect(within(tools()).getByRole("button", { name: "Background" })).toHaveAttribute("aria-pressed", "true");
    await openTool(user, "Photo");
    expect(within(tools()).getByRole("group", { name: "Photos" })).toBeInTheDocument();
    expect(within(tools()).queryByRole("group", { name: "Colours" })).not.toBeInTheDocument();
    await user.click(within(tools()).getByRole("button", { name: "Photo" }));
    expect(within(tools()).getByRole("group", { name: "Photos" })).toBeInTheDocument();
    expect(heading()).toHaveTextContent("Photo");
  });

  it("puts the colours and the patterns of a page together under Background", () => {
    renderOnLid();
    expect(within(tools()).getByRole("group", { name: "Colours" })).toBeInTheDocument();
    expect(within(tools()).getByRole("group", { name: "Patterns" })).toBeInTheDocument();
  });

  describe("a pattern with colours of its own", () => {
    const pick = (user: User, name: string) => user.click(within(within(tools()).getByRole("group", { name: "Patterns" })).getByRole("button", { name }));
    const parts = () => within(tools()).getByRole("group", { name: "Colours in use" });
    const colours = () => within(tools()).getByRole("group", { name: "Colours" });
    const lid = () => surface().querySelector('[data-face="lid"]')!;
    const inks = () => [...new Set([...lid().querySelectorAll("[data-pattern]")].map((p) => p.getAttribute("fill")))];
    const ground = () => lid().querySelector("[data-ground]")!.getAttribute("fill");

    it("brings its page colour along, and lets it go for the next pattern's", async () => {
      const user = userEvent.setup();
      renderOnLid();
      flatten();
      await pick(user, "Zebra");
      expect(ground()).toBe("#F4B6C4");
      expect(inks()).toEqual(["#93374D"]);
      await pick(user, "Leopard");
      expect(ground()).toBe("#E6C9A5");
      // Plain only takes the pattern off.
      await pick(user, "Plain");
      expect(ground()).toBe("#E6C9A5");
    });

    it("has each of its colours changed by itself, the page's among them", async () => {
      const user = userEvent.setup();
      renderOnLid();
      flatten();
      await pick(user, "Leopard");
      expect(within(parts()).getAllByRole("button").map((b) => b.textContent)).toEqual(["Page", "Centres", "Spots"]);
      await user.click(within(parts()).getByRole("button", { name: "Spots" }));
      await user.click(within(colours()).getByRole("button", { name: "Dusk" }));
      expect(inks()).toEqual(["#B27F5B", "#6A83A3"]);
      await user.click(within(parts()).getByRole("button", { name: "Page" }));
      await user.click(within(colours()).getByRole("button", { name: "Mist" }));
      expect(ground()).toBe("#CFD9E4");
      expect(inks()).toEqual(["#B27F5B", "#6A83A3"]);
    });

    it("can be an older one too, and a plain page has only its own colour", async () => {
      const user = userEvent.setup();
      renderOnLid();
      flatten();
      await pick(user, "Plain");
      await user.click(within(colours()).getByRole("button", { name: "Paper" }));
      expect(within(tools()).queryByRole("group", { name: "Colours in use" })).not.toBeInTheDocument();
      await pick(user, "Polka dot");
      await user.click(within(parts()).getByRole("button", { name: "Pattern" }));
      await user.click(within(colours()).getByRole("button", { name: "Blush" }));
      expect(inks()).toEqual(["#F4B6C4"]);
      expect(ground()).toBe("#F4B6C4");
    });

    it("leaves the other patterns' samples as they are while its colours change", async () => {
      const user = userEvent.setup();
      renderOnLid();
      flatten();
      const sample = (name: string) => within(within(tools()).getByRole("group", { name: "Patterns" })).getByRole("button", { name }).querySelector("svg")!.innerHTML;
      const others = ["Plain", "Polka dot", "Lattice", "Zebra"];
      const before = others.map(sample);
      await pick(user, "Leopard");
      expect(others.map(sample)).toEqual(before);
      const leopard = sample("Leopard");
      await user.click(within(colours()).getByRole("button", { name: "Blush" }));
      expect(others.map(sample)).toEqual(before);
      expect(sample("Leopard")).not.toBe(leopard);
    });

    it("is offered under its new name, and no longer as Ribbon", () => {
      renderOnLid();
      const names = within(within(tools()).getByRole("group", { name: "Patterns" })).getAllByRole("button").map((b) => b.textContent);
      expect(names).toEqual(expect.arrayContaining(["Polka dot", "Cross", "Stars", "Sparkles"]));
      for (const gone of ["Dots", "Bow", "Ribbon", "Little stars"]) expect(names).not.toContain(gone);
    });

    it("has hearts in the zebra's colours and checks in the arcs'", async () => {
      const user = userEvent.setup();
      renderOnLid();
      flatten();
      const look = async (name: string) => (await pick(user, name), [ground(), ...inks()]);
      expect(await look("Hearts")).toEqual(await look("Zebra"));
      expect(await look("Checks")).toEqual(["#7C8A58", "#DCE3BC"]);
      await pick(user, "Arcs");
      expect(ground()).toBe("#7C8A58");
      expect(lid().querySelector("[data-pattern]")).toHaveAttribute("stroke", "#DCE3BC");
      await pick(user, "Checks");
      expect([...lid().querySelectorAll("[data-pattern]")].some((p) => p.hasAttribute("opacity"))).toBe(false);
    });

    it("has the other older patterns in colours of their own too", async () => {
      const user = userEvent.setup();
      renderOnLid();
      flatten();
      const look = async (name: string) => (await pick(user, name), [ground(), ...[...lid().querySelectorAll("[data-pattern]")].flatMap((p) => [p.getAttribute("fill"), p.getAttribute("stroke")])].filter((c, i, all) => c && c !== "none" && all.indexOf(c) === i));
      expect(await look("Leaves")).toEqual(["#7C8A58", "#DCE3BC"]);
      expect(await look("Polka dot")).toEqual(["#F4B6C4", "#503A36"]);
      expect(await look("Cross")).toEqual(["#93B4CF", "#843444"]);
      expect(await look("Lattice")).toEqual(["#6A83A3", "#FAF1D4"]);
      expect(await look("Awning")).toEqual(["#503A36", "#7C8A58"]);
      expect(await look("Sparkles")).toEqual(["#EFD58A", "#FFFFFF"]);
      expect(new Set(await look("Stripes"))).toEqual(new Set(["#843444", "#93B4CF", "#FBF4EE"]));
      expect(within(parts()).getAllByRole("button")).toHaveLength(3);
      expect(lid().querySelector("[data-pattern][opacity]")).toBeNull();
    });

    describe("keeps the colours picked for it", () => {
      const sample = (name: string) => within(within(tools()).getByRole("group", { name: "Patterns" })).getByRole("button", { name }).querySelector("svg")!.innerHTML;
      /** The zebra on the lid, on Mist with Graphite stripes. */
      const recolour = async (user: User) => {
        await pick(user, "Zebra");
        await user.click(within(colours()).getByRole("button", { name: "Mist" }));
        await user.click(within(parts()).getByRole("button", { name: "Stripes" }));
        await user.click(within(colours()).getByRole("button", { name: "Graphite" }));
      };
      const on = (id: string) => {
        const face = surface().querySelector(`[data-face="${id}"]`)!;
        return [face.querySelector("[data-ground]")!.getAttribute("fill"), face.querySelector("[data-pattern]")?.getAttribute("fill")];
      };

      it("in its sample and on the next page it is picked for", async () => {
        const user = userEvent.setup();
        renderOnLid();
        flatten();
        const tiger = sample("Tiger");
        await recolour(user);
        await pick(user, "Leopard");
        expect(sample("Zebra")).toContain("#3A3836");
        expect(sample("Tiger")).toBe(tiger);
        // The first click only lets the lid go.
        fireEvent.click(page("Front"));
        fireEvent.click(page("Front"));
        await pick(user, "Zebra");
        expect(on("front")).toEqual(["#CFD9E4", "#3A3836"]);
      });

      it("when the design is opened again, but not in a new one", async () => {
        const user = userEvent.setup();
        const first = renderOnLid();
        flatten();
        await recolour(user);
        await pick(user, "Plain");
        first.unmount();
        const again = renderOnLid({ id: loadDesigns()[0].id });
        flatten();
        await pick(user, "Zebra");
        expect(on("lid")).toEqual(["#CFD9E4", "#3A3836"]);
        again.unmount();
        renderOnLid();
        flatten();
        await pick(user, "Zebra");
        expect(on("lid")).toEqual(["#F4B6C4", "#93374D"]);
      });

      it("until the change is undone", async () => {
        const user = userEvent.setup();
        renderOnLid();
        flatten();
        await recolour(user);
        fireEvent.keyDown(window, { key: "z", ctrlKey: true });
        await pick(user, "Leopard");
        await pick(user, "Zebra");
        expect(on("lid")).toEqual(["#CFD9E4", "#93374D"]);
      });
    });

    it("goes to every page with its colours", async () => {
      const user = userEvent.setup();
      renderOnLid();
      flatten();
      await pick(user, "Zebra");
      await user.click(within(parts()).getByRole("button", { name: "Stripes" }));
      await user.click(within(colours()).getByRole("button", { name: "Graphite" }));
      await user.click(within(tools()).getByRole("button", { name: "Use on every page" }));
      const front = surface().querySelector('[data-face="front"]')!;
      expect(front.querySelector("[data-pattern]")).toHaveAttribute("fill", "#3A3836");
    });
  });

  it("inks the picked text in the colour chosen, or back in one that suits the page", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(within(await openList(user, "Text colour", "Text colours")).getByRole("button", { name: "Blush ink" }));
    expect(drawnText("your text")).toHaveAttribute("fill", "#F4B6C4");
    await user.click(within(await openList(user, "Text colour", "Text colours")).getByRole("button", { name: "Ink that suits the page" }));
    expect(drawnText("your text")).not.toHaveAttribute("fill", "#F4B6C4");
  });

  it("lays colours, patterns and photos out in rows down the card, with no sideways scrolling", async () => {
    const user = userEvent.setup();
    renderOnLid();
    for (const [tool, row] of [["Background", "Colours"], ["Background", "Patterns"], ["Photo", "Photos"]]) {
      await openTool(user, tool);
      expect(within(tools()).getByRole("group", { name: row })).toBeInTheDocument();
      expect(within(tools()).queryByRole("button", { name: `More ${row.toLowerCase()}` })).not.toBeInTheDocument();
    }
  });

  it("keeps the text tool to Add text alone", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await openTool(user, "Text");
    const card = tools().querySelector("fieldset")!;
    expect(within(card).getAllByRole("button").map((b) => b.textContent)).toEqual(["Add text"]);
  });

  it("mixes a colour in a popup, saves it next to the + field and paints the page with it", async () => {
    const user = userEvent.setup();
    renderOnLid();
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

  it("mixes a new text colour too, and keeps it for the page background as well", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    const inks = await openList(user, "Text colour", "Text colours");
    await user.click(within(inks).getByRole("button", { name: "Mix your own colour" }));
    const hex = within(screen.getByRole("dialog", { name: "Mix a colour" })).getByRole("textbox", { name: "Hex code" });
    await user.clear(hex);
    await user.type(hex, "#2E7D5B");
    await user.click(screen.getByRole("button", { name: "Save colour" }));

    expect(drawnText("your text")).toHaveAttribute("fill", "#2E7D5B");
    expect(JSON.parse(localStorage.getItem("foldie:colours")!)).toEqual(["#2E7D5B"]);
    await openTool(user, "Background");
    expect(within(within(tools()).getByRole("group", { name: "Colours" })).getByRole("button", { name: "#2E7D5B" })).toBeInTheDocument();
  });

  it("keeps up to 20 mixed colours: a 21st pushes the oldest out", async () => {
    const twenty = Array.from({ length: 20 }, (_, i) => `#1010${(10 + i).toString()}`);
    localStorage.setItem("foldie:colours", JSON.stringify(twenty));
    const user = userEvent.setup();
    renderOnLid();
    await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
    const hex = within(screen.getByRole("dialog", { name: "Mix a colour" })).getByRole("textbox", { name: "Hex code" });
    await user.clear(hex);
    await user.type(hex, "#2E7D5B");
    await user.click(screen.getByRole("button", { name: "Save colour" }));
    const kept = JSON.parse(localStorage.getItem("foldie:colours")!);
    expect(kept).toHaveLength(20);
    expect(kept[0]).toBe("#2E7D5B");
    expect(kept).not.toContain("#101029");
  });

  it("changes a saved colour where it is: picked, it opens again to mix it anew", async () => {
    localStorage.setItem("foldie:colours", JSON.stringify(["#2E7D5B", "#112233"]));
    const user = userEvent.setup();
    renderOnLid();
    const colours = within(tools()).getByRole("group", { name: "Colours" });
    await user.click(within(colours).getByRole("button", { name: "#112233" }));
    await user.click(within(colours).getByRole("button", { name: "Change #112233" }));
    const popup = screen.getByRole("dialog", { name: "Change a colour" });
    const hex = within(popup).getByRole("textbox", { name: "Hex code" });
    expect(hex).toHaveValue("#112233");
    await user.clear(hex);
    await user.type(hex, "#C0FFEE");
    await user.click(within(popup).getByRole("button", { name: "Save colour" }));
    expect(JSON.parse(localStorage.getItem("foldie:colours")!)).toEqual(["#2E7D5B", "#C0FFEE"]);
    expect(within(colours).getByRole("button", { name: "#C0FFEE" })).toHaveAttribute("aria-pressed", "true");
  });

  it("deletes a saved colour; the palette's own colours cannot be", async () => {
    localStorage.setItem("foldie:colours", JSON.stringify(["#2E7D5B", "#112233"]));
    const user = userEvent.setup();
    renderOnLid();
    const colours = within(tools()).getByRole("group", { name: "Colours" });
    await user.click(within(colours).getByRole("button", { name: "#2E7D5B" }));
    await user.click(within(colours).getByRole("button", { name: "Change #2E7D5B" }));
    await user.click(within(screen.getByRole("dialog", { name: "Change a colour" })).getByRole("button", { name: "Delete colour" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("foldie:colours")!)).toEqual(["#112233"]);
    expect(within(colours).queryByRole("button", { name: "#2E7D5B" })).not.toBeInTheDocument();
    await user.click(within(colours).getByRole("button", { name: "Blush" }));
    expect(within(colours).queryByRole("button", { name: "Change Blush" })).not.toBeInTheDocument();
  });

  it("closes the colour popup with the × at its top right, without saving, and has no Cancel", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
    const popup = screen.getByRole("dialog", { name: "Mix a colour" });
    expect(within(popup).queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    await user.click(within(popup).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(localStorage.getItem("foldie:colours")).toBeNull();
  });

  it("picks a colour from the screen with the pipette where the browser has one", async () => {
    const open = vi.fn().mockResolvedValue({ sRGBHex: "#2e7d5b" });
    vi.stubGlobal("EyeDropper", class { open = open; });
    try {
      const user = userEvent.setup();
      renderOnLid();
      await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
      const popup = screen.getByRole("dialog", { name: "Mix a colour" });
      await user.click(within(popup).getByRole("button", { name: "Pick a colour" }));
      expect(open).toHaveBeenCalled();
      expect(within(popup).getByRole("textbox", { name: "Hex code" })).toHaveValue("#2E7D5B");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("picks a colour off the design with the pipette where the browser has none, and stays open", async () => {
    const user = userEvent.setup();
    renderOnLid(kept({ front: { fill: "#2E7D5B", pattern: "none", elements: [] } }));
    const lid = heading().textContent;
    await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
    const popup = screen.getByRole("dialog", { name: "Mix a colour" });
    const pipette = within(popup).getByRole("button", { name: "Pick a colour" });
    await user.click(pipette);
    expect(pipette).toHaveAttribute("aria-pressed", "true");

    await user.click(page("Front").querySelector('polygon[fill="#2E7D5B"]')!);

    expect(screen.getByRole("dialog", { name: "Mix a colour" })).toBe(popup);
    expect(within(popup).getByRole("textbox", { name: "Hex code" })).toHaveValue("#2E7D5B");
    expect(pipette).toHaveAttribute("aria-pressed", "false");
    expect(heading().textContent).toBe(lid);
  });

  it("puts the pipette away on Escape, keeping the popup open", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
    const popup = screen.getByRole("dialog", { name: "Mix a colour" });
    const pipette = within(popup).getByRole("button", { name: "Pick a colour" });
    await user.click(pipette);
    await user.keyboard("{Escape}");
    expect(pipette).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("dialog", { name: "Mix a colour" })).toBe(popup);
  });

  it("closes the colour popup on Escape without saving", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(localStorage.getItem("foldie:colours")).toBeNull();
  });

  describe("a colour being mixed shows in the design at once", () => {
    const mixer = () => screen.getByRole("dialog", { name: /a colour$/ });
    /** Mix `to` in the open popup, without saving it. */
    const mixTo = (to: string) => fireEvent.change(within(mixer()).getByRole("textbox", { name: "Hex code" }), { target: { value: to } });
    const onLid = (fill: string) => page("Lid").querySelector(`polygon[fill="${fill}"]`);
    const onShape = (fill: string) => document.querySelector(`[data-side="lid"] [fill="${fill}"]`);

    it("on the page, flat and folded, until × takes it back", async () => {
      const user = userEvent.setup();
      renderOnLid();
      await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
      mixTo("#2E7D5B");
      expect(onLid("#2E7D5B")).toBeInTheDocument();
      expect(onShape("#2E7D5B")).toBeInTheDocument();

      await user.click(within(mixer()).getByRole("button", { name: "Close" }));
      expect(onLid("#2E7D5B")).not.toBeInTheDocument();
      expect(onShape("#2E7D5B")).not.toBeInTheDocument();
      expect(loadDesigns()).toEqual([]);
    });

    it("in one of a pattern's colours and its bubble, and × leaves all of them as they were", async () => {
      const user = userEvent.setup();
      renderOnLid();
      await user.click(within(tools()).getByRole("button", { name: "Leopard" }));
      const spots = within(tools()).getByRole("button", { name: "Spots" });
      await user.click(spots);
      const inks = () => [...new Set([...page("Lid").querySelectorAll("[data-pattern]")].map((p) => p.getAttribute("fill")))];
      const before = inks();
      const bubble = () => spots.querySelector("span")!.style.background;
      const bubbleBefore = bubble();
      await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
      mixTo("#2E7D5B");
      expect(inks()).toEqual([before[0], "#2E7D5B"]);
      expect(bubble()).toBe("rgb(46, 125, 91)");

      await user.click(within(mixer()).getByRole("button", { name: "Close" }));
      expect(inks()).toEqual(before);
      expect(bubble()).toBe(bubbleBefore);
    });

    it("on its pattern's tile, which remembers the colour only once it is saved", async () => {
      const user = userEvent.setup();
      renderOnLid();
      const tile = (name: string) => within(within(tools()).getByRole("group", { name: "Patterns" })).getByRole("button", { name });
      const tried = () => tile("Leopard").querySelector('[data-pattern][fill="#2E7D5B"]');
      const mixSpots = async () => {
        await user.click(within(tools()).getByRole("button", { name: "Spots" }));
        await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
        mixTo("#2E7D5B");
      };
      await user.click(tile("Leopard"));
      await mixSpots();
      expect(tried()).toBeInTheDocument();
      await user.click(within(mixer()).getByRole("button", { name: "Close" }));
      await user.click(tile("Zebra"));
      expect(tried()).not.toBeInTheDocument();
      expect(JSON.stringify(localStorage)).not.toContain("2E7D5B");

      await user.click(tile("Leopard"));
      await mixSpots();
      await user.click(within(mixer()).getByRole("button", { name: "Save colour" }));
      await user.click(tile("Zebra"));
      expect(tried()).toBeInTheDocument();
    });

    it("on the saved colour's own swatch, and Escape takes it back", async () => {
      localStorage.setItem("foldie:colours", JSON.stringify(["#112233"]));
      const user = userEvent.setup();
      renderOnLid();
      const swatch = () => within(tools()).getByRole("button", { name: "#112233" });
      await user.click(swatch());
      await user.click(within(tools()).getByRole("button", { name: "Change #112233" }));
      mixTo("#2E7D5B");
      expect(onLid("#2E7D5B")).toBeInTheDocument();
      expect(swatch().style.background).toBe("rgb(46, 125, 91)");

      await user.keyboard("{Escape}");
      expect(onLid("#112233")).toBeInTheDocument();
      expect(swatch().style.background).toBe("rgb(17, 34, 51)");
    });

    it("once saved, is one step to undo", async () => {
      const user = userEvent.setup();
      renderOnLid();
      await user.click(within(tools()).getByRole("button", { name: "Blush" }));
      const blush = page("Lid").querySelector("[data-ground]")!.getAttribute("fill")!;
      await user.click(within(tools()).getByRole("button", { name: "Mix your own colour" }));
      mixTo("#C0FFEE");
      mixTo("#2E7D5B");
      await user.click(within(mixer()).getByRole("button", { name: "Save colour" }));
      expect(onLid("#2E7D5B")).toBeInTheDocument();
      await user.keyboard("{Control>}z{/Control}");
      expect(onLid(blush)).toBeInTheDocument();
    });

    it("on the picked text and the bar's bubble, and dragging the text off does not keep it", async () => {
      const user = userEvent.setup();
      renderOnLid();
      await addText(user);
      const inks = await openList(user, "Text colour", "Text colours");
      const before = drawnText("your text").getAttribute("fill");
      await user.click(within(inks).getByRole("button", { name: "Mix your own colour" }));
      mixTo("#2E7D5B");
      expect(drawnText("your text")).toHaveAttribute("fill", "#2E7D5B");
      expect(within(textBar()).getByRole("button", { name: "Text colour" }).querySelector("span")!.style.background).toBe("rgb(46, 125, 91)");

      drag(within(surface()).getByRole("button", { name: "Text: your text" }), [0, 0], [10, 10]);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(drawnText("your text")).toHaveAttribute("fill", before);
      expect(JSON.stringify(localStorage)).not.toContain("2E7D5B");
    });

    it("on a text while it is being written, and writing on does not keep it", async () => {
      const user = userEvent.setup();
      renderOnLid();
      await addText(user);
      const before = drawnText("your text").getAttribute("fill");
      await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
      const field = () => screen.getByRole("textbox", { name: "Edit text" });
      const inks = await openList(user, "Text colour", "Text colours");
      await user.click(within(inks).getByRole("button", { name: "Mix your own colour" }));
      mixTo("#2E7D5B");
      expect(field().style.color).toBe("rgb(46, 125, 91)");
      fireEvent.change(field(), { target: { value: "for you" } });
      expect(JSON.stringify(localStorage)).not.toContain("2E7D5B");
      await user.click(within(mixer()).getByRole("button", { name: "Close" }));
      expect(drawnText("for you")).toHaveAttribute("fill", before);
    });
  });

  it("starts the photo row with the Add photo card, then shows photos as cards to put on a page", async () => {
    const user = userEvent.setup();
    renderOnLid(kept({ front: { fill: "#FFFFFF", pattern: "none", image: "data:image/png;base64,AAAA", elements: [] } }));
    await openTool(user, "Photo");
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

  it("copies the picked photo from the bar, pastes it onto another page, and bins it there", async () => {
    const user = userEvent.setup();
    renderOnLid(kept({ front: { fill: "#FFFFFF", pattern: "none", image: "data:image/png;base64,AAAA", elements: [] } }));
    await openTool(user, "Photo");
    const card = () => within(within(tools()).getByRole("group", { name: "Photos" })).getByRole("button", { name: "Photo 1" });
    await user.click(card());
    const bar = () => screen.getByRole("toolbar", { name: "Photo" });
    expect(within(bar()).queryByRole("button", { name: "Paste" })).not.toBeInTheDocument();
    await user.click(within(bar()).getByRole("button", { name: "Copy" }));

    await pickAnother(user, "Base");
    await user.click(within(screen.getByRole("toolbar", { name: "Page" })).getByRole("button", { name: "Paste" }));
    expect(card()).toHaveAttribute("aria-pressed", "true");

    await user.click(within(bar()).getByRole("button", { name: "Delete" }));
    expect(card()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("toolbar", { name: "Photo" })).not.toBeInTheDocument();
  });

  it("puts a photo on a page whole, and shows one that covers its page whole once made smaller", async () => {
    const user = userEvent.setup();
    const image = "data:image/png;base64,WIDE";
    notePhotoShape(image, 2);
    // The cube's pages are 50 mm square: from before, the picture covers the lid, its left and right cut off.
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", image, elements: [] } }));
    const box = () => within(surface()).getByRole("button", { name: "Photo" });
    const size = () => ["width", "height"].map((k) => Number(box().querySelector("rect")!.getAttribute(k)));
    expect(size()).toEqual([100, 50]);
    fireEvent.pointerDown(box(), { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
    await user.keyboard("{ArrowLeft}");
    expect(size()).toEqual([100, 50]);

    await openTool(user, "Photo");
    const card = () => within(tools()).getByRole("button", { name: "Photo 1" });
    await pickAnother(user, "Base");
    await user.click(card());
    expect(size()).toEqual([50, 25]);
  });

  it("has the picked photo's handles over what lies on the photo, the photo itself under it", () => {
    const heart = { id: "h", kind: "sticker", sticker: "heart", x: 0, y: 10, w: 20, h: 20, rotate: 0 };
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", image: "data:image/png;base64,AAAA", photo: { x: 0, y: 0, scale: 0.5, rotate: 0 }, elements: [heart] } }));
    const on = (name: string) => within(surface()).getByRole("button", { name });
    fireEvent.pointerDown(on("Photo"), { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
    const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(on("Photo"), on("Sticker: Heart"))).toBe(true);
    for (const handle of ["Height of photo", "Width of photo", "Resize photo", "Turn photo"]) expect(before(on("Sticker: Heart"), on(handle))).toBe(true);
  });

  it("makes the picked photo wider or taller alone from its sides, undone in one step", async () => {
    const user = userEvent.setup();
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", image: "data:image/png;base64,AAAA", photo: { x: 0, y: 0, scale: 0.5, rotate: 0 }, elements: [] } }));
    fireEvent.pointerDown(within(surface()).getByRole("button", { name: "Photo" }), { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
    const size = () => {
      const image = surface().querySelector("[data-face] image")!;
      return [Number(image.getAttribute("width")), Number(image.getAttribute("height"))];
    };
    const [w, h] = size();
    // From before photos had their own shape: cut to the page's.
    const fit = () => surface().querySelector("[data-face] image")!.getAttribute("preserveAspectRatio");
    expect(fit()).toBe("xMidYMid slice");

    drag(within(surface()).getByRole("button", { name: "Width of photo" }), [w / 2, 0], [w, 0]);
    expect(size()[0]).toBeGreaterThan(w);
    expect(size()[1]).toBe(h);
    // The whole picture is stretched with its box, not cut to it.
    expect(fit()).toBe("none");
    const wide = size()[0];
    drag(within(surface()).getByRole("button", { name: "Height of photo" }), [0, h / 2], [0, h]);
    expect(size()[0]).toBe(wide);
    expect(size()[1]).toBeGreaterThan(h);

    await user.keyboard("{Control>}z{/Control}");
    expect(size()).toEqual([wide, h]);
  });

  describe("cropping the picked photo", () => {
    // 50 mm square pages: the photo lies 40 × 40 in the middle of the lid.
    const photo = { x: 0, y: 0, scale: 0.8, rotate: 0, wide: 1, tall: 1 };
    const image = "data:image/png;base64,CROP";
    const on = (name: string) => within(surface()).queryByRole("button", { name });
    const bar = () => screen.getByRole("toolbar", { name: "Photo" });
    const crop = () => within(bar()).getByRole("button", { name: "Crop" });
    const cropping = () => crop().getAttribute("aria-pressed") === "true";
    /** Width and height of the photo's frame while it is not being cropped. */
    const size = () => ["width", "height"].map((k) => Number(on("Photo")!.querySelector("rect")!.getAttribute(k)));
    /** A whole click: down, up and click, as a mouse makes it. */
    const press = (at: Element) => {
      fireEvent.pointerDown(at, { pointerId: 1, button: 0 });
      fireEvent.pointerUp(at, { pointerId: 1 });
      fireEvent.click(at);
    };
    const start = async (elements: unknown[] = []) => {
      const user = userEvent.setup();
      renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", image, photo, elements } }));
      fireEvent.pointerDown(on("Photo")!, { pointerId: 1, button: 0 });
      fireEvent.pointerUp(surface(), { pointerId: 1 });
      await user.click(crop());
      return user;
    };

    it("opens a frame on the photo from the bar, and cuts it to the frame once the bar is clicked again", async () => {
      const user = await start();
      expect(cropping()).toBe(true);
      expect(on("Resize photo")).not.toBeInTheDocument();
      drag(on("Crop right")!, [20, 0], [10, 0]);
      drag(on("Crop top left")!, [-20, -20], [-10, -5]);
      // The whole picture stays there to see, where it was, while the frame is on.
      const whole = surface().querySelector("[data-crop] image")!;
      expect(["x", "y", "width", "height"].map((k) => Number(whole.getAttribute(k)))).toEqual([-20, -20, 40, 40]);

      await user.click(crop());
      expect(cropping()).toBe(false);
      expect(size().map((n) => Math.round(n * 1e6) / 1e6)).toEqual([20, 25]);
      expect(on("Resize photo")).toBeInTheDocument();
    });

    it("ends on a click out of the frame, keeping the photo picked", async () => {
      await start();
      drag(on("Crop right")!, [20, 0], [10, 0]);
      press(page("Lid"));
      expect(cropping()).toBe(false);
      expect(size()).toEqual([30, 40]);
    });

    it("ends on a click on another page too, without going there", async () => {
      await start();
      press(page("Base"));
      expect(cropping()).toBe(false);
      expect(heading()).toHaveTextContent("Photo");
    });

    it("ends with any other button of the bar, and with Escape", async () => {
      const user = await start();
      await user.click(within(bar()).getByRole("button", { name: "Mirror horizontally" }));
      expect(cropping()).toBe(false);
      await user.click(crop());
      await user.keyboard("{Escape}");
      expect(cropping()).toBe(false);
    });

    it("shows another part of the photo when the frame is dragged, and takes each change back with undo", async () => {
      const user = await start();
      drag(on("Crop right")!, [20, 0], [0, 0]);
      drag(on("Crop frame")!, [-10, 0], [0, 0]);
      expect(Number(surface().querySelector("[data-face] svg image")!.getAttribute("x"))).toBeCloseTo(-20);
      await user.keyboard("{Control>}z{/Control}{Control>}z{/Control}");
      expect(cropping()).toBe(true);
      await user.click(crop());
      expect(size()).toEqual([40, 40]);
    });

    it("leaves what lies on the photo alone meanwhile", async () => {
      await start([{ id: "h", kind: "sticker", sticker: "heart", x: 0, y: 10, w: 20, h: 20, rotate: 0 }]);
      expect(on("Sticker: Heart")).not.toBeInTheDocument();
    });

    it("gives a photo from before, cut to its page, the rest of its picture back to crop", async () => {
      const user = userEvent.setup();
      notePhotoShape("data:image/png;base64,OLD", 2);
      renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", image: "data:image/png;base64,OLD", photo: { x: 0, y: 0, scale: 0.8, rotate: 0 }, elements: [] } }));
      fireEvent.pointerDown(on("Photo")!, { pointerId: 1, button: 0 });
      fireEvent.pointerUp(surface(), { pointerId: 1 });
      await user.click(crop());
      expect(Number(surface().querySelector("[data-crop] image")!.getAttribute("width"))).toBe(80);
    });
  });

  describe("on layers with the rest of the page", () => {
    const image = "data:image/png;base64,AAAA";
    const heart = { id: "s", kind: "shape", shape: "heart", x: 0, y: 0, w: 20, h: 20, rotate: 0, filled: true };
    const lid = (elements: unknown[], more = {}) => kept({ lid: { fill: "#FFFFFF", pattern: "none", image, elements, ...more } });
    const pick = (name: string) => {
      fireEvent.pointerDown(within(surface()).getByRole("button", { name }), { pointerId: 1, button: 0 });
      fireEvent.pointerUp(surface(), { pointerId: 1 });
    };
    const order = () => [...surface().querySelectorAll("[data-face] :is(image, path[data-shape])")].map((e) => e.getAttribute("data-shape") ?? "photo");
    /** What can be pressed on the page, bottom up: the topmost gets the press. */
    const boxes = () => within(surface()).getAllByRole("button").map((b) => b.getAttribute("aria-label")).filter((n) => n === "Photo" || n === "Shape: Heart");
    const button = (bar: string, name: string) => within(screen.getByRole("toolbar", { name: bar })).getByRole("button", { name });

    it("brings the photo forward over what lies on it, and sends it back", async () => {
      const user = userEvent.setup();
      renderOnLid(lid([heart]));
      pick("Photo");
      expect(order()).toEqual(["photo", "heart"]);
      expect(button("Photo", "Send backward")).toBeDisabled();
      await user.click(button("Photo", "Bring forward"));
      expect(order()).toEqual(["heart", "photo"]);
      expect(boxes()).toEqual(["Shape: Heart", "Photo"]);
      expect(button("Photo", "Bring forward")).toBeDisabled();
      await user.click(button("Photo", "Send backward"));
      expect(order()).toEqual(["photo", "heart"]);
    });

    it("sends the only other thing on the page behind the photo, and takes that back with undo", async () => {
      const user = userEvent.setup();
      renderOnLid(lid([heart]));
      pick("Shape: Heart");
      await user.click(button("Shape", "Send backward"));
      expect(order()).toEqual(["heart", "photo"]);
      expect(button("Shape", "Send backward")).toBeDisabled();
      fireEvent.keyDown(window, { key: "z", ctrlKey: true });
      expect(order()).toEqual(["photo", "heart"]);
    });

    it("offers no layers for a photo alone on its page", () => {
      renderOnLid(lid([]));
      pick("Photo");
      expect(screen.queryByRole("button", { name: "Bring forward" })).toBeNull();
    });

    it.each(["Delete key", "bar", "card"])("puts the next photo at the bottom again once one in front was taken off (%s)", async (how) => {
      const user = userEvent.setup();
      renderOnLid(lid([{ ...heart, under: true }]));
      await openTool(user, "Photo");
      const card = () => within(within(tools()).getByRole("group", { name: "Photos" })).getByRole("button", { name: "Photo 1" });
      pick("Photo");
      await user.click(button("Photo", "Copy"));
      if (how === "Delete key") fireEvent.keyDown(window, { key: "Delete" });
      else await user.click(how === "bar" ? button("Photo", "Delete") : card());
      expect(order()).toEqual(["heart"]);
      await user.click(screen.getByRole("button", { name: "Paste" }));
      expect(order()).toEqual(["photo", "heart"]);
    });
  });

  it("mirrors the picked photo from the bar, and back to how it came", async () => {
    const user = userEvent.setup();
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", image: "data:image/png;base64,AAAA", photo: { x: 4, y: 2, scale: 0.5, rotate: 20 }, elements: [] } }));
    fireEvent.pointerDown(within(surface()).getByRole("button", { name: "Photo" }), { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
    const drawn = () => surface().querySelector("[data-face] image")!.getAttribute("transform");
    const press = (name: string) => user.click(within(screen.getByRole("toolbar", { name: "Photo" })).getByRole("button", { name }));
    expect(drawn()).toBe("translate(4 2) rotate(20)");

    await press("Mirror horizontally");
    expect(drawn()).toBe("translate(4 2) rotate(-20) scale(-1 1)");
    await press("Mirror vertically");
    expect(drawn()).toBe("translate(4 2) rotate(20) scale(-1 -1)");

    await press("Mirror horizontally");
    await press("Mirror vertically");
    expect(drawn()).toBe("translate(4 2) rotate(20)");
  });

  it("offers no mirror for a text or an empty page, and takes a mirrored sticker back with undo", async () => {
    const user = userEvent.setup();
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", elements: [{ id: "s", kind: "sticker", sticker: "leaf", x: 0, y: 0, w: 32, h: 32, rotate: 0 }] } }));
    fireEvent.pointerDown(within(surface()).getByRole("button", { name: "Sticker: Leaf" }), { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
    const drawn = () => surface().querySelector('[data-face] [data-sticker="leaf"] path')!.getAttribute("d");
    const before = drawn();
    await user.click(screen.getByRole("button", { name: "Mirror vertically" }));
    expect(drawn()).not.toBe(before);
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(drawn()).toBe(before);

    await addText(user);
    expect(screen.queryByRole("button", { name: /^Mirror/ })).toBeNull();
  });
});

describe("design page: the text bar", () => {
  it("floats over the stage only while a text is picked, and goes on Escape", async () => {
    const user = userEvent.setup();
    renderOnLid();
    expect(screen.queryByRole("toolbar", { name: "Text" })).not.toBeInTheDocument();

    await addText(user);
    expect(textBar()).toBeInTheDocument();
    expect(tools()).not.toContainElement(textBar());

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("toolbar", { name: "Text" })).not.toBeInTheDocument();
    expect(within(surface()).getByRole("button", { name: "Text: your text" })).toBeInTheDocument();
  });

  it("goes when the paper around the net is clicked", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(surface());
    expect(screen.queryByRole("toolbar", { name: "Text" })).not.toBeInTheDocument();
  });

  it("sets the text bold, italic and underlined, and back", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    for (const [name, attr, value] of [
      ["Bold", "font-weight", "700"],
      ["Italic", "font-style", "italic"],
      ["Underline", "text-decoration", "underline"],
    ]) {
      const button = within(textBar()).getByRole("button", { name });
      await user.click(button);
      expect(button).toHaveAttribute("aria-pressed", "true");
      expect(drawnText("your text")).toHaveAttribute(attr, value);
      await user.click(button);
      expect(drawnText("your text")).not.toHaveAttribute(attr);
    }
  });

  it("sets bold, italic and underline with Ctrl + B, I and U, also while writing", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.keyboard("{Control>}b{/Control}");
    expect(drawnText("your text")).toHaveAttribute("font-weight", "700");

    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    await user.keyboard("{Control>}i{/Control}");
    expect(screen.getByRole("textbox", { name: "Edit text" })).toHaveStyle({ fontStyle: "italic" });
  });

  it("aligns the lines left, right and back to the middle with one button", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    const align = () => within(textBar()).getByRole("button", { name: /^Align/ });
    expect(align()).toHaveAccessibleName("Align: Centre");
    expect(drawnText("your text")).toHaveAttribute("text-anchor", "middle");

    await user.click(align());
    expect(align()).toHaveAccessibleName("Align: Right");
    expect(drawnText("your text")).toHaveAttribute("text-anchor", "end");
    await user.click(align());
    expect(drawnText("your text")).toHaveAttribute("text-anchor", "start");
    await user.click(align());
    expect(drawnText("your text")).toHaveAttribute("text-anchor", "middle");
  });

  it("starts new text in the look picked last", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(within(textBar()).getByRole("button", { name: "Bold" }));
    await addText(user);
    for (const t of within(surface()).getAllByText("your text", { selector: "tspan" }))
      expect(t.closest("text")).toHaveAttribute("font-weight", "700");
  });

  it("copies the picked text from the bar and pastes it onto another page with the bar there", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    expect(within(textBar()).queryByRole("button", { name: "Paste" })).not.toBeInTheDocument();
    await user.click(within(textBar()).getByRole("button", { name: "Copy" }));
    expect(within(textBar()).getByRole("button", { name: "Paste" })).toBeInTheDocument();

    await pickAnother(user, "Front");
    const bar = screen.getByRole("toolbar", { name: "Page" });
    expect(within(bar).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Paste"]);
    await user.click(within(bar).getByRole("button", { name: "Paste" }));

    expect(within(surface()).getAllByText("your text", { selector: "tspan" })).toHaveLength(2);
    expect(within(surface()).getByRole("button", { name: "Text: your text" })).toHaveAttribute("aria-pressed", "true");
  });

  it("duplicates the picked text beside itself, and deletes it", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(within(textBar()).getByRole("button", { name: "Duplicate" }));
    const boxes = within(surface()).getAllByRole("button", { name: "Text: your text" });
    expect(boxes).toHaveLength(2);
    expect(boxes[1]).toHaveAttribute("aria-pressed", "true");

    await user.click(within(textBar()).getByRole("button", { name: "Delete" }));
    expect(within(surface()).getAllByRole("button", { name: "Text: your text" })).toHaveLength(1);
    expect(screen.queryByRole("toolbar", { name: "Text" })).not.toBeInTheDocument();
  });

  it("deletes the picked text with the Delete key, but not while it is being written", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    await user.keyboard("{Delete}");
    expect(within(surface()).getByRole("button", { name: /^Text:/ })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    await user.keyboard("{Delete}");
    expect(within(surface()).queryByRole("button", { name: /^Text:/ })).not.toBeInTheDocument();
  });

  it("keeps the text being written in its field while the bar is used", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    await user.click(within(textBar()).getByRole("button", { name: "Underline" }));
    expect(screen.getByRole("textbox", { name: "Edit text" })).toHaveFocus();
  });
});

describe("design page: moving with the arrow keys", () => {
  const box = (name: string | RegExp) => within(surface()).getByRole("button", { name });
  /** Where the box called `name` is on its page, in mm. */
  const at = (name: string | RegExp) => box(name).getAttribute("transform")!.match(/-?[\d.]+/g)!.slice(0, 2).map(Number);

  it("moves the picked text half a mm with each arrow, 5 mm with Shift", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowDown}");
    expect(at("Text: your text")).toEqual([1, 0.5]);
    await user.keyboard("{ArrowLeft}{ArrowUp}");
    expect(at("Text: your text")).toEqual([0.5, 0]);
    await user.keyboard("{Shift>}{ArrowRight}{ArrowUp}{/Shift}");
    expect(at("Text: your text")).toEqual([5.5, -5]);
  });

  it("moves the picked photo", async () => {
    const user = userEvent.setup();
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", image: "data:image/png;base64,AAAA", photo: { x: 4, y: 2, scale: 0.5, rotate: 20 }, elements: [] } }));
    fireEvent.pointerDown(box("Photo"), { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });

    await user.keyboard("{ArrowLeft}{ArrowDown}");
    expect(at("Photo")).toEqual([3.5, 2.5]);
  });

  it("goes the way the arrow points on screen with the net turned", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(screen.getByRole("button", { name: "Turn" }));
    expect(turn()).toBe(90);
    const before = onScreen(at("Text: your text") as [number, number]);

    await user.keyboard("{ArrowRight}");
    const after = onScreen(at("Text: your text") as [number, number]);
    expect(after[0]).toBeGreaterThan(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it("undoes a key held down in one go, and presses one by one", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    await user.keyboard("{ArrowRight}{ArrowDown>4/}");
    expect(at("Text: your text")).toEqual([0.5, 2]);
    await user.keyboard("{Control>}z{/Control}");
    expect(at("Text: your text")).toEqual([0.5, 0]);
    await user.keyboard("{Control>}z{/Control}");
    expect(at("Text: your text")).toEqual([0, 0]);
  });

  it("leaves the arrows to a text being written and to the question whether to start over", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.dblClick(box("Text: your text"));
    await user.keyboard("{ArrowLeft}{Escape}");
    expect(at("Text: your text")).toEqual([0, 0]);

    await user.click(screen.getByRole("button", { name: "Start over" }));
    await user.keyboard("{ArrowLeft}{Escape}");
    expect(at("Text: your text")).toEqual([0, 0]);
  });
});

describe("design page: starting over", () => {
  const startOver = () => screen.getByRole("button", { name: "Start over" });
  const dialog = () => screen.getByRole("alertdialog", { name: "Start over?" });

  it("sits with Save and Print in one card, away from the tools", () => {
    renderOnLid();
    expect(startOver().parentElement?.parentElement ?? null).toContainElement(screen.getByRole("button", { name: "Print" }));
    expect(startOver().parentElement?.parentElement ?? null).toContainElement(screen.getByRole("button", { name: "Save" }));
    expect(tools()).not.toContainElement(startOver());
  });

  it("asks first, and keeps the design when told to, with focus back on the button", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);

    await user.click(startOver());
    expect(within(dialog()).getByRole("button", { name: "Keep my design" })).toHaveFocus();
    await user.click(within(dialog()).getByRole("button", { name: "Keep my design" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(startOver()).toHaveFocus();
    expect(within(surface()).getByRole("button", { name: "Text: your text" })).toBeInTheDocument();
  });

  it("keeps the design on Escape", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(startOver());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(within(surface()).getByRole("button", { name: "Text: your text" })).toBeInTheDocument();
  });

  it("turns every page blank, plain white paper as the Paper colour, once it is confirmed", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(startOver());
    await user.click(within(dialog()).getByRole("button", { name: "Start over" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(within(surface()).queryByRole("button", { name: "Text: your text" })).not.toBeInTheDocument();
    await openTool(user, "Background");
    expect(within(within(tools()).getByRole("group", { name: "Colours" })).getByRole("button", { name: "Paper" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("design page: undo", () => {
  const texts = () => within(surface()).queryAllByRole("button", { name: /^Text:/ });
  const startOver = () => screen.getByRole("button", { name: "Start over" });
  const dialog = () => screen.getByRole("alertdialog", { name: "Start over?" });

  it("undoes the last change with Ctrl + Z, and the ones before with more", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await addText(user);
    expect(texts()).toHaveLength(2);

    await user.keyboard("{Control>}z{/Control}");
    expect(texts()).toHaveLength(1);
    await user.keyboard("{Control>}z{/Control}");
    expect(texts()).toHaveLength(0);
    // Nothing left to undo: the keys do nothing.
    await user.keyboard("{Control>}z{/Control}");
    expect(texts()).toHaveLength(0);
  });

  it("brings an undone change back with Ctrl + Shift + Z or Ctrl + Y", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await addText(user);
    await user.keyboard("{Control>}z{/Control}{Control>}z{/Control}");

    await user.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    expect(texts()).toHaveLength(1);
    await user.keyboard("{Control>}y{/Control}");
    expect(texts()).toHaveLength(2);
  });

  it("undoes a text written letter by letter in one go", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.dblClick(within(surface()).getByRole("button", { name: "Text: your text" }));
    await user.type(screen.getByRole("textbox", { name: "Edit text" }), " here{Escape}", { skipClick: true, initialSelectionStart: 9 });
    expect(within(surface()).getByRole("button", { name: "Text: your text here" })).toBeInTheDocument();

    await user.keyboard("{Control>}z{/Control}");
    expect(within(surface()).getByRole("button", { name: "Text: your text" })).toBeInTheDocument();
  });

  it("undoes starting over", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(startOver());
    await user.click(within(dialog()).getByRole("button", { name: "Start over" }));
    expect(texts()).toHaveLength(0);

    await user.keyboard("{Control>}z{/Control}");
    expect(texts()).toHaveLength(1);
  });

  it("lets the undone text go when it was picked", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    expect(textBar()).toBeInTheDocument();

    await user.keyboard("{Control>}z{/Control}");
    expect(screen.queryByRole("toolbar", { name: "Text" })).not.toBeInTheDocument();
  });
});

describe("design page: dropping photos", () => {
  const files = (...names: string[]) => ({ dataTransfer: { types: ["Files"], files: names.map((n) => new File(["x"], n, { type: "image/png" })) } });
  const photoCards = () => within(within(tools()).getByRole("group", { name: "Photos" })).getAllByRole("button").slice(1);

  it("keeps photos dropped on the tool card to pick, newest first, without putting them on a page", async () => {
    renderOnLid();
    fireEvent.drop(tools(), files("a", "b"));
    await screen.findByRole("button", { name: "Photo 2" });
    expect(heading()).toHaveTextContent("Photo");
    expect(photoCards().map((c) => c.querySelector("img")!.getAttribute("src"))).toEqual(["data:image/png;base64,a", "data:image/png;base64,b"]);
    expect(photoCards().every((c) => c.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("puts a photo dropped on a page onto that page, picked", async () => {
    render(<DesignZone at={NEW_CUBE} />);
    fireEvent.drop(page("Front"), files("a"));
    const bar = await screen.findByRole("toolbar", { name: "Photo" });
    expect(bar).toBeInTheDocument();
    expect(page("Front").querySelector('image[href="data:image/png;base64,a"]')).toBeInTheDocument();
    expect(photoCards()[0]).toHaveAttribute("aria-pressed", "true");
  });

  it("puts a photo card dragged from the tool card onto the page it is dropped on", async () => {
    renderOnLid();
    fireEvent.drop(tools(), files("a"));
    const card = await screen.findByRole("button", { name: "Photo 1" });
    fireEvent.dragStart(card, { dataTransfer: { types: [], setData() {}, effectAllowed: "" } });
    fireEvent.drop(page("Back"), { dataTransfer: { types: [], files: [] } });
    expect(page("Back").querySelector('image[href="data:image/png;base64,a"]')).toBeInTheDocument();
    expect(page("Lid").querySelector("image")).not.toBeInTheDocument();
  });

  it("puts a photo on a turned page the right way up as it is turned, from its card and dropped on it", async () => {
    renderOnLid();
    flatten();
    fireEvent.click(screen.getByRole("button", { name: "Turn" }));
    fireEvent.drop(tools(), files("a"));
    fireEvent.click(await screen.findByRole("button", { name: "Photo 1" }));
    const turned = () => page("Lid").querySelector("image")?.getAttribute("transform");
    expect(turned()).toContain("rotate(-90)");
    fireEvent.click(photoCards()[0]);
    expect(turned()).toBeUndefined();
    fireEvent.drop(page("Lid"), files("b"));
    await waitFor(() => expect(turned()).toContain("rotate(-90)"));
  });

  it("leaves the pages be when a photo is dropped on the paper around them", async () => {
    renderOnLid();
    fireEvent.drop(surface(), files("a"));
    await openTool(userEvent.setup(), "Photo");
    await screen.findByRole("button", { name: "Photo 1" });
    expect(document.querySelector('[data-face] image')).not.toBeInTheDocument();
  });
});

describe("design page: pasting pictures copied elsewhere", () => {
  const LINK = "https://i.example.com/cat.jpg";
  /** Ctrl + V with what the browser puts on the clipboard: a picture as a file, and what is written beside it. */
  const paste = (names: string[], data: Record<string, string> = {}) =>
    fireEvent.paste(document.activeElement ?? document.body, {
      clipboardData: { files: names.map((n) => new File(["x"], n, { type: "image/png" })), getData: (t: string) => data[t] ?? "" },
    });
  const imageOn = (name: string) => page(name).querySelector("image")?.getAttribute("href") ?? null;
  afterEach(() => vi.unstubAllGlobals());

  it("puts a copied picture on the page, picked, as a photo added", async () => {
    renderOnLid();
    paste(["cat"], { "text/html": `<img src="${LINK}">` });
    expect(await screen.findByRole("toolbar", { name: "Photo" })).toBeInTheDocument();
    expect(imageOn("Lid")).toBe("data:image/png;base64,cat");
    expect(within(tools()).getByRole("button", { name: "Photo 1" })).toHaveAttribute("aria-pressed", "true");
  });

  it("takes the picture, not the text copied here before it", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await addText(user);
    await user.click(within(screen.getByRole("toolbar", { name: "Text" })).getByRole("button", { name: "Copy" }));
    paste(["cat"]);
    await waitFor(() => expect(imageOn("Lid")).toBe("data:image/png;base64,cat"));
    expect(within(surface()).getAllByRole("button", { name: /^Text:/ })).toHaveLength(1);
  });

  it("takes the picture where its address is copied with it", async () => {
    renderOnLid();
    paste(["cat"], { "text/plain": LINK });
    await waitFor(() => expect(imageOn("Lid")).toBe("data:image/png;base64,cat"));
    expect(within(surface()).queryByRole("button", { name: /^Text:/ })).not.toBeInTheDocument();
  });

  it("takes the words where a program copies them with a picture of them", () => {
    renderOnLid();
    paste(["cells"], { "text/plain": "happy birthday" });
    expect(within(surface()).getByRole("button", { name: "Text: happy birthday" })).toBeInTheDocument();
    expect(imageOn("Lid")).toBeNull();
  });

  it("puts the picture on the page while a field that can't hold it has the keys", async () => {
    renderOnLid();
    screen.getByRole("textbox", { name: "Name" }).focus();
    paste(["cat"]);
    await waitFor(() => expect(imageOn("Lid")).toBe("data:image/png;base64,cat"));
  });

  it("keeps the picture among the photos to pick while no page is picked", async () => {
    render(<DesignZone at={NEW_CUBE} />);
    paste(["cat"]);
    expect(await screen.findByRole("button", { name: "Photo 1" })).toHaveAttribute("aria-pressed", "false");
    expect(document.querySelector("[data-face] image")).not.toBeInTheDocument();
  });

  it.each([
    ["its address", { "text/plain": LINK }],
    ["the part of a site it is on", { "text/html": `<a href="/pin/1"><img src="${LINK}"></a>` }],
  ])("fetches a picture copied as %s", async (_, data) => {
    const fetched = vi.fn(async () => new Response("x", { headers: { "content-type": "image/jpeg" } }));
    vi.stubGlobal("fetch", fetched);
    renderOnLid();
    paste([], data);
    await waitFor(() => expect(imageOn("Lid")).toBe("data:image/png;base64,cat.jpg"));
    expect(fetched).toHaveBeenCalledWith(LINK, expect.anything());
  });

  it("says so where the site doesn't hand the picture over", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    renderOnLid();
    paste([], { "text/plain": LINK });
    expect(await screen.findByText("That image couldn't be read")).toBeInTheDocument();
    expect(within(surface()).queryByRole("button", { name: /^Text:/ })).not.toBeInTheDocument();
  });
});

describe("design page: adding several photos at once", () => {
  const png = (name: string) => new File(["x"], name, { type: "image/png" });
  const photoCards = () => within(within(tools()).getByRole("group", { name: "Photos" })).getAllByRole("button").slice(1);
  const fileInput = () => tools().querySelector<HTMLInputElement>('input[type="file"]')!;

  it("puts the first photo chosen on the picked page and keeps them all to pick, in the order chosen", async () => {
    const user = userEvent.setup();
    renderOnLid();
    await openTool(user, "Photo");
    await user.upload(fileInput(), [png("a"), png("b"), png("c")]);
    await screen.findByRole("button", { name: "Photo 3" });
    expect(photoCards().map((c) => c.querySelector("img")!.getAttribute("src"))).toEqual(["a", "b", "c"].map((n) => `data:image/png;base64,${n}`));
    expect(photoCards().map((c) => c.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    expect(page("Lid").querySelector('image[href="data:image/png;base64,a"]')).toBeInTheDocument();
  });

  it("keeps what was changed on the page while the photos were loading", async () => {
    const user = userEvent.setup();
    let done = () => {};
    const loading = new Promise<void>((r) => (done = r));
    reading.read = async (file) => (await loading, readByName(file));
    renderOnLid();
    await openTool(user, "Photo");
    await user.upload(fileInput(), [png("a"), png("b")]);
    await addText(user);
    done();
    await screen.findByRole("button", { name: "Photo 2" });
    expect(page("Lid").querySelector("image")).toBeInTheDocument();
    expect(within(surface()).getByRole("button", { name: /^Text:/ })).toBeInTheDocument();
  });

  it("reads the photos one after another, so many large ones don't fill the memory at once", async () => {
    const user = userEvent.setup();
    let open = 0;
    let most = 0;
    reading.read = async (file) => {
      most = Math.max(most, ++open);
      await new Promise((r) => setTimeout(r, 1));
      open--;
      return readByName(file);
    };
    renderOnLid();
    await openTool(user, "Photo");
    await user.upload(fileInput(), [png("a"), png("b"), png("c")]);
    await screen.findByRole("button", { name: "Photo 3" });
    expect(most).toBe(1);
  });

  it("adds the photos it can read and says how many it couldn't", async () => {
    const user = userEvent.setup();
    reading.read = async (file) => {
      if (file.name.startsWith("broken")) throw new Error("unreadable");
      return readByName(file);
    };
    renderOnLid();
    await openTool(user, "Photo");
    await user.upload(fileInput(), [png("broken 1"), png("a"), png("broken 2")]);
    expect(await screen.findByText("2 images couldn't be read")).toBeInTheDocument();
    expect(photoCards()).toHaveLength(1);
    expect(photoCards()[0]).toHaveAttribute("aria-pressed", "true");
  });
});

describe("a new design on the cake slice", () => {
  it("comes up in pictures to work on: a page picked is turned as its picture is meant to be seen, the picture there to pick and to delete", async () => {
    const user = userEvent.setup();
    render(<DesignZone at={{ template: "cake-slice" }} />);
    fireEvent.click(page("Lid"));
    await waitFor(() => expect(turn()).toBe(90));
    await openTool(user, "Photo");
    // The two sides share one of the four.
    expect(within(within(tools()).getByRole("group", { name: "Photos" })).getAllByRole("button", { name: /^Photo/ })).toHaveLength(4);

    const pictures = () => surface().querySelectorAll('image[href="/examples/cake-slice/lid.jpg"]').length;
    const before = pictures();
    expect(before).toBeGreaterThan(0);
    fireEvent.pointerDown(within(surface()).getByRole("button", { name: "Photo" }), { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
    expect(screen.getByRole("toolbar", { name: "Photo" })).toBeInTheDocument();
    expect(within(surface()).getByRole("button", { name: "Resize photo" })).toBeInTheDocument();
    await user.keyboard("{Delete}");
    expect(pictures()).toBe(0);
  });
});

describe("design page: several photos on one page", () => {
  const src = (name: string) => `data:image/png;base64,${name}`;
  const png = (name: string) => new File(["x"], name, { type: "image/png" });
  const cards = () => within(within(tools()).getByRole("group", { name: "Photos" })).getAllByRole("button").slice(1);
  const card = (name: string) => cards().find((c) => c.querySelector("img")!.getAttribute("src") === src(name))!;
  const on = (name = "Lid") => [...page(name).querySelectorAll("image")].map((i) => i.getAttribute("href")!.split(",")[1]);
  const boxes = () => within(surface()).queryAllByRole("button", { name: "Photo" });
  const bar = () => screen.getByRole("toolbar", { name: "Photo" });
  const press = (name: string) => fireEvent.click(within(bar()).getByRole("button", { name }));
  const paste = (name: string) =>
    fireEvent.paste(document.body, { clipboardData: { files: [png(name)], getData: () => "" } });
  const pick = (box: Element) => {
    fireEvent.pointerDown(box, { pointerId: 1, button: 0 });
    fireEvent.pointerUp(surface(), { pointerId: 1 });
  };
  /** Where the frame of a photo is, and its width and height, in mm. */
  const frame = (box: Element) => {
    const [x, y] = box.getAttribute("transform")!.match(/-?[\d.]+/g)!.map(Number);
    const [w, h] = ["width", "height"].map((k) => Number(box.querySelector("rect")!.getAttribute(k)));
    return { x, y, w, h };
  };
  beforeEach(() => ["a", "b", "c"].forEach((n) => notePhotoShape(src(n), 2)));
  /** The lid (50 mm square) with photos `a` and `b` on it, `b` picked. */
  const two = async (elements: unknown[] = []) => {
    const at = kept({ lid: { fill: "#FFFFFF", pattern: "none", image: src("a"), photo: { x: 0, y: 0, scale: 1, rotate: 0, wide: 1, tall: 0.5 }, elements } });
    const r = renderOnLid(at);
    paste("b");
    await waitFor(() => expect(on()).toHaveLength(2));
    return r;
  };

  it("keeps the photo there when another is pasted: the new one smaller over it, picked", async () => {
    await two();
    expect(on()).toEqual(["a", "b"]);
    const [a, b] = boxes();
    expect(frame(a)).toEqual({ x: 0, y: 0, w: 50, h: 25 });
    expect(b).toHaveAttribute("aria-pressed", "true");
    expect(frame(b).w).toBeLessThan(40);
    expect(frame(b).w / frame(b).h).toBeCloseTo(2);
  });

  it("adds a photo picked from the cards to the ones there, and takes off the one whose card is pressed again", async () => {
    await two();
    fireEvent.drop(tools(), { dataTransfer: { types: ["Files"], files: [png("c")] } });
    await waitFor(() => expect(card("c")).toBeTruthy());
    fireEvent.click(card("c"));
    expect(on()).toEqual(["a", "b", "c"]);
    expect(["a", "b", "c"].map((n) => card(n).getAttribute("aria-pressed"))).toEqual(["true", "true", "true"]);
    // Not right on top of the one before.
    expect(frame(boxes()[2]).x).not.toBe(frame(boxes()[1]).x);

    fireEvent.click(card("b"));
    expect(on()).toEqual(["a", "c"]);
    fireEvent.click(card("a"));
    expect(on()).toEqual(["c"]);
  });

  it("puts a new photo under the words that lie on the photo there", async () => {
    await two([{ id: "h", kind: "shape", shape: "heart", x: 0, y: 0, w: 20, h: 20, rotate: 0, filled: true }]);
    const drawn = [...page("Lid").querySelectorAll("image, path[data-shape]")].map((e) => e.tagName);
    expect(drawn).toEqual(["image", "image", "path"]);
  });

  it("moves, sizes, stretches, turns, mirrors and layers each photo on its own", async () => {
    await two();
    const a = frame(boxes()[0]);
    const { x, y, w, h } = frame(boxes()[1]);
    drag(boxes()[1], [x, y], [6, 7]);
    expect(frame(boxes()[1]).x).toBeCloseTo(6);
    expect(frame(boxes()[1]).y).toBeCloseTo(7);
    drag(within(surface()).getByRole("button", { name: "Width of photo" }), [6 + w / 2, 7], [16 + w / 2, 7]);
    expect(frame(boxes()[1]).w).toBeCloseTo(w + 10);
    expect(frame(boxes()[1]).h).toBeCloseTo(h);
    const drawn = () => page("Lid").querySelector(`image[href="${src("b")}"]`)!;
    expect(drawn().getAttribute("preserveAspectRatio")).toBe("none");
    press("Mirror horizontally");
    expect(drawn().getAttribute("transform")).toContain("scale(-1 1)");
    press("Send backward");
    expect(on()).toEqual(["b", "a"]);
    press("Bring forward");
    expect(on()).toEqual(["a", "b"]);
    expect(frame(boxes()[0])).toEqual(a);
  });

  it("crops the picked one alone, and ends that with Escape, the photo still picked", async () => {
    await two();
    const { w, h } = frame(boxes()[1]);
    press("Crop");
    expect(boxes()).toHaveLength(0);
    drag(within(surface()).getByRole("button", { name: "Crop right" }), [w / 2, 0], [0, 0]);
    expect(surface().querySelector("[data-crop] image")).toHaveAttribute("href", src("b"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(frame(boxes()[0]).w).toBe(50);
    expect(frame(boxes()[1]).w).toBeCloseTo(w / 2);
    expect(frame(boxes()[1]).h).toBeCloseTo(h);
    expect(boxes()[1]).toHaveAttribute("aria-pressed", "true");
    press("Crop");
    drag(within(surface()).getByRole("button", { name: "Crop right" }), [0, 0], [w / 2, 0]);
    press("Crop");
    expect(frame(boxes()[1]).w).toBeCloseTo(w);
  });

  it("copies, duplicates and deletes either of them", async () => {
    await two();
    press("Duplicate");
    expect(on()).toEqual(["a", "b", "b"]);
    press("Delete");
    expect(on()).toEqual(["a", "b"]);
    pick(boxes()[0]);
    press("Duplicate");
    expect(on()).toEqual(["a", "b", "a"]);
    expect(frame(boxes()[2])).toMatchObject({ w: 50, h: 25 });
    fireEvent.keyDown(window, { key: "Delete" });
    pick(boxes()[0]);
    press("Copy");
    fireEvent.keyDown(window, { key: "Delete" });
    expect(on()).toEqual(["b"]);
    press2("Paste");
    expect(on()).toEqual(["b", "a"]);
  });
  const press2 = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  it("goes back to one photo with undo", async () => {
    await two();
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(on()).toEqual(["a"]);
    expect(screen.queryByRole("toolbar", { name: "Photo" })).not.toBeInTheDocument();
  });

  it("has them all there when the design is opened again", async () => {
    const { unmount } = await two();
    unmount();
    renderOnLid({ id: "kept" });
    expect(on()).toEqual(["a", "b"]);
  });

  it("still swaps the grey stand-in of a template for the photo, in its place", async () => {
    const standIn = "data:image/svg+xml,%3Csvg%3E";
    renderOnLid(kept({ lid: { fill: "#FFFFFF", pattern: "none", image: standIn, photo: { x: 5, y: 0, scale: 0.8, rotate: 0 }, elements: [] } }));
    paste("a");
    await waitFor(() => expect(on()).toEqual(["a"]));
    expect(frame(boxes()[0])).toEqual({ x: 5, y: 0, w: 40, h: 20 });
  });
});
